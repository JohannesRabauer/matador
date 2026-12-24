// The floor is a canvas. Dry marks collect here during the run. Red accents go
// to a second layer that is only revealed at the end, because red on the floor
// always means wet paint while you play.
import { PIGMENT, PAPER, INK, RED, DARKRED, splatPath, rng } from './shapes.js';

const K = 1.5;
const make = (w, h) => {
  const c = document.createElement('canvas'); c.width = w * K; c.height = h * K;
  const x = c.getContext('2d'); x.scale(K, K); x.lineCap = 'round'; x.lineJoin = 'round';
  return [c, x];
};

export function createPainting(w, h, seed) {
  const r = rng(seed ^ 0x5bd1);
  const [paper, pc] = make(w, h);
  pc.fillStyle = PAPER; pc.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    pc.fillStyle = r() < 0.5 ? 'rgba(160,120,60,.07)' : 'rgba(255,255,255,.22)';
    if (r() < 0.5) pc.fillRect(r() * w, r() * h, 10 + r() * 26, 1); else pc.fillRect(r() * w, r() * h, 1, 10 + r() * 26);
  }
  const [dry, d] = make(w, h);
  const [reds, e] = make(w, h);

  const blob = (c, x, y, s, color, seed2, drops = 6) => {
    c.save(); c.translate(x, y); c.rotate(r() * 6.3); c.scale(s, s); c.fillStyle = color; c.fill(splatPath(seed2, drops)); c.restore();
  };
  const spatter = (c, x, y, a, spread, n, reach, color) => {
    c.fillStyle = color; c.strokeStyle = color;
    for (let i = 0; i < n; i++) {
      const b = a + (r() - 0.5) * spread, q = reach * (0.25 + r() * r() * 1.1), z = 1.5 + r() * 6;
      const px = x + Math.cos(b) * q, py = y + Math.sin(b) * q;
      if (r() < 0.45) { c.lineWidth = z * 0.8; c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(b) * z * 5, py + Math.sin(b) * z * 5); c.stroke(); }
      c.beginPath(); c.arc(px, py, z, 0, 7); c.fill();
    }
  };

  return {
    w, h,
    /** Hooves drag pigment along a charge like a wide, dry brush. */
    stroke(b) {
      const nx = -Math.sin(b.a), ny = Math.cos(b.a), rr = rng(b.id * 131 + Math.floor(b.went / 90));
      d.strokeStyle = PIGMENT[b.pigment];
      for (let i = 0; i < 7; i++) {
        const o = (rr() - 0.5) * b.r * 1.7, gap = rr();
        if (gap < 0.25) continue;
        d.globalAlpha = 0.25 + rr() * 0.5; d.lineWidth = 1 + rr() * 5;
        d.beginPath(); d.moveTo(b.px + nx * o, b.py + ny * o); d.lineTo(b.x + nx * o, b.y + ny * o); d.stroke();
      }
      d.globalAlpha = 1;
      if (b.red > 15 && r() < 0.35) { e.fillStyle = RED; e.beginPath(); e.arc(b.x + (r() - 0.5) * b.r * 2, b.y + (r() - 0.5) * b.r * 2, 1 + r() * b.red * 0.07, 0, 7); e.fill(); }
    },
    drip(p) { if (p.red > 15 && r() < 0.05) { e.fillStyle = RED; e.beginPath(); e.arc(p.x + r() * 16 - 8, p.y + r() * 16 - 8, 1.5 + r() * 3, 0, 7); e.fill(); } },
    dryBlob(ev) {
      blob(d, ev.x, ev.y, ev.r * 1.05, PIGMENT[ev.pigment], ev.shape);
      if (r() < 0.6) blob(e, ev.x + r() * 12, ev.y + r() * 12, ev.r * (0.35 + r() * 0.4), r() < 0.5 ? RED : DARKRED, r());
    },
    crash(ev) {
      const reach = 70 + Math.min(170, ev.paint * 1.1);
      ev.pigments.forEach((p, i) => { spatter(d, ev.x, ev.y, ev.a + i * Math.PI, 3.2, 22, reach, PIGMENT[p]); });
      if (ev.paint > 5) { spatter(e, ev.x, ev.y, ev.a, 5, 10 + ev.paint * 0.25, reach * 1.15, RED); blob(e, ev.x, ev.y, 14 + ev.paint * 0.2, RED, r()); }
      e.strokeStyle = INK; e.lineWidth = 3;
      for (let i = 0; i < 5; i++) { const b = ev.a + (r() - 0.5) * 5, q = reach * 0.5; e.beginPath(); e.moveTo(ev.x + Math.cos(b) * 18, ev.y + Math.sin(b) * 18); e.quadraticCurveTo(ev.x + Math.cos(b + 0.4) * q, ev.y + Math.sin(b + 0.4) * q, ev.x + Math.cos(b) * q * 1.5, ev.y + Math.sin(b) * q * 1.5); e.stroke(); }
    },
    /** Being hit leaves a full-body print. */
    print(x, y, who) {
      d.save(); d.translate(x, y); d.rotate(r() * 6.3); d.strokeStyle = INK; d.fillStyle = INK; d.lineWidth = 9;
      d.beginPath(); d.arc(0, -20, 8, 0, 7); d.fill();
      d.beginPath(); d.moveTo(0, -12); d.lineTo(0, 10); d.moveTo(-20, -14 + r() * 12); d.lineTo(0, -5); d.lineTo(20, -16 + r() * 12); d.moveTo(-13, 30); d.lineTo(0, 10); d.lineTo(14, 28); d.stroke();
      if (who === 1) { d.beginPath(); d.arc(0, -20, 14, 0, 7); d.lineWidth = 3; d.stroke(); }
      d.restore();
    },
    floor(ctx) { ctx.drawImage(paper, 0, 0, w, h); ctx.globalAlpha = 0.2; ctx.drawImage(dry, 0, 0, w, h); ctx.globalAlpha = 1; },
    finish() {
      const [c, x] = make(w, h);
      x.drawImage(paper, 0, 0, w, h); x.drawImage(dry, 0, 0, w, h); x.drawImage(reds, 0, 0, w, h);
      return c;
    },
  };
}
