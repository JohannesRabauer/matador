// Prints how each bot fares. One child process per row keeps it quick.
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { sample } from './run.js';
import { BOTS } from './bots.js';

const [n = '80', name, mode = 'solo'] = process.argv.slice(2);
if (name) {
  const { runs, ...o } = sample(name, Number(n), { mode, max: 400 });
  for (const k in o) if (typeof o[k] === 'number') o[k] = Math.round(o[k] * 100) / 100;
  if (mode === 'duel') o.score = runs.length && Math.round(runs.reduce((a, r) => a + r.players[0].score + r.players[1].score, 0) / runs.length);
  console.log(JSON.stringify({ mode, ...o }));
} else {
  const jobs = Object.keys(BOTS).map((b) => [b, 'solo']);
  for (const b of ['beginner', 'planner']) for (const m of ['coop', 'duel']) jobs.push([b, m]);
  const rows = [];
  const work = async () => {
    for (let j; (j = jobs.shift());) rows.push(await new Promise((ok) => {
      const c = spawn(process.execPath, [fileURLToPath(import.meta.url), n, ...j]);
      let out = '';
      c.stdout.on('data', (d) => { out += d; });
      c.stderr.pipe(process.stderr);
      c.on('close', () => ok(out ? JSON.parse(out) : { name: j[0], mode: j[1], failed: true }));
    }));
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(4, cpus().length >> 1)) }, work));
  console.table(rows.sort((a, b) => (b.mode === 'solo') - (a.mode === 'solo') || a.mode.localeCompare(b.mode)));
}
