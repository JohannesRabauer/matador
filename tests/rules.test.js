import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, reddest, laneOf, difficulty, pot, C, DT, KINDS } from '../public/js/rules.js';
import { playBot } from '../bots/run.js';

/** A quiet arena: no spawns, no bucket, bulls exactly where the test puts them. */
function arena(mode = 'solo', opt = {}) {
  const s = createGame({ seed: 3, mode, ...opt });
  s.spawnIn = 1e9; s.bucketIn = 1e9; s.t = 20;
  return s;
}
function bull(s, x, y, o = {}) {
  const b = { id: s.nextId++, kind: 'toro', r: KINDS[o.kind || 'toro'].r, name: 'Paco', pigment: 0, x, y, px: x, py: y, vx: 0, vy: 0, a: 0, state: 'roam', st: 0, red: 0, own: s.players.map(() => 0), wx: x, wy: y, cool: 1e9, target: null, lane: null, speed: 0, went: 0, passes: null, dodged: null, wet: null, ...o };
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

test('a bored crowd throws tomatoes until you are red again', () => {
  const s = arena(); s.players[0].red = 0;
  const ev = run(s, C.boredAfter + 4);
  assert.ok(ev.some((e) => e.type === 'throw')); assert.ok(s.players[0].red > C.threshold);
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
  const q = arena('duel'); place(q.players[0], 480, 320); place(q.players[1], 60, 580);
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
  for (const [a, b] of [[20, 80], [80, 140], [140, 300]]) { assert.ok(at(a).speed < at(b).speed); assert.ok(at(a).aim > at(b).aim); assert.ok(at(a).count <= at(b).count); }
});
