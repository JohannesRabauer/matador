import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CAST, OUTFITS, GIFTS, MOTTOS } from '../public/js/rules.js';
import { GOALS, TWO_GOALS } from '../public/js/goals.js';
import { STRINGS, tn, setLang, t, fill, paintingTitle } from '../public/js/i18n.js';

const read = (p) => readFileSync(new URL('../public/' + p, import.meta.url), 'utf8');
const holes = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();

test('both languages have the same keys, filled in, with the same placeholders', () => {
  assert.deepEqual(Object.keys(STRINGS.de).sort(), Object.keys(STRINGS.en).sort());
  assert.equal(STRINGS.de.titles.length, STRINGS.en.titles.length);
  for (const k of Object.keys(STRINGS.en)) {
    const a = [STRINGS.en[k]].flat(), b = [STRINGS.de[k]].flat();
    a.forEach((x, i) => { assert.ok(x.trim() && b[i].trim(), k); assert.equal(holes(x), holes(b[i]), k); });
  }
});
test('German uses real umlauts and informal address', () => {
  const all = Object.values(STRINGS.de).flat().join('\n');
  assert.match(all, /[äöüß]/); assert.doesNotMatch(all, /\b(fuer|ueber|koennen|Menue|Zusammenstoesse|Ihnen|Ihren?)\b/);
});
test('every key used by the page exists', () => {
  const used = new Set();
  for (const m of read('index.html').matchAll(/data-(?:t|aria)="(\w+)"/g)) used.add(m[1]);
  const main = read('js/main.js');
  for (const m of main.matchAll(/\b(?:t|say)\('(\w+)'[,)]/g)) used.add(m[1]);
  for (const m of main.matchAll(/'((?:hint|hit|pop|zone|share|help)[A-Z]\w+|end(?:Time|Still|Lane|Crossfire))'/g)) if (m[1] !== 'helpList') used.add(m[1]);
  for (const k of ['helpAim', 'helpLock', 'helpRed', 'helpStar', 'helpBucket', 'helpMood', 'popNear0', 'popNear1', 'popNear2', 'nearBest1', 'nearScene1', 'locked1']) used.add(k);
  for (const k of GIFTS) used.add('gift_' + k).add('got_' + k);
  for (const k of Object.keys(MOTTOS)) used.add('motto_' + k).add(`motto_${k}_d`);
  for (const m of ['duel', 'coop']) for (const i of [1, 2, 3]) used.add(`${m}Rule${i}`);
  used.delete('popNear');
  for (const g of [...GOALS, ...TWO_GOALS]) used.add('goal_' + g.id);
  for (const o of Object.keys(OUTFITS)) used.add('fit_' + o).add(`fit_${o}_d`);
  for (const k of [...CAST, 'sleeper']) used.add('kind_' + k);
  for (const k of CAST.slice(1)) used.add('new_' + k).add('the_' + k);
  for (const m of main.matchAll(/\['(near\w+)'/g)) used.add(m[1]);
  // And the other way round: no leftovers that nobody ever reads.
  const spare = Object.keys(STRINGS.en).filter((k) => !used.has(k) && !main.includes(`'${k}'`));
  assert.deepEqual(spare, ['close', 'titles'].filter((k) => spare.includes(k)));
  for (const k of used) if (!k.endsWith('_')) assert.ok(k in STRINGS.en, `missing ${k}`);
});
test('texts fill in, numbers and plurals fit', () => {
  setLang('de'); assert.equal(t('bestN', { n: 5 }), 'Rekord: 5'); assert.equal(tn('locked', 1), 'Noch 1 Ziel'); assert.equal(tn('nearBest', 1200), 'Nur 1.200 Punkte fehlen dir zum Rekord!');
  assert.doesNotMatch(paintingTitle(7, 'Otto'), /[{}]/); assert.equal(fill('{a}{b}', { a: 1 }), '1{b}');
});
test('the published folder is self-contained with relative paths', () => {
  for (const f of ['index.html', 'series.css', 'css/style.css', ...readdirSync(new URL('../public/js/', import.meta.url)).map((x) => 'js/' + x)]) {
    assert.doesNotMatch(read(f).replaceAll('http://www.w3.org/2000/svg', ''), /https?:\/\/(?!rabauer\.dev\/)|(?:src|href)="\//, f);
  }
});
