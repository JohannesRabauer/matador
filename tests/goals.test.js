import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, OUTFITS } from '../public/js/rules.js';
import { GOALS, UNLOCK, WALL, cleanDone, openGoals, unlocked, fulfilled, hang } from '../public/js/goals.js';

test('three commissions are open at a time, none is met at the start', () => {
  assert.deepEqual(openGoals([]).map((g) => g.id), ['graze', 'lure', 'dip']);
  assert.equal(openGoals(['lure']).length, 3); assert.equal(openGoals(GOALS.map((g) => g.id)).length, 0);
  assert.deepEqual(fulfilled(GOALS, createGame()), []);
});
test('a commission is met by the run', () => {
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
