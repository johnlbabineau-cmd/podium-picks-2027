// Starting odds for predictions that no prediction market covers yet.
// Sportsbook prices are used where they have been published. Everything else is estimated from past results.
import fs from 'node:fs';

const load = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const PLACE = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const YEARS = 5;

// fade: how much each older year counts compared with the next. sharp: above 1 favours the strongest.
// open: the part shared out equally, for luck and newcomers. season: how much last season's standings count.
// These settings are the ones that best predicted the real winners of 2017 to 2026 (see tests/estimates.test.mjs).
export const RECIPE = {
  race: { fade: 0.4, sharp: 1, open: 0.4, season: 0 },
  title: { fade: 0.4, sharp: 2.5, open: 0.15, season: 0 },
  driver: { fade: 1, sharp: 0.8, open: 0.1, season: 0.75 },
};
export const EVENTS = {
  daytona24: 'race', lemans24: 'race', nurburgring24: 'race', spa24: 'race', bathurst: 'race',
  wrc: 'title', imsa: 'title', wec: 'title', supercars: 'title', indy500: 'driver', monaco: 'driver',
};
const SEASON = { indy500: 'indycar', monaco: 'f1' };
const ENTRIES = { indy500: 33, monaco: 23 };
// Supercars teams changed brands for 2026, so their results are followed by team, then added up by 2027 brand.
const TEAMS = { ford: ['t8', 'brt', 'tickford', 'djr', 'grove'], chevrolet: ['msr', 'erebus', 't18', 'premiair'], toyota: ['wau', 'bjr'] };
const BRAND = { 'aston-martin': 'aston' };

export const nameKey = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\./g, '').replace(/ jr$/, '').replace('andrea kimi', 'kimi');

function form(history, year, fade, years = YEARS) {
  const s = {};
  let total = 0;
  for (const [y, rows] of Object.entries(history || {})) {
    const ago = year - y;
    if (ago < 1 || ago > years) continue;
    for (const [pos, who] of rows) if (pos <= 10) { const p = fade ** (ago - 1) * PLACE[pos - 1]; s[who] = (s[who] || 0) + p; total += p; }
  }
  for (const k of Object.keys(s)) s[k] /= total;
  return s;
}

// { entrant: chance } for one event in one year, using only earlier years.
export function predict(event, year, entrants, history, recipe = RECIPE[EVENTS[event]]) {
  const past = form(history[event], year, recipe.fade);
  const last = recipe.season ? form(history[SEASON[event]], year, 1, 1) : {};
  const raw = entrants.map((e) => ((1 - recipe.season) * (past[e] || 0) + recipe.season * (last[e] || 0)) ** recipe.sharp);
  const total = raw.reduce((a, b) => a + b, 0);
  return Object.fromEntries(entrants.map((e, i) => [e, (1 - recipe.open) * (total ? raw[i] / total : 1 / entrants.length) + recipe.open / entrants.length]));
}

function estimate(cat, season, history) {
  if (EVENTS[cat.id] === 'driver') {
    const named = cat.options.filter((o) => o !== 'other-driver');
    const key = Object.fromEntries(named.map((o) => [o, nameKey(season.drivers[o].name)]));
    const spare = Array.from({ length: Math.max(1, ENTRIES[cat.id] - named.length) }, (_, i) => `spare ${i}`);
    const p = predict(cat.id, season.year, [...Object.values(key), ...spare], history);
    return Object.fromEntries(cat.options.map((o) => [o, o === 'other-driver' ? spare.reduce((n, s) => n + p[s], 0) : p[key[o]]]));
  }
  if (cat.id === 'supercars' || cat.id === 'bathurst') {
    const p = predict(cat.id, season.year, cat.options.flatMap((o) => TEAMS[o] || [o]), history);
    return Object.fromEntries(cat.options.map((o) => [o, (TEAMS[o] || [o]).reduce((n, t) => n + p[t], 0)]));
  }
  const p = predict(cat.id, season.year, cat.options.map((o) => BRAND[o] || o), history);
  return Object.fromEntries(cat.options.map((o) => [o, p[BRAND[o] || o]]));
}

// Sportsbook prices like +1000 (win 1000 for 100) turned into chances, added up by brand, averaged over the lists.
function sportsbook(cat, season, book) {
  const brandOf = { ...Object.fromEntries(Object.values(season.drivers).filter((d) => d.brand).map((d) => [nameKey(d.name), d.brand])), ...Object.fromEntries(Object.entries(book.brands).map(([n, b]) => [nameKey(n), b])) };
  const out = Object.fromEntries(cat.options.map((o) => [o, 0]));
  for (const { odds } of book.lists) {
    const rows = Object.entries(odds).map(([name, o]) => [brandOf[nameKey(name)], 100 / (o + 100)]);
    const missing = Object.keys(odds).filter((n) => !brandOf[nameKey(n)]);
    if (missing.length) throw new Error(`No brand for ${missing.join(', ')}`);
    const total = rows.reduce((n, r) => n + r[1], 0);
    for (const [b, p] of rows) if (b in out) out[b] += p / total / book.lists.length;
  }
  return out;
}

const tidy = (o) => { const t = Object.values(o).reduce((a, b) => a + b, 0); return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round((v / t) * 1000) / 1000])); };

// Starting odds for every prediction that has them: { category: { chances, from, kind, at? } }
export function startingOdds(season, history = load('history.json'), books = load('sportsbooks.json')) {
  const out = {};
  for (const cat of season.categories) {
    if (books[cat.id]) out[cat.id] = { chances: tidy(sportsbook(cat, season, books[cat.id])), from: ['Sportsbooks'], kind: 'sportsbook', at: books[cat.id].at };
    else if (EVENTS[cat.id]) out[cat.id] = { chances: tidy(estimate(cat, season, history)), from: ['Our estimate'], kind: 'estimate' };
  }
  return out;
}
