// Lets a bot play the real page through real pointer events. Paste in the console on localhost:
//   (await import('/bots/browser.js')).drive('planner')
import { BOTS } from './bots.js';
export function drive(names = 'planner', { type = 'mouse' } = {}) {
  const list = [].concat(names), bots = list.map((n) => BOTS[n](Math.random));
  const ids = [11, 12], down = [null, null];
  let last = -1, on = true;
  const send = (t, i, x, y) => document.getElementById('stage').dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: ids[i], pointerType: type, clientX: x, clientY: y }));
  const tick = () => {
    if (!on) return;
    requestAnimationFrame(tick);
    const g = window.matador.game, v = window.matador.view;
    if (!g || g.over || document.hidden || !document.body.classList.contains('playing') || g.tick === last) return;
    if (g.tick < last) down.fill(null);
    last = g.tick;
    bots.forEach((b, i) => {
      const p = g.players[i], o = b(g, i) || { mode: 'to', x: p.x, y: p.y };
      const x = o.mode === 'to' ? o.x : p.x + o.x * 60, y = o.mode === 'to' ? o.y : p.y + o.y * 60;
      if (type === 'mouse') { send('pointermove', i, v.x + x * v.scale, v.y + y * v.scale); return; }
      // Touch: steer relative to where the finger went down.
      if (!down[i]) {
        const sx = v.portrait ? innerWidth / 2 : innerWidth * (i ? 0.75 : 0.25), sy = v.portrait ? innerHeight * (i ? 0.25 : 0.75) : innerHeight / 2;
        down[i] = { x: sx, y: sy }; send('pointerdown', i, sx, sy); return;
      }
      const d = Math.hypot(x - p.x, y - p.y) || 1, k = Math.min(1, 70 / d);
      down[i].x += (x - p.x) * k * v.scale / 1.3 * 0.5; down[i].y += (y - p.y) * k * v.scale / 1.3 * 0.5;
      send('pointermove', i, down[i].x, down[i].y);
    });
  };
  tick();
  return () => { on = false; };
}
