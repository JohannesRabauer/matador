import { createGame, step } from '../public/js/rules.js';
import { BOTS } from './bots.js';

export function seeded(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function playBot(name, seed, { mode = 'solo', portrait = false, max = 600 } = {}) {
  const s = createGame({ seed, mode, portrait });
  const names = Array.isArray(name) ? name : s.players.map(() => name);
  const bots = names.map((n, i) => BOTS[n](seeded(seed * 77 + i)));
  while (!s.over && s.t < max) step(s, bots.map((b, i) => b(s, i)));
  return s;
}

export const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];

export function sample(name, n, opt) {
  const runs = Array.from({ length: n }, (_, i) => playBot(name, 1000 + i * 31, opt));
  return {
    name: String(name), time: median(runs.map((r) => r.t)), maxTime: Math.max(...runs.map((r) => r.t)),
    p10: [...runs.map((r) => r.t)].sort((a, b) => a - b)[Math.floor(n / 10)],
    p90: [...runs.map((r) => r.t)].sort((a, b) => a - b)[Math.floor(n * 0.9)],
    score: median(runs.map((r) => r.score)),
    near: median(runs.map((r) => r.stats.near)), crashes: median(runs.map((r) => r.stats.crashes)),
    planned: runs.reduce((a, r) => a + r.stats.planned, 0) / Math.max(1, runs.reduce((a, r) => a + r.stats.crashes, 0)),
    lured: median(runs.map((r) => r.stats.lured)),
    chain: median(runs.map((r) => r.stats.bestChain)), runs,
  };
}
