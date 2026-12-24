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
  hearts: 3, coopHearts: 5, duelTime: 90, duelPenalty: 150,
  crashBase: 10, luck: 0.25, chainTime: 3,
  dizzy: 2.3, bonk: 1.1,
  dryRate: 1.4,
  bucketFill: 75, bucketDelay: 5, bucketR: 24, bucketBull: 45,
  // Crowd mood runs from 0 to 100: a full house starts a fiesta, an empty one opens gates.
  mood: 45, moodCalm: 14, moodDecay: 2.4, fiesta: 9, roseLife: 9, gateEvery: 4.5, maxGates: 5, maxRage: 10,
  scene: 18, sceneTwo: 15,
  giftEvery: 27, giftLife: 9, giftR: 24, brushTime: 12, nap: 6.5, decoyLife: 13, decoyR: 20,
  patience: 11, // how long the first bull waits for somebody who has not moved yet
  tomatoFlight: 0.95, tomatoR: 44, tomatoRed: 32,
  puddleLife: 9, maxPuddles: 16,
  brush: 32, brushCooldown: 1.4,
  fly: 0.85, safe: 1.5,
};

// Each kind keeps the same silhouette rule: what you see is what hits you.
export const KINDS = {
  toro: { r: 30, speed: 1, tell: 1, cool: 1 },
  calf: { r: 22, speed: 1.22, tell: 0.78, cool: 0.7 },
  rubber: { r: 28, speed: 0.95, tell: 1.15, cool: 1.1 }, // bounces off a wall once
  tank: { r: 42, speed: 0.86, tell: 1.25, cool: 1.25 }, // ploughs on through a crash
  specs: { r: 30, speed: 1, tell: 1.1, cool: 1 }, // wears glasses: finds a clean matador too
  leaker: { r: 31, speed: 0.92, tell: 1.1, cool: 1.1 }, // spills wet paint along his lane
  sleeper: { r: 32, speed: 1, tell: 1, cool: 1 }, // naps, and is the perfect thing to crash into
};
/** Who makes an entrance in which scene. After the last one everybody comes. */
export const CAST = ['toro', 'calf', 'rubber', 'tank', 'specs', 'leaker'];

/** Presents from the stands. Two land, you can only take one. */
export const GIFTS = ['decoy', 'bell', 'brush', 'cushion'];

/** Day rules: one of them for the daily run, or picked for a game with two. */
export const MOTTOS = {
  plain: {},
  siesta: { sleepers: 2 },
  rubber: { only: 'rubber' },
  rain: { wash: 1.3, puddles: 2.6 },
  calves: { only: 'calf', more: 1 },
  festival: { mood: 70, fiesta: 14, wide: 2 },
  giants: { only: 'tank' },
};

/** The arena takes the shape of the window but always has the same area. */
export function arenaSize(aspect) {
  const a = Math.max(0.58, Math.min(1.72, aspect)), h = Math.sqrt(C.long * C.short / a);
  return { w: Math.round(h * a), h: Math.round(h) };
}

/** Outfits change how you play, never just how you look. */
export const OUTFITS = {
  classic: {},
  bigcape: { zone: 88, paint: 0.8, bullSpeed: 1.1 },
  dripper: { trail: true },
  nerves: { zone: 36, paint: 1.7 },
  nonet: { hearts: 1, points: 2 },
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
export function createGame({ seed = 1, mode = 'solo', portrait = false, outfit = 'classic', motto = 'plain', aspect = null } = {}) {
  const { w, h } = arenaSize(aspect || (portrait ? C.short / C.long : C.long / C.short));
  portrait = h > w;
  const day = MOTTOS[motto] || {};
  const s = {
    seed, mode, w, h, outfit: OUTFITS[outfit] ? outfit : 'classic', fit: OUTFITS[outfit] || {}, rng: seed | 0, t: 0, tick: 0, over: false, cause: null,
    players: [], bulls: [], puddles: [], tomatoes: [], bucket: null, bucketIn: 6,
    nextId: 1, spawnIn: 0.4, spawned: 0,
    score: 0, hearts: 0, maxHearts: 0,
    motto: MOTTOS[motto] ? motto : 'plain', day, gifts: [], giftIn: C.giftEvery, decoy: null,
    mood: day.mood || C.mood, fiesta: 0, rose: null, gates: 0, gateIn: 0, throws: 0, throwIn: 0, scene: 0, due: [],
    chain: { n: 0, left: 0, total: 0 },
    stats: { crashes: 0, bulls: 0, near: 0, best: 0, bestChain: 0, closest: null, planned: 0, lured: 0, hairs: 0, wides: 0, streak: 0, bestStreak: 0, dips: 0, roses: 0, fiestas: 0, hairLures: 0, banked: 0, kinds: {}, clean: 0, bestClean: 0, gifts: 0, baits: 0, brushes: 0, duets: 0 },
    events: [],
  };
  s.zone = s.fit.zone || C.nearGap;
  s.hearts = s.maxHearts = s.fit.hearts || (mode === 'coop' ? C.coopHearts : C.hearts);
  const n = mode === 'solo' ? 1 : 2;
  for (let i = 0; i < n; i++) {
    const off = n === 1 ? 0 : i ? 110 : -110;
    // In portrait player 1 sits at the bottom edge, so start there.
    const x = w / 2 + (portrait ? 0 : off);
    const y = h / 2 + (portrait ? -off : 0);
    s.players.push({
      i, x, y, px: x, py: y, vx: 0, vy: 0, face: -Math.PI / 2, red: C.maxRed, score: 0,
      turn: 0, dull: 0, fly: 0, safe: 0, hits: 0, brush: 0, slip: false, still: 0, trail: 0, walked: 0, big: 0, cushion: false,
    });
  }
  opening(s);
  return s;
}

/** Every run opens with a gift: a napping bull right behind you on the first lane. */
function opening(s) {
  const p = s.players[0], long = s.w > s.h, sg = rnd(s) < 0.5 ? 1 : -1, off = range(s, -70, 70);
  const cx = s.w / 2, cy = s.h / 2;
  const from = long ? { x: sg > 0 ? -50 : s.w + 50, y: cy + off } : { x: cx + off, y: sg > 0 ? -50 : s.h + 50 };
  const b = makeBull(s, 'toro', from.x, from.y, long ? (sg > 0 ? 100 : s.w - 100) : from.x, long ? from.y : (sg > 0 ? 100 : s.h - 100));
  b.cool = 0.05;
  const mid = s.players.length > 1 ? { x: cx, y: cy } : p;
  const dx = mid.x - b.wx, dy = mid.y - b.wy, d = hyp(dx, dy);
  const z = makeBull(s, 'sleeper', mid.x + dx / d * 205, mid.y + dy / d * 205, 0, 0);
  setState(z, 'yawn'); z.a = range(s, -3, 3); z.guide = b.id;
}

/** Which scene is on, and how far into it we are (0..1). */
export function sceneOf(s) {
  const len = s.mode === 'solo' ? C.scene : C.sceneTwo;
  const n = Math.floor(s.t / len);
  return { n, f: s.t / len - n };
}

/** Everything that gets harder with time, in one place. */
export function difficulty(s) {
  const t = s.mode === 'solo' ? s.t : s.t + 12;
  const k = clamp(t / 140, 0, 1);
  const late = Math.max(0, t - 140) / 140;
  // The very first charges are slow enough to read the hints while they happen.
  const ease = 1 + (s.mode === 'solo' ? 1.3 : 0.6) * clamp(1 - s.t / 14, 0, 1);
  // Every gate the bored crowd opens also makes the bulls more impatient.
  const rage = s.gates || 0;
  const steps = [0, 5, 24, 50, 85, 125, 165, 210];
  return {
    // Six at most: more would only be noise, speed does the rest.
    count: Math.min(6, steps.filter((x) => t >= x).length) + ((s.day && s.day.more) || 0),
    // How many may take aim or charge at the same time.
    lanes: Math.min(4, 2 + Math.floor(t / 70)) + Math.min(5, rage),
    aim: ease * lerp(0.95, 0.5, k) / (1 + late * 0.35 + rage * 0.2),
    lock: ease * lerp(0.5, 0.3, k) / (1 + late * 0.35 + rage * 0.2),
    speed: lerp(590, 850, k) * (1 + Math.min(0.45, late * 0.22) + rage * 0.08),
    // Each scene starts with room to breathe and ends crowded.
    cool: lerp(1.5, 0.65, k) / (1 + late) * lerp(1.45, 0.72, sceneOf(s).f),
  };
}

const emit = (s, type, data) => s.events.push({ type, ...data });

function pickKind(s) {
  if (s.due.length) return s.due.shift();
  if (s.day.only) return rnd(s) < 0.8 ? s.day.only : 'toro';
  // A bored crowd calls for the one who also finds a clean matador.
  if (s.gates > 1 && s.bulls.filter((b) => b.kind === 'specs').length < s.gates) return 'specs';
  const seen = CAST.slice(1, 1 + s.scene);
  if (!seen.length || rnd(s) < 0.42) return 'toro';
  // At most two of the same special kind, so lanes stay readable.
  const k = seen[Math.floor(rnd(s) * seen.length)];
  return s.bulls.filter((b) => b.kind === k).length > 1 ? 'toro' : k;
}

function makeBull(s, kind, x, y, wx, wy) {
  const b = {
    id: s.nextId++, kind, r: KINDS[kind].r, name: NAMES[Math.floor(rnd(s) * NAMES.length)],
    pigment: s.spawned % PIGMENTS,
    x, y, px: x, py: y, vx: 0, vy: 0,
    a: Math.atan2(wy - y, wx - x), state: 'enter', st: 0,
    red: 0, own: s.players.map(() => 0), wx, wy, cool: 0.5,
    target: null, lane: null, speed: 0, went: 0, passes: null, dodged: null, wet: null, bounces: 0,
  };
  s.bulls.push(b);
  s.spawned++;
  return b;
}

function spawnBull(s, kind = pickKind(s)) {
  const side = Math.floor(rnd(s) * 4);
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
  const deep = kind === 'sleeper' ? 190 : 110;
  const inX = best.sd === 0 ? deep : best.sd === 1 ? s.w - deep : best.x;
  const inY = best.sd === 2 ? deep : best.sd === 3 ? s.h - deep : best.y;
  const b = makeBull(s, kind, best.x, best.y, inX, inY);
  const first = !s.stats.kinds[kind] && !s.bulls.some((o) => o !== b && o.kind === kind);
  emit(s, 'enter', { id: b.id, x: b.x, y: b.y, kind, first });
}

const targetable = (b) => b.state !== 'enter' && b.state !== 'leave' && b.red >= C.threshold;

/** The one rule of the arena: a bull hunts whatever is reddest. */
export function reddest(s, self) {
  let best = null;
  // The one with the glasses is not fooled: he goes for the cleanest matador.
  if (self && self.kind === 'specs') {
    for (const p of s.players) if (p.fly <= 0 && p.safe <= 0 && (!best || p.red < best.red)) best = { type: 'p', id: p.i, red: p.red, o: p };
    return best;
  }
  for (const p of s.players) {
    if (p.red < C.threshold || p.fly > 0 || p.safe > 0) continue;
    if (!best || p.red > best.red) best = { type: 'p', id: p.i, red: p.red, o: p };
  }
  for (const b of s.bulls) {
    if (b === self || !targetable(b)) continue;
    if (!best || b.red > best.red) best = { type: 'b', id: b.id, red: b.red, o: b };
  }
  // The dummy drips with paint: nothing in the arena is redder.
  if (s.decoy) best = { type: 'd', id: 0, red: 101, o: s.decoy };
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

/** Lane from a bull along its heading: how far it will run, and into whom. Rubber bulls have a second leg. */
export function laneOf(s, b) {
  const reach = b.reach == null ? 400 : b.reach - (b.state === 'charge' ? b.went : 0);
  const segs = [];
  let x = b.x, y = b.y, dx = Math.cos(b.a), dy = Math.sin(b.a), left = Math.max(0, reach), done = 0, hit = null;
  for (let k = 0; k <= (b.kind === 'rubber' && b.bounces < 1 ? 1 : 0); k++) {
    const wall = dist2Wall(s, x, y, dx, dy, b.r), len = Math.min(wall, left);
    segs.push({ x, y, dx, dy, len, wall: wall <= left });
    for (const o of s.bulls) {
      if (hit && hit.seg < k) break;
      if (o === b || o.state === 'enter' || o.state === 'leave') continue;
      const rx = o.x - x, ry = o.y - y, along = rx * dx + ry * dy;
      if (along < 0 || along > len + b.r + o.r) continue;
      if (Math.abs(rx * dy - ry * dx) < b.r + o.r - 3 && (!hit || done + along < hit.along)) hit = { id: o.id, along: done + along, x: o.x, y: o.y, seg: k };
    }
    if (wall > left) break;
    x += dx * len; y += dy * len; left -= len; done += len;
    if (x <= b.r + 0.01 || x >= s.w - b.r - 0.01) dx = -dx; else dy = -dy;
  }
  return { ...segs[0], hit, segs };
}

function addPuddle(s, x, y, r, pigment, life = C.puddleLife, trail = false) {
  if (s.puddles.length >= C.maxPuddles) dryPuddle(s, 0);
  const p = { id: s.nextId++, x: clamp(x, 8, s.w - 8), y: clamp(y, 8, s.h - 8), r, left: life * (s.day.puddles || 1) * range(s, 0.8, 1.15), pigment, shape: rnd(s), trail };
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
  // The leaky cape draws a line of wet paint that reddens any bull crossing it.
  if (s.fit.trail && p.red > 25 && (p.trail += v * DT) > 62) { p.trail = 0; p.red -= 1.6; addPuddle(s, p.x, p.y, 12, p.i, 3.6, true); }
  if (v > 25) {
    // Smoothed turn rate: bulls learn your rhythm, so circling is no hiding place.
    const f = Math.atan2(p.vy, p.vx);
    const w = v > 120 ? clamp(wrap(f - p.face) / DT, -5, 5) : 0;
    p.turn += (w - p.turn) * 2.2 * DT;
    p.face = f;
  } else p.turn *= 0.95;
  p.still = v > 25 ? 0 : p.still + DT;
  p.walked += v * DT;
  p.big = Math.max(0, p.big - DT);
  if (s.day.wash) p.red = Math.max(0, p.red - s.day.wash * DT);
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
  s.stats.brushes++;
  emit(s, 'brush', { from: from.i, to: to.i, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, amount: amt });
}

function hitPlayer(s, p, b) {
  const wasTarget = b.target && b.target.type === 'p' && b.target.id === p.i;
  const why = !wasTarget ? 'crossfire' : p.still > 0.35 ? 'still' : 'lane';
  if (p.cushion) {
    p.cushion = false; p.safe = C.safe; p.dull = 0;
    emit(s, 'cushion', { player: p.i, x: p.x, y: p.y, name: b.name });
    return;
  }
  p.hits++;
  const lost = p.red * 0.6;
  p.red -= lost;
  p.fly = C.fly;
  const side = Math.sign((p.x - b.x) * -Math.sin(b.a) + (p.y - b.y) * Math.cos(b.a)) || 1;
  const a = b.a + side * 0.55;
  p.vx = Math.cos(a) * 300; p.vy = Math.sin(a) * 300;
  if (lost > 8) burst(s, p.x, p.y, lost * 0.7, b.pigment);
  p.dull = 0;
  s.stats.clean = 0; s.stats.streak = 0;
  cheer(s, -22);
  if (s.mode === 'duel') s.players[1 - p.i].score += C.duelPenalty;
  else s.hearts--;
  emit(s, 'hit', { player: p.i, bull: b.id, name: b.name, why, x: p.x, y: p.y, hearts: s.hearts });
  if (s.mode !== 'duel' && s.hearts <= 0) {
    s.over = true;
    s.cause = { why, name: b.name, x: p.x, y: p.y, player: p.i };
    emit(s, 'over', { cause: s.cause });
  }
}

/** Move the mood. A full house starts the fiesta: fresh paint, double points and a rose. */
function cheer(s, v) {
  if (s.fiesta > 0) return;
  // Every fiesta makes the crowd harder to please.
  s.mood = clamp(s.mood + (v > 0 ? v / (1 + s.stats.fiestas * 0.25) : v), 0, 100);
  if (v > 0) { s.throws = 0; if (s.mood > 25) s.gates = 0; }
  if (s.mood < 100) return;
  s.fiesta = s.day.fiesta || C.fiesta; s.stats.fiestas++;
  // The stands pour paint: whoever earned the fiesta must be able to use it.
  for (const p of s.players) p.red = C.maxRed;
  if (s.spawnIn < 1e6) s.spawnIn = Math.min(s.spawnIn, 0.2);
  let best = null;
  for (let k = 0; k < 6; k++) {
    const x = range(s, 80, s.w - 80), y = range(s, 80, s.h - 80), d = Math.min(...s.players.map((p) => hyp(p.x - x, p.y - y)));
    if (!best || d > best.d) best = { x, y, d };
  }
  s.rose = { x: best.x, y: best.y, left: C.roseLife };
  emit(s, 'fiesta', { x: best.x, y: best.y });
}

function nearMiss(s, p, b, gap) {
  const t = 1 - clamp(gap, 0, s.zone) / s.zone;
  const want = lerp(C.nearMin, C.nearMax, t * t * 0.4 + t * 0.6) * (s.fit.paint || 1) * (p.big > 0 ? 2 : 1);
  const amt = addRed(s, b, Math.min(want, p.red), p.i);
  p.red -= amt;
  b.dodged = p.i; b.after = 'near';
  const tier = gap < 14 ? 2 : gap < 32 ? 1 : 0;
  b.tier = tier;
  p.dull = 0;
  const st = s.stats;
  st.near++; st.streak++; st.bestStreak = Math.max(st.bestStreak, st.streak);
  if (tier === 2) st.hairs++;
  if (st.closest == null || gap < st.closest) st.closest = gap;
  // Will he run on into somebody? The shell slows time down for that.
  const ahead = laneOf(s, b).hit;
  emit(s, 'near', { player: p.i, bull: b.id, x: (p.x + b.x) / 2, y: (p.y + b.y) / 2, bx: b.x, by: b.y, gap, amount: amt, tier, set: ahead ? ahead.id : null });
  cheer(s, [7, 12, 18][tier]);
}

function crash(s, b, o) {
  // Fresh bulls join the chain; one that is already dizzy only gets rammed again.
  const fresh = [b, o].filter((x) => !x.crashed);
  if (!fresh.length) return;
  const lured = b.dodged != null;
  const hunted = !!b.target && b.target.type === 'b' && b.target.id === o.id;
  const bait = !lured && !!b.target && b.target.type === 'd';
  // Only crashes somebody set up build the multiplier; an accident pays plain paint.
  const planned = lured || hunted || bait;
  if (s.chain.left <= 0) { s.chain.n = 0; s.chain.total = 0; }
  if (planned) { s.chain.n += fresh.length; s.chain.left = C.chainTime; }
  const duet = s.mode === 'coop' && [0, 1].every((i) => b.own[i] + o.own[i] > 5);
  const mult = planned ? Math.max(2, s.chain.n) + (lured ? LURE[b.tier] : 0) + (duet ? 1 : 0) : C.luck;
  const boost = (s.fiesta > 0 ? 2 : 1) * (s.fit.points || 1);
  let paint = 0;
  const own = s.players.map(() => 0);
  for (const x of fresh) { paint += x.red; x.own.forEach((v, i) => { own[i] += v; }); }
  const lead = s.players.length === 1 ? 0 : lured ? b.dodged : own[1] === own[0] ? null : own[1] > own[0] ? 1 : 0;
  const sum = own.reduce((a, v) => a + v, 0) || 1;
  let points = 0;
  s.players.forEach((p, i) => {
    const base = lead == null ? C.crashBase / 2 : lead === i ? C.crashBase : 0;
    const got = Math.round((own[i] / sum * paint + base) * mult * boost);
    p.score += got; points += got;
    if (got > 0 && planned) p.dull = 0;
  });
  s.score += points;
  s.chain.total += points;
  s.stats.crashes++;
  if (planned) s.stats.planned++;
  if (bait) s.stats.baits++;
  if (duet) s.stats.duets++;
  if (lured) { s.stats.lured++; if (b.tier === 2) s.stats.hairLures++; if (b.bounces) s.stats.banked++; }
  if (planned) for (const v of fresh) s.stats.kinds[v.kind] = (s.stats.kinds[v.kind] || 0) + 1;
  s.stats.bulls += fresh.length;
  s.stats.best = Math.max(s.stats.best, points);
  s.stats.bestChain = Math.max(s.stats.bestChain, s.chain.n);
  const x = (b.x + o.x) / 2, y = (b.y + o.y) / 2;
  burst(s, x, y, paint, b.pigment, Math.cos(b.a), Math.sin(b.a));
  emit(s, 'crash', { x, y, a: b.a, paint, mult, points, n: s.chain.n, planned, lured, hunted, bait, duet, fiesta: s.fiesta > 0, big: planned && points >= 150, atPlayer: !!b.target && b.target.type === 'p', pigments: [b.pigment, o.pigment], ids: [b.id, o.id], lead });
  for (const v of fresh) { v.red = 0; v.own.fill(0); }
  // The heavy one ploughs on and can collect more bulls on the same charge.
  if (!(b.kind === 'tank' && b.state === 'charge')) knock(b, -90);
  knock(o, 260, b.a);
  b.crashed = o.crashed = true;
  // Only a crash you set up sends bulls off. After an accident they shake it off and stay.
  b.stays = o.stays = !planned;
  if (planned) cheer(s, lured ? 9 + s.chain.n * 3 : 5 + s.chain.n);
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
      if (walk(210) < 24 || b.st > 3) {
        if (b.kind === 'sleeper') { setState(b, 'sleep'); b.vx = b.vy = 0; inside(); break; }
        setState(b, 'roam'); b.cool = Math.min(b.cool, 0.25); waypoint(s, b); inside();
      }
      break;
    case 'yawn': {
      // Opening only: he shuffles in behind you until the first lane locks, then nods off.
      const g = s.bulls.find((o) => o.id === b.guide), p = s.players[0];
      if (!g || b.st > C.patience + 6 || !['enter', 'roam', 'aim'].includes(g.state)) { setState(b, 'sleep'); b.vx = b.vy = 0; break; }
      const d = hyp(p.x - g.x, p.y - g.y) + 190, a = g.state === 'aim' ? g.a : Math.atan2(p.y - g.y, p.x - g.x);
      b.wx = clamp(g.x + Math.cos(a) * d, 50, s.w - 50); b.wy = clamp(g.y + Math.sin(a) * d, 50, s.h - 50);
      // Straight there, no turning circle: he has to be in place in time.
      const ox = b.wx - b.x, oy = b.wy - b.y, l = hyp(ox, oy), v = Math.min(270, l * 9);
      b.vx = l > 1 ? ox / l * v : 0; b.vy = l > 1 ? oy / l * v : 0; b.x += b.vx * DT; b.y += b.vy * DT;
      if (v > 40) turnTo(b, Math.atan2(oy, ox), 6);
      inside();
      break;
    }
    case 'sleep':
      if (b.nap && b.st > C.nap) { b.nap = false; setState(b, 'roam'); b.target = null; b.cool = 0.6; waypoint(s, b); }
      else if (b.st > 28) leaveArena(s, b);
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
      if (b.cool <= 0 && tgt && s.bulls.filter((o) => o.state === 'aim' || o.state === 'lock' || o.state === 'charge').length < dif.lanes) {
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
      b.reach = Math.max(280, at.d + C.overrun) + (b.kind === 'rubber' ? 330 : 0);
      b.lane = laneOf(s, b);
      // A bull will not charge through a colleague standing in front of its target.
      // What stands behind the target is the player's business.
      const h = b.lane.hit && s.bulls.find((o) => o.id === b.lane.hit.id).state !== 'sleep' ? b.lane.hit : null;
      const blocked = h && !(tgt.type === 'b' && tgt.id === h.id) && h.along < at.d + 6;
      if (blocked && b.st > dif.aim * K.tell + 0.9) { setState(b, 'roam'); b.lane = null; b.cool = 0.5; waypoint(s, b); break; }
      // The very first charge waits until the sleeper stands in its lane.
      const wait = b.st < dif.aim * K.tell + 1.6 && s.bulls.some((o) => o.state === 'yawn' && Math.abs((o.x - b.x) * Math.sin(b.a) - (o.y - b.y) * Math.cos(b.a)) > 30);
      // Nobody gets run over while still reading: he waits for your first steps.
      const patient = s.t < C.patience && tgt.type === 'p' && s.players.every((p) => p.walked < 30);
      if (patient) b.st = Math.min(b.st, dif.aim * K.tell * 0.6);
      if (b.st >= dif.aim * K.tell && off < 0.06 && !blocked && !wait) {
        setState(b, 'lock');
        emit(s, 'lock', { id: b.id, x: b.x, y: b.y, target: b.target });
      }
      break;
    }
    case 'lock':
      b.lane = laneOf(s, b);
      if (b.st >= dif.lock * K.tell) {
        setState(b, 'charge');
        b.speed = 180; b.went = 0; b.bounces = 0; b.spill = 0; b.dodged = null; b.wet = new Set();
        b.passes = s.players.map(() => ({ gap: Infinity, done: false }));
        emit(s, 'charge', { id: b.id, x: b.x, y: b.y });
      }
      break;
    case 'charge': {
      b.speed = Math.min(dif.speed * K.speed * (s.fit.bullSpeed || 1), b.speed + 3400 * DT);
      const dx = Math.cos(b.a), dy = Math.sin(b.a);
      b.vx = dx * b.speed; b.vy = dy * b.speed;
      const d = b.speed * DT;
      const wall = dist2Wall(s, b.x, b.y, dx, dy, b.r);
      const go = Math.min(d, wall);
      b.x += dx * go; b.y += dy * go; b.went += go;
      if (b.kind === 'leaker' && b.went - b.spill > 105 && b.went > 60) { b.spill = b.went; addPuddle(s, b.x - dx * b.r, b.y - dy * b.r, 15, b.pigment, 6); }
      if (wall <= d && b.kind === 'rubber' && b.bounces < 1 && b.went < b.reach - 30) {
        b.bounces++;
        const side = b.x <= b.r + 0.01 || b.x >= s.w - b.r - 0.01;
        b.a = side ? Math.atan2(dy, -dx) : Math.atan2(-dy, dx);
        b.passes = s.players.map(() => ({ gap: Infinity, done: false }));
        emit(s, 'bounce', { id: b.id, x: b.x + dx * b.r, y: b.y + dy * b.r });
      } else if (wall <= d) {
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
      if (b.state === 'dizzy') { if (b.stays ? b.st > 1.3 : b.st > C.dizzy) {
          if (!b.stays || b.kind === 'sleeper') leaveArena(s, b);
          else { b.crashed = b.stays = false; setState(b, 'roam'); b.target = null; b.cool = dif.cool * K.cool; waypoint(s, b); }
        } }
      else if (b.st > (b.state === 'skid' ? 0.4 : C.bonk)) {
        setState(b, 'roam'); b.target = null;
        // A close pass leaves him baffled. If he missed by a mile he simply turns round and tries again.
        const mood = b.after === 'wide' && s.t > C.moodCalm ? 0.25 : b.after === 'near' ? [1.15, 1.45, 2][b.tier] : 1;
        b.after = null;
        b.cool = dif.cool * K.cool * range(s, 0.7, 1.3) * mood;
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
  if (s.decoy && hyp(s.decoy.x - b.x, s.decoy.y - b.y) < b.r + C.decoyR) {
    addRed(s, b, 45, s.decoy.owner);
    burst(s, s.decoy.x, s.decoy.y, 45, b.pigment, dx, dy);
    emit(s, 'decoyHit', { x: s.decoy.x, y: s.decoy.y, a: b.a, id: b.id });
    s.decoy = null;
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
      if (pass.gap < s.zone && p.red > 1) nearMiss(s, p, b, Math.max(0, pass.gap));
      else if (pass.gap >= s.zone && !b.bounces && b.target && b.target.type === 'p' && b.target.id === p.i) {
        b.after = 'wide'; s.stats.wides++; s.stats.streak = 0;
        emit(s, 'wide', { player: p.i, x: p.x, y: p.y });
        if (s.t > C.moodCalm) cheer(s, -9 * (s.day.wide || 1));
      }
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
      if (q.trail) continue;
      p.slip = true;
      if (p.red < C.maxRed) { p.red = Math.min(C.maxRed, p.red + 24 * DT); q.r -= 7 * DT; }
    }
    if (q.left <= 0 || q.r < 6) dryPuddle(s, i);
  }
  if (s.bucket) {
    for (const p of s.players) {
      if (p.fly > 0 || p.red > C.maxRed - 8 || hyp(p.x - s.bucket.x, p.y - s.bucket.y) > C.bucketR + C.playerR) continue;
      p.red = Math.min(C.maxRed, p.red + C.bucketFill);
      s.stats.dips++;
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

/** Presents: two land left and right of whoever is worse off, taking one makes the other go. */
function stepGifts(s) {
  if (s.decoy && (s.decoy.left -= DT) <= 0) { emit(s, 'decoyGone', { x: s.decoy.x, y: s.decoy.y }); s.decoy = null; }
  if (!s.gifts.length) {
    if ((s.giftIn -= DT) > 0) return;
    s.giftIn = C.giftEvery;
    const pool = GIFTS.filter((g) => !(g === 'cushion' && s.players.some((p) => p.cushion)) && !(g === 'bell' && s.bulls.length < 2));
    const a = pool.splice(Math.floor(rnd(s) * pool.length), 1)[0], b = pool[Math.floor(rnd(s) * pool.length)];
    const p = s.players[Math.floor(rnd(s) * s.players.length)], turn = range(s, 0, Math.PI);
    let best = null;
    // Two spots on opposite sides, both well inside the arena.
    for (let i = 0; i < 8; i++) {
      const q = turn + i * Math.PI / 8, spots = [1, -1].map((sg) => ({ x: clamp(p.x + Math.cos(q) * 210 * sg, 60, s.w - 60), y: clamp(p.y + Math.sin(q) * 210 * sg, 70, s.h - 60) }));
      const d = Math.min(...spots.map((o) => hyp(o.x - p.x, o.y - p.y)));
      if (!best || d > best.d + 1) best = { d, spots };
    }
    s.gifts = best.spots.map((o, i) => ({ ...o, kind: i ? b : a, left: C.giftLife }));
    emit(s, 'gifts', { kinds: [a, b], spots: best.spots });
    return;
  }
  for (const g of s.gifts) g.left -= DT;
  for (const p of s.players) {
    const g = p.fly <= 0 && s.gifts.find((q) => hyp(p.x - q.x, p.y - q.y) < C.giftR + C.playerR);
    if (!g) continue;
    s.gifts = []; s.stats.gifts++; p.dull = 0;
    let ids = [];
    if (g.kind === 'brush') p.big = C.brushTime;
    else if (g.kind === 'cushion') p.cushion = true;
    else if (g.kind === 'decoy') s.decoy = { x: g.x, y: g.y, vx: 0, vy: 0, left: C.decoyLife, owner: p.i };
    else {
      // The bell sends the two farthest bulls to sleep: somebody else to crash into.
      const able = s.bulls.filter((b) => ['roam', 'aim', 'skid', 'bonk'].includes(b.state) && b.kind !== 'sleeper').sort((a, b) => hyp(b.x - p.x, b.y - p.y) - hyp(a.x - p.x, a.y - p.y)).slice(0, 2);
      for (const b of able) { setState(b, 'sleep'); b.nap = true; b.vx = b.vy = 0; b.lane = null; b.target = null; }
      ids = able.map((b) => b.id);
    }
    emit(s, 'gift', { kind: g.kind, x: g.x, y: g.y, player: p.i, ids });
    return;
  }
  if (s.gifts.length && s.gifts[0].left <= 0) s.gifts = [];
}

/** The stands: mood drains, tomatoes fly at whoever is dullest, and boredom opens another gate. */
function stepCrowd(s) {
  for (const p of s.players) p.dull += DT;
  s.stats.clean += DT; s.stats.bestClean = Math.max(s.stats.bestClean, s.stats.clean);
  if (s.fiesta > 0) {
    s.fiesta -= DT;
    if (s.fiesta <= 0) { s.fiesta = 0; s.mood = 35; emit(s, 'fiestaEnd', {}); }
  } else if (s.t > C.moodCalm) s.mood = Math.max(0, s.mood - C.moodDecay * DT);
  if (s.rose) {
    s.rose.left -= DT;
    for (const p of s.players) {
      if (p.fly > 0 || hyp(p.x - s.rose.x, p.y - s.rose.y) > C.playerR + 24) continue;
      const heal = s.mode !== 'duel' && s.hearts < s.maxHearts, points = heal ? 0 : 60;
      if (heal) s.hearts++;
      if (s.mode !== 'duel') s.score += points;
      p.score += points; s.stats.roses++;
      emit(s, 'rose', { x: s.rose.x, y: s.rose.y, player: p.i, heal, points });
      s.rose = null;
      break;
    }
    if (s.rose && s.rose.left <= 0) s.rose = null;
  }
  if (s.mood <= 0 && s.fiesta <= 0) {
    s.gateIn -= DT;
    if (s.gateIn <= 0 && s.gates < C.maxRage) { s.gates++; s.gateIn = C.gateEvery; emit(s, 'gate', { n: s.gates }); }
    s.throwIn -= DT;
    const p = s.players.reduce((a, b) => (b.dull > a.dull ? b : a));
    if (s.throwIn <= 0 && p.fly <= 0) {
      const n = 1 + Math.min(4, Math.floor(s.throws / 3));
      for (let k = 0; k < n; k++) {
        const lead = C.tomatoFlight * (k === 0 ? 0.8 : range(s, 0, 1.2)), sp = k === 0 ? 14 : 75;
        const m = ahead(p, lead, 1);
        const x = clamp(p.x + m.x + range(s, -sp, sp), 20, s.w - 20);
        const y = clamp(p.y + m.y + range(s, -sp, sp), 20, s.h - 20);
        s.tomatoes.push({ x, y, fx: x < s.w / 2 ? -40 : s.w + 40, fy: y - 160, t: 0 });
      }
      emit(s, 'throw', { player: p.i, n });
      s.throws++;
      s.throwIn = Math.max(0.7, 2 - s.throws * 0.14);
    }
  } else { s.throwIn = 0; s.gateIn = 1.5; }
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

  const sc = sceneOf(s).n;
  if (sc > s.scene) {
    s.scene = sc;
    const star = s.day.only ? null : CAST[sc];
    if (star) s.due.push(star);
    emit(s, 'scene', { n: sc, kind: star || null });
    if (s.spawnIn < 1e6 && !s.bulls.some((b) => b.kind === 'sleeper')) spawnBull(s, 'sleeper');
    s.spawnIn = Math.min(s.spawnIn, 0.3);
  }
  if (s.day.sleepers && s.tick % 60 === 0 && s.spawnIn < 1e6 && s.bulls.filter((b) => b.kind === 'sleeper').length < s.day.sleepers) spawnBull(s, 'sleeper');
  s.spawnIn -= DT;
  const active = s.bulls.filter((b) => b.state !== 'leave' && b.kind !== 'sleeper').length;
  // A new kind comes in at once, even if the arena is full.
  if (s.spawnIn <= 0 && (s.due.length || active < dif.count + Math.min(s.gates, C.maxGates) + (s.fiesta > 0 ? 1 : 0))) { spawnBull(s); s.spawnIn = 1.1; }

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
  stepGifts(s);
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
