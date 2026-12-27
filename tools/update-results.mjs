// Run by GitHub every two hours. Fetches results and saves them to site/data/results.json.
import fs from 'node:fs';
import { updateResults, syncF1Deadlines, syncIndyEntries } from './lib/results.mjs';
import { updateOdds } from './lib/odds.mjs';
import { startingOdds } from './lib/estimates.mjs';
import { oddsPoints } from '../site/js/scoring.js';

const path = (p) => new URL(`../site/data/${p}`, import.meta.url);
const read = (p, fallback) => { try { return JSON.parse(fs.readFileSync(path(p), 'utf8')); } catch { return fallback; } };
const UA = 'PodiumPicks/1.0 (https://github.com/johnlbabineau-cmd/podium-picks-2027)';
const cache = new Map();

async function get(url) {
  if (cache.has(url)) return cache.get(url);
  const job = (async () => {
    for (let i = 0; i < 4; i++) {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(40000) });
      if (r.ok) return r.json();
      if (r.status === 404 || r.status === 403) return null;
      await new Promise((ok) => setTimeout(ok, 2500 * (i + 1)));
    }
    throw new Error(`${new URL(url).host} did not answer`);
  })();
  cache.set(url, job);
  return job;
}

const io = {
  now: Date.now(),
  json: get,
  wiki: async (page) => (await get(`https://en.wikipedia.org/w/api.php?action=parse&format=json&formatversion=2&prop=text&redirects=1&page=${encodeURIComponent(page)}`))?.parse?.text || null,
};

const season = read('season.json');
const previous = read('results.json', {});
const overrides = read('overrides.json', {});

const notes = [];
for (const sync of [syncF1Deadlines, syncIndyEntries]) {
  try { notes.push(...await sync(season, io)); } catch (e) { console.log(`Skipped: ${e.message}`); }
}
if (notes.length) { console.log(notes.join('\n')); fs.writeFileSync(path('season.json'), formatJson(season)); }

const odds = await updateOdds({ season, previous: read('odds.json', {}), starting: startingOdds(season), io: { ...io, year: season.year }, value: (c) => oddsPoints(c, season.points), log: console.log });
odds.problems.forEach((p) => console.log(`Problem: ${p}`));
if (odds.moved) fs.writeFileSync(path('odds.json'), `${JSON.stringify({ cats: odds.cats }, null, 1)}\n`);

const { cats, watching, problems } = await updateResults({ season, previous, overrides, io, log: console.log });
problems.forEach((p) => console.log(`Problem: ${p}`));

const changed = JSON.stringify([cats, watching]) !== JSON.stringify([previous.cats, previous.watching]);
// Save at least every 20 days, because GitHub switches off timers in repositories with no activity.
const stale = !previous.checkedAt || io.now - Date.parse(previous.checkedAt) > 20 * 86400e3;
if (changed || stale) fs.writeFileSync(path('results.json'), `${JSON.stringify({ checkedAt: new Date(io.now).toISOString(), cats, watching }, null, 1)}\n`);
console.log(changed ? 'Results changed.' : 'Nothing new.');

function formatJson(o) {
  return JSON.stringify(o, null, 1).replace(/\[\n([^[\]{}]*?)\n\s+\]/g, (_, a) => `[${a.trim().replace(/\n\s+/g, ' ')}]`) + '\n';
}
