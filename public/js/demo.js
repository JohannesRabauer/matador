// Plays the arena behind the menu: dodges closely, fetches paint, looks alive.
import { C } from './rules.js';

export function demoMove(s) {
  const p = s.players[0];
  for (const b of s.bulls) {
    if ((b.state !== 'lock' && b.state !== 'charge') || !b.lane) continue;
    for (const g of b.lane.segs) {
      const along = (p.x - g.x) * g.dx + (p.y - g.y) * g.dy, side = (p.y - g.y) * g.dx - (p.x - g.x) * g.dy;
      const free = b.r + C.playerR + 12;
      if (along < -20 || along > g.len + 60 || Math.abs(side) > free) continue;
      const to = (q) => ({ x: p.x - g.dy * (q - side), y: p.y + g.dx * (q - side) }), near = side < 0 ? -1 : 1;
      const inside = (o) => o.x > 24 && o.y > 24 && o.x < s.w - 24 && o.y < s.h - 24;
      const a = to(near * free), o = inside(a) ? a : to(-near * free);
      return { mode: 'to', ...o };
    }
  }
  const go = (o) => ({ mode: 'to', x: o.x, y: o.y });
  if (s.gifts.length) return go(s.gifts[0]);
  if (p.red < 35 && s.bucket) return go(s.bucket);
  const q = s.t * 0.35;
  return go({ x: s.w / 2 + Math.cos(q) * s.w * 0.3, y: s.h / 2 + Math.sin(q * 1.3) * s.h * 0.28 });
}
