// Reads result tables from Wikipedia pages.
import { parse } from 'node-html-parser';

const HEAD = /^H[2-6]$/;

export const norm = (s) => String(s || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/ø/g, 'o').replace(/[.'’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

const text = (el) => el.textContent.replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

export function readTables(html) {
  const root = parse(html);
  root.querySelectorAll('sup, style, script, .mw-editsection, .sortkey, .flagicon').forEach((e) => e.remove());
  const out = [];
  let path = [];
  const walk = (node) => {
    for (const el of node.childNodes) {
      if (el.nodeType !== 1) continue;
      if (HEAD.test(el.tagName)) {
        const level = Number(el.tagName[1]);
        path = path.filter((h) => h.level < level).concat({ level, text: text(el) });
      } else if (el.tagName === 'TABLE' && /wikitable/.test(el.getAttribute('class') || '')) {
        out.push({ heading: path.map((h) => h.text).join(' > '), rows: grid(el) });
      } else walk(el);
    }
  };
  walk(root);
  return out;
}

// Spread merged cells out so every row has every column.
function grid(table) {
  const trs = table.querySelectorAll('tr').filter((tr) => tr.closest('table') === table);
  const rows = trs.map(() => []);
  trs.forEach((tr, r) => {
    let c = 0;
    for (const cell of tr.childNodes) {
      if (cell.nodeType !== 1 || !/^T[HD]$/.test(cell.tagName)) continue;
      while (rows[r][c] !== undefined) c++;
      const span = (n) => Math.max(1, Math.min(60, parseInt(cell.getAttribute(n) || '1', 10) || 1));
      const t = text(cell);
      for (let y = 0; y < span('rowspan') && r + y < rows.length; y++) {
        for (let x = 0; x < span('colspan'); x++) rows[r + y][c + x] = t;
      }
      c += span('colspan');
    }
  });
  return rows.map((row) => Array.from(row, (v) => v ?? ''));
}

const findCol = (rows, re) => {
  for (const row of rows.slice(0, 3)) {
    const i = row.findIndex((c) => re.test(c));
    if (i >= 0) return i;
  }
  return -1;
};

// The outright winner's row from a race page: the results table whose first car did the most laps.
export function raceWinner(html) {
  let best = null;
  for (const { heading, rows } of readTables(html)) {
    const pos = findCol(rows, /^(pos|finish|fin)\b/i);
    const laps = findCol(rows, /^laps$/i);
    const car = findCol(rows, /^(car|chassis|vehicle|manufacturer|make)$/i);
    const driver = findCol(rows, /^drivers?$/i);
    if (pos < 0 || laps < 0 || (car < 0 && driver < 0)) continue;
    const first = rows.find((r) => /^1\b/.test(r[pos] || '') && /^\d+$/.test((r[laps] || '').replace(/\D+$/, '')));
    if (!first) continue;
    const n = parseInt(first[laps], 10);
    // At least ten classified finishers, so a sprint or sideshow table can't win.
    const classified = rows.filter((r) => /^\d+/.test(r[pos] || '')).length;
    if (classified < 10 || (best && best.laps >= n)) continue;
    best = { heading, laps: n, car: car < 0 ? '' : first[car], driver: driver < 0 ? '' : first[driver] };
  }
  return best;
}

// A championship table, best first: [{ name, points }].
export function standings(html, headingPattern, nameCol = /^(manufacturer|constructor|driver)s?$/i) {
  const re = new RegExp(headingPattern, 'i');
  for (const { heading, rows } of readTables(html)) {
    if (!re.test(heading)) continue;
    const name = findCol(rows, nameCol);
    const pos = findCol(rows, /^pos/i);
    if (name < 0 || pos < 0) continue;
    let pts = -1;
    for (const row of rows.slice(0, 3)) { const i = row.findLastIndex((c) => /^(points|pts)\b/i.test(c)); if (i >= 0) { pts = i; break; } }
    if (pts < 0) continue;
    const seen = new Set();
    const list = [];
    for (const row of rows) {
      if (!/^\d+/.test(row[pos] || '') || !row[name] || seen.has(row[name])) continue;
      const points = parseFloat((row[pts] || '').replace(/[^\d.].*$/, ''));
      if (!Number.isFinite(points)) continue;
      seen.add(row[name]);
      list.push({ name: row[name], points });
    }
    if (list.length) return list;
  }
  return null;
}

export function matchBrand(label, brands, options) {
  const t = norm(label);
  if (!t) return null;
  for (const id of options) if (id !== 'other' && (brands[id]?.match || []).some((m) => t.includes(norm(m)))) return id;
  return options.includes('other') ? 'other' : null;
}

export function matchDriver(label, drivers, options) {
  const t = norm(label);
  if (!t) return null;
  for (const id of options) if (id !== 'other-driver' && t.startsWith(norm(drivers[id].name))) return id;
  const words = (n) => { const w = norm(n).split(' ').filter((x) => x !== 'jr'); return [w[0], w[w.length - 1]]; };
  const [f, l] = words(label);
  for (const id of options) {
    if (id === 'other-driver') continue;
    const [df, dl] = words(drivers[id].name);
    if (dl === l && df[0] === f[0]) return id;
  }
  return null;
}
