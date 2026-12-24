import test from 'node:test';
import assert from 'node:assert/strict';
import { load, save } from '../public/js/store.js';

test('scores survive the session even when storage is blocked', () => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
  assert.equal(load('best.solo', 0), 0);
  save('best.solo', 12);
  assert.equal(load('best.solo', 0), 12);
});
