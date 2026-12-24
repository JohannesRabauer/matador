import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, arenaSize, step, reddest, laneOf, difficulty, pot, C, CAST, DT, KINDS } from '../public/js/rules.js';
import { playBot } from '../bots/run.js';

/** A quiet arena: no spawns, no bucket, bulls exactly where the test puts them. */
function arena(mode = 'solo', opt = {}) {
  const s = createGame({ seed: 3, mode, ...opt });
  s.spawnIn = 1e9; s.bucketIn = 1e9; s.t = 21; s.bulls = []; s.scene = 99; s.mood = 50;
  return s;
}
function bull(s, x, y, o = {}) {
  const b = { id: s.nextId++, kind: 'toro', r: KINDS[o.kind || 'toro'].r, name: 'Paco', pigment: 0, x, y, px: x, py: y, vx: 0, vy: 0, a: 0, state: 'roam', st: 0, red: 0, own: s.players.map(() => 0), wx: x, wy: y, cool: 1e9, target: null, lane: null, speed: 0, went: 0, passes: null, dodged: null, wet: null, bounces: 0, spill: 0, ...o };
  if (b.red && !o.own) b.own[0] = b.red;
  s.bulls.push(b); return b;
}
const charge = (s, x, y, o = {}) => bull(s, x, y, { state: 'charge', speed: 500, reach: 700, passes: s.players.map(() => ({ gap: Infinity, done: false })), wet: new Set(), target: { type: 'p', id: 0 }, ...o });
function run(s, seconds, inputs = []) {
  const ev = [];
  for (let i = 0; i < seconds / DT && !s.over; i++) { step(s, inputs); ev.push(...s.events); }
  return ev;
}
const place = (p, x, y, red = 100) => { Object.assign(p, { x, y, px: x, py: y, red }); };

/** One bull runs past a player standing `gap` away from its flank. */
function pass(gap, red = 100) {
  const s = arena();
  place(s.players[0], 480, 320 + KINDS.toro.r + C.playerR + gap, red);
  const b = charge(s, 200, 320);
  return { s, b, ev: run(s, 1) };
}

test('same seed and inputs give the same run', () => {
  const a = playBot('middling', 42, { max: 40 }), b = playBot('middling', 42, { max: 40 });
  assert.equal(a.score, b.score); assert.equal(a.t, b.t); assert.equal(a.rng, b.rng);
  assert.notEqual(a.rng, playBot('middling', 43, { max: 40 }).rng);
});

test('the closer the pass, the more paint moves, and none is lost', () => {
  const [near, mid, far] = [4, 25, 50].map((g) => pass(g).ev.find((e) => e.type === 'near'));
  assert.ok(near.amount > mid.amount && mid.amount > far.amount);
  assert.deepEqual([near.tier, mid.tier, far.tier], [2, 1, 0]);
  const { s, ev } = pass(10);
  assert.ok(Math.abs(s.players[0].red + ev.find((e) => e.type === 'near').amount - 100) < 1e-6);
});

test('a wide miss pays nothing and says so', () => {
  const { s, b, ev } = pass(C.nearGap + 15);
  assert.equal(ev.filter((e) => e.type === 'near').length, 0);
  assert.equal(ev.filter((e) => e.type === 'wide').length, 1);
  assert.equal(s.players[0].red, 100); assert.equal(b.red, 0);
});

test('standing in the lane costs a life, and the reason is reported', () => {
  const s = arena();
  place(s.players[0], 480, 320); s.players[0].still = 1;
  charge(s, 200, 320);
  const hit = run(s, 1).find((e) => e.type === 'hit');
  assert.equal(hit.why, 'still'); assert.equal(s.hearts, C.hearts - 1); assert.ok(s.players[0].red < 60);
});

test('bulls hunt whatever is reddest, players and bulls alike', () => {
  const s = arena();
  const a = bull(s, 100, 100, { red: 60 }), b = bull(s, 800, 500);
  s.players[0].red = 50;
  assert.equal(reddest(s, b).id, a.id);
  assert.equal(reddest(s, a).type, 'p');
  s.players[0].red = 80;
  assert.equal(reddest(s, b).type, 'p');
  s.players[0].red = a.red = C.threshold - 1;
  assert.equal(reddest(s, b), null);
});

test('a lane stays where it is once it has locked', () => {
  const s = arena();
  const b = bull(s, 150, 320, { cool: 0 });
  let locked = null;
  for (let i = 0; i < 400; i++) {
    step(s, [{ mode: 'dir', x: 0, y: 1 }]);
    if (b.state === 'lock' && locked == null) locked = b.a;
    if (b.state === 'lock' || b.state === 'charge') assert.equal(b.a, locked);
    if (b.state === 'skid' || b.state === 'bonk') break;
  }
  assert.notEqual(locked, null);
});

test('a bull does not lock on while another one blocks the way to its target', () => {
  const s = arena();
  place(s.players[0], 800, 320);
  const b = bull(s, 150, 320, { cool: 0 }); bull(s, 450, 320, { state: 'dizzy', st: -100 });
  const ev = run(s, 3);
  assert.ok(b.state !== 'charge');
  assert.equal(ev.filter((e) => e.type === 'lock').length, 0);
});

test('luring pays more than a hunt, a hunt more than an accident', () => {
  const lure = arena();
  place(lure.players[0], 450, 320 + 30 + 16 + 6);
  charge(lure, 200, 320); bull(lure, 700, 320, { red: 40, state: 'dizzy', st: -100 });
  const a = run(lure, 1.2).find((e) => e.type === 'crash');
  assert.ok(a.lured && a.mult === 6, `mult ${a.mult}`);

  const hunt = arena();
  place(hunt.players[0], 60, 60, 0);
  const prey = bull(hunt, 700, 320, { red: 40, state: 'dizzy', st: -100 });
  charge(hunt, 200, 320, { target: { type: 'b', id: prey.id } });
  const h = run(hunt, 1.2).find((e) => e.type === 'crash');
  assert.ok(h.hunted && h.mult === 2);

  const luck = arena();
  place(luck.players[0], 60, 60, 0);
  charge(luck, 200, 320); bull(luck, 700, 320, { red: 40, state: 'dizzy', st: -100 });
  const c = run(luck, 1.2).find((e) => e.type === 'crash');
  assert.equal(c.planned, false); assert.ok(a.points > h.points && h.points > c.points);
});

test('a crash bursts the paint onto the floor, empties the bulls and dries later', () => {
  const s = arena();
  place(s.players[0], 60, 60, 0);
  const prey = bull(s, 600, 320, { red: 80, state: 'dizzy', st: -100 });
  charge(s, 200, 320, { target: { type: 'b', id: prey.id } });
  run(s, 1);
  assert.ok(s.puddles.length > 1); assert.equal(pot(s), 0);
  const ev = run(s, 12);
  assert.ok(ev.some((e) => e.type === 'dry'));
});

test('wet paint is slippery and makes you redder', () => {
  const go = (wet) => {
    const s = arena(); place(s.players[0], 400, 320, 20);
    if (wet) s.puddles.push({ id: 99, x: 400, y: 320, r: 60, left: 9, pigment: 0, shape: 0.5 });
    run(s, 0.2, [{ mode: 'dir', x: 1, y: 0 }]);
    return s.players[0];
  };
  const wet = go(true), dry = go(false);
  assert.ok(wet.x < dry.x - 10); assert.ok(wet.red > dry.red);
});

test('the bucket refills you; a bull that hits it turns red', () => {
  const s = arena(); place(s.players[0], 400, 320, 5); s.bucket = { x: 400, y: 320 };
  run(s, 0.05); assert.ok(s.players[0].red >= 75); assert.equal(s.bucket, null);
  const q = arena(); place(q.players[0], 60, 60, 0); q.bucket = { x: 500, y: 320 };
  const b = charge(q, 300, 320);
  assert.ok(run(q, 0.5).some((e) => e.type === 'spill')); assert.ok(b.red > 30);
});

test('a bored crowd throws tomatoes until you are red again, and opens gates', () => {
  const s = arena(); s.players[0].red = 0; s.mood = 1;
  const before = difficulty(s), ev = run(s, 8);
  assert.ok(ev.some((e) => e.type === 'throw')); assert.ok(s.players[0].red > C.threshold);
  assert.ok(ev.some((e) => e.type === 'gate')); assert.ok(difficulty(s).speed > before.speed && difficulty(s).aim < before.aim);
});

test('close passes lift the mood, wide ones sink it, a full house starts a fiesta that doubles points', () => {
  const s = arena(); s.mood = 50; place(s.players[0], 480, 320 + 30 + 16 + 5); charge(s, 200, 320); run(s, 0.8);
  assert.ok(s.mood > 60);
  const w = arena(); w.mood = 50; place(w.players[0], 480, 320 + 30 + 16 + 90); charge(w, 200, 320); run(w, 0.8);
  assert.ok(w.mood < 42);
  const pay = (fiesta) => {
    const q = arena(); q.fiesta = fiesta; place(q.players[0], 450, 320 + 30 + 16 + 6);
    charge(q, 200, 320); bull(q, 700, 320, { red: 40, state: 'dizzy', st: -100 });
    return run(q, 1.2).find((e) => e.type === 'crash').points;
  };
  assert.ok(Math.abs(pay(5) - pay(0) * 2) <= 1);
  const f = arena(); f.mood = 95; place(f.players[0], 480, 320 + 30 + 16 + 5); charge(f, 200, 320);
  assert.ok(run(f, 0.8).some((e) => e.type === 'fiesta')); assert.ok(f.rose);
});

test('the rose gives a life back, or points when none is missing', () => {
  for (const [hearts, want, points] of [[1, 2, 0], [3, 3, 60]]) {
    const s = arena(); s.hearts = hearts; place(s.players[0], 300, 300); s.rose = { x: 305, y: 300, left: 5 };
    run(s, 0.05); assert.equal(s.hearts, want); assert.equal(s.score, points); assert.equal(s.rose, null);
  }
});

test('the rubber bull bounces once, exactly along the lane it announced', () => {
  const s = arena(); place(s.players[0], 60, 600);
  const b = charge(s, 700, 320, { kind: 'rubber', r: KINDS.rubber.r, a: 0.5, reach: 900 });
  const lane = laneOf(s, b); assert.equal(lane.segs.length, 2);
  const g = lane.segs[1], ev = run(s, 1.0);
  assert.equal(ev.filter((e) => e.type === 'bounce').length, 1);
  assert.ok(Math.abs((b.x - g.x) * g.dy - (b.y - g.y) * g.dx) < 14, 'left the announced lane');
});

test('glasses find a clean matador, everybody else ignores one', () => {
  const s = arena(); s.players[0].red = 0; const red = bull(s, 100, 100, { red: 80 });
  assert.equal(reddest(s, bull(s, 500, 100, { kind: 'specs' })).type, 'p'); assert.equal(reddest(s, bull(s, 600, 100)).id, red.id);
});

test('the heavyweight takes a second bull along, the leaky one spills paint', () => {
  const s = arena(); place(s.players[0], 60, 600, 0);
  charge(s, 150, 320, { kind: 'tank', r: KINDS.tank.r, reach: 900 }); bull(s, 400, 320, { state: 'dizzy', st: -100 }); bull(s, 640, 320, { state: 'dizzy', st: -100 });
  assert.equal(run(s, 1.5).filter((e) => e.type === 'crash').length, 2);
  const q = arena(); place(q.players[0], 60, 600, 0); charge(q, 150, 320, { kind: 'leaker' });
  run(q, 0.8); assert.ok(q.puddles.length >= 2);
});

test('a planned crash sends both bulls off, an accident leaves them there', () => {
  const go = (o) => { const s = arena(); place(s.players[0], 60, 600, 0); const prey = bull(s, 600, 320, { red: 40, state: 'dizzy', st: 0 }); charge(s, 300, 320, o(prey)); run(s, 7); return s.bulls.length; };
  assert.equal(go((p) => ({ target: { type: 'b', id: p.id } })), 0); assert.equal(go(() => ({})), 2);
});

test('every run opens with a chance to lure a bull into a sleeper', () => {
  for (const portrait of [false, true]) for (let seed = 1; seed < 9; seed++) {
    const s = createGame({ seed, portrait }); let lock = null;
    for (let i = 0; i < 60 * 8 && !lock; i++) { s.players[0].walked = 99; step(s); lock = s.events.find((e) => e.type === 'lock'); }
    step(s); const b = s.bulls.find((q) => q.id === lock.id), hit = s.bulls.find((q) => b.lane.hit && q.id === b.lane.hit.id);
    assert.equal(hit && hit.kind, 'sleeper', `seed ${seed}`); assert.ok(s.t < 5.5);
  }
});

test('each scene brings its own bull', () => {
  const s = createGame({ seed: 4 }), seen = [];
  while (s.t < C.scene * CAST.length) { s.hearts = 3; s.over = false; step(s); for (const e of s.events) if (e.type === 'enter' && e.first && e.kind !== 'sleeper') seen.push([e.kind, s.t]); }
  CAST.forEach((k, i) => { if (i) { const q = seen.find((e) => e[0] === k); assert.ok(q && q[1] < i * C.scene + 3, k); } });
});

test('outfits change the rules', () => {
  const near = (outfit, gap) => { const s = arena('solo', { outfit }); place(s.players[0], 480, 320 + 46 + gap); charge(s, 200, 320); return run(s, 0.9).find((e) => e.type === 'near'); };
  assert.ok(near('bigcape', 75) && !near('classic', 75)); assert.ok(!near('nerves', 45) && near('nerves', 5).amount > near('classic', 5).amount);
  assert.equal(arena('solo', { outfit: 'nonet' }).hearts, 1); assert.equal(createGame({ outfit: 'nonsense' }).outfit, 'classic');
  const d = arena('solo', { outfit: 'dripper' }); place(d.players[0], 200, 320); run(d, 1, [{ mode: 'dir', x: 1, y: 0 }]); assert.ok(d.puddles.length > 2);
});

test('running in a circle gets you hit', () => {
  const times = [1, 2, 3, 4, 5, 6].map((seed) => playBot('circler', seed, { max: 150 }).t);
  assert.ok(Math.max(...times) < 150, String(times));
});

test('two players: brushing past hands paint over, once per cooldown', () => {
  const s = arena('duel'); place(s.players[0], 400, 320, 90); place(s.players[1], 430, 320, 20);
  const ev = run(s, 0.3);
  assert.equal(ev.filter((e) => e.type === 'brush').length, 1);
  assert.equal(s.players[0].red, 90 - C.brush); assert.equal(s.players[1].red, 20 + C.brush);
});

test('duel: whoever painted the bulls scores, a hit pays the rival, time ends it', () => {
  const s = arena('duel');
  place(s.players[0], 60, 60, 0); place(s.players[1], 60, 580, 0);
  const prey = bull(s, 600, 320, { red: 50, own: [0, 50], state: 'dizzy', st: -100 });
  charge(s, 200, 320, { target: { type: 'b', id: prey.id } });
  run(s, 1);
  assert.equal(s.players[0].score, 0); assert.ok(s.players[1].score > 80);
  const q = arena('duel'); q.scene = 9; place(q.players[0], 480, 320); place(q.players[1], 60, 580);
  charge(q, 200, 320); run(q, 1);
  assert.equal(q.players[1].score, C.duelPenalty); assert.equal(q.over, false);
  q.t = C.duelTime - 0.05; q.bulls = []; run(q, 0.2);
  assert.equal(q.over, true); assert.equal(q.cause.why, 'time');
});

test('co-op: shared lives, and paint from both is worth more', () => {
  const s = arena('coop'); assert.equal(s.hearts, C.coopHearts);
  place(s.players[0], 60, 60, 0); place(s.players[1], 60, 580, 0);
  const prey = bull(s, 600, 320, { red: 60, own: [30, 30], state: 'dizzy', st: -100 });
  charge(s, 200, 320, { target: { type: 'b', id: prey.id } });
  const c = run(s, 1).find((e) => e.type === 'crash');
  assert.ok(c.duet && c.mult === 3); assert.equal(s.score, c.points);
});

test('the lane announces the crash before it happens', () => {
  const s = arena();
  const b = bull(s, 200, 320, { reach: 700 }), o = bull(s, 600, 330);
  assert.equal(laneOf(s, b).hit.id, o.id);
  o.y = 520; assert.equal(laneOf(s, b).hit, null);
});

test('nobody leaves the arena, numbers stay sane, in both orientations and all modes', () => {
  for (const mode of ['solo', 'duel', 'coop']) for (const portrait of [false, true]) {
    const s = createGame({ seed: 9, mode, portrait });
    for (let i = 0; i < 60 * 60 && !s.over; i++) {
      step(s, s.players.map((p, k) => ({ mode: 'dir', x: Math.sin(i / 40 + k), y: Math.cos(i / 23) })));
      for (const p of s.players) assert.ok(p.x >= C.playerR && p.x <= s.w - C.playerR && p.y >= C.playerR && p.y <= s.h - C.playerR && p.red >= 0 && p.red <= 100);
      for (const b of s.bulls) assert.ok(Number.isFinite(b.x + b.y + b.a) && b.red >= -1e-9 && b.red <= 100 + 1e-9);
    }
  }
});

test('it keeps getting harder', () => {
  const at = (t) => difficulty({ t, mode: 'solo' });
  for (const [a, b] of [[18, 90], [90, 144], [144, 306]]) { assert.ok(at(a).speed < at(b).speed); assert.ok(at(a).aim > at(b).aim); assert.ok(at(a).count <= at(b).count); }
});

test('the first bull waits while a newcomer is still reading, but not forever', () => {
  for (let seed = 1; seed < 6; seed++) {
    const s = createGame({ seed }); let hit = null;
    while (hit == null && s.t < 40) { step(s); if (s.events.some((e) => e.type === 'hit')) hit = s.t; }
    assert.ok(hit > C.patience && hit < 24, `hit at ${hit}`);
  }
});

test('a wide dodge brings him straight back, a pass by a hair leaves him baffled', () => {
  const wait = (gap) => { const s = arena(); place(s.players[0], 480, 320 + 46 + gap); const b = charge(s, 200, 320, { reach: 500 }); while (b.state !== 'roam') step(s); return b.cool; };
  assert.ok(wait(90) * 4 < wait(5));
});

test('the arena keeps its area in every window', () => {
  for (const a of [0.3, 0.56, 1, 1.5, 3]) { const { w, h } = arenaSize(a); assert.ok(Math.abs(w * h / (C.long * C.short) - 1) < 0.01 && w / h >= 0.57 && w / h <= 1.73); }
  assert.equal(createGame().w, C.long); assert.equal(createGame({ portrait: true }).h, C.long);
});

test('of two presents you get one', () => {
  const s = arena(); s.giftIn = 0; place(s.players[0], 480, 320); run(s, 0.05);
  assert.equal(s.gifts.length, 2); assert.notEqual(s.gifts[0].kind, s.gifts[1].kind);
  for (const g of s.gifts) assert.ok(Math.hypot(g.x - 480, g.y - 320) > 100);
  place(s.players[0], s.gifts[0].x, s.gifts[0].y); const ev = run(s, 0.05);
  assert.equal(ev.filter((e) => e.type === 'gift').length, 1); assert.equal(s.gifts.length, 0);
});

const present = (s, kind) => { place(s.players[0], 480, 320, s.players[0].red); s.gifts = [{ kind, x: 480, y: 320, left: 5 }]; run(s, 0.02); };
test('every present does what it says', () => {
  const c = arena(); present(c, 'cushion'); charge(c, 300, 320); assert.ok(run(c, 0.6).some((e) => e.type === 'cushion')); assert.equal(c.hearts, C.hearts);
  const b = arena(); const far = bull(b, 800, 500); present(b, 'bell'); assert.equal(far.state, 'sleep'); run(b, C.nap + 0.2); assert.equal(far.state, 'roam');
  const near = (kind) => { const s = arena(); if (kind) present(s, kind); place(s.players[0], 480, 320 + 46 + 30); charge(s, 200, 320); return run(s, 0.9).find((e) => e.type === 'near').amount; };
  assert.ok(Math.abs(near('brush') - near() * 2) < 1);
  const d = arena(); present(d, 'decoy'); place(d.players[0], 60, 600);
  assert.equal(reddest(d, bull(d, 100, 100)).type, 'd'); assert.equal(reddest(d, bull(d, 100, 300, { kind: 'specs' })).type, 'p');
  charge(d, 250, 320, { target: { type: 'd', id: 0 } }); bull(d, 700, 320, { state: 'dizzy', st: -100 });
  const ev = run(d, 1.2); assert.ok(ev.some((e) => e.type === 'decoyHit')); assert.ok(ev.find((e) => e.type === 'crash').bait); assert.equal(d.decoy, null);
});

test('day rules change the herd and the paint, and an unknown one is harmless', () => {
  const kinds = (motto) => { const s = createGame({ seed: 5, motto }), k = {}; while (s.t < 60) { s.hearts = 3; s.over = false; step(s); for (const e of s.events) if (e.type === 'enter') k[e.kind] = (k[e.kind] || 0) + 1; } return k; };
  for (const [m, k] of [['rubber', 'rubber'], ['calves', 'calf'], ['giants', 'tank'], ['siesta', 'sleeper']]) { const c = kinds(m); assert.ok(c[k] >= Math.max(0, ...Object.entries(c).filter(([q]) => q !== k).map(([, v]) => v)), `${m} ${JSON.stringify(c)}`); }
  const s = arena('solo', { motto: 'rain' }); run(s, 2); assert.ok(s.players[0].red < 98); assert.equal(createGame({ motto: 'x' }).motto, 'plain');
});
