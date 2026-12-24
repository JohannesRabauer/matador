import { C, laneOf, reddest } from './rules.js';
import { INK, PAPER, RED, GOLD, PIGMENT, splatPath, drawBull, drawMatador, drawBucket, drawRose, drawGift, drawMark, drawFan, star, rng } from './shapes.js';

const TAU = Math.PI * 2;
const FONT = 'Rockwell,"Rockwell Nova","Roboto Slab","Noto Serif",Cambria,Georgia,serif';

export function createRenderer(canvas, view) {
  const ctx = canvas.getContext('2d');
  let shown = 45, fans = [], sprites = null, wave = null, parts = [], pops = [], shake = 0, cheer = 0, blots = new Map(), calm = false, fades = [], kick = null;

  function resize() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
    view.dpr = dpr;
    buildStands();
  }

  /** Every seat outside the ring gets somebody with a face. They are drawn once per mood and then only moved. */
  function buildStands() {
    const r = rng(77), { x, y, w, h } = view.box, sx = view.small ? 27 : 42, sy = sx * 0.84, R = sx * 0.34, rim = view.rim + 4;
    fans = [];
    for (let row = 0, py = -sy * 0.1; py < innerHeight + sy; row++, py += sy) for (let px = (row % 2) * sx / 2; px < innerWidth + sx; px += sx) {
      const fx = px + (r() - 0.5) * sx * 0.16, fy = py + (r() - 0.5) * sy * 0.12, look = Math.floor(r() * 12), a = r(), b = r();
      // Nobody sits where the ring would cut a face in half.
      if (fx > x - rim - R * 0.75 && fx < x + w + rim + R * 0.75 && fy > y - rim - R * 0.7 && fy < y + h + rim + R * 0.95) continue;
      fans.push({ x: fx, y: fy, look, a, b });
    }
    const S = Math.ceil(R * 3.4 * view.dpr);
    sprites = Array.from({ length: 12 }, (_, look) => [0, 1, 2].map((mood) => {
      const c = document.createElement('canvas'); c.width = c.height = S;
      const g = c.getContext('2d'); g.translate(S / 2, S * 0.47); g.scale(R * view.dpr, R * view.dpr); drawFan(g, look, mood);
      return c;
    }));
    fans.R = R; fans.S = S / view.dpr; fans.sy = sy;
  }

  function stands(s, t) {
    const R = fans.R, S = fans.S;
    ctx.fillStyle = '#d99a2c'; ctx.fillRect(0, 0, innerWidth, innerHeight);
    ctx.fillStyle = '#c98724'; for (let y = R * 1.05; y < innerHeight + R; y += fans.sy) ctx.fillRect(0, y, innerWidth, R * 0.42);
    // They follow whatever is most exciting: the crash just now, else the matador.
    const p = s.players[0], eye = wave || p, ex = view.x + eye.x * view.scale, ey = view.y + eye.y * view.scale;
    for (const f of fans) {
      const party = s.fiesta > 0, dx = ex - f.x, dy = ey - f.y, d = Math.hypot(dx, dy) || 1;
      // A crash runs through the stands as a wave from where it happened.
      const hit = wave ? Math.max(0, 1 - Math.abs(wave.t * 1500 - d) / 420) * wave.v : 0;
      const up = party || cheer > 0.25 + f.a * 0.9 || hit > 0.3 + f.a * 0.3, bored = !up && s.mood < 12 + f.a * 26;
      const hop = calm ? 0 : party ? Math.abs(Math.sin(t * 8 + f.b * 6)) * R * 0.5 : up ? Math.abs(Math.sin(t * 11 + f.b * 5)) * R * 0.55 : bored ? 0 : Math.sin(t * 1.6 + f.b * 6) * R * 0.05;
      const lean = calm || bored ? 0 : dx / d * R * 0.1, fx = f.x + lean, fy = f.y - hop;
      ctx.drawImage(sprites[f.look][up ? 2 : bored ? 0 : 1], fx - S / 2, fy - S * 0.47, S, S);
      const e = R * 0.1, lx = bored ? 0 : dx / d * R * 0.07, ly = bored ? R * 0.06 : dy / d * R * 0.07;
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(fx - R * 0.22 + lx, fy + ly - R * 0.02, e, 0, TAU); ctx.arc(fx + R * 0.22 + lx, fy + ly - R * 0.02, e, 0, TAU); ctx.fill();
    }
  }

  const add = (o) => { if (parts.length < 260) parts.push(o); };
  function spray(x, y, n, speed, color, a = null, spread = TAU) {
    if (calm) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) {
      const b = a == null ? Math.random() * TAU : a + (Math.random() - 0.5) * spread, v = speed * (0.3 + Math.random() * 0.9);
      add({ x, y, vx: Math.cos(b) * v, vy: Math.sin(b) * v, r: 2 + Math.random() * 6, life: 0.35 + Math.random() * 0.4, t: 0, color });
    }
  }
  function pop(x, y, text, size = 24, color = INK, life = 1) { pops.push({ x, y, text, size, color, life, t: 0 }); if (pops.length > 9) pops.shift(); }

  function text(str, x, y, size, color, align = 'center') {
    ctx.font = `900 ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.3; ctx.strokeStyle = PAPER; ctx.strokeText(str, x, y);
    ctx.fillStyle = color; ctx.fillText(str, x, y);
  }

  /** Paint gauge: a ring that fills up, with a notch where bulls start to care. */
  function gauge(x, y, r, red, dashed) {
    ctx.lineCap = 'butt';
    ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(247,236,210,.9)'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    const from = -Math.PI / 2;
    if (red > 0) { ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(x, y, r, from, from + TAU * red / 100); ctx.stroke();
      ctx.lineWidth = 4; ctx.strokeStyle = RED; ctx.beginPath(); ctx.arc(x, y, r, from + 0.03, from + Math.max(0.04, TAU * red / 100 - 0.03)); ctx.stroke(); }
    ctx.lineWidth = 1.6; ctx.strokeStyle = INK;
    if (dashed) ctx.setLineDash([5, 6]);
    ctx.beginPath(); ctx.arc(x, y, r + 4, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    const n = from + TAU * C.threshold / 100;
    ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x + Math.cos(n) * (r - 5), y + Math.sin(n) * (r - 5)); ctx.lineTo(x + Math.cos(n) * (r + 5), y + Math.sin(n) * (r + 5)); ctx.stroke();
  }

  function lane(s, b, t) {
    const L = b.state === 'charge' ? laneOf(s, b) : b.lane;
    if (!L) return;
    const solid = b.state !== 'aim', w = b.r;
    L.segs.forEach((g, i) => {
      const len = g.len + (g.wall ? b.r : 0), nose = i ? 0 : b.r * 1.7;
      ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(Math.atan2(g.dy, g.dx));
      if (!solid) {
        // Choosing: a thin dashed line that still follows its target.
        ctx.setLineDash([12, 10]); ctx.lineDashOffset = -t * 50; ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.lineCap = 'butt';
        ctx.beginPath(); ctx.moveTo(nose, 0); ctx.lineTo(len, 0); ctx.stroke(); ctx.setLineDash([]);
      } else {
        const q = 0.5 + 0.5 * Math.min(1, b.st / 0.12);
        ctx.fillStyle = `rgba(43,27,51,${b.state === 'lock' ? 0.17 * q : 0.1})`; ctx.fillRect(0, -w, len, w * 2);
        ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.lineCap = 'butt';
        ctx.beginPath(); ctx.moveTo(0, -w); ctx.lineTo(len, -w); ctx.moveTo(0, w); ctx.lineTo(len, w); ctx.stroke();
        ctx.save(); ctx.beginPath(); ctx.rect(nose, -w, Math.max(0, len - nose), w * 2); ctx.clip();
        ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(43,27,51,.42)'; ctx.lineJoin = 'miter';
        const off = calm ? 0 : (t * 170) % 58;
        for (let x = off; x < len + 30; x += 58) { ctx.beginPath(); ctx.moveTo(x - w * 0.45, -w * 0.62); ctx.lineTo(x, 0); ctx.lineTo(x - w * 0.45, w * 0.62); ctx.stroke(); }
        ctx.restore();
        if (b.target && b.target.type === 'p') {
          // Inside the dotted line a pass still counts.
          const z = w + s.zone + C.playerR;
          ctx.setLineDash([1, 11]); ctx.lineCap = 'round'; ctx.lineWidth = 4.5; ctx.strokeStyle = 'rgba(43,27,51,.62)';
          ctx.beginPath(); ctx.moveTo(i ? 0 : b.r, -z); ctx.lineTo(len, -z); ctx.moveTo(i ? 0 : b.r, z); ctx.lineTo(len, z); ctx.stroke(); ctx.setLineDash([]);
        }
      }
      ctx.restore();
    });
    if (L.hit) {
      const o = s.bulls.find((q) => q.id === L.hit.id);
      if (o) {
        const k = solid ? 1 : 0.75, a = calm ? 0 : t * 1.5;
        ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.fillStyle = solid ? GOLD : PAPER;
        star(ctx, o.x, o.y - o.r - 24, 17 * k, 7, 0.52, a); ctx.fill(); ctx.stroke();
        star(ctx, o.x, o.y, o.r * 1.75, 12, 0.86, -a); ctx.lineWidth = solid ? 4 : 2; ctx.stroke();
      }
    }
  }

  function target(x, y, r, t) {
    // Four brackets closing in: this one is the reddest thing in the arena.
    ctx.save(); ctx.translate(x, y); ctx.rotate(calm ? 0.78 : t * 0.9); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineCap = 'round';
    const q = r + (calm ? 0 : Math.sin(t * 5) * 2.5);
    for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.arc(0, 0, q, -0.32, 0.32); ctx.moveTo(q + 1, 0); ctx.lineTo(q - 9, 0); ctx.stroke(); }
    ctx.restore();
  }

  function draw(s, painting, alpha, now, dt, live = true) {
    const { x, y, scale, box } = view, t = now;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    cheer = Math.max(0, cheer - dt * 0.75);
    if (wave && (wave.t += dt) > 1.1) wave = null;
    stands(s, t);
    shake = Math.max(0, shake - dt * 34);
    ctx.save();
    if (!calm && shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    if (kick) {
      // A big crash pulls the whole ring towards it for a moment.
      kick.t += dt; const k = 1 - kick.t / 0.32;
      if (k <= 0) kick = null;
      else { const z = 1 + kick.v * k * k, cx = x + kick.x * scale, cy = y + kick.y * scale; ctx.translate(cx, cy); ctx.scale(z, z); ctx.translate(-cx, -cy); }
    }
    // Barrier
    const b = view.rim;
    ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(box.x - b - 3, box.y - b - 3, box.w + b * 2 + 6, box.h + b * 2 + 11, 9); ctx.fill();
    ctx.fillStyle = '#b8472f'; ctx.beginPath(); ctx.roundRect(box.x - b, box.y - b, box.w + b * 2, box.h + b * 2, 6); ctx.fill();
    // Planks: cream every other one, like a real barrier
    ctx.fillStyle = PAPER; ctx.save(); ctx.clip();
    const pl = view.small ? 30 : 46;
    for (let i = 0; i < box.w + b * 2; i += pl * 2) { ctx.fillRect(box.x - b + i, box.y - b, pl, b); ctx.fillRect(box.x - b + i, box.y + box.h, pl, b); }
    for (let i = pl; i < box.h; i += pl * 2) { ctx.fillRect(box.x - b, box.y + i, b, pl); ctx.fillRect(box.x + box.w, box.y + i, b, pl); }
    ctx.restore();
    ctx.fillStyle = INK; ctx.fillRect(box.x - 2, box.y - 2, box.w + 4, box.h + 4);
    ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h);
    ctx.save(); ctx.clip();
    ctx.translate(x, y); ctx.scale(scale, scale);
    painting.floor(ctx);
    world(s, alpha, t, dt, live);
    ctx.restore();
    ctx.translate(x, y); ctx.scale(scale, scale);
    overlay(s, t, dt);
    ctx.restore();
  }

  function world(s, alpha, t, dt) {
    for (const p of s.puddles) {
      if (!blots.has(p.id)) blots.set(p.id, splatPath(p.shape, 5));
      const k = Math.min(1, p.left / 1.5);
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.r * 1.08, p.r * 1.08);
      ctx.fillStyle = PIGMENT[p.pigment]; ctx.globalAlpha = 0.5; ctx.fill(blots.get(p.id)); ctx.globalAlpha = k; ctx.fillStyle = RED; ctx.fill(blots.get(p.id)); ctx.globalAlpha = 1;
      ctx.lineWidth = 2 / p.r; ctx.strokeStyle = INK; ctx.stroke(blots.get(p.id));
      ctx.fillStyle = `rgba(255,255,255,${0.75 * k})`; ctx.beginPath(); ctx.ellipse(-0.3, -0.38, 0.24, 0.09, -0.5, 0, TAU); ctx.ellipse(0.2, 0.3, 0.12, 0.05, -0.5, 0, TAU); ctx.fill();
      ctx.restore();
    }
    if (blots.size > 60) blots = new Map([...blots].filter(([id]) => s.puddles.some((p) => p.id === id)));

    const at = (o) => [o.px + (o.x - o.px) * alpha, o.py + (o.y - o.py) * alpha];
    if (!s.over) for (const b of s.bulls) if (b.state === 'aim' || b.state === 'lock' || b.state === 'charge') lane(s, b, t);
    if (s.bucket) {
      ctx.save(); ctx.translate(s.bucket.x, s.bucket.y);
      const need = s.players.some((p) => p.red < 30);
      if (need) { ctx.strokeStyle = INK; ctx.lineWidth = 3; const q = calm ? 0.4 : (t * 0.9) % 1; ctx.globalAlpha = 1 - q; ctx.beginPath(); ctx.arc(0, 0, 28 + q * 30, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
      drawBucket(ctx, t); ctx.restore();
    }
    for (const g of s.gifts) {
      const age = C.giftLife - g.left, k = calm ? 1 : Math.min(1, age / 0.18) * (1 + 0.3 * Math.max(0, 1 - age / 0.4));
      if (g.left < 2 && !calm && Math.sin(t * 16) < -0.4) continue;
      ctx.save(); ctx.translate(g.x, g.y); ctx.scale(k, k);
      ctx.fillStyle = 'rgba(43,27,51,.18)'; ctx.beginPath(); ctx.arc(3, 6, 33, 0, TAU); ctx.fill();
      ctx.fillStyle = PAPER; ctx.strokeStyle = INK; ctx.lineWidth = 3; star(ctx, 0, 0, 36, 14, 0.88, calm ? 0 : t * 0.4); ctx.fill(); ctx.stroke();
      drawGift(ctx, g.kind, calm ? 0 : t); if (g.label) text(g.label, Math.max(60 - g.x, Math.min(s.w - 60 - g.x, 0)), g.y > s.h - 90 ? -54 : 54, 23, INK); ctx.restore();
    }
    if (s.decoy) {
      ctx.save(); ctx.translate(s.decoy.x, s.decoy.y); ctx.fillStyle = 'rgba(43,27,51,.18)'; ctx.beginPath(); ctx.ellipse(4, 26, 24, 10, 0, 0, TAU); ctx.fill();
      ctx.rotate(calm ? 0 : Math.sin(t * 7) * 0.12); ctx.scale(1.35, 1.35); drawGift(ctx, 'decoy', calm ? 0 : t); ctx.restore();
    }
    if (s.rose) {
      const q = calm ? 0.5 : (t * 0.8) % 1;
      ctx.save(); ctx.translate(s.rose.x, s.rose.y); ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.globalAlpha = 1 - q; ctx.beginPath(); ctx.arc(0, 0, 24 + q * 26, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      if (s.rose.left > 2.5 || calm || Math.sin(t * 14) > -0.4) { ctx.rotate(calm ? 0 : Math.sin(t * 3) * 0.15); drawRose(ctx); }
      ctx.restore();
    }
    for (const m of s.tomatoes) {
      const k = m.t / C.tomatoFlight;
      ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.setLineDash([7, 6]); ctx.beginPath(); ctx.arc(m.x, m.y, C.tomatoR, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(43,27,51,.2)'; ctx.beginPath(); ctx.arc(m.x, m.y, C.tomatoR * k, 0, TAU); ctx.fill();
    }
    const hot = reddest(s, null);
    const nHot = hot && [...s.players.filter((p) => p.red >= C.threshold), ...s.bulls.filter((b) => b.red >= C.threshold)].length > 1;
    for (const b of s.bulls) {
      const [x, y] = at(b);
      if (b.red > 1 && b.state !== 'leave') gauge(x, y, b.r * 1.5 + 4, b.red);
    }
    for (const p of s.players) {
      if (p.fly > 0) continue;
      const [x, y] = at(p);
      gauge(x, y, 31, p.red, p.red < C.threshold);
    }
    if (hot && nHot) { const [x, y] = at(hot.o); target(x, y, hot.type === 'p' ? 45 : hot.o.r * 1.5 + 17, t); }

    for (const b of s.bulls) {
      const [x, y] = at(b);
      b.gait = (b.gait || 0) + Math.hypot(b.vx, b.vy) * dt * 0.055;
      ctx.save(); ctx.translate(x, y);
      ctx.fillStyle = 'rgba(43,27,51,.16)'; ctx.beginPath(); ctx.ellipse(3, 7, b.r * 1.35, b.r * 0.95, 0, 0, TAU); ctx.fill();
      ctx.rotate(b.a);
      if (b.state === 'charge') ctx.scale(1.1, 0.94);
      if (b.state === 'lock' && !calm) ctx.translate(-4 - Math.random() * 2, 0);
      drawBull(ctx, { r: b.r, red: b.red, pigment: b.pigment, gait: b.gait, state: b.state, t, kind: b.kind });
      ctx.restore();
      if (b.state === 'sleep') for (let i = 0; i < 3; i++) {
        const q = calm ? i / 3 : (t * 0.45 + i / 3) % 1;
        ctx.globalAlpha = calm ? 1 : Math.min(1, 3 * (1 - q)); text('z', x + 20 + q * 30, y - b.r - 4 - q * 34, 15 + q * 11, INK); ctx.globalAlpha = 1;
      }
      if (b.state === 'dizzy' || b.state === 'bonk') {
        ctx.fillStyle = GOLD; ctx.strokeStyle = INK; ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) { const q = t * (calm ? 1 : 4) + i * 2.09; star(ctx, x + Math.cos(b.a) * b.r + Math.cos(q) * b.r * 0.8, y + Math.sin(b.a) * b.r - 8 + Math.sin(q) * b.r * 0.4, 7, 5, 0.45, q); ctx.fill(); ctx.stroke(); }
      }
      if (b.state === 'charge' && Math.random() < 0.5) add({ x: x - Math.cos(b.a) * b.r * 1.5, y: y - Math.sin(b.a) * b.r * 1.5, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, r: 5 + Math.random() * 5, life: 0.35, t: 0, color: 'rgba(190,150,90,.6)' });
    }
    for (const p of s.players) {
      const [x, y] = at(p), v = Math.hypot(p.vx, p.vy);
      p.gait = (p.gait || 0) + v * dt * 0.06;
      p.look = p.look == null ? p.face : p.look + Math.atan2(Math.sin(p.face - p.look), Math.cos(p.face - p.look)) * Math.min(1, dt * 16);
      ctx.save(); ctx.translate(x, y);
      if (p.safe > 0) ctx.globalAlpha = 0.65;
      const f = p.fly > 0 ? 1 - p.fly / C.fly : 0;
      drawMatador(ctx, { who: p.i, outfit: s.outfit, red: p.red, face: p.look, gait: p.gait, speed: v > 340 ? 0 : v, t, spin: p.fly > 0 && !calm ? f * TAU * 2 : 0, lift: p.fly > 0 ? Math.sin(f * Math.PI) : 0 });
      ctx.restore();
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i]; q.t += dt;
      if (q.t > q.life) { parts.splice(i, 1); continue; }
      const f = Math.exp(-4 * dt); q.vx *= f; q.vy *= f; q.x += q.vx * dt; q.y += q.vy * dt;
      ctx.fillStyle = q.color; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * (1 - q.t / q.life), 0, TAU); ctx.fill();
    }
    for (let i = fades.length - 1; i >= 0; i--) {
      const q = fades[i]; q.t += dt; if (q.t > 0.45) { fades.splice(i, 1); continue; }
      const k = q.t / 0.45; ctx.globalAlpha = 1 - k; ctx.fillStyle = GOLD; ctx.strokeStyle = INK; ctx.lineWidth = 5;
      star(ctx, q.x, q.y, q.r * (0.6 + k * 0.5), 13, 0.62, q.a); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1;
    }
  }

  /** The mood of the stands: a face at each end, and a filled bar between them. */
  function mood(s, t, dt) {
    const w = 250, h = 13, x = s.w / 2 - w / 2, y = 11, fi = s.fiesta > 0;
    shown += ((fi ? s.fiesta / C.fiesta * 100 : s.mood) - shown) * Math.min(1, dt * 9);
    ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.globalAlpha = 0.94;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.fillStyle = PAPER; ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = fi ? '#e07f98' : s.mood < 20 ? '#8f7a8c' : GOLD; ctx.fillRect(x, y, w * shown / 100, h);
    ctx.fillStyle = 'rgba(43,27,51,.22)'; for (let i = 0; i < w * shown / 100; i += 14) { ctx.beginPath(); ctx.moveTo(x + i, y); ctx.lineTo(x + i + 5, y); ctx.lineTo(x + i - 1, y + h); ctx.lineTo(x + i - 6, y + h); ctx.fill(); }
    ctx.restore(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.stroke();
    for (const [fx, smile] of [[x - 17, -1], [x + w + 17, 1]]) {
      const on = smile > 0 ? fi || s.mood > 80 : !fi && s.mood < 20, k = on ? 1.25 : 1, hop = on && !calm ? Math.sin(t * 9) * 2 : 0;
      ctx.save(); ctx.translate(fx, y + h / 2 + hop); ctx.scale(k, k);
      ctx.fillStyle = on ? GOLD : PAPER; ctx.beginPath(); ctx.arc(0, 0, 11, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-3.7, -2.5, 1.7, 0, TAU); ctx.arc(3.7, -2.5, 1.7, 0, TAU); ctx.fill();
      ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); if (smile > 0) ctx.arc(0, 0.5, 5.5, 0.4, Math.PI - 0.4); else ctx.arc(0, 8, 5.5, Math.PI + 0.55, -0.55); ctx.stroke(); ctx.lineWidth = 2.6;
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (fi && !calm && Math.random() < 0.35) add({ x: Math.random() * s.w, y: -5, vx: (Math.random() - 0.5) * 90, vy: 500 + Math.random() * 500, r: 4 + Math.random() * 5, life: 1.3, t: 0, color: PIGMENT[Math.floor(Math.random() * 6)] });
  }

  function overlay(s, t, dt) {
    mood(s, t, dt);
    for (const m of s.tomatoes) {
      const k = m.t / C.tomatoFlight, x = m.fx + (m.x - m.fx) * k, y = m.fy + (m.y - m.fy) * k - Math.sin(k * Math.PI) * 90;
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 7); ctx.fillStyle = RED; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 12 + Math.sin(k * Math.PI) * 6, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#74873a'; star(ctx, 0, 0, 7, 5, 0.4); ctx.fill(); ctx.restore();
    }
    for (const p of s.players) {
      if (s.players.length > 1) { ctx.save(); ctx.translate(p.x + 34, p.y - 32); drawMark(ctx, p.i, 11); ctx.restore(); }
      const has = [p.cushion && 'cushion', p.big > 0 && (p.big > 2 || calm || Math.sin(t * 14) > -0.4) && 'brush'].filter(Boolean);
      has.forEach((k, i) => { ctx.save(); ctx.translate(p.x - 38, p.y - 30 + i * 32); ctx.scale(0.72, 0.72); drawGift(ctx, k, 0); ctx.restore(); });
    }
    for (let i = pops.length - 1; i >= 0; i--) {
      const q = pops[i]; q.t += dt;
      if (q.t > q.life) { pops.splice(i, 1); continue; }
      const k = q.t / q.life, g = calm ? 1 : Math.min(1, q.t / 0.09) * (1 + 0.25 * Math.max(0, 1 - q.t / 0.22));
      ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
      ctx.font = `900 ${q.size}px ${FONT}`;
      const half = ctx.measureText(q.text).width / 2 + 10;
      text(q.text, Math.max(half, Math.min(s.w - half, q.x)), Math.max(24, q.y - k * 34), q.size * g, q.color);
      ctx.globalAlpha = 1;
    }
  }

  return {
    resize, draw, pop, spray,
    burst(x, y, r) { fades.push({ x, y, r, t: 0, a: Math.random() }); },
    kick(x, y, v) { if (!calm) kick = { x, y, v, t: 0 }; },
    shake(v) { shake = Math.min(16, shake + v); }, cheer(v) { cheer = Math.min(1.2, cheer + v); },
    /** Something big happened here: heads turn, arms go up from there outwards. */
    wave(x, y, v) { wave = { x, y, v, t: 0 }; },
    reset() { parts = []; pops = []; fades = []; shake = cheer = 0; kick = wave = null; shown = 45; blots.clear(); },
    calm(v) { calm = v; },
  };
}
