import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { slug, whoIs, readCredits } from '../tools/lib/photos.mjs';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url)));
const season = read('../site/data/season.json'), pages = read('../tools/photo-pages.json');
// The checklist, plus anyone added to the site since (Indy 500 entries are added by themselves).
const names = Object.keys(pages);
const people = [...new Set([...names, ...Object.values(season.drivers).map((d) => d.name)].map(slug))];
const who = (f) => whoIs(f, people, pages);

test('a photo is matched when the driver\'s name is anywhere in the file name', () => {
  assert.equal(who('Lando Norris'), 'lando-norris');
  assert.equal(who('2025_Example_GP_-_Lando_Norris_(cropped)'), 'lando-norris');
  assert.equal(who('Nico Hulkenberg 2024'), 'nico-hulkenberg');
  assert.equal(who("Pato O'Ward"), slug("Pato O'Ward"));
  assert.equal(who('Ricky Stenhouse, Jr. at Example Speedway'), 'ricky-stenhouse-jr');
});
test('names that Wikimedia Commons spells differently still match', () => {
  assert.equal(who('Ye Yifei 2025'), 'yifei-ye'); assert.equal(who('A. J. Allmendinger 01'), 'aj-allmendinger'); assert.equal(who('Andrea Kimi Antonelli 2025'), 'kimi-antonelli'); assert.equal(who('Philip Hanson'), 'phil-hanson');
});
test('no guessing: unknown people and photos of two drivers are left out', () => {
  assert.equal(who('IMG_2041'), null); assert.equal(who('Norris'), null); assert.equal(who('Lando Norris and Oscar Piastri'), null);
});
test('every driver in the photo checklist matches their own name', () => {
  const list = fs.readFileSync(new URL('../site/photos/README.md', import.meta.url), 'utf8');
  for (const n of names) { assert.equal(who(n), slug(n), n); assert.ok(list.includes(`| ${n} |`), n); }
});
test('credits: comments are skipped, and links inside a credit survive', () => {
  assert.deepEqual(readCredits('# note\n\nLando Norris: Jane Doe, CC BY-SA 4.0 <https://creativecommons.org/licenses/by-sa/4.0>\nno colon here\nEmpty:\n'), [['Lando Norris', 'Jane Doe, CC BY-SA 4.0 <https://creativecommons.org/licenses/by-sa/4.0>']]);
});
