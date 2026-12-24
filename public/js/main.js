import { createGame, step, pot, DT, C } from './rules.js';
import { t, num, setLang, getLang, pickLang, paintingTitle } from './i18n.js';
import { load, save } from './store.js';
import { createInput } from './input.js';
import { createPainting } from './painting.js';
import { createRenderer } from './render.js';
import { drawBull, drawMatador, splatPath, RED, INK, PIGMENT } from './shapes.js';
import * as audio from './audio.js';

const $ = (id) => document.getElementById(id);
const view = { x: 0, y: 0, scale: 1, portrait: false, box: { x: 0, y: 0, w: 1, h: 1 }, rim: 8, dpr: 1, small: false };
const stage = $('stage'), hud = $('hud'), hint = $('hint');
const render = createRenderer(stage, view);
const input = createInput(stage, view);
const calmQ = matchMedia('(prefers-reduced-motion: reduce)');
const coarse = matchMedia('(pointer: coarse)');
let game = null, painting = null, mode = 'solo', phase = 'menu', acc = 0, last = 0, freeze = 0, muted = load('muted', false), picture = null, result = null, endAt = 0;
let learned = load('learned', false);

/* ---------- Layout ---------- */

function insets() {
  const s = getComputedStyle(document.documentElement);
  const probe = insets.el || (insets.el = Object.assign(document.createElement('div'), { style: 'position:fixed;visibility:hidden;padding:var(--st) var(--sr) var(--sb) var(--sl)' }));
  if (!probe.isConnected) document.body.append(probe);
  const p = getComputedStyle(probe);
  return { t: parseFloat(p.paddingTop) || 0, r: parseFloat(p.paddingRight) || 0, b: parseFloat(p.paddingBottom) || 0, l: parseFloat(p.paddingLeft) || 0, s };
}

function layout() {
  const W = innerWidth, H = innerHeight, i = insets(), two = game && game.players.length > 1;
  const gw = game ? game.w : W > H ? C.long : C.short, gh = game ? game.h : W > H ? C.short : C.long;
  view.portrait = H > W; view.small = Math.min(W, H) < 500; view.rim = view.small ? 5 : 10;
  const m = view.rim + 2;
  let l, r, top, bot;
  if (view.portrait) { l = i.l + m; r = i.r + m; top = i.t + 62 + m; bot = i.b + m + (two ? 62 : 54); }
  else { const side = view.small ? 142 : 190; l = i.l + side; r = i.r + side; top = i.t + m; bot = i.b + m + (H > 560 ? 52 : 0); }
  const scale = Math.min((W - l - r) / gw, (H - top - bot) / gh);
  view.scale = scale;
  const w = gw * scale, h = gh * scale;
  view.x = l + (W - l - r - w) / 2;
  view.y = view.portrait && !two ? top + Math.min(24, (H - top - bot - h) / 2) : top + (H - top - bot - h) / 2;
  view.box = { x: view.x, y: view.y, w, h };
  render.resize();
  if (!game) return;
  const A = $('panelA'), B = $('panelB'), by = view.y + h + view.rim, right = view.x + w + view.rim;
  const put = (el, o) => { el.style.cssText = Object.entries(o).map(([k, v]) => `${k}:${v}px`).join(';'); };
  for (const p of [A, B]) p.classList.toggle('side', !view.portrait);
  B.classList.toggle('flip', !!two && view.portrait && coarse.matches);
  if (view.portrait && two) {
    put(A, { left: 6 + i.l, right: 6 + i.r, top: by + 5 });
    put(B, { left: 6 + i.l, right: 6 + i.r, bottom: H - view.y + view.rim + 5 });
  } else if (view.portrait) {
    put(A, { left: 6 + i.l, top: 5 + i.t }); put(B, { right: 6 + i.r, top: 5 + i.t });
    put(hint, { left: 8, right: 8, top: by + 6 });
  } else {
    const pw = (view.small ? 128 : 166);
    put(A, { left: view.x - view.rim - 7 - pw, width: pw, top: view.y });
    put(B, { left: right + 7, width: pw, top: view.y });
    if (H - by > 46) put(hint, { left: view.x, width: w, top: by + 7 });
    else put(hint, { left: right + 7, width: pw, top: view.y + 142 });
  }
  hint.classList.toggle('col', !view.portrait && H - by <= 46);
}

/* ---------- HUD ---------- */

const HEART = '<svg viewBox="0 0 24 24" class="CLS" aria-hidden="true"><path d="M12 21C5 15 2 11.500 2.500 7.500 3 3.500 8.500 2 12 7c3.500-5 9-3.500 9.500.5C22 11.500 19 15 12 21z"/></svg>';
const ICON = {
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke-width="4.500"/></svg>',
  on: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h4l5 4v-13l-5 4z"/><path d="M16.500 9c1.500 2 1.500 4 0 6M19.500 6.500c3 3.500 3 7.500 0 11"/></svg>',
  off: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h4l5 4v-13l-5 4z"/><path d="M17 9.500l5 5M22 9.500l-5 5"/></svg>',
};
let hudCache = {};

function buildHud() {
  const two = game.players.length > 1;
  const cell = (label, key) => `<div><span class="lab">${label}</span><span class="val" data-v="${key}"></span></div>`;
  const pauseBtn = `<button class="icon" data-pause aria-label="${t('pause')}">${ICON.pause}</button>`;
  const muteBtn = '<button class="icon" data-mute></button>';
  const third = mode === 'duel' ? cell(t('time'), 'time') : '<div class="hearts" data-v="hearts" role="img"></div>';
  if (two) {
    $('panelA').innerHTML = `<span class="tag">${t('p1short')}</span>${cell(t('score'), 's0')}${third}<span class="mult" data-v="mult"></span><div class="btns" style="${view.portrait ? 'margin-left:auto' : ''}">${pauseBtn}</div>`;
    $('panelB').innerHTML = `<span class="tag two">${t('p2short')}</span>${cell(t('score'), 's1')}${third}<span class="mult" data-v="mult"></span>`;
  } else {
    $('panelA').innerHTML = `${cell(t('score'), 's0')}<div>${third}<span class="mult" data-v="mult"></span></div>`;
    $('panelB').innerHTML = `${cell(t('pot'), 'pot')}<div class="btns">${view.portrait ? '' : muteBtn}${pauseBtn}</div>`;
  }
  hudCache = {};
  updateHud(); paintMute();
}

function updateHud() {
  const v = {
    s0: num(mode === 'duel' ? game.players[0].score : game.score),
    s1: num(mode === 'duel' ? game.players[1].score : game.score),
    pot: num(pot(game)), time: String(Math.max(0, Math.ceil(C.duelTime - game.t))), hearts: game.hearts,
    mult: game.chain.left > 0 && game.chain.n > 1 ? (view.portrait ? `×${game.chain.n}` : t('chain', { n: game.chain.n })) : '',
  };
  for (const k in v) {
    if (hudCache[k] === v[k]) continue;
    hudCache[k] = v[k];
    for (const el of hud.querySelectorAll(`[data-v="${k}"]`)) {
      if (k === 'hearts') {
        const max = mode === 'coop' ? C.coopHearts : C.hearts;
        el.innerHTML = Array.from({ length: max }, (_, i) => HEART.replace('CLS', i < v.hearts ? '' : 'off')).join('');
        el.setAttribute('aria-label', t('hearts', { n: v.hearts }));
      } else { el.textContent = v[k]; if (k === 'mult') el.classList.toggle('off', !v[k]); }
    }
  }
}

/* ---------- Hints: the first run is the lesson ---------- */

const teach = { seen: {}, until: 0, prio: 0, now: 0 };
function say(key, vars, prio = 1, len = 3.6, times = 1) {
  if (mode !== 'solo') return;
  if ((teach.seen[key] || 0) >= times) return;
  if (teach.now < teach.until && prio < teach.prio) return;
  teach.seen[key] = (teach.seen[key] || 0) + 1;
  teach.until = teach.now + len; teach.prio = prio;
  hint.innerHTML = ''; const s = document.createElement('span'); s.textContent = t(key, vars); hint.append(s);
}
function clearHint() { hint.textContent = ''; teach.until = 0; teach.prio = 0; }

/* ---------- Events from the rules ---------- */

const nameOf = (id) => (game.bulls.find((b) => b.id === id) || {}).name || '';

function handle(ev) {
  switch (ev.type) {
    case 'aim': audio.sfx.aim(); if (!learned && game.bulls.find((b) => b.id === ev.id).target?.type === 'p') say('hintAim', { name: nameOf(ev.id) }, 2, 2.2, 2); break;
    case 'lock': {
      audio.sfx.lock();
      if (learned || ev.target.type !== 'p') break;
      const b = game.bulls.find((q) => q.id === ev.id);
      if (b.lane && b.lane.hit && teach.seen.hintNear) say('hintStar', {}, 4, 3.4, 2); else say('hintLock', {}, 3, 1.8, 3);
      break;
    }
    case 'charge': audio.sfx.charge(); break;
    case 'near': {
      audio.sfx.near(ev.tier); render.cheer(0.4 + ev.tier * 0.3);
      render.spray(ev.x, ev.y, 7 + ev.amount * 0.4, 260, RED);
      render.pop(ev.x, ev.y - 44, t('popNear' + ev.tier), 25 + ev.tier * 6);
      if (!learned) {
        const b = game.bulls.find((q) => q.id === ev.bull);
        const mates = game.bulls.length > 1;
        if (mates && b.red >= C.threshold && teach.seen.hintNear && b.red > game.players[0].red) say('hintHunted', { name: b.name }, 4, 3.8, 2); else say('hintNear', { name: b.name }, 4, 3.6);
      }
      break;
    }
    case 'wide': render.pop(ev.x, ev.y - 40, t('popWide'), 19, '#5d4c5c', 0.8); if (!learned) say('hintWide', {}, 3, 2.8, 2); break;
    case 'crash': {
      audio.sfx.crash(ev.n); render.shake(6 + Math.min(10, ev.paint * 0.08)); render.cheer(1); freeze = calmQ.matches ? 0 : ev.planned ? 0.09 : 0.03;
      render.burst(ev.x, ev.y, 55 + ev.paint * 0.35);
      render.spray(ev.x, ev.y, 10 + ev.paint * 0.3, 420, RED); ev.pigments.forEach((p) => render.spray(ev.x, ev.y, 8, 330, PIGMENT[p]));
      painting.crash(ev);
      render.pop(ev.x, ev.y - 30, ev.planned ? `+${num(ev.points)}` : `+${num(ev.points)}`, 26 + Math.min(24, ev.points / 14), INK, 1.4);
      render.pop(ev.x, ev.y + 8, ev.planned ? `${t(ev.duet ? 'popDuet' : ev.lured ? 'popLure' : 'popHunt')} ×${ev.mult}` : t('popLucky'), 22, ev.planned ? '#a81624' : '#5d4c5c', 1.4);
      if (!learned) { if (ev.planned) say('hintCrash', {}, 5, 3.6); else if (ev.atPlayer && teach.seen.hintCrash) say('hintLucky', {}, 5, 4); }
      if (mode === 'solo' && ev.planned && ev.lured && !learned) { learned = true; save('learned', true); }
      break;
    }
    case 'chain': audio.sfx.chain(ev.n); render.pop(game.w / 2, game.h * 0.3, t('popChain', { n: ev.n }), 32, INK, 1.4); render.cheer(1); break;
    case 'bonk': audio.sfx.bonk(); render.shake(5); render.spray(ev.x, ev.y, 6, 200, 'rgba(160,110,50,.8)'); break;
    case 'hit':
      audio.sfx.hit(); render.shake(9); render.spray(ev.x, ev.y, 22, 330, RED); freeze = calmQ.matches ? 0 : 0.07;
      say({ still: 'hitStill', lane: 'hitLane', crossfire: 'hitCrossfire' }[ev.why], { name: ev.name }, 6, 3, 99);
      if (mode === 'duel') { const o = game.players[1 - ev.player]; render.pop(o.x, o.y - 44, `+${C.duelPenalty}`, 26); }
      break;
    case 'land': audio.sfx.land(); render.shake(4); painting.print(ev.x, ev.y, game.players.length > 1 && Math.hypot(game.players[1].x - ev.x, game.players[1].y - ev.y) < 5 ? 1 : 0); break;
    case 'dry': painting.dryBlob(ev); break;
    case 'dip': audio.sfx.dip(); render.spray(ev.x, ev.y, 14, 220, RED); render.pop(ev.x, ev.y - 40, t('popRed'), 24, '#a81624'); break;
    case 'spill': audio.sfx.splat(); audio.sfx.bonk(); render.spray(ev.x, ev.y, 18, 300, RED); say('hintSpill', { name: nameOf(ev.id) }, 3, 3, learned ? 1 : 2); break;
    case 'splash': audio.sfx.splat(); render.spray(ev.x, ev.y, 9, 280, RED, ev.a, 1.6); break;
    case 'throw': audio.sfx.boo(); say('hintTomato', {}, 5, 3.4, 2); break;
    case 'tomato': audio.sfx.splat(); render.spray(ev.x, ev.y, 9, 190, RED); if (ev.player != null) render.pop(ev.x, ev.y - 36, t('popTomato'), 22, '#a81624'); break;
    case 'brush': audio.sfx.splat(); render.spray(ev.x, ev.y, 12, 200, RED); render.pop(ev.x, ev.y - 40, t('popBrush'), 24, '#a81624'); break;
    case 'over': finish(ev); break;
  }
}

/* ---------- Flow ---------- */

function show(id) {
  for (const s of ['menu', 'ready', 'pause', 'end']) $(s).hidden = s !== id;
  hud.hidden = !['play', 'pause', 'over'].includes(phase);
  document.body.classList.toggle('playing', phase === 'play');
}

function begin(m = mode) {
  mode = m; phase = 'play';
  audio.unlock();
  const q = new URLSearchParams(location.search).get('seed');
  const seed = q ? Number(q) | 0 : (Math.random() * 2 ** 31) | 0;
  game = createGame({ seed, mode, portrait: innerHeight > innerWidth });
  painting = createPainting(game.w, game.h, seed);
  render.reset(); acc = 0; freeze = 0; endAt = 0; result = null;
  teach.seen = {}; teach.now = 0; clearHint();
  input.start(mode !== 'solo');
  show(null); layout(); buildHud();
  if (!learned) say(coarse.matches ? 'hintMoveTouch' : 'hintMoveMouse', {}, 1, 3);
  audio.startGroove(() => (phase === 'play' && game ? Math.min(1, game.t / 110) : 0));
  if (document.activeElement) document.activeElement.blur();
}

function pause() {
  if (phase !== 'play') return;
  phase = 'pause'; input.stop(); audio.stopGroove(); show('pause'); $('resume').focus({ preventScroll: true });
}
function resume() {
  phase = 'play'; input.start(mode !== 'solo'); show(null); audio.unlock();
  audio.startGroove(() => Math.min(1, game.t / 110));
  document.activeElement.blur();
}

function finish(ev) {
  phase = 'over'; input.stop(); audio.stopGroove(); audio.sfx.end();
  document.body.classList.remove('playing');
  endAt = performance.now() + (calmQ.matches ? 500 : 900);
  for (const p of game.puddles) painting.dryBlob(p);
  const duel = mode === 'duel', a = game.players[0].score, b = duel ? game.players[1].score : 0;
  const top = duel ? Math.max(a, b) : game.score, old = load('best.' + mode, 0);
  if (top > old) save('best.' + mode, top);
  const names = ['Paco', 'Hugo', 'Bruno', 'Otto', 'Rudi'];
  result = { cause: ev.cause, a, b, score: game.score, best: Math.max(top, old), isBest: top > old && top > 0, n: Math.abs(game.seed >> 3), name: ev.cause.name || names[Math.abs(game.seed) % names.length], stats: game.stats };
}

function showEnd() {
  endAt = 0; phase = 'end';
  picture = painting.finish();
  const c = $('picture'); c.width = picture.width; c.height = picture.height; c.getContext('2d').drawImage(picture, 0, 0);
  show('end'); fillEnd(); sizePicture();
  $('end').scrollTop = 0;
  $('again').focus({ preventScroll: true });
}

function sizePicture() {
  if (phase !== 'end') return;
  const c = $('picture'), W = innerWidth, H = innerHeight, port = H > W, ar = c.width / c.height;
  const maxW = port ? Math.min(W - 70, 520) : Math.min(640, W * (H < 480 ? 0.47 : 0.52)), maxH = port ? H * (H < 700 ? 0.3 : 0.44) : H * 0.72;
  const w = Math.min(maxW, maxH * ar);
  c.style.width = w + 'px'; c.style.height = w / ar + 'px'; c.style.boxSizing = 'content-box';
}

function fillEnd() {
  if (!result) return;
  const r = result, title = paintingTitle(r.n, r.name), s = r.stats;
  $('caption').textContent = `„${title}“`.replace(/[„“]/g, (q) => (getLang() === 'de' ? q : q === '„' ? '“' : '”'));
  $('picture').setAttribute('aria-label', t('paintingLabel', { title }));
  const duel = mode === 'duel';
  $('endScore').innerHTML = '';
  $('endScore').append(duel ? `${num(r.a)} : ${num(r.b)}` : num(r.score));
  const sm = document.createElement('small'); sm.textContent = ' ' + t('score'); $('endScore').append(sm);
  $('endBest').textContent = duel ? (r.a === r.b ? t('draw') : t('winner', { name: t(r.a > r.b ? 'p1' : 'p2') })) : r.isBest ? t('newBest') : t('best', { n: num(r.best) });
  $('endCause').textContent = t({ time: 'endTime', still: 'endStill', lane: 'endLane', crossfire: 'endCrossfire' }[r.cause.why], { name: r.cause.name });
  const rows = [['statCrashes', num(s.crashes)], ['statPlanned', num(s.planned)], ['statBest', num(s.best)], ['statClosest', s.closest == null ? t('none') : t('closest', { n: num(Math.round(s.closest * 2)) })]];
  $('endStats').replaceChildren(...rows.flatMap(([k, v]) => { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = t(k); b.textContent = v; return [a, b]; }));
  $('copy').textContent = t('copy');
}

function menu() {
  phase = 'menu'; game = null; input.stop(); audio.stopGroove(); show('menu'); layout(); drawPoster(); fillMenu();
}

function ready(m) {
  mode = m; phase = 'ready';
  drawMatadorIcon('who0', 0); drawMatadorIcon('who1', 1);
  show('ready'); fillReady(); $('start').focus({ preventScroll: true });
}
function fillReady() {
  const m = mode === 'coop' ? 'coop' : 'duel';
  $('readyTitle').textContent = t(m + 'Title');
  $('readyRules').replaceChildren(...[1, 2, 3].map((i) => { const li = document.createElement('li'); li.textContent = t(`${m}Rule${i}`); return li; }));
  const touch = t(innerHeight > innerWidth ? 'zoneTouchP' : 'zoneTouchL'), keys = t('zoneKeys');
  $('readyKeys').textContent = coarse.matches ? touch : navigator.maxTouchPoints ? `${keys}. ${touch}.` : keys + '.';
}
function drawMatadorIcon(id, who) {
  const c = $(id).getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 120, 120); c.translate(66, 60); c.scale(2.7, 2.7); drawMatador(c, { who, red: 60, face: 0 });
}

/* ---------- Texts ---------- */

function applyLang() {
  document.documentElement.lang = getLang();
  document.title = t('pageTitle');
  document.querySelector('meta[name=description]').content = t('pageDescription');
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-aria]')) el.setAttribute('aria-label', t(el.dataset.aria));
  stage.setAttribute('aria-label', t('stageLabel')); $('poster').setAttribute('aria-label', t('posterLabel'));
  for (const l of ['de', 'en']) $(l).setAttribute('aria-pressed', String(getLang() === l));
  paintMute(); fillMenu();
}
function fillMenu() { const b = load('best.solo', 0); $('best').textContent = b ? t('best', { n: num(b) }) : t('noBest'); }
function paintMute() {
  for (const b of document.querySelectorAll('[data-mute]')) { b.innerHTML = muted ? ICON.off : ICON.on; b.setAttribute('aria-label', t(muted ? 'muteOff' : 'muteOn')); }
}

function drawPoster() {
  const el = $('poster'), c = el.getContext('2d'), S = 900;
  el.width = el.height = S;
  const at = (x, y, r, seed, col) => { c.save(); c.translate(x, y); c.scale(r, r); c.fillStyle = col; c.fill(splatPath(seed, 7)); c.restore(); };
  at(430, 490, 270, 0.21, '#f7ecd2');
  at(170, 230, 58, 0.4, PIGMENT[0]); at(760, 690, 74, 0.77, PIGMENT[2]); at(150, 760, 42, 0.63, PIGMENT[3]);
  at(735, 200, 92, 0.52, RED);
  c.save(); c.translate(400, 545); c.rotate(-0.78);
  drawBull(c, { r: 165, red: 58, pigment: 0, gait: 1.2, state: 'lock', t: 0.35 });
  c.restore();
  c.save(); c.translate(755, 185); c.scale(3.3, 3.3); drawMatador(c, { who: 0, red: 75, face: -0.3, gait: 1, speed: 200, t: 0.2 }); c.restore();
}

/* ---------- Buttons and keys ---------- */

document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  audio.unlock(); audio.sfx.click();
  if (b.dataset.mute != null) { muted = !muted; save('muted', muted); audio.setMuted(muted); paintMute(); if (phase === 'play') b.blur(); }
  else if (b.dataset.pause != null) pause();
  else if (b.dataset.again != null) begin();
  else if (b.dataset.menu != null) menu();
  else if (b.id === 'play') begin('solo');
  else if (b.id === 'duel' || b.id === 'coop') ready(b.id);
  else if (b.id === 'start') begin();
  else if (b.id === 'resume') resume();
  else if (b.id === 'de' || b.id === 'en') { setLang(b.id); save('lang', b.id); applyLang(); }
  else if (b.id === 'savePic') savePicture();
  else if (b.id === 'copy') copyResult(b);
});
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (phase === 'play') pause(); else if (phase === 'pause') resume(); }
  if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey && ['play', 'pause', 'over', 'end'].includes(phase)) begin();
  if (e.code === 'KeyM') { muted = !muted; save('muted', muted); audio.setMuted(muted); paintMute(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('resize', () => { layout(); sizePicture(); if (game && phase !== 'end') buildHud(); if (phase === 'ready') fillReady(); });

function savePicture() {
  picture.toBlob((blob) => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'matador.png'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
}
async function copyResult(b) {
  const r = result, title = paintingTitle(r.n, r.name);
  const key = { solo: 'shareSolo', duel: 'shareDuel', coop: 'shareCoop' }[mode];
  const text = `${t(key, { score: num(r.score), crashes: r.stats.crashes, a: num(r.a), b: num(r.b), title })}\n${location.origin}${location.pathname}`;
  let ok = true;
  try { await navigator.clipboard.writeText(text); } catch { ok = false; }
  b.textContent = t(ok ? 'copied' : 'copyFail');
  setTimeout(() => { b.textContent = t('copy'); }, 1800);
}

/* ---------- Loop ---------- */

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  if (!game || !['play', 'over', 'pause'].includes(phase)) return;
  if (phase === 'play') {
    if (freeze > 0) freeze -= dt;
    else {
      acc += dt;
      while (acc >= DT && phase === 'play') {
        acc -= DT;
        step(game, input.read(game));
        for (const ev of game.events) handle(ev);
        for (const b of game.bulls) if (b.state === 'charge') painting.stroke(b);
        for (const p of game.players) painting.drip(p);
      }
    }
    teach.now += dt;
    if (teach.until && teach.now > teach.until) clearHint();
    if (game.players[0].red < C.threshold && game.players[0].fly <= 0) say('hintClean', {}, 2, 3.4, learned ? 1 : 3);
    updateHud();
  }
  render.draw(game, painting, phase === 'play' ? acc / DT : 1, now / 1000, phase === 'pause' ? 0 : dt);
  if (endAt && now > endAt) showEnd();
}

setLang(pickLang(load('lang', null), navigator.language));
audio.setMuted(muted);
render.calm(calmQ.matches); calmQ.addEventListener('change', () => render.calm(calmQ.matches));
applyLang(); menu();
requestAnimationFrame(frame);

// Handle for automated checks on a developer machine.
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.matador = { get game() { return game; }, view };
