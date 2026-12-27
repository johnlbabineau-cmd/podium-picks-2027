// Works out the latest confirmed result for every prediction.
import { raceWinner, standings, matchBrand, matchDriver, norm } from './wiki.mjs';

const HOUR = 3600e3;
const F1 = 'https://api.jolpi.ca/ergast/f1';
const TEAM = { mercedes: 'mercedes', ferrari: 'ferrari', red_bull: 'red-bull', mclaren: 'mclaren', rb: 'racing-bulls', alpine: 'alpine', haas: 'haas', audi: 'audi', williams: 'williams', aston_martin: 'aston-martin', cadillac: 'cadillac' };

// How long a new result must stay the same before it counts.
const HOLD = { race: 12 * HOUR, season: 3 * HOUR, correction: 24 * HOUR };

const fullName = (d) => `${d.givenName} ${d.familyName}`;
const f1Id = (d, season, options) => {
  const byName = matchDriver(fullName(d), season.drivers, options);
  if (byName) return byName;
  const last = norm(d.familyName);
  return options.find((id) => id !== 'other-driver' && norm(season.drivers[id].name).split(' ').slice(1).join(' ') === last) || null;
};

// Each reader returns null (nothing yet) or { winner } / { order }, plus a short label.
const readers = {
  async f1Drivers(cat, season, io) {
    const l = (await io.json(`${F1}/${cat.source.year}/driverstandings.json?limit=60`))?.MRData?.StandingsTable?.StandingsLists?.[0];
    if (!l?.DriverStandings?.length) return null;
    const order = l.DriverStandings.map((s) => f1Id(s.Driver, season, cat.options)).filter(Boolean);
    const table = l.DriverStandings.map((s) => ({ id: f1Id(s.Driver, season, cat.options), name: fullName(s.Driver), points: Number(s.points) }));
    return { order: [...new Set(order)], table, label: `After round ${l.round}` };
  },
  async f1Teams(cat, season, io) {
    const l = (await io.json(`${F1}/${cat.source.year}/constructorstandings.json?limit=60`))?.MRData?.StandingsTable?.StandingsLists?.[0];
    if (!l?.ConstructorStandings?.length) return null;
    const table = l.ConstructorStandings.map((s) => ({ id: TEAM[s.Constructor.constructorId] || null, name: s.Constructor.name, points: Number(s.points) }));
    return { order: table.map((t) => t.id).filter(Boolean), table, label: `After round ${l.round}` };
  },
  async f1Race(cat, season, io) {
    const race = (await io.json(`${F1}/${cat.source.year}/circuits/${cat.source.circuit}/results/1.json`))?.MRData?.RaceTable?.Races?.[0];
    const d = race?.Results?.[0]?.Driver;
    if (!d) return null;
    return { winner: f1Id(d, season, cat.options) || 'other-driver', winnerName: fullName(d) };
  },
  async nascar(cat, season, io) {
    const rows = await io.json(`https://cf.nascar.com/cacher/${cat.source.year}/1/final/1-drivers-points.json`);
    let table = Array.isArray(rows) ? rows.map((r) => ({ name: r.driver_name, points: Number(r.points), at: r.position })).sort((a, b) => a.at - b.at) : null;
    if (!table?.length || !(table[0].points > 0)) table = standings(await io.wiki(cat.source.page) || '', "Drivers.? championship", /^driver$/i);
    if (!table?.length || !(table[0].points > 0)) return null;
    table = table.map((r) => ({ id: matchDriver(r.name, season.drivers, cat.options), name: r.name, points: r.points }));
    if (table.slice(0, 16).filter((r) => r.id).length < 12) return null; // Unreadable table: wait for a better one.
    // An unlisted driver keeps their place, so nobody below them is moved up.
    return { order: table.slice(0, 40).map((r) => r.id || `not-listed:${r.name}`), table: table.slice(0, 40), label: null };
  },
  async wikiRace(cat, season, io) {
    if (io.now < Date.parse(cat.endAt)) return null;
    const w = raceWinner(await io.wiki(cat.source.page) || '');
    if (!w) return null;
    if (cat.source.want === 'driver') return w.driver ? { winner: matchDriver(w.driver, season.drivers, cat.options) || 'other-driver', winnerName: w.driver } : null;
    if (!w.car) return null;
    return { winner: matchBrand(w.car, season.brands, cat.options) || 'not-listed', winnerName: w.car };
  },
  async wikiStandings(cat, season, io) {
    const list = standings(await io.wiki(cat.source.page) || '', cat.source.heading, /^(manufacturer|constructor)s?$/i);
    if (!list || !(list[0].points > 0)) return null;
    const table = [];
    for (const r of list) {
      const id = matchBrand(r.name, season.brands, cat.options);
      if (!id || !table.some((t) => t.id === id)) table.push({ id, name: id ? season.brands[id].name : r.name, points: r.points });
    }
    const tie = list.length > 1 && list[0].points === list[1].points && table.length > 1 && table[0].points === table[1].points;
    return { winner: table[0].id || 'not-listed', winnerName: table[0].name, table, tie };
  },
};

const signature = (r) => JSON.stringify([r.winner || null, r.order || null, (r.table || []).map((t) => [t.id || t.name, t.points])]);

export async function updateResults({ season, previous, overrides = {}, io, log = () => {} }) {
  const now = io.now;
  const iso = new Date(now).toISOString();
  const cats = {};
  const watching = {};
  const problems = [];
  for (const cat of season.categories) {
    const old = previous?.cats?.[cat.id] || { status: 'none' };
    const seen = previous?.watching?.[cat.id];
    cats[cat.id] = old;

    // A result typed into overrides.json always wins.
    const fixed = overrides[cat.id];
    if (fixed && (fixed.winner || fixed.order)) {
      const next = { status: 'final', winner: fixed.winner, winnerName: fixed.winnerName, order: fixed.order, table: old.table, label: 'Set by hand' };
      cats[cat.id] = { ...next, changedAt: old.label === 'Set by hand' && signature(old) === signature(next) ? old.changedAt : iso };
      continue;
    }
    if (now < Date.parse(cat.lockAt)) { cats[cat.id] = { status: 'none' }; continue; }

    let found = null;
    try { found = await readers[cat.source.type](cat, season, io); } catch (e) { problems.push(`${cat.id}: ${e.message}`); }
    if (!found) { if (seen) watching[cat.id] = seen; continue; }

    const sig = signature(found);
    const over = now >= Date.parse(cat.endAt) + (cat.season ? 48 * HOUR : 0);
    const published = old.status === 'live' || old.status === 'final';
    if (published && sig === signature(old)) {
      if (old.status === 'live' && over && now - Date.parse(old.changedAt) >= 24 * HOUR) cats[cat.id] = { ...old, status: 'final', changedAt: iso };
      continue;
    }
    const since = seen?.sig === sig ? seen.since : iso;
    const waited = now - Date.parse(since);
    const need = old.status === 'final' ? HOLD.correction : cat.season ? HOLD.season : HOLD.race;
    if (waited >= need) {
      const { tie, ...result } = found;
      cats[cat.id] = { status: cat.season && !(over && old.status === 'final') ? 'live' : 'final', ...result, changedAt: iso };
      log(`${cat.id}: ${cats[cat.id].status} ${result.winner || result.order.slice(0, 3).join(', ')}`);
    } else {
      watching[cat.id] = { sig, since };
      if (!published) cats[cat.id] = { status: 'checking', winner: found.winner, winnerName: found.winnerName, since };
      log(`${cat.id}: waiting to confirm`);
    }
  }
  return { cats, watching, problems };
}

// Formula 1 sometimes moves its races. Keep the F1 deadlines on the first session of the weekend.
export async function syncF1Deadlines(season, io) {
  const races = (await io.json(`${F1}/${season.year}.json?limit=40`))?.MRData?.RaceTable?.Races || [];
  if (races.length < 15) return [];
  const firstSession = (r) => ['FirstPractice', 'Qualifying', 'SprintQualifying'].map((k) => r[k]).concat({ date: r.date, time: r.time })
    .filter((s) => s?.date && s?.time).map((s) => Date.parse(`${s.date}T${s.time}`)).filter(Number.isFinite).sort((a, b) => a - b)[0];
  const opener = firstSession(races[0]);
  const monaco = races.find((r) => r.Circuit?.circuitId === 'monaco');
  const wanted = { 'f1-drivers': opener, 'f1-teams': opener, monaco: monaco && firstSession(monaco) };
  const changed = [];
  for (const cat of season.categories) {
    const t = wanted[cat.id];
    if (!t || io.now >= Date.parse(cat.lockAt) || t <= io.now) continue;
    const at = new Date(t).toISOString().replace('.000Z', 'Z');
    if (at === cat.lockAt) continue;
    changed.push(`${cat.id} deadline ${cat.lockAt} -> ${at}`);
    cat.lockAt = at;
    if (cat.id === 'monaco') cat.endAt = new Date(Date.parse(`${monaco.date}T${monaco.time}`) + 2.5 * HOUR).toISOString().replace('.000Z', 'Z');
  }
  return changed;
}

// The Indy 500 field fills up until May. Add newly announced drivers; never remove one somebody may have picked.
export async function syncIndyEntries(season, io) {
  const cat = season.categories.find((c) => c.id === 'indy500');
  if (io.now >= Date.parse(cat.lockAt)) return [];
  const { readTables } = await import('./wiki.mjs');
  const added = [];
  const tables = readTables(await io.wiki(`${season.year}_IndyCar_Series`) || '');
  // Which round is the Indy 500? One-off entries are listed by round number.
  const indyRound = tables.flatMap((t) => t.rows).find((r) => /^\d+$/.test(r[0] || '') && r.some((c) => /Indianapolis 500/.test(c)))?.[0];
  for (const { rows } of tables) {
    const h = rows[0] || [];
    const col = (re) => h.findIndex((c) => re.test(c));
    const [team, num, driver, rounds] = [col(/^team$/i), col(/^no/i), col(/^driver/i), col(/^rounds?/i)];
    if ([team, num, driver, rounds].some((i) => i < 0)) continue;
    for (const r of rows.slice(1)) {
      const name = (r[driver] || '').replace(/\s+(RY?|W|L)$/, '').trim();
      if (!/^\p{Lu}[\p{L}.'’-]*( \p{L}[\p{L}.'’-]*)+$/u.test(name) || name.length > 40 || /^TB/i.test(name)) continue;
      if (!/^all$/i.test(r[rounds]) && !(indyRound && r[rounds].split(/[,\s]+/).includes(indyRound))) continue;
      if (matchDriver(name, season.drivers, cat.options)) continue;
      const mates = Object.entries(season.drivers).filter(([id, d]) => cat.options.includes(id) && norm(d.team) === norm(r[team]));
      let id = norm(name).replace(/ /g, '-');
      if (season.drivers[id]) id += '-indy';
      season.drivers[id] = { name, team: mates[0]?.[1].team || r[team].slice(0, 40), num: r[num].replace(/\D/g, '').slice(0, 3) || '?', c1: mates[0]?.[1].c1 || '#51637A', c2: '#FFFFFF' };
      cat.options.splice(cat.options.length - 1, 0, id);
      added.push(`Indy 500: added ${name}`);
      if (added.length >= 4) return added;
    }
    break;
  }
  return added;
}
