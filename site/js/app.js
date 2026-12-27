import { helmet, car, flag, inkOn } from './art.js';
import { scoreCategory, scorePlayer, leaderboard, winnerPoints, oddsPoints } from './scoring.js';
import { state, load, refresh, now, cat, locked, byClosing, pool, savePick, sendCode, signIn, saveSettings, stopEmails, signOut, connected, example } from './store.js';

const $ = (s, el = document) => el.querySelector(s);
const main = $('#main');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const slug = (s) => s.replace(/ø/g, 'o').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const ordinal = (n) => { const t = n % 100; return n + (t > 10 && t < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); };

/* ---------- Dates ---------- */
const dayFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const timeFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
const day = (t) => dayFmt.format(new Date(t));
const when = (t) => `${day(t)} at ${timeFmt.format(new Date(t))}`;
function left(ms) {
  const m = Math.max(0, Math.floor(ms / 60000));
  if (m < 60) return plural(Math.max(1, m), 'minute');
  if (m < 48 * 60) return plural(Math.floor(m / 60), 'hour');
  return plural(Math.floor(m / 1440), 'day');
}

/* ---------- Small pieces ---------- */
const result = (c) => state.results.cats?.[c.id] || { status: 'none' };

function status(c) {
  const r = result(c);
  if (r.status === 'final') return ['done', 'Result confirmed'];
  if (locked(c)) return r.status === 'checking' ? ['checking', 'Finished. Waiting for the result to be confirmed'] : ['red', c.season ? 'Locked. Season under way' : 'Locked. Waiting for the result'];
  const ms = Date.parse(c.lockAt) - now();
  return ms < 72 * 3600e3 ? ['yellow', `Closes in ${left(ms)}`] : ['green', `Closes ${day(c.lockAt)}`];
}
const statusLine = (c) => { const [f, t] = status(c); return `<p class="status">${flag(f)}${t}</p>`; };

function bust(name, c1, c2) {
  const photo = state.photos[slug(name)];
  return `<span class="bust" style="--c1:${c1};--c2:${c2}">${photo ? `<img src="${esc(photo)}" alt="" loading="lazy">` : helmet(name, c1, c2)}</span>`;
}
// A brand's logo once one has been added (see the README), and a drawing until then.
const company = (id) => (state.logos[id] ? id : slug((state.season.brands[id] || state.season.teams[id] || { name: id }).name));
const logo = (id) => state.logos[company(id)];
// `--r` is the logo's width divided by its height, so wide logos and tall crests can be drawn about the same size.
function badge(id, drawing) {
  if (id === 'other') return '<span class="logo any" aria-hidden="true">?</span>';
  if (!logo(id)) return drawing;
  const r = state.shapes[company(id)] || 1.6;
  return `<span class="logo"><img src="${esc(logo(id))}" alt="" loading="lazy" style="--r:${r};--s:${Math.sqrt(r).toFixed(2)}"></span>`;
}

/* ---------- Odds ---------- */
const market = (c) => state.season.odds?.[c.id];
const worth = (c, id) => winnerPoints(c, id, state.season.points, state.season.odds);
function chance(c, id) {
  const m = market(c);
  if (!m) return '';
  const p = m.chances[id];
  return p === undefined ? 'Not in the market yet' : p < 0.01 ? 'Under 1% chance' : `${Math.round(p * 100)}% chance`;
}
const price = (c, id) => `<span class="price"><b>${worth(c, id)} pts</b>${market(c) ? `<span>${chance(c, id)}</span>` : ''}</span>`;
function oddsNote(c) {
  const m = market(c);
  if (!m) return `A right pick pays a flat ${state.season.points.winner}.`;
  if (locked(c)) return `Points were set by ${{ estimate: 'our estimate from past results', sportsbook: 'sportsbook odds' }[m.kind] || `the odds on ${m.from.join(' and ')}`} when this closed.`;
  const later = 'If Kalshi or Polymarket opens a market, points switch to it. They are final when this closes.';
  if (m.kind === 'estimate') return `We found no published odds yet, so this is our estimate from past results. ${later}`;
  if (m.kind === 'sportsbook') return `Sportsbook odds from ${day(m.at)}. ${later}`;
  return `Odds from ${m.from.join(' and ')}, last changed ${day(m.at)}. Points are final when this closes.`;
}
const driverBust = (id) => { const d = state.season.drivers[id]; return bust(d.name, d.c1, d.c2); };

function entry(c, id) { return pool(c)[id] || { name: id, c1: '#6A7685', c2: '#D5DCE4' }; }
function thumb(c, id) {
  const e = entry(c, id);
  if (c.kind === 'driver') return bust(e.name, e.c1, e.c2);
  if (c.kind === 'team') return badge(id, `<span class="bust" style="--c1:${e.c1};--c2:${e.c2}">${helmet(state.season.drivers[e.drivers[0]].name, e.c1, e.c2)}</span>`);
  return badge(id, `<span class="carlet">${car(c.car, e.c1, e.c2)}</span>`);
}

function driverCard(c, id, { pressed, badge, off, tag = 'button' } = {}) {
  const d = state.season.drivers[id];
  return `<${tag} class="card${pressed ? ' on' : ''}" ${tag === 'button' ? `type="button" data-pick="${esc(id)}" aria-pressed="${!!pressed}" ${off ? 'disabled' : ''}` : ''} style="--c1:${d.c1};--c2:${d.c2};--on:${inkOn(d.c1)}">
${badge ? `<span class="badge">${badge}</span>` : ''}<i class="num" aria-hidden="true">${esc(d.num)}</i>${bust(d.name, d.c1, d.c2)}
<span class="txt"><b>${esc(d.name)}</b><span>${esc(d.team)}</span>${c.type === 'one' ? price(c, id) : market(c) ? `<span class="price"><span>${chance(c, id)} of the title</span></span>` : ''}</span></${tag}>`;
}

function brandCard(c, id, { pressed, badge: tag, off } = {}) {
  const b = state.season.brands[id];
  const crew = (c.crews?.[id] || []).map((x) => x.split(', '));
  const known = Object.values(state.season.drivers);
  return `<button type="button" class="card brand-card${pressed ? ' on' : ''}" data-pick="${esc(id)}" aria-pressed="${!!pressed}" ${off ? 'disabled' : ''} style="--c1:${b.c1};--c2:${b.c2}">
${tag ? `<span class="badge">${tag}</span>` : ''}<span class="plate${logo(id) || id === 'other' ? ' has-logo' : ''}">${badge(id, car(c.car, b.c1, b.c2))}</span>
<span class="body"><span class="line"><h3>${esc(b.name)}</h3>${price(c, id)}</span>${crew.length ? `<ul class="crew">${crew.map(([n, team]) => { const d = known.find((x) => x.name === n && x.brand) || b; return `<li>${bust(n, d.c1, d.c2)}<b>${esc(n)}</b><span>${esc(team)}</span></li>`; }).join('')}</ul>` : `<span class="soft">${id === 'other' ? 'Pick this if you think a brand not shown here wins.' : 'Drivers not announced yet.'}</span>`}</span></button>`;
}

/* ---------- Home ---------- */
function slots(text, white) {
  const t = text.toUpperCase().slice(0, 10).padEnd(10);
  return `<span class="slots" aria-hidden="true">${[...t].map((c) => `<i${white ? ' class="white"' : ''}>${c === ' ' ? '' : esc(c)}</i>`).join('')}</span>`;
}

function pitBoard() {
  const open = byClosing().filter((c) => !locked(c));
  const made = state.season.categories.filter((c) => state.picks[c.id]).length;
  const next = open.find((c) => !state.picks[c.id]) || open[0];
  const all = state.season.categories.length;
  if (!next) return `<dl class="pit"><dt>Season</dt><dd>${slots('ALL LOCKED')}</dd><dt>Your picks</dt><dd aria-label="${made} of ${all}">${slots(`${made} OF ${all}`, true)}</dd></dl>`;
  const ms = Math.max(0, Date.parse(next.lockAt) - now());
  const d = Math.floor(ms / 86400e3), h = Math.floor(ms / 3600e3) % 24, m = Math.floor(ms / 60000) % 60;
  const t = d ? `${d}D ${h}H` : `${h}H ${m}M`;
  return `<dl class="pit"><dt>${state.picks[next.id] ? 'Next to close' : 'Next pick to make'}</dt><dd><span class="skip">${esc(next.short)}</span>${slots(next.board, true)}</dd><dt>Closes in</dt><dd><span class="skip">${left(ms)}</span>${slots(t)}</dd><dt>Your picks</dt><dd><span class="skip">${made} of ${all}</span>${slots(`${made} OF ${all}`)}</dd></dl>`;
}

const nextToDo = (after) => { const l = byClosing().filter((c) => !locked(c) && !state.picks[c.id]); return l.find((c) => after && Date.parse(c.lockAt) >= Date.parse(cat(after).lockAt)) || l[0]; };

function tower(rows, limit) {
  const top = Math.max(1, ...rows.map((r) => r.total));
  const shown = limit ? rows.slice(0, limit) : rows;
  const me = rows.find((r) => r.id === state.me?.id);
  if (me && !shown.includes(me)) shown.push(me);
  return `<ol class="tower">${shown.map((r) => `<li class="${r.total && r.place === 1 ? 'lead' : ''}${r === me ? ' you' : ''}"><a href="#/player/${esc(r.id)}"><span class="place">${r.place}</span><span class="name">${esc(r.name)}${r === me ? '<span class="tag">You</span>' : ''}</span><span class="total">${r.total}<small>${r.total === 1 ? 'point' : 'points'}</small></span>${r.total ? `<span class="meter" aria-hidden="true"><b style="width:${(r.settled / top) * 100}%"></b><i style="width:${((r.total - r.settled) / top) * 100}%"></i></span>` : `<span class="soft" style="grid-column:2">${plural(r.done, 'pick')} made</span>`}</a></li>`).join('')}</ol>`;
}

function board() { return leaderboard(state.season, state.players, state.results); }
const anyScored = () => state.season.categories.some((c) => ['live', 'final'].includes(result(c).status));
const meterKey = '<p class="key"><span><span class="meter"><b style="width:100%"></b></span>Locked in</span><span><span class="meter"><i style="width:100%"></i></span>Can still change as championships go on</span></p>';

function standingsBlock(limit) {
  if (!connected) return `<div class="empty"><h3>No standings yet</h3><p>Once sign-ups open, everyone who joins shows up here.</p></div>`;
  if (state.leagueError && !state.players.length) return `<div class="empty"><h3>The standings could not load</h3><p>Check your connection, then try again.</p><button class="btn small" data-act="retry">Try again</button></div>`;
  if (!state.players.length) return state.loaded ? `<div class="empty"><h3>Nobody has joined yet</h3><p>Make your picks first, then send friends the link.</p><button class="btn small" data-act="invite">Invite friends</button></div>` : '<div class="empty"><p>Loading the standings…</p></div>';
  return tower(board(), limit) + (anyScored() ? meterKey : `<p class="soft" style="margin-top:12px">Points start once the first result is confirmed. Picks stay hidden until each prediction closes.</p>`);
}

function pickSummary(c, pick) {
  if (!pick) return locked(c) ? '<span class="what soft" style="display:inline">No pick</span>' : '<span class="todo">Make this pick</span>';
  if (c.type === 'one') return `<span class="what">${esc(entry(c, pick).name)}</span>${thumb(c, pick)}`;
  return `<span class="what">${esc(entry(c, pick[0]).name)} first</span>${pick.slice(0, 3).map((id) => thumb(c, id)).join('')}`;
}
const pickList = (cats) => `<ol class="plist">${cats.map((c) => `<li><a href="#/pick/${c.id}"><h3>${esc(c.short)}</h3>${statusLine(c)}<span class="mine">${pickSummary(c, state.picks[c.id])}</span></a></li>`).join('')}</ol>`;

function home() {
  const next = nextToDo();
  const open = byClosing().filter((c) => !locked(c));
  const recent = byClosing().filter((c) => locked(c));
  main.innerHTML = `<section class="hero"><div class="wrap"><div><h1>${open.length ? 'Call the 2027 season before it happens' : 'Every pick is locked in'}</h1>
<p>${open.length ? 'Fifteen predictions across F1, NASCAR, IndyCar, endurance racing and rally. Each one closes when its first race starts. After that, the standings update themselves.' : 'Now it is up to the drivers. Points add themselves as each result is confirmed.'}</p>
<div class="acts">${next ? `<a class="btn go" href="#/pick/${next.id}">${Object.keys(state.picks).length ? 'Carry on with my picks' : 'Make my picks'}</a>` : '<a class="btn go" href="#/results">See the results</a>'}<a class="btn plain" href="#/how">How it works</a></div></div>${pitBoard()}</div></section>
<div class="wrap page"><div class="split"><section><div class="sec-head"><h2>Standings</h2>${state.players.length > 5 ? '<a href="#/standings">See everyone</a>' : ''}</div>${standingsBlock(5)}</section>
<section><div class="sec-head"><h2>${open.length ? 'Closing next' : 'Predictions'}</h2><a href="#/picks">See all 15</a></div>${pickList((open.length ? open : recent).slice(0, 5))}</section></div></div>`;
}

/* ---------- My picks ---------- */
function picks() {
  const all = byClosing(), made = all.filter((c) => state.picks[c.id]).length;
  const open = all.filter((c) => !locked(c)), shut = all.filter((c) => locked(c));
  main.innerHTML = `<div class="wrap page narrow"><div><h1>My picks</h1><p class="lede">${made === all.length ? 'All 15 are in. You can change any pick until it closes.' : `You have made ${made} of ${all.length}. You can change any pick until it closes.`}</p></div>
<div class="bar" aria-hidden="true"><b style="width:${(made / all.length) * 100}%"></b></div>${joinPrompt()}
${open.length ? `<section><div class="sec-head"><h2>Open</h2></div>${pickList(open)}</section>` : ''}${shut.length ? `<section><div class="sec-head"><h2>Closed</h2></div>${pickList(shut)}</section>` : ''}</div>`;
}
const joinPrompt = () => (connected && !state.me && Object.keys(state.picks).length ? `<div class="panel"><h3>Your picks are only on this device</h3><p>Add your name and email to enter them in the league.</p><button class="btn" data-act="join">Enter my picks</button></div>` : '');

/* ---------- One prediction ---------- */
let draft = null; // { id, pick, had, dirty }

function howScored(c) {
  const p = state.season.points;
  if (c.type === 'one') return market(c) ? 'The less likely your pick, the more it pays.' : '';
  const x = c.double ? 2 : 1;
  const base = `${p.exact * x} points for each exact place, ${p.one * x} if one place off, ${p.two * x} if two places off.`;
  return `${market(c) ? 'The champion pays by the odds. Other places: ' : ''}${market(c) ? base.replace(/ points/, '') : base}${c.type === 'top16' ? ` Plus ${p.inTop16} for every driver who makes the top 16.` : ''}`;
}

function pickPage(id) {
  const c = cat(id);
  if (!c) return missing();
  if (locked(c)) return closedPage(c);
  if (draft?.id !== id) {
    const had = state.picks[id];
    draft = { id, had: !!had, dirty: false, pick: c.type === 'one' ? had || null : c.type === 'top16' ? [...(had || [])] : [...(had || c.options)] };
  }
  const intro = c.type === 'one' ? (c.kind === 'driver' ? 'Tap the driver you think wins.' : 'Tap the brand you think wins.')
    : c.type === 'order' ? `Drag ${c.kind === 'team' ? 'teams' : 'drivers'} into the order you expect, or tap a number to jump straight to that place. The list starts in 2026 finishing order.`
      : 'Tap 16 drivers in the order you think they finish. Then drag them to adjust.';
  main.innerHTML = `<div class="wrap page"><div class="ask"><h1>${esc(c.title)}</h1><p class="lede" style="margin:0">${intro}</p>
<div class="facts">${factFlag(c)}<p class="soft">2026: ${esc(c.last)}${c.type === 'one' ? '' : ' finished first'}</p></div><p class="soft odds">${[howScored(c), oddsNote(c)].filter(Boolean).join(' ')} <a href="#/how">How points work</a></p></div><div id="editor"></div></div>
<div class="savebar"><div class="wrap"><p id="save-note"></p><div class="acts"><button class="btn" id="save" type="button"></button></div></div></div>`;
  paintEditor(c);
  paintSave(c);
}
const factFlag = (c) => { const ms = Date.parse(c.lockAt) - now(); return `<p class="status">${flag(ms < 72 * 3600e3 ? 'yellow' : 'green')}<span>Closes ${when(c.lockAt)}, when ${esc(c.opens)}</span></p>`; };

const GRIP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>';

function orderRow(c, id, i, n) {
  const e = entry(c, id);
  return `<li class="row" data-id="${esc(id)}" style="--c1:${e.c1}"><select class="pos" aria-label="Place for ${esc(e.name)}">${Array.from({ length: n }, (_, k) => `<option value="${k}"${k === i ? ' selected' : ''}>${k + 1}</option>`).join('')}</select>${thumb(c, id)}
<span class="who2"><b>${esc(e.name)}</b><span>${esc(c.kind === 'team' ? e.drivers.map((d) => state.season.drivers[d].name.split(' ').slice(1).join(' ')).join(' and ') : e.team)}</span>${market(c) ? (i === 0 ? `<span class="price"><b>${worth(c, id)} pts as champion</b><span>${chance(c, id)}</span></span>` : `<span class="small">${chance(c, id)} of the title</span>`) : ''}</span><span class="no" aria-hidden="true">${esc(e.num || '')}</span>
<span class="tools">${c.type === 'top16' ? `<button class="drop" type="button" data-drop="${esc(id)}" aria-label="Remove ${esc(e.name)}">${CROSS}</button>` : ''}<span class="grip" aria-hidden="true">${GRIP}</span></span></li>`;
}

function paintEditor(c) {
  const box = $('#editor');
  if (c.type === 'one') {
    box.innerHTML = c.kind === 'driver'
      ? `<div class="cards">${c.options.map((id) => driverCard(c, id, { pressed: draft.pick === id, badge: draft.pick === id ? 'Your pick' : '' })).join('')}</div>`
      : `<div class="brands${c.options.length === 4 ? ' four' : ''}">${c.options.map((id) => brandCard(c, id, { pressed: draft.pick === id, badge: draft.pick === id ? 'Your pick' : '' })).join('')}</div>`;
    return;
  }
  if (c.type === 'order') {
    box.innerHTML = `<ol class="rows narrow" style="margin:0 auto">${draft.pick.map((id, i) => orderRow(c, id, i, draft.pick.length)).join('')}</ol>`;
  } else {
    box.innerHTML = `<div class="duo"><section><div class="sec-head"><h2>Drivers</h2><button class="linkish" type="button" data-act="fill">${draft.pick.length ? 'Fill the rest from 2026' : 'Start from the 2026 top 16'}</button></div><div class="cards">${c.options.map((id) => { const at = draft.pick.indexOf(id); return driverCard(c, id, { pressed: at >= 0, badge: at >= 0 ? at + 1 : '', off: at < 0 && draft.pick.length >= c.size }); }).join('')}</div></section>
<section class="side" id="order"><div class="sec-head"><h2>Your top 16</h2></div><ol class="rows">${draft.pick.map((id, i) => orderRow(c, id, i, draft.pick.length)).join('')}${Array.from({ length: c.size - draft.pick.length }, (_, k) => `<li class="row slot"><span class="pos">${draft.pick.length + k + 1}</span><span>Empty</span></li>`).join('')}</ol></section></div>`;
  }
  const coarse = matchMedia('(pointer: coarse)').matches;
  window.Sortable?.create($('.rows', box), {
    animation: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 140, draggable: '.row:not(.slot)', handle: coarse ? '.grip' : undefined,
    filter: 'select, .drop', preventOnFilter: false, forceFallback: true, fallbackTolerance: 4, scrollSensitivity: 90, scrollSpeed: 14,
    onEnd: () => { change(c, [...box.querySelectorAll('.rows .row[data-id]')].map((r) => r.dataset.id)); },
  });
}

function change(c, pick) {
  draft.pick = pick; draft.dirty = true;
  const side = $('.duo .side'), y = side?.scrollTop;
  paintEditor(c); paintSave(c);
  if (y) $('.duo .side').scrollTop = y;
}

function paintSave(c) {
  const p = draft.pick, n = Array.isArray(p) ? p.length : 0;
  const ready = c.type === 'one' ? !!p : c.type === 'top16' ? n === c.size : true;
  const note = c.type === 'one' ? (p ? `<b>${esc(entry(c, p).name)}</b>, worth ${worth(c, p)} points` : c.kind === 'driver' ? 'No driver picked yet' : 'No brand picked yet')
    : c.type === 'top16' ? `<b>${n} of 16</b> picked` : `<b>${esc(entry(c, p[0]).name)}</b> as champion${market(c) ? `, worth ${worth(c, p[0])} points` : ''}`;
  $('#save-note').innerHTML = draft.had && !draft.dirty ? `Saved: ${note}` : note;
  const b = $('#save');
  b.disabled = !ready;
  b.textContent = draft.had && !draft.dirty ? (nextToDo(c.id) ? 'Next prediction' : 'Back to my picks') : c.type === 'one' ? 'Save pick' : 'Save this order';
}

async function save() {
  const c = cat(draft.id), b = $('#save');
  if (draft.had && !draft.dirty) { const n = nextToDo(c.id); location.hash = n ? `#/pick/${n.id}` : '#/picks'; return; }
  b.disabled = true; b.textContent = 'Saving…';
  try { await savePick(c.id, draft.pick); } catch (e) {
    paintSave(c); toast(e.message);
    if (e.code === 'signin') join();
    return;
  }
  const first = !state.me && connected && Object.keys(state.picks).length === 1;
  draft = null;
  const n = nextToDo(c.id);
  toast(n ? `Saved. Next: ${n.short}` : 'Saved. All your picks are in.');
  location.hash = n ? `#/pick/${n.id}` : '#/picks';
  if ((first || !n) && !state.me && connected) join(true);
}

/* A prediction that has closed: your pick, everyone's picks, and the result. */
function closedPage(c) {
  const r = result(c), pick = state.picks[c.id], s = scoreCategory(c, pick, r, state.season.points, state.season.odds);
  const people = state.players.filter((p) => p.picks[c.id]);
  let body;
  if (c.type === 'one') {
    const votes = c.options.map((id) => [id, people.filter((p) => p.picks[c.id] === id)]).filter(([, l]) => l.length).sort((a, b) => b[1].length - a[1].length);
    body = `<section><div class="sec-head"><h2>What everyone picked</h2></div>${votes.length ? `<ol class="votes">${votes.map(([id, l]) => `<li>${thumb(c, id)}<span><b>${esc(entry(c, id).name)}</b>, worth ${worth(c, id)} points<br><span class="soft">${l.map((p) => esc(p.name)).join(', ')}</span></span><b class="n">${r.winner === id && s.scored ? `<span class="good">+${worth(c, id)}</span>` : ''}</b></li>`).join('')}</ol>` : '<p class="soft">Nobody made this pick.</p>'}</section>`;
  } else body = `${pick ? `<section><div class="sec-head"><h2>Your order</h2></div>${orderTable(c, s, pick)}</section>` : ''}<section><div class="sec-head"><h2>Everyone else</h2></div><p>${people.filter((p) => p.id !== state.me?.id).map((p) => `<a href="#/player/${p.id}/${c.id}">${esc(p.name)}</a>`).join(', ') || 'Nobody else made this pick.'}</p></section>`;
  main.innerHTML = `<div class="wrap page narrow"><div class="ask"><h1>${esc(c.title)}</h1>${statusLine(c)}</div>
<div class="panel"><h3>${pick ? `Your pick: ${esc(c.type === 'one' ? entry(c, pick).name : `${entry(c, pick[0]).name} first`)}` : 'You did not make this pick'}</h3>${s.scored && pick ? `<p><b>${plural(s.points, 'point')}</b> out of ${s.max}${s.final ? '.' : ', if the season ended today.'}</p>` : `<p>${pick ? `Worth up to ${s.max} points. They are added once there is a confirmed result.` : 'It scores 0.'}</p>`}<p class="soft">${oddsNote(c)}</p></div>
${resultCard(c)}${body}<p><a href="#/results">See all results</a></p></div>`;
}

function orderTable(c, s, pick) {
  return `<div class="scroll"><table><thead><tr><th>Picked</th><th></th><th class="r">Actual</th><th class="r">Points</th></tr></thead><tbody>${pick.map((id, i) => { const x = s.rows?.[i]; return `<tr><td>${i + 1}</td><td>${esc(entry(c, id).name)}</td><td class="r">${x ? x.actual ?? (c.type === 'top16' ? 'Outside 16' : 'None yet') : ''}</td><td class="r">${x ? `<b>${x.points}</b>` : ''}</td></tr>`; }).join('')}</tbody></table></div>`;
}

/* ---------- Results ---------- */
function resultCard(c) {
  const r = result(c);
  const head = `<div><h3>${esc(c.short)}</h3>${statusLine(c)}</div>`;
  if (r.status === 'checking') return `<article class="res">${head}<p>${esc(r.winnerName || (r.winner && entry(c, r.winner).name) || 'A result')} ${c.type === 'one' ? `${c.season ? 'leads' : 'looks to have won'}. ` : ''}Points are added once the result has held steady for a few hours.</p></article>`;
  if (r.status !== 'live' && r.status !== 'final') return `<article class="res">${head}<p class="soft">${locked(c) ? 'Nothing confirmed yet.' : `Counts ${esc(c.counts)}.`}</p></article>`;
  const rows = r.table || (r.order || []).map((id) => ({ id, name: pool(c)[id]?.name || id }));
  const line = (t, i) => `<li><b>${i + 1}</b>${t.id ? thumbSmall(c, t.id) : bust(t.name, '#6A7685', '#D5DCE4')}<span>${esc(t.id && pool(c)[t.id] ? pool(c)[t.id].name : t.name)}</span><b class="n">${t.points ?? ''}</b></li>`;
  if (c.type === 'one' && !c.season) {
    const e = pool(c)[r.winner];
    const right = state.players.filter((p) => p.picks[c.id] === r.winner);
    return `<article class="res">${head}<div class="won">${c.kind === 'driver' ? (e && !r.winner.startsWith('other') ? driverBust(r.winner) : bust(r.winnerName || '?', '#6A7685', '#D5DCE4')) : `<span>${badge(r.winner, car(c.car, e?.c1 || '#6A7685', e?.c2 || '#D5DCE4'))}</span>`}<span><b>${esc(!e || r.winner.startsWith('other') ? r.winnerName || 'Another entry' : e.name)}</b>won</span></div>${state.players.length ? `<p class="soft">${right.length ? `Called it: ${right.map((p) => esc(p.name)).join(', ')}` : 'Nobody called it.'}</p>` : ''}</article>`;
  }
  return `<article class="res">${head}${r.label ? `<p class="soft">${esc(r.label)}</p>` : ''}<ol class="top3">${rows.slice(0, 3).map(line).join('')}</ol>${rows.length > 3 ? `<details><summary>Show all ${rows.length}</summary><ol class="top3">${rows.slice(3).map((t, i) => line(t, i + 3)).join('')}</ol></details>` : ''}</article>`;
}
function thumbSmall(c, id) {
  if (c.kind === 'brand') { const b = state.season.brands[id]; return badge(id, `<span class="bust" style="--c1:${b.c1};--c2:${b.c2}">${helmet(b.name, b.c1, b.c2)}</span>`); }
  return pool(c)[id] ? thumb(c, id) : bust(id, '#6A7685', '#D5DCE4');
}

function results() {
  const all = byClosing(), shut = all.filter(locked), open = all.filter((c) => !locked(c));
  main.innerHTML = `<div class="wrap page"><div><h1>Results</h1><p class="lede">${shut.length ? 'What has really happened so far. A result counts once it has been confirmed and has not changed for a few hours.' : 'Nothing has started yet. The first points can come right after the Monte Carlo Rally, which ends on January 24.'}</p></div>
${shut.length ? `<div class="grid2">${shut.map(resultCard).join('')}</div>` : ''}${open.length ? `<section class="narrow"><div class="sec-head"><h2>Still to come</h2></div>${pickList(open)}</section>` : ''}</div>`;
}

/* ---------- Standings and one player ---------- */
function standings() {
  main.innerHTML = `<div class="wrap page narrow"><div><h1>Standings</h1><p class="lede">${anyScored() ? 'Everyone’s points if every championship ended today.' : 'The race for bragging rights starts with the first confirmed result.'}</p></div>${joinPrompt()}<div>${standingsBlock()}</div><p><button class="btn plain" data-act="invite">Invite friends</button></p></div>`;
}

function player(id, open) {
  const p = state.players.find((x) => x.id === id);
  if (!p) return state.loaded ? missing() : loading();
  const own = p.id === state.me?.id;
  const mine = own ? { ...p.picks, ...state.picks } : p.picks;
  const s = scorePlayer(state.season, mine, state.results), row = board().find((r) => r.id === id);
  const all = byClosing().filter((c) => locked(c));
  main.innerHTML = `<div class="wrap page narrow"><div><h1>${esc(p.name)}</h1><p class="lede">${ordinal(row.place)} of ${state.players.length} with ${plural(s.total, 'point')}. ${plural(s.settled, 'point')} locked in.</p></div>
${all.length ? `<div class="scroll"><table><thead><tr><th>Prediction</th><th>Pick</th><th class="r">Points</th></tr></thead><tbody>${all.map((c) => { const x = s.byCat[c.id], k = mine[c.id]; return `<tr><td><a href="#/pick/${c.id}">${esc(c.short)}</a></td><td>${k ? (c.type === 'one' ? esc(entry(c, k).name) : `<a href="#/player/${esc(id)}/${c.id}">${esc(entry(c, k[0]).name)} first, see all</a>`) : '<span class="soft">No pick</span>'}</td><td class="r">${x.scored ? `<b>${x.points}</b> of ${x.max}` : '<span class="soft">Not yet</span>'}</td></tr>`; }).join('')}</tbody></table></div>` : `<div class="empty"><h3>Picks are hidden for now</h3><p>${own ? 'Yours are under My picks. ' : ''}Each pick shows here once that prediction closes.</p></div>`}
${open && mine[open] && locked(cat(open)) ? `<section id="detail"><div class="sec-head"><h2>${esc(cat(open).short)}</h2></div>${orderTable(cat(open), s.byCat[open], mine[open])}</section>` : ''}<p><a href="#/standings">Back to the standings</a></p></div>`;
  if (open) $('#detail')?.scrollIntoView();
}

/* ---------- How it works ---------- */
function pointsNow() {
  const row = (c) => { const m = market(c); const best = m && c.options.filter((id) => m.chances[id] !== undefined).sort((x, y) => m.chances[y] - m.chances[x])[0]; return `<tr><td><a href="#/pick/${c.id}">${esc(c.short)}</a></td><td>${m ? esc(m.from.join(' and ')) : '<span class="soft">None yet</span>'}</td><td>${best ? `${esc(entry(c, best).name)}, ${chance(c, best).replace(' chance', '')}` : ''}</td><td class="r"><b>${best ? worth(c, best) : state.season.points.winner}</b></td></tr>`; };
  return `<div class="scroll"><table><thead><tr><th>Prediction</th><th>Odds from</th><th>Favorite</th><th class="r">Pays</th></tr></thead><tbody>${byClosing().map(row).join('')}</tbody></table></div>`;
}

function how() {
  const P = state.season.points, sample = [0.5, 0.25, 0.15, 0.1, P.perChance / P.max];
  main.innerHTML = `<div class="wrap page narrow"><div><h1>How it works</h1></div>
<ol class="steps"><li><div><h3>Make your picks</h3><p>There are 15. Do them all now or a few at a time. You can change a pick until it closes.</p></div></li>
<li><div><h3>Add your name and email</h3><p>We email you a 6-digit code, so there is no password. Your email is never shown to anyone else.</p></div></li>
<li><div><h3>Picks lock when racing starts</h3><p>Each prediction closes when its first event starts. Nobody can see your pick before then.</p></div></li>
<li><div><h3>Watch the standings</h3><p>Results are checked every two hours and points add themselves.</p></div></li></ol>
<section id="points"><div class="sec-head"><h2>Points follow the odds</h2></div><p>The less likely your pick, the more it pays. Points are 10 divided by your pick's chance of winning. The least is ${P.min} and the most is ${P.max}.</p>
<div class="scroll" style="margin:14px 0"><table><thead><tr><th>Chance</th>${sample.map((x, i) => `<th class="r">${Math.round(x * 100)}%${i === sample.length - 1 ? ' or less' : ''}</th>`).join('')}</tr></thead><tbody><tr><td>Points</td>${sample.map((x) => `<td class="r"><b>${oddsPoints(x, P)}</b></td>`).join('')}</tr></tbody></table></div>
<p>When a prediction closes, its points are final and the same for everyone, so picking early or late makes no difference.</p></section>
<section id="odds"><div class="sec-head"><h2>Where the odds come from</h2></div><p>Every prediction uses the first of these that exists:</p>
<div class="scroll" style="margin:14px 0"><table><tbody>
<tr><td><b>1. Prediction markets</b></td><td>Kalshi and Polymarket, checked every two hours. If both cover it, we use the average.</td></tr>
<tr><td><b>2. Sportsbooks</b></td><td>Published betting odds, with each driver's chance added up by brand.</td></tr>
<tr><td><b>3. Our estimate</b></td><td>Worked out from past results, with recent years counting most. Every entry keeps a small chance, including newcomers.</td></tr></tbody></table></div>
<p>An estimate is a fair guess, not a market price. We tried the method on 102 past winners. Its favorite won 34 times, and the winner was in its top three 69 times.</p></section>
<section><div class="sec-head"><h2>What each kind of pick pays</h2></div><div class="scroll"><table><tbody>
<tr><td><b>Winner picks</b></td><td>By the odds.</td></tr>
<tr><td><b>F1 drivers</b></td><td>The champion pays by the odds. Every other place: ${P.exact} if exact, ${P.one} if one place off, ${P.two} if two places off.</td></tr>
<tr><td><b>F1 constructors</b></td><td>The champion pays by the odds. Every other place: ${P.exact * 2} if exact, ${P.one * 2} if one place off, ${P.two * 2} if two places off.</td></tr>
<tr><td><b>NASCAR top 16</b></td><td>The same as F1 drivers, plus ${P.inTop16} for every driver who makes the top 16.</td></tr></tbody></table></div>
<p class="soft" style="margin-top:12px">While a championship is running, you see the points you would have if it ended today. They are locked in when the season ends.</p></section>
<section><div class="sec-head"><h2>Odds right now</h2></div>${pointsNow()}</section>
<section><div class="sec-head"><h2>When each prediction closes</h2></div><div class="scroll"><table><thead><tr><th>Prediction</th><th>Closes, your time</th><th>What counts</th></tr></thead><tbody>${byClosing().map((c) => `<tr><td><a href="#/pick/${c.id}">${esc(c.short)}</a></td><td>${when(c.lockAt)}</td><td>${esc(c.counts[0].toUpperCase() + c.counts.slice(1))}</td></tr>`).join('')}</tbody></table></div></section>
<section><div class="sec-head"><h2>Emails</h2></div><p>You get a reminder before a pick you have missed closes, a copy of your pick when it locks, your score when a result is confirmed, and a short round-up on Mondays when something has changed. Turn any of them off under your name at the top.</p></section>
<section><div class="sec-head"><h2>When a result counts</h2></div><p>A race winner counts once the result has stayed the same for 12 hours, so a late penalty does not catch us out. Championship tables count after 3 hours.</p></section>
${example ? '' : '<p><a href="?example#/standings">See an example league at the end of a season</a>, with made-up friends and the real 2026 results.</p>'}</div>`;
}

/* ---------- Photo credits ---------- */
function credits() {
  // Web addresses in a credit become links. Everything else stays plain text.
  const linked = (t) => t.split(/<?(https?:\/\/[^\s<>]+)>?/).map((x, i) => (i % 2 ? `<a href="${esc(x)}" rel="noopener">${esc(x.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a>` : esc(x))).join('');
  main.innerHTML = `<div class="wrap page narrow"><div><h1>Photo credits</h1><p class="lede">Thank you to these photographers. Photos are cropped to fit.</p></div>${state.credits.length ? `<div class="scroll"><table class="credits"><tbody>${state.credits.map(([who, text]) => `<tr><td><b>${esc(who)}</b></td><td>${linked(text)}</td></tr>`).join('')}</tbody></table></div>` : '<p>There are no photos that need a credit yet.</p>'}</div>`;
}

/* ---------- Joining and settings ---------- */
const OFFLINE = '<p>Sign-ups are not switched on yet. You can make picks now. They stay on this device, and you can enter them once sign-ups open.</p>';

function joinForm(lead) {
  if (!connected || example) return `<h2 id="dialog-title">Join the league</h2>${OFFLINE}`;
  return `<h2 id="dialog-title">${lead || 'Join the league'}</h2><form data-form="start"><label class="f">Name<input name="name" autocomplete="given-name" maxlength="24" required><small>How friends see you in the standings</small></label>
<label class="f">Email<input name="email" type="email" autocomplete="email" inputmode="email" maxlength="120" required><small>For your sign-in code and pick updates. Only the league owner can see it.</small></label><p class="err" role="alert"></p><button class="btn">Email me a code</button><p class="soft">Joined before? Use the same email and your picks come back.</p></form>`;
}
function codeForm(email, name) {
  return `<h2 id="dialog-title">Check your email</h2><form data-form="verify"><input type="hidden" name="email" value="${esc(email)}"><input type="hidden" name="name" value="${esc(name)}"><label class="f">6-digit code<input class="code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" maxlength="7" required><small>Sent to ${esc(email)}. It can take a minute. Look in spam if you can't see it.</small></label><p class="err" role="alert"></p><button class="btn">Sign in</button><button class="linkish" type="button" data-act="restart">Use a different email</button></form>`;
}
function join(afterPick) {
  const d = $('#dialog');
  d.innerHTML = joinForm(afterPick ? 'Saved. Now enter it in the league' : '') + `<p><button class="linkish" type="button" data-act="close">${afterPick ? 'Not now, keep picking' : 'Close'}</button></p>`;
  if (!d.open) d.showModal();
}

function me() {
  if (!state.me) { main.innerHTML = `<div class="wrap page narrow"><div class="panel" data-inline>${joinForm()}</div></div>`; return; }
  const m = state.me;
  const box = (k, t, s) => `<label class="check"><input type="checkbox" name="${k}" ${m[k] ? 'checked' : ''}><span><b>${t}</b><span class="soft">${s}</span></span></label>`;
  main.innerHTML = `<div class="wrap page narrow"><div><h1>${esc(m.name)}</h1><p class="lede">Signed in as ${esc(m.email)}</p></div>
<div class="panel"><form data-form="settings"><label class="f">Name<input name="name" value="${esc(m.name)}" maxlength="24" required></label><h2>Emails</h2>
${box('reminders', 'Reminders', 'Three days and twelve hours before a pick you have not made closes')}${box('results', 'Locks and results', 'A copy of your pick when it locks, and your score when the result is confirmed')}${box('weekly', 'Monday round-up', 'Where you stand, in weeks when something changed')}
<p class="err" role="alert"></p><button class="btn">Save changes</button></form></div>
<div class="acts"><button class="btn plain small" data-act="signout">Sign out</button><button class="btn warn small" data-act="leave">Delete my entry</button></div></div>`;
}

async function stopPage(id, key) {
  main.innerHTML = '<div class="wrap page narrow"><h1>Stop all emails?</h1><p>You stay in the league. You just won’t get reminders, results or round-ups.</p><p><button class="btn" id="stop">Stop all emails</button></p></div>';
  $('#stop').onclick = async (e) => {
    e.target.disabled = true;
    try { await stopEmails(id, key); main.innerHTML = '<div class="wrap page narrow"><h1>Emails stopped</h1><p>Sign in any time to turn them back on.</p><p><a href="#/">Go to the home page</a></p></div>'; } catch (x) { e.target.disabled = false; toast(x.message); }
  };
}

const missing = () => { main.innerHTML = '<div class="wrap page narrow"><h1>That page is not here</h1><p><a href="#/">Go to the home page</a></p></div>'; };
const loading = () => { main.innerHTML = '<p class="loading">Loading…</p>'; };

/* ---------- Getting around ---------- */
const VIEWS = { '': home, picks, pick: pickPage, standings, results, player, how, credits, me, stop: stopPage };
let lastHash = null;

function render(keepPlace) {
  const [view, ...args] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  if (view !== 'pick' || args[0] !== draft?.id) draft = null;
  touched = false;
  (VIEWS[view] || missing)(...args);
  const nav = { '': 'home', picks: 'picks', pick: 'picks', standings: 'standings', player: 'standings', results: 'results' }[view];
  document.querySelectorAll('[data-nav]').forEach((a) => (a.dataset.nav === nav ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  $('#credits').hidden = !state.credits.length;
  $('#who').textContent = state.me ? state.me.name : 'Join';
  $('#notice').innerHTML = example ? '<div class="notice"><p>This is an example: made-up friends and made-up odds, scored on the real 2026 results. <a href="./">Go to the 2027 league</a></p></div>'
    : connected ? '' : '<div class="notice"><p>Try it out: sign-ups are not switched on yet, so picks stay on this device for now.</p></div>';
  document.title = `${$('h1', main)?.textContent || 'Home'} | Podium Picks 2027`;
  if (!keepPlace && lastHash !== null && lastHash !== location.hash && !args[1]) { scrollTo(0, 0); main.focus({ preventScroll: true }); }
  lastHash = location.hash;
}

/* ---------- Light and dark ---------- */
const dark = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => (document.documentElement.dataset.theme || (dark.matches ? 'dark' : 'light')) === 'dark';
function paintTheme() {
  const b = $('#theme'), d = isDark();
  b.setAttribute('aria-label', d ? 'Switch to light mode' : 'Switch to dark mode');
  b.title = b.getAttribute('aria-label');
  b.innerHTML = d ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.500"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.900 4.900 7 7M17 17l2.100 2.100M4.900 19.100 7 17M17 7l2.100-2.100"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500Z"/></svg>';
  $('meta[name=theme-color]').content = d ? '#0A2F86' : '#0A46C7';
}
function switchTheme() {
  const next = isDark() ? 'light' : 'dark';
  // Choosing what the device already uses means "follow the device" again.
  const same = (next === 'dark') === dark.matches;
  if (same) delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = next;
  try { if (same) localStorage.removeItem('podium-theme'); else localStorage.setItem('podium-theme', next); } catch { /* It lasts until the page is closed. */ }
  paintTheme();
}
dark.addEventListener('change', paintTheme);
paintTheme();

let toastTimer;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 4200); }

async function invite() {
  const url = location.origin + location.pathname;
  const text = 'Make your 2027 motorsport predictions and see if you can beat me.';
  try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: 'Podium Picks 2027', text, url }); return; } } catch { return; }
  try { await navigator.clipboard.writeText(url); toast('Link copied. Paste it to your friends.'); } catch { toast(url); }
}

const ACTIONS = {
  invite, theme: switchTheme, join: () => join(), close: () => $('#dialog').close(), restart: (el) => { const box = el.closest('[data-inline]'); if (box) box.innerHTML = joinForm(); else join(); },
  retry: async () => { await refresh(); render(true); },
  fill: () => { const c = cat(draft.id); change(c, [...draft.pick, ...c.options.filter((id) => !draft.pick.includes(id))].slice(0, c.size)); },
  signout: async () => { await signOut(); toast('Signed out.'); location.hash = '#/'; render(); },
  leave: () => { const d = $('#dialog'); d.innerHTML = '<h2 id="dialog-title">Delete your entry?</h2><p>This removes your name, email and all your picks. It can’t be undone.</p><div class="acts"><button class="btn warn" data-act="leaveyes">Delete my entry</button><button class="btn plain" data-act="close">Keep it</button></div>'; d.showModal(); },
  leaveyes: async () => { try { await signOut(true); $('#dialog').close(); toast('Your entry is deleted.'); await refresh(); location.hash = '#/'; render(); } catch (e) { toast(e.message); } },
};

document.addEventListener('click', (e) => {
  const act = e.target.closest('[data-act]');
  if (act) { ACTIONS[act.dataset.act]?.(act); return; }
  if (e.target.closest('#save')) { save(); return; }
  if (!draft) return;
  const c = cat(draft.id);
  const drop = e.target.closest('[data-drop]');
  if (drop) { change(c, draft.pick.filter((id) => id !== drop.dataset.drop)); return; }
  const card = e.target.closest('[data-pick]');
  if (!card) return;
  const id = card.dataset.pick;
  if (c.type === 'one') change(c, id);
  else if (draft.pick.includes(id)) change(c, draft.pick.filter((x) => x !== id));
  else if (draft.pick.length < c.size) change(c, [...draft.pick, id]);
  $(`[data-pick="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
});
document.addEventListener('change', (e) => {
  const sel = e.target.closest('select.pos');
  if (!sel || !draft) return;
  const id = sel.closest('.row').dataset.id, list = draft.pick.filter((x) => x !== id);
  list.splice(Number(sel.value), 0, id);
  change(cat(draft.id), list);
  const moved = $(`.row[data-id="${CSS.escape(id)}"]`);
  moved.scrollIntoView({ block: 'nearest' }); $('select', moved).focus({ preventScroll: true });
});
document.addEventListener('submit', async (e) => {
  const f = e.target; if (!f.dataset.form) return;
  e.preventDefault();
  const v = Object.fromEntries(new FormData(f)), b = $('.btn', f), label = b.textContent, box = f.closest('[data-inline]') || $('#dialog');
  $('.err', f).textContent = ''; b.disabled = true; b.textContent = 'One moment…';
  try {
    if (f.dataset.form === 'start') { await sendCode(v.email, v.name); box.innerHTML = codeForm(v.email, v.name); $('input.code', box).focus(); return; }
    if (f.dataset.form === 'verify') {
      const n = await signIn(v.email, v.name, v.code);
      if ($('#dialog').open) $('#dialog').close();
      toast(n ? `You're in. ${plural(n, 'pick')} entered.` : `You're in, ${state.me.name}.`);
      render(true); await refresh(); render(true); return;
    }
    await saveSettings({ name: v.name, reminders: 'reminders' in v, results: 'results' in v, weekly: 'weekly' in v });
    toast('Changes saved.'); render(true); return;
  } catch (x) { $('.err', f).textContent = x.message; }
  b.disabled = false; b.textContent = label;
});
addEventListener('hashchange', () => { if ($('#dialog').open && !location.hash.startsWith('#/pick')) $('#dialog').close(); render(); });
addEventListener('beforeunload', (e) => { if (draft?.dirty) e.preventDefault(); });

// Fresh data must never wipe something the person is in the middle of.
let touched = false;
main.addEventListener('input', (e) => { if (e.target.closest('form')) touched = true; });
function repaint() {
  if ($('#dialog').open || touched) return;
  if (draft && (draft.dirty || locked(cat(draft.id)) === false && JSON.stringify(state.picks[draft.id]) === JSON.stringify(draft.had ? draft.pick : undefined))) return;
  draft = null;
  render(true);
}
async function tick() { if (document.hidden) return; await refresh(); repaint(); }

(async () => {
  try { await load(); } catch { main.innerHTML = '<div class="wrap page narrow"><h1>The season could not load</h1><p>Check your connection and reload the page.</p></div>'; return; }
  if (example) state.loaded = true;
  render();
  await refresh(); state.loaded = true; repaint();
  setInterval(tick, 120000);
  setInterval(() => { const p = $('.pit'); if (p && !document.hidden) p.outerHTML = pitBoard(); }, 30000);
  document.addEventListener('visibilitychange', tick);
})();
