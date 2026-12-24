// Turns mouse, touch and keys into one instruction per matador.
import { C } from './rules.js';

const KEYS = {
  KeyW: [0, 0, -1], KeyS: [0, 0, 1], KeyA: [0, -1, 0], KeyD: [0, 1, 0],
  ArrowUp: [1, 0, -1], ArrowDown: [1, 0, 1], ArrowLeft: [1, -1, 0], ArrowRight: [1, 1, 0],
};
const LEASH = 95; // world units the finger may run ahead of the matador
const GAIN = 1.3;

export function createInput(surface, view) {
  const held = new Set();
  const drags = [null, null];
  let mouse = null, active = false, two = false, touched = false;

  const zone = (e) => (!two ? 0 : view.portrait ? (e.clientY > innerHeight / 2 ? 0 : 1) : (e.clientX < innerWidth / 2 ? 0 : 1));
  const blocked = (e) => e.target.closest && e.target.closest('button, a, .screen');

  addEventListener('keydown', (e) => {
    if (!active || !KEYS[e.code]) return;
    held.add(e.code); mouse = null;
    e.preventDefault();
  });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => { held.clear(); drags[0] = drags[1] = null; });

  addEventListener('pointerdown', (e) => {
    if (!active || blocked(e)) return;
    touched = e.pointerType !== 'mouse';
    if (e.pointerType === 'mouse' && !two) { mouse = { x: e.clientX, y: e.clientY }; return; }
    const i = zone(e);
    if (drags[i]) return;
    drags[i] = { id: e.pointerId, x: e.clientX, y: e.clientY, ax: null, ay: null, sx: e.clientX, sy: e.clientY };
  });
  addEventListener('pointermove', (e) => {
    if (!active) return;
    if (e.pointerType === 'mouse' && !two) {
      if (!held.size) mouse = { x: e.clientX, y: e.clientY };
      return;
    }
    for (const d of drags) if (d && d.id === e.pointerId) { d.x = e.clientX; d.y = e.clientY; }
  });
  const up = (e) => { for (let i = 0; i < 2; i++) if (drags[i] && drags[i].id === e.pointerId) drags[i] = null; };
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  for (const ev of ['touchmove', 'gesturestart']) document.addEventListener(ev, (e) => { if (active && e.cancelable) e.preventDefault(); }, { passive: false });
  addEventListener('contextmenu', (e) => { if (active) e.preventDefault(); });

  function dragTarget(d, p, s) {
    if (d.ax == null) { d.ax = p.x; d.ay = p.y; }
    const k = GAIN / view.scale;
    let x = d.ax + (d.x - d.sx) * k, y = d.ay + (d.y - d.sy) * k;
    // Keep the goal on a short leash, so turning the finger round works at once.
    const dx = x - p.x, dy = y - p.y, l = Math.hypot(dx, dy);
    let nx = x, ny = y;
    if (l > LEASH) { nx = p.x + dx / l * LEASH; ny = p.y + dy / l * LEASH; }
    nx = Math.max(C.playerR, Math.min(s.w - C.playerR, nx));
    ny = Math.max(C.playerR, Math.min(s.h - C.playerR, ny));
    d.ax += nx - x; d.ay += ny - y;
    return { mode: 'to', x: nx, y: ny };
  }

  return {
    get touch() { return touched; },
    start(isTwo) { active = true; two = isTwo; held.clear(); drags[0] = drags[1] = null; mouse = null; },
    stop() { active = false; held.clear(); drags[0] = drags[1] = null; },
    read(s) {
      return s.players.map((p, i) => {
        if (drags[i]) return dragTarget(drags[i], p, s);
        let x = 0, y = 0, any = false;
        for (const k of held) {
          const [who, kx, ky] = KEYS[k];
          if (two && who !== i) continue;
          x += kx; y += ky; any = true;
        }
        if (any) return { mode: 'dir', x: Math.sign(x), y: Math.sign(y) };
        if (!two && mouse) return { mode: 'to', x: (mouse.x - view.x) / view.scale, y: (mouse.y - view.y) / view.scale };
        return null;
      });
    },
  };
}
