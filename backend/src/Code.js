/**
 * Podium Picks 2027: saves everyone's picks in this Google Sheet and sends the emails.
 * Nothing in here needs editing. Set-up steps: https://github.com/johnlbabineau-cmd/podium-picks-2027#switch-on-sign-ups-and-emails
 *
 * @OnlyCurrentDoc
 */

var SITE = 'https://johnlbabineau-cmd.github.io/podium-picks-2027/';
var HOUR = 3600 * 1000;
var KEEP_FOR_SIGN_IN = 15; // Emails held back each day so friends can always get a sign-in code.
var MAX_PLAYERS = 200;
var BUNDLED_SEASON = /*SEASON*/null;

/* ---------- Run this once ---------- */

function setup() {
  sheet('Players'); sheet('Picks'); sheet('Sessions'); sheet('Sent');
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'hourly') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('hourly').timeBased().everyHours(1).create();
  loadSeason();
  console.log('Set-up finished. Emails left today: ' + MailApp.getRemainingDailyQuota());
}

/* ---------- The sheet ---------- */

var COLUMNS = {
  Players: ['id', 'name', 'email', 'joined', 'reminders', 'results', 'weekly', 'stopKey'],
  Picks: ['id', 'name', 'saved'],
  Sessions: ['key', 'id', 'created'],
  Sent: ['key', 'when'],
};

function sheet(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var s = ss.getSheetByName(name);
  if (!s) {
    s = ss.insertSheet(name);
    var head = COLUMNS[name].concat(name === 'Picks' ? BUNDLED_SEASON.categories.map(function (c) { return c.id; }) : []);
    s.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    s.setFrozenRows(1);
  }
  return s;
}

function readAll(name) {
  var values = sheet(name).getDataRange().getValues();
  var head = values.shift().map(String);
  return values.map(function (v, i) {
    var row = { _row: i + 2 };
    head.forEach(function (h, c) { row[h] = v[c]; });
    return row;
  }).filter(function (r) { return r.id || r.key; });
}

// Saved as plain text, so Google never turns a name like "May 5" into a date.
function writeRow(s, row, values) {
  s.getRange(row, 1, 1, values.length).setNumberFormat('@').setValues([values.map(String)]);
}

function addRow(name, obj) {
  var s = sheet(name);
  var head = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].map(String);
  writeRow(s, s.getLastRow() + 1, head.map(function (h) { return obj[h] === undefined ? '' : obj[h]; }));
}

function setCells(name, row, obj) {
  var s = sheet(name);
  var head = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].map(String);
  var extra = Object.keys(obj).filter(function (k) { return head.indexOf(k) < 0; });
  if (extra.length) { head = head.concat(extra); writeRow(s, 1, head); }
  var now = s.getRange(row, 1, 1, head.length).getValues()[0];
  writeRow(s, row, head.map(function (h, i) { return obj[h] === undefined ? now[i] : obj[h]; }));
}

function picksOf(row, season) {
  var out = {};
  if (!row) return out;
  season.categories.forEach(function (cat) {
    var v = String(row[cat.id] === undefined ? '' : row[cat.id]);
    if (!v) return;
    var pick = cat.type === 'one' ? v : v.split(', ');
    if (validPick(cat, pick)) out[cat.id] = pick;
  });
  return out;
}

/* ---------- Season and results, read from the website ---------- */

function fetchJson(file) {
  var r = UrlFetchApp.fetch(SITE + 'data/' + file + '?t=' + Date.now(), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error(file + ' answered ' + r.getResponseCode());
  return JSON.parse(r.getContentText());
}

// Kept for ten minutes. If the site can't be reached, the last good copy is used.
function loadSeason() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('season');
  if (hit) return JSON.parse(hit);
  var season = BUNDLED_SEASON;
  try {
    var live = fetchJson('season.json');
    if (live && live.categories && live.categories.length) {
      live.categories.forEach(function (c) { delete c.crews; delete c.source; delete c.market; });
      season = live;
      cache.put('season-backup', JSON.stringify(live), 21600);
    }
  } catch (e) {
    console.log('Using saved season: ' + e.message);
    var backup = cache.get('season-backup');
    if (backup) season = JSON.parse(backup);
  }
  cache.put('season', JSON.stringify(season), 600);
  return season;
}

function category(season, id) {
  return season.categories.filter(function (c) { return c.id === id; })[0];
}

/* ---------- What the website asks for ---------- */

function doGet() { return reply(league()); }

function doPost(e) {
  var out;
  try {
    var q = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var actions = { league: league, start: start, verify: verify, me: me, save: save, settings: settings, signout: signOut, leave: leave, stop: stop };
    if (!Object.prototype.hasOwnProperty.call(actions, q.a)) throw problem('unknown', 'That request was not understood.');
    out = q.a === 'league' ? league() : locked(function () { return actions[q.a](q); });
  } catch (err) {
    if (!err.code) console.error(err.stack || err);
    out = { ok: false, code: err.code || 'error', message: err.code ? err.message : 'Something went wrong. Try again in a minute.' };
  }
  return reply(out);
}

function reply(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function problem(code, message) { var e = new Error(message); e.code = code; return e; }

function locked(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw problem('busy', 'The league is busy. Try again in a few seconds.');
  try { return fn(); } finally { lock.releaseLock(); }
}

function hash(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

function cleanEmail(v) {
  var e = String(v || '').trim().toLowerCase();
  if (e.length > 120 || !/^[a-z0-9][a-z0-9._%+-]*@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(e)) throw problem('email', 'Check that email address.');
  return e;
}

function cleanName(v) {
  var n = String(v || '').replace(/[^\p{L}\p{N} .'’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  if (n.length < 2 || !/^[\p{L}\p{N}]/u.test(n)) throw problem('name', 'Enter a name with at least 2 letters.');
  return n;
}

// Everyone's names, and their picks for predictions that have already closed.
function league() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('league');
  if (hit) { var l = JSON.parse(hit); l.now = Date.now(); return l; }
  var season = loadSeason();
  var now = Date.now();
  var picks = {};
  readAll('Picks').forEach(function (r) { picks[r.id] = picksOf(r, season); });
  var players = readAll('Players').map(function (p) {
    var mine = picks[p.id] || {};
    var shown = {};
    season.categories.forEach(function (c) { if (isLocked(c, now) && mine[c.id]) shown[c.id] = mine[c.id]; });
    return { id: String(p.id), name: String(p.name), done: Object.keys(mine).length, picks: shown };
  });
  var out = { ok: true, now: now, players: players };
  try { cache.put('league', JSON.stringify(out), 60); } catch (e) { /* Too big to keep. It is worked out again next time. */ }
  return out;
}

// Step 1 of signing in: email a 6-digit code.
function start(q) {
  var email = cleanEmail(q.email);
  var cache = CacheService.getScriptCache();
  var tries = Number(cache.get('sends:' + hash(email)) || 0);
  if (tries >= 5) throw problem('slow', 'Too many codes for this email. Try again in an hour.');
  if (MailApp.getRemainingDailyQuota() < 1) throw problem('quota', 'The league has sent all its emails for today. Try again tomorrow.');
  var known = readAll('Players').some(function (p) { return p.email === email; });
  if (!known && q.name) nameIsFree(cleanName(q.name));
  if (!known && readAll('Players').length >= MAX_PLAYERS) throw problem('full', 'This league is full.');
  var code = ('00000' + (parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 12), 16) % 1000000)).slice(-6);
  cache.put('sends:' + hash(email), String(tries + 1), 3600);
  cache.put('code:' + hash(email), JSON.stringify({ code: code, wrong: 0 }), 900);
  MailApp.sendEmail({
    to: email, name: 'Podium Picks 2027', subject: code + ' is your Podium Picks code',
    body: 'Your code is ' + code + '. It works for 15 minutes.\n\nIf you did not ask for this, ignore this email.',
    htmlBody: page('Your sign-in code', '<p style="font-size:38px;font-weight:800;letter-spacing:6px;margin:8px 0 12px">' + code + '</p><p>It works for 15 minutes. If you did not ask for this, ignore this email.</p>'),
  });
  return { ok: true };
}

function nameIsFree(name) {
  if (readAll('Players').some(function (p) { return String(p.name).toLowerCase() === name.toLowerCase(); })) throw problem('name', 'Someone already plays as ' + name + '. Add an initial.');
}

// Step 2: check the code, and create the player if they are new.
function verify(q) {
  var email = cleanEmail(q.email);
  var cache = CacheService.getScriptCache();
  var key = 'code:' + hash(email);
  var saved = JSON.parse(cache.get(key) || 'null');
  if (!saved) throw problem('code', 'That code has run out. Ask for a new one.');
  if (String(q.code || '').replace(/\D/g, '') !== saved.code) {
    saved.wrong++;
    if (saved.wrong >= 5) cache.remove(key); else cache.put(key, JSON.stringify(saved), 900);
    throw problem('code', saved.wrong >= 5 ? 'Too many wrong tries. Ask for a new code.' : 'That code is not right. Check the newest email.');
  }
  var player = readAll('Players').filter(function (p) { return p.email === email; })[0];
  if (!player) {
    if (!String(q.name || '').trim()) throw problem('new', 'You are new here. Add your name to join.');
    var name = cleanName(q.name);
    nameIsFree(name);
    player = { id: 'p' + Utilities.getUuid().slice(0, 8), name: name, email: email, joined: new Date().toISOString(), reminders: 'yes', results: 'yes', weekly: 'yes', stopKey: Utilities.getUuid() };
    addRow('Players', player);
    addRow('Picks', { id: player.id, name: name });
    cache.remove('league');
  }
  cache.remove(key);
  var token = Utilities.getUuid() + Utilities.getUuid();
  addRow('Sessions', { key: hash(token), id: player.id, created: new Date().toISOString() });
  var out = profile(player);
  out.token = token;
  return out;
}

function who(q) {
  var h = hash(String(q.token || ''));
  var s = readAll('Sessions').filter(function (r) { return r.key === h; })[0];
  var p = s && readAll('Players').filter(function (r) { return r.id === s.id; })[0];
  if (!p) throw problem('signin', 'Sign in again to save your picks.');
  return p;
}

function on(v) { return String(v).toLowerCase() !== 'no'; }

function profile(p) {
  var season = loadSeason();
  var row = readAll('Picks').filter(function (r) { return r.id === p.id; })[0];
  return { ok: true, now: Date.now(), me: { id: String(p.id), name: String(p.name), email: p.email, reminders: on(p.reminders), results: on(p.results), weekly: on(p.weekly) }, picks: picksOf(row, season) };
}

function me(q) { return profile(who(q)); }

// Save picks. Anything past its deadline is refused here, whatever the person's own clock says.
function save(q) {
  var p = who(q);
  var season = loadSeason();
  var now = Date.now();
  var write = {}, saved = [], refused = {};
  Object.keys(q.picks || {}).slice(0, 40).forEach(function (id) {
    var cat = category(season, id);
    if (!cat) refused[id] = 'unknown';
    else if (isLocked(cat, now)) refused[id] = 'locked';
    else if (!validPick(cat, q.picks[id])) refused[id] = 'incomplete';
    else { write[id] = cat.type === 'one' ? q.picks[id] : q.picks[id].join(', '); saved.push(id); }
  });
  if (saved.length) {
    var row = readAll('Picks').filter(function (r) { return r.id === p.id; })[0];
    if (!row) { addRow('Picks', { id: p.id, name: p.name }); row = readAll('Picks').filter(function (r) { return r.id === p.id; })[0]; }
    write.saved = new Date().toISOString();
    setCells('Picks', row._row, write);
    SpreadsheetApp.flush();
    CacheService.getScriptCache().remove('league');
  }
  var out = profile(p);
  out.saved = saved;
  out.refused = refused;
  return out;
}

function settings(q) {
  var p = who(q);
  var set = {};
  ['reminders', 'results', 'weekly'].forEach(function (k) { if (typeof q[k] === 'boolean') { set[k] = q[k] ? 'yes' : 'no'; p[k] = set[k]; } });
  if (q.name && cleanName(q.name) !== p.name) {
    var name = cleanName(q.name);
    if (name.toLowerCase() !== String(p.name).toLowerCase()) nameIsFree(name);
    set.name = name; p.name = name;
    var row = readAll('Picks').filter(function (r) { return r.id === p.id; })[0];
    if (row) setCells('Picks', row._row, { name: name });
    CacheService.getScriptCache().remove('league');
  }
  setCells('Players', p._row, set);
  return profile(p);
}

function dropRows(name, test) {
  var s = sheet(name);
  readAll(name).filter(test).map(function (r) { return r._row; }).reverse().forEach(function (n) { s.deleteRow(n); });
}

function signOut(q) {
  var h = hash(String(q.token || ''));
  dropRows('Sessions', function (r) { return r.key === h; });
  return { ok: true };
}

function leave(q) {
  var p = who(q);
  ['Sessions', 'Picks', 'Players'].forEach(function (n) { dropRows(n, function (r) { return r.id === p.id; }); });
  CacheService.getScriptCache().remove('league');
  return { ok: true };
}

// The "stop these emails" link.
function stop(q) {
  var p = readAll('Players').filter(function (r) { return r.id === q.id && r.stopKey === q.key; })[0];
  if (!p) throw problem('stop', 'That link is no longer valid.');
  setCells('Players', p._row, { reminders: 'no', results: 'no', weekly: 'no' });
  return { ok: true };
}

/* ---------- Emails, checked every hour ---------- */

function hourly() {
  locked(function () { sendDue(Date.now()); });
}

function sendDue(now) {
  var season = loadSeason();
  var results = { cats: {} };
  var scoresReady = true; // Never email a score without both the results and the odds.
  try { results = fetchJson('results.json'); season.odds = fetchJson('odds.json').cats || {}; } catch (e) { scoresReady = false; console.log('No scores this hour: ' + e.message); }
  var done = {};
  readAll('Sent').forEach(function (r) { done[r.key] = true; });
  var picks = {};
  readAll('Picks').forEach(function (r) { picks[r.id] = picksOf(r, season); });
  var players = readAll('Players').map(function (p) { p.picks = picks[p.id] || {}; return p; });
  var board = leaderboard(season, players, results);
  var place = {};
  board.forEach(function (r) { place[r.id] = r; });
  var left = MailApp.getRemainingDailyQuota() - KEEP_FOR_SIGN_IN;

  function send(p, keys, subject, html) {
    if (left <= 0) return; // Not marked as sent, so it goes out when more emails are allowed.
    try {
      MailApp.sendEmail({ to: p.email, name: 'Podium Picks 2027', subject: subject, htmlBody: page(subject, html, p), body: plain(html) + '\n\n' + SITE });
    } catch (e) { console.error('Could not email ' + p.name + ': ' + e.message); return; }
    left--;
    keys.forEach(function (k) { done[k] = true; addRow('Sent', { key: k, when: new Date(now).toISOString() }); });
  }

  players.forEach(function (p) {
    var closing = [], keys = [], closed = [], closedKeys = [], settled = [], settledKeys = [];
    season.categories.forEach(function (c) {
      var until = Date.parse(c.lockAt) - now;
      var r = (results.cats || {})[c.id] || {};
      // Not picked yet: one nudge three days out, one twelve hours out.
      if (on(p.reminders) && until > 0 && until <= 72 * HOUR && !p.picks[c.id] && now - Date.parse(p.joined) > 3 * HOUR) {
        var k = (until <= 12 * HOUR ? 'last' : 'soon') + ':' + c.id + ':' + p.id;
        if (!done[k]) { closing.push(c); keys.push(k); }
      }
      // Just closed: a copy of what they picked.
      var lk = 'closed:' + c.id + ':' + p.id;
      if (scoresReady && on(p.results) && until <= 0 && until > -36 * HOUR && p.picks[c.id] && !done[lk]) { closed.push(c); closedKeys.push(lk); }
      // Result confirmed.
      var rk = 'result:' + c.id + ':' + p.id;
      if (scoresReady && on(p.results) && r.status === 'final' && p.picks[c.id] && now - Date.parse(r.changedAt) < 5 * 24 * HOUR && !done[rk]) { settled.push(c); settledKeys.push(rk); }
    });

    if (closing.length) {
      var hours = Math.max(1, Math.round(Math.min.apply(null, closing.map(function (c) { return Date.parse(c.lockAt) - now; })) / HOUR));
      var time = hours <= 36 ? hours + (hours === 1 ? ' hour' : ' hours') : Math.round(hours / 24) + ' days';
      send(p, keys, closing.length === 1 ? closing[0].short + ' closes in ' + time : closing.length + ' predictions close in ' + time,
        '<p>You have not made ' + (closing.length === 1 ? 'this pick' : 'these picks') + ' yet:</p>' + closing.map(function (c) {
          return row(c.short, link('#/pick/' + c.id, 'Make this pick'));
        }).join('') + '<p>After that it scores 0, so take a guess even if you are not sure. Long shots pay the most.</p>');
    }
    if (closed.length) {
      send(p, closedKeys, closed.length === 1 ? closed[0].short + ' is locked in' : closed.length + ' of your picks are locked in',
        '<p>These can no longer be changed. Here is what you went with:</p>' + closed.map(function (c) { return row(c.short, esc(pickText(season, c, p.picks[c.id])) + '. Worth up to <b>' + pts(maxPoints(c, season.points, season.odds, p.picks[c.id])) + '</b>.'); }).join('') +
        '<p>' + link('#/results', 'See what everyone else picked') + '</p>');
    }
    if (settled.length) {
      var mine = place[p.id];
      var won = settled.reduce(function (n, c) { return n + mine.byCat[c.id].points; }, 0);
      var one = settled[0];
      send(p, settledKeys, settled.length === 1 ? one.short + ': you scored ' + pts(mine.byCat[one.id].points) : settled.length + ' results are in: you scored ' + pts(won),
        settled.map(function (c) {
          var r = results.cats[c.id];
          var s = mine.byCat[c.id];
          var what = c.type === 'one'
            ? esc(winnerText(season, c, r)) + ' won. You picked ' + esc(pickText(season, c, p.picks[c.id])) + (s.points ? '.' : ', which would have paid ' + s.max + '.')
            : 'Final standings confirmed.';
          return row(c.short, what + ' You scored <b>' + pts(s.points) + '</b>' + (c.type === 'one' ? '.' : ' out of ' + s.max + '.'));
        }).join('') + '<p>You are ' + ordinal(mine.place) + ' of ' + board.length + ' with ' + pts(mine.total) + '.</p><p>' + link('#/standings', 'See the standings') + '</p>');
    }
  });

  // Mondays, if anything changed in the last week: where everyone stands.
  var d = new Date(now);
  var fresh = season.categories.some(function (c) { var r = (results.cats || {})[c.id] || {}; return (r.status === 'live' || r.status === 'final') && now - Date.parse(r.changedAt) < 7 * 24 * HOUR; });
  if (scoresReady && d.getUTCDay() === 1 && d.getUTCHours() >= 13 && fresh && board.length > 1) {
    var week = d.toISOString().slice(0, 10);
    players.forEach(function (p) {
      var k = 'week:' + week + ':' + p.id;
      if (!on(p.weekly) || done[k] || !Object.keys(p.picks).length) return;
      var m = place[p.id];
      var top = board.slice(0, 5);
      if (top.indexOf(m) < 0) top = top.concat([m]);
      send(p, [k], 'You are ' + ordinal(m.place) + ' of ' + board.length + ' this week',
        top.map(function (r) { return row(r.place + '. ' + esc(r.name) + (r === m ? ' (you)' : ''), '<b>' + pts(r.total) + '</b>'); }).join('') +
        '<p>' + pts(m.settled) + ' of yours ' + (m.settled === 1 ? 'is' : 'are') + ' locked in. The rest can still move as the championships go on.</p><p>' + link('#/standings', 'See the full standings') + '</p>');
    });
  }
}

function pts(n) { return n + (n === 1 ? ' point' : ' points'); }
function ordinal(n) { var t = n % 100; return n + (t > 10 && t < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function entry(season, cat, id) { return ((cat.kind === 'driver' ? season.drivers : cat.kind === 'team' ? season.teams : season.brands)[id] || {}).name || id; }
function pickText(season, cat, pick) {
  if (cat.type === 'one') return entry(season, cat, pick);
  return pick.slice(0, 3).map(function (id, i) { return (i + 1) + '. ' + entry(season, cat, id); }).join(', ') + ' and ' + (pick.length - 3) + ' more';
}
function winnerText(season, cat, r) {
  return r.winner && r.winner.indexOf('other') !== 0 && r.winner !== 'not-listed' ? entry(season, cat, r.winner) : r.winnerName || 'Someone else';
}
function link(hashPath, label) { return '<a href="' + SITE + hashPath + '" style="color:#0A46C7;font-weight:700">' + label + '</a>'; }
function row(left, right) { return '<p style="margin:0;padding:12px 0;border-top:1px solid #D5DCE8"><b>' + left + '</b><br>' + right + '</p>'; }
function plain(html) { return html.replace(/<br>|<\/p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').trim(); }

function page(title, html, p) {
  var foot = p ? '<p style="font-size:13px;color:#51637A;padding:0 24px">You get this because you entered Podium Picks 2027. <a style="color:#51637A" href="' + SITE + '#/me">Choose which emails you get</a> or <a style="color:#51637A" href="' + SITE + '#/stop/' + p.id + '/' + p.stopKey + '">stop them all</a>.</p>' : '';
  return '<div style="background:#E8EDF7;padding:24px 12px;font-family:Verdana,Arial,sans-serif;font-size:16px;line-height:1.5;color:#0E1B33"><div style="max-width:520px;margin:auto">' +
    '<div style="background:#15171A;color:#FFE600;padding:14px 24px;font-weight:800;font-size:18px;border-radius:8px 8px 0 0">Podium Picks 2027</div>' +
    '<div style="background:#fff;padding:20px 24px;border-radius:0 0 8px 8px"><h1 style="font-size:22px;line-height:1.25;margin:0 0 12px">' + esc(title) + '</h1>' + html + '</div>' + foot + '</div></div>';
}

/* ---------- Scoring rules, copied from the website ---------- */

/*SCORING*/
