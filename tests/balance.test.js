import test from 'node:test';
import assert from 'node:assert/strict';
import { sample } from '../bots/run.js';

const N = 40, r = {};
const get = (name, max = 400) => (r[name] ||= sample(name, N, { max }));

test('a beginner lasts about 30 to 90 seconds', () => {
  const b = get('beginner');
  assert.ok(b.time > 30 && b.time < 90, `median ${b.time}`); assert.ok(b.crashes >= 3);
});
test('better play scores clearly more', () => {
  const [b, m, p] = ['beginner', 'middling', 'planner'].map((n) => get(n).score);
  assert.ok(m > b * 1.5, `${b} -> ${m}`); assert.ok(p > m * 1.2, `${m} -> ${p}`);
});
test('dull strategies die or earn little', () => {
  for (const n of ['idle', 'cornerer', 'circler']) { const q = get(n); assert.ok(q.maxTime < 150, `${n} ${q.maxTime}`); assert.ok(q.score < get('beginner').score / 3, `${n} ${q.score}`); }
  const c = get('coward'); assert.ok(c.maxTime < 400, `coward ${c.maxTime}`); assert.ok(c.score < get('planner').score * 0.4, `coward ${c.score}`);
  assert.ok(c.time < get('planner').time * 1.1, `coward ${c.time} planner ${get('planner').time}`);
});
