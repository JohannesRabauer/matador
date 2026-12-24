import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, OUTFITS, MOTTOS } from '../public/js/rules.js';
import { GOALS, TWO_GOALS, UNLOCK, MOTTO_UNLOCK, WALL, daily, mottosFor, cleanDone, openGoals, unlocked, fulfilled, hang } from '../public/js/goals.js';

test('three goals are open at a time, none is met at the start', () => {
  assert.deepEqual(openGoals([]).map((g) => g.id), ['graze', 'lure', 'dip']);
  assert.equal(openGoals(['lure']).length, 3); assert.equal(openGoals(GOALS.map((g) => g.id)).length, 0);
  assert.deepEqual(fulfilled(GOALS, createGame()), []);
});
test('a goal is met by the run', () => {
  const s = createGame(); s.stats.near = 3; s.stats.lured = 1;
  assert.deepEqual(fulfilled(openGoals([]), s), ['graze', 'lure']);
});
test('outfits unlock step by step, all within reach', () => {
  assert.deepEqual(Object.keys(UNLOCK), Object.keys(OUTFITS)); assert.deepEqual(unlocked([]), ['classic']);
  assert.equal(unlocked(GOALS.map((g) => g.id)).length, Object.keys(OUTFITS).length);
});
test('broken storage does no harm', () => {
  for (const v of [null, 7, 'x', {}]) assert.deepEqual(cleanDone(v), []);
  assert.deepEqual(cleanDone(['lure', 'lure', 'gone']), ['lure']); assert.equal(hang('junk', { img: 'a', score: 1 }).wall.length, 1);
});
test('the wall keeps the best pictures', () => {
  let wall = []; for (let i = 1; i <= WALL + 3; i++) wall = hang(wall, { img: 'x', score: i }).wall;
  assert.equal(wall.length, WALL); assert.equal(wall.at(-1).score, 4); assert.equal(hang(wall, { img: 'x', score: 1 }).hung, false);
});

test('goals for two are open to two, and open up the day rules', () => {
  for (const mode of ['duel', 'coop']) assert.deepEqual(fulfilled(TWO_GOALS, createGame({ mode })), []);
  assert.deepEqual(Object.keys(MOTTO_UNLOCK), Object.keys(MOTTOS)); assert.deepEqual(mottosFor([]), ['plain', 'siesta']);
  assert.equal(mottosFor(TWO_GOALS.map((g) => g.id)).length, Object.keys(MOTTOS).length);
  const s = createGame({ mode: 'duel' }); s.players[0].score = 2000; assert.ok(!fulfilled(TWO_GOALS, s).includes('both')); s.players[1].score = 1500; assert.ok(fulfilled(TWO_GOALS, s).includes('both'));
});
test('the daily run is the same all day and different tomorrow', () => {
  const a = daily(new Date(2026, 11, 24, 0, 5)), b = daily(new Date(2026, 11, 24, 23, 55)), c = daily(new Date(2026, 11, 25, 9));
  assert.deepEqual(a, b); assert.equal(c.day, a.day + 1); assert.notEqual(a.motto, c.motto); assert.notEqual(a.seed, c.seed);
  for (let i = 1; i < 60; i++) assert.ok(MOTTOS[daily(new Date(2027, 0, i)).motto]);
});
