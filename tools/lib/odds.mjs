// Turns Kalshi and Polymarket prices into each option's chance of winning.
import { matchBrand, matchDriver, norm } from './wiki.mjs';

const DAY = 86400e3;
const KALSHI = 'https://api.elections.kalshi.com/trade-api/v2';
const POLY = 'https://gamma-api.polymarket.com';
const num = (v) => (v === null || v === undefined || v === '' ? NaN : Number(v));

// One price from a buy/sell pair. A wide gap means nobody is really trading, so the last trade is used, or nothing.
export function price(bid, ask, last) {
  const b = Number.isFinite(bid) ? bid : 0;
  if (Number.isFinite(ask) && ask > 0 && ask >= b && ask - b <= 0.12) return (b + ask) / 2;
  if (Number.isFinite(last) && last > 0 && last < 1) return last;
  return null;
}

const kalshiRows = (event) => (event.markets || []).filter((m) => ['active', 'open'].includes(m.status || 'active')).map((m) => ({
  label: m.yes_sub_title || m.title, p: price(num(m.yes_bid_dollars), num(m.yes_ask_dollars), num(m.last_price_dollars)),
}));
const polyRows = (event) => (event.markets || []).filter((m) => m.active !== false && !m.closed).map((m) => {
  let mid = NaN;
  try { mid = Number(JSON.parse(m.outcomePrices)[0]); } catch { /* no price yet */ }
  return { label: m.groupItemTitle || m.question, p: price(num(m.bestBid), num(m.bestAsk), num(m.lastTradePrice ?? mid)) };
});

function whichOption(label, cat, season) {
  const t = norm(label);
  for (const [alias, id] of Object.entries(cat.market.aliases || {})) if (t.includes(norm(alias))) return id;
  if (cat.kind === 'driver') {
    const id = matchDriver(label, season.drivers, cat.options);
    if (id) return id;
    const last = t.split(' ').filter((w) => w !== 'jr').at(-1);
    const same = cat.options.filter((o) => o !== 'other-driver' && norm(season.drivers[o].name).split(' ').filter((w) => w !== 'jr').at(-1) === last);
    return same.length === 1 ? same[0] : null;
  }
  if (cat.kind === 'team') return cat.options.find((o) => t.startsWith(norm(season.teams[o].name)) || norm(season.teams[o].name).startsWith(t)) || null;
  // Brands: a brand's own name, or the brand of a named driver, whose chances are then added up.
  const options = cat.options.filter((o) => o !== 'other');
  const brand = matchBrand(label, season.brands, options);
  if (brand) return brand;
  const pool = Object.keys(season.drivers).filter((k) => season.drivers[k].brand);
  const driver = matchDriver(label, season.drivers, pool);
  return driver && options.includes(season.drivers[driver].brand) ? season.drivers[driver].brand : null;
}

// { option: chance } adding up to 1, or null if the market is too thin to trust.
export function chances(rows, cat, season) {
  const priced = rows.filter((r) => r.p !== null);
  const total = priced.reduce((n, r) => n + r.p, 0);
  if (priced.length < 2 || total < 0.6 || total > 1.8) return null;
  const out = {};
  let unlisted = 0;
  for (const r of priced) {
    const id = whichOption(r.label, cat, season);
    if (id) out[id] = (out[id] || 0) + r.p / total; else unlisted += r.p / total;
  }
  const field = cat.options.find((o) => o === 'other' || o === 'other-driver');
  if (field) out[field] = (out[field] || 0) + unlisted;
  else if (unlisted > 0.25) return null; // Most of this market is about something we don't list.
  else if (unlisted) for (const id of Object.keys(out)) out[id] /= 1 - unlisted;
  if (Object.keys(out).length < 2) return null;
  return out;
}

async function kalshi(cat, io) {
  const found = [];
  for (const { series, title } of cat.market.kalshi || []) {
    const r = await io.json(`${KALSHI}/events?series_ticker=${series}&status=open&with_nested_markets=true&limit=100`);
    for (const e of r?.events || []) {
      if (cat.season ? !e.event_ticker.endsWith(`-${String(io.year).slice(2)}`) : !new RegExp(title, 'i').test(`${e.title} ${e.sub_title || ''}`)) continue;
      const when = Date.parse(e.markets?.[0]?.occurrence_datetime || e.markets?.[0]?.expected_expiration_time || '');
      if (!cat.season && Number.isFinite(when) && Math.abs(when - Date.parse(cat.endAt)) > 12 * DAY) continue;
      found.push(kalshiRows(e));
    }
  }
  return found;
}

async function polymarket(cat, io) {
  const seen = new Map();
  const { tags = [], title, not } = cat.market.polymarket || {};
  for (const tag of tags) for (const e of await io.json(`${POLY}/events?closed=false&limit=100&order=startDate&ascending=false&tag_slug=${tag}`) || []) seen.set(e.id, e);
  return [...seen.values()].filter((e) => {
    if (e.closed || !new RegExp(title, 'i').test(e.title) || (not && new RegExp(not, 'i').test(e.title))) return false;
    const end = Date.parse(e.endDate), finish = Date.parse(cat.endAt);
    return cat.season ? end > finish - 20 * DAY : Math.abs(end - finish) < 20 * DAY;
  }).map(polyRows);
}

const round = (n) => Math.round(n * 1000) / 1000;

// Refresh every prediction that is still open. Once one closes, its odds never change again.
// `starting` holds the odds to use until a market opens (see estimates.mjs).
export async function updateOdds({ season, previous, starting = {}, io, value, log = () => {} }) {
  const cats = { ...(previous?.cats || {}) };
  const problems = [];
  let moved = false;
  for (const cat of season.categories) {
    if (!cat.market || io.now >= Date.parse(cat.lockAt)) continue;
    const reads = [];
    for (const [name, read] of [['Kalshi', kalshi], ['Polymarket', polymarket]]) {
      try { for (const rows of await read(cat, io)) { const c = chances(rows, cat, season); if (c) reads.push([name, c]); } } catch (e) { problems.push(`${cat.id}: ${name}: ${e.message}`); }
    }
    if (!reads.length) {
      const now = cats[cat.id], base = starting[cat.id];
      if (now && !now.kind) continue; // A market had this before: keep its last good odds.
      if (base && JSON.stringify(now?.chances) !== JSON.stringify(base.chances)) {
        cats[cat.id] = { chances: base.chances, from: base.from, kind: base.kind, at: base.at || new Date(io.now).toISOString() };
        moved = true;
        log(`${cat.id}: starting odds, ${base.kind}`);
      }
      continue;
    }
    // More than one market: take the average. An option only one of them lists uses that one.
    const next = {};
    for (const id of cat.options) { const all = reads.map(([, c]) => c[id]).filter((v) => v !== undefined); if (all.length) next[id] = all.reduce((a, b) => a + b) / all.length; }
    const sum = Object.values(next).reduce((a, b) => a + b, 0);
    for (const id of Object.keys(next)) next[id] = round(next[id] / sum);
    const old = cats[cat.id];
    const from = [...new Set(reads.map(([n]) => n))];
    // Small wobbles are saved once a day, real moves straight away, and everything in the last day before closing.
    const change = old ? Math.max(...cat.options.map((id) => Math.abs(value(next[id]) - value(old.chances[id])))) : Infinity;
    const last = io.now > Date.parse(cat.lockAt) - DAY;
    if (change >= 4 || (change > 0 && (last || io.now - Date.parse(old.at) > DAY)) || String(old?.from) !== String(from)) {
      cats[cat.id] = { chances: next, from, at: new Date(io.now).toISOString() };
      moved = true;
      log(`${cat.id}: odds from ${from.join(' and ')}`);
    }
  }
  return { cats, moved, problems };
}
