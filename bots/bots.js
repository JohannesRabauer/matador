// Simple players of different skill, used by the tests and by `npm run tune`.
import { C, laneOf } from '../public/js/rules.js';

const hyp = Math.hypot;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Lanes a bot has noticed, i.e. older than its reaction time.
function threats(s, p, delay, width) {
  const out = [];
  for (const b of s.bulls) {
    if (!['aim', 'lock', 'charge'].includes(b.state)) { b.seenBy = 0; continue; }
    if (b.state === 'aim') continue;
    b.seenBy = (b.seenBy || 0) + 1;
    if (b.seenBy / 60 < delay) continue;
    for (const g of laneOf(s, b).segs) {
      const rx = p.x - g.x, ry = p.y - g.y;
      const along = rx * g.dx + ry * g.dy;
      if (along < -20 || along > g.len + 60) continue;
      const side = rx * -g.dy + ry * g.dx;
      if (Math.abs(side) < b.r + C.playerR + width) { out.push({ b, x: g.x, y: g.y, dx: g.dx, dy: g.dy, along, side }); break; }
    }
  }
  return out.sort((a, b) => a.along - b.along);
}

function dodge(s, p, th, margin) {
  let best = null;
  const t = th[0];
  const need = t.b.r + C.playerR + margin;
  for (const sg of [1, -1]) {
    const move = sg * need - t.side;
    const x = p.x - t.dy * move, y = p.y + t.dx * move;
    let cost = Math.abs(move);
    if (x < 16 || y < 16 || x > s.w - 16 || y > s.h - 16) cost += 400;
    for (const o of th.slice(1)) {
      const side = (x - o.x) * -o.dy + (y - o.y) * o.dx;
      if (Math.abs(side) < o.b.r + C.playerR + 6) cost += 250;
    }
    if (!best || cost < best.cost) best = { x, y, cost };
  }
  return { mode: 'to', x: best.x, y: best.y };
}

const toGift = (s, p) => {
  const g = [...s.gifts].sort((a, b) => hyp(a.x - p.x, a.y - p.y) - hyp(b.x - p.x, b.y - p.y))[0];
  return g && { mode: 'to', x: g.x, y: g.y };
};
const toBucket = (s) => s.bucket && { mode: 'to', x: s.bucket.x, y: s.bucket.y };

/** Sees lanes late, flees far, forgets things now and then. */
export function beginner(rand) {
  const m = { blind: 0, wob: 0, x: 0, y: 0 };
  return (s, i = 0) => {
    const p = s.players[i];
    if (rand() < 0.0055) m.blind = 0.7;
    m.blind -= 1 / 60;
    const th = m.blind > 0 ? [] : threats(s, p, 0.36, 26);
    if (th.length) return dodge(s, p, th, 34);
    if (p.red < 20 && toBucket(s)) return toBucket(s);
    if ((m.wob -= 1 / 60) < 0) { m.wob = 0.8 + rand() * 1.5; m.x = 60 + rand() * (s.w - 120); m.y = 60 + rand() * (s.h - 120); }
    const d = hyp(m.x - p.x, m.y - p.y) || 1;
    return { mode: 'dir', x: (m.x - p.x) / d * 0.5, y: (m.y - p.y) / d * 0.5 };
  };
}

/** Dodges tidily and fairly close, but never plans a crash. */
export function middling(rand) {
  let blind = 0;
  return (s, i = 0) => {
    const p = s.players[i];
    if (rand() < 0.0025) blind = 0.5;
    blind -= 1 / 60;
    const th = blind > 0 ? [] : threats(s, p, 0.24, 20);
    if (th.length) return dodge(s, p, th, 24);
    if (toGift(s, p)) return toGift(s, p);
    if (p.red < 25 && toBucket(s)) return toBucket(s);
    return { mode: 'to', x: p.x + (s.w / 2 - p.x) * 0.1, y: p.y + (s.h / 2 - p.y) * 0.1 };
  };
}

/** Dodges by a hair and stands so that another bull is behind it on the lane. */
export function planner(rand) {
  let blind = 0;
  return (s, i = 0) => {
    const p = s.players[i];
    if (rand() < 0.0005) blind = 0.4;
    blind -= 1 / 60;
    const th = blind > 0 ? [] : threats(s, p, 0.16, 14);
    if (th.length) return dodge(s, p, th, th.length > 1 ? 18 : 10);
    if (toGift(s, p)) return toGift(s, p);
    if (p.red < 40 && toBucket(s)) return toBucket(s);
    const aimer = s.bulls.filter((b) => b.state === 'aim' && b.target && b.target.type === 'p' && b.target.id === i)
      .sort((a, b) => b.st - a.st)[0] || s.bulls.filter((b) => b.state === 'roam').sort((a, b) => a.cool - b.cool)[0];
    if (aimer) {
      const mate = s.bulls.filter((b) => b !== aimer && b.state !== 'enter' && b.state !== 'leave' && b.state !== 'charge')
        .map((b) => {
          // Closest point on the line aimer -> mate, kept in front of the mate.
          const dx = b.x - aimer.x, dy = b.y - aimer.y, l = hyp(dx, dy) || 1;
          const u = clamp(((p.x - aimer.x) * dx + (p.y - aimer.y) * dy) / l, Math.max(170, l - 200), Math.max(170, l - 80));
          const x = aimer.x + dx / l * u, y = aimer.y + dy / l * u;
          return { x, y, ok: l > 250 && hyp(x - p.x, y - p.y) < 260, c: hyp(x - p.x, y - p.y) - (b.red + aimer.red) };
        }).filter((q) => q.ok).sort((a, b) => a.c - b.c)[0];
      if (mate) return { mode: 'to', x: clamp(mate.x, 60, s.w - 60), y: clamp(mate.y, 60, s.h - 60) };
    }
    return { mode: 'to', x: p.x + (s.w / 2 - p.x) * 0.1, y: p.y + (s.h / 2 - p.y) * 0.1 };
  };
}

// Dull strategies that must not pay.
export const idle = () => () => null;
export const circler = (rand, R = 170) => (s, i = 0) => {
  const p = s.players[i];
  const a = Math.atan2(p.y - s.h / 2, p.x - s.w / 2) + 0.35;
  return { mode: 'to', x: s.w / 2 + Math.cos(a) * R * 1.05, y: s.h / 2 + Math.sin(a) * R * 1.05 };
};
export const cornerer = () => (s) => ({ mode: 'to', x: 0, y: 0 });
/** Never fetches paint and gives every bull a very wide berth. */
export const coward = () => (s, i = 0) => {
  const p = s.players[i];
  const th = threats(s, p, 0.16, 110);
  if (th.length) return dodge(s, p, th, 105);
  let x = (s.w / 2 - p.x) * 0.01, y = (s.h / 2 - p.y) * 0.01;
  for (const b of s.bulls) { const dx = p.x - b.x, dy = p.y - b.y, d = hyp(dx, dy); if (d < 200) { x += dx / d; y += dy / d; } }
  return { mode: 'dir', x, y };
};

export const BOTS = { beginner, middling, planner, idle, circler, cornerer, coward };
