// Scoring rules. The website and the email sender both use this one file.
//
// Winner picks: 25 points if right.
// Order picks (F1 drivers, NASCAR): 5 for the exact place, 3 if one place off, 1 if two places off.
//   F1 constructors has half as many rows, so it pays double.
//   NASCAR adds 2 for every driver you put in the top 16 who is in the top 16.

function rowPoints(distance, points) {
  return distance === 0 ? points.exact : distance === 1 ? points.one : distance === 2 ? points.two : 0;
}

// The real finishing order, limited to the entries people could pick from.
function realOrder(cat, result) {
  if (!result || !result.order) return [];
  if (cat.type === 'top16') return result.order.slice(0, cat.size);
  return result.order.filter(function (id) { return cat.options.indexOf(id) >= 0; });
}

function maxPoints(cat, points) {
  if (cat.type === 'one') return points.winner;
  if (cat.type === 'top16') return cat.size * (points.exact + points.inTop16);
  return cat.options.length * points.exact * (cat.double ? 2 : 1);
}

function hasResult(cat, result) {
  if (!result || (result.status !== 'live' && result.status !== 'final')) return false;
  return cat.type === 'one' ? !!result.winner : !!(result.order && result.order.length);
}

// Points for one prediction. `rows` explains each line of an order pick.
function scoreCategory(cat, pick, result, points) {
  var out = { points: 0, max: maxPoints(cat, points), scored: hasResult(cat, result), final: !!result && result.status === 'final', rows: null };
  if (!out.scored || !pick) return out;
  if (cat.type === 'one') {
    out.points = pick === result.winner ? points.winner : 0;
    return out;
  }
  var real = realOrder(cat, result);
  out.rows = pick.map(function (id, i) {
    var at = real.indexOf(id);
    var p = at < 0 ? 0 : rowPoints(Math.abs(at - i), points) * (cat.double ? 2 : 1);
    if (cat.type === 'top16' && at >= 0) p += points.inTop16;
    out.points += p;
    return { id: id, picked: i + 1, actual: at < 0 ? null : at + 1, points: p };
  });
  return out;
}

function scorePlayer(season, picks, results) {
  var total = 0, settled = 0, byCat = {};
  season.categories.forEach(function (cat) {
    var s = scoreCategory(cat, (picks || {})[cat.id], ((results || {}).cats || {})[cat.id], season.points);
    byCat[cat.id] = s;
    total += s.points;
    if (s.final) settled += s.points;
  });
  return { total: total, settled: settled, byCat: byCat };
}

// Everyone, best first. Equal points share a place.
function leaderboard(season, players, results) {
  var rows = players.map(function (p) {
    var s = scorePlayer(season, p.picks, results);
    return { id: p.id, name: p.name, done: p.done, total: s.total, settled: s.settled, byCat: s.byCat };
  });
  rows.sort(function (a, b) { return b.total - a.total || b.settled - a.settled || a.name.localeCompare(b.name); });
  rows.forEach(function (r, i) { r.place = i && rows[i - 1].total === r.total ? rows[i - 1].place : i + 1; });
  return rows;
}

// Is this a complete, valid pick for the category? Used before saving.
function validPick(cat, pick) {
  if (cat.type === 'one') return typeof pick === 'string' && cat.options.indexOf(pick) >= 0;
  var need = cat.type === 'top16' ? cat.size : cat.options.length;
  if (!Array.isArray(pick) || pick.length !== need) return false;
  var seen = {};
  return pick.every(function (id) {
    if (typeof id !== 'string' || cat.options.indexOf(id) < 0 || seen[id]) return false;
    seen[id] = true;
    return true;
  });
}

function isLocked(cat, nowMs) { return nowMs >= Date.parse(cat.lockAt); }

export { rowPoints, realOrder, maxPoints, hasResult, scoreCategory, scorePlayer, leaderboard, validPick, isLocked };
