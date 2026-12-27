// Data: the season, the results, everyone's standings, and this person's own picks.
import { API } from './config.js';
import { validPick, isLocked } from './scoring.js';

const KEY = 'podium-picks-2027';
export const example = new URLSearchParams(location.search).has('example');
export const connected = !!API || example;

export const state = { season: null, results: { cats: {} }, photos: {}, logos: {}, shapes: {}, credits: [], players: [], me: null, picks: {}, skew: 0, leagueError: false };

const local = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const keep = (o) => { try { localStorage.setItem(KEY, JSON.stringify({ ...local(), ...o })); } catch { /* Private mode: picks last until the tab closes. */ } };

export const now = () => Date.now() + state.skew;
export const cat = (id) => state.season.categories.find((c) => c.id === id);
export const locked = (c) => isLocked(c, now());
export const byClosing = () => [...state.season.categories].sort((a, b) => Date.parse(a.lockAt) - Date.parse(b.lockAt));
export const pool = (c) => (c.kind === 'driver' ? state.season.drivers : c.kind === 'team' ? state.season.teams : state.season.brands);

async function json(path, fresh) {
  const r = await fetch(path + (fresh ? `?t=${Math.floor(Date.now() / 60000)}` : ''));
  if (!r.ok) throw new Error(path);
  return r.json();
}

async function ask(q) {
  if (example || !API) throw Object.assign(new Error('Sign-ups are not open yet.'), { code: 'offline' });
  let r;
  try {
    // Plain text keeps this a "simple" request, which Google's script service needs.
    r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(q), signal: AbortSignal.timeout(45000) }).then((x) => x.json());
  } catch { throw Object.assign(new Error('Could not reach the league. Check your connection and try again.'), { code: 'network' }); }
  if (r.now) state.skew = r.now - Date.now();
  if (!r.ok) {
    if (r.code === 'signin') { state.me = null; keep({ token: null, me: null }); }
    throw Object.assign(new Error(r.message || 'Something went wrong.'), { code: r.code });
  }
  return r;
}

function mine(r) {
  state.me = r.me;
  state.picks = r.picks;
  keep({ me: r.me, picks: r.picks });
}

export async function load() {
  const saved = local();
  const [season, results, odds, pictures] = await Promise.all([json('data/season.json', true), json('data/results.json', true).catch(() => ({ cats: {} })), json('data/odds.json', true).catch(() => ({ cats: {} })), json('data/pictures.json', true).catch(() => ({}))]);
  season.odds = odds.cats || {};
  Object.assign(state, { season, results, photos: pictures.photos || {}, logos: pictures.logos || {}, shapes: pictures.shapes || {}, credits: pictures.credits || [] });
  if (example) {
    const x = await json('data/example.json');
    season.odds = x.odds || {};
    Object.assign(state, { results: x.results, players: x.players, me: x.me, picks: x.players[0].picks, skew: Date.parse(x.now) - Date.now() });
    return;
  }
  state.picks = Object.fromEntries(Object.entries(saved.picks || {}).filter(([id, p]) => cat(id) && validPick(cat(id), p)));
  state.me = API && saved.token ? saved.me || null : null;
}

// Slower calls, made after the page is already showing.
export async function refresh() {
  if (example) return;
  const jobs = [json('data/results.json', true).then((r) => { state.results = r; }).catch(() => {}), json('data/odds.json', true).then((o) => { state.season.odds = o.cats || {}; }).catch(() => {})];
  if (API) {
    jobs.push(ask({ a: 'league' }).then((r) => { state.players = r.players; state.leagueError = false; }).catch(() => { state.leagueError = true; }));
    if (local().token) jobs.push(ask({ a: 'me', token: local().token }).then(mine).catch(() => {}));
  }
  await Promise.all(jobs);
}

export async function savePick(id, pick) {
  const c = cat(id);
  if (locked(c)) throw new Error(`${c.short} has closed, so this pick can't be saved.`);
  if (!validPick(c, pick)) throw new Error('This pick is not finished yet.');
  if (state.me && API) {
    const r = await ask({ a: 'save', token: local().token, picks: { [id]: pick } });
    mine(r);
    if (r.refused[id] === 'locked') throw new Error(`${c.short} has closed, so this pick can't be saved.`);
    if (r.refused[id]) throw new Error('This pick could not be saved. Reload the page and try again.');
    return;
  }
  state.picks = { ...state.picks, [id]: pick };
  if (!example) keep({ picks: state.picks });
}

export const sendCode = (email, name) => ask({ a: 'start', email, name });

// After signing in, picks made on this device are entered, unless the league already has one for that prediction.
export async function signIn(email, name, code) {
  const before = state.picks;
  const r = await ask({ a: 'verify', email, name, code });
  keep({ token: r.token });
  mine(r);
  const extra = Object.fromEntries(Object.entries(before).filter(([id, p]) => cat(id) && !r.picks[id] && !locked(cat(id)) && validPick(cat(id), p)));
  if (Object.keys(extra).length) mine(await ask({ a: 'save', token: r.token, picks: extra }));
  return Object.keys(extra).length;
}

export const saveSettings = async (s) => mine(await ask({ a: 'settings', token: local().token, ...s }));
export const stopEmails = (id, key) => ask({ a: 'stop', id, key });
export async function signOut(leave) {
  const token = local().token;
  if (leave) await ask({ a: 'leave', token }); else ask({ a: 'signout', token }).catch(() => {});
  state.me = null; state.picks = {};
  keep({ token: null, me: null, picks: {} });
}
