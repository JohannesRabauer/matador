import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CAST, OUTFITS } from '../public/js/rules.js';
import { GOALS } from '../public/js/goals.js';
import { STRINGS, pickLang, setLang, t, fill, paintingTitle } from '../public/js/i18n.js';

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
  for (const m of main.matchAll(/\b(?:t|say)\('(\w+)'/g)) used.add(m[1]);
  for (const m of main.matchAll(/'((?:hint|hit|end|stat|pop|zone|share)[A-Z]\w+)'/g)) if (!['endScore', 'endBest', 'endCause', 'endStats', 'endNear', 'endGoals'].includes(m[1])) used.add(m[1]);
  used.delete('popNear');
  for (const g of GOALS) used.add('goal_' + g.id);
  for (const o of Object.keys(OUTFITS)) used.add('fit_' + o).add(`fit_${o}_d`);
  for (const k of [...CAST, 'sleeper']) used.add('kind_' + k);
  for (const k of CAST.slice(1)) used.add('new_' + k);
  for (const m of main.matchAll(/\['(near\w+)'/g)) used.add(m[1]);
  for (const k of used) if (!k.endsWith('_')) assert.ok(k in STRINGS.en, `missing ${k}`);
});
test('language choice: saved first, then the browser', () => {
  assert.equal(pickLang(null, 'de-AT'), 'de'); assert.equal(pickLang(null, 'fr'), 'en'); assert.equal(pickLang(null, undefined), 'en');
  assert.equal(pickLang('en', 'de'), 'en'); assert.equal(pickLang('xx', 'de'), 'de');
});
test('texts fill in', () => {
  setLang('de'); assert.equal(t('best', { n: 5 }), 'Bestwert: 5'); assert.doesNotMatch(paintingTitle(7, 'Otto'), /[{}]/); assert.equal(fill('{a}{b}', { a: 1 }), '1{b}');
});
test('the published folder is self-contained with relative paths', () => {
  for (const f of ['index.html', 'css/style.css', ...readdirSync(new URL('../public/js/', import.meta.url)).map((x) => 'js/' + x)]) {
    assert.doesNotMatch(read(f).replaceAll('http://www.w3.org/2000/svg', ''), /https?:\/\/|(?:src|href)="\//, f);
  }
});
