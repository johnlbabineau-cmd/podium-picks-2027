// Replays the real 2026 season through the updater. Needs the saved 2026 pages; skipped where they are not present.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { updateResults, syncF1Deadlines, syncIndyEntries } from '../tools/lib/results.mjs';

const DIR = process.env.FIXTURES || '';
const skip = !DIR && 'set FIXTURES to run';
const season = () => JSON.parse(fs.readFileSync(new URL('../site/data/season.json', import.meta.url)));
const load = (f) => { try { return JSON.parse(fs.readFileSync(`${DIR}/${f}`)); } catch { return null; } };
const H = 3600e3;
const io2026 = (now) => ({
  now,
  wiki: async (p) => load(`wiki-${p.replace('2027', '2026').replace('ü', '%C3%BC')}.json`)?.parse?.text || null,
  json: async (u) => u.includes('driverstandings') ? load('jolpica-drivers-2026.json') : u.includes('constructorstandings') ? load('jolpica-constructors-2026.json')
    : u.includes('monaco') ? load('jolpica-monaco-2026.json') : u.includes('nascar') ? load('nascar-a.json') : null,
});
const run = async (prev, now, extra = {}) => updateResults({ season: season(), previous: prev, io: io2026(now), ...extra });

test('the whole 2026 season comes out right, and only after it has held steady', { skip }, async () => {
  const end = Date.parse('2027-12-20T00:00:00Z');
  let r = await run({}, end);
  assert.deepEqual(r.problems, []);
  assert.ok(Object.values(r.cats).every((c) => c.status === 'checking'));
  r = await run(r, end + 4 * H);
  assert.equal(r.cats['f1-drivers'].status, 'live'); assert.equal(r.cats.daytona24.status, 'checking');
  r = await run(r, end + 13 * H);
  assert.equal(r.cats.daytona24.status, 'final');
  r = await run(r, end + 40 * H);
  assert.ok(Object.values(r.cats).every((c) => c.status === 'final'), JSON.stringify(r.cats, (k, v) => k === 'table' || k === 'order' ? undefined : v));
  assert.deepEqual(Object.fromEntries(Object.entries(r.cats).filter(([, c]) => c.winner).map(([k, c]) => [k, c.winner])), {
    wrc: 'toyota', daytona24: 'porsche', imsa: 'cadillac', daytona500: 'toyota', supercars: 'ford', wec: 'toyota',
    nurburgring24: 'mercedes', indy500: 'felix-rosenqvist', monaco: 'kimi-antonelli', lemans24: 'toyota', spa24: 'porsche', bathurst: 'ford' });
  assert.deepEqual(r.cats['f1-teams'].order, ['mercedes', 'ferrari', 'red-bull', 'mclaren', 'racing-bulls', 'alpine', 'haas', 'audi', 'williams', 'aston-martin', 'cadillac']);
  assert.equal(r.cats['f1-drivers'].order.length, 22);
  assert.equal(r.cats['f1-drivers'].order[21], 'rafael-camara');
  assert.deepEqual(r.cats.nascar.order.slice(0, 3), ['kyle-larson', 'christopher-bell', 'denny-hamlin']);
  assert.deepEqual(r.cats.nascar.order.filter((x) => x.startsWith('not-listed')).slice(0, 4), ['not-listed:Brad Keselowski', 'not-listed:John H. Nemechek', 'not-listed:Kyle Busch', 'not-listed:Casey Mears']);
  assert.equal(r.cats.nascar.order[18], 'not-listed:Brad Keselowski');
  // Nothing changes on later runs.
  const again = await run(r, end + 60 * H);
  assert.deepEqual(again.cats, r.cats);
});
test('nothing is published before a deadline, and a source that is down keeps the old result', { skip }, async () => {
  const r = await run({}, Date.parse('2027-01-01T00:00:00Z'));
  assert.ok(Object.values(r.cats).every((c) => c.status === 'none'));
  const old = { cats: { wrc: { status: 'live', winner: 'toyota', changedAt: '2027-03-01T00:00:00Z' } } };
  const down = await updateResults({ season: season(), previous: old, io: { now: Date.parse('2027-04-01T00:00:00Z'), wiki: async () => { throw new Error('down'); }, json: async () => { throw new Error('down'); } } });
  assert.equal(down.cats.wrc.winner, 'toyota'); assert.ok(down.problems.length > 3);
});
test('a result that flips back (vandalism) is never published', { skip }, async () => {
  const s = season(); const t0 = Date.parse('2027-02-01T12:00:00Z');
  const good = load('wiki-2026_24_Hours_of_Daytona.json').parse.text; const bad = good.replaceAll('Porsche 963', 'BMW M Hybrid V8');
  const at = (now, html, prev) => updateResults({ season: s, previous: prev, io: { now, wiki: async (p) => p.includes('Daytona') ? html : null, json: async () => null } });
  let r = await at(t0, good, {}); r = await at(t0 + 13 * H, good, r); assert.equal(r.cats.daytona24.winner, 'porsche');
  r = await at(t0 + 15 * H, bad, r); assert.equal(r.cats.daytona24.winner, 'porsche');
  r = await at(t0 + 17 * H, good, r); r = await at(t0 + 40 * H, bad, r); assert.equal(r.cats.daytona24.winner, 'porsche');
  // A real correction that stands for a day does go through.
  r = await at(t0 + 66 * H, bad, r); assert.equal(r.cats.daytona24.winner, 'bmw');
});
test('overrides win', { skip }, async () => {
  const r = await run({}, Date.parse('2027-02-02T00:00:00Z'), { overrides: { daytona24: { winner: 'bmw' } } });
  assert.equal(r.cats.daytona24.status, 'final'); assert.equal(r.cats.daytona24.winner, 'bmw');
});
test('F1 deadlines follow the official calendar', async () => {
  const s = season(); const race = (n, c, d) => ({ round: `${n}`, date: d, time: '15:00:00Z', Circuit: { circuitId: c }, FirstPractice: { date: d.replace(/\d\d$/, (x) => String(x - 2).padStart(2, '0')), time: '11:30:00Z' } });
  const Races = [race(1, 'jeddah', '2027-03-21'), ...Array.from({ length: 17 }, (_, i) => race(i + 2, 'x', '2027-07-10')), race(20, 'monaco', '2027-06-06')];
  const out = await syncF1Deadlines(s, { now: Date.parse('2027-01-02T00:00:00Z'), json: async () => ({ MRData: { RaceTable: { Races } } }) });
  assert.equal(out.length, 3); assert.equal(s.categories.find((c) => c.id === 'f1-drivers').lockAt, '2027-03-19T11:30:00Z');
  assert.equal(s.categories.find((c) => c.id === 'monaco').lockAt, '2027-06-04T11:30:00Z');
});
test('new Indy 500 entries are added once', { skip }, async () => {
  const s = season(); const page = load('wiki-2027_IndyCar_Series.json').parse.text; const now = Date.parse('2027-01-02T00:00:00Z');
  assert.deepEqual(await syncIndyEntries(s, { now, wiki: async () => page }), []);
  const more = page.replaceAll('Takuma Sato', 'Hélio Castroneves');
  const add = await syncIndyEntries(s, { now, wiki: async () => more });
  assert.deepEqual(add, ['Indy 500: added Hélio Castroneves']);
  const c = s.categories.find((x) => x.id === 'indy500'); assert.equal(c.options.at(-1), 'other-driver'); assert.ok(c.options.includes('helio-castroneves')); assert.ok(c.options.includes('takuma-sato'));
  assert.deepEqual(await syncIndyEntries(s, { now, wiki: async () => more }), []);
});
