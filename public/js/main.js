import { createGame, step, pot, sceneOf, DT, C, CAST } from './rules.js';
import { GOALS, TWO_GOALS, UNLOCK, MOTTO_UNLOCK, mottosFor, daily, cleanDone, openGoals, unlocked, fulfilled, hang } from './goals.js';
import { t, tn, num, quote, setLang, getLang, paintingTitle } from './i18n.js';
import * as series from './series.js';
import { load, save } from './store.js';
import { createInput } from './input.js';
import { createPainting } from './painting.js';
import { createRenderer } from './render.js';
import { demoMove } from './demo.js';
import { drawBull, drawMatador, drawBucket, drawGift, star, RED, GOLD, PAPER, INK, PIGMENT } from './shapes.js';
import * as audio from './audio.js';

const { ICONS } = series;
const $ = (id) => document.getElementById(id);
const view = { x: 0, y: 0, scale: 1, portrait: false, box: { x: 0, y: 0, w: 1, h: 1 }, rim: 8, dpr: 1, small: false };
const stage = $('stage'), hud = $('hud'), hint = $('hint');
const render = createRenderer(stage, view);
const input = createInput(stage, view);
const calmQ = matchMedia('(prefers-reduced-motion: reduce)');
const coarse = matchMedia('(pointer: coarse)');
const SCREENS = ['menu', 'two', 'daily', 'help', 'goals', 'pause', 'end'];
let game = null, painting = null, mode = 'solo', phase = 'menu', card = 'menu', acc = 0, last = 0, freeze = 0, picture = null, result = null, endAt = 0;
let muted = series.getMuted(load('muted', false)), learned = load('learned', false), today = null; // today: set while a daily run is on
let open = [], fresh = [], slow = 0;
const done = { solo: cleanDone(load('goals', [])), two: cleanDone(load('goals2', []), TWO_GOALS) };
let outfit = unlocked(done.solo).includes(load('outfit', 'classic')) ? load('outfit', 'classic') : 'classic';
let twoKind = load('two', 'duel') === 'coop' ? 'coop' : 'duel', motto = mottosFor(done.two).includes(load('motto', 'plain')) ? load('motto', 'plain') : 'plain';
const side = () => (mode === 'solo' ? 'solo' : 'two');
const fitKey = (id) => (id === 'classic' ? 'best.solo' : `best.solo.${id}`);
const bestKey = () => (mode === 'solo' ? fitKey(game.outfit) : `best.${mode}${game.motto === 'plain' ? '' : '.' + game.motto}`);
const dayBest = (d) => { const v = load('daily', null); return v && v.day === d.day && v.best > 0 ? v.best : 0; };
// Behind the menu the bulls run without a sound.
const sfx = new Proxy({}, { get: (_, k) => (...a) => { if (phase !== 'menu') audio.sfx[k](...a); } });

/* ---------- Layout ---------- */

function insets() {
  const s = getComputedStyle(document.documentElement);
  const probe = insets.el || (insets.el = Object.assign(document.createElement('div'), { style: 'position:fixed;visibility:hidden;padding:var(--st) var(--sr) var(--sb) var(--sl)' }));
  if (!probe.isConnected) document.body.append(probe);
  const p = getComputedStyle(probe);
  return { t: parseFloat(p.paddingTop) || 0, r: parseFloat(p.paddingRight) || 0, b: parseFloat(p.paddingBottom) || 0, l: parseFloat(p.paddingLeft) || 0, s };
}

/** Room for the arena: score and buttons above, one hint below. Low windows put both beside it. */
function room() {
  const W = innerWidth, H = innerHeight, i = insets(), two = mode !== 'solo' && phase !== 'menu', port = H > W, low = !port && H < 520;
  view.portrait = port; view.small = Math.min(W, H) < 500; view.rim = view.small ? 6 : 12;
  const m = view.rim + 5;
  if (low) return { W, H, i, two, low, l: i.l + 134, r: i.r + 134, top: i.t + m, bot: i.b + m + 4 };
  const gap = view.small ? 0 : 26;
  return { W, H, i, two, low, l: i.l + m + gap, r: i.r + m + gap, top: i.t + 62 + m, bot: i.b + m + (two && port ? 64 : view.small ? 78 : 62) };
}
const roomAspect = () => { const q = room(); return (q.W - q.l - q.r) / (q.H - q.top - q.bot); };

function layout() {
  const q = room(), { W, H, i, two, low } = q, gw = game ? game.w : C.long, gh = game ? game.h : C.short;
  const scale = Math.min((W - q.l - q.r) / gw, (H - q.top - q.bot) / gh), w = gw * scale, h = gh * scale;
  view.scale = scale;
  view.x = q.l + (W - q.l - q.r - w) / 2;
  view.y = q.top + (H - q.top - q.bot - h) / 2;
  view.box = { x: view.x, y: view.y, w, h };
  render.resize();
  const A = $('plateA'), B = $('plateB'), D = $('btns'), by = view.y + h + view.rim, top = 8 + i.t;
  const put = (el, o) => { el.style.cssText = Object.entries(o).map(([k, v]) => `${k}:${v}px`).join(';'); };
  hud.classList.toggle('portrait', view.portrait);
  for (const p of [A, B]) p.classList.toggle('col', low);
  B.classList.toggle('flip', two && view.portrait && coarse.matches);
  B.hidden = !two;
  put(D, { right: 8 + i.r, top });
  if (low) {
    const cw = 116;
    put(A, { left: 6 + i.l, top, width: cw });
    put(B, { right: 6 + i.r, top: top + 60, width: cw });
    put(hint, { right: 6 + i.r, width: cw, top: top + 60, bottom: 8 + i.b });
  } else if (two && view.portrait) {
    put(A, { left: 8 + i.l, top: by + 10 });
    put(B, { left: 8 + i.l, top });
  } else {
    put(A, { left: 8 + i.l, top }); put(B, { right: 124 + i.r, top });
    put(hint, { left: 0, right: 0, top: by + 8, height: Math.max(48, Math.min(H - by - 12 - i.b, 88)) });
  }
  hint.classList.toggle('col', low); hint.classList.toggle('tight', view.small && !low);
}

/* ---------- HUD ---------- */

const HEART = '<svg viewBox="0 0 24 24" class="CLS" aria-hidden="true"><path d="M12 21C5 15 2 11.500 2.500 7.500 3 3.500 8.500 2 12 7c3.500-5 9-3.500 9.500.5C22 11.500 19 15 12 21z"/></svg>';
const DROP = '<svg viewBox="0 0 17 21" aria-hidden="true"><path d="M8.500 2C11 7 15 10 15 13.500a6.500 6 0 0 1-13 0C2 10 6 7 8.500 2z" fill="#d3202f" stroke="#2b1b33" stroke-width="2.600" stroke-linejoin="round"/></svg>';
let hudCache = {};

function buildHud() {
  const two = mode !== 'solo', wide = innerWidth >= 390 || !view.portrait;
  const cell = (i) => `${two ? ICONS['player' + (i + 1)] : ''}<span class="gs-score" data-v="s${i}" role="img"></span>`;
  const third = mode === 'duel' ? '<span class="clock" data-v="time" role="img"></span>' : '<div class="hearts" data-v="hearts" role="img"></div>';
  const mult = view.portrait ? '' : '<span class="mult" data-v="mult"></span>';
  const potCell = !two && wide ? `<span class="pot" data-v="pot" role="img"></span>` : '';
  $('plateA').innerHTML = cell(0) + third + potCell + mult;
  $('plateB').innerHTML = two ? cell(1) + (view.portrait ? third : '') : '';
  hudCache = {};
  updateHud(); paintMute();
}

function updateHud() {
  const duel = mode === 'duel', left = Math.max(0, Math.ceil(C.duelTime - game.t));
  const v = {
    s0: num(duel ? game.players[0].score : game.score), s1: num(duel ? game.players[1].score : game.score),
    pot: num(pot(game)), time: String(left), hearts: game.hearts,
    mult: game.chain.left > 0 && game.chain.n > 1 ? t('chain', { n: game.chain.n }) : '',
  };
  for (const k in v) {
    if (hudCache[k] === v[k]) continue;
    hudCache[k] = v[k];
    for (const el of hud.querySelectorAll(`[data-v="${k}"]`)) {
      if (k === 'hearts') {
        el.innerHTML = Array.from({ length: game.maxHearts }, (_, i) => HEART.replace('CLS', i < v.hearts ? '' : 'off')).join('');
        el.setAttribute('aria-label', t('hearts', { n: v.hearts }));
      } else if (k === 'pot') { el.innerHTML = DROP; el.append(v[k]); el.setAttribute('aria-label', t('pot', { n: v[k] })); }
      else {
        el.textContent = v[k];
        if (k === 'mult') el.classList.toggle('off', !v[k]); else el.setAttribute('aria-label', `${t(k === 'time' ? 'time' : 'score')}: ${v[k]}`);
        if (k === 'time') el.classList.toggle('late', left <= 10);
      }
    }
  }
}

/* ---------- Hints: the first run is the lesson ---------- */

const teach = { seen: {}, until: 0, prio: 0, now: 0, key: '' };
function say(key, vars, prio = 1, len = 3.6, times = 1) {
  if (mode !== 'solo' || phase !== 'play') return;
  if ((teach.seen[key] || 0) >= times) return;
  if (teach.now < teach.until && (prio < teach.prio || key === teach.key)) return;
  teach.seen[key] = (teach.seen[key] || 0) + 1;
  teach.until = teach.now + len; teach.prio = prio; teach.key = key;
  const s = document.createElement('span'); s.className = 'gs-hint'; s.textContent = t(key, vars); hint.replaceChildren(s);
}
function clearHint() { hint.textContent = ''; teach.until = 0; teach.prio = 0; teach.key = ''; }

/** Hints that follow from the moment, not from an event. */
function coach(dt) {
  teach.now += dt;
  const p = game.players[0], first = teach.key === 'hintMoveTouch' || teach.key === 'hintMoveMouse';
  // Read, walk, and only then the next thing.
  if (first && p.walked > 60 && teach.now > 3) clearHint();
  if (teach.until && teach.now > teach.until) clearHint();
  if (!learned && p.walked > 60 && teach.now > 3 && game.bulls.some((b) => b.state === 'aim' && b.target?.type === 'p')) say('hintAim', { name: game.bulls.find((b) => b.state === 'aim' && b.target?.type === 'p').name }, 2, 2.6, 2);
  // An introduction waits for its turn instead of getting lost behind another hint.
  if (teach.next && (!teach.until || teach.prio < 5)) { say(teach.next, {}, 5, 4.2); teach.next = null; }
  if (p.red < C.threshold && p.fly <= 0) say('hintClean', {}, 2, 3.4, learned ? 1 : 3);
  if (game.t > 24 && game.mood < 45 && game.fiesta <= 0) say('hintMood', {}, 2, 4.5);
}

/* ---------- Goals during a run ---------- */

function checkGoals() {
  const mine = done[side()];
  for (const id of open.length ? fulfilled(open, game) : []) {
    open = open.filter((g) => g.id !== id);
    if (mine.includes(id)) continue;
    mine.push(id); fresh.push(id); save(mode === 'solo' ? 'goals' : 'goals2', mine);
    sfx.goal(); render.pop(game.w / 2, 62, `✓ ${t('popGoal')}`, 26, '#2f7a4f', 2);
  }
}

/* ---------- Events from the rules ---------- */

const edge = (o) => [Math.max(90, Math.min(game.w - 90, o.x)), Math.max(60, Math.min(game.h - 40, o.y))];

const nameOf = (id) => (game.bulls.find((b) => b.id === id) || {}).name || '';

function handle(ev) {
  switch (ev.type) {
    case 'aim': sfx.aim(); break;
    case 'lock': {
      sfx.lock();
      if (learned || ev.target.type !== 'p') break;
      const b = game.bulls.find((q) => q.id === ev.id);
      if (b.lane && b.lane.hit && teach.seen.hintNear) say('hintStar', {}, 4, 3.4, 2); else say('hintLock', {}, 3, 1.8, 3);
      break;
    }
    case 'charge': sfx.charge(); break;
    case 'enter':
      if (ev.first && ev.kind !== 'toro') {
        const [x, y] = edge(ev);
        render.pop(x, y, t('kind_' + ev.kind), 27, INK, 2);
        if (ev.kind !== 'sleeper') { sfx.enter(); teach.next = 'new_' + ev.kind; }
      }
      break;
    case 'scene': if (!ev.kind && ev.n === CAST.length) { sfx.enter(); render.pop(game.w / 2, game.h * 0.35, t('encore'), 32, INK, 2); } break;
    case 'near': {
      sfx.near(ev.tier); render.cheer(0.4 + ev.tier * 0.3);
      render.spray(ev.x, ev.y, 7 + ev.amount * 0.4, 260, RED);
      render.pop(ev.x, ev.y - 44, t('popNear' + ev.tier), 25 + ev.tier * 6);
      // He is about to run into somebody, and that was you: hold your breath.
      if (ev.set != null) { slow = calmQ.matches ? 0 : 0.34; sfx.hold(); }
      if (!learned) {
        const b = game.bulls.find((q) => q.id === ev.bull);
        const mates = game.bulls.length > 1;
        if (mates && b.red >= C.threshold && teach.seen.hintNear && b.red > game.players[0].red) say('hintHunted', { name: b.name }, 4, 3.8, 2); else say('hintNear', { name: b.name }, 4, 3.6);
      }
      break;
    }
    case 'wide': render.pop(ev.x, ev.y - 40, t('popWide'), 19, '#6b5668', 0.8); if (!learned) say('hintWide', {}, 3, 2.8, 2); break;
    case 'crash': {
      const force = Math.min(1, ev.points / 500);
      slow = 0;
      sfx.crash(ev.n); if (ev.big) sfx.boom();
      render.shake(ev.planned ? 7 + force * 9 : 4); render.cheer(ev.planned ? 0.5 + force * 0.5 : 0.2); if (ev.planned) render.wave(ev.x, ev.y, 0.8 + force * 0.4);
      freeze = calmQ.matches ? 0 : ev.planned ? 0.08 + force * 0.11 : 0.02;
      if (ev.planned) render.kick(ev.x, ev.y, 0.02 + force * 0.04);
      render.burst(ev.x, ev.y, (ev.planned ? 65 : 38) + force * 70);
      render.spray(ev.x, ev.y, 10 + ev.paint * 0.3, 420 + force * 250, RED); ev.pigments.forEach((p) => render.spray(ev.x, ev.y, ev.planned ? 14 : 6, 330 + force * 250, PIGMENT[p]));
      painting.crash(ev);
      render.pop(ev.x, ev.y - 30, `+${num(ev.points)}`, ev.planned ? 30 + force * 34 : 20, INK, 1.4);
      render.pop(ev.x, ev.y + 12, ev.planned ? `${t(ev.duet ? 'popDuet' : ev.bait ? 'popBait' : ev.lured ? 'popLure' : 'popHunt')} ×${ev.mult * (ev.fiesta ? 2 : 1) * (game.fit.points || 1)}` : t('popLucky'), ev.planned ? 24 + force * 8 : 17, ev.planned ? '#a81624' : '#6b5668', 1.4);
      if (!learned) { if (ev.planned) say('hintCrash', {}, 5, 3.6); else if (ev.atPlayer && teach.seen.hintCrash) say('hintLucky', {}, 5, 4.5); }
      if (mode === 'solo' && ev.planned && ev.lured && !learned) { learned = true; save('learned', true); }
      break;
    }
    case 'bounce': sfx.boing(); render.pop(ev.x, ev.y, t('popBounce'), 24); break;
    case 'fiesta': sfx.fiesta(); render.cheer(1.2); for (const p of game.players) render.spray(p.x, p.y, 26, 380, RED); render.pop(game.w / 2, game.h * (game.players[0].y > game.h / 2 ? 0.24 : 0.74), t('popFiesta'), 54, '#a81624', 2); say('hintFiesta', {}, 6, 4); break;
    case 'rose': sfx.rose(); render.pop(ev.x, ev.y - 40, ev.heal ? t('popHeart') : `+${ev.points}`, 28, '#a81624', 1.4); break;
    case 'gate': sfx.gate(); say('hintGate', {}, 5, 3.6); break;
    case 'chain': sfx.chain(ev.n); render.pop(game.w / 2, game.h * 0.3, t('popChain', { n: ev.n }), 32, INK, 1.4); render.cheer(1); break;
    case 'bonk': sfx.bonk(); render.shake(5); render.spray(ev.x, ev.y, 6, 200, 'rgba(160,110,50,.8)'); break;
    case 'hit':
      slow = 0;
      sfx.hit(); render.shake(9); render.spray(ev.x, ev.y, 22, 330, RED); freeze = calmQ.matches ? 0 : 0.07;
      say({ still: 'hitStill', lane: 'hitLane', crossfire: 'hitCrossfire' }[ev.why], { name: ev.name }, 6, 3, 99);
      if (mode === 'duel') { const o = game.players[1 - ev.player]; render.pop(o.x, o.y - 44, `+${C.duelPenalty}`, 26); }
      break;
    case 'land': sfx.land(); render.shake(4); painting.print(ev.x, ev.y, game.players.length > 1 && Math.hypot(game.players[1].x - ev.x, game.players[1].y - ev.y) < 5 ? 1 : 0); break;
    case 'dry': painting.dryBlob(ev); break;
    case 'dip': sfx.dip(); render.spray(ev.x, ev.y, 14, 220, RED); render.pop(ev.x, ev.y - 40, t('popRed'), 24, '#a81624'); break;
    case 'spill': sfx.splat(); sfx.bonk(); render.spray(ev.x, ev.y, 18, 300, RED); say('hintSpill', { name: nameOf(ev.id) }, 3, 3, learned ? 1 : 2); break;
    case 'splash': sfx.splat(); render.spray(ev.x, ev.y, 9, 280, RED, ev.a, 1.6); break;
    case 'throw': sfx.boo(); say('hintTomato', {}, 4, 3.4, 2); break;
    case 'tomato': sfx.splat(); render.spray(ev.x, ev.y, 9, 190, RED); if (ev.player != null) render.pop(ev.x, ev.y - 36, t('popTomato'), 22, '#a81624'); break;
    case 'gifts': sfx.enter(); for (const g of game.gifts) g.label = t('gift_' + g.kind); say('hintGift', {}, 5, 3.4, learned ? 1 : 2); break;
    case 'gift':
      if (ev.kind === 'bell') sfx.bell(); else sfx.rose();
      render.pop(ev.x, ev.y - 44, `${t('gift_' + ev.kind)}!`, 30, INK, 1.3); render.burst(ev.x, ev.y, 42); render.cheer(0.5);
      say('got_' + ev.kind, {}, 5, 3.6, 2); break;
    case 'decoyHit': sfx.splat(); sfx.boing(); render.shake(6); render.burst(ev.x, ev.y, 60); render.spray(ev.x, ev.y, 26, 360, RED); render.spray(ev.x, ev.y, 12, 300, GOLD); break;
    case 'decoyGone': render.spray(ev.x, ev.y, 10, 160, GOLD); break;
    case 'cushion': slow = 0; sfx.boing(); render.shake(5); render.burst(ev.x, ev.y, 46); render.spray(ev.x, ev.y, 18, 260, PAPER); render.pop(ev.x, ev.y - 44, t('popCushion'), 28); break;
    case 'brush': sfx.splat(); render.spray(ev.x, ev.y, 12, 200, RED); render.pop(ev.x, ev.y - 40, t('popBrush'), 24, '#a81624'); break;
    case 'over': if (phase === 'play') finish(ev); break;
  }
}

/* ---------- Flow ---------- */

function show(id) {
  for (const s of SCREENS) $(s).hidden = s !== id;
  if (id) { card = id; $(id).firstElementChild.scrollTop = 0; }
  hud.hidden = !['play', 'pause', 'over'].includes(phase);
  document.body.classList.toggle('playing', phase === 'play');
}

function start(seed, options) {
  game = createGame({ seed, mode, aspect: roomAspect(), ...options });
  painting = createPainting(game.w, game.h, seed);
  render.reset(); acc = freeze = slow = endAt = 0; result = null; fresh = [];
  teach.seen = {}; teach.now = 0; teach.next = null; clearHint(); layout();
}

const randomSeed = () => { const q = new URLSearchParams(location.search).get('seed'); return q ? Number(q) | 0 : (Math.random() * 2 ** 31) | 0; };

function begin(m = mode, day = today) {
  mode = m; today = m === 'solo' ? day : null; phase = 'play';
  audio.unlock();
  start(today ? today.seed : randomSeed(), today ? { motto: today.motto } : mode === 'solo' ? { outfit } : { motto });
  open = mode === 'solo' ? openGoals(done.solo) : openGoals(done.two, TWO_GOALS);
  input.start(mode !== 'solo');
  show(null); buildHud();
  const m1 = game.motto === 'plain' ? '' : t('motto_' + game.motto);
  if (m1) render.pop(game.w / 2, game.h * 0.24, m1, 40, INK, 2.2);
  if (!learned) say(coarse.matches ? 'hintMoveTouch' : 'hintMoveMouse', {}, 1, 11);
  audio.startGroove(heat);
  if (document.activeElement) document.activeElement.blur();
}

/** Menu and everything reached from it lie over a run that plays itself. */
function demo() {
  phase = 'menu'; mode = 'solo'; today = null;
  input.stop(); audio.stopGroove();
  start((Math.random() * 2 ** 31) | 0, {});
  for (let i = 0; i < 60 * 9; i++) demoStep(false);
}
function demoStep(loud = true) {
  step(game, [demoMove(game)]);
  game.hearts = 3;
  if (loud) for (const ev of game.events) handle(ev);
  for (const b of game.bulls) if (b.state === 'charge') painting.stroke(b);
}

const heat = () => (phase !== 'play' || !game ? 0 : game.fiesta > 0 ? 1 : Math.min(1, game.t / 130));

function pause() {
  if (phase !== 'play') return;
  phase = 'pause'; input.stop(); audio.stopGroove(); show('pause'); $('resume').focus({ preventScroll: true });
}
function resume() {
  phase = 'play'; input.start(mode !== 'solo'); show(null); audio.unlock();
  audio.startGroove(heat);
  if (document.activeElement) document.activeElement.blur();
}

function finish(ev) {
  phase = 'over'; input.stop(); audio.stopGroove(); sfx.end();
  document.body.classList.remove('playing');
  endAt = performance.now() + (calmQ.matches ? 450 : 800);
  checkGoals();
  for (const p of game.puddles) painting.dryBlob(p);
  const duel = mode === 'duel', a = game.players[0].score, b = duel ? game.players[1].score : 0;
  const top = duel ? Math.max(a, b) : game.score, old = today ? dayBest(today) : load(bestKey(), 0);
  if (top > old) { if (today) save('daily', { day: today.day, best: top }); else save(bestKey(), top); }
  const names = ['Paco', 'Hugo', 'Bruno', 'Otto', 'Rudi'], mine = done[side()], before = mine.length - fresh.length;
  result = { cause: ev.cause, a, b, score: game.score, best: Math.max(top, old), isBest: top > old && top > 0, n: Math.abs(game.seed >> 3), name: ev.cause.name || names[Math.abs(game.seed) % names.length], stats: game.stats, near: nearly(top, old), motto: game.motto, done: [...fresh], rest: open.map((g) => [g.id, Math.min(g.need, g.now(game)), g.need]) };
  const list = mode === 'solo' ? UNLOCK : MOTTO_UNLOCK;
  result.unlock = Object.keys(list).filter((k) => list[k] > before && list[k] <= mine.length).pop() || null;
}

/** The one thing that was closest, so the next run has a plan. As key and values, to follow the language. */
function nearly(top, old) {
  if (mode === 'duel') return null;
  if (top < old && top > old * 0.6) return ['nearBest', old - top];
  if (game.fiesta <= 0 && game.mood >= 72) return ['nearFiesta'];
  const { n, f } = sceneOf(game), len = mode === 'solo' ? C.scene : C.sceneTwo, next = CAST[n + 1];
  if (game.motto === 'plain' && next && (1 - f) * len < 9) return ['nearScene', Math.ceil((1 - f) * len), next];
  const p = Math.round(pot(game)) * 2;
  return p >= 60 ? ['nearPot', p] : null;
}

function showEnd() {
  endAt = 0; phase = 'end';
  picture = painting.finish();
  const c = $('picture'); c.width = picture.width; c.height = picture.height; c.getContext('2d').drawImage(picture, 0, 0);
  hangPicture(); show('end'); fillEnd(); sizePicture();
  $('again').focus({ preventScroll: true });
}

function hangPicture() {
  if (mode === 'duel' ? game.t < 20 : game.score < 1) return;
  const k = 330 / Math.max(picture.width, picture.height), c = document.createElement('canvas');
  c.width = Math.round(picture.width * k); c.height = Math.round(picture.height * k);
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(picture, 0, 0, c.width, c.height);
  const { wall, hung } = hang(load('wall', []), { img: c.toDataURL('image/jpeg', 0.78), score: mode === 'duel' ? Math.max(result.a, result.b) : result.score, n: result.n, name: result.name });
  if (hung) save('wall', wall);
  result.hung = hung;
}

function sizePicture() {
  if (phase !== 'end') return;
  const c = $('picture'), W = innerWidth, H = innerHeight, port = H > W, ar = c.width / c.height;
  const maxW = port ? Math.min(W - 80, 380) : Math.min(470, W * 0.42), maxH = port ? H * (H < 700 ? 0.17 : 0.27) : H * (H < 480 ? 0.52 : 0.6), w = Math.min(maxW, maxH * ar);
  c.style.width = w + 'px'; c.style.height = w / ar + 'px';
}

function fillEnd() {
  if (!result) return;
  const r = result, title = paintingTitle(r.n, r.name), s = r.stats, duel = mode === 'duel';
  $('caption').textContent = quote(title);
  $('picture').setAttribute('aria-label', t('paintingLabel', { title }));
  $('endCause').textContent = t({ time: 'endTime', still: 'endStill', lane: 'endLane', crossfire: 'endCrossfire' }[r.cause.why], { name: r.cause.name });
  $('endScore').classList.toggle('pair', duel);
  if (duel) $('endScore').innerHTML = `${ICONS.player1}<span>${num(r.a)} : ${num(r.b)}</span>${ICONS.player2}`; else $('endScore').textContent = num(r.score);
  $('endScore').setAttribute('aria-label', `${t('score')}: ${duel ? `${num(r.a)} : ${num(r.b)}` : num(r.score)}`);
  $('endNew').textContent = duel ? (r.a === r.b ? t('draw') : t('winner', { name: t(r.a > r.b ? 'player1' : 'player2') })) : t('newBest');
  $('endNew').hidden = !duel && !r.isBest;
  $('endBest').textContent = today ? t('dailyBest', { n: num(r.best) }) : t('bestN', { n: num(r.best) }); $('endBest').hidden = r.isBest || !r.best;
  const [key, n, kind] = r.near || [];
  $('endNear').textContent = key ? (key === 'nearFiesta' ? t(key) : key === 'nearPot' ? t(key, { n: num(n) }) : tn(key, n, kind && { kind: t('the_' + kind) })) : r.hung ? t('hung') : '';
  $('endNear').hidden = !$('endNear').textContent;
  $('unlock').hidden = !r.unlock || r.unlock === (mode === 'solo' ? outfit : '');
  $('wear').hidden = mode !== 'solo';
  if (r.unlock) $('unlockName').textContent = mode === 'solo' ? t('newOutfit', { name: t('fit_' + r.unlock) }) : t('newMotto', { name: t('motto_' + r.unlock) });
  $('endGoals').replaceChildren(...r.done.map((id) => goalRow(id, t('goalDone'), true)), ...r.rest.slice(0, Math.max(0, 3 - r.done.length)).map(([id, a, b]) => goalRow(id, `${num(a)} / ${num(b)}`)));
  $('endGoals').hidden = !$('endGoals').children.length;
  $('endTally').textContent = [t('tally', { n: num(s.crashes), m: num(s.planned), b: num(s.best) }), s.closest != null && t('closestN', { n: num(Math.round(s.closest * 2)) })].filter(Boolean).join('\n');
  $('copy').textContent = t('copy');
}

function goalRow(id, right, ok = false) {
  const li = document.createElement('li'), a = document.createElement('div'), b = document.createElement('span');
  li.className = ok ? 'done' : ''; a.textContent = t('goal_' + id); b.textContent = right; li.append(a, b);
  return li;
}
function goalList(el, list, have, allKey) {
  if (have.length < list.length) { el.replaceChildren(...openGoals(have, list).map((g) => goalRow(g.id, ''))); return; }
  const li = document.createElement('li'); li.className = 'all'; li.textContent = t(allKey); el.replaceChildren(li);
}

function fillGoals() {
  const have = unlocked(done.solo), wall = load('wall', []);
  $('goalCount').textContent = t('goalsDone', { a: done.solo.length, b: GOALS.length }); $('twoCount').textContent = t('goalsDone', { a: done.two.length, b: TWO_GOALS.length });
  goalList($('goalList'), GOALS, done.solo, 'goalsAll'); goalList($('twoList'), TWO_GOALS, done.two, 'goalsTwoAll');
  $('fits').replaceChildren(...Object.keys(UNLOCK).map((id) => {
    const b = document.createElement('button'), c = document.createElement('canvas'), n = document.createElement('b'), d = document.createElement('span'), i = document.createElement('i'), ok = have.includes(id);
    b.type = 'button'; b.className = 'fit'; b.dataset.fit = id; b.disabled = !ok; b.setAttribute('aria-pressed', String(id === outfit));
    c.width = c.height = 120; const x = c.getContext('2d'); x.translate(80, 60); x.scale(2.25, 2.25); drawMatador(x, { who: 0, red: ok ? 65 : 0, face: 0, outfit: id });
    n.textContent = t('fit_' + id); d.textContent = t(`fit_${id}_d`);
    const best = load(fitKey(id), 0);
    i.textContent = !ok ? tn('locked', UNLOCK[id] - done.solo.length) : [id === outfit && t('worn'), best && t('bestN', { n: num(best) })].filter(Boolean).join(' · ');
    b.append(c, n, d, i);
    return b;
  }));
  $('wallEmpty').hidden = wall.length > 0;
  $('wall').replaceChildren(...wall.map((p) => {
    const f = document.createElement('figure'), m = document.createElement('img'), k = document.createElement('figcaption'), title = paintingTitle(p.n, p.name);
    m.src = p.img; m.alt = t('paintingLabel', { title }); k.textContent = `${title}, ${num(p.score)}`;
    f.append(m, k); return f;
  }));
}
function wear(id) { if (unlocked(done.solo).includes(id)) { outfit = id; save('outfit', id); } }

/* ---------- Cards of the menu ---------- */

const fillCard = { menu: fillMenu, two: fillTwo, daily: fillDaily, help: fillHelp, goals: fillGoals, end: fillEnd };
function openCard(id) {
  if (phase !== 'menu') demo();
  fillCard[id](); show(id);
}
const menu = () => openCard('menu');

function fillMenu() {
  const b = Math.max(...Object.keys(UNLOCK).map((k) => load(fitKey(k), 0)));
  $('best').textContent = b ? t('bestN', { n: num(b) }) : ''; $('best').hidden = !b;
  $('fitBtn').hidden = done.solo.length < UNLOCK.bigcape; $('fitBtn').textContent = t('outfitN', { name: t('fit_' + outfit) });
  const c = $('logo').getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 144, 120); c.translate(76, 60); c.rotate(-0.5); drawBull(c, { r: 31, red: 60, pigment: 0, gait: 1.2, state: 'lock', t: 0.35 });
}

function fillTwo() {
  for (const b of document.querySelectorAll('[data-kind]')) b.setAttribute('aria-pressed', String(b.dataset.kind === twoKind));
  $('twoRules').replaceChildren(...[1, 2, 3].map((i) => { const li = document.createElement('li'); li.textContent = t(`${twoKind}Rule${i}`); return li; }));
  $('who0').innerHTML = ICONS.player1; $('who1').innerHTML = ICONS.player2;
  const touch = t(innerHeight > innerWidth ? 'zoneTouchP' : 'zoneTouchL'), keys = t('zoneKeys');
  $('twoKeys').textContent = coarse.matches ? touch : navigator.maxTouchPoints ? `${keys} ${touch}` : keys;
  const have = mottosFor(done.two);
  $('mottos').replaceChildren(...have.map((k) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'gs-btn'; b.dataset.motto = k; b.setAttribute('aria-pressed', String(k === motto)); b.textContent = t('motto_' + k); return b; }));
  $('mottoText').textContent = [t(`motto_${motto}_d`), have.length < Object.keys(MOTTO_UNLOCK).length && t('mottoLeft')].filter(Boolean).join(' ');
}

function fillDaily() {
  const now = new Date(), d = daily(now), best = dayBest(d);
  $('dailyDate').textContent = now.toLocaleDateString(getLang() === 'de' ? 'de-DE' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  $('dailyMotto').textContent = t('motto_' + d.motto); $('dailyText').textContent = t(`motto_${d.motto}_d`);
  $('dailyBest').textContent = best ? t('dailyBest', { n: num(best) }) : t('dailyNone');
}

/** Six little pictures, drawn with the same figures as the game. */
const HELP = {
  helpAim(c) { c.save(); c.translate(34, 56); drawBull(c, { r: 17, pigment: 1, state: 'aim' }); c.restore(); c.setLineDash([9, 7]); c.lineWidth = 4; c.beginPath(); c.moveTo(60, 56); c.lineTo(168, 56); c.stroke(); },
  helpLock(c) {
    c.fillStyle = 'rgba(43,27,51,.16)'; c.fillRect(24, 38, 144, 36); c.lineWidth = 4; c.beginPath(); c.moveTo(24, 38); c.lineTo(168, 38); c.moveTo(24, 74); c.lineTo(168, 74); c.stroke();
    c.save(); c.setLineDash([1, 9]); c.lineCap = 'round'; c.lineWidth = 5; c.beginPath(); c.moveTo(30, 105); c.lineTo(168, 105); c.moveTo(30, 9); c.lineTo(168, 9); c.stroke(); c.restore();
    c.save(); c.translate(38, 56); drawBull(c, { r: 17, pigment: 1, state: 'charge' }); c.restore(); c.save(); c.translate(120, 90); c.scale(0.9, 0.9); drawMatador(c, { red: 80, face: -1.2 }); c.restore();
  },
  helpRed(c) { c.save(); c.translate(42, 56); drawBull(c, { r: 18, pigment: 2, state: 'aim' }); c.restore(); c.save(); c.translate(134, 56); c.rotate(-0.4); drawBull(c, { r: 18, pigment: 0, red: 95 }); c.restore(); },
  helpStar(c) { c.fillStyle = 'rgba(43,27,51,.16)'; c.fillRect(0, 42, 112, 36); c.lineWidth = 4; c.beginPath(); c.moveTo(0, 42); c.lineTo(112, 42); c.moveTo(0, 78); c.lineTo(112, 78); c.stroke(); c.save(); c.translate(126, 62); drawBull(c, { r: 18, pigment: 3, red: 50, state: 'dizzy' }); c.restore(); c.lineWidth = 3.5; c.fillStyle = GOLD; star(c, 126, 22, 17, 7, 0.52); c.fill(); c.stroke(); },
  helpBucket(c) { c.save(); c.translate(116, 58); c.scale(1.35, 1.35); drawBucket(c); c.restore(); c.save(); c.translate(48, 58); c.scale(1.2, 1.2); drawMatador(c, { red: 4 }); c.restore(); },
  helpMood(c) { c.lineWidth = 4; c.beginPath(); c.roundRect(22, 24, 124, 24, 9); c.fillStyle = PAPER; c.fill(); c.save(); c.clip(); c.fillStyle = GOLD; c.fillRect(22, 24, 98, 24); c.restore(); c.stroke(); c.save(); c.translate(56, 82); c.scale(0.8, 0.8); drawGift(c, 'bell'); c.restore(); c.save(); c.translate(112, 82); c.scale(0.8, 0.8); drawGift(c, 'decoy'); c.restore(); },
};
function fillHelp() {
  $('helpList').replaceChildren(...Object.keys(HELP).map((k) => {
    const li = document.createElement('li'), c = document.createElement('canvas'), p = document.createElement('span');
    c.width = 168; c.height = 112; const x = c.getContext('2d'); x.strokeStyle = INK; x.lineJoin = 'round'; HELP[k](x);
    p.textContent = t(k); li.append(c, p); return li;
  }));
}

/* ---------- Texts ---------- */

function applyLang() {
  document.documentElement.lang = getLang();
  document.title = t('pageTitle');
  document.querySelector('meta[name=description]').content = t('pageDescription');
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-aria]')) el.setAttribute('aria-label', t(el.dataset.aria));
  stage.setAttribute('aria-label', t('stageLabel'));
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(getLang() === b.dataset.lang));
  for (const b of document.querySelectorAll('[data-pause]')) { b.innerHTML = ICONS.pause; b.setAttribute('aria-label', t('pause')); }
  paintMute();
}
function paintMute() {
  for (const b of document.querySelectorAll('[data-mute]')) { b.innerHTML = muted ? ICONS.soundOff : ICONS.soundOn; b.setAttribute('aria-label', t(muted ? 'soundOff' : 'soundOn')); }
}
function toggleMute() { muted = !muted; series.setMuted(muted); audio.setMuted(muted); paintMute(); }

/* ---------- Buttons and keys ---------- */

document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  audio.unlock(); audio.sfx.click();
  const d = b.dataset;
  if (d.mute != null) { toggleMute(); if (phase === 'play') b.blur(); }
  else if (d.pause != null) pause();
  else if (d.again != null) begin();
  else if (d.menu != null) menu();
  else if (d.open) openCard(d.open);
  else if (d.play != null || b.id === 'play') begin('solo', null);
  else if (d.lang) { series.setLang(d.lang); setLang(d.lang); applyLang(); fillMenu(); }
  else if (d.kind) { twoKind = d.kind; save('two', twoKind); fillTwo(); }
  else if (d.motto) { motto = d.motto; save('motto', motto); fillTwo(); $('mottos').querySelector('[aria-pressed="true"]').focus(); }
  else if (d.fit) { wear(d.fit); fillGoals(); $('fits').querySelector('[aria-pressed="true"]').focus(); }
  else if (b.id === 'more') series.openMoreGames('matador', getLang());
  else if (b.id === 'startTwo') begin(twoKind, null);
  else if (b.id === 'startDaily') begin('solo', daily(new Date()));
  else if (b.id === 'wear') { wear(result.unlock); fillEnd(); $('again').focus(); }
  else if (b.id === 'resume') resume();
  else if (b.id === 'savePic') savePicture();
  else if (b.id === 'copy') copyResult(b);
});
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape' && phase === 'menu' && card !== 'menu') { menu(); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (phase === 'play') pause(); else if (phase === 'pause') resume(); }
  if (e.code === 'KeyR' && ['play', 'pause', 'over', 'end'].includes(phase)) begin();
  if (e.code === 'KeyM') toggleMute();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('resize', () => { layout(); sizePicture(); if (phase === 'menu') fillCard[card](); else if (phase !== 'end') buildHud(); });

function savePicture() {
  picture.toBlob((blob) => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'matador.png'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
}
async function copyResult(b) {
  const r = result, title = paintingTitle(r.n, r.name);
  const key = today ? 'shareDaily' : { solo: 'shareSolo', duel: 'shareDuel', coop: 'shareCoop' }[mode];
  const text = `${t(key, { motto: t('motto_' + r.motto), score: num(r.score), crashes: r.stats.crashes, a: num(r.a), b: num(r.b), title })}\n${location.origin}${location.pathname}`;
  let ok = true;
  try { await navigator.clipboard.writeText(text); } catch { ok = false; }
  b.textContent = t(ok ? 'copied' : 'copyFail');
  setTimeout(() => { b.textContent = t('copy'); }, 1800);
}

/* ---------- Loop ---------- */

function advance(dt) {
  if (freeze > 0) { freeze -= dt; return; }
  if (slow > 0) slow -= dt;
  acc += slow > 0 ? dt * 0.36 : dt;
  while (acc >= DT && (phase === 'play' || phase === 'menu')) {
    acc -= DT;
    if (phase === 'menu') demoStep();
    else {
      step(game, input.read(game));
      for (const ev of game.events) handle(ev);
      if (game.events.length || game.tick % 30 === 0) checkGoals();
      for (const b of game.bulls) if (b.state === 'charge') painting.stroke(b);
      for (const p of game.players) painting.drip(p);
    }
    if (freeze > 0) acc = Math.min(acc, DT);
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  if (!game) return;
  if (phase === 'play' || (phase === 'menu' && !calmQ.matches)) advance(dt);
  if (phase === 'play') { coach(dt); updateHud(); }
  // Fresh bulls after a while, so the scene behind the menu never gets crowded.
  if (phase === 'menu' && game.t > 75) demo();
  render.draw(game, painting, phase === 'play' || phase === 'menu' ? acc / DT : 1, now / 1000, phase === 'pause' ? 0 : dt);
  if (endAt && now > endAt) showEnd();
}

setLang(series.getLang(load('lang', null)));
audio.setMuted(muted);
render.calm(calmQ.matches); calmQ.addEventListener('change', () => render.calm(calmQ.matches));
applyLang(); demo(); menu();
requestAnimationFrame(frame);

// Handle for automated checks on a developer machine.
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.matador = { get game() { return game; }, view };
