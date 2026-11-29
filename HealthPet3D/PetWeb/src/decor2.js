// ===================================================================================
// 第二批小装饰 · decorations, batch 2 (2026-11-27): 节日与文化 (festivals and pop culture).
// The user confirmed the list on 11-27: 33 pieces (25 proposed with 顶彩球 → 小丑帽 and 叼吐司 →
// 叼狗尾巴草, plus 8 from the reserve list). 11-28 after the first look: 猫耳 and 挂脖耳机 dropped,
// 蝙蝠领结 became the JK ribbon, so 31. The user finalised all 31 on 11-28 (正式定档). Same rules as batch 1 (PRD §5.4, the pets' design
// rules): flat solid colour, no outline, no shine, nothing thinner than ~1.5 units, round tips and
// corners, one or two features each, an alt colour wherever the main one would vanish on a pet.
// Ears are short and sit close to the head (11-27: the bunny ears were dropped for being too long).
// Every piece is flat (one layer), except the lantern (a float, like the light bulb).
// 11-28 round 3 (user: 插画相较于第一版有些简陋): every piece redrawn to batch 1's finish: two or three flat
// tones each (a shade, a band, a lining), one small detail that names it (a buckle, holly, bells, a cog,
// a coin, a lattice, pegs, a patch), thin strokes turned into tapered solid shapes; round things get batch 1's
// crescent of shade and one small shine (the pearls, the bubble gum).
// ===================================================================================

// (one block: its names stay out of the shared scope of the bundle)
{
/** Mirror an absolute M/L/C/Q path about x = 50. */
const mirX = (d) => d.replace(/(-?\d*\.?\d+) (-?\d*\.?\d+)/g, (_, x, y) => `${r2(100 - +x)} ${y}`);
/** Scale an absolute path of pairs of numbers (M L C Q only: no arcs) by k about (cx, cy). */
const scaleD = (d, cx, cy, k) => d.replace(/(-?\d*\.?\d+) (-?\d*\.?\d+)/g, (_, x, y) => `${r2(cx + k * (x - cx))} ${r2(cy + k * (y - cy))}`);
const polyD = (pts) => 'M' + pts.map(([x, y]) => `${r2(x)} ${r2(y)}`).join('L') + 'Z';
/** A spiral line (the party blower's coil) round (cx, cy) from r0 out to r1 over `turns`. */
const spiralD = (cx, cy, r0, r1, turns, a0 = 0) => {
  const n = Math.round(turns * 24);
  return 'M' + Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, r = r0 + (r1 - r0) * t, a = a0 + t * turns * 2 * Math.PI;
    return `${r2(cx + r * Math.cos(a))} ${r2(cy + r * Math.sin(a))}`;
  }).join('L');
};

// ---- head ----
// (11-28 round 3 fix: the crown runs on down to y 59, under the brim, so no gap shows between them)
const WITCH_CONE = 'M37.5 59L38.6 55.8C41.4 47.4 44.4 39.4 47 32.6C47.8 30.6 49.2 29.6 50.8 29.8C52.4 30 53.4 31.2 53.8 33C55.4 40.4 58 48 61.4 55.8L62.8 59Z';
const WITCH_TIP = 'M47.4 34C48 29.2 50.8 26.2 54.6 26C58.4 25.8 61.6 28 63.8 31.6C64.4 32.6 63.6 33.4 62.6 32.8C60.4 31.6 58.2 31.4 56.4 32.4C54.6 33.4 53.8 35 53.8 37Z';
const FOX_FACE = roundPoly([[36.6, 27.6], [44.6, 36.2], [55.4, 36.2], [63.4, 27.6], [64.8, 41.6], [61.6, 50.6], [54.4, 56.8], [50, 61], [45.6, 56.8], [38.4, 50.6], [35.2, 41.6]], [1.6, 2.6, 2.6, 1.6, 5, 4, 2.4, 2.2, 2.4, 4, 5]);
const FOX_EAR = roundPoly([[38.6, 31.6], [43.6, 37], [39.2, 39.4]], [0.8, 0.9, 1]);
// a lock of hair springing up and bending over to a sharp tip (a round end on a thin strand read as an apple's stem)
const PIRATE_D = 'M24.8 46.8C24.4 44.4 26.4 43.2 28.6 44.4C33.2 46.8 38.6 46.4 41.4 41.6C43.2 36.6 46.4 34 50 34C53.6 34 56.8 36.6 58.6 41.6C61.4 46.4 66.8 46.8 71.4 44.4C73.6 43.2 75.6 44.4 75.2 46.8C73.8 54.8 64.6 59.8 50 59.8C35.4 59.8 26.2 54.8 24.8 46.8Z';
const SOMB_BRIM = 'M18.6 51.6C18.6 48.4 22.2 47.6 24.6 49.4C29.8 52.8 39.2 54.4 50 54.4C60.8 54.4 70.2 52.8 75.4 49.4C77.8 47.6 81.4 48.4 81.4 51.6C81.4 57.6 67.4 61.2 50 61.2C32.6 61.2 18.6 57.6 18.6 51.6Z';
const FEATHER = 'M50 57.4C46.6 51.6 45.6 43.4 46.4 37.8C46.8 34.6 48.2 32.4 50 31.4C51.8 32.4 53.2 34.6 53.6 37.8C54.4 43.4 53.4 51.6 50 57.4Z';
const QUILL = 'M49.5 56L50.5 56L50.4 40L49.6 40Z';
const FEATHER_TIP = 'M44 28L56 28L56 38.4L44 38.4Z';
const feather = (rot, k, dx, i) => ({
  d: tpath(FEATHER, 50, 57.4, rot, k, dx), color: '#F6EBD3', alt: '#E6D2AC', dz: -0.3 - Math.abs(rot) / 400,
  paints: [{ d: tpath(QUILL, 50, 57.4, rot, k, dx), color: '#D9BE8E', alt: '#C4A36E' }, { d: tpath(FEATHER_TIP, 50, 57.4, rot, k, dx), color: '#6B4A35' },
    { d: tpath(FEATHER_BAND, 50, 57.4, rot, k, dx), color: i % 2 ? '#3E8E9C' : '#C8442F' }],
  anim: { r: 1.6, per: 1.5 + i * 0.13, ph: i * 1.1, px: 50 + dx, py: 57.4 },
});

// ---- eyes ----
const HERO_OUT = roundPoly([[23, 36], [36, 37.8], [50, 40.4], [64, 37.8], [77, 36], [72.4, 52.4], [62.6, 60.4], [53.6, 59.6], [50, 57], [46.4, 59.6], [37.4, 60.4], [27.6, 52.4]],
  [1.4, 8, 3, 8, 1.4, 6, 5, 2.4, 2, 2.4, 5, 6]);
const diamond = (x, y, w, h) => roundPoly([[x, y - h], [x + w, y], [x, y + h], [x - w, y]], 0.7);
const PUMPKIN_U = 'M0 -6.6C1.4 -8 3.7 -8 5 -6.4C7.2 -5.6 8 -2.4 7.7 0.8C7.4 4.8 5.4 7.4 3 7.2C2.1 8 1 8.2 0 8C-1 8.2 -2.1 8 -3 7.2C-5.4 7.4 -7.4 4.8 -7.7 0.8C-8 -2.4 -7.2 -5.6 -5 -6.4C-3.7 -8 -1.4 -8 0 -6.6Z';
const pumpkinAt = (cx, cy) => tpath(PUMPKIN_U, 0, 0, 0, 1, 0, 0).replace(/(-?\d*\.?\d+) (-?\d*\.?\d+)/g, (_, x, y) => `${r2(cx + 1.1 * x)} ${r2(cy + 1.22 * y)}`);
// pixel shades: each lens a little staircase (two-unit steps), the frame a two-unit ring round it
const PX = (c, r) => [28 + 2.4 * c, 42.4 + 2.4 * r];
const PIX_OUT = [PX(0, 0), PX(9, 0), PX(9, 4), PX(8, 4), PX(8, 5), PX(7, 5), PX(7, 6), PX(2, 6), PX(2, 5), PX(1, 5), PX(1, 4), PX(0, 4)];
const PIX_IN = [PX(1, 1), PX(8, 1), PX(8, 3), PX(7, 3), PX(7, 4), PX(6, 4), PX(6, 5), PX(3, 5), PX(3, 4), PX(2, 4), PX(2, 3), PX(1, 3)];
const pixR = (pts) => pts.map(([x, y]) => [100 - x, y]).reverse();
const ringPair = (cx, R, r) => circ(cx, 49.5, R) + hole(cx, 49.5, r);
const PATCH_D = roundPoly([[51.2, 42.4], [65.8, 42.4], [64.8, 54.6], [58.5, 59.4], [52.2, 54.6]], [3.4, 3.4, 4, 3.6, 4]);

// ---- mouth ----

// ---- back ----
const BROOM_HEAD = (() => {
  // the bristles flare out from the tie and end in a row of round tufts
  const xs = [61.4, 55.7, 50, 44.3, 38.6], ys = [86.6, 88.2, 88.8, 88.2, 86.6];
  let d = 'M46.2 68.6L53.8 68.6C55.6 74 58.2 80 61 85.2C61.4 85.9 61.4 86.3 61.4 86.6';
  for (let i = 1; i < xs.length; i++) d += `Q${r2((xs[i - 1] + xs[i]) / 2)} ${r2(Math.max(ys[i - 1], ys[i]) + 4.4)} ${xs[i]} ${ys[i]}`;
  return d + 'C38.6 86.3 38.6 85.9 39 85.2C41.8 80 44.4 74 46.2 68.6Z';
})();
const BOW_LOOP = 'M50 49C53 42.6 58.6 38.6 63.6 38.8C67.6 39 69.6 42.2 68.8 46C68 50 63 52.6 57.4 53C54.8 53.2 52 52.4 50 51.4Z';
const BOW_IN = 'M53.4 49.4C56.4 45.4 60.2 43.2 63.6 43.4C65.6 43.6 66.4 45.2 65.8 47C64.8 49.4 60.6 50.6 56.6 50.6Z';
const BOW_TAIL = roundPoly([[50.8, 50.4], [54.6, 51.2], [64.2, 65.4], [60.8, 64.6], [58.4, 68.6]], [1, 1, 0.6, 0.8, 0.6]);
const SACK_D = 'M55.2 41.6C53.4 39.8 51.8 37.2 52.4 34.6C54 35.8 55.6 36 56.8 35C58 36.4 59.8 36.6 61 35.6C62.2 36.6 63.8 36.4 64.8 35.2C65.8 36 66.8 35.8 67.6 34.6C68.2 37.2 66.6 39.8 64.8 41.6C69.4 43.4 73.2 48.4 73.6 54.6C74 61.6 68.8 66.6 60 66.6C51.2 66.6 46 61.6 46.4 54.6C46.8 48.4 50.6 43.4 55.2 41.6Z';
const GIFT_BOX = tpath('M54 25.4L64.4 25.4L64.4 35.8L54 35.8Z', 59.2, 30.6, 12);
const GIFT_RIB = tpath('M58 24L60.4 24L60.4 37.2L58 37.2Z', 59.2, 30.6, 12) + tpath('M52.6 29.4L65.8 29.4L65.8 31.8L52.6 31.8Z', 59.2, 30.6, 12);
const GUITAR_BODY = 'M44 46.4C45.6 46 46.6 47.4 46.8 49.2L47.4 51.4L52.6 51.4C53.2 49 54.2 46.8 56 45.6C57.6 44.6 58.8 45.6 58.4 47.4C58 49.6 58 51.6 59.4 53.6C61.4 56.4 61.6 60.6 59.8 63.4C57.6 66.6 54 67 50 66.4C46 67 42.4 66.6 40.2 63.4C38.4 60.6 38.6 56.4 40.6 53.6C42 51.6 42.2 49.4 41.8 47.8C41.6 46.8 42.6 46.2 44 46.4Z';
const GUITAR_GUARD = 'M52.6 51.4L56.4 51.4C57 53.6 58.4 55 58.8 57.4C59.2 60 57.8 62.6 55.4 63.4C53.6 64 51.6 63.2 51.2 61.4Z';
const nod = { r: 5, per: 1.9, px: 48, py: 48 };

// ---- 11-28 第三版 (user: 插画相较于第一版有些简陋): every piece redrawn to batch 1's finish: two or
// three flat tones, one small detail that names it at a glance, solid shapes that taper instead of thin lines ----
/** Points along a cubic Bézier. */
const bez = (p0, p1, p2, p3, n = 24) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, u = 1 - t;
  return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]];
});
/** A solid stroke along a centre line whose width is w(t), t from 0 at its start to 1 at its end (M L Z only). */
const taper = (pts, w) => {
  const n = pts.length, len = [0], L = [], R = [];
  for (let i = 1; i < n; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const h = (typeof w === 'function' ? w(len[i] / len[n - 1]) : w) / 2, nx = -dy / l, ny = dx / l;
    L.push([pts[i][0] + nx * h, pts[i][1] + ny * h]); R.push([pts[i][0] - nx * h, pts[i][1] - ny * h]);
  }
  return polyD([...L, ...R.reverse()]);
};
const lin = (a, b) => (t) => a + (b - a) * t;
/** A leaf's width: m at the middle, pointed at both ends. */
const leafW = (m, p = 0.7) => (t) => m * Math.pow(Math.max(0, Math.sin(Math.PI * t)), p);

// head
const WITCH_FOLD = 'M53.8 33C55.4 40.4 58 48 61.4 55.8L62.8 59L57.5 59C55.4 48.4 54 40.6 53.8 33Z';
const WITCH_TIP_FOLD = 'M53.8 37C53.8 35 54.6 33.4 56.4 32.4C58.2 31.4 60.4 31.6 62.6 32.8C63.6 33.4 64.4 32.6 63.8 31.6C63.2 30.6 62.4 29.6 61.4 28.8L57.4 31.2Z';
const WITCH_BRIM2 = 'M23.6 57.4C23.6 55.4 25.6 54.8 27.8 55.4C34.4 57 41.8 57.4 50 57.4C58.2 57.4 65.6 57 72.2 55.4C74.4 54.8 76.4 55.4 76.4 57.4C76.4 60 64.6 62 50 62C35.4 62 23.6 60 23.6 57.4Z';
// reindeer antler (11-28 round 3 again: the user saw the joins): one smooth beam along a curve that thins
// as it rises, each tine growing out of it as wide as the beam where they meet (no knob, no seam, no band
// across it), every end round; one flat colour, the holly gives the second and third
const antW = (a, b) => (t) => a + (b - a) * Math.pow(t, 0.9);
const ANT_BEAM = [[50, 62], [48.6, 52.4], [44.9, 42.2], [42.6, 32]];
const ANT_BEAM_PTS = bez(...ANT_BEAM, 30);
// a tine starts on the beam's centre line (at a fraction u of the beam), as wide as the beam is there
const tine = (u, c1, c2, e, w1) => {
  const p = ANT_BEAM_PTS[Math.round(u * 30)], w0 = antW(5.4, 2.7)(u) * 0.92;
  return taper(bez(p, c1, c2, e, 28), antW(w0, w1)) + circ(e[0], e[1], w1 / 2);
};
const ANTLER = taper(ANT_BEAM_PTS, antW(5.4, 2.7)) + circ(50, 62, 2.7) + circ(42.6, 32, 1.35)
  + tine(0.34, [50.6, 47.6], [53.2, 44.4], [54.4, 39], 2.4)
  + tine(0.55, [47.2, 41.8], [48.6, 39.4], [49.8, 36.6], 2.3)
  + tine(0.72, [41.8, 37.6], [39.6, 36.2], [37.6, 34.6], 2.2);
const HOLLY = rell(52.6, 54.2, 3.5, 1.6, -22) + rell(52, 57.4, 3.3, 1.5, 24);
const HOLLY_BERRY = circ(49.4, 55.2, 1.6) + circ(50.6, 57.6, 1.4);
// jester hat: three soft horns (red, blue, yellow) that taper to a bell each
const hornD = (p0, p1, p2, p3, w0) => taper(bez(p0, p1, p2, p3, 28), lin(w0, 2.4));
const JEST_LH = hornD([40.6, 56.4], [39.6, 44], [34.4, 36.2], [25.6, 41.8], 14.4);
const JEST_MH = hornD([50, 56.4], [49.6, 44.4], [51, 35.4], [56.6, 29.4], 12.4);
const JEST_RH = mirX(JEST_LH);
const bell = (x, y) => circ(x, y, 3);
const bellSlit = (x, y) => rrect(r2(x - 1.7), r2(y + 0.5), r2(x + 1.7), r2(y + 1.5), 0.5);
// ahoge: one lock springing up and curling over, a small second one beside it
const AHOGE_MAIN = taper([...bez([50.4, 61.4], [48.8, 49.2], [52.4, 38.6], [61.4, 37.2], 26), ...bez([61.4, 37.2], [64.8, 36.8], [65.6, 40.8], [62.4, 42.6], 10).slice(1)], lin(4.8, 0.5));
const AHOGE_SIDE = taper(bez([48.6, 61.4], [47, 54.2], [44.6, 49.8], [40.6, 47.8], 20), lin(3.4, 0.45));
// fox mask (11-29, user: 像小鹦鹉那样优化, one colour on every pet, the dull white it had on the onigiri):
// a lacquered off-white face, shaded down its right side, a paler brow and snout; red ears, a flame on the
// brow with a gold bead, two brow dots, eye marks that sweep up to the ears round black slits, whisker
// dots and a red mouth; a red cord with a knot and a tassel under a gold cap
const FOX_WHITE = '#E6D2B0', FOX_SHADE = '#D4BC94', FOX_LIGHT = '#F2E6CE';
const FOX_EYE_L = taper(bez([48.2, 49.8], [44.6, 49], [40.2, 46.8], [36.4, 42.6], 18), leafW(2.9, 0.55));
const FOX_EYE_R = mirX(FOX_EYE_L);
const FOX_FLAME = 'M50 37.2C52 39.6 52.6 41.4 52.6 42.6C52.6 44.1 51.5 45 50 45C48.5 45 47.4 44.1 47.4 42.6C47.4 41.4 48 39.6 50 37.2Z';
const FOX_BROWS = rell(44.2, 41.6, 1.6, 0.85, -14) + rell(55.8, 41.6, 1.6, 0.85, 14);
const FOX_WHISK = [[43.2, 53.8, 0.62], [42.4, 55.9, 0.6], [43.9, 57.5, 0.55]].map(([x, y, r]) => circ(x, y, r) + circ(r2(100 - x), y, r)).join('');
const FOX_CORD = taper(bez([63.6, 44.6], [66.4, 47.6], [67.6, 51.6], [67, 56], 16), 1.6);
const FOX_TASSEL = 'M65.5 58.6H68.5C68.9 60.8 69.7 62.6 70.1 64.3C70.3 65.3 69.5 66 67 66C64.5 66 63.7 65.3 63.9 64.3C64.3 62.6 65.1 60.8 65.5 58.6Z';
// alien antenna: a curved stalk, a ball with a soft glow round it
const ANT_STALK = taper(bez([50, 61.4], [49.6, 54.4], [47.6, 49.4], [44.8, 45.8], 20), lin(2.8, 2));
// pirate hat: a red plume tucked in behind its right side
const PLUME_C = bez([60.4, 46.4], [64.6, 40.8], [70.4, 36.6], [78.2, 35.6], 24);
// sombrero: a dented crown, a zigzag band, an embroidered rim, a pompom at each tip of the brim
const SOMB_CROWN2 = 'M38.6 56C38.4 47 40.8 38.6 45.4 34.4C46.8 33.2 48.4 33.4 50 35C51.6 33.4 53.2 33.2 54.6 34.4C59.2 38.6 61.6 47 61.4 56Z';
const SOMB_ZIG = Array.from({ length: 7 }, (_, i) => polyD([[36 + 4 * i, 52.6], [38 + 4 * i, 49.4], [40 + 4 * i, 52.6]])).join('');
// feather headdress: seven feathers, each with a coloured band and a dark tip
const FEATHER_BAND = 'M44 41.4L56 41.4L56 44.2L44 44.2Z';

// eyes
const HERO_TAILS = taper(bez([73.4, 44.4], [78.8, 42.4], [83.8, 44.6], [88.8, 41.2], 20), lin(3.8, 2.4)) + taper(bez([73.4, 46.6], [78.4, 49.8], [82.2, 53.8], [87.2, 54.8], 20), lin(3.8, 2.4)) + circ(73.8, 45.6, 2.8);
const HERO_HOLES = rell(41.5, 49.6, 5.5, 7.8, 6) + rell(58.5, 49.6, 5.5, 7.8, -6);
const PUMPKIN_LEAF = taper(bez([42.6, 38.4], [45, 35.6], [48.6, 35.2], [50.6, 37.2], 16), leafW(3.4, 0.8));
const PUMPKIN_VINE = taper(bez([59.4, 38.2], [61.8, 34.6], [66, 35.4], [64.8, 38.6], 16), lin(1.7, 1.3));
const pxRect = (c1, r1, c2, r2_) => polyD([PX(c1, r1), PX(c2, r1), PX(c2, r2_), PX(c1, r2_)]);
const PIX_GLINT = pxRect(1, 1, 2, 2) + pxRect(2, 2, 3, 3);
/** A brass ring with cog teeth round its outside. */
const cogRing = (cx, cy, R, r, n = 10) => roundPoly(Array.from({ length: 4 * n }, (_, k) => {
  const a = (k / (4 * n)) * 2 * Math.PI, q = k % 4 < 2 ? R + 1.5 : R;
  return [cx + q * Math.cos(a), cy + q * Math.sin(a)];
}), 0.35) + hole(cx, cy, r);

// mouth
const DANGO = [[64.8, 54.6, '#9CCB6E', '#6FA05C', '#7FB257'], [74.4, 56.2, DC.white, '#EDE2CF', '#E6DAC4'], [84, 57.8, '#F6A5B8', '#E07A9A', '#E58AA2']];
const FOXTAIL_STEM = taper(bez([52, 52.8], [58.6, 52], [65.2, 49.2], [71, 43.8], 20), lin(2.4, 1.6));
const FOXTAIL_LEAF = taper(bez([58.4, 51.8], [61.8, 55.2], [66, 56.2], [70.6, 54.4], 18), leafW(3.4, 0.8));
// the spike nods: a soft plume along a drooping line, fluffed out by tufts that lean toward its tip
// (both sides, like an ear of grass); the lower tufts are a shade darker
const FOXTAIL_LINE = bez([70.8, 43.6], [76, 42], [82.4, 44.4], [86.8, 51.4], 40);
const foxW = (t) => 6 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, 0.85))), 0.6);
const foxTufts = (side) => {
  const P = FOXTAIL_LINE, n = P.length;
  let d = '';
  for (let i = 4; i < n - 3; i += 5) {
    const a = P[i - 1], b = P[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), h = foxW(i / (n - 1)) / 2;
    const th = Math.atan2(dy, dx) / D2R, rx = 1.2 + h * 0.55, ry = 0.75 + h * 0.3, o = h + 0.2;
    const ux = dx / l, uy = dy / l, nx = uy * side, ny = -ux * side;
    d += rell(P[i][0] + nx * o + ux * rx * 0.45, P[i][1] + ny * o + uy * rx * 0.45, rx, ry, th - 38 * side);
  }
  return d;
};
const FOXTAIL_SPIKE2 = taper(FOXTAIL_LINE, foxW) + foxTufts(1) + foxTufts(-1) + circ(86.6, 51.2, 1.3);
const FOXTAIL_CORE = foxTufts(-1);

// back
// broom (11-28, round 3 again: the user found the straw lines rough): a clean besom: the straw gathered
// tight under a twine band, a short tuft above it, flaring out in smooth curves to six soft points; the
// bundles in two tones fanning from the band (no thin lines); a round knob on the handle
const BROOM_V = (() => {
  const L = bez([45.4, 70.6], [43.2, 77.2], [38.8, 83.6], [36.2, 89.6], 12), n = 6, x0 = 36.2, x1 = 63.8, w = (x1 - x0) / n;
  const tips = [], vals = [[x0, 89.6]];
  for (let i = 0; i < n; i++) {
    const s0 = Math.sin((Math.PI * (i + 0.5)) / n);
    tips.push([x0 + (i + 0.5) * w, 92.4 + 2.4 * s0]);
    if (i < n - 1) vals.push([x0 + (i + 1) * w, 88.4 + 2.4 * Math.sin((Math.PI * (i + 1)) / n)]);
  }
  vals.push([x1, 89.6]);
  return { L, tips, vals };
})();
const BROOM_HEAD2 = (() => {
  const { L, tips, vals } = BROOM_V, pts = [...L], r = L.map(() => 0.05);
  tips.forEach((t, i) => { pts.push(t); r.push(1.2); if (i < tips.length - 1) { pts.push(vals[i + 1]); r.push(0.6); } });
  const R = L.map(([x, y]) => [100 - x, y]).reverse();
  pts.push(...R); r.push(...R.map(() => 0.05));
  r[0] = 0.4; r[L.length - 1] = 0.8; r[pts.length - R.length] = 0.8; r[pts.length - 1] = 0.4;
  return roundPoly(pts, r);
})();
// every other bundle a shade darker: wedges from just above the band out past each pair of valleys
const BROOM_BUNDLES = (() => {
  const ap = [50, 62], far = (p) => [ap[0] + (p[0] - ap[0]) * 1.4, ap[1] + (p[1] - ap[1]) * 1.4], V = BROOM_V.vals;
  let d = '';
  for (let k = 1; k < V.length - 1; k += 2) d += polyD([ap, far(V[k]), far(V[k + 1])]);
  return d;
})();
const BROOM_TUFT = roundPoly([[46.4, 69], [46.6, 66.2], [47.8, 64.4], [49, 65.6], [50, 63.8], [51, 65.6], [52.2, 64.4], [53.4, 66.2], [53.6, 69]], [0.4, 0.8, 0.7, 0.5, 0.7, 0.5, 0.7, 0.8, 0.4]);
// magical bow: a gold star on each loop, a darker fold down the tail
const BOW_STAR = softStar(61.4, 45.8, 3, 1.4, 0.5, 0.3);
const BOW_TAIL_FOLD = roundPoly([[53.4, 52.6], [55.2, 52.8], [62.4, 64.6], [60.8, 64.6]], [0.4, 0.4, 0.4, 0.4]);
// gift sack: a second, yellow box, a darker side, a patch, a gold cord tied in a bow
const GIFT_BOX2 = tpath('M50.4 29.4L58 29.4L58 37L50.4 37Z', 54.2, 33.2, -14);
const GIFT_RIB2 = tpath('M53.2 28L55.2 28L55.2 38.4L53.2 38.4Z', 54.2, 33.2, -14) + tpath('M49 32.2L59.4 32.2L59.4 34.2L49 34.2Z', 54.2, 33.2, -14);
const SACK_SHADE = rell(60, 55.4, 14, 11.6, 0) + rell(57.6, 53.4, 13.6, 11.4, 0, true); // (paints fill nonzero: the hole runs the other way)
const SACK_PATCH = tpath('M62 53.2L68 53.2L68 59.2L62 59.2Z', 65, 56.2, 10);
const SACK_TIE = capsule(54.6, 41.8, 65.4, 41.8, 2.2) + rell(57.4, 40.2, 2.6, 1.6, -28) + rell(62.6, 40.2, 2.6, 1.6, 28) + circ(60, 41.8, 1.6)
  + capsule(59.4, 42.8, 57.8, 46.6, 1.5) + capsule(60.6, 42.8, 62.2, 46.6, 1.5);
// guitar: tuning pegs, dot inlays up the neck, a bridge and two knobs on the body
const GUITAR_PEGS = [10.4, 13, 15.6].map((y) => circ(46.2, y, 1.3) + circ(53.8, y, 1.3)).join('');
const GUITAR_DOTS = [23, 30, 37, 43.4].map((y) => circ(50, y, 0.85)).join('');
// parrot (11-28, round 3 again: the user asked for more detail): one smooth body (the neck filled in),
// a pale face patch round the eye with a shine, a hooked two-part beak, three swept-back crest feathers,
// a folded wing (coverts in scallops, blue flight feathers), three long tail feathers, a light belly
const PARROT_BODY2 = rell(46.4, 53.6, 6.3, 9.6, -16);
const PARROT_NECK = roundPoly([[45.6, 41.4], [55, 43], [53.4, 50.6], [41.2, 50.4]], 1.6);
const PARROT_HEAD2 = circ(50.8, 41.6, 5.7);
const PARROT_FACE = rell(53.6, 41.2, 3.1, 3.5, -12);
const PARROT_BEAK_UP = 'M55.2 38.6C57.8 38.2 60.2 39.8 60.6 42.6C60.9 44.6 60.2 46.4 58.8 47.2C58.4 47.4 58.1 47.1 58.2 46.7C58.5 45.6 58.2 44.6 57.3 44.1C56.5 43.7 55.6 43.7 54.8 43.9Z';
const PARROT_BEAK_LO = 'M54.9 43.6C56.2 43.3 57.5 43.6 58 44.6C58.4 45.4 58 46.2 57.2 46.4C56.2 46.7 55.2 46.2 54.7 45.4Z';
const PARROT_CREST2 = [[[49.2, 37], [48, 35], [46.2, 33.6], [44.8, 33.2]], [[50.6, 36.4], [50.1, 34.2], [49, 32.2], [47.8, 31.2]], [[52, 36.4], [52.1, 34.4], [51.7, 32.6], [51, 31.4]]]
  .map((c) => taper(bez(...c, 14), leafW(2.3, 0.55))).join('');
// the folded wing: a round shoulder tapering to a point by the tail; three tiers of feathers, each with a
// scalloped lower edge: body-green lesser coverts, dark-green coverts, blue flight feathers (the wing itself)
const PARROT_WLINE = bez([47.2, 46.2], [44.8, 51], [43.6, 58], [43.4, 66.2], 24);
const PARROT_WING = taper(PARROT_WLINE, (t) => 7.2 * (t < 0.22 ? Math.sqrt(Math.max(0, 1 - ((0.22 - t) / 0.22) ** 2)) : Math.pow(1 - (t - 0.22) / 0.78, 0.85)));
const wingTier = (y, xs, r) => xs.map((x) => circ(x, y, r)).join('') + `M30 30H62V${y}H30Z`;
const PARROT_TIER1 = wingTier(50.6, [41.2, 43.8, 46.4, 49], 1.6);
const PARROT_TIER2 = wingTier(57, [40.4, 42.8, 45.2, 47.6], 1.5);
// the tail: a long dark-green feather tipped blue, a shorter red one beside it
const PARROT_TAIL_G = taper(bez([45.4, 59.6], [44.6, 64.4], [43.2, 69], [41.4, 73.2], 16), lin(3.8, 1.4)) + circ(41.4, 73.2, 0.7);
const PARROT_TAIL_R = taper(bez([46.6, 60], [46.4, 64], [45.8, 67.6], [44.8, 70.6], 14), lin(3, 1.2)) + circ(44.8, 70.6, 0.6);
const PARROT_BELLY2 = rell(49.6, 54.8, 3.4, 7, -16);
const PARROT_FEET = capsule(45.4, 61.8, 46.6, 64, 1.7) + capsule(48.6, 61.4, 49.8, 63.6, 1.7);

// pennant: a flag that ripples (S-curved edges), its stripes following, a gold ball at its tip
const PENNANT_FLAG = 'M50.6 22.4C55.4 21.2 59.4 24.6 64 26.8C66.6 28 69.2 29 71.6 30C72.6 30.4 72.6 31.4 71.6 31.8C69 32.8 66.2 33.6 63.4 35C59 37.2 55.2 40.2 50.6 39Z';

// party blower (11-28 round 3 again, refined like the parrot): a white mouthpiece with a blue collar, the paper
// tube in candy stripes (a darker shade along its underside, the stripes darker there too), rolled up at the
// end into a coil whose stripe is a solid band, with a shade round its foot and a soft shine
const BLOW_CUT = 53.5;
const BLOWER_STRIPES = (() => {
  let up = '', lo = '';
  for (let x = 58.6; x < 78; x += 4.2) {
    const P = [[x + 1.2, 48], [x + 3.2, 48], [x + 1.4, 57], [x - 0.6, 57]];
    const at = (a, b, y) => [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y];
    const m1 = at(P[0], P[3], BLOW_CUT), m2 = at(P[1], P[2], BLOW_CUT);
    up += polyD([P[0], P[1], m2, m1]); lo += polyD([m1, m2, P[2], P[3]]);
  }
  return { up, lo };
})();
const BLOWER_SPIRAL = (() => {
  const cx = 76.6, cy = 48.2, n = 60, turns = 1.55, a0 = -Math.PI / 2;
  const pts = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, r = 0.9 + 3.6 * t, a = a0 + t * turns * 2 * Math.PI; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
  return taper(pts, lin(1.1, 1.7)) + circ(pts[0][0], pts[0][1], 0.55);
})();

const DECOR2 = [
  // ---------------- 头顶 head ----------------
  { id: 'witch', zh: '女巫帽', en: 'Witch hat', slot: 'head', culture: '万圣节', place: 'hat', over: true, flat: true, b2: true, A: [50, 59.5], W0: 52.8, fitW: 0.66, lo: 39, hi: 54, seatW: 0.5, base: 0, deep: 4, tilt: -5, flip: true,
    pieces: [
      { d: WITCH_TIP, color: '#6B4C9A', alt: '#2F5D50', dz: -0.3, pivot: [51.4, 31.4], dangle: 0.5, paints: [{ d: WITCH_TIP_FOLD, color: '#55397F', alt: '#244A3F', follow: true }] },
      { d: WITCH_CONE, color: '#6B4C9A', alt: '#2F5D50', dz: -0.2,
        paints: [{ d: WITCH_FOLD, color: '#55397F', alt: '#244A3F', follow: true }, { d: BAND(49.6, 53.8), color: '#F2994A' }] },
      { d: rrect(46.4, 48.6, 53.6, 54.8, 1.3) + rrect(48.3, 50.4, 51.7, 53, 0.6), color: DC.gold, dz: -0.1 },
      { d: WITCH_BRIM2, color: '#5A3E86', alt: '#264D42', paints: [{ d: 'M-50 59.4H150V70H-50Z', color: '#47306C', alt: '#1D3B33', follow: true }] },
    ] },
  { id: 'antlers', zh: '驯鹿角', en: 'Reindeer antlers', slot: 'head', culture: '圣诞节', place: 'pair', flat: true, b2: true, A: [50, 60], W0: 18.6, fitW: 0.25, lo: 14.5, hi: 19.5, sep: 1.45, splay: 8,
    pieces: [
      { d: ANTLER, color: '#B07D52', alt: '#EBD9B4', rule: 'nonzero' },
      { d: HOLLY, color: '#3F8F5A', alt: '#2E6E44', rule: 'nonzero', dz: 0.1 },
      { d: HOLLY_BERRY, color: DC.red, alt: '#B5352B', rule: 'nonzero', dz: 0.2 },
    ] },
  // floats above the head, never over the pet: no alt colours
  { id: 'lantern', zh: '红灯笼', en: 'Red lantern', slot: 'head', culture: '春节 / 元宵', place: 'float', b2: true, A: [50, 62], W0: 20, fitW: 0.34, lo: 20, hi: 24, gap: 3.6, sway: 3,
    pieces: [
      { d: capsule(50, 31.4, 50, 36.6, 1.6) + circ(50, 31, 1.9) + hole(50, 31, 0.9), color: DC.gold, vol: 0.4, dz: -0.1 },
      { d: ell(50, 45.6, 10.2, 7.8), color: '#E0453A', vol: 0.7,
        paints: [{ d: rell(50, 45.6, 6.4, 7.9) + rell(50, 45.6, 4.8, 7.9, 0, true) + capsule(50, 37.6, 50, 53.6, 1.5), color: '#C2362C', face: true }] },
      { d: rrect(44.2, 36, 55.8, 39.8, 1.5) + rrect(44.2, 51.4, 55.8, 55.2, 1.5), color: DC.gold, vol: 0.65, dz: 0.2,
        paints: [{ d: BAND(38.2, 39.8) + BAND(51.4, 53), color: '#C99032', face: true }] },
      { d: circ(50, 57.2, 1.7) + rrect(47.6, 58.2, 52.4, 65.4, 1.8), color: '#D93A30', vol: 0.5, pivot: [50, 55.4], dangle: 0.8,
        paints: [{ d: circ(50, 57.2, 1.7) + BAND(58.2, 60), color: DC.gold }] },
    ] },
  { id: 'clownhat', zh: '小丑帽', en: 'Jester hat', slot: 'head', culture: '马戏团', place: 'hat', over: true, flat: true, b2: true, A: [50, 59.5], W0: 54, fitW: 0.68, lo: 40, hi: 54, seatW: 0.6, base: 0, deep: 5,
    pieces: [
      { d: JEST_MH, color: '#3E7CC4', alt: '#7A5BC7', dz: -0.3 },
      { d: JEST_LH, color: DC.red, alt: '#7A5BC7', dz: -0.2 },
      { d: JEST_RH, color: '#F5C842', alt: '#4FB0A0', dz: -0.2 },
      { d: bell(25.6, 41.8), color: DC.gold, alt: '#F4F1EA', pivot: [26.2, 39.4], dangle: 0.8, paints: [{ d: bellSlit(25.6, 41.8), color: '#B98327' }] },
      { d: bell(56.6, 29.4), color: DC.gold, alt: '#F4F1EA', dz: -0.25, paints: [{ d: bellSlit(56.6, 29.4), color: '#B98327' }] },
      { d: bell(74.4, 41.8), color: DC.gold, alt: '#F4F1EA', pivot: [73.8, 39.4], dangle: 0.8, paints: [{ d: bellSlit(74.4, 41.8), color: '#B98327' }] },
      { d: rrect(32.4, 53.2, 67.6, 61, 3), color: DC.white, alt: '#F9D7E0',
        paints: [{ d: diamond(40, 57.1, 2.4, 2.9), color: DC.red }, { d: diamond(50, 57.1, 2.4, 2.9), color: '#3E7CC4' }, { d: diamond(60, 57.1, 2.4, 2.9), color: '#E8B22E' }] },
    ] },
  { id: 'ahoge', zh: '呆毛', en: 'Ahoge', slot: 'head', culture: '二次元', place: 'hat', flat: true, b2: true, A: [50, 59.5], W0: 21, fitW: 0.27, lo: 17, hi: 22, seatW: 0.3, base: 0, deep: 2,
    pieces: [
      { d: AHOGE_SIDE, color: '#C27A3C', tone: 0.12, dz: -0.1, pivot: [48.6, 60.4], dangle: 0.8 },
      { d: AHOGE_MAIN, color: '#D98E4A', tone: 0.04, pivot: [50.4, 60.4], dangle: 1.1 },
    ] },
  { id: 'foxmask', zh: '狐狸面具', en: 'Fox mask', slot: 'head', culture: '夏日祭 / 日本', place: 'hat', flat: true, b2: true, A: [50, 49], W0: 30, fitW: 0.5, lo: 30, hi: 36, seatW: 0.5, base: 0, deep: 6, tilt: 16, hx: 0.24, front: true,
    pieces: [
      { d: FOX_CORD, color: '#C7303A', dz: -0.1, pivot: [63.6, 44.6], dangle: 0.7 },
      { d: circ(67, 56.6, 1.8) + rrect(65.2, 57.4, 68.8, 59.6, 1) + FOX_TASSEL, color: '#D93A30', dz: -0.05, pivot: [63.6, 44.6], dangle: 0.7, rule: 'nonzero',
        paints: [{ d: rell(69.2, 62.6, 1.5, 4.4, -12), color: '#B32C25' }, { d: circ(67, 56.6, 1.8) + rrect(65.2, 57.4, 68.8, 59.6, 1), color: DC.gold },
                 { d: rell(66.2, 55.9, 0.6, 0.45), color: '#F7DC8C' }] },
      { d: FOX_FACE, color: FOX_WHITE, rim: 0.5, rimColor: '#C4A97F',
        paints: [{ d: 'M57.4 33C59.8 41.4 58.6 50.4 52.4 61L72 66V28Z', color: FOX_SHADE },
                 { d: rell(46.4, 39.6, 4.4, 2.2, -12) + rell(50, 55.8, 4.2, 3.8), color: FOX_LIGHT },
                 { d: FOX_EAR + mirX(FOX_EAR) + FOX_FLAME + FOX_BROWS + FOX_EYE_L + FOX_EYE_R + FOX_WHISK + rell(50, 61, 2.6, 1.1), color: DC.red },
                 { d: circ(50, 42.7, 0.8), color: DC.gold },
                 { d: rell(43.6, 48.4, 3, 0.95, 20) + rell(56.4, 48.4, 3, 0.95, -20) + rell(50, 58.2, 2, 1.45), color: DC.ink },
                 { d: circ(49.3, 57.7, 0.42), color: '#F7F2E6' }] },
      // the knot where the cord leaves the mask
      { d: circ(63.8, 44.9, 1.45), color: '#C7303A', dz: 0.05, paints: [{ d: circ(63.3, 44.4, 0.5), color: '#E8675A' }] },
    ] },
  { id: 'antennae', zh: '外星人触角', en: 'Alien antennae', slot: 'head', culture: '外星人 / 科幻', place: 'pair', flat: true, b2: true, A: [50, 60], W0: 10, fitW: 0.13, lo: 8.5, hi: 11, sep: 2.3, splay: 14,
    pieces: [
      { d: ANT_STALK, color: '#3E4A3B', alt: '#E8E3D6', pivot: [50, 60], dangle: 0.9 },
      { d: circ(43.8, 42.8, 6.8), color: '#C9F27A', alt: '#F9C2DA', op: 0.4, dz: -0.1, pivot: [50, 60], dangle: 0.9 },
      { d: circ(43.8, 42.8, 4.6), color: '#8BD448', alt: '#F48FB8', pivot: [50, 60], dangle: 0.9,
        paints: [{ d: circ(43.8, 42.8, 4.6) + hole(42.8, 41.6, 4.2), color: '#64AE33', alt: '#D9649A', follow: true }, { d: circ(42.4, 41.2, 1.3), color: '#F1FFD9' }] },
    ] },
  { id: 'piratehat', zh: '海盗帽', en: 'Pirate hat', slot: 'head', culture: '海盗', place: 'hat', over: true, flat: true, b2: true, A: [50, 59.5], W0: 50.8, fitW: 0.64, lo: 38, hi: 52, seatW: 0.6, base: 0, deep: 4,
    pieces: [
      { d: taper(PLUME_C, leafW(7, 0.6)), color: '#D9483B', alt: DC.white, dz: -0.4, pivot: [61, 45.8], dangle: 0.4,
        paints: [{ d: taper(PLUME_C, lin(1.4, 0.2)), color: '#A8322A', alt: '#CFC6B4', follow: true }] },
      { d: PIRATE_D, color: DC.gold, dz: -0.2 },
      { d: tpath(PIRATE_D, 0, 0, 0, 1, 0, 2.2), color: '#2A2A30', alt: '#33456E', dz: -0.1, paints: [{ d: BAND(55.6, 70), color: '#1E1E24', alt: '#283860', follow: true }] },
      { d: capsule(44.4, 44.4, 55.6, 53.4, 1.7) + capsule(55.6, 44.4, 44.4, 53.4, 1.7), color: DC.white, rule: 'nonzero' },
      { d: circ(50, 46.8, 3.5) + rrect(47.8, 48.4, 52.2, 51.6, 1.1), color: DC.white, rule: 'nonzero', dz: 0.1,
        paints: [{ d: circ(48.6, 47, 1) + circ(51.4, 47, 1), color: '#2A2A30' }] },
    ] },
  { id: 'sombrero', zh: '墨西哥宽檐帽', en: 'Sombrero', slot: 'head', culture: '墨西哥', place: 'hat', over: true, flat: true, b2: true, A: [50, 60.4], W0: 63, fitW: 0.86, lo: 52, hi: 68, seatW: 0.36, base: 0, deep: 4,
    pieces: [
      { d: tpath(SOMB_BRIM, 0, 0, 0, 1, 0, 1.8), color: '#C8442F', alt: '#3F8F5A', dz: -0.2 },
      { d: SOMB_BRIM, color: '#E9C46A', alt: '#C9955B', dz: -0.1, paints: [{ d: SOMB_BRIM + tpath(SOMB_BRIM, 0, 0, 0, 1, 0, -1.9), color: '#3F8F5A' }] },
      { d: SOMB_CROWN2, color: '#E9C46A', alt: '#C9955B', paints: [{ d: BAND(48.6, 53), color: DC.red }, { d: SOMB_ZIG, color: '#F7E2A0' }] },
      { d: capsule(20.2, 51, 20.2, 54.2, 1.2) + circ(20.2, 56, 2.4), color: '#E0453A', alt: '#3E7CC4', rule: 'nonzero', dz: 0.1, pivot: [20.2, 51], dangle: 0.7 },
      { d: capsule(79.8, 51, 79.8, 54.2, 1.2) + circ(79.8, 56, 2.4), color: '#E0453A', alt: '#3E7CC4', rule: 'nonzero', dz: 0.1, pivot: [79.8, 51], dangle: 0.7 },
    ] },
  { id: 'headdress', zh: '印第安羽毛头饰', en: 'Feather headdress', slot: 'head', culture: '北美原住民', place: 'hat', over: true, flat: true, b2: true, A: [50, 59.5], W0: 38, fitW: 0.52, lo: 33, hi: 44, base: 0, deep: 5,
    pieces: [
      feather(-60, 0.74, -14.6, 0), feather(-40, 0.86, -10, 1), feather(-20, 0.96, -5, 2), feather(0, 1.04, 0, 3), feather(20, 0.96, 5, 4), feather(40, 0.86, 10, 5), feather(60, 0.74, 14.6, 6),
      { d: rrect(30.6, 52.4, 69.4, 60.8, 2.6), color: '#C8442F', alt: '#3E7CC4',
        paints: [{ d: BAND(55.2, 58), color: '#F2C14E' }, { d: diamond(39.6, 56.6, 2.3, 2.9) + diamond(60.4, 56.6, 2.3, 2.9), color: '#3E8E9C' }, { d: circ(50, 56.6, 3.4), color: '#3E8E9C' }, { d: circ(50, 56.6, 1.5), color: DC.white }] },
    ] },
  // ---------------- 眼睛 eyes ----------------
  { id: 'heromask', zh: '英雄眼罩', en: 'Hero mask', slot: 'eyes', culture: '超级英雄', place: 'specs', flat: true, b2: true, A: [50, 50],
    pieces: [
      { d: HERO_TAILS, color: '#24262B', alt: '#C7303A', rule: 'nonzero', dz: -0.2 },
      { d: HERO_OUT + HERO_HOLES, color: '#24262B', alt: '#C7303A',
        paints: [{ d: rell(41.5, 49.6, 7.6, 9.8, 6) + rell(58.5, 49.6, 7.6, 9.8, -6), color: '#3C404B', alt: '#A2232E', follow: true }] },
    ] },
  { id: 'clownpaint', zh: '小丑眼妆', en: 'Clown face paint', slot: 'eyes', culture: '马戏团', place: 'specs', flat: true, b2: true, A: [50, 50],
    pieces: [
      { d: circ(32.4, 58.2, 3.8) + circ(67.6, 58.2, 3.8), color: '#F27C7C', alt: '#F7B2C4', rule: 'nonzero', dz: -0.1, clipPet: true },
      { d: [41.5, 58.5].map((x) => diamond(x, 36.2, 2.9, 5.4) + diamond(x, 63.4, 2.9, 5.4)).join(''), color: '#4F86D9', alt: '#7A5BC7', rule: 'nonzero',
        paints: [{ d: [41.5, 58.5].map((x) => diamond(x, 36.6, 1.3, 2.6) + diamond(x, 63, 1.3, 2.6)).join(''), color: '#A9CBF5', alt: '#C3B2EE', follow: true }] },
    ] },
  { id: 'pumpkinglasses', zh: '南瓜眼镜', en: 'Pumpkin glasses', slot: 'eyes', culture: '万圣节', place: 'specs', flat: true, b2: true, A: [50, 50],
    pieces: [
      { d: pumpkinAt(41.5, 50) + pumpkinAt(58.5, 50), color: '#F7A54A', op: 0.28, dz: -1, rule: 'nonzero' },
      { d: pumpkinAt(41.5, 50) + pumpkinAt(58.5, 50), color: '#E8782A', alt: '#7A4A26', line: 2.8 },
      { d: capsule(48.6, 46.6, 51.4, 46.6, 2.2), color: '#E8782A', alt: '#7A4A26', dz: 0.05 },
      { d: capsule(41.5, 42.4, 43, 37.8, 2.4) + capsule(58.5, 42.4, 60, 37.8, 2.4), color: '#5E9B4F', rule: 'nonzero', dz: 0.1 },
      { d: PUMPKIN_LEAF + PUMPKIN_VINE, color: '#6FA05C', alt: '#4E8A44', rule: 'nonzero', dz: 0.15 },
    ] },
  { id: 'pixelshades', zh: '像素墨镜', en: 'Pixel shades', slot: 'eyes', culture: '网络梗 / 酷', place: 'specs', flat: true, b2: true, A: [50, 50],
    pieces: [
      { d: polyD(PIX_IN) + polyD(pixR(PIX_IN)), color: '#1E2430', op: 0.55, dz: -1, rule: 'nonzero' },
      { d: polyD(PIX_OUT) + polyD(PIX_IN) + polyD(pixR(PIX_OUT)) + polyD(pixR(PIX_IN)), color: '#1E2430', alt: '#F4F1EA' },
      { d: 'M49 42.4L51 42.4L51 44.8L49 44.8Z', color: '#1E2430', alt: '#F4F1EA' },
      { d: PIX_GLINT + mirX(PIX_GLINT), color: DC.white, op: 0.9, rule: 'nonzero', dz: 0.1 },
    ] },
  { id: 'steamgoggles', zh: '蒸汽朋克护目镜', en: 'Steampunk goggles', slot: 'eyes', culture: '蒸汽朋克', place: 'specs', flat: true, b2: true, A: [50, 50],
    pieces: [
      { d: capsule(16, 49.4, 32.6, 49.4, 4.4) + capsule(67.4, 49.4, 84, 49.4, 4.4), color: '#6B4A35', alt: '#3B2A22', rule: 'nonzero', dz: -1.2, clipPet: true },
      { d: rrect(23.2, 46, 28.4, 52.8, 1.2) + rrect(24.6, 47.4, 27, 51.4, 0.5), color: '#D9A441', alt: '#A9B3BB', dz: -1.1, clipPet: true },
      { d: circ(41.5, 49.5, 6.6) + circ(58.5, 49.5, 6.6), color: '#F2A93A', op: 0.42, dz: -1, rule: 'nonzero' },
      { d: rell(38.8, 46.6, 2.2, 1.1, -40) + rell(55.8, 46.6, 2.2, 1.1, -40), color: DC.white, op: 0.75, dz: -0.9, rule: 'nonzero' },
      { d: cogRing(41.5, 49.5, 8.8, 6.6) + cogRing(58.5, 49.5, 8.8, 6.6), color: '#B8733D', alt: '#A9B3BB',
        paints: [{ d: ringPair(41.5, 7.5, 6.6) + ringPair(58.5, 7.5, 6.6), color: '#8E5426', alt: '#7E878F', follow: true }] },
      { d: capsule(49.6, 47.6, 50.4, 47.6, 2.6), color: '#8E5426', alt: '#7E878F', dz: 0.05 },
    ] },
  { id: 'eyepatch', zh: '海盗眼罩', en: 'Eye patch', slot: 'eyes', culture: '海盗', place: 'specs', flat: true, b2: true, A: [50, 50],
    pieces: [
      { d: 'M53 43.6L14 29M64.8 46L90 39.4', color: '#24262B', alt: '#7A2430', line: 2.2, clipPet: true, dz: -0.2 },
      { d: PATCH_D, color: '#24262B', alt: '#7A2430', paints: [{ d: tpath(PATCH_D, 58.5, 49.6, 0, 0.7), color: '#363943', alt: '#93303C', follow: true }] },
      { d: circ(53.6, 44.2, 1.2) + circ(63.8, 44.6, 1.2), color: DC.gold, rule: 'nonzero', dz: 0.1 },
    ] },
  // ---------------- 嘴巴 mouth ----------------
  { id: 'clownnose', zh: '小丑红鼻子', en: 'Clown nose', slot: 'mouth', culture: '马戏团', place: 'specs', flat: true, b2: true, A: [50, 50],
    pieces: [{ d: circ(50, 53.4, 4.9), color: '#E0453A', alt: '#8E1B24',
      paints: [{ d: circ(50, 53.4, 4.9) + hole(48.9, 52.3, 4.5), color: '#B8322A', alt: '#5E1018', follow: true }, { d: rell(48.2, 51.6, 1.6, 1.1, -35), color: '#FFD9D2', alt: '#C9727A', follow: true }] }] },
  { id: 'blower', zh: '派对吹卷', en: 'Party blower', slot: 'mouth', culture: '派对 / 新年', place: 'muzzle', flat: true, b2: true, A: [50, 50], W0: 36, H0: 12, tilt: -6, k: 1.45,
    // still (11-28: the user wants no motion): blown half out, a straight striped tube whose end is still rolled up
    pieces: [
      { d: rrect(57.2, 50, 77.6, 55.2, 2.6), color: '#F48FB8', alt: '#5FB7E6',
        paints: [{ d: `M-50 ${BLOW_CUT}H150V60H-50Z`, color: '#E2719F', alt: '#3F97CC', follow: true }, { d: BLOWER_STRIPES.up, color: '#FFD866' }, { d: BLOWER_STRIPES.lo, color: '#EDBB45' }] },
      { d: circ(76.6, 48.2, 5.8), color: '#F48FB8', alt: '#5FB7E6', dz: 0.1,
        paints: [{ d: circ(76.6, 48.2, 5.8) + hole(75.8, 47.2, 5.5), color: '#E2719F', alt: '#3F97CC', follow: true }, { d: BLOWER_SPIRAL, color: '#FFD866' },
          { d: rell(73.6, 44.6, 1.5, 0.8, -40), color: '#FFE3EE', alt: '#D9F0FB', follow: true }] },
      { d: capsule(50.6, 52.6, 58.6, 52.6, 3.8), color: DC.white, alt: '#DCEFFA', dz: 0.2, paints: [{ d: 'M-50 53.8H150V60H-50Z', color: '#E6E1D6', alt: '#BFDDF0', follow: true }] },
      { d: rrect(56.8, 49.9, 58.8, 55.3, 0.8), color: '#7CC4EC', alt: '#F2C14E', dz: 0.25 },
    ] },
  { id: 'hongbao', zh: '叼红包', en: 'Red envelope', slot: 'mouth', culture: '春节', place: 'muzzle', flat: true, b2: true, A: [50, 50], W0: 20, H0: 17, tilt: 14, k: 1.2,
    pieces: [{ d: rrect(51.4, 48.4, 63.4, 64.4, 1.8), color: '#D93A30', alt: '#E8B23A',
      paints: [{ d: BAND(61, 62.2), color: '#F2C14E', alt: '#B42C25', follow: true },
        { d: 'M50.4 47.4L64.4 47.4L64.4 51L57.4 55.4L50.4 51Z', color: '#B42C25', alt: '#C9952A', follow: true },
        { d: circ(57.4, 55.6, 2.9), color: '#F2C14E', alt: '#D93A30', follow: true },
        { d: rrect(56.5, 54.7, 58.3, 56.5, 0.35), color: '#D93A30', alt: '#E8B23A', follow: true }] }] },
  { id: 'dango', zh: '三色团子', en: 'Dango', slot: 'mouth', culture: '二次元 / 日式点心', place: 'muzzle', flat: true, b2: true, A: [50, 50], W0: 40, H0: 14, dx: -2, k: 1.1,
    pieces: [
      { d: capsule(51.6, 52, 91.4, 59.4, 2.4), color: '#E8D9B8', alt: '#B9A27A', dz: -0.5 },
      ...DANGO.map(([x, y, c, alt, shade], i) => ({ d: circ(x, y, 5.2), color: c, alt, dz: 0.1 * i,
        paints: [{ d: circ(x, y, 5.2) + hole(x - 1.1, y - 1.1, 4.8), color: shade, alt: shadeC(alt, 0.12), follow: true }, { d: rell(x - 2, y - 2.2, 1.5, 0.9, -35), color: DC.white, op: 0.7 }] })),
    ] },
  { id: 'foxtail', zh: '叼狗尾巴草', en: 'Foxtail grass', slot: 'mouth', culture: '二次元 / 悠闲', place: 'muzzle', flat: true, b2: true, A: [50, 50], W0: 37, H0: 14, k: 1.1,
    pieces: [
      { d: FOXTAIL_LEAF, color: '#5E9B4F', alt: '#B98B45', dz: -0.1 },
      { d: FOXTAIL_STEM, color: '#7FA65A', alt: '#C9A65A' },
      { d: FOXTAIL_SPIKE2, color: '#D6DE8A', alt: '#E6C67A', pivot: [71, 43.8], dangle: 0.9,
        rule: 'nonzero', paints: [{ d: FOXTAIL_CORE, color: '#B7C46A', alt: '#CFA95E', follow: true }] },
    ] },
  // ---------------- 脖子 neck ----------------
  { id: 'ruff', zh: '小丑褶领', en: 'Clown ruff', slot: 'neck', culture: '马戏团', place: 'collar', gen: 'ruff', flat: true, b2: true, A: [50, 40], W0: 40, H0: 14,
    pieces: [{ d: rrect(30, 38, 70, 46, 4), color: DC.white }] },
  { id: 'sailor', zh: '水手服领', en: 'Sailor collar', slot: 'neck', culture: '水手服 / 二次元', place: 'collar', gen: 'sailor', flat: true, b2: true, A: [50, 40], W0: 40, H0: 16,
    pieces: [{ d: rrect(30, 38, 70, 46, 4), color: '#2F4A7A' }] },
  { id: 'luckyknot', zh: '中国结', en: 'Lucky knot', slot: 'neck', culture: '春节', place: 'collar', gen: 'knot', flat: true, b2: true, A: [50, 40], W0: 30, H0: 20,
    pieces: [{ d: rrect(40, 40, 60, 60, 4), color: '#D93A30' }] },
  { id: 'jkribbon', zh: 'JK 领结', en: 'School ribbon', slot: 'neck', culture: 'JK 校服 / 二次元', place: 'collar', gen: 'jk', flat: true, b2: true, A: [50, 40], W0: 30, H0: 16,
    pieces: [{ d: rrect(36, 38, 64, 50, 4), color: '#D9434F' }] },

  // ---------------- 背后 back ----------------
  { id: 'broom', zh: '女巫扫帚', en: "Witch's broom", slot: 'back', culture: '万圣节 / 魔法', place: 'behind', at: 'across', flat: true, b2: true, A: [50, 50], W0: 24, H0: 84, fitL: 1.22, rot: 56, fy: 0.52, iconRot: 40,
    pieces: [
      { d: capsule(50, 9, 50, 70, 3.4) + circ(50, 9.4, 2.7), color: '#8A5A3B', alt: '#C9965F', rule: 'nonzero',
        paints: [{ d: capsule(51.15, 12.4, 51.15, 68, 1.1), color: '#A0704B', alt: '#DDB07A', follow: true }] },
      { d: BROOM_HEAD2, color: '#EBC860', alt: '#D69A4A', dz: 0.1, paints: [{ d: BROOM_BUNDLES, color: '#DDB24C', alt: '#C3873C', follow: true }] },
      { d: BROOM_TUFT, color: '#EBC860', alt: '#D69A4A', dz: 0.12 },
      { d: rrect(45, 67.6, 55, 72, 1.5), color: '#E07B39', alt: '#B5352B', dz: 0.2, paints: [{ d: BAND(69.3, 70.3), color: '#B95E26', alt: '#86261F', follow: true }] },
    ] },
  { id: 'pennant', zh: '马戏团小旗', en: 'Circus pennant', slot: 'back', culture: '马戏团', place: 'behind', at: 'slung', flat: true, b2: true, A: [50, 46], W0: 20, H0: 46, rot: 14, ks: 1.4, up: 2,
    pieces: [
      { d: capsule(50, 22, 50, 66, 2), color: '#E8D9B8', alt: '#B9A27A', dz: -0.5 },
      { d: PENNANT_FLAG, color: DC.red, alt: '#3E7CC4',
        paints: [{ d: 'M55 18L59 18L59 44L55 44Z' + 'M63 18L67 18L67 44L63 44Z', color: DC.white }], anim: { r: 5, per: 0.9, px: 50.6, py: 30.6 } },
      { d: circ(72.2, 30.9, 1.7), color: DC.gold, dz: 0.1, anim: { r: 5, per: 0.9, px: 50.6, py: 30.6 } },
      { d: circ(50, 21.4, 2.4), color: DC.gold, dz: 0.2 },
    ] },
  { id: 'magicbow', zh: '魔法少女蝴蝶结', en: 'Magical bow', slot: 'back', culture: '魔法少女 / 二次元', place: 'behind', at: 'sides', flat: true, b2: true, A: [50, 50], W0: 26, fitH: 0.42, fy: 0.6,
    pieces: [
      { d: BOW_TAIL, color: '#F27BAE', alt: '#A98BE0', dz: -0.1, paints: [{ d: BOW_TAIL_FOLD, color: '#E0619A', alt: '#8E6FCC', follow: true }] },
      { d: BOW_LOOP, color: '#F7A1C4', alt: '#C9A7EB', paints: [{ d: BOW_IN, color: '#E77FA8', alt: '#A98BE0', follow: true }] },
      { d: BOW_STAR, color: '#FFD45C', dz: 0.1 },
    ] },
  { id: 'giftsack', zh: '圣诞礼物袋', en: 'Gift sack', slot: 'back', culture: '圣诞节', place: 'behind', at: 'side', flat: true, b2: true, A: [55, 52], W0: 28, fitH: 0.5, fy: 0.5,
    pieces: [
      { d: GIFT_BOX, color: '#4FB0A0', alt: '#5FA8D8', dz: -0.3, paints: [{ d: GIFT_RIB, color: DC.gold }] },
      { d: GIFT_BOX2, color: '#F2C14E', alt: '#F48FB8', dz: -0.35, paints: [{ d: GIFT_RIB2, color: '#D9483B', alt: '#3E7CC4' }] },
      { d: SACK_D, color: '#D9483B', alt: '#9A6A45',
        paints: [{ d: SACK_SHADE, color: '#B8372D', alt: '#7E5536', follow: true }, { d: SACK_PATCH, color: '#EE7A5E', alt: '#C29468', follow: true }] },
      { d: SACK_TIE, color: DC.gold, dz: 0.1, rule: 'nonzero' },
    ] },
  { id: 'guitar', zh: '电吉他', en: 'Electric guitar', slot: 'back', culture: '摇滚 / 乐队', place: 'behind', at: 'lean', flat: true, b2: true, A: [50, 66.6], W0: 22, H0: 58, fitH: 1, rot: 14,
    pieces: [
      { d: GUITAR_PEGS, color: '#D8D2C8', alt: '#8E8A84', dz: -0.25, rule: 'nonzero' },
      { d: capsule(50, 15, 50, 48, 3.2) + rrect(47, 8.6, 53, 17.4, 1.6), color: '#3B2A22', alt: '#6B4A35', rule: 'nonzero', dz: -0.2,
        paints: [{ d: GUITAR_DOTS, color: '#E8DCC8' }] },
      { d: scaleD(GUITAR_BODY, 50, 66.6, 1.3), color: '#D9483B', alt: '#5FA8D8',
        paints: [{ d: scaleD(GUITAR_GUARD, 50, 66.6, 1.3), color: DC.white }, { d: rrect(44.28, 49.18, 52.08, 51.52, 1) + rrect(44.28, 55.42, 52.08, 57.76, 1) + rrect(44.6, 60.4, 51.8, 62.2, 0.9), color: '#2D2D33' },
          { d: circ(55, 60, 1.5) + circ(58, 57.4, 1.5), color: DC.gold }] },
    ] },
  { id: 'parrot', zh: '小鹦鹉', en: 'Parrot', slot: 'back', culture: '海盗', place: 'behind', at: 'side', flat: true, b2: true, A: [46.4, 60], W0: 20, fitH: 0.36, fy: 0.24,
    pieces: [
      { d: PARROT_TAIL_G, color: '#2E7D3A', alt: '#2F5D9E', dz: -0.3, rule: 'nonzero', paints: [{ d: 'M30 67H60V80H30Z', color: '#3E7CC4', alt: '#F2C14E', follow: true }] },
      { d: PARROT_TAIL_R, color: '#E0453A', dz: -0.28, rule: 'nonzero' },
      { d: PARROT_FEET, color: '#F2B33D', dz: -0.15, rule: 'nonzero' },
      { d: PARROT_NECK, color: '#3FA34D', alt: '#3E7CC4', dz: -0.02 },
      { d: PARROT_BODY2, color: '#3FA34D', alt: '#3E7CC4', paints: [{ d: PARROT_BELLY2, color: '#9AD06A', alt: '#8FC3EE', follow: true }] },
      { d: PARROT_WING, color: '#3E7CC4', alt: '#F2C14E', dz: 0.05,
        paints: [{ d: PARROT_TIER2, color: '#2E7D3A', alt: '#2F5D9E', follow: true }, { d: PARROT_TIER1, color: '#36953F', alt: '#356FB6', follow: true }] },
      { d: PARROT_CREST2, color: '#E0453A', dz: 0.06, anim: nod, rule: 'nonzero' },
      { d: PARROT_HEAD2, color: '#3FA34D', alt: '#3E7CC4', dz: 0.1, anim: nod,
        paints: [{ d: PARROT_FACE, color: '#F7F2E6' }, { d: circ(53.9, 41.1, 1.3), color: DC.ink }, { d: circ(54.3, 40.6, 0.45), color: DC.white }] },
      { d: PARROT_BEAK_LO, color: '#D9902A', dz: 0.18, anim: nod },
      { d: PARROT_BEAK_UP, color: '#F2B33D', dz: 0.2, anim: nod },
    ] },
];
for (const d of DECOR2) { DECOR.push(d); DECOR_BY_ID[d.id] = d; }

// ---------- batch 1 pieces redrawn to batch 2's finish (11-29, user: 顺带也优化下「圣诞帽」和「厨师帽」) ----------
// Their entries (fit, place, over) stay in decor.js; only the drawing is replaced here, where the helpers are.
/** A round puff with n soft bumps round its edge (a pom-pom). */
const fluff = (cx, cy, R, n, bump = 0.62, rot = -90) => {
  const P = (k) => { const a = (rot + (k * 360) / n) * D2R; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; };
  const rb = r2(2 * R * Math.sin(Math.PI / n) * bump);
  let d = `M${r2(P(0)[0])} ${r2(P(0)[1])}`;
  for (let k = 1; k <= n; k++) d += `A${rb} ${rb} 0 0 1 ${r2(P(k)[0])} ${r2(P(k)[1])}`;
  return d + 'Z';
};
/** A band with round ends whose long edges are soft bumps (fur trim); returns the bumps' middles too. */
const fluffBand = (x1, y1, x2, y2, n, bump = 0.7) => {
  const r = (y2 - y1) / 2, a = x1 + r, b = x2 - r, step = (b - a) / n, rb = r2(step * bump);
  let d = `M${r2(a)} ${y1}`;
  for (let k = 1; k <= n; k++) d += `A${rb} ${rb} 0 0 1 ${r2(a + k * step)} ${y1}`;
  d += `A${r2(r)} ${r2(r)} 0 0 1 ${r2(b)} ${y2}`;
  for (let k = n - 1; k >= 0; k--) d += `A${rb} ${rb} 0 0 1 ${r2(a + k * step)} ${y2}`;
  return { d: d + `A${r2(r)} ${r2(r)} 0 0 1 ${r2(a)} ${y1}Z`, mids: Array.from({ length: n }, (_, k) => a + (k + 0.5) * step), step };
};
/** The part of circle (cx, cy, r) outside circle (hx, hy, hr), as one closed shape (a crescent). Unlike
 *  circ + hole, it stays a crescent where the piece reaches past the circle. */
const crescent = (cx, cy, r, hx, hy, hr) => {
  const dx = hx - cx, dy = hy - cy, d = Math.hypot(dx, dy), a = (r * r - hr * hr + d * d) / (2 * d), h = Math.sqrt(r * r - a * a);
  const bx = cx + (a * dx) / d, by = cy + (a * dy) / d, P = [bx - (h * dy) / d, by + (h * dx) / d], Q = [bx + (h * dy) / d, by - (h * dx) / d];
  const ang = (p, ox, oy) => Math.atan2(p[1] - oy, p[0] - ox), norm = (t) => ((t % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const away = Math.atan2(-dy, -dx), aP = ang(P, cx, cy), aQ = ang(Q, cx, cy), bQ = ang(Q, hx, hy), bP = ang(P, hx, hy);
  const s1 = norm(away - aP) < norm(aQ - aP) ? 1 : 0, s2 = norm(away - bQ) < norm(bP - bQ) ? 1 : 0;
  const pt = (q) => `${r2(q[0])} ${r2(q[1])}`;
  return `M${pt(P)}A${r} ${r} 0 ${a > 0 ? 1 : 0} ${s1} ${pt(Q)}A${hr} ${hr} 0 ${d - a < 0 ? 1 : 0} ${s2} ${pt(P)}Z`;
};
const FUR_SHADE = '#ECE4D6';
{
  // Santa hat: the red cone in two reds (its far side and the fold's underside darker, a soft shine down
  // the near side), a fur trim of soft tufts shaded under each tuft, a fluffy pom shaded on its lower side
  const trim = fluffBand(35.2, 55.7, 64.8, 60.4, 6, 0.85), lit = fluffBand(34.9, 54.5, 64.5, 59.2, 6, 0.85);
  DECOR_BY_ID.santa.pieces = [
    { d: D(`M37.2 56.4C37.2 47.6 40.6 39.2 47.4 34.8C53.4 30.9 61.6 30.4 66.8 33.6C68.6 34.7 69.9 36.2 70.6 38
           C70.8 38.6 70.2 39 69.7 38.6C68.6 37.4 67 36.9 65 37.4C61.8 38.2 60.7 42.6 61.4 47.6C61.8 50.6 62.3 53.6 62.8 56.4Z`), color: DC.red, vol: 0.7, nowrap: true,
      paints: [{ d: 'M54.4 62C55 52.4 56.6 43.6 60.2 39.4C62.4 36.9 66.4 35.8 72 37.2L80 62Z', color: '#B9372C' },
               { d: rell(41.7, 46.4, 1.15, 5.2, 16) + rell(50.6, 34.9, 0.9, 2.6, 62), color: '#EA6F60' }] },
    { d: trim.d, color: DC.fur, vol: 0.9, rim: 0.8, dz: 0.4, cut: 1,
      paints: [{ d: rrect(30, 50, 70, 66, 0), color: FUR_SHADE }, { d: lit.d, color: DC.fur }] },
    { d: fluff(70, 39.3, 2.9, 8), color: DC.fur, vol: 0.9, rim: 0.5, dz: 5.6, pivot: [69.6, 38.6], dangle: 0.6,
      paints: [{ d: crescent(71.1, 40.5, 3.4, 69.4, 38.5, 3.3), color: FUR_SHADE }] },
  ];
  DECOR_BY_ID.santa.iconFlat = true;
  // chef hat: the same puffs and band, shaded on the far (right) side like the Santa hat; each side puff
  // rounded off by a soft shade under its lower edge, the band shaded along its foot
  DECOR_BY_ID.chef.pieces = [
    { d: D(`M37 53V42.6C34 41.2 32.2 38.4 32.2 35.2C32.2 30.4 36.2 26.6 41 26.6C42 26.6 43 26.8 43.9 27.1C45.4 23.9 48 22 51.2 22
           C54.6 22 57.4 24.1 58.6 27.2C59.4 27 60.2 26.9 61 26.9C65.5 26.9 69 30.5 69 35C69 38.4 66.9 41.3 63 42.6V53Z`), color: DC.fur, vol: 1, rim: 1.1,
      paints: [{ d: crescent(61, 35, 8.1, 58, 32.2, 8.6) + crescent(41, 35.2, 8.8, 39.6, 32.6, 9.4)
                   + 'M58.6 40.78A8.6 8.6 0 0 0 66 35.36V54H59C58.4 49.6 58.2 45 58.6 40.78Z', color: FUR_SHADE }] },
    { d: rrect(35.8, 50.5, 64.2, 61, 2.2), color: DC.fur, vol: 1.1, rim: 1.1, dz: 0.3, cut: 1,
      paints: [{ d: rell(50, 61.8, 16.4, 2.4) + 'M59.4 49V63H66V49Z', color: FUR_SHADE }] },
  ];
  DECOR_BY_ID.chef.iconFlat = true;
}

// ---------- neck pieces drawn for each pet (batch 2) ----------
/** The necklace line raised by `up` (times the face's size): a collar sits up under the chin. */
const raised = (g, up) => (g.sash != null ? g : { ...g, yN: g.yN - up * g.k });
Object.assign(NECK_GEN, {
  ruff(g0, f) {
    const g = raised(g0, 2);
    // a clown's pleated ruff: a band under the chin with big round frills along its lower edge, white and
    // pink in turn (the pink ones sit in front), each with a soft shade along its round foot; a yellow row of
    // frills peeking out between them; red pompoms with a shine below (one on a short body)
    const k = g.k, n = Math.max(5, Math.round((g.x2 - g.x1) / (7 * k))) | 1, r = 4.4 * k;
    const pts = arcPts(g, n).map(([x, y]) => [r2(x), r2(y + 1.4 * k)]);
    const frills = (odd) => pts.filter((_, i) => i % 2 === odd);
    const front = (odd) => frills(odd).map(([x, y]) => circ(x, y, r2(r))).join('');
    const cup = (odd) => frills(odd).map(([x, y]) => circ(x, y, r2(r)) + hole(x, r2(y - 1.5 * k), r2(r * 0.96))).join('');
    const back = Array.from({ length: n - 1 }, (_, i) => { const x = g.x1 + ((g.x2 - g.x1) * (i + 0.5)) / (n - 1); return circ(r2(x), r2(arcY(g, x) + 4.2 * k), r2(r * 0.96)); }).join('');
    const yb = arcY(g, g.ex) + 4 * k + r, out = [
      { d: back, color: '#F5C842', alt: '#8FC9EE', rule: 'nonzero', dz: -0.1 },
      { d: arcD(g, -0.4 * k), color: DC.white, alt: '#F9D7E0', line: r2(4.4 * k), dz: -0.05 },
      { d: front(0), color: DC.white, alt: '#F9D7E0', rule: 'nonzero', paints: [{ d: cup(0), color: '#EFE6D8', alt: '#F2C3D0', follow: true }] },
      { d: front(1), color: '#F9C4D2', alt: '#F48FB8', rule: 'nonzero', dz: 0.02, paints: [{ d: cup(1), color: '#F2A9BD', alt: '#E2709A', follow: true }] },
    ];
    const room = f.bottom - 1.6 - yb, pr = 2.6 * k;
    if (room > 4.6 * k) {
      const ys = [yb + 2.4 * k, ...(room > 10.4 * k ? [yb + 8.2 * k] : [])];
      out.push({ d: ys.map((y) => circ(r2(g.ex), r2(y), r2(pr))).join(''), color: DC.red, alt: '#3E7CC4', dz: 0.1, rule: 'nonzero',
        paints: [{ d: ys.map((y) => rell(r2(g.ex - 0.9 * k), r2(y - 0.9 * k), r2(0.9 * k), r2(0.6 * k), -35)).join(''), color: DC.white, op: 0.6 }] });
    }
    return out;
  },
  sailor(g0, f) {
    const g = raised(g0, 4.4);
    // a navy collar from the sides down to a V in the middle, one white stripe along its edge, a red
    // neckerchief knot in the V with two short tails
    const ya = arcY(g, g.ex), k = Math.max(0.6, Math.min(g.k * 1.1, (f.bottom - 1.6 - ya) / 15)), w = 9 * k, v = 5 * k;
    const N = 8, L = [], R = [];
    for (let i = 0; i <= N; i++) { const x = g.x1 + ((g.ex - v - g.x1) * i) / N; L.push([x, arcY(g, x)]); }
    for (let i = 0; i <= N; i++) { const x = g.ex + v + ((g.x2 - g.ex - v) * i) / N; R.push([x, arcY(g, x)]); }
    const tip = [g.ex, ya + w + 4.6 * k], notch = [g.ex, ya + 5.4 * k];
    const lowR = R.slice().reverse().map(([x, y]) => [x, y + w]), lowL = L.slice().reverse().map(([x, y]) => [x, y + w]);
    // the outline: top edge left → notch → top edge right, then the lower edge back with the V tip between
    const pts = [...L, notch, ...R, ...lowR.slice(0, -1), tip, ...lowL.slice(1)];
    const outline = roundPoly(pts, pts.map(() => 0.01));
    const off = (pts2, dy) => pts2.map(([x, y]) => [x, y - dy]);
    const sR = off(lowR.slice(0, -1), 1.5 * k), sL = off(lowL.slice(1), 1.5 * k), sT = [tip[0], tip[1] - 2.4 * k];
    const sR2 = off(lowR.slice(0, -1), 3 * k), sL2 = off(lowL.slice(1), 3 * k), sT2 = [tip[0], tip[1] - 4.8 * k];
    const stripe = polyD([...sR, sT, ...sL, ...sL2.slice().reverse(), sT2, ...sR2.slice().reverse()]);
    const ky = ya + 6 * k, pv = [r2(g.ex), r2(ky + 1.6 * k)];
    return [
      { d: outline, color: '#2F4A7A', alt: '#5FA8D8', paints: [{ d: stripe, color: DC.white }] },
      { d: roundPoly([[g.ex - 1.6 * k, ky + 1.4 * k], [g.ex - 0.2 * k, ky + 1.8 * k], [g.ex - 1.2 * k, ky + 7.4 * k], [g.ex - 3.6 * k, ky + 6.6 * k]], 0.6 * k)
        + roundPoly([[g.ex + 0.2 * k, ky + 1.8 * k], [g.ex + 1.6 * k, ky + 1.4 * k], [g.ex + 3.6 * k, ky + 6.6 * k], [g.ex + 1.2 * k, ky + 7.4 * k]], 0.6 * k),
        color: DC.red, alt: '#F2C14E', rule: 'nonzero', pivot: pv, dangle: 0.5, dz: 0.1 },
      { d: rrect(r2(g.ex - 2.4 * k), r2(ky - 1.6 * k), r2(g.ex + 2.4 * k), r2(ky + 2.2 * k), r2(1.3 * k)), color: '#C7303A', alt: '#E0A82E', dz: 0.2 },
    ];
  },
  knot(g0, f) {
    const g = raised(g0, 3);
    // a red cord from near the sides down to a lucky knot: a woven diamond (a darker lattice, a gold heart)
    // with a round loop at each side and small loops round its edges; a gold bead, a gold cap and a full
    // red tassel with two darker strands
    const k0 = g.k, ya = arcY(g, g.ex);
    // the tassel is shorter where the body leaves little room below the neck, so the knot itself stays big
    const room = f.bottom - 1.6 - ya, tl = room / 17.6 < k0 ? 4.2 : 6.8;
    const k = Math.max(0.6, Math.min(k0 * 1.3, room / (10.8 + tl)));
    const s = 4.9 * k, hy = ya + 5.6 * k, xa = g.x1 + (g.x2 - g.x1) * 0.14, xb = g.x2 - (g.x2 - g.x1) * 0.14, top = hy - s - 0.6 * k;
    const pv = [r2(g.ex), r2(top)], ex = g.ex;
    const dia = (h, rr) => roundPoly([[ex, hy - h], [ex + h, hy], [ex, hy + h], [ex - h, hy]], rr);
    const ears = [-1, 1].map((u) => circ(r2(ex + u * (s + 0.6 * k)), r2(hy), r2(2.2 * k))).join('')
      + [[1, -1], [-1, -1], [1, 1], [-1, 1]].map(([u, v]) => circ(r2(ex + u * s * 0.55), r2(hy + v * s * 0.55), r2(1.7 * k))).join('');
    // the lattice: two bars along each pair of edges, a third of the way in
    const weave = [-1, 1].flatMap((c) => [-1, 1].map((u) => {
      const ox = c * s * 0.33, x1 = ex + ox - s, x2 = ex + ox + s;
      return capsule(r2(x1), r2(hy + u * (x1 - ex - ox)), r2(x2), r2(hy + u * (x2 - ex - ox)), r2(1.1 * k));
    })).join('');
    const ty = hy + s + 0.4 * k;
    const tb = ty + (2.6 + tl) * k, tassel = roundPoly([[ex - 1.8 * k, ty + 2.6 * k], [ex + 1.8 * k, ty + 2.6 * k], [ex + 2.8 * k, tb], [ex - 2.8 * k, tb]], [0.3 * k, 0.3 * k, 0.9 * k, 0.9 * k]);
    return [
      { d: `M${r2(xa)} ${r2(arcY(g, xa))}Q${r2(ex - (ex - xa) * 0.35)} ${r2(top + 0.4 * k)} ${r2(ex)} ${r2(top)}M${r2(xb)} ${r2(arcY(g, xb))}Q${r2(ex + (xb - ex) * 0.35)} ${r2(top + 0.4 * k)} ${r2(ex)} ${r2(top)}`, color: '#C7303A', alt: '#E0A82E', line: r2(1.7 * k) },
      { d: tassel, color: '#D93A30', alt: '#E8B23A', pivot: pv, dangle: 0.5, dz: 0.05,
        paints: [{ d: capsule(r2(ex - 0.9 * k), r2(ty + 3.6 * k), r2(ex - 1.3 * k), r2(tb + 0.4 * k), r2(0.8 * k)) + capsule(r2(ex + 0.9 * k), r2(ty + 3.6 * k), r2(ex + 1.3 * k), r2(tb + 0.4 * k), r2(0.8 * k)), color: '#A8261F', alt: '#C9952A', follow: true }] },
      { d: rrect(r2(ex - 2.1 * k), r2(ty + 1.2 * k), r2(ex + 2.1 * k), r2(ty + 3.2 * k), r2(0.8 * k)) + circ(r2(ex), r2(ty + 0.4 * k), r2(1.3 * k)), color: DC.gold, alt: '#C7303A', rule: 'nonzero', pivot: pv, dangle: 0.5, dz: 0.1 },
      { d: dia(s, 1.2 * k) + ears, color: '#D93A30', alt: '#E8B23A', rule: 'nonzero', pivot: pv, dangle: 0.5, dz: 0.15,
        paints: [{ d: weave, color: '#A8261F', alt: '#C9952A', follow: true }, { d: dia(1.5 * k, 0.4 * k), color: DC.gold, alt: '#C7303A', follow: true }] },
    ];
  },
  jk(g0, f) {
    const g = raised(g0, 4.4);
    // a Japanese school uniform's front: a white shirt collar (two pointed flaps meeting under the chin,
    // their points showing below the bow on each side) and a red ribbon tied in a bow where they meet,
    // its two tails hanging in the V between the points
    const ya = arcY(g, g.ex), ex = g.ex, room = f.bottom - 1.6 - ya, k = Math.max(0.6, Math.min(g.k * 1.15, room / 9.4));
    const P = (pts) => pts.map(([x, y]) => [r2(x), r2(y)]);
    // the collar reaches a good part of the way across even where the body leaves little room below it (wide, shallow points)
    const hw = Math.max(12.4 * k, (g.x2 - g.x1) * 0.3);
    const flap = (u) => {
      const xo = ex + u * hw;
      return roundPoly(P([[ex + u * 0.2 * k, ya - 1 * k], [xo, arcY(g, xo) - 1.2 * k], [ex + u * hw * 0.77, ya + 7.8 * k], [ex + u * 0.2 * k, ya + 3.2 * k]]),
        [0.6 * k, 1.4 * k, 1.4 * k, 0.6 * k]);
    };
    const ky = ya + 1.2 * k, pv = [r2(ex), r2(ky)], tl = Math.min(9.4 * k, room - 2 * k);
    const loop = (u) => roundPoly(P([[ex + u * 1 * k, ky - 1.2 * k], [ex + u * 6.4 * k, ky - 3.6 * k], [ex + u * 6.8 * k, ky + 3.2 * k], [ex + u * 1 * k, ky + 1.2 * k]]),
      [0.7 * k, 1.9 * k, 1.9 * k, 0.7 * k]);
    const knot = rrect(r2(ex - 1.8 * k), r2(ky - 1.9 * k), r2(ex + 1.8 * k), r2(ky + 1.9 * k), r2(1.1 * k));
    const tail = (u) => roundPoly(P([[ex + u * 0.2 * k, ky + 0.6 * k], [ex + u * 2.4 * k, ky + 1 * k], [ex + u * 4.6 * k, ky + tl], [ex + u * 3.1 * k, ky + tl - 0.8 * k], [ex + u * 1.8 * k, ky + tl + 0.4 * k]]),
      [0.5 * k, 0.5 * k, 0.4 * k, 0.5 * k, 0.4 * k]);
    return [
      { d: flap(-1) + flap(1), color: DC.white, alt: '#CFE3F5', rule: 'nonzero' },
      // one ribbon colour for the tails, the loops and the knot (the knot a darker paint that follows it), so they switch to the alt together
      { d: tail(-1) + tail(1), color: '#D9434F', alt: '#3B5A8E', rule: 'nonzero', pivot: pv, dangle: 0.5, dz: 0.1 },
      { d: loop(-1) + loop(1) + knot, color: '#D9434F', alt: '#3B5A8E', rule: 'nonzero', dz: 0.15, paints: [{ d: knot, color: '#B42C38', alt: '#26406B', follow: true }] },
    ];
  },
});
// (ahoge: color is only the wardrobe icon's; on a pet it takes the pet's own colour)
// the wardrobe icons of the neck pieces drawn for each pet: as drawn on a plain body
{
  const G0 = { yN: 40, x1: 30, x2: 70, ex: 50, dip: 3, k: 1 }, F0 = { bottom: 72 };
  for (const id of ['ruff', 'sailor', 'luckyknot', 'jkribbon']) { const d = DECOR_BY_ID[id]; d.pieces = NECK_GEN[d.gen](G0, F0); }
  // the JK collar's white would vanish on a light tile: its icon shows the light blue shirt the toast wears
  DECOR_BY_ID.jkribbon.pieces[0] = { ...DECOR_BY_ID.jkribbon.pieces[0], color: '#CFE3F5' };
}
}
