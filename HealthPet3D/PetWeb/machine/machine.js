// ===================================================================================
// The capsule machine (PRD v0.5 §5.4; design v6 of 2026-11-27, look C 柔光玻璃, approved by the
// user on 2026-11-28). Ported from the clickable prototype (project files design/gacha/app.js, its
// MACHINE part): one frame loop, damped springs, capsules that are real discs rolling in the dome,
// a knob you can drag (it coasts and clicks into place) or tap, three capsules out, pick one, twist
// it open, the pet rises into the light and puts it on.
//
// The app owns the rules (PetCore's CapsuleMachine): this page only shows them. It talks to the
// app through webkit.messageHandlers.machine, and the app answers with Machine.reply(type, data):
//   ready                          the page is up; the app calls Machine.open(state)
//   spin                           coins go in: the app spins and replies {items, welcome, coins, icons}
//   pick {index}                   a capsule is chosen: the app replies {item, icon, last, coins}
//   wear {id} / takeOff {id}       the outfit of the pet on the page changes
//   sound {name, arg, gain}        the app plays its own sound files (and these 8 new ones)
//   haptic {kind}                  light | selection | soft | rigid | success | bigcheer
//   share                          the last item of all: the share card
//   leave {lastSlot}               back to Dress up, on the tab of the last thing that came out
// ===================================================================================
(() => {
'use strict';
const NS = 'http://www.w3.org/2000/svg';
const W = 402, H = 874;

const SLOTS = ['head', 'eyes', 'mouth', 'neck', 'back'];
const SLOT_NAME = { head: 'Head', eyes: 'Eyes', mouth: 'Mouth', neck: 'Neck', back: 'Back' };
const SLOT_COLOR = { head: '#E98A6E', eyes: '#7FB3DE', mouth: '#EE9CB9', neck: '#8DBA7E', back: '#B7A3E0' };

// what the app sends (Machine.open); see open() below
let S = {
  dark: false, reduce: false, pet: { id: 'toast', name: 'Toast' }, petImage: '', worn: {}, coins: 0,
  all: [], owned: new Set(), offer: null, today: { opened: false, workout: false, night: false }, restDay: false,
  tour: false, icons: {}, canShare: false, autoplay: false,
};
let DECOR = [], BY_ID = {};

// ---------- talking to the app ----------
const post = (msg) => { try { window.webkit?.messageHandlers?.machine?.postMessage(msg); } catch { /* not in the app */ } };
const waiting = {};
function ask(type, payload = {}) {
  return new Promise(res => { waiting[type] = res; post({ type, ...payload }); });
}
function file(name, gain = 1) { post({ type: 'sound', name, arg: 0, gain }); }
function sfx(name, arg = 0) { post({ type: 'sound', name, arg, gain: 1 }); }
function hap(kind) { post({ type: 'haptic', kind }); }

// ---------- tiny helpers ----------
const $ = (s, r = document) => r.querySelector(s);
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
}
function sv(tag, attrs = {}, ...kids) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
  for (const k of kids.flat()) if (k) e.append(k);
  return e;
}
const wait = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const eo3 = t => 1 - Math.pow(1 - t, 3);
const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function tween(dur, step, ease = eo3) {
  return new Promise(res => {
    if (dur <= 0) { step(1, 1); return res(); }
    const t0 = performance.now();
    const f = now => { const t = Math.min(1, (now - t0) / dur); step(ease(t), t); t < 1 ? requestAnimationFrame(f) : res(); };
    requestAnimationFrame(f);
  });
}
const pickN = (arr, n) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
const remaining = () => DECOR.filter(d => !S.owned.has(d.id)).map(d => d.id);
const slotCount = slot => { const all = DECOR.filter(d => d.slot === slot); return [all.filter(d => S.owned.has(d.id)).length, all.length]; };
const icon = id => S.icons[id] || '';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// ---------- icons ----------
const I = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 11v6.5"/><circle cx="12" cy="7" r=".6" fill="currentColor"/></svg>',
  moonFill: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.5 14.8A8 8 0 0 1 9.2 4.5a8 8 0 1 0 10.3 10.3Z"/></svg>',
  run: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="14.5" cy="4.5" r="1.6" fill="currentColor" stroke="none"/><path d="m7 11 3.5-3 3.5 1.5 2 3 3 .5M10.5 8l-1.5 5.5 3.5 2.5-1 4.5M9 13.5 6.5 17 3.5 17"/></svg>',
  leaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 18.5C5 10.5 10 5.5 19 5c.3 9-4.6 14-13.5 13.5Z"/><path d="M5.5 18.5 13 11"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/></svg>',
};
// glyphs printed on a capsule (24-unit box, white)
const GLYPH = {
  head: g => { g.append(sv('path', { d: 'M7 19.5 12 6.5 17 19.5Z', fill: 'none', stroke: '#fff', 'stroke-width': 2.3, 'stroke-linejoin': 'round' }), sv('circle', { cx: 12, cy: 5, r: 1.9, fill: '#fff' })); },
  eyes: g => { g.append(sv('circle', { cx: 7.3, cy: 13.4, r: 3.4, fill: 'none', stroke: '#fff', 'stroke-width': 2.3 }), sv('circle', { cx: 16.7, cy: 13.4, r: 3.4, fill: 'none', stroke: '#fff', 'stroke-width': 2.3 }), sv('path', { d: 'M10.8 12.6q1.2-1.1 2.4 0', fill: 'none', stroke: '#fff', 'stroke-width': 2, 'stroke-linecap': 'round' })); },
  mouth: g => { g.append(sv('path', { d: 'M5.5 11.2q6.5-3 13 0-2.6 7.2-6.5 7.2t-6.5-7.2Z', fill: 'none', stroke: '#fff', 'stroke-width': 2.2, 'stroke-linejoin': 'round' }), sv('path', { d: 'M6.3 12q5.7 2.4 11.4 0', fill: 'none', stroke: '#fff', 'stroke-width': 1.8, 'stroke-linecap': 'round' })); },
  neck: g => { g.append(sv('path', { d: 'M4.5 7.8 11 12l-6.5 4.2ZM19.5 7.8 13 12l6.5 4.2Z', fill: 'none', stroke: '#fff', 'stroke-width': 2.2, 'stroke-linejoin': 'round' }), sv('circle', { cx: 12, cy: 12, r: 2, fill: '#fff' })); },
  back: g => { g.append(sv('path', { d: 'M12 11.2C10.3 6.8 5.4 6 4.2 9.4 3 12.9 7 16.6 12 16c5 .6 9-3.1 7.8-6.6-1.2-3.4-6.1-2.6-7.8 1.8Z', fill: 'none', stroke: '#fff', 'stroke-width': 2.2, 'stroke-linejoin': 'round' })); },
};

// ---------- the page: 402 × 874 pt (the design's iPhone), scaled to fit the web view ----------
const screen = $('#screen');
function fit() {
  const k = Math.min(innerWidth / W, innerHeight / H);
  screen.style.transform = `translate(${(innerWidth - W * k) / 2}px, ${(innerHeight - H * k) / 2}px) scale(${k})`;
}
addEventListener('resize', fit);
const toLocal = e => { const r = screen.getBoundingClientRect(); return { x: (e.clientX - r.left) / (r.width / W), y: (e.clientY - r.top) / (r.height / H) }; };
function centerOf(el) { const r = el.getBoundingClientRect(), sr = screen.getBoundingClientRect(), k = sr.width / W; return { x: (r.left + r.width / 2 - sr.left) / k, y: (r.top + r.height / 2 - sr.top) / k }; }
function toast(text, ms = 1800) { const t = h('div', { class: 'toast' }, text); screen.append(t); setTimeout(() => t.remove(), ms); }
function roundBtn(ic, x, y, label, onclick, side = 'left') { return h('button', { class: 'round-icon', style: `${side}:${x}px;top:${y}px`, 'aria-label': label, html: I[ic], onclick }); }

// ---------- the pet (the app's own renderer, pet.html, in a frame) ----------
class PetView {
  constructor(host, init, style) {
    this.f = h('iframe', { title: 'pet', 'aria-hidden': 'true', tabindex: '-1', style });
    host.append(this.f);
    this.ready = new Promise(res => this.f.addEventListener('load', () => setTimeout(res, 60), { once: true }));
    this.f.src = 'pet.html#init=' + encodeURIComponent(JSON.stringify(init));
  }
  // a message, not a call: in the app both pages are files, and WebKit keeps two files apart like two sites
  async call(fn, ...a) { await this.ready; try { this.f.contentWindow.postMessage({ petCall: [fn, ...a] }, '*'); } catch { /* not loaded */ } }
  configure(o) { return this.call('configure', o); }
  react(e, o) { return this.call('react', e, o || {}); }
}
const decorList = () => SLOTS.map(s => S.worn[s]).filter(Boolean);
const canvasHex = () => S.dark ? '#121611' : '#EBE9E3';

// =====================================================================
// MACHINE
// =====================================================================
const MX = 201, DOME = { x: MX, y: 266, R: 116, r: 103 }, CAP_R = 12.5, SLOT_AT = { x: MX, y: 412 }, KNOB = { x: MX, y: 494, r: 40 }, CHUTE = { x: MX, y: 566 }, FLOOR = 618, SIGN_Y = 119;
const TRAY_Y = 726, TRAY_S = 2.45, STAGE = { x: MX, y: 440 }, STAGE_S = 3.9, PILE_MAX = 34;
// no pet beside the machine while spinning; it rises to the middle only to put the new item on
const PET_OFF = { x: 81, y: 470, s: .85, o: 0 }, PET_MID = { x: 81, y: 310, s: 1, o: 1 };
let M = { gen: 0 };
const stale = g => g !== M.gen;
const rnd = (a, b) => a + Math.random() * (b - a);

// one frame loop for everything that keeps moving
const TK = { fns: new Set(), raf: 0, last: 0 };
function tick(fn) { TK.fns.add(fn); if (!TK.raf) { TK.last = performance.now(); TK.raf = requestAnimationFrame(frame); } return () => TK.fns.delete(fn); }
function frame(now) {
  const dt = Math.min(.034, (now - TK.last) / 1000); TK.last = now;
  for (const f of [...TK.fns]) { let r; try { r = f(dt, now); } catch (e) { console.error(e); r = false; } if (r === false) TK.fns.delete(f); }
  TK.raf = TK.fns.size ? requestAnimationFrame(frame) : 0;
}
// damped springs on a few numbers at once; a newer spring on the same keys takes over
function spring(st, target, apply, { k = 190, c = 24, eps = .003 } = {}) {
  const keys = Object.keys(target), tag = keys.join(','); st._v = st._v || {}; st._s = st._s || {};
  for (const key of keys) { st._v[key] = st._v[key] || 0; if (st[key] == null) st[key] = target[key]; }
  const id = {}; st._s[tag] = id;
  if (S.reduce) { Object.assign(st, target); keys.forEach(key => st._v[key] = 0); apply(st); return Promise.resolve(); }
  return new Promise(res => tick(dt => {
    if (st._s[tag] !== id) { res(); return false; }
    let r = dt; while (r > 1e-6) { const hh = Math.min(r, 1 / 240); r -= hh; for (const key of keys) { const a = -k * (st[key] - target[key]) - c * st._v[key]; st._v[key] += a * hh; st[key] += st._v[key] * hh; } }
    apply(st);
    if (keys.every(key => Math.abs(st[key] - target[key]) < eps * Math.max(1, Math.abs(target[key])) && Math.abs(st._v[key]) < eps * 40)) { keys.forEach(key => { st[key] = target[key]; st._v[key] = 0; }); apply(st); res(); return false; }
  }));
}
const stopSprings = st => { if (st) st._s = {}; };

// ---------- the pile: discs with gravity inside the dome (verlet, fixed 120 Hz steps) ----------
class Pile {
  constructor(cx, cy, R) { Object.assign(this, { cx, cy, R, b: [], swirl: 0, calm: 0, acc: 0 }); }
  add(p) { p.px = p.px ?? p.x; p.py = p.py ?? p.y; p.a = p.a ?? rnd(0, 360); p.spin = 0; this.b.push(p); return p; }
  kick(p, vx, vy, hh = 1 / 120) { p.px -= vx * hh; p.py -= vy * hh; }
  step(dt) {
    const hh = 1 / 120; this.acc = Math.min(this.acc + dt, hh * 6);
    while (this.acc >= hh) { this.acc -= hh; this.sub(hh); }
    let e = 0; for (const p of this.b) { const vx = p.x - p.px, vy = p.y - p.py; e += vx * vx + vy * vy; }
    e = e / Math.max(1, this.b.length) * 14400;
    this.calm = e < 18 && !this.swirl ? this.calm + dt : 0;
    return this.calm < .5;
  }
  sub(hh) {
    const { cx, cy, R, b } = this, n = b.length, grav = 1500;
    for (const p of b) {
      if (p.held) continue;
      let ax = 0, ay = grav;
      if (this.swirl) { const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy) || 1, w = clamp((dy + 20) / 80, 0, 1); ax += (-dy / d) * this.swirl * w; ay += (dx / d) * this.swirl * w; }
      const vx = (p.x - p.px) * .995, vy = (p.y - p.py) * .995;
      p.px = p.x; p.py = p.y; p.x += vx + ax * hh * hh; p.y += vy + ay * hh * hh;
    }
    for (let it = 0; it < 4; it++) {
      for (let i = 0; i < n; i++) {
        const a = b[i]; if (a.held) continue;
        for (let j = i + 1; j < n; j++) {
          const c = b[j]; if (c.held) continue;
          const dx = c.x - a.x, dy = c.y - a.y, m = a.r + c.r;
          if (dx > m || dx < -m || dy > m || dy < -m) continue;
          const d2 = dx * dx + dy * dy; if (d2 >= m * m || d2 < 1e-6) continue;
          const d = Math.sqrt(d2), k = (m - d) / d * .5; a.x -= dx * k; a.y -= dy * k; c.x += dx * k; c.y += dy * k;
        }
      }
      for (const p of b) {
        if (p.held) continue;
        const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy), lim = R - p.r;
        if (d > lim) { const k = lim / d; p.x = cx + dx * k; p.y = cy + dy * k; const tvx = p.x - p.px, tvy = p.y - p.py; p.px = p.x - tvx * .985; p.py = p.y - tvy * .985; }
      }
    }
    for (const p of b) { if (p.held) continue; const v = (p.x - p.px) / hh; p.spin = lerp(p.spin, v / p.r, .25); p.a += p.spin * hh * 57.3; }
  }
}

// ---------- capsules: a glossy shell; the colour is the slot ----------
function capsule(item) {
  const r = CAP_R, slot = BY_ID[item]?.slot || 'head', col = SLOT_COLOR[slot];
  const g = sv('g', { class: 'cap' }), inner = sv('g', {});
  const bot = sv('g', {}, sv('path', { d: `M${-r} 0A${r} ${r} 0 0 0 ${r} 0Z`, fill: shade(col, .78) }),
    sv('path', { d: `M${-r * .62} 2A${r * .62} ${r * .62} 0 0 0 ${r * .62} 2Z`, fill: col, opacity: .28 }));
  const top = sv('g', {}, sv('path', { d: `M${-r} 0A${r} ${r} 0 0 1 ${r} 0Z`, fill: col }), sv('rect', { x: -r, y: -.7, width: r * 2, height: 1.4, rx: .7, fill: '#fff', opacity: .55 }));
  const glyph = sv('g', { transform: 'translate(-4.8 -10.6) scale(.4)', opacity: 0 });
  GLYPH[slot](glyph);
  top.append(glyph); inner.append(bot, top);
  const over = sv('g', { 'pointer-events': 'none' }, sv('circle', { r, fill: 'url(#g-shine)' }), sv('circle', { r: r - .4, fill: 'none', stroke: 'rgba(30,50,30,.22)', 'stroke-width': .8 }),
    sv('ellipse', { cx: -4.6, cy: -6, rx: 3.2, ry: 1.6, transform: 'rotate(-38 -4.6 -6)', fill: '#fff', opacity: .95 }));
  // a press never takes focus (no focus box); keyboard focus shows a round ring that moves with the capsule
  g.append(inner, over, sv('circle', { class: 'capfocus', r: r + 2.5, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 1.2 }));
  g.addEventListener('mousedown', e => e.preventDefault());
  Object.assign(g, { _x: 0, _y: 0, _r: 0, _s: 1, _o: 1, _sx: 1, _sy: 1, _top: top, _bot: bot, _inner: inner, _over: over, _glyph: glyph, _item: item });
  return g;
}
function place(c) {
  c.setAttribute('transform', `translate(${c._x.toFixed(2)} ${c._y.toFixed(2)}) scale(${(c._s * c._sx).toFixed(3)} ${(c._s * c._sy).toFixed(3)})`);
  c._inner.setAttribute('transform', `rotate(${c._r.toFixed(1)})`);
  if (c._o !== 1) c.setAttribute('opacity', c._o.toFixed(3)); else c.removeAttribute('opacity');
  c._glyph.setAttribute('opacity', clamp((c._s - 1.4) / .8, 0, 1).toFixed(2));
}
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255; const f = k < 0 ? 0 : 255, a = Math.abs(k); r = Math.round(r + (f - r) * a); g = Math.round(g + (f - g) * a); b = Math.round(b + (f - b) * a); return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1); }
function coinShape(x, y, r) { return sv('g', { transform: `translate(${x} ${y})` }, sv('circle', { r, fill: '#D9D387', stroke: '#A9A24A', 'stroke-width': 1.6 }), sv('circle', { r: r * .5, fill: 'none', stroke: '#C2BB64', 'stroke-width': 1.4 })); }
function sparkle(x, y, r, fill) { const q = r * .18; return sv('path', { d: `M0 ${-r}C${q} ${-q} ${q} ${-q} ${r} 0C${q} ${q} ${q} ${q} 0 ${r}C${-q} ${q} ${-q} ${q} ${-r} 0C${-q} ${-q} ${-q} ${-q} 0 ${-r}Z`, fill, transform: `translate(${x} ${y}) scale(0)` }); }

function buildDefs() {
  const st = (o, c, op) => sv('stop', { offset: o, style: `stop-color:${c}` + (op != null ? `;stop-opacity:${op}` : '') });
  const ray = (id, v) => sv('radialGradient', { id, cx: 0, cy: 0, r: 1, gradientUnits: 'userSpaceOnUse', gradientTransform: 'scale(230)' }, st(0, v, .9), st(.85, v, 0));
  const defs = sv('defs', {},
    sv('linearGradient', { id: 'g-body', x1: 0, y1: 0, x2: 0, y2: 1 }, st(0, 'var(--c-body-hi)'), st(1, 'var(--c-body)')),
    sv('linearGradient', { id: 'g-gloss', x1: 0, y1: 0, x2: 1, y2: 1 }, st(0, '#fff', .28), st(.5, '#fff', 0)),
    sv('linearGradient', { id: 'g-glass', x1: 0, y1: 0, x2: 0, y2: 1 }, st(0, 'var(--c-glass-top)'), st(1, 'var(--c-glass-bot)')),
    sv('radialGradient', { id: 'g-knob', cx: .4, cy: .32, r: .85 }, st(0, 'var(--c-knob-hi)'), st(1, 'var(--c-knob)')),
    sv('radialGradient', { id: 'g-shine', cx: .32, cy: .26, r: .8 }, st(0, '#fff', .8), st(.34, '#fff', 0), st(.78, '#000', 0), st(1, '#000', .14)),
    sv('radialGradient', { id: 'g-spot' }, st(0, 'var(--spot)', .9), st(.55, 'var(--spot)', .35), st(1, 'var(--spot)', 0)),
    ray('g-ray', 'var(--ray)'),
    sv('radialGradient', { id: 'g-vig' }, st(.62, '#000', 0), st(1, 'var(--vig)', 1)),
    sv('radialGradient', { id: 'g-flash' }, st(0, '#fff', 1), st(.6, '#fff', .5), st(1, '#fff', 0)),
    sv('filter', { id: 'f-led', x: '-50%', y: '-50%', width: '200%', height: '200%' }, sv('feGaussianBlur', { stdDeviation: 3.2 })),
    sv('clipPath', { id: 'c-dome' }, sv('circle', { cx: DOME.x, cy: DOME.y, r: DOME.r + .5 })));
  screen.append(sv('svg', { width: 0, height: 0, style: 'position:absolute;left:0;top:0', 'aria-hidden': 'true', focusable: 'false' }, defs));
}
function buildMachine() {
  buildDefs();
  const s = h('div', { class: 'scr', id: 'machine' });
  const svg = sv('svg', { class: 'msvg', viewBox: `0 0 ${W} ${H}` });
  const d = DOME, k = KNOB;
  const mach = sv('g', { class: 'mach' });
  const floorSh = sv('ellipse', { cx: MX, cy: FLOOR - 2, rx: 110, ry: 10, fill: 'var(--floor)', filter: 'url(#f-led)' });
  // the dome: frosted glass, capsules inside, a soft rim and two highlights
  const domeBack = sv('circle', { cx: d.x, cy: d.y, r: d.R - 4, fill: 'url(#g-glass)' });
  const pileG = sv('g', { 'clip-path': 'url(#c-dome)' });
  const vig = sv('circle', { cx: d.x, cy: d.y, r: d.r + 3, fill: 'url(#g-vig)', 'pointer-events': 'none' });
  const domeFront = sv('g', { 'pointer-events': 'none' },
    sv('circle', { cx: d.x, cy: d.y, r: d.R - 5, fill: 'none', stroke: 'var(--c-rim)', 'stroke-width': 3 }),
    sv('path', { d: `M${d.x - 96} ${d.y - 20}A100 100 0 0 1 ${d.x - 20} ${d.y - 98}`, fill: 'none', stroke: 'rgba(255,255,255,.95)', 'stroke-width': 3.5, 'stroke-linecap': 'round' }),
    sv('path', { d: `M${d.x - 70} ${d.y - 50}A80 80 0 0 1 ${d.x - 46} ${d.y - 70}`, fill: 'none', stroke: 'rgba(255,255,255,.75)', 'stroke-width': 12, 'stroke-linecap': 'round', opacity: .55 }),
    sv('ellipse', { cx: d.x + 52, cy: d.y + 70, rx: 30, ry: 8, transform: `rotate(-38 ${d.x + 52} ${d.y + 70})`, fill: 'rgba(255,255,255,.22)' }));
  const caps = sv('g', {}, sv('rect', { x: MX - 40, y: 140, width: 80, height: 18, rx: 9, fill: 'url(#g-body)' }), sv('rect', { x: MX - 35, y: 142, width: 40, height: 4, rx: 2, fill: 'rgba(255,255,255,.25)' }),
    sv('rect', { x: MX - 50, y: 370, width: 100, height: 20, rx: 10, fill: 'url(#g-body)' }));
  // the body: deep green with a gloss
  const body = sv('g', {});
  body.append(sv('rect', { x: MX - 102, y: 384, width: 204, height: 226, rx: 58, fill: 'url(#g-body)' }),
    sv('rect', { x: MX - 102, y: 384, width: 204, height: 226, rx: 58, fill: 'url(#g-gloss)' }),
    sv('rect', { x: MX - 101, y: 385, width: 202, height: 224, rx: 57, fill: 'none', stroke: 'rgba(255,255,255,.14)', 'stroke-width': 1.5 }));
  // a slit for coins that glows when one goes in
  body.append(sv('rect', { x: SLOT_AT.x - 22, y: SLOT_AT.y - 4, width: 44, height: 8, rx: 4, fill: 'var(--m-hole)' }));
  const slotGlow = sv('rect', { x: SLOT_AT.x - 22, y: SLOT_AT.y - 4, width: 44, height: 8, rx: 4, fill: '#E3E08A', filter: 'url(#f-led)', opacity: 0 }); body.append(slotGlow);
  // the knob: a dark glass disc inside a ring of three lights, one per coin
  const knobShake = sv('g', { class: 'knob', role: 'button', tabindex: '0', 'aria-label': 'Turn the knob' });
  const knob = sv('g', { transform: `translate(${k.x} ${k.y})` });
  const R1 = k.r + 9;
  const seg = i => { const a0 = (-90 + i * 120 + 8) * Math.PI / 180, a1 = (-90 + (i + 1) * 120 - 8) * Math.PI / 180; return `M${(Math.cos(a0) * R1).toFixed(2)} ${(Math.sin(a0) * R1).toFixed(2)}A${R1} ${R1} 0 0 1 ${(Math.cos(a1) * R1).toFixed(2)} ${(Math.sin(a1) * R1).toFixed(2)}`; };
  for (let i = 0; i < 3; i++) knob.append(sv('path', { d: seg(i), fill: 'none', stroke: 'rgba(0,0,0,.22)', 'stroke-width': 4, 'stroke-linecap': 'round' }));
  const lights = [0, 1, 2].map(i => { const on = sv('g', { opacity: 0 }, sv('path', { d: seg(i), fill: 'none', stroke: '#E3E08A', 'stroke-width': 7, 'stroke-linecap': 'round', filter: 'url(#f-led)' }), sv('path', { d: seg(i), fill: 'none', stroke: '#F1EFB8', 'stroke-width': 3.5, 'stroke-linecap': 'round' })); knob.append(on); return on; });
  knob.append(sv('circle', { r: k.r + 1, fill: 'rgba(0,0,0,.25)' }), sv('circle', { r: k.r - 1, fill: 'url(#g-knob)' }));
  const knobRot = sv('g', {}, sv('rect', { x: -2.5, y: -k.r + 7, width: 5, height: 22, rx: 2.5, fill: '#E3E08A' }), sv('circle', { r: k.r - 12, fill: 'none', stroke: 'rgba(255,255,255,.1)', 'stroke-width': 1.5 }));
  knob.append(knobRot, sv('path', { d: `M${-k.r + 9} -10A${k.r - 6} ${k.r - 6} 0 0 1 -6 ${-k.r + 8}`, fill: 'none', stroke: 'rgba(255,255,255,.35)', 'stroke-width': 3, 'stroke-linecap': 'round' }));
  knob.append(sv('circle', { class: 'knobfocus', r: k.r + 17, fill: 'none', stroke: '#F1EFB8', 'stroke-width': 3 }));
  knobShake.append(knob); body.append(knobShake); knobShake.addEventListener('mousedown', e => e.preventDefault());
  // the chute: a soft opening that lights up when a capsule passes, with a little door
  body.append(sv('rect', { x: CHUTE.x - 38, y: CHUTE.y - 19, width: 76, height: 38, rx: 19, fill: 'var(--m-hole)' }));
  const chuteGlow = sv('rect', { x: CHUTE.x - 30, y: CHUTE.y - 12, width: 60, height: 24, rx: 12, fill: '#E3E08A', opacity: 0, filter: 'url(#f-led)' }); body.append(chuteGlow);
  const flap = sv('g', {}, sv('rect', { x: CHUTE.x - 38, y: CHUTE.y - 19, width: 76, height: 20, rx: 10, fill: 'var(--c-body)' }), sv('rect', { x: CHUTE.x - 28, y: CHUTE.y - 16, width: 56, height: 2.5, rx: 1.25, fill: 'rgba(255,255,255,.18)' }));
  body.append(flap);
  // the sign shows the coins you own (not how many items are left: more items will come)
  const sign = sv('g', { role: 'img' }, sv('rect', { x: MX - 36, y: SIGN_Y - 16, width: 72, height: 32, rx: 16, fill: 'var(--card)' }), coinShape(MX - 17, SIGN_Y, 8.5));
  const signText = sv('text', { x: MX - 3, y: SIGN_Y + 6, 'text-anchor': 'start', 'font-family': 'ui-rounded, Nunito, system-ui', 'font-weight': 900, 'font-size': 17, fill: 'var(--ink)' });
  sign.append(signText);
  // a curved arrow just outside the lights: turn this way
  const hr = 66, th0 = -28 * Math.PI / 180, th1 = 52 * Math.PI / 180, ex = k.x + Math.cos(th1) * hr, ey = k.y + Math.sin(th1) * hr, tx = -Math.sin(th1), ty = Math.cos(th1), nx = Math.cos(th1), ny = Math.sin(th1);
  const hint = sv('g', { opacity: 0, 'pointer-events': 'none' },
    sv('path', { d: `M${(k.x + Math.cos(th0) * hr).toFixed(1)} ${(k.y + Math.sin(th0) * hr).toFixed(1)}A${hr} ${hr} 0 0 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`, fill: 'none', stroke: '#F1EFB8', 'stroke-width': 4.5, 'stroke-linecap': 'round' }),
    sv('path', { d: `M${(ex - tx * 9 + nx * 7).toFixed(1)} ${(ey - ty * 9 + ny * 7).toFixed(1)}L${(ex + tx * 2).toFixed(1)} ${(ey + ty * 2).toFixed(1)}L${(ex - tx * 9 - nx * 7).toFixed(1)} ${(ey - ty * 9 - ny * 7).toFixed(1)}`, fill: 'none', stroke: '#F1EFB8', 'stroke-width': 4.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  mach.append(floorSh, domeBack, pileG, vig, domeFront, caps, body, sign, hint);
  const fxBack = sv('g', { 'pointer-events': 'none' }), tray = sv('g', {}), fx = sv('g', { 'pointer-events': 'none' });
  svg.append(mach, fxBack, tray, fx);
  const petHost = h('div', { class: 'petbox' });
  const prompt = h('div', { class: 'prompt', 'aria-live': 'polite' });
  const sources = h('div', { class: 'sources' });
  const btns = h('div', { class: 'btns' });
  const name = h('div', { class: 'itemname', style: 'top:566px', 'aria-live': 'polite' });
  const haulEl = h('div', { class: 'haul', role: 'img', hidden: '' });
  s.append(svg, petHost, prompt, sources, name, btns, haulEl,
    roundBtn('back', 16, 64, 'Back', () => leaveMachine()),
    roundBtn('info', 16, 64, 'How the capsule machine works', () => machineNote(), 'right'));
  M = { gen: 0, s, svg, mach, body, pileG, fxBack, tray, fx, knob: knobShake, knobRot, lights, hint, slotGlow, chuteGlow, flap, sign, signText, petHost, prompt, sources, btns, name, haulEl,
    run: 0, haul: [], quick: false, out: new Set(), busy: false, angle: 0, drops: [],
    P: new Pile(DOME.x, DOME.y, DOME.r), machS: { o: 1, s: 1 }, flapS: { s: 1 }, bodyS: { sx: 1, sy: 1 }, knobS: { a: 0 }, spotS: { o: 0, s: .6 } };
  screen.append(s);
  bindKnob();
}
function renderSign(bump) {
  M.signText.textContent = S.coins; M.sign.setAttribute('aria-label', plural(S.coins, 'coin'));
  if (bump && !S.reduce) M.signText.animate([{ transform: 'translateY(-3px)', opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'ease-out' });
}
function setPetPos(p) { const o = p.o ?? 1; M.petHost.style.transform = `translate(${p.x}px,${p.y}px) scale(${p.s})`; M.petHost.style.opacity = o; M.petHost.style.visibility = o > 0 ? '' : 'hidden'; M.petHost.setAttribute('aria-hidden', o > 0 ? 'false' : 'true'); M.petPos = p; }
async function movePet(p, dur = 520) { const a = M.petPos; await tween(S.reduce ? 0 : dur, t => setPetPos({ x: lerp(a.x, p.x, t), y: lerp(a.y, p.y, t), s: lerp(a.s, p.s, t), o: lerp(a.o ?? 1, p.o ?? 1, t) }), eio); setPetPos(p); }

// ---------- the pile ----------
// up to 34 in the dome; when fewer items are left than that, one capsule is one item still to win
function pileItems() { return remaining().filter(id => !M.out.has(id)); }
function addToPile(id, x, y) { const cap = capsule(id); M.pileG.append(cap); return M.P.add({ x, y, r: CAP_R + .3, cap, id, slot: BY_ID[id].slot }); }
function fillPile() {   // a settled pile, no animation
  M.P.b = []; M.P.swirl = 0; M.pileG.innerHTML = '';
  const ids = pileItems();
  for (const id of pickN(ids, Math.min(PILE_MAX, ids.length))) { const ang = rnd(0, Math.PI * 2), rr = Math.sqrt(Math.random()) * (DOME.r - CAP_R - 2); addToPile(id, DOME.x + Math.cos(ang) * rr, DOME.y + Math.sin(ang) * rr * .9); }
  for (let i = 0; i < 420; i++) M.P.sub(1 / 120);
  for (const p of M.P.b) { p.px = p.x; p.py = p.y; p.spin = 0; }
  drawPile(); renderSign();
}
function drawPile() { for (const p of M.P.b) { const c = p.cap; c._x = p.x; c._y = p.y; c._r = p.a; place(c); } }
function runPile() {
  if (M.pileLoop) return;
  if (S.reduce) { for (let i = 0; i < 240; i++) M.P.sub(1 / 120); for (const p of M.P.b) { p.px = p.x; p.py = p.y; } drawPile(); return; }
  M.pileLoop = true; M.P.calm = 0;
  tick(dt => { const alive = M.P.step(dt); drawPile(); if (!alive && !M.P.swirl) { M.pileLoop = false; return false; } });
}
// the ones that went back (and any top-up) drop in from above while the machine is dimmed
async function refill(prefer = []) {
  const ids = pileItems(), want = Math.min(PILE_MAX, ids.length);
  while (M.P.b.length > want) { const p = M.P.b.reduce((a, b) => a.y < b.y ? a : b); M.P.b.splice(M.P.b.indexOf(p), 1); p.cap.remove(); }
  const inPile = new Set(M.P.b.map(p => p.id));
  const pool = prefer.filter(id => ids.includes(id) && !inPile.has(id)).concat(pickN(ids.filter(id => !prefer.includes(id) && !inPile.has(id)), PILE_MAX));
  for (let i = 0; M.P.b.length < want && i < pool.length; i++) {
    const p = addToPile(pool[i], DOME.x + rnd(-30, 30), DOME.y - DOME.r + 24); M.P.kick(p, rnd(-60, 60), 80);
    runPile(); if (!S.reduce) await wait(90);
  }
  drawPile();
}

// ---------- small bits ----------
function setKnob(a) { M.angle = a; M.knobRot.setAttribute('transform', `rotate(${a.toFixed(2)})`); }
function setLights(n, now) {
  M.lights.forEach((l, i) => { const st = l._st || (l._st = { o: 0 }); if (now) { stopSprings(st); st.o = i < n ? 1 : 0; l.setAttribute('opacity', st.o); return; }
    spring(st, { o: i < n ? 1 : 0 }, s => l.setAttribute('opacity', clamp(s.o, 0, 1).toFixed(3)), { k: 260, c: 30 }); });
}
function glow(el, o, ms) { el.setAttribute('opacity', o); tween(S.reduce ? 0 : ms, t => el.setAttribute('opacity', (o * (1 - t)).toFixed(3))); }
function applyDim(s) { M.mach.style.opacity = clamp(s.o, 0, 1).toFixed(3); M.mach.setAttribute('transform', `translate(${MX} 380) scale(${s.s.toFixed(4)}) translate(${-MX} -380)`); }
function dim(on) { return spring(M.machS, { o: on ? .1 : 1, s: on ? .965 : 1 }, applyDim, { k: 120, c: 22 }); }
function flap(open) { const y = CHUTE.y - 19; return spring(M.flapS, { s: open ? .12 : 1 }, s => M.flap.setAttribute('transform', `translate(0 ${y}) scale(1 ${s.s.toFixed(3)}) translate(0 ${-y})`), { k: open ? 420 : 260, c: open ? 30 : 16 }); }
function thump(k = 1) {   // the body gives a little when the mechanism clunks
  if (S.reduce) return; const st = M.bodyS; st.sx = 1 + .016 * k; st.sy = 1 - .022 * k;
  spring(st, { sx: 1, sy: 1 }, s => M.body.setAttribute('transform', `translate(${MX} ${FLOOR}) scale(${s.sx.toFixed(4)} ${s.sy.toFixed(4)}) translate(${-MX} ${-FLOOR})`), { k: 320, c: 9 });
}
function squash(c, k) { if (S.reduce) return; const st = c._sq || (c._sq = {}); st.sx = 1 + .14 * k; st.sy = 1 - .16 * k; spring(st, { sx: 1, sy: 1 }, s => { c._sx = s.sx; c._sy = s.sy; place(c); }, { k: 520, c: 14 }); }
function hideHint() { M.hint.getAnimations?.().forEach(a => a.cancel()); M.hint.setAttribute('opacity', 0); }
function knobReady(on) {
  M.ready = on; M.knob.setAttribute('aria-disabled', on ? 'false' : 'true'); M.knobRot.setAttribute('opacity', on ? 1 : .45);
  hideHint(); if (!on) return;
  M.hint.setAttribute('opacity', 1);
  if (!S.reduce) M.hint.animate([{ opacity: .25 }, { opacity: 1 }, { opacity: .25 }], { duration: 1600, iterations: Infinity });
}
function setPrompt(main, small) { M.prompt.innerHTML = ''; if (main) M.prompt.append(main, small ? h('small', {}, small) : ''); }
// a Whoop red day with no workout yet: today's workout coin can be a rest coin, tomorrow
const restDay = () => S.restDay && !S.today.workout;
function renderSources(show) {
  M.sources.innerHTML = ''; if (!show) return;
  [['opened', 'open', 'sun', 'Opened Ovenpals today'], ['workout', 'run', 'run', 'Workout today'], ['night', 'night', 'moonFill', 'On-time night']].forEach(([k, cls, ic, label]) => {
    if (k === 'workout' && restDay()) { M.sources.append(h('span', { class: 'src run rest', role: 'img', 'aria-label': 'Red day. Take it easy today, strain 10 or less, and this coin comes tomorrow morning', html: I.leaf })); return; }
    M.sources.append(h('span', { class: 'src ' + cls + (S.today[k] ? ' got' : ''), role: 'img', 'aria-label': label + (S.today[k] ? ', coin collected' : ', not yet'), html: I[ic] }));
  });
}
// clear everything that happens in front of the machine
function resetStage() {
  M.floatOn = false; raysOff(true); M.tray.innerHTML = ''; M.fx.innerHTML = ''; M.fxBack.innerHTML = ''; M.spotEl = null; stopSprings(M.spotS); M.spotS = { o: 0, s: .6 };
  M.s.querySelectorAll('.ritem').forEach(e => e.remove());
  stopSprings(M.machS); M.machS = { o: 1, s: 1 }; applyDim(M.machS);
  stopSprings(M.flapS); M.flapS = { s: 1 }; M.flap.removeAttribute('transform');
  stopSprings(M.knobS); setKnob(0); setLights(0, true);
  M.prompt.style.top = ''; M.drops = []; M.chosen = null;
}
async function openMachine() {
  M.gen++;
  M.run = 0; M.haul = []; M.quick = false; renderHaul();
  M.out.clear(); M.busy = true; M.name.innerHTML = ''; M.btns.innerHTML = '';
  resetStage(); setPetPos(PET_OFF);
  fillPile(); knobReady(false); setPrompt(''); renderSources(false);
  await wait(S.reduce ? 0 : 260);
  await armMachine(true);
}
// a coin flips off the sign and drops into the slot
async function coinIn(i, ms, delay = 0) {
  if (delay) await wait(delay);
  const coin = coinShape(0, 0, 9); M.fx.append(coin);
  const from = { x: MX - 17, y: SIGN_Y }, to = SLOT_AT, ctrl = { x: lerp(from.x, to.x, .5) + 70 + (i - 1) * 10, y: from.y - 30 };
  await tween(S.reduce ? 0 : ms, (t, raw) => {
    const u = 1 - t, x = u * u * from.x + 2 * u * t * ctrl.x + t * t * to.x, y = u * u * from.y + 2 * u * t * ctrl.y + t * t * to.y;
    const flip = Math.abs(Math.cos(raw * Math.PI * 2.5)), sq = raw > .86 ? 1 - (raw - .86) / .14 : 1, k = lerp(1, .8, t);
    coin.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(Math.max(.18, flip) * k).toFixed(3)} ${(k * sq).toFixed(3)})`);
  }, eio);
  coin.remove(); glow(M.slotGlow, 1, 360);
}
async function armMachine(fresh) {
  const g = M.gen;
  M.busy = true; M.name.innerHTML = ''; M.btns.innerHTML = '';
  if (remaining().length === 0) {
    setLights(0); knobReady(false); renderSources(false);
    setPrompt(`All ${DECOR.length} collected`, `Coins keep piling up for the next batch of items. You have ${S.coins}.`);
    M.busy = false; return;
  }
  if (S.offer) {
    // its coins went in earlier (the page was left before a capsule was picked): the same capsules come out
    setPrompt(''); renderSources(false); setLights(3); knobReady(true);
    setPrompt(S.tour ? '' : 'Turn the knob');
    if (S.tour) tourStep('knob');
  } else if (S.coins >= 3) {
    setPrompt(''); renderSources(false); setLights(0);
    const offer = await ask('spin'); if (stale(g)) return;
    if (!offer || !offer.items?.length) { S.coins = offer?.coins ?? S.coins; renderSign(); M.busy = false; return armMachine(fresh); }
    takeOffer(offer);
    const start = offer.coins + 3;
    if (M.quick) {
      // repeat spins: the three coins go in together, quicker
      S.coins = offer.coins; renderSign(true);
      await Promise.all([0, 1, 2].map(i => coinIn(i, 320, S.reduce ? 0 : i * 60)));
      if (stale(g)) return; setLights(3); sfx('coin_slot', 2); hap('light');
    } else
    // three coins flip into the slot, one by one; one light comes on for each
    for (let i = 0; i < 3; i++) {
      S.coins = start - i - 1; renderSign(true);
      await coinIn(i, fresh ? 520 : 440); if (stale(g)) return;
      sfx('coin_slot', i); hap('light'); setLights(i + 1);
      await wait(S.reduce ? 60 : 90); if (stale(g)) return;
    }
    knobReady(true);
    setPrompt(S.tour ? '' : 'Turn the knob');
    if (S.tour) tourStep('knob');
  } else {
    setLights(S.coins); knobReady(false);
    const need = 3 - S.coins;
    setPrompt(`${need} more coin${need > 1 ? 's' : ''} to spin`, restDay() ? 'Take it easy today and your rest coin comes tomorrow' : 'Today’s coins');
    renderSources(true);
  }
  M.busy = false;
  // Machine.auto(true) can come while the coins are still going in: it turns the knob once they are
  if (S.autoplay && M.ready && !M.spinning) setTimeout(() => { if (!stale(g) && S.autoplay) autoTurn(); }, 400);
}
function takeOffer(offer) {
  S.offer = { items: offer.items.slice(), welcome: !!offer.welcome };
  S.tour = !!offer.welcome;
  Object.assign(S.icons, offer.icons || {});
  if (offer.coins != null) S.coins = offer.coins;
}

// ---------- the knob: drag it round (it keeps going a little when you let go), or tap it ----------
function bindKnob() {
  const svg = M.svg; let drag = null;
  const angleAt = p => Math.atan2(p.y - KNOB.y, p.x - KNOB.x) * 180 / Math.PI;
  svg.addEventListener('pointerdown', e => {
    if (M.twist) return;
    const p = toLocal(e); if (Math.hypot(p.x - KNOB.x, p.y - KNOB.y) > KNOB.r + 34) return;
    if (!M.ready || M.busy || M.spinning) { if (!M.busy && !M.spinning && !M.chosen) { file('soft_no', .8); M.knob.animate([{ transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'translateX(0)' }], { duration: 260 }); } return; }
    stopSprings(M.knobS);
    drag = { a: angleAt(p), moved: 0, t: performance.now(), w: 0 }; M.knobDrag = true; svg.setPointerCapture(e.pointerId); e.preventDefault();
  });
  svg.addEventListener('pointermove', e => {
    if (!drag) return; const p = toLocal(e), a = angleAt(p); let d = a - drag.a; if (d > 180) d -= 360; if (d < -180) d += 360; drag.a = a;
    const now = performance.now(), dt = Math.max(1, now - drag.t) / 1000; drag.t = now; drag.moved += Math.abs(d);
    if (d > 0) { turnTo(M.angle + Math.min(d, 50)); drag.w = lerp(drag.w, d / dt, .5); }
  });
  const end = () => { if (!drag) return; const { moved } = drag, w = performance.now() - drag.t > 90 ? 0 : drag.w; drag = null; M.knobDrag = false; if (!M.ready || M.spinning) return; if (moved < 6) autoTurn(); else coast(w); };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  M.knob.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && M.ready) { e.preventDefault(); autoTurn(); } });
  // VoiceOver: a double tap on the knob turns it
  M.knob.addEventListener('click', e => { if (e.detail === 0 && M.ready && !M.spinning) autoTurn(); });
}
function turnTo(a) {
  if (!M.ready || M.spinning) return;
  const before = M.angle; setKnob(Math.min(360, a)); hideHint();
  const ticks = Math.floor(M.angle / 45) - Math.floor(before / 45);
  for (let i = 0; i < ticks; i++) onDetent(Math.floor(before / 45) + i + 1);
  if (M.angle >= 360) { M.ready = false; M.spinning = true; spun(); }
}
// every click: a tick, and the stirrer at the bottom bumps a few capsules
function onDetent(n) {
  sfx('knob_tick', n); hap('selection');
  if (S.reduce || !M.P.b.length) return;
  const low = M.P.b.filter(p => p.y > DOME.y + 20 && !p.held);
  for (let i = 0; i < 6 && low.length; i++) { const p = low.splice(Math.floor(Math.random() * low.length), 1)[0]; M.P.kick(p, rnd(-140, 140), -rnd(260, 470)); }
  runPile();
}
// let go mid-turn: it keeps going, slows down, a click costs a little speed, then it settles into a click
function coast(w) {
  let v = clamp(w, 0, 900); if (v < 60) v = 0;
  tick(dt => {
    if (!M.ready || M.knobDrag || M.spinning) return false;
    v *= Math.exp(-2.6 * dt);
    if (v < 40) { settleKnob(); return false; }
    const a0 = M.angle; turnTo(M.angle + v * dt);
    if (Math.floor(M.angle / 45) !== Math.floor(a0 / 45)) v *= .9;
  });
}
function settleKnob() {
  const tgt = Math.round(M.angle / 45) * 45; if (Math.abs(tgt - M.angle) < .1) return;
  const st = M.knobS; stopSprings(st); st.a = M.angle; st._v = { a: 0 };
  spring(st, { a: tgt }, s => { if (!M.ready || M.spinning) return; if (s.a > M.angle) turnTo(s.a); else setKnob(s.a); }, { k: 300, c: 26 });
}
// a tap: a hand turning it, speeding up, with a little drag at each click
function autoTurn() {
  if (!M.ready || M.spinning) return Promise.resolve();
  hideHint(); stopSprings(M.knobS);
  let v = 120; const vmax = M.quick ? 820 : 470, acc = M.quick ? 1800 : 900, drag = M.quick ? .8 : .62;
  return new Promise(res => tick(dt => {
    if (!M.ready || M.knobDrag || M.spinning) { res(); return false; }
    v = Math.min(v + acc * dt, vmax);
    const a0 = M.angle; turnTo(M.angle + v * dt);
    if (Math.floor(M.angle / 45) !== Math.floor(a0 / 45)) v *= drag;
  }));
}
async function spun() {
  const g = M.gen;
  sfx('knob_clunk'); hap('rigid'); thump(1);
  const ks = M.knobS; stopSprings(ks); ks.a = 360; ks._v = { a: 260 }; spring(ks, { a: 360 }, s => M.knobRot.setAttribute('transform', `rotate(${s.a.toFixed(2)})`), { k: 260, c: 10 });
  setLights(0); knobReady(false); setPrompt('');
  clearTour();
  // what drops is the offer the app made when the coins went in
  const ids = S.offer.items.slice();
  ids.forEach(id => M.out.add(id));
  await release(ids); if (stale(g)) return;
  await drop(ids); if (stale(g)) return;
  M.spinning = false;
  if (ids.length === 1) { await wait(200); return choose(M.drops[0]); }
  setPrompt('Pick one', ids.length === 2 ? 'The other one goes back in' : 'The other two go back in');
  addCapLabels();
  M.drops.forEach(c => { c.style.cursor = 'pointer'; c.addEventListener('click', () => choose(c), { once: true }); c.addEventListener('keydown', e => { if (e.key === 'Enter') choose(c); }); });
  // the debug demo (Machine.auto) picks the middle one
  if (S.autoplay) setTimeout(() => { if (!stale(g) && S.autoplay && !M.chosen) choose(M.drops[Math.floor(ids.length / 2)]); }, 900);
}
// the dome swirls once; the capsules nearest the bottom gate go out, one after another
async function release(ids) {
  const g = M.gen, gate = { x: DOME.x, y: DOME.y + DOME.r };
  if (!S.reduce) { M.P.swirl = 1800; runPile(); await wait(M.quick ? 240 : 420); M.P.swirl = 0; }
  for (const id of ids) {
    if (stale(g)) return;
    const free = M.P.b.filter(q => !q.held).sort((a, b) => Math.hypot(a.x - gate.x, a.y - gate.y) - Math.hypot(b.x - gate.x, b.y - gate.y));
    if (!free.length) continue;
    const near = free.slice(0, 5);
    let p = near.find(q => q.id === id) || near.find(q => q.slot === BY_ID[id].slot);
    if (!p) { p = free[0]; const c = capsule(id); p.cap.replaceWith(c); p.cap = c; p.slot = BY_ID[id].slot; }
    p.held = true; p.id = id;
    const c = p.cap, a = { x: p.x, y: p.y }, out = () => { const i = M.P.b.indexOf(p); if (i >= 0) M.P.b.splice(i, 1); c.remove(); runPile(); };
    if (S.reduce) out();
    else tween(240, t => { p.x = lerp(a.x, gate.x, t); p.y = lerp(a.y, gate.y + p.r * 2.4, t * t); p.px = p.x; p.py = p.y; c._x = p.x; c._y = p.y; place(c); }, x => x).then(out);
    await wait(S.reduce ? 0 : M.quick ? 110 : 170);
  }
}
// out of the chute toward you: an arc, a squash on landing, two small bounces, then it rolls upright
async function drop(ids) {
  const g = M.gen, n = ids.length, xs = n === 1 ? [MX] : n === 2 ? [150, 252] : [113, 201, 289], q = M.quick;
  M.drops = [];
  await wait(S.reduce ? 0 : q ? 60 : 160);
  await Promise.all(ids.map(async (id, i) => {
    await wait(S.reduce ? 0 : i * (q ? 150 : 230)); if (stale(g)) return;
    if (i === 0) flap(true);
    glow(M.chuteGlow, .9, 500);
    const c = capsule(id);
    const sh = sv('ellipse', { cx: xs[i], cy: TRAY_Y + 30, rx: 26, ry: 5, fill: 'var(--floor)', opacity: 0 }); c._shadow = sh;
    M.tray.append(sh, c); M.drops[i] = c; c._index = i;
    const to = { x: xs[i], y: TRAY_Y }, from = { x: CHUTE.x, y: CHUTE.y + 2 }, s0 = 1.15;
    Object.assign(c, { _x: from.x, _y: from.y, _s: s0, _r: rnd(-40, 40) }); place(c);
    if (S.reduce) { Object.assign(c, { _x: to.x, _y: to.y, _s: TRAY_S, _r: 0 }); place(c); sh.setAttribute('opacity', .9); sfx('drop_tok', i); hap('soft'); }
    else {
      const spin = (to.x - from.x) / 220 * 9;
      await tween(q ? 320 : 420, (t, raw) => {
        c._x = lerp(from.x, to.x, raw); c._y = lerp(from.y, to.y, raw) - Math.sin(raw * Math.PI) * 54 * (1 - raw * .35);
        c._s = lerp(s0, TRAY_S, eo3(raw)); c._r += spin; place(c);
        sh.setAttribute('cx', c._x.toFixed(1)); sh.setAttribute('rx', (26 * raw).toFixed(1)); sh.setAttribute('opacity', (raw * .9).toFixed(2));
      }, x => x);
      if (stale(g)) return;
      sfx('drop_tok', i); hap('soft'); squash(c, 1);
      for (const [hgt, ms] of q ? [[9, 180]] : [[16, 260], [5, 160]]) {
        await tween(ms, (t, raw) => { c._y = to.y - Math.sin(raw * Math.PI) * hgt; place(c); sh.setAttribute('rx', (26 - hgt * .4 * Math.sin(raw * Math.PI)).toFixed(1)); }, x => x);
        squash(c, hgt / 22);
      }
      const a0 = c._r, aT = Math.round(a0 / 360) * 360;
      await tween(q ? 200 : 380, t => { c._r = lerp(a0, aT, t); place(c); });
      c._r = 0; place(c);
    }
    c.setAttribute('role', 'button'); c.setAttribute('tabindex', '0');
    c.setAttribute('aria-label', `${SLOT_NAME[BY_ID[id].slot]} capsule`);
    if (i === n - 1) flap(false);
  }));
}
function addCapLabels() {
  for (const c of M.drops) {
    const t = sv('text', { x: c._x, y: c._y + 54, 'text-anchor': 'middle', 'font-family': 'ui-rounded, Nunito, system-ui', 'font-weight': 800, 'font-size': 12, fill: 'var(--ink2)', class: 'caplabel' });
    t.textContent = SLOT_NAME[BY_ID[c._item].slot]; M.tray.append(t);
  }
}
// pick one: the other two roll back into the chute; yours floats up to the middle while the machine steps back
async function choose(c) {
  if (M.chosen) return; M.chosen = c; const g = M.gen; sfx('pick'); hap('selection');
  // the app books it now: what's inside is yours even if you leave before it's open
  const picked = ask('pick', { index: c._index ?? 0 });
  M.tray.querySelectorAll('.caplabel').forEach(t => t.remove());
  setPrompt('');
  const others = M.drops.filter(x => x && x !== c);
  if (others.length) { sfx('roll_back'); flap(true); }
  const backs = others.map(async (o, i) => {
    await wait(S.reduce ? 0 : i * 110); const a = { x: o._x, y: o._y, s: o._s };
    tween(S.reduce ? 0 : 300, t => o._shadow.setAttribute('opacity', (.9 * (1 - t)).toFixed(2)));
    await tween(S.reduce ? 0 : 520, (t, raw) => { o._x = lerp(a.x, CHUTE.x, t); o._y = lerp(a.y, CHUTE.y, t) - Math.sin(raw * Math.PI) * 30; o._s = lerp(a.s, 1, t); o._r += 8; o._o = 1 - Math.max(0, (raw - .78) / .22); place(o); }, eio);
    o.remove(); o._shadow.remove(); M.out.delete(o._item);
  });
  Promise.all(backs).then(() => flap(false));
  sfx('bubble_up');
  tween(S.reduce ? 0 : 260, t => c._shadow.setAttribute('opacity', (.9 * (1 - t)).toFixed(2))).then(() => c._shadow.remove());
  dim(true); spot(true);
  const ps = { x: c._x, y: c._y, s: c._s, a: c._r };
  await spring(ps, { x: STAGE.x, y: STAGE.y, s: STAGE_S, a: 0 }, v => { c._x = v.x; c._y = v.y; c._s = v.s; c._r = v.a; place(c); }, { k: 150, c: 19 });
  await Promise.all(backs);
  if (stale(g)) return;
  const got = await picked; if (stale(g)) return;
  S.offer = null;
  if (got?.item) { if (got.icon) S.icons[got.item] = got.icon; c._item = got.item; }
  if (got?.coins != null) S.coins = got.coins;
  refill(others.map(o => o._item));
  // it hovers gently until you open it
  c._float = true; const t0 = performance.now();
  if (!S.reduce) tick(() => { if (!c._float || !c.isConnected) return false; const k = (performance.now() - t0) / 1000; c._y = STAGE.y + Math.sin(k * 2.2) * 3; c._r = Math.sin(k * 1.6) * 2.5; place(c); });
  M.twist = true;
  setPrompt(S.tour ? '' : 'Twist to open', null);
  M.prompt.style.top = '540px';
  const opened = twistToOpen(c, STAGE, M.svg, M.fx);
  if (S.tour) tourStep('twist');
  await opened; if (stale(g)) return;
  clearTour();
  c._float = false; c._r = 0; c._y = STAGE.y; place(c);
  M.twist = false; M.prompt.style.top = ''; setPrompt('');
  await reveal(c, got);
}
// rotate the top half 150° to open it
function twistToOpen(c, at, svg, fxLayer) {
  return new Promise(resolve => {
    let angle = 0, drag = null, done = false;
    const ring = sv('g', { opacity: .9, 'pointer-events': 'none' });
    const rr = CAP_R * c._s + 16;
    ring.append(sv('path', { d: `M${at.x - rr} ${at.y - 8}A${rr} ${rr} 0 0 1 ${at.x - 8} ${at.y - rr}`, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 4.5, 'stroke-linecap': 'round' }),
      sv('path', { d: `M${at.x - 16} ${at.y - rr - 7}l9 7-9 7`, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 4.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
      sv('path', { d: `M${at.x + rr} ${at.y + 8}A${rr} ${rr} 0 0 1 ${at.x + 8} ${at.y + rr}`, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 4.5, 'stroke-linecap': 'round' }),
      sv('path', { d: `M${at.x + 16} ${at.y + rr + 7}l-9-7 9-7`, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 4.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    fxLayer.append(ring);
    if (!S.reduce) ring.animate([{ opacity: .3 }, { opacity: 1 }, { opacity: .3 }], { duration: 1500, iterations: Infinity });
    c.setAttribute('role', 'button'); c.setAttribute('tabindex', '0'); c.setAttribute('aria-label', 'Open the capsule');
    const angleAt = p => Math.atan2(p.y - at.y, p.x - at.x) * 180 / Math.PI;
    const set = a => { const prev = angle; angle = clamp(a, 0, 150); c._top.setAttribute('transform', `rotate(${(angle * .9).toFixed(1)})`); ring.getAnimations?.().forEach(x => x.cancel()); ring.setAttribute('opacity', 0);
      const ticks = Math.floor(angle / 30) - Math.floor(prev / 30); for (let i = 0; i < ticks; i++) { sfx('twist_tick'); hap('selection'); }
      if (angle >= 150 && !done) finish(); };
    const finish = () => { done = true; cleanup(); resolve(); };
    const down = e => { const p = toLocal(e); if (Math.hypot(p.x - at.x, p.y - at.y) > rr + 30) return; drag = { a: angleAt(p), moved: 0, t0: performance.now(), x: p.x, y: p.y }; svg.setPointerCapture(e.pointerId); e.preventDefault(); };
    const move = e => { if (!drag) return; const p = toLocal(e); const a = angleAt(p); let d = a - drag.a; if (d > 180) d -= 360; if (d < -180) d += 360; drag.a = a; drag.moved += Math.hypot(p.x - drag.x, p.y - drag.y); drag.x = p.x; drag.y = p.y; if (d > 0) set(angle + Math.min(d, 30)); };
    const up = async () => { if (!drag) return; const quick = drag.moved < 8 && performance.now() - drag.t0 < 450; drag = null; if (quick && angle < 10) { const s0 = angle; await tween(620, t => set(s0 + (150 - s0) * t), eio); } };
    const key = async e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); await tween(620, t => set(150 * t), eio); } };
    // VoiceOver: a double tap opens it
    const click = async e => { if (e.detail === 0 && !done && angle < 10) await tween(620, t => set(150 * t), eio); };
    svg.addEventListener('pointerdown', down); svg.addEventListener('pointermove', move); svg.addEventListener('pointerup', up); c.addEventListener('keydown', key); c.addEventListener('click', click);
    const cleanup = () => { ring.remove(); svg.removeEventListener('pointerdown', down); svg.removeEventListener('pointermove', move); svg.removeEventListener('pointerup', up); c.removeEventListener('keydown', key); c.removeEventListener('click', click); };
    M.twistCleanup = () => { done = true; cleanup(); };
    M.autoTwist = async () => { if (!done) await tween(620, t => set(150 * t), eio); };
    if (S.autoplay) setTimeout(() => M.autoTwist(), 50);
  });
}
// the halves spring apart and fade, with a soft flash
async function burst(c, layer, at) {
  file('gift_open'); hap('success');
  if (S.reduce) { await tween(160, t => { c._o = 1 - t; place(c); }); c.remove(); return; }
  const flash = sv('circle', { cx: at.x, cy: at.y, r: 20, fill: 'url(#g-flash)', opacity: .95, 'pointer-events': 'none' }); layer.append(flash);
  tween(460, t => { flash.setAttribute('r', (20 + 160 * t).toFixed(1)); flash.setAttribute('opacity', (.95 * (1 - t)).toFixed(3)); }).then(() => flash.remove());
  await tween(520, t => {
    c._top.setAttribute('transform', `translate(${(-10 * t).toFixed(1)} ${(-30 * t).toFixed(1)}) rotate(${(135 + 40 * t).toFixed(1)})`);
    c._bot.setAttribute('transform', `translate(0 ${(10 * t).toFixed(1)}) rotate(${(12 * t).toFixed(1)})`);
    c._over.setAttribute('opacity', Math.max(0, 1 - t * 3).toFixed(3));
    c._o = 1 - Math.max(0, (t - .25) / .75); place(c);
  });
  c.remove();
}
// behind what came out: a pool of light and slow rays, a few twinkles
function spot(on) {
  if (!M.spotEl) { M.spotEl = sv('circle', { cx: STAGE.x, cy: STAGE.y, r: 114, fill: 'url(#g-spot)', opacity: 0 }); M.fxBack.prepend(M.spotEl); }
  const el = M.spotEl;
  return spring(M.spotS, { o: on ? 1 : 0, s: on ? 1 : .6 }, s => { el.setAttribute('opacity', clamp(s.o, 0, 1).toFixed(3)); el.setAttribute('r', (190 * Math.max(.1, s.s)).toFixed(1)); }, { k: 90, c: 18 });
}
function raysOn() {
  raysOff(true);
  const rays = sv('g', { opacity: 0, transform: `translate(${STAGE.x} ${STAGE.y})` }), inner = sv('g', {}); rays.append(inner);
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, w = .085; inner.append(sv('path', { d: `M0 0L${(Math.cos(a - w) * 230).toFixed(1)} ${(Math.sin(a - w) * 230).toFixed(1)}L${(Math.cos(a + w) * 230).toFixed(1)} ${(Math.sin(a + w) * 230).toFixed(1)}Z`, fill: 'url(#g-ray)' })); }
  M.fxBack.append(rays); M.rays = rays; M.raysS = { o: 0 };
  raysTo(.8);
  const t0 = performance.now();
  if (!S.reduce) tick(() => { if (M.rays !== rays) return false; inner.setAttribute('transform', `rotate(${((performance.now() - t0) / 1000 * 9).toFixed(2)})`); });
}
function raysTo(o) { const r = M.rays; if (!r) return; return spring(M.raysS, { o }, s => r.setAttribute('opacity', clamp(s.o, 0, 1).toFixed(3)), { k: 60, c: 14 }); }
function raysOff(now) {
  const r = M.rays; if (!r) return; M.rays = null; stopSprings(M.raysS);
  if (now || S.reduce) { r.remove(); return; }
  const o0 = +r.getAttribute('opacity') || 0; tween(320, t => r.setAttribute('opacity', (o0 * (1 - t)).toFixed(3))).then(() => r.remove());
}
function twinkles() {
  if (S.reduce) return;
  for (let i = 0; i < 9; i++) {
    const a = rnd(0, Math.PI * 2), r = rnd(86, 150), x = STAGE.x + Math.cos(a) * r, y = STAGE.y + Math.sin(a) * r * .9, sz = rnd(4, 8);
    const sp = sparkle(x, y, sz, 'var(--twinkle)'); M.fx.append(sp);
    setTimeout(() => tween(900, (t, raw) => sp.setAttribute('transform', `translate(${x.toFixed(1)} ${(y - raw * 14).toFixed(1)}) scale(${Math.sin(raw * Math.PI).toFixed(3)}) rotate(${(raw * 120).toFixed(0)})`), x => x).then(() => sp.remove()), 120 + i * 90);
  }
}
function confetti(at, n = 16, spread = 120) {
  if (S.reduce) return;
  const cols = Object.values(SLOT_COLOR).concat('#D9D387');
  for (let i = 0; i < n; i++) {
    const d = h('span', { class: 'confetti', style: `left:${at.x}px;top:${at.y}px;background:${cols[i % cols.length]}` }); screen.append(d);
    const a = -Math.PI / 2 + (Math.random() - .5) * 2.6, v = spread * (.55 + Math.random() * .6);
    d.animate([{ transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * v}px, ${Math.sin(a) * v + 80}px) rotate(${Math.random() * 400}deg)`, opacity: 0 }],
      { duration: 1100 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.4,1)' }).finished.then(() => d.remove());
  }
}
function wellEl(id, size = 128) { return h('div', { class: 'well', style: `width:${size}px;height:${size}px` }, h('img', { src: icon(id), alt: '', style: `width:${size * .81}px;height:${size * .81}px` })); }
// what came out: the item itself, big, on a soft shadow; it pops in on a spring and hovers
function revealItem(id, x, y, size, delay) {
  const el = h('div', { class: 'ritem', style: `width:${size}px;height:${size}px` }, h('span', { class: 'rshadow' }), h('img', { src: icon(id), alt: '' }));
  const it = { el, id, x, y, size, s: S.reduce ? 1 : .2, dy: S.reduce ? 0 : 10, fy: 0, o: 0 };
  M.s.append(el); setItem(it);
  if (S.reduce) tween(200, t => { it.o = t; setItem(it); });
  else setTimeout(() => { if (!el.isConnected) return; it.o = 1; spring(it, { s: 1, dy: 0 }, setItem, { k: 230, c: 15 }); }, delay);
  return it;
}
function setItem(it) { it.el.style.transform = `translate(${(it.x - it.size / 2).toFixed(1)}px, ${(it.y + it.dy + it.fy - it.size / 2).toFixed(1)}px) scale(${Math.max(0, it.s).toFixed(3)})`; it.el.style.opacity = clamp(it.o, 0, 1).toFixed(3); }
function floatItems(its) {
  M.floatOn = true; if (S.reduce) return; const t0 = performance.now(), on = {}; M.floatTag = on;
  tick(() => { if (!M.floatOn || M.floatTag !== on) return false; const k = (performance.now() - t0) / 1000; for (const it of its) if (it.s > .95) { it.fy = Math.sin(k * 2 + it.x) * 3; setItem(it); } });
}
function nameBlock(items, opts = {}) {
  const box = h('div', {});
  const total = DECOR.length;
  if (opts.last) box.append(h('div', { class: 'tagnew' }, `All ${total}!`), h('h3', {}, 'That’s the whole wardrobe'), h('p', {}, `${BY_ID[items[0]].name} · ${SLOT_NAME[BY_ID[items[0]].slot]} · ${total} of ${total}`));
  else { const d = BY_ID[items[0]]; const [c, t] = slotCount(d.slot); box.append(h('div', { class: 'tagnew' }, opts.welcome ? 'A welcome gift' : 'New'), h('h3', {}, d.name), h('p', {}, `${SLOT_NAME[d.slot]} · ${c} of ${t}` + (opts.onPet ? ` · on ${S.pet.name}` : opts.bag ? ' · in Dress up' : ''))); }
  return box;
}
async function reveal(c, got) {
  const g = M.gen;
  const items = [c._item];
  items.forEach(id => { S.owned.add(id); M.out.delete(id); }); M.lastSlot = BY_ID[items[0]].slot;
  const last = got?.last ?? remaining().length === 0;
  M.run++; M.haul.push(...items);
  const quick = M.run >= 2 && !S.tour && !last;
  const opened = burst(c, M.fx, STAGE);
  await wait(S.reduce ? 0 : 90); if (stale(g)) return;
  renderSign();
  raysOn(); twinkles();
  // the item shows itself for a moment
  const its = items.map(id => revealItem(id, STAGE.x, STAGE.y, 158, 0));
  floatItems(its);
  if (last) { file('big_cheer'); hap('bigcheer'); confetti({ x: STAGE.x, y: STAGE.y + 10 }, 34, 190); }
  const welcome = S.tour;
  M.name.innerHTML = ''; M.name.style.top = '566px'; M.name.classList.remove('narrow', 'compact'); M.name.append(nameBlock(items, { last, welcome }));
  M.name.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 360, fill: 'backwards', delay: 300, easing: 'cubic-bezier(.2,.9,.3,1)' });
  await opened;
  await wait(S.autoplay ? 400 : quick ? 700 : 1150); if (stale(g)) { its.forEach(it => it.el.remove()); return; }
  M.floatOn = false;
  if (quick) {
    // into this visit's haul (top left); the pet keeps the look it has
    const to = centerOf(M.haulEl.hidden ? (M.haulEl.hidden = false, M.haulEl) : M.haulEl);
    await Promise.all(its.map(async (it, i) => {
      await wait(S.reduce ? 0 : i * 140); it.el.querySelector('.rshadow').style.opacity = 0;
      const a = { x: it.x, y: it.y + it.fy, s: it.s }; it.fy = 0; it.dy = 0;
      await tween(S.reduce ? 0 : 420, t => { it.x = lerp(a.x, to.x, t); it.y = lerp(a.y, to.y, t) - Math.sin(t * Math.PI) * 40; it.s = lerp(a.s, 26 / it.size, t); it.o = 1 - Math.max(0, (t - .6) / .4); setItem(it); }, eio);
      it.el.remove();
    }));
    if (stale(g)) return;
    renderHaul(true); sfx('pick'); hap('selection');
    raysOff(); spot(false); dim(false);   // no pet here, so the machine comes back while you decide
    M.name.innerHTML = ''; M.name.style.top = '626px'; M.name.classList.add('compact'); M.name.append(nameBlock(items, { bag: true }));   // under the machine, which is back
    M.name.setAttribute('aria-label', items.map(id => `${BY_ID[id].name}, new. It’s in Dress up.`).join(' '));
    runButtons();
    return;
  }
  // then the pet rises into the light and the item goes on
  raysTo(.35);
  await movePet(PET_MID, 520);
  const headY = { head: 372, eyes: 430, mouth: 452, neck: 470, back: 450 };
  await Promise.all(its.map(async (it, i) => {
    const sl = BY_ID[it.id].slot;
    await wait(S.reduce ? 0 : i * 160); it.el.querySelector('.rshadow').style.opacity = 0;
    const a = { x: it.x, y: it.y + it.fy, s: it.s }; it.fy = 0; it.dy = 0;
    await tween(S.reduce ? 0 : 420, t => { it.x = lerp(a.x, MX, t); it.y = lerp(a.y, headY[sl], t) - Math.sin(t * Math.PI) * 30; it.s = lerp(a.s, 32 / it.size, t); it.o = 1 - Math.max(0, (t - .6) / .4); setItem(it); }, eio);
    it.el.remove(); if (stale(g)) return; S.worn[sl] = it.id; M.pet.configure({ decor: decorList() }); post({ type: 'wear', id: it.id }); file('wear_on_' + sl); hap('selection');
  }));
  if (stale(g)) return;
  if (last) M.pet.call('celebrate', 'bigcheer'); else { M.pet.react('mirror'); setTimeout(() => file('mirror', .8), 300); }
  M.name.innerHTML = ''; M.name.append(nameBlock(items, { last, onPet: true, welcome }));
  M.name.setAttribute('aria-label', items.map(id => `${BY_ID[id].name}, new. ${S.pet.name} is wearing it.`).join(' '));
  M.btns.innerHTML = '';
  if (last) {
    if (S.canShare) M.btns.append(h('button', { class: 'pill primary', onclick: () => post({ type: 'share' }) }, 'Share'));
    M.btns.append(h('button', { class: 'pill ' + (S.canShare ? 'secondary' : 'primary'), onclick: () => afterResult(items, true) }, 'Keep on'));
  }
  else if (canSpin() && !welcome) M.btns.append(spinAgainBtn(), h('button', { class: 'pill secondary', onclick: () => { takeOff(items); runButtons(); } }, 'Take off'));
  else M.btns.append(h('button', { class: 'pill primary', onclick: () => afterResult(items, true) }, 'Keep on'), h('button', { class: 'pill secondary', onclick: () => afterResult(items, false) }, 'Take off'));
}
// back to the machine: the pet sinks, the light goes, the machine steps forward again
async function backToMachine(petMs) {
  if (M.petPos !== PET_OFF) await movePet(PET_OFF, petMs);
  raysOff(); spot(false); dim(false);
  stopSprings(M.knobS); setKnob(0);
}
// ---------- spinning again and again (lots of coins saved) ----------
const canSpin = () => S.coins >= 3 && remaining().length > 0;
function spinAgainBtn() {
  const k = Math.min(Math.floor(S.coins / 3), remaining().length);   // never promise more spins than items still to win
  return h('button', { class: 'pill primary', 'aria-label': `Spin again, ${plural(k, 'spin')} left`, onclick: () => spinAgain() }, h('span', { class: 'pillrow' }, 'Spin again', h('em', { class: 'pcount' }, `${k} left`)));
}
function runButtons() {
  M.btns.innerHTML = '';
  if (canSpin()) M.btns.append(spinAgainBtn(), h('button', { class: 'pill secondary', onclick: () => finishRun() }, 'Done'));
  else M.btns.append(h('button', { class: 'pill primary', onclick: () => finishRun() }, 'Done'));
}
function takeOffItems(items) {
  for (const id of items) { const sl = BY_ID[id].slot; if (S.worn[sl] === id) { delete S.worn[sl]; post({ type: 'takeOff', id }); } }
  M.pet.configure({ decor: decorList() }); file('wear_off'); hap('selection');
}
function takeOff(items) {
  takeOffItems(items);
  M.name.innerHTML = ''; M.name.append(nameBlock(items, { bag: true }));
}
async function spinAgain() {
  const g = M.gen;
  M.btns.innerHTML = ''; M.name.innerHTML = ''; M.chosen = null; M.drops = []; M.quick = true; renderHaul();
  await backToMachine(320); if (stale(g)) return;
  await armMachine(false);
}
function renderHaul(bump) {
  const el = M.haulEl, n = M.haul.length;
  el.hidden = !(M.quick && n); el.innerHTML = '';
  M.haul.slice(-3).forEach(id => el.append(h('img', { src: icon(id), alt: '' })));
  el.append(h('b', {}, `${n} new`)); el.setAttribute('aria-label', `${plural(n, 'new item')} this time`);
  if (bump && !S.reduce) el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
}
async function finishRun() {
  M.btns.innerHTML = ''; M.name.innerHTML = '';
  if (M.haul.length >= 2) await runSummary();
  leaveMachine();
}
// what you got this visit, in one card; the new ones wait in Dress up with a dot
function runSummary() {
  return new Promise(resolve => {
    const items = M.haul.slice(), n = items.length, worn = items.find(id => S.worn[BY_ID[id].slot] === id);
    const grid = h('div', { class: 'haulgrid' }, ...items.slice(0, n > 10 ? 9 : 10).map(id => wellEl(id, 60)));
    if (n > 10) grid.append(h('div', { class: 'more' }, `+${n - 9}`));
    const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-label': `This time, ${n} new items` },
      h('div', { class: 'tagnew' }, 'This time'),
      h('h3', {}, `${n} new items`), grid,
      h('p', {}, worn ? `${S.pet.name} is wearing the ${BY_ID[worn].name.toLowerCase()}. The rest are in Dress up with a dot.` : 'They’re in Dress up, each with a dot.'),
      h('button', { class: 'pill primary', onclick: () => { sheet.remove(); dimEl.remove(); resolve(); } }, 'See them in Dress up'));
    const dimEl = h('div', { class: 'dim' });
    M.s.append(dimEl, sheet); file('gift_open', .6); hap('success');
    sheet.animate(S.reduce ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'translateY(110%)' }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.9,.3,1)' });
  });
}
async function afterResult(items, keep) {
  if (!keep) takeOffItems(items);
  M.btns.innerHTML = ''; M.name.innerHTML = ''; M.chosen = null; M.drops = [];
  if (S.tour) { S.tour = false; return leaveMachine(); }
  if (M.haul.length >= 2) { await runSummary(); return leaveMachine(); }
  const g = M.gen;
  await backToMachine(420); if (stale(g)) return;
  await armMachine(false);
}
function leaveMachine() {
  clearTour();
  post({ type: 'leave', lastSlot: M.lastSlot || null });
}
function machineNote() {
  const n = h('div', { class: 'note', role: 'dialog', style: 'right:16px;top:116px' },
    h('h4', {}, 'How the capsule machine works'),
    h('ol', { html: `<li><i>1</i><span><b>3 coins = 1 spin.</b> You get a coin the first time you open Ovenpals each day, one for a workout and one for an on-time night. On a WHOOP red day, taking it easy (strain 10 or less) counts as your workout; that coin arrives the next morning.</span></li>
      <li><i>2</i><span><b>Every capsule is an item you don’t have yet.</b> The three that drop are picked at random from what’s left.</span></li>
      <li><i>✦</i><span><b>A disciplined week brings a wish coin.</b> Use it in Dress up to pick any item you don’t have.</span></li>` }));
  modal(n, M.s);
}
function modal(node, host) {
  const sc = h('div', { class: 'scrim', onclick: () => { sc.remove(); node.remove(); } });
  host.append(sc, node);
  node.animate(S.reduce ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
  return () => { sc.remove(); node.remove(); };
}

// ---------- the first visit: two steps of the welcome, with the pet's own words ----------
function hole(host, r, caption, capAt, step) {
  clearTour();
  const layer = h('div', { class: 'tourlayer' });
  const svg = sv('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, style: 'position:absolute;inset:0' });
  const k = r.rad ?? 28;
  svg.append(sv('path', { d: `M-60 -120H${W + 60}V${H + 120}H-60Z M${r.x + k} ${r.y}h${r.w - 2 * k}a${k} ${k} 0 0 1 ${k} ${k}v${r.h - 2 * k}a${k} ${k} 0 0 1-${k} ${k}h${-(r.w - 2 * k)}a${k} ${k} 0 0 1-${k}-${k}v${-(r.h - 2 * k)}a${k} ${k} 0 0 1 ${k}-${k}Z`, 'fill-rule': 'evenodd', fill: 'var(--scrim)' }));
  layer.append(svg);
  if (caption) layer.append(h('div', { class: 'tourcap', style: `left:${capAt.x}px;top:${capAt.y}px` },
    h('div', { class: 'who' }, S.petImage ? h('img', { src: S.petImage, alt: '' }) : '', S.pet.name.toUpperCase()), h('p', {}, caption), h('div', { class: 'foot' }, h('span', {}, step), h('span', {}, ''))));
  host.append(layer);
  if (!S.reduce) layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
  return layer;
}
function tourStep(which) {
  const s = M.s;
  if (which === 'knob') hole(s, { x: KNOB.x - 74, y: KNOB.y - 74, w: 148, h: 148, rad: 74 }, 'Turn the knob all the way round. You can also just tap it.', { x: 66, y: 590 }, 'WELCOME');
  if (which === 'twist') hole(s, { x: STAGE.x - 84, y: STAGE.y - 84, w: 168, h: 168, rad: 84 }, 'Twist it open.', { x: 66, y: 548 }, 'WELCOME');
}
function clearTour() { screen.querySelectorAll('.tourlayer').forEach(e => e.remove()); }

// ---------- the theme ----------
function applyTheme() {
  screen.classList.toggle('dark', !!S.dark); screen.classList.toggle('reduce', !!S.reduce);
  document.documentElement.style.background = S.dark ? '#121611' : '#EBE9E3';
  M.pet?.configure({ dark: S.dark, canvas: canvasHex(), calm: S.reduce });
}

// ---------- the app's side ----------
window.Machine = {
  /** Shows the machine. `st`: { dark, reduce, pet: {id, name}, petImage, worn: {slot: id}, coins,
   *  all: [{id, slot, name}], owned: [ids], offer: {items, welcome} | null, today: {opened, workout, night},
   *  restDay, icons: {id: url}, canShare } */
  open(st) {
    S = { ...S, ...st, owned: new Set(st.owned || []), icons: { ...(st.icons || {}) }, worn: { ...(st.worn || {}) } };
    S.tour = !!st.offer?.welcome;
    DECOR = (st.all || []).map(d => ({ ...d })); BY_ID = Object.fromEntries(DECOR.map(d => [d.id, d]));
    if (!M.pet) {
      M.pet = new PetView(M.petHost, { pet: S.pet.id, decor: decorList(), dark: S.dark, canvas: canvasHex(), rug: true, calm: S.reduce, interactive: false, box: { x: .1, y: .2, size: .8 } }, 'left:0;top:0;width:240px;height:290px');
    } else M.pet.configure({ pet: S.pet.id, decor: decorList() });
    applyTheme();
    openMachine();
  },
  /** The app's answer to a message that waits for one (spin, pick). */
  reply(type, data) { const r = waiting[type]; delete waiting[type]; r && r(data); },
  /** Light or dark, Reduce Motion. */
  configure(o = {}) { if (o.dark != null) S.dark = !!o.dark; if (o.reduce != null) S.reduce = !!o.reduce; applyTheme(); },
  /** For screenshots: the capsule opens by itself, the knob turns by itself. */
  auto(on) { S.autoplay = !!on; if (on && M.ready) autoTurn(); },
  _test: () => ({ S, M, choose: i => choose(M.drops[i]), twist: () => M.autoTwist?.(), again: () => spinAgain(), done: () => finishRun(), autoTurn }),
};

buildMachine(); fit(); applyTheme();
post({ type: 'ready' });
})();
