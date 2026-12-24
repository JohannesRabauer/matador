// All sound is synthesised here. Nothing plays before the first tap or key.
let ctx = null, out = null, noise = null, muted = false, groove = null;

export function setMuted(m) {
  muted = m;
  if (out) out.gain.setTargetAtTime(m ? 0 : 0.7, ctx.currentTime, 0.02);
}

export function unlock() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!ctx) {
    try { ctx = new AC(); } catch { return; }
    const comp = ctx.createDynamicsCompressor();
    out = ctx.createGain();
    out.gain.value = muted ? 0 : 0.7;
    out.connect(comp); comp.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}

const ready = () => ctx && !muted && ctx.state === 'running';

function env(vol, at, attack, len) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  g.connect(out);
  return g;
}
function hiss({ vol = 0.2, len = 0.2, attack = 0.005, type = 'bandpass', from = 800, to = from, q = 1, at = 0 }) {
  const t = ctx.currentTime + at;
  const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  src.connect(f); f.connect(env(vol, t, attack, len));
  src.start(t, Math.random() * 0.5); src.stop(t + len + 0.02);
}
function tone({ vol = 0.2, len = 0.2, attack = 0.005, type = 'sine', from = 440, to = from, at = 0 }) {
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  o.connect(env(vol, t, attack, len)); o.start(t); o.stop(t + len + 0.02);
}
/** A small crowd: detuned saws through two vowel filters, gliding O to E. */
function crowd(vol, len) {
  const t = ctx.currentTime;
  const g = env(vol, t, 0.09, len);
  const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter();
  f1.type = f2.type = 'bandpass'; f1.Q.value = 5; f2.Q.value = 7;
  f1.frequency.setValueAtTime(480, t); f1.frequency.linearRampToValueAtTime(430, t + len * 0.6);
  f2.frequency.setValueAtTime(850, t); f2.frequency.linearRampToValueAtTime(2000, t + len * 0.45);
  f1.connect(g); f2.connect(g);
  for (let i = 0; i < 7; i++) {
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    const base = 120 * (1 + i * 0.17) * (0.97 + Math.random() * 0.06);
    o.frequency.setValueAtTime(base, t);
    o.frequency.linearRampToValueAtTime(base * 1.22, t + len * 0.35);
    o.frequency.linearRampToValueAtTime(base * 1.02, t + len);
    o.connect(f1); o.connect(f2); o.start(t); o.stop(t + len + 0.02);
  }
}

export const sfx = {
  aim() { if (ready()) for (let i = 0; i < 2; i++) hiss({ vol: 0.12, len: 0.13, from: 500, to: 260, at: i * 0.24 }); },
  lock() { if (ready()) { hiss({ vol: 0.22, len: 0.22, from: 1500, to: 380, q: 0.8 }); tone({ vol: 0.1, len: 0.16, type: 'triangle', from: 190, to: 130 }); } },
  charge() { if (ready()) for (let i = 0; i < 6; i++) tone({ vol: 0.2, len: 0.07, from: 95, to: 48, at: i * 0.075 }); },
  near(tier) { if (ready()) { hiss({ vol: 0.12, len: 0.18, from: 700, to: 2600, q: 2 }); crowd(0.12 + tier * 0.09, 0.5 + tier * 0.15); } },
  crash(n) {
    if (!ready()) return;
    tone({ vol: 0.55, len: 0.3, from: 150, to: 38 });
    hiss({ vol: 0.4, len: 0.35, type: 'lowpass', from: 3500, to: 240 });
    hiss({ vol: 0.18, len: 0.4, from: 1300, to: 500, q: 3, at: 0.08 });
    for (const [k, f] of [[0, 562], [1, 845], [2, 1190]]) tone({ vol: 0.07, len: 0.45, type: 'square', from: f * (1 + n * 0.03), at: 0.05 + k * 0.004 });
  },
  bonk() { if (ready()) { tone({ vol: 0.35, len: 0.16, from: 210, to: 85, type: 'triangle' }); hiss({ vol: 0.12, len: 0.08, from: 900 }); } },
  hit() { if (ready()) { tone({ vol: 0.4, len: 0.25, from: 120, to: 50 }); tone({ vol: 0.16, len: 0.65, type: 'triangle', from: 320, to: 1150 }); } },
  land() { if (ready()) { tone({ vol: 0.3, len: 0.14, from: 130, to: 55 }); hiss({ vol: 0.2, len: 0.2, from: 900, to: 250 }); } },
  dip() { if (ready()) for (let i = 0; i < 4; i++) tone({ vol: 0.16, len: 0.12, from: 260 + i * 90, to: 520 + i * 130, at: i * 0.06 }); },
  splat() { if (ready()) hiss({ vol: 0.28, len: 0.2, type: 'lowpass', from: 2400, to: 260 }); },
  boo() { if (ready()) hiss({ vol: 0.1, len: 0.5, attack: 0.1, from: 420, to: 320, q: 3 }); },
  chain(n) { if (ready()) for (let i = 0; i < Math.min(6, n); i++) tone({ vol: 0.13, len: 0.2, type: 'triangle', from: 440 * 2 ** ([0, 4, 7, 12, 16, 19][i] / 12), at: i * 0.07 }); },
  boom() { if (ready()) { tone({ vol: 0.6, len: 0.7, from: 88, to: 26 }); hiss({ vol: 0.3, len: 0.9, type: 'lowpass', from: 1800, to: 120, at: 0.03 }); crowd(0.3, 1); } },
  hold() { if (ready()) hiss({ vol: 0.16, len: 0.45, attack: 0.3, from: 300, to: 2200, q: 2 }); },
  boing() { if (ready()) { tone({ vol: 0.3, len: 0.12, type: 'triangle', from: 140, to: 420 }); tone({ vol: 0.2, len: 0.3, type: 'sine', from: 430, to: 190, at: 0.1 }); } },
  enter() { if (ready()) { pluck(220, 0, 0.16); pluck(330, 0.11, 0.16); pluck(349, 0.22, 0.2); } },
  fiesta() { if (ready()) { crowd(0.3, 1.3); [0, 4, 7, 12, 7, 12].forEach((n, i) => tone({ vol: 0.12, len: 0.17, type: 'square', from: 392 * 2 ** (n / 12), at: i * 0.09 })); } },
  rose() { if (ready()) [0, 7, 12, 16].forEach((n, i) => tone({ vol: 0.15, len: 0.25, type: 'triangle', from: 523 * 2 ** (n / 12), at: i * 0.07 })); },
  goal() { if (ready()) [0, 5, 9, 12].forEach((n, i) => pluck(440 * 2 ** (n / 12), 0.15 + i * 0.09, 0.2)); },
  gate() { if (ready()) { tone({ vol: 0.2, len: 0.45, type: 'sawtooth', from: 130, to: 98 }); hiss({ vol: 0.12, len: 0.4, from: 260, to: 180, q: 4 }); } },
  bell() { if (ready()) for (let i = 0; i < 4; i++) { tone({ vol: 0.12, len: 0.3, type: 'square', from: 540 + (i % 2) * 60, at: i * 0.13 }); tone({ vol: 0.07, len: 0.25, type: 'triangle', from: 1450, at: i * 0.13 }); } },
  click() { if (ready()) tone({ vol: 0.1, len: 0.05, type: 'triangle', from: 620, to: 420 }); },
  end() { if (ready()) { crowd(0.3, 1.5); [0, 1, 3, 4].forEach((n, i) => pluck(329.6 / 2 ** (n / 12), 0.12 * i, 0.22)); } },
};

function pluck(freq, at, vol) {
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator(), f = ctx.createBiquadFilter();
  o.type = 'sawtooth'; o.frequency.value = freq;
  f.type = 'lowpass'; f.frequency.setValueAtTime(freq * 8, t); f.frequency.exponentialRampToValueAtTime(freq * 1.2, t + 0.25);
  o.connect(f); f.connect(env(vol, t, 0.004, 0.5)); o.start(t); o.stop(t + 0.52);
}

// A twelve-beat hand-clap pattern with a falling Phrygian line underneath.
const ACCENT = [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
const LINE = [[220, 330], [196, 294], [174.6, 261.6], [164.8, 247]];
export function startGroove(heat) {
  stopGroove();
  let beat = 0, next = 0;
  groove = setInterval(() => {
    if (!ready()) { next = 0; return; }
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 0.2) {
      const at = next - ctx.currentTime, h = heat(), b = beat % 12, bar = LINE[Math.floor(beat / 12) % 4];
      if (ACCENT[b]) hiss({ vol: 0.07, len: 0.05, from: 1500, q: 1.4, at });
      else if (h > 0.4) hiss({ vol: 0.025, len: 0.03, from: 2300, q: 1.4, at });
      if (b === 0) pluck(bar[0] / 2, at, 0.13);
      if (b === 3 || b === 8 || (h > 0.6 && b === 10)) pluck(bar[1], at, 0.055);
      beat++; next += 0.19 - h * 0.05;
    }
  }, 60);
}
export function stopGroove() { clearInterval(groove); groove = null; }
