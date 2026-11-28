// Renders the capsule machine's synthesized sounds (prototype app.js sfx(), v6) to 44.1 kHz mono
// 16-bit WAVs at the prototype's own levels (its master gain 0.9, the same as its sound files at gain 1).
const { chromium } = require('playwright');
const fs = require('fs');
const out = process.argv[2];
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('about:blank');
  const sounds = await p.evaluate(async () => {
    const NOTE = { C6: 1046.5, D6: 1174.7, E6: 1318.5, G6: 1568, A6: 1760, C7: 2093, D7: 2349.3, E7: 2637, G7: 3136, C8: 4186, G3: 196, C4: 261.6, G4: 392 };
    const L1 = .09, L2 = .14;
    // a fixed noise, so every build gives the same files
    let seed = 7; const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    async function render(len, fn) {
      const AC = new OfflineAudioContext(1, Math.ceil(44100 * len), 44100);
      const master = AC.createGain(); master.gain.value = 0.9; master.connect(AC.destination);
      const NOISE = AC.createBuffer(1, AC.sampleRate * .4, AC.sampleRate); const d = NOISE.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1;
      const tone = (f, at, dur, { type = 'sine', gain = .1, a = .004, to = null } = {}) => {
        const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur);
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + a); g.gain.exponentialRampToValueAtTime(.0001, at + dur);
        o.connect(g).connect(master); o.start(at); o.stop(at + dur + .02);
      };
      const noise = (at, dur, { f = 2400, q = 5, gain = .12, type = 'bandpass' } = {}) => {
        const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = NOISE; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
        g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(.0001, at + dur); s.connect(fl).connect(g).connect(master); s.start(at); s.stop(at + dur + .02);
      };
      fn(tone, noise, .005);
      const buf = await AC.startRendering();
      return Array.from(buf.getChannelData(0));
    }
    const S = {};
    S.coin_in = await render(.4, (tone, noise, t) => { tone(NOTE.C7, t, .16, { type: 'triangle', gain: L2 }); tone(NOTE.G7, t + .055, .26, { gain: L2 * .8 }); noise(t, .02, { f: 5200, gain: .05 }); });
    for (const arg of [0, 1, 2]) S['coin_slot_' + arg] = await render(.25, (tone, noise, t) => { const f = [NOTE.C6, NOTE.E6, NOTE.G6][arg]; noise(t, .025, { f: 3800, gain: .06 }); tone(f, t + .01, .18, { type: 'triangle', gain: L1 }); tone(f * 2, t + .02, .12, { gain: L1 * .35 }); });
    S.bubble_up = await render(.2, (tone, noise, t) => { tone(NOTE.C6, t, .16, { gain: L1, to: NOTE.G6 }); });
    for (let arg = 1; arg <= 8; arg++) S['knob_tick_' + arg] = await render(.07, (tone, noise, t) => { noise(t, .028, { f: 2100 + arg * 120, q: 7, gain: .16 }); tone(NOTE.A6 / 2, t, .035, { type: 'square', gain: .018 }); });
    S.knob_clunk = await render(.6, (tone, noise, t) => { tone(NOTE.G3, t, .2, { gain: L2 * 1.4, to: 120 }); noise(t, .09, { f: 420, q: 1, gain: .12, type: 'lowpass' });
      for (let i = 0; i < 7; i++) noise(t + .08 + i * .055 + rand() * .02, .025, { f: 1400 + rand() * 900, q: 6, gain: .06 }); });
    for (const arg of [0, 1, 2]) S['drop_tok_' + arg] = await render(.26, (tone, noise, t) => { const f = [NOTE.D6, NOTE.E6, NOTE.G6][arg]; for (let i = 0; i < 2; i++) tone(f, t + i * .13, .09, { type: 'triangle', gain: L1 * (i ? .45 : 1) }); });
    S.pick = await render(.12, (tone, noise, t) => { tone(NOTE.E6, t, .08, { type: 'triangle', gain: L1 }); });
    S.roll_back = await render(.3, (tone, noise, t) => { [NOTE.G6, NOTE.E6, NOTE.D6, NOTE.C6].forEach((f, i) => tone(f, t + i * .05, .06, { type: 'triangle', gain: L1 * .55 })); });
    S.twist_tick = await render(.05, (tone, noise, t) => { noise(t, .02, { f: 3300, q: 8, gain: .1 }); });
    return S;
  });
  await b.close();
  fs.mkdirSync(out, { recursive: true });
  for (const [name, data] of Object.entries(sounds)) {
    // trim the silent tail, keep 10 ms
    let end = data.length; while (end > 1 && Math.abs(data[end - 1]) < 1e-4) end--;
    end = Math.min(data.length, end + 441);
    const n = end, buf = Buffer.alloc(44 + n * 2);
    buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
    buf.writeUInt32LE(44100, 24); buf.writeUInt32LE(88200, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
    let peak = 0;
    for (let i = 0; i < n; i++) { const v = Math.max(-1, Math.min(1, data[i])); peak = Math.max(peak, Math.abs(v)); buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2); }
    fs.writeFileSync(`${out}/${name}.wav`, buf);
    console.log(name, (n / 44100).toFixed(3) + 's', 'peak', peak.toFixed(3));
  }
})();
