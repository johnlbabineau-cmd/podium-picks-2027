import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chances, price, updateOdds } from '../tools/lib/odds.mjs';
import { oddsPoints, winnerPoints, scoreCategory, leaderboard } from '../site/js/scoring.js';

const season = () => JSON.parse(fs.readFileSync(new URL('../site/data/season.json', import.meta.url)));
const S = season(); const P = S.points; const cat = (id, s = S) => s.categories.find((c) => c.id === id);
const value = (c) => oddsPoints(c, P);
const T = (s) => Date.parse(s);
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.002, `${a} is not ${b}`);
const poly = (title, end, rows, id = title) => ({ id, title, endDate: end, markets: rows.map(([n, p]) => ({ groupItemTitle: n, bestBid: Math.max(0, p - 0.01), bestAsk: p + 0.01, outcomePrices: JSON.stringify([String(p), String(1 - p)]) })) });
const kalshi = (ticker, title, when, rows) => ({ event_ticker: ticker, title, markets: rows.map(([n, b, a, l]) => ({ yes_sub_title: n, status: 'active', yes_bid_dollars: String(b), yes_ask_dollars: String(a ?? b + 0.02), last_price_dollars: String(l ?? 0), occurrence_datetime: when })) });
const io = (now, { k = {}, p = {} } = {}) => ({ now, year: 2027, json: async (u) => { const s = u.match(/series_ticker=(\w+)/)?.[1]; if (s) return { events: k[s] || [] }; return p[u.match(/tag_slug=([\w-]+)/)[1]] || []; } });

test('10 divided by the chance, between 10 and 200', () => {
  assert.deepEqual([0.95, 0.5, 0.4, 0.25, 0.1, 0.06, 0.05, 0.02, 0, undefined].map(value), [11, 20, 25, 40, 100, 167, 200, 200, 200, 200]);
  assert.equal(value(1), 10);
});
test('no odds at all means the flat rate', () => {
  assert.equal(winnerPoints(cat('wrc'), 'toyota', P, {}), 25); assert.equal(winnerPoints(cat('f1-drivers'), 'max-verstappen', P, undefined), 5); assert.equal(winnerPoints(cat('f1-teams'), 'mercedes', P, {}), 10);
});
test('the champion pays by the odds; every other place is unchanged', () => {
  const c = cat('f1-drivers'); const odds = { 'f1-drivers': { chances: { 'kimi-antonelli': 0.25 } } };
  const s = scoreCategory(c, c.options, { status: 'final', order: c.options }, P, odds);
  assert.equal(s.points, 40 + 21 * 5); assert.equal(s.max, 145); assert.equal(s.rows[0].points, 40);
  const pick = [c.options[1], c.options[0], ...c.options.slice(2)];
  assert.equal(scoreCategory(c, pick, { status: 'final', order: c.options }, P, odds).points, 3 + 3 + 20 * 5);
  const n = cat('nascar'); const top = n.options.slice(0, 16);
  assert.equal(scoreCategory(n, top, { status: 'final', order: n.options }, P, { nascar: { chances: { 'kyle-larson': 0.2 } } }).points, 50 + 2 + 15 * 7);
});
test('an outsider beats a favourite on the leaderboard', () => {
  const s = { ...S, odds: { daytona24: { chances: { porsche: 0.5, bmw: 0.125 } } } };
  const b = leaderboard(s, [{ id: 1, name: 'A', picks: { daytona24: 'bmw' } }], { cats: { daytona24: { status: 'final', winner: 'bmw' } } });
  assert.equal(b[0].total, 80); assert.equal(b[0].settled, 80);
});
test('prices: middle of a tight gap, last trade in a wide one, nothing if untraded', () => {
  near(price(0.3, 0.34, 0.9), 0.32); near(price(0.1, 0.9, 0.4), 0.4); assert.equal(price(0, 1, 0), null); near(price(0, 0.02, 0), 0.01);
});
test('Daytona 24: cars are added up by brand, from real 2026 car names', () => {
  const c = chances([['No. 7 Porsche Penske Motorsport', 0.3], ['No. 6 Porsche Penske Motorsport', 0.2], ['No. 5 JDC-Miller MotorSports', 0.05], ['No. 40 Cadillac Wayne Taylor Racing DEX', 0.15], ['No. 31 Cadillac Whelen', 0.15], ['No. 24 BMW M Team WRT', 0.1], ['No. 23 Aston Martin THOR Team', 0.05]].map(([label, p]) => ({ label, p })), cat('daytona24'), S);
  near(c.porsche, 0.55); near(c.cadillac, 0.3); near(c.bmw, 0.1); near(c['aston-martin'], 0.05);
});
test('Le Mans: class cars are left out', () => {
  const c = chances([['No. 7 Toyota Racing', 0.3], ['No. 83 AF Corse', 0.1], ['No. 51 Ferrari AF Corse', 0.2], ['No. 54 Vista AF Corse', 0.0], ['No. 12 Cadillac Hertz Team JOTA', 0.2], ['No. 101 Cadillac WTR', 0.1], ['No. 43 Inter Europol Competition', 0.1]].map(([label, p]) => ({ label, p })), cat('lemans24'), S);
  near(c.ferrari, 0.3 / 0.9); near(c.cadillac, 0.3 / 0.9); near(Object.values(c).reduce((a, b) => a + b), 1);
});
test('Daytona 500: drivers are added up by brand, and two sites are averaged', async () => {
  const s = season();
  const r = await updateOdds({ season: s, previous: {}, value, io: io(T('2027-02-18T12:00:00Z'), {
    k: { KXNASCARTOPMANU: [kalshi('KXNASCARTOPMANU-DAY27', 'Daytona 500: Top Manufacturer', '2027-02-21T23:00:00Z', [['Chevrolet', 0.39], ['Ford', 0.29], ['Toyota', 0.26], ['Dodge', 0.01, 0.03]])] },
    p: { nascar: [poly('NASCAR: Daytona 500 Winner', '2027-02-22T00:00:00Z', [['Kyle Larson', 0.2], ['Chase Elliott', 0.2], ['Ryan Blaney', 0.2], ['Brad Keselowski', 0.1], ['Denny Hamlin', 0.2], ['Jimmie Johnson', 0.05], ['A.J. Allmendinger', 0.05]]), poly('NASCAR: Xfinity 500 Winner', '2027-02-22T00:00:00Z', [['Kyle Larson', 0.9], ['Ty Dillon', 0.1]])] } }) });
  const c = r.cats.daytona500; assert.deepEqual(c.from, ['Kalshi', 'Polymarket']); const close = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`); close(c.chances.chevrolet, 0.4); close(c.chances.ford, 0.3); close(c.chances.toyota, 0.26); close(c.chances.dodge, 0.035);
});
test('a new Indy entry counts as "any other driver"', async () => {
  const r = await updateOdds({ season: season(), previous: {}, value, io: io(T('2027-05-25T12:00:00Z'), { p: { 'indy-500': [poly('2027 Indy 500: Winner', '2027-05-31T00:00:00Z', [['Alex Palou', 0.3], ["Pato O’Ward", 0.2], ['Rinus Veekay', 0.1], ['Helio Castroneves', 0.1], ['Colton Herta', 0.3]])] } }) });
  const c = r.cats.indy500.chances; near(c['alex-palou'], 0.3); near(c['pato-oward'], 0.2); near(c['rinus-veekay'], 0.1); near(c['other-driver'], 0.1);
});
test('odds freeze when a prediction closes, and last year or a dead market is ignored', async () => {
  const old = { cats: { daytona24: { chances: { porsche: 0.5, cadillac: 0.5 }, from: ['Kalshi'], at: '2027-01-30T18:00:00Z' } } };
  const live = { KXDAYTONA24H: [kalshi('KXDAYTONA24H-GTP27', 'GTP Class at the Daytona 24 Hour Race Winner', '2027-01-31T19:00:00Z', [['No. 7 Porsche Penske Motorsport', 0.97], ['No. 31 Cadillac Whelen', 0.01]])] };
  const r = await updateOdds({ season: season(), previous: old, value, io: io(T('2027-01-31T10:00:00Z'), { k: live }) });
  assert.deepEqual(r.cats.daytona24, old.cats.daytona24); assert.equal(r.moved, false);
  const f1 = [['Max Verstappen', 0.4], ['Lando Norris', 0.6]];
  const stale = await updateOdds({ season: season(), previous: {}, value, io: io(T('2026-12-28T00:00:00Z'), { k: { KXF1: [kalshi('KXF1-26', 'F1 Drivers Champion', null, f1)] }, p: { formula1: [poly("F1 Drivers' Champion", '2027-04-01T03:59:00Z', f1)] } }) });
  assert.equal(stale.cats['f1-drivers'], undefined);
  const dead = await updateOdds({ season: season(), previous: {}, value, io: io(T('2026-12-28T00:00:00Z'), { k: { KXF1: [kalshi('KXF1-27', 'F1', null, [['Max Verstappen', 0, 1], ['Lando Norris', 0, 1]])] } }) });
  assert.equal(dead.moved, false);
});
test('small wobbles are not saved every time', async () => {
  const at = (t, p) => io(T(t), { k: { KXF1CONSTRUCTORS: [kalshi('KXF1CONSTRUCTORS-27', 'F1 Constructors Championship', null, [['Mercedes', p], ['Red Bull Racing', 0.6 - p], ['Ferrari', 0.2], ['McLaren', 0.2]])] } });
  let r = await updateOdds({ season: season(), previous: {}, value, io: at('2027-01-05T00:00:00Z', 0.4) }); assert.ok(r.moved);
  const again = await updateOdds({ season: season(), previous: r, value, io: at('2027-01-05T02:00:00Z', 0.405) }); assert.equal(again.moved, false);
  const jump = await updateOdds({ season: season(), previous: r, value, io: at('2027-01-05T02:00:00Z', 0.3) }); assert.ok(jump.moved);
});
const DIR = process.env.FIXTURES;
test('today\'s real Kalshi markets cover every F1 driver, F1 team and NASCAR driver', { skip: !DIR && 'set FIXTURES to run' }, async () => {
  const ev = JSON.parse(fs.readFileSync(`${DIR}/odds/kalshi-events.json`)); const k = {};
  for (const e of ev) (k[e.event_ticker.replace(/-.*/, '')] ||= []).push(e);
  const r = await updateOdds({ season: season(), previous: {}, value, io: io(T('2026-12-27T18:40:00Z'), { k }) });
  assert.deepEqual(r.problems, []); assert.deepEqual(Object.keys(r.cats).sort(), ['f1-drivers', 'f1-teams', 'nascar']);
  for (const [id, c] of Object.entries(r.cats)) { assert.equal(Object.keys(c.chances).length, cat(id).options.length, id); assert.ok(Math.abs(Object.values(c.chances).reduce((a, b) => a + b) - 1) < 0.02); }
  if (process.env.SHOW) for (const [id, c] of Object.entries(r.cats)) console.log(id, Object.entries(c.chances).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([o, p]) => `${o} ${(p * 100).toFixed(1)}% ${value(p)}`).join(' | '));
});
