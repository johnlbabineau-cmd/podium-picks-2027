// A small stand-in for Google's services, so the email script can be tested without a Google account.
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';

const here = (p) => new URL(`../${p}`, import.meta.url);

export function fakeGoogle({ now = Date.now(), quota = 100, results = { cats: {} }, odds = { cats: {} }, season } = {}) {
  const state = { now, quota, results, odds, season: season || JSON.parse(fs.readFileSync(here('site/data/season.json'))), mail: [], sheets: {}, triggers: [], down: false };
  const cache = new Map();
  class FakeDate extends Date {
    constructor(...a) { if (a.length) super(...a); else super(state.now); }
    static now() { return state.now; }
  }
  const makeSheet = (name) => {
    const rows = [];
    // Like the real thing: unless a cell is set to plain text, "May 5" becomes a date.
    const plain = new Set();
    const guess = (v) => (typeof v === 'string' && (/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2}$/.test(v) || /^\d{1,2}-\d{1,2}$/.test(v)) ? new Date(2026, 4, 5) : v);
    const api = {
      getLastRow: () => rows.length,
      getLastColumn: () => Math.max(1, ...rows.map((r) => r.length)),
      getMaxRows: () => 1000,
      setFrozenRows() {},
      getDataRange: () => ({ getValues: () => { const w = api.getLastColumn(); return rows.map((r) => Array.from({ length: w }, (_, i) => r[i] ?? '')); } }),
      appendRow: (r) => { rows.push(r.map(guess)); },
      deleteRow: (n) => { rows.splice(n - 1, 1); },
      getRange: (r, c, h = 1, w = 1) => {
        const range = {
          getValues: () => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => rows[r - 1 + y]?.[c - 1 + x] ?? '')),
          setValues: (v) => { v.forEach((line, y) => { rows[r - 1 + y] ??= []; line.forEach((x, i) => { rows[r - 1 + y][c - 1 + i] = plain.has(`${r + y},${c + i}`) ? x : guess(x); }); }); return range; },
          setValue: (v) => range.setValues([[v]]), setFontWeight: () => range,
          setNumberFormat: (f) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (f === '@') plain.add(`${r + y},${c + x}`); return range; },
        };
        return range;
      },
    };
    state.sheets[name] = rows;
    return api;
  };
  const sheets = {};
  const ss = { getSheetByName: (n) => sheets[n] || null, insertSheet: (n) => (sheets[n] = makeSheet(n)) };
  const ctx = vm.createContext({
    console: { log() {}, error: (...a) => console.error(...a) }, Date: FakeDate,
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, flush() {} },
    CacheService: { getScriptCache: () => ({
      get: (k) => { const v = cache.get(k); return v && v.until > state.now ? v.v : null; },
      put: (k, v, s) => { if (v.length > 100000) throw new Error('too big'); cache.set(k, { v, until: state.now + s * 1000 }); },
      remove: (k) => cache.delete(k) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Utilities: { getUuid: () => crypto.randomUUID(), DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, computeDigest: (_, s) => [...crypto.createHash('sha256').update(s).digest()].map((b) => (b > 127 ? b - 256 : b)) },
    MailApp: { getRemainingDailyQuota: () => state.quota, sendEmail: (m) => { if (state.quota < 1) throw new Error('quota'); state.quota--; state.mail.push(m); } },
    ScriptApp: { getProjectTriggers: () => state.triggers, deleteTrigger: (t) => state.triggers.splice(state.triggers.indexOf(t), 1), newTrigger: (f) => ({ timeBased: () => ({ everyHours: () => ({ create: () => state.triggers.push({ getHandlerFunction: () => f }) }) }) }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ setMimeType: () => t }) },
    UrlFetchApp: { fetch: (u) => { if (state.down) throw new Error('site down'); const o = u.includes('season.json') ? state.season : u.includes('odds.json') ? state.odds : state.results; if (!o) throw new Error('missing'); return { getResponseCode: () => 200, getContentText: () => JSON.stringify(o) }; } },
  });
  vm.runInContext(fs.readFileSync(here('backend/Code.gs'), 'utf8'), ctx);
  ctx.setup();
  return {
    state,
    call: (q) => JSON.parse(ctx.doPost({ postData: { contents: typeof q === 'string' ? q : JSON.stringify(q) } })),
    get: () => JSON.parse(ctx.doGet({})),
    hourly: () => ctx.hourly(), setup: () => ctx.setup(),
    clearCache: () => cache.clear(),
    code: () => state.mail.at(-1).subject.match(/^\d{6}/)[0],
    join(name, email) { this.call({ a: 'start', name, email }); return this.call({ a: 'verify', name, email, code: this.code() }); },
  };
}
