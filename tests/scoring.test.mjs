import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { scoreCategory, leaderboard, validPick, maxPoints } from '../site/js/scoring.js';

const season = JSON.parse(fs.readFileSync(new URL('../site/data/season.json', import.meta.url)));
const cat = (id) => season.categories.find((c) => c.id === id);
const P = season.points;

test('maximum points add up to 632', () => {
  const by = Object.fromEntries(season.categories.map((c) => [c.id, maxPoints(c, P)]));
  assert.equal(by['f1-drivers'], 110); assert.equal(by['f1-teams'], 110); assert.equal(by.nascar, 112); assert.equal(by.wrc, 25);
  assert.equal(Object.values(by).reduce((a, b) => a + b), 632);
});
test('a perfect order scores the maximum', () => {
  for (const id of ['f1-drivers', 'f1-teams', 'nascar']) {
    const c = cat(id); const order = c.options.slice(0, c.size || 99);
    assert.equal(scoreCategory(c, order, { status: 'final', order: c.options }, P).points, maxPoints(c, P));
  }
});
test('5 / 3 / 1 for exact, one off, two off', () => {
  const c = cat('f1-drivers'); const real = [...c.options]; const pick = [...real];
  [pick[0], pick[1]] = [pick[1], pick[0]];                       // two rows one place off: 3 + 3
  [pick[5], pick[7]] = [pick[7], pick[5]];                       // two rows two places off: 1 + 1
  [pick[10], pick[20]] = [pick[20], pick[10]];                   // far off: 0 + 0
  assert.equal(scoreCategory(c, pick, { status: 'live', order: real }, P).points, 16 * 5 + 6 + 2);
});
test('constructors pay double', () => {
  const c = cat('f1-teams'); const pick = [...c.options]; [pick[0], pick[1]] = [pick[1], pick[0]];
  assert.equal(scoreCategory(c, pick, { status: 'live', order: c.options }, P).points, 9 * 10 + 12);
});
test('NASCAR pays 2 for anyone who makes the top 16, and an unlisted driver keeps their place', () => {
  const c = cat('nascar'); const pick = c.options.slice(0, 16);
  const real = [...c.options.slice(8, 16), ...c.options.slice(0, 8), ...c.options.slice(16)];
  assert.equal(scoreCategory(c, pick, { status: 'live', order: real }, P).points, 32);
  const withGuest = ['not-listed:Guest', ...c.options];
  const s = scoreCategory(c, pick, { status: 'live', order: withGuest }, P);
  assert.equal(s.points, 15 * (3 + 2)); assert.equal(s.rows[15].actual, null);
});
test('stand-in drivers do not push F1 drivers down', () => {
  const c = cat('f1-drivers');
  const real = [...c.options]; real.splice(10, 0, 'some-reserve');
  assert.equal(scoreCategory(c, c.options, { status: 'live', order: real }, P).points, 110);
});
test('winner picks: 25 or nothing, and nothing until confirmed', () => {
  const c = cat('daytona24');
  assert.equal(scoreCategory(c, 'porsche', { status: 'final', winner: 'porsche' }, P).points, 25);
  assert.equal(scoreCategory(c, 'bmw', { status: 'final', winner: 'porsche' }, P).points, 0);
  assert.equal(scoreCategory(c, 'porsche', { status: 'checking', winner: 'porsche' }, P).points, 0);
  assert.equal(scoreCategory(c, undefined, { status: 'final', winner: 'porsche' }, P).points, 0);
});
test('equal points share a place', () => {
  const r = { cats: { wrc: { status: 'final', winner: 'ford' } } };
  const b = leaderboard(season, [{ id: 1, name: 'B', picks: { wrc: 'ford' } }, { id: 2, name: 'A', picks: { wrc: 'ford' } }, { id: 3, name: 'C', picks: {} }], r);
  assert.deepEqual(b.map((x) => [x.name, x.place, x.total]), [['A', 1, 25], ['B', 1, 25], ['C', 3, 0]]);
});
test('bad picks are refused', () => {
  const n = cat('nascar'); const ok = n.options.slice(0, 16);
  assert.ok(validPick(n, ok)); assert.ok(!validPick(n, ok.slice(1))); assert.ok(!validPick(n, [...ok.slice(1), ok[1]])); assert.ok(!validPick(n, [...ok.slice(1), 'nobody']));
  assert.ok(validPick(cat('wrc'), 'lancia')); assert.ok(!validPick(cat('wrc'), 'ferrari')); assert.ok(!validPick(cat('wrc'), ['ford']));
});
test('every category option has a card, and deadlines are before the finish', () => {
  for (const c of season.categories) {
    const pool = c.kind === 'driver' ? season.drivers : c.kind === 'team' ? season.teams : season.brands;
    c.options.forEach((o) => assert.ok(pool[o], `${c.id}: ${o}`));
    assert.equal(new Set(c.options).size, c.options.length);
    assert.ok(Date.parse(c.lockAt) < Date.parse(c.endAt), c.id);
  }
});
