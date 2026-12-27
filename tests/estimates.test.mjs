import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startingOdds, predict, EVENTS } from '../tools/lib/estimates.mjs';
import { updateOdds } from '../tools/lib/odds.mjs';
import { oddsPoints } from '../site/js/scoring.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url)));
const season = read('../site/data/season.json'), history = read('../tools/history.json');
const odds = startingOdds(season);
const value = (c) => oddsPoints(c, season.points);
const quiet = (now, events = {}) => ({ now: Date.parse(now), year: 2027, json: async (u) => { const s = u.match(/series_ticker=(\w+)/)?.[1]; return s ? { events: events[s] || [] } : []; } });

test('with today\'s markets, every prediction has odds for every option', () => {
  const live = read('../site/data/odds.json').cats;
  for (const c of season.categories) {
    const o = odds[c.id] || live[c.id];
    assert.ok(o, c.id);
    assert.deepEqual(Object.keys(o.chances).sort(), [...c.options].sort(), c.id);
    assert.ok(Math.abs(Object.values(o.chances).reduce((a, b) => a + b) - 1) < 0.02, c.id);
    if (odds[c.id]) assert.ok(Object.values(o.chances).every((p) => p > 0 && p < 0.9), c.id);
  }
});
test('the favorites make sense, and newcomers are long shots with a chance', () => {
  const top = (id) => Object.entries(odds[id].chances).sort((a, b) => b[1] - a[1])[0][0];
  assert.equal(top('wrc'), 'toyota'); assert.equal(top('wec'), 'toyota'); assert.equal(top('daytona24'), 'porsche'); assert.equal(top('supercars'), 'ford'); assert.equal(top('indy500'), 'alex-palou'); assert.equal(top('monaco'), 'kimi-antonelli');
  assert.equal(value(odds.wrc.chances.lancia), 200); assert.equal(value(odds.lemans24.chances.genesis), 200);
});
test('Daytona 500: sportsbook odds, added up by brand', () => {
  const { chances: c, kind } = odds.daytona500;
  assert.equal(kind, 'sportsbook'); assert.ok(c.chevrolet > c.ford && c.ford > c.toyota && c.toyota > 0.25 && c.dodge < 0.05);
});
test('the estimate beats an even split on past winners', () => {
  let n = 0, model = 0, even = 0;
  for (const event of Object.keys(EVENTS)) for (const [y, rows] of Object.entries(history[event])) {
    if (Object.keys(history[event]).filter((x) => y - x > 0 && y - x <= 5).length < 2) continue;
    const winner = rows.find((r) => r[0] === 1)?.[1]; if (!winner) continue;
    const field = [...new Set(rows.map((r) => r[1]))];
    model += Math.log(predict(event, Number(y), field, history)[winner]); even += Math.log(1 / field.length); n += 1;
  }
  assert.equal(n, 102); assert.ok(Math.exp(model / n) > 1.25 * Math.exp(even / n));
});
test('starting odds are used until a market opens, then the market takes over for good', async () => {
  const run = (now, previous, events) => updateOdds({ season, previous, starting: odds, value, io: quiet(now, events) });
  const first = await run('2027-01-10T00:00:00Z', {});
  assert.equal(first.cats.wrc.kind, 'estimate'); assert.equal(first.cats.daytona500.at, '2026-12-18T12:00:00Z');
  assert.equal((await run('2027-01-10T02:00:00Z', first)).moved, false);
  const market = { KXDAYTONA24H: [{ event_ticker: 'KXDAYTONA24H-GTP27', title: 'GTP Class at the Daytona 24 Hour Race Winner', markets: [['No. 7 Porsche Penske Motorsport', 0.6], ['No. 31 Cadillac Whelen', 0.38]].map(([n, p]) => ({ yes_sub_title: n, status: 'active', yes_bid_dollars: String(p), yes_ask_dollars: String(p + 0.02), occurrence_datetime: '2027-01-31T19:00:00Z' })) }] };
  const open = await run('2027-01-25T00:00:00Z', first, market);
  assert.deepEqual(open.cats.daytona24.from, ['Kalshi']); assert.equal(open.cats.daytona24.kind, undefined);
  const gone = await run('2027-01-26T00:00:00Z', open);
  assert.deepEqual(gone.cats.daytona24, open.cats.daytona24);
  const late = await run('2027-01-25T00:00:00Z', {}); // The WRC closed on January 21 without odds: it must not get any now.
  assert.equal(late.cats.wrc, undefined);
});
