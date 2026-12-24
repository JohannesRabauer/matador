// Drawing building blocks shared by the live arena, the painting and the cards.
export const INK = '#2b1b33', PAPER = '#f7ecd2', RED = '#d3202f', DARKRED = '#9c1220', GOLD = '#eeb33c';
export const PIGMENT = ['#1d7c7a', '#e39a1f', '#2e5aa0', '#e07f98', '#74873a', '#6d4580'];
export const HIDE = ['#c9d3d2', '#e6d3b1', '#aebccb', '#eadbd6', '#cdcbb0', '#c5b9cc'];
export const SUIT = ['#1d7c7a', '#6d4580'];
const TAU = Math.PI * 2;

export function rng(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A paint splat around 0,0 with radius 1: lobes, plus loose drops outside. */
export function splatPath(seed, drops = 5) {
  const r = rng(Math.floor(seed * 1e9) + 7), p = new Path2D(), n = 14, pts = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + r() * 0.7) / n) * TAU, k = i % 2 ? 0.6 + r() * 0.2 : 0.95 + r() * 0.5;
    pts.push([Math.cos(a) * k, Math.sin(a) * k]);
  }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  p.moveTo(...mid(pts[n - 1], pts[0]));
  for (let i = 0; i < n; i++) p.quadraticCurveTo(...pts[i], ...mid(pts[i], pts[(i + 1) % n]));
  p.closePath();
  for (let i = 0; i < drops; i++) {
    const a = r() * TAU, d = 1.15 + r() * 0.75, q = 0.05 + r() * 0.13, x = Math.cos(a) * d, y = Math.sin(a) * d;
    p.moveTo(x + q, y); p.arc(x, y, q, 0, TAU);
  }
  return p;
}

const BLOTS = [[-0.95, 0.12, 0.62], [0.1, -0.42, 0.55], [-0.35, 0.5, 0.5], [-0.6, -0.5, 0.46], [0.35, 0.35, 0.5], [-1.4, -0.2, 0.42], [-0.15, 0, 0.6]];
const BLOT = BLOTS.map((b, i) => splatPath(0.11 * (i + 1), 2));

function ell(c, x, y, rx, ry, a = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU); }

/** A bull seen from above, facing +x, with radius r. */
export function drawBull(c, { r, red = 0, pigment = 0, gait = 0, state = 'roam', t = 0, kind = 'toro' }) {
  const lw = 3.2 / r;
  c.save(); c.scale(r, r); c.lineWidth = lw; c.strokeStyle = INK; c.lineJoin = c.lineCap = 'round';
  const run = state === 'charge' ? 0.36 : state === 'dizzy' || state === 'bonk' || state === 'sleep' ? 0.05 : state === 'aim' || state === 'lock' ? 0 : 0.2;
  const nap = state === 'sleep';
  const paw = state === 'aim' || state === 'lock' ? Math.max(0, Math.sin(t * 13)) * 0.32 : 0;
  c.fillStyle = INK;
  for (const [x, y, ph] of [[0.35, 0.72, 0], [0.35, -0.72, 2.4], [-1.25, 0.68, 3.1], [-1.25, -0.68, 5.4]]) {
    ell(c, x + Math.sin(gait + ph) * run - (x > 0 && y > 0 ? paw : 0), y, 0.24, 0.17); c.fill();
  }
  // Tail
  const w = Math.sin(t * 6 + pigment) * 0.35;
  c.lineWidth = lw * 1.7; c.beginPath(); c.moveTo(-1.65, 0); c.quadraticCurveTo(-2, w * 0.4, -2.2, w); c.stroke();
  ell(c, -2.24, w, 0.15, 0.1); c.fill();
  // Body: heavy shoulders, narrow hips
  c.lineWidth = lw;
  const body = new Path2D();
  body.moveTo(0.75, 0);
  body.bezierCurveTo(0.75, 0.75, 0.2, 0.98, -0.35, 0.82);
  body.bezierCurveTo(-0.8, 0.7, -1.05, 0.72, -1.35, 0.62);
  body.bezierCurveTo(-1.85, 0.45, -1.85, -0.45, -1.35, -0.62);
  body.bezierCurveTo(-1.05, -0.72, -0.8, -0.7, -0.35, -0.82);
  body.bezierCurveTo(0.2, -0.98, 0.75, -0.75, 0.75, 0);
  c.fillStyle = HIDE[pigment]; c.fill(body);
  c.save(); c.clip(body);
  c.fillStyle = 'rgba(43,27,51,.13)'; ell(c, -0.4, 0.75, 1.5, 0.4); c.fill();
  if (kind === 'rubber') {
    // A swimming ring round the belly
    for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? '#fff8e6' : '#e07f98'; c.fillRect(-0.95, -1 + i * 0.222, 0.62, 0.23); }
    c.lineWidth = lw * 0.8; c.beginPath(); c.moveTo(-0.95, -1); c.lineTo(-0.95, 1); c.moveTo(-0.33, -1); c.lineTo(-0.33, 1); c.stroke(); c.lineWidth = lw;
  }
  if (kind === 'sleeper') { c.fillStyle = 'rgba(46,90,160,.5)'; for (const [x, y] of [[-1.2, -0.3], [-0.8, 0.4], [-0.3, -0.45], [0.1, 0.3], [-1.3, 0.35], [-0.35, 0]]) { ell(c, x, y, 0.13, 0.13); c.fill(); } }
  if (kind === 'tank') { c.fillStyle = 'rgba(43,27,51,.22)'; c.fillRect(-0.95, -1, 0.3, 2); c.fillRect(-0.4, -1, 0.3, 2); }
  if (red > 0.5) {
    const k = red / 100 * BLOTS.length;
    BLOTS.forEach(([x, y, q], i) => {
      const g = Math.min(1, Math.max(0, k - i * 0.86));
      if (!g) return;
      c.save(); c.translate(x, y); c.scale(q * (0.5 + g * 0.6), q * (0.5 + g * 0.6));
      c.fillStyle = RED; c.fill(BLOT[i]);
      c.fillStyle = 'rgba(255,255,255,.5)'; ell(c, -0.25, -0.35, 0.2, 0.09, -0.5); c.fill();
      c.restore();
    });
  }
  c.restore();
  c.stroke(body);
  if (kind === 'leaker') {
    // An open paint tin strapped to his back
    c.lineWidth = lw * 1.4; c.beginPath(); c.moveTo(-0.7, -0.78); c.lineTo(-0.7, 0.78); c.stroke(); c.lineWidth = lw;
    c.fillStyle = '#a9b8bd'; ell(c, -0.7, 0, 0.5, 0.48); c.fill(); c.stroke();
    c.fillStyle = RED; ell(c, -0.7, 0, 0.36, 0.34); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.65)'; ell(c, -0.82, -0.13, 0.12, 0.05, -0.5); c.fill();
  }
  // Head
  const low = state === 'lock' || state === 'charge' ? 0.16 : 0;
  c.save(); c.translate(0.72 + low, 0);
  if (state === 'dizzy' || state === 'bonk') c.rotate(Math.sin(t * 7) * 0.25);
  c.fillStyle = HIDE[pigment];
  for (const s of [1, -1]) { ell(c, 0.06, s * 0.56, 0.12, 0.25, s * -0.5); c.fill(); c.stroke(); }
  c.fillStyle = PAPER;
  for (const s of [1, -1]) {
    c.beginPath(); c.moveTo(0.12, s * 0.3);
    c.bezierCurveTo(0.12, s * 0.85, 0.42, s * 1.02, 0.86, s * 0.78);
    c.bezierCurveTo(0.55, s * 0.78, 0.42, s * 0.6, 0.42, s * 0.28);
    c.closePath(); c.fill(); c.stroke();
  }
  c.fillStyle = HIDE[pigment];
  c.beginPath(); c.moveTo(-0.12, -0.38); c.quadraticCurveTo(0.45, -0.46, 0.72, -0.24); c.quadraticCurveTo(0.88, 0, 0.72, 0.24); c.quadraticCurveTo(0.45, 0.46, -0.12, 0.38); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#efb3a6'; ell(c, 0.7, 0, 0.16, 0.25); c.fill(); c.stroke();
  c.fillStyle = INK; for (const s of [1, -1]) { ell(c, 0.74, s * 0.1, 0.035, 0.05); c.fill(); }
  for (const s of [1, -1]) {
    if (state === 'dizzy' || state === 'bonk') {
      c.beginPath(); c.moveTo(0.22, s * 0.24 - 0.09); c.lineTo(0.42, s * 0.24 + 0.09); c.moveTo(0.42, s * 0.24 - 0.09); c.lineTo(0.22, s * 0.24 + 0.09); c.stroke();
    } else if (nap) {
      c.beginPath(); c.arc(0.33, s * 0.24, 0.12, -1.3, 1.3); c.stroke();
    } else {
      c.fillStyle = '#fff'; ell(c, 0.33, s * 0.24, 0.13, 0.12); c.fill(); c.stroke();
      c.fillStyle = INK; ell(c, 0.38, s * 0.23, 0.06, 0.06); c.fill();
      if (state === 'lock' || state === 'charge') { c.lineWidth = lw * 1.5; c.beginPath(); c.moveTo(0.18, s * 0.36); c.lineTo(0.5, s * 0.14); c.stroke(); c.lineWidth = lw; }
    }
  }
  if (kind === 'specs' && state !== 'dizzy' && state !== 'bonk') {
    c.lineWidth = lw * 1.5; c.fillStyle = 'rgba(190,225,232,.75)';
    for (const s of [1, -1]) { ell(c, 0.36, s * 0.27, 0.25, 0.24); c.fill(); c.stroke(); c.fillStyle = INK; ell(c, 0.42, s * 0.25, 0.085, 0.085); c.fill(); c.fillStyle = 'rgba(190,225,232,.75)'; }
    c.beginPath(); c.moveTo(0.4, -0.05); c.lineTo(0.4, 0.05); c.stroke(); c.lineWidth = lw;
  }
  c.restore();
  c.restore();
}

/** The matador from above. Suits differ in colour, hat and pattern. */
export function drawMatador(c, { who = 0, red = 0, face = 0, gait = 0, speed = 0, t = 0, spin = 0, lift = 0, outfit = 'classic' }) {
  c.save();
  if (lift) { c.fillStyle = 'rgba(43,27,51,.25)'; ell(c, 0, 0, 16, 11); c.fill(); c.translate(0, -lift * 60); const k = 1 + lift * 0.5; c.scale(k, k); }
  c.rotate(face + spin);
  c.lineWidth = 2.6; c.strokeStyle = INK; c.lineJoin = c.lineCap = 'round';
  // Cape trailing behind; it shows the paint first.
  const flap = Math.sin(t * 9) * (2 + speed * 0.01), len = (outfit === 'bigcape' ? 25 : outfit === 'nerves' ? 8 : 15) + speed * 0.035;
  const cape = new Path2D();
  cape.moveTo(-1, -11); cape.quadraticCurveTo(-len * 0.7, -17, -len - 8, -11 + flap);
  cape.quadraticCurveTo(-len - 3, 0, -len - 8, 12 - flap); cape.quadraticCurveTo(-len * 0.7, 17, -1, 11); cape.closePath();
  c.fillStyle = '#fff8e6'; c.fill(cape);
  c.save(); c.clip(cape); c.fillStyle = RED;
  const lvl = (len + 14) * red / 100;
  c.beginPath(); c.moveTo(4, -22); for (let i = 0; i <= 6; i++) c.lineTo(-lvl - Math.sin(i * 2.1) * 2.5 * (red > 3 ? 1 : 0), -20 + i * 7); c.lineTo(4, 22); c.fill();
  c.restore(); c.stroke(cape);
  c.fillStyle = INK;
  const st = Math.sin(gait) * Math.min(9, speed * 0.04);
  ell(c, st, 5.5, 5.5, 3.2); c.fill(); ell(c, -st, -5.5, 5.5, 3.2); c.fill();
  if (outfit === 'dripper') { c.fillStyle = RED; for (const [x, y, q] of [[-len - 13, -7, 3.4], [-len - 18, 4, 2.6], [-len - 11, 10, 2.2]]) { ell(c, x, y, q, q); c.fill(); } }
  c.fillStyle = outfit === 'nerves' ? '#7e8c96' : outfit === 'nonet' ? INK : outfit === 'dripper' ? '#2e5aa0' : SUIT[who]; ell(c, 0, 0, 7.5, 14); c.fill(); c.stroke();
  c.strokeStyle = GOLD; c.lineWidth = 2;
  if (who === 0) for (const s of [1, -1]) { c.beginPath(); c.arc(0, s * 9.5, 2.5, 0, TAU); c.stroke(); }
  else for (const s of [1, -1]) { c.beginPath(); c.moveTo(-4, s * 8); c.lineTo(4, s * 8); c.moveTo(-3, s * 11); c.lineTo(3, s * 11); c.stroke(); }
  c.strokeStyle = INK; c.lineWidth = 2.6;
  if (who === 0) {
    c.fillStyle = INK; ell(c, 0, 0, 7, 7.5); c.fill();
    for (const s of [1, -1]) { ell(c, 0, s * 8, 3.6, 3.6); c.fill(); }
    c.fillStyle = '#5b465c'; ell(c, 1, -2, 2.6, 1.6); c.fill();
  } else {
    c.fillStyle = GOLD; ell(c, 0, 0, 10.5, 10.5); c.fill(); c.stroke();
    ell(c, 0, 0, 5.4, 5.4); c.fill(); c.stroke();
  }
  c.restore();
}

export function star(c, x, y, r, n = 8, inner = 0.5, a = 0) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const q = i % 2 ? r * inner : r, b = a + (i / (n * 2)) * TAU;
    c.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q);
  }
  c.closePath();
}

export function drawRose(c, t = 0, k = 1) {
  c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 6;
  c.beginPath(); c.moveTo(4, 6); c.quadraticCurveTo(16, 16, 15, 34); c.stroke(); c.strokeStyle = '#74873a'; c.lineWidth = 3; c.stroke();
  c.strokeStyle = INK; c.lineWidth = 2.4; c.fillStyle = '#74873a'; ell(c, 21, 20, 8, 4, -0.6); c.fill(); c.stroke();
  c.fillStyle = '#e07f98'; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.2; ell(c, Math.cos(a) * 8, Math.sin(a) * 8, 8.5, 7, a); c.fill(); c.stroke(); }
  c.fillStyle = '#f4b3c2'; ell(c, 0, 0, 7.5, 7.5); c.fill(); c.stroke(); c.beginPath(); c.arc(0, 0, 3.5, 0.5, 4.6); c.stroke();
}

/** A bull in one unbroken line, about 190 x 120, the way you would sign a picture. */
export const LINE_BULL = new Path2D('M4 92C-4 66 2 42 18 34 50 20 78 32 104 20 122 11 138 8 148 20 150 8 162 0 178 2 168 8 164 15 162 25 178 32 188 46 185 56 176 63 164 58 156 51 153 66 148 76 140 82L139 119 131 119 127 86C104 97 78 95 58 86L53 119 45 119 41 84C28 76 20 58 18 34');

export function drawBucket(c, t = 0, full = true) {
  c.lineWidth = 3; c.strokeStyle = INK; c.lineCap = 'round';
  c.fillStyle = 'rgba(43,27,51,.18)'; ell(c, 4, 6, 25, 23); c.fill();
  c.fillStyle = '#a9b8bd'; ell(c, 0, 0, 23, 22); c.fill(); c.stroke();
  c.fillStyle = full ? RED : INK; ell(c, 0, 0, 17.5, 16.5); c.fill(); c.lineWidth = 2; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.65)'; ell(c, -6, -7 + Math.sin(t * 3), 6, 2.4, -0.5); c.fill();
  c.lineWidth = 3.4; c.beginPath(); c.arc(0, 0, 25, 0.3, Math.PI - 0.3); c.stroke();
}

/** What the crowd throws in: one drawing each, about 44 wide. */
export function drawGift(c, kind, t = 0) {
  c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 3;
  if (kind === 'bell') {
    c.fillStyle = '#b3702f'; c.beginPath(); c.roundRect(-6, -21, 12, 9, 3); c.fill(); c.stroke();
    c.fillStyle = GOLD; c.beginPath(); c.moveTo(-9, -13); c.lineTo(9, -13); c.lineTo(16, 13); c.lineTo(-16, 13); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = PAPER; ell(c, -6, -1, 2.2, 7, 0.2); c.fill(); c.fillStyle = INK; ell(c, Math.sin(t * 5) * 3, 17, 4.5, 4); c.fill();
  } else if (kind === 'brush') {
    c.save(); c.rotate(0.7); c.fillStyle = '#d9992a'; c.beginPath(); c.roundRect(-4, -24, 8, 24, 4); c.fill(); c.stroke();
    c.fillStyle = '#a9b8bd'; c.fillRect(-9, -2, 18, 8); c.strokeRect(-9, -2, 18, 8);
    c.fillStyle = RED; c.beginPath(); c.moveTo(-9, 6); c.quadraticCurveTo(-13, 17, 1, 25); c.quadraticCurveTo(13, 16, 9, 6); c.closePath(); c.fill(); c.stroke(); c.restore();
  } else if (kind === 'cushion') {
    c.fillStyle = '#2e5aa0'; c.beginPath(); c.moveTo(-20, -14); c.quadraticCurveTo(0, -9, 20, -14); c.quadraticCurveTo(15, 0, 20, 14); c.quadraticCurveTo(0, 9, -20, 14); c.quadraticCurveTo(-15, 0, -20, -14); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = GOLD; for (const [x, y] of [[-20, -14], [20, -14], [20, 14], [-20, 14], [0, 0]]) { ell(c, x, y, 4, 4); c.fill(); c.stroke(); }
  } else {
    // A straw dummy with a red cape and a sewn-on smile
    c.fillStyle = RED; c.beginPath(); c.moveTo(-8, -6); c.quadraticCurveTo(-22, 4, -19 + Math.sin(t * 6) * 2, 21); c.quadraticCurveTo(0, 14, 19 + Math.sin(t * 6 + 1) * 2, 21); c.quadraticCurveTo(22, 4, 8, -6); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = GOLD; ell(c, 0, -10, 11, 11); c.fill(); c.stroke();
    c.lineWidth = 2; c.beginPath(); for (const x of [-4, 4]) { c.moveTo(x - 2, -14); c.lineTo(x + 2, -10); c.moveTo(x + 2, -14); c.lineTo(x - 2, -10); } c.moveTo(-5, -5); c.quadraticCurveTo(0, -2, 5, -5); c.stroke();
    c.fillStyle = INK; c.beginPath(); c.roundRect(-13, -22, 26, 5, 2); c.fill(); c.fillRect(-7, -28, 14, 8);
  }
}

/** Marks of the two players, the same in all games of the series. */
export function drawMark(c, who, r = 9) {
  c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = INK; c.fillStyle = who ? '#1f6f96' : '#c8324f'; c.beginPath();
  if (who) { c.moveTo(0, -r * 1.25); c.lineTo(r * 1.25, 0); c.lineTo(0, r * 1.25); c.lineTo(-r * 1.25, 0); c.closePath(); } else c.arc(0, 0, r, 0, TAU);
  c.fill(); c.stroke();
}

const SKIN = ['#f0c39a', '#d99f72', '#a86f4a', '#f5d3b3'], SHIRT = ['#b9543a', '#d08a35', '#6f8f7d', '#a5656f', '#5f7f8c', '#dbb25a'], HAIR = ['#4a2f2a', '#2b1b33', '#8a5230', '#c9b79a'];
/** Somebody in the stands, seen from the front. mood: 0 bored, 1 watching, 2 cheering. */
export function drawFan(c, look, mood) {
  const skin = SKIN[look % 4], hair = HAIR[(look * 7 + 1) % 4];
  c.lineWidth = 0.13; c.strokeStyle = INK; c.lineJoin = c.lineCap = 'round';
  const arm = (path) => { c.lineWidth = 0.42; c.strokeStyle = INK; c.stroke(path); c.lineWidth = 0.2; c.strokeStyle = skin; c.stroke(path); c.lineWidth = 0.13; c.strokeStyle = INK; };
  c.fillStyle = SHIRT[look % 6]; c.beginPath(); c.moveTo(-0.85, 1.35); c.quadraticCurveTo(-0.85, 0.42, 0, 0.42); c.quadraticCurveTo(0.85, 0.42, 0.85, 1.35); c.closePath(); c.fill(); c.stroke();
  if (mood === 2) arm(new Path2D('M-.68 .8L-.98 -.5M.68 .8L.98 -.5'));
  if (mood === 0) arm(new Path2D('M-.6 1.05L.05 .72'));
  c.fillStyle = skin; ell(c, 0, mood === 0 ? 0.06 : 0, 0.58, 0.58); c.fill(); c.stroke();
  const y = mood === 0 ? 0.06 : 0;
  if (look % 3 === 0) { c.fillStyle = '#f3d27a'; ell(c, 0, y - 0.34, 0.86, 0.2); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-0.44, y - 0.4); c.quadraticCurveTo(-0.4, y - 0.95, 0, y - 0.95); c.quadraticCurveTo(0.4, y - 0.95, 0.44, y - 0.4); c.closePath(); c.fill(); c.stroke(); }
  else { c.fillStyle = hair; c.beginPath(); c.arc(0, y, 0.6, Math.PI * 1.04, -Math.PI * 0.04); c.quadraticCurveTo(0, y - 0.38, -0.6, y - 0.06); c.closePath(); c.fill(); c.stroke(); if (look % 3 === 1) { ell(c, 0, y - 0.72, 0.22, 0.2); c.fill(); c.stroke(); } }
  c.lineWidth = 0.1; c.beginPath();
  if (mood === 2) { c.fillStyle = '#7a1f2e'; c.moveTo(-0.24, 0.2); c.lineTo(0.24, 0.2); c.quadraticCurveTo(0, 0.6, -0.24, 0.2); c.fill(); c.stroke(); } else if (mood === 0) { c.arc(0, y + 0.42, 0.17, Math.PI + 0.4, -0.4); c.stroke(); } else { c.arc(0, 0.17, 0.17, 0.4, Math.PI - 0.4); c.stroke(); }
}
