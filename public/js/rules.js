// The rules of Matador. No DOM, no clock, no Math.random: the same seed and
// the same inputs always give the same run. The shell calls step() 60 times
// per simulated second, whatever the display does.

export const DT = 1 / 60;

export const C = {
  long: 960, short: 640,
  playerR: 16, playerSpeed: 335, playerAccel: 3200, slipAccel: 520,
  maxRed: 100, threshold: 15,
  nearGap: 60, nearMin: 12, nearMax: 46,
  overrun: 290,
  hearts: 3, coopHearts: 5, duelTime: 90, duelPenalty: 50,
  crashBase: 10, chainTime: 3,
  dizzy: 2.3, bonk: 1.1,
  dryRate: 1.4,
  bucketFill: 75, bucketDelay: 5, bucketR: 24, bucketBull: 45,
  boredAfter: 8, tomatoFlight: 0.95, tomatoR: 44, tomatoRed: 32,
  puddleLife: 9, maxPuddles: 16,
  brush: 32, brushCooldown: 1.4,
  fly: 0.85, safe: 1.5,
};

// Each kind keeps the same silhouette rule: what you see is what hits you.
export const KINDS = {
  toro: { r: 30, speed: 1, tell: 1, cool: 1 },
  calf: { r: 22, speed: 1.22, tell: 0.78, cool: 0.7 },
  tank: { r: 42, speed: 0.86, tell: 1.25, cool: 1.25 },
};

export const NAMES = ['Paco', 'Hugo', 'Bruno', 'Otto', 'Pepe', 'Gustav', 'Ramón', 'Emil', 'Diego', 'Anton', 'Chico', 'Rudi'];
export const PIGMENTS = 6;

/** Extra multiplier for luring a bull into another one, by how close it passed you. */
export const LURE = [1, 2, 4];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const hyp = Math.hypot;
const wrap = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

function rnd(s) {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const range = (s, a, b) => a + rnd(s) * (b - a);

/** mode: 'solo' | 'duel' | 'coop' */
export function createGame({ seed = 1, mode = 'solo', portrait = false } = {}) {
  const w = portrait ? C.short : C.long;
  const h = portrait ? C.long : C.short;
  const s = {
    seed, mode, w, h, rng: seed | 0, t: 0, tick: 0, over: false, cause: null,
    players: [], bulls: [], puddles: [], tomatoes: [], bucket: null, bucketIn: 6,
    nextId: 1, spawnIn: 0.4, spawned: 0,
    score: 0, hearts: mode === 'coop' ? C.coopHearts : C.hearts,
    chain: { n: 0, left: 0, total: 0 },
    stats: { crashes: 0, bulls: 0, near: 0, best: 0, bestChain: 0, closest: null, planned: 0, lured: 0 },
    events: [],
  };
  const n = mode === 'solo' ? 1 : 2;
  for (let i = 0; i < n; i++) {
    const off = n === 1 ? 0 : i ? 110 : -110;
    // In portrait player 1 sits at the bottom edge, so start there.
    const x = w / 2 + (portrait ? 0 : off);
    const y = h / 2 + (portrait ? -off : 0);
    s.players.push({
      i, x, y, px: x, py: y, vx: 0, vy: 0, face: -Math.PI / 2, red: C.maxRed, score: 0,
      turn: 0, bored: 0, throws: 0, throwIn: 0, fly: 0, safe: 0, hits: 0, brush: 0, slip: false, still: 0,
    });
  }
  return s;
}

/** Everything that gets harder with time, in one place. */
export function difficulty(s) {
  const t = s.mode === 'solo' ? s.t : s.t + 12;
  const k = clamp(t / 140, 0, 1);
  const late = Math.max(0, t - 140) / 140;
  // The very first charges are slow enough to read the hints while they happen.
  const ease = 1 + (s.mode === 'solo' ? 1.3 : 0.6) * clamp(1 - s.t / 14, 0, 1);
  const steps = [0, 5, 24, 50, 85, 125, 165, 210];
  return {
    count: steps.filter((x) => t >= x).length,
    aim: ease * lerp(0.95, 0.5, k) / (1 + late * 0.35),
    lock: ease * lerp(0.5, 0.3, k) / (1 + late * 0.35),
    speed: lerp(590, 850, k) * (1 + Math.min(0.45, late * 0.22)),
    cool: lerp(1.5, 0.65, k) / (1 + late),
  };
}

const emit = (s, type, data) => s.events.push({ type, ...data });

function pickKind(s) {
  if (s.spawned < 4) return 'toro';
  const x = rnd(s);
  if (s.t > 40 && x < 0.2) return 'tank';
  return x < 0.45 ? 'calf' : 'toro';
}

function spawnBull(s) {
  const side = Math.floor(rnd(s) * 4);
  const kind = pickKind(s);
  const { r } = KINDS[kind];
  const p = s.players[0];
  let best = null;
  // Try a few gates and use the one farthest from the player.
  for (let k = 0; k < 4; k++) {
    const sd = (side + k) % 4;
    const f = range(s, 0.25, 0.75);
    const x = sd === 0 ? -r * 2 : sd === 1 ? s.w + r * 2 : s.w * f;
    const y = sd === 2 ? -r * 2 : sd === 3 ? s.h + r * 2 : s.h * f;
    const d = hyp(x - p.x, y - p.y);
    if (!best || d > best.d) best = { x, y, d, sd };
  }
  const inX = best.sd === 0 ? 110 : best.sd === 1 ? s.w - 110 : best.x;
  const inY = best.sd === 2 ? 110 : best.sd === 3 ? s.h - 110 : best.y;
  const b = {
    id: s.nextId++, kind, r, name: NAMES[Math.floor(rnd(s) * NAMES.length)],
    pigment: s.spawned % PIGMENTS,
    x: best.x, y: best.y, px: best.x, py: best.y, vx: 0, vy: 0,
    a: Math.atan2(inY - best.y, inX - best.x), state: 'enter', st: 0,
    red: 0, own: s.players.map(() => 0), wx: inX, wy: inY, cool: 0.5,
    target: null, lane: null, speed: 0, went: 0, passes: null, dodged: null, wet: null,
  };
  s.bulls.push(b);
  s.spawned++;
  emit(s, 'enter', { id: b.id, x: b.x, y: b.y });
}

const targetable = (b) => b.state !== 'enter' && b.state !== 'leave' && b.red >= C.threshold;

/** The one rule of the arena: a bull hunts whatever is reddest. */
export function reddest(s, self) {
  let best = null;
  for (const p of s.players) {
    if (p.red < C.threshold || p.fly > 0 || p.safe > 0) continue;
    if (!best || p.red > best.red) best = { type: 'p', id: p.i, red: p.red, o: p };
  }
  for (const b of s.bulls) {
    if (b === self || !targetable(b)) continue;
    if (!best || b.red > best.red) best = { type: 'b', id: b.id, red: b.red, o: b };
  }
  return best;
}

function addRed(s, b, amount, owner) {
  const add = Math.min(amount, C.maxRed - b.red);
  b.red += add;
  if (s.players.length === 1) b.own[0] += add;
  else if (owner != null) b.own[owner] += add;
  else for (let i = 0; i < b.own.length; i++) b.own[i] += add / b.own.length;
  return add;
}

function setState(b, state) { b.state = state; b.st = 0; }

function dist2Wall(s, x, y, dx, dy, r) {
  let d = Infinity;
  if (dx > 1e-6) d = Math.min(d, (s.w - r - x) / dx);
  if (dx < -1e-6) d = Math.min(d, (r - x) / dx);
  if (dy > 1e-6) d = Math.min(d, (s.h - r - y) / dy);
  if (dy < -1e-6) d = Math.min(d, (r - y) / dy);
  return Math.max(0, d);
}

/** Lane from a bull along its heading: how far it will run, and into whom. */
export function laneOf(s, b) {
  const dx = Math.cos(b.a), dy = Math.sin(b.a);
  const wall = dist2Wall(s, b.x, b.y, dx, dy, b.r);
  const reach = b.reach == null ? 400 : b.reach;
  const len = Math.min(wall, reach);
  let hit = null;
  for (const o of s.bulls) {
    if (o === b || o.state === 'enter' || o.state === 'leave') continue;
    const rx = o.x - b.x, ry = o.y - b.y;
    const along = rx * dx + ry * dy;
    if (along < 0 || along > len + b.r + o.r) continue;
    if (Math.abs(rx * dy - ry * dx) < b.r + o.r - 3 && (!hit || along < hit.along)) hit = { id: o.id, along, x: o.x, y: o.y };
  }
  return { x: b.x, y: b.y, dx, dy, len, wall: wall <= reach, hit };
}

function addPuddle(s, x, y, r, pigment) {
  if (s.puddles.length >= C.maxPuddles) dryPuddle(s, 0);
  const p = { id: s.nextId++, x: clamp(x, 8, s.w - 8), y: clamp(y, 8, s.h - 8), r, left: C.puddleLife * range(s, 0.8, 1.15), pigment, shape: rnd(s) };
  s.puddles.push(p);
  emit(s, 'puddle', { x: p.x, y: p.y, r });
}

function dryPuddle(s, i) {
  const p = s.puddles[i];
  s.puddles.splice(i, 1);
  emit(s, 'dry', { x: p.x, y: p.y, r: p.r, pigment: p.pigment, shape: p.shape });
}

function burst(s, x, y, paint, pigment, dx = 0, dy = 0) {
  addPuddle(s, x, y, 18 + paint * 0.3, pigment);
  const n = Math.min(4, Math.floor(paint / 22));
  for (let i = 0; i < n; i++) {
    const a = range(s, 0, Math.PI * 2), d = range(s, 45, 80 + paint * 0.7);
    addPuddle(s, x + Math.cos(a) * d + dx * 40, y + Math.sin(a) * d + dy * 40, range(s, 9, 20), pigment);
  }
}

function movePlayer(s, p, input) {
  p.px = p.x; p.py = p.y;
  p.brush = Math.max(0, p.brush - DT);
  if (p.fly > 0) {
    p.fly -= DT;
    p.x = clamp(p.x + p.vx * DT, C.playerR, s.w - C.playerR);
    p.y = clamp(p.y + p.vy * DT, C.playerR, s.h - C.playerR);
    if (p.fly <= 0) { p.vx = 0; p.vy = 0; p.safe = C.safe; emit(s, 'land', { x: p.x, y: p.y }); }
    return;
  }
  p.safe = Math.max(0, p.safe - DT);
  let tx = 0, ty = 0;
  if (input && input.mode === 'dir') {
    const l = hyp(input.x, input.y);
    const m = l > 1 ? 1 / l : 1;
    tx = input.x * m * C.playerSpeed; ty = input.y * m * C.playerSpeed;
  } else if (input && input.mode === 'to') {
    const dx = clamp(input.x, C.playerR, s.w - C.playerR) - p.x;
    const dy = clamp(input.y, C.playerR, s.h - C.playerR) - p.y;
    const l = hyp(dx, dy);
    if (l > 0.5) { const v = Math.min(C.playerSpeed, l * 14); tx = dx / l * v; ty = dy / l * v; }
  }
  const acc = (p.slip ? C.slipAccel : C.playerAccel) * DT;
  const ax = tx - p.vx, ay = ty - p.vy, al = hyp(ax, ay);
  const k = al > acc ? acc / al : 1;
  p.vx += ax * k; p.vy += ay * k;
  p.x = clamp(p.x + p.vx * DT, C.playerR, s.w - C.playerR);
  p.y = clamp(p.y + p.vy * DT, C.playerR, s.h - C.playerR);
  const v = hyp(p.vx, p.vy);
  if (v > 25) {
    // Smoothed turn rate: bulls learn your rhythm, so circling is no hiding place.
    const f = Math.atan2(p.vy, p.vx);
    const w = v > 120 ? clamp(wrap(f - p.face) / DT, -5, 5) : 0;
    p.turn += (w - p.turn) * 2.2 * DT;
    p.face = f;
  } else p.turn *= 0.95;
  p.still = v > 25 ? 0 : p.still + DT;
}

function brushPlayers(s) {
  const [a, b] = s.players;
  if (!b || a.fly > 0 || b.fly > 0) return;
  const dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy) || 1;
  if (d > C.playerR * 2 + 5) return;
  const push = (C.playerR * 2 - d) / 2;
  if (push > 0) {
    a.x = clamp(a.x - dx / d * push, C.playerR, s.w - C.playerR); a.y = clamp(a.y - dy / d * push, C.playerR, s.h - C.playerR);
    b.x = clamp(b.x + dx / d * push, C.playerR, s.w - C.playerR); b.y = clamp(b.y + dy / d * push, C.playerR, s.h - C.playerR);
  }
  if (a.brush > 0 || b.brush > 0 || a.red === b.red) return;
  const from = a.red > b.red ? a : b, to = from === a ? b : a;
  const amt = Math.min(C.brush, from.red, C.maxRed - to.red);
  if (amt < 4) return;
  from.red -= amt; to.red += amt;
  a.brush = b.brush = C.brushCooldown;
  emit(s, 'brush', { from: from.i, to: to.i, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, amount: amt });
}

function hitPlayer(s, p, b) {
  const wasTarget = b.target && b.target.type === 'p' && b.target.id === p.i;
  const why = !wasTarget ? 'crossfire' : p.still > 0.35 ? 'still' : 'lane';
  p.hits++;
  const lost = p.red * 0.6;
  p.red -= lost;
  p.fly = C.fly;
  const side = Math.sign((p.x - b.x) * -Math.sin(b.a) + (p.y - b.y) * Math.cos(b.a)) || 1;
  const a = b.a + side * 0.55;
  p.vx = Math.cos(a) * 300; p.vy = Math.sin(a) * 300;
  if (lost > 8) burst(s, p.x, p.y, lost * 0.7, b.pigment);
  p.bored = 0;
  if (s.mode === 'duel') s.players[1 - p.i].score += C.duelPenalty;
  else s.hearts--;
  emit(s, 'hit', { player: p.i, bull: b.id, name: b.name, why, x: p.x, y: p.y, hearts: s.hearts });
  if (s.mode !== 'duel' && s.hearts <= 0) {
    s.over = true;
    s.cause = { why, name: b.name, x: p.x, y: p.y, player: p.i };
    emit(s, 'over', { cause: s.cause });
  }
}

function nearMiss(s, p, b, gap) {
  const t = 1 - clamp(gap, 0, C.nearGap) / C.nearGap;
  const want = lerp(C.nearMin, C.nearMax, t * t * 0.4 + t * 0.6);
  const amt = addRed(s, b, Math.min(want, p.red), p.i);
  p.red -= amt;
  b.dodged = p.i;
  const tier = gap < 14 ? 2 : gap < 32 ? 1 : 0;
  b.tier = tier;
  p.bored = 0; p.throws = 0;
  s.stats.near++;
  if (s.stats.closest == null || gap < s.stats.closest) s.stats.closest = gap;
  emit(s, 'near', { player: p.i, bull: b.id, x: (p.x + b.x) / 2, y: (p.y + b.y) / 2, bx: b.x, by: b.y, gap, amount: amt, tier });
}

function crash(s, b, o) {
  // Fresh bulls join the chain; one that is already dizzy only gets rammed again.
  const fresh = [b, o].filter((x) => !x.crashed);
  if (!fresh.length) return;
  const lured = b.dodged != null;
  const hunted = !!b.target && b.target.type === 'b' && b.target.id === o.id;
  // Only crashes somebody set up build the multiplier; an accident pays plain paint.
  const planned = lured || hunted;
  if (s.chain.left <= 0) { s.chain.n = 0; s.chain.total = 0; }
  if (planned) { s.chain.n += fresh.length; s.chain.left = C.chainTime; }
  const duet = s.mode === 'coop' && [0, 1].every((i) => b.own[i] + o.own[i] > 5);
  const mult = planned ? Math.max(2, s.chain.n) + (lured ? LURE[b.tier] : 0) + (duet ? 1 : 0) : 0.5;
  let paint = 0;
  const own = s.players.map(() => 0);
  for (const x of fresh) { paint += x.red; x.own.forEach((v, i) => { own[i] += v; }); }
  const lead = s.players.length === 1 ? 0 : lured ? b.dodged : own[1] === own[0] ? null : own[1] > own[0] ? 1 : 0;
  const sum = own.reduce((a, v) => a + v, 0) || 1;
  let points = 0;
  s.players.forEach((p, i) => {
    const base = lead == null ? C.crashBase / 2 : lead === i ? C.crashBase : 0;
    const got = Math.round((own[i] / sum * paint + base) * mult);
    p.score += got; points += got;
    if (got > 0 && planned) { p.bored = 0; p.throws = 0; }
  });
  s.score += points;
  s.chain.total += points;
  s.stats.crashes++;
  if (planned) s.stats.planned++;
  if (lured) s.stats.lured++;
  s.stats.bulls += fresh.length;
  s.stats.best = Math.max(s.stats.best, points);
  s.stats.bestChain = Math.max(s.stats.bestChain, s.chain.n);
  const x = (b.x + o.x) / 2, y = (b.y + o.y) / 2;
  burst(s, x, y, paint, b.pigment, Math.cos(b.a), Math.sin(b.a));
  emit(s, 'crash', { x, y, a: b.a, paint, mult, points, n: s.chain.n, planned, lured, hunted, duet, atPlayer: !!b.target && b.target.type === 'p', pigments: [b.pigment, o.pigment], ids: [b.id, o.id], lead });
  for (const v of fresh) { v.red = 0; v.own.fill(0); }
  // The heavy one ploughs on and can collect more bulls on the same charge.
  if (!(b.kind === 'tank' && b.state === 'charge')) knock(b, -90);
  knock(o, 260, b.a);
  b.crashed = o.crashed = true;
}

function knock(b, v, a = b.a) {
  setState(b, 'dizzy');
  b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v;
  b.lane = null; b.target = null;
}

function leaveArena(s, b) {
  setState(b, 'leave');
  const d = [b.x, s.w - b.x, b.y, s.h - b.y];
  const k = d.indexOf(Math.min(...d));
  b.wx = k === 0 ? -90 : k === 1 ? s.w + 90 : b.x;
  b.wy = k === 2 ? -90 : k === 3 ? s.h + 90 : b.y;
}

function waypoint(s, b) {
  const m = 90;
  b.wx = range(s, m, s.w - m); b.wy = range(s, m, s.h - m);
}

function turnTo(b, a, rate) {
  const d = wrap(a - b.a);
  b.a = wrap(b.a + clamp(d, -rate * DT, rate * DT));
  return Math.abs(d);
}

/** Where something will be in `time` seconds, following the curve it is running. */
function ahead(o, time, straight) {
  const w = o.turn;
  if (!w || Math.abs(w) < 0.7) return { x: o.vx * time * straight, y: o.vy * time * straight };
  const q = w * time, sn = Math.sin(q) / w, cs = (1 - Math.cos(q)) / w;
  return { x: o.vx * sn - o.vy * cs, y: o.vy * sn + o.vx * cs };
}

function aimAt(s, b, tgt, dif) {
  const o = tgt.o;
  const d = hyp(o.x - b.x, o.y - b.y);
  const left = Math.max(0, dif.lock * KINDS[b.kind].tell) + d / (dif.speed * KINDS[b.kind].speed);
  const f = tgt.type === 'p' ? 0.62 : 0.95;
  const m = ahead(o, left, f);
  const x = clamp(o.x + m.x, 20, s.w - 20);
  const y = clamp(o.y + m.y, 20, s.h - 20);
  return { a: Math.atan2(y - b.y, x - b.x), d: hyp(x - b.x, y - b.y) };
}

function stepBull(s, b, dif) {
  b.px = b.x; b.py = b.y;
  b.st += DT;
  const K = KINDS[b.kind];
  const walk = (v) => {
    const dx = b.wx - b.x, dy = b.wy - b.y, d = hyp(dx, dy);
    turnTo(b, Math.atan2(dy, dx), 4.5);
    b.vx = Math.cos(b.a) * v; b.vy = Math.sin(b.a) * v;
    b.x += b.vx * DT; b.y += b.vy * DT;
    return d;
  };
  const inside = () => { b.x = clamp(b.x, b.r, s.w - b.r); b.y = clamp(b.y, b.r, s.h - b.r); };
  if (b.state !== 'enter' && b.state !== 'leave' && b.red > 0) {
    const k = Math.max(0, b.red - C.dryRate * DT) / b.red;
    b.red *= k;
    for (let i = 0; i < b.own.length; i++) b.own[i] *= k;
  }
  switch (b.state) {
    case 'enter':
      if (walk(210) < 24 || b.st > 2.5) { setState(b, 'roam'); b.cool = 0.25; waypoint(s, b); inside(); }
      break;
    case 'leave':
      if (walk(230) < 30 || b.st > 5) b.gone = true;
      break;
    case 'roam': {
      const tgt = reddest(s, b);
      b.target = tgt ? { type: tgt.type, id: tgt.id } : null;
      if (walk(tgt ? 78 : 50) < 26 || b.st > 4) { waypoint(s, b); b.st = 0; }
      inside();
      b.cool -= DT;
      if (b.cool <= 0 && tgt) {
        setState(b, 'aim');
        b.vx = b.vy = 0;
        emit(s, 'aim', { id: b.id, x: b.x, y: b.y });
      }
      break;
    }
    case 'aim': {
      const tgt = reddest(s, b);
      if (!tgt) { b.target = null; b.lane = null; setState(b, 'roam'); b.cool = 0.4; emit(s, 'lost', { id: b.id, x: b.x, y: b.y }); break; }
      const changed = !b.target || b.target.type !== tgt.type || b.target.id !== tgt.id;
      b.target = { type: tgt.type, id: tgt.id };
      // A fresh target must be readable before the lane locks.
      if (changed) b.st = Math.min(b.st, dif.aim * K.tell * 0.45);
      const at = aimAt(s, b, tgt, dif);
      const off = turnTo(b, at.a, 7.5);
      b.reach = Math.max(280, at.d + C.overrun);
      b.lane = laneOf(s, b);
      // A bull will not charge through a colleague standing in front of its target.
      // What stands behind the target is the player's business.
      const h = b.lane.hit;
      const blocked = h && !(tgt.type === 'b' && tgt.id === h.id) && h.along < at.d + 6;
      if (blocked && b.st > dif.aim * K.tell + 0.9) { setState(b, 'roam'); b.lane = null; b.cool = 0.5; waypoint(s, b); break; }
      if (b.st >= dif.aim * K.tell && off < 0.06 && !blocked) {
        setState(b, 'lock');
        emit(s, 'lock', { id: b.id, x: b.x, y: b.y, target: b.target });
      }
      break;
    }
    case 'lock':
      b.lane = laneOf(s, b);
      if (b.st >= dif.lock * K.tell) {
        setState(b, 'charge');
        b.speed = 180; b.went = 0; b.dodged = null; b.wet = new Set();
        b.passes = s.players.map(() => ({ gap: Infinity, done: false }));
        emit(s, 'charge', { id: b.id, x: b.x, y: b.y });
      }
      break;
    case 'charge': {
      b.speed = Math.min(dif.speed * K.speed, b.speed + 3400 * DT);
      const dx = Math.cos(b.a), dy = Math.sin(b.a);
      b.vx = dx * b.speed; b.vy = dy * b.speed;
      const d = b.speed * DT;
      const wall = dist2Wall(s, b.x, b.y, dx, dy, b.r);
      const go = Math.min(d, wall);
      b.x += dx * go; b.y += dy * go; b.went += go;
      if (wall <= d) {
        emit(s, 'bonk', { id: b.id, x: b.x + dx * b.r, y: b.y + dy * b.r, a: b.a });
        if (b.crashed) knock(b, -60);
        else { setState(b, 'bonk'); b.vx = -dx * 80; b.vy = -dy * 80; b.lane = null; }
      } else if (b.went >= b.reach) {
        if (b.crashed) knock(b, 120); else { setState(b, 'skid'); b.lane = null; }
      }
      break;
    }
    case 'skid': case 'bonk': case 'dizzy': {
      const f = Math.exp(-(b.state === 'skid' ? 7 : 4) * DT);
      b.vx *= f; b.vy *= f;
      b.x += b.vx * DT; b.y += b.vy * DT;
      inside();
      if (b.state === 'dizzy') { if (b.st > C.dizzy) leaveArena(s, b); }
      else if (b.st > (b.state === 'skid' ? 0.4 : C.bonk)) {
        setState(b, 'roam'); b.target = null;
        b.cool = dif.cool * K.cool * range(s, 0.7, 1.3);
        waypoint(s, b);
      }
      break;
    }
  }
}

function chargeContacts(s, b) {
  const dx = Math.cos(b.a), dy = Math.sin(b.a);
  for (const o of s.bulls) {
    if (o === b || o.state === 'enter' || o.state === 'leave') continue;
    if (hyp(o.x - b.x, o.y - b.y) >= b.r + o.r) continue;
    // Do not re-crash the one we are already ploughing through.
    if (b.crashed && o.crashed) continue;
    settlePasses(s, b, dx, dy, true);
    crash(s, b, o);
    if (b.state !== 'charge') return;
  }
  settlePasses(s, b, dx, dy, false);
  if (b.state !== 'charge') return;
  for (const p of s.puddles) {
    if (b.wet.has(p.id) || hyp(p.x - b.x, p.y - b.y) > p.r + b.r * 0.6) continue;
    b.wet.add(p.id);
    const owner = b.dodged != null ? b.dodged : b.target && b.target.type === 'p' ? b.target.id : null;
    addRed(s, b, p.r * 0.45, owner);
    p.r *= 0.88;
    emit(s, 'splash', { x: p.x, y: p.y, a: b.a, pigment: b.pigment });
  }
  const k = s.bucket;
  if (k && hyp(k.x - b.x, k.y - b.y) < C.bucketR + b.r) {
    const owner = b.dodged != null ? b.dodged : b.target && b.target.type === 'p' ? b.target.id : null;
    addRed(s, b, C.bucketBull, owner);
    addPuddle(s, k.x + dx * 40, k.y + dy * 40, 34, b.pigment);
    emit(s, 'spill', { x: k.x, y: k.y, id: b.id });
    s.bucket = null; s.bucketIn = C.bucketDelay;
  }
}

function settlePasses(s, b, dx, dy, closing) {
  for (const p of s.players) {
    const pass = b.passes[p.i];
    if (pass.done || p.fly > 0) continue;
    const rx = p.x - b.x, ry = p.y - b.y;
    const gap = hyp(rx, ry) - b.r - C.playerR;
    if (gap < 0 && p.safe <= 0) {
      pass.done = true;
      hitPlayer(s, p, b);
      setState(b, 'skid'); b.lane = null;
      return;
    }
    if (p.safe <= 0) pass.gap = Math.min(pass.gap, gap);
    const along = rx * dx + ry * dy;
    if (along < (closing ? 10 : -6) && pass.gap < Infinity) {
      pass.done = true;
      if (pass.gap < C.nearGap && p.red > 1) nearMiss(s, p, b, Math.max(0, pass.gap));
      else if (pass.gap < 240 && b.target && b.target.type === 'p' && b.target.id === p.i) emit(s, 'wide', { player: p.i, x: p.x, y: p.y });
    }
  }
}

function stepFloor(s) {
  for (const p of s.players) p.slip = false;
  for (let i = s.puddles.length - 1; i >= 0; i--) {
    const q = s.puddles[i];
    q.left -= DT;
    for (const p of s.players) {
      if (p.fly > 0 || hyp(p.x - q.x, p.y - q.y) > q.r + 4) continue;
      p.slip = true;
      if (p.red < C.maxRed) { p.red = Math.min(C.maxRed, p.red + 24 * DT); q.r -= 7 * DT; }
    }
    if (q.left <= 0 || q.r < 6) dryPuddle(s, i);
  }
  if (s.bucket) {
    for (const p of s.players) {
      if (p.fly > 0 || p.red > C.maxRed - 8 || hyp(p.x - s.bucket.x, p.y - s.bucket.y) > C.bucketR + C.playerR) continue;
      p.red = Math.min(C.maxRed, p.red + C.bucketFill);
      p.bored = Math.min(p.bored, C.boredAfter - 4);
      emit(s, 'dip', { x: s.bucket.x, y: s.bucket.y, player: p.i });
      s.bucket = null; s.bucketIn = C.bucketDelay;
      break;
    }
  } else if ((s.bucketIn -= DT) <= 0) {
    let best = null;
    for (let k = 0; k < 6; k++) {
      const x = range(s, 70, s.w - 70), y = range(s, 70, s.h - 70);
      const d = Math.min(...s.players.map((p) => hyp(p.x - x, p.y - y)));
      if (!best || d > best.d) best = { x, y, d };
    }
    s.bucket = { x: best.x, y: best.y };
    emit(s, 'bucket', { x: best.x, y: best.y });
  }
}

/** A dull matador gets tomatoes from the stands, and tomatoes are red. */
function stepCrowd(s) {
  for (const p of s.players) {
    if (p.fly > 0) continue;
    p.bored += DT;
    if (p.bored > C.boredAfter) {
      p.throwIn -= DT;
      if (p.throwIn <= 0) {
        const n = 1 + Math.min(4, Math.floor(p.throws / 3));
        for (let k = 0; k < n; k++) {
          const lead = C.tomatoFlight * (k === 0 ? 0.8 : range(s, 0, 1.2)), sp = k === 0 ? 14 : 75;
          const m = ahead(p, lead, 1);
          const x = clamp(p.x + m.x + range(s, -sp, sp), 20, s.w - 20);
          const y = clamp(p.y + m.y + range(s, -sp, sp), 20, s.h - 20);
          const left = x < s.w / 2;
          s.tomatoes.push({ x, y, fx: left ? -40 : s.w + 40, fy: y - 160, t: 0 });
        }
        emit(s, 'throw', { player: p.i, n });
        p.throws++;
        p.throwIn = Math.max(0.55, 2 - p.throws * 0.16);
      }
    } else p.throwIn = 0;
  }
  for (let i = s.tomatoes.length - 1; i >= 0; i--) {
    const m = s.tomatoes[i];
    m.t += DT;
    if (m.t < C.tomatoFlight) continue;
    s.tomatoes.splice(i, 1);
    let got = false;
    for (const p of s.players) {
      if (p.fly > 0 || hyp(p.x - m.x, p.y - m.y) > C.tomatoR) continue;
      p.red = Math.min(C.maxRed, p.red + C.tomatoRed); got = true;
      emit(s, 'tomato', { x: m.x, y: m.y, player: p.i });
    }
    if (!got) { addPuddle(s, m.x, m.y, 15, Math.floor(rnd(s) * PIGMENTS)); emit(s, 'tomato', { x: m.x, y: m.y, player: null }); }
  }
}

/** Advance one tick. inputs[i] = {mode:'dir',x,y} | {mode:'to',x,y} | null */
export function step(s, inputs = []) {
  s.events = [];
  if (s.over) return s;
  s.t += DT; s.tick++;
  const dif = difficulty(s);

  s.spawnIn -= DT;
  const active = s.bulls.filter((b) => b.state !== 'leave').length;
  if (active < dif.count && s.spawnIn <= 0) { spawnBull(s); s.spawnIn = 1.1; }

  for (const p of s.players) movePlayer(s, p, inputs[p.i]);
  brushPlayers(s);
  for (const b of s.bulls) stepBull(s, b, dif);
  for (const b of [...s.bulls]) {
    if (b.state === 'charge') chargeContacts(s, b);
    if (s.over) break;
  }
  // Walking bulls shuffle apart instead of stacking up.
  for (let i = 0; i < s.bulls.length; i++) for (let j = i + 1; j < s.bulls.length; j++) {
    const a = s.bulls[i], b = s.bulls[j];
    if (a.state !== 'roam' || b.state !== 'roam') continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy) || 1, o = a.r + b.r + 24 - d;
    if (o > 0) { const k = Math.min(o, 1.6) / 2 / d; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; }
  }
  if (s.bulls.some((b) => b.gone)) s.bulls = s.bulls.filter((b) => !b.gone);
  stepFloor(s);
  stepCrowd(s);
  if (s.chain.left > 0) {
    s.chain.left -= DT;
    if (s.chain.left <= 0 && s.chain.n > 2) emit(s, 'chain', { n: s.chain.n, total: s.chain.total });
  }
  if (s.mode === 'duel' && s.t >= C.duelTime) {
    s.over = true;
    s.cause = { why: 'time' };
    emit(s, 'over', { cause: s.cause });
  }
  return s;
}

/** Paint riding on bulls right now: what a crash could still cash in. */
export const pot = (s) => s.bulls.reduce((a, b) => a + (b.state === 'leave' ? 0 : b.red), 0);
