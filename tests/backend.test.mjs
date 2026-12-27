import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeGoogle } from './fake-google.mjs';

const T = (s) => Date.parse(s);
const H = 3600e3;
const start = () => fakeGoogle({ now: T('2026-12-28T12:00:00Z') });

test('joining, saving and coming back on another device', () => {
  const g = start();
  assert.equal(g.call({ a: 'start', name: 'Sam', email: 'Sam@Example.com ' }).ok, true);
  assert.equal(g.state.mail[0].to, 'sam@example.com');
  assert.equal(g.call({ a: 'verify', name: 'Sam', email: 'sam@example.com', code: '000000x' }).code, 'code');
  const a = g.call({ a: 'verify', name: 'Sam', email: 'sam@example.com', code: g.code() });
  assert.ok(a.ok && a.token && a.me.name === 'Sam');
  const s = g.call({ a: 'save', token: a.token, picks: { wrc: 'lancia', daytona24: 'ferrari', nope: 'x', 'f1-teams': ['mercedes'] } });
  assert.deepEqual(s.saved, ['wrc']);
  assert.deepEqual(s.refused, { daytona24: 'incomplete', nope: 'unknown', 'f1-teams': 'incomplete' });
  const order = [...g.state.season.categories.find((c) => c.id === 'f1-drivers').options].reverse();
  g.call({ a: 'save', token: a.token, picks: { 'f1-drivers': order } });
  const b = g.join(undefined, 'sam@example.com');
  assert.equal(b.me.id, a.me.id); assert.equal(b.picks.wrc, 'lancia'); assert.deepEqual(b.picks['f1-drivers'], order);
  assert.equal(g.state.sheets.Players.length, 2);
});
test('codes: single use, five tries, fifteen minutes, five sends an hour', () => {
  const g = start(); const e = 'a@b.co';
  g.call({ a: 'start', name: 'Al', email: e }); const code = g.code();
  assert.ok(g.call({ a: 'verify', name: 'Al', email: e, code }).ok);
  assert.equal(g.call({ a: 'verify', name: 'Al', email: e, code }).code, 'code');
  g.call({ a: 'start', email: e }); const c2 = g.code(); const wrong = c2 === '111111' ? '222222' : '111111';
  for (let i = 0; i < 5; i++) assert.equal(g.call({ a: 'verify', email: e, code: wrong }).code, 'code');
  assert.equal(g.call({ a: 'verify', email: e, code: c2 }).code, 'code');
  g.call({ a: 'start', email: e }); const c3 = g.code(); g.state.now += 16 * 60e3;
  assert.equal(g.call({ a: 'verify', email: e, code: c3 }).code, 'code');
  g.call({ a: 'start', email: e }); g.call({ a: 'start', email: e });
  assert.equal(g.call({ a: 'start', email: e }).code, 'slow');
});
test('deadlines are enforced by the server, and picks stay secret until then', () => {
  const g = start(); const a = g.join('Ann', 'ann@x.com'); const b = g.join('Bo', 'bo@x.com');
  g.call({ a: 'save', token: a.token, picks: { wrc: 'ford', wec: 'ferrari' } });
  let l = g.get(); const ann = () => l.players.find((p) => p.name === 'Ann');
  assert.deepEqual(ann().picks, {}); assert.equal(ann().done, 2);
  assert.ok(!JSON.stringify(l).includes('ann@x.com'));
  g.state.now = T('2027-01-21T12:00:00Z'); l = g.get();
  assert.deepEqual(ann().picks, { wrc: 'ford' });
  const late = g.call({ a: 'save', token: b.token, picks: { wrc: 'toyota', wec: 'toyota' } });
  assert.deepEqual(late.refused, { wrc: 'locked' }); assert.deepEqual(late.saved, ['wec']);
});
test('bad input is turned away', () => {
  const g = start(); const a = g.join('Ann', 'ann@x.com');
  assert.equal(g.call({ a: 'start', name: 'ann', email: 'other@x.com' }).code, 'name');
  assert.equal(g.call({ a: 'start', name: 'Z', email: 'z@x.com' }).code, 'name');
  assert.equal(g.call({ a: 'start', name: 'Zed', email: '=cmd@x.com' }).code, 'email');
  assert.equal(g.call({ a: 'me', token: 'guess' }).code, 'signin');
  assert.equal(g.call({ a: 'constructor' }).code, 'unknown'); assert.equal(g.call('{{{').code, 'error');
  const c = g.join('=HYPERLINK("x")<b>', 'h@x.com'); assert.equal(c.me.name, 'HYPERLINKxb');
  assert.equal(g.call({ a: 'stop', id: a.me.id, key: 'no' }).code, 'stop');
});
test('reminders: three days out, then twelve hours out, only for missing picks', () => {
  const g = start(); const a = g.join('Ann', 'ann@x.com'); g.join('Bo', 'bo@x.com');
  g.call({ a: 'save', token: a.token, picks: { wrc: 'ford' } }); g.state.mail.length = 0; g.state.quota = 100;
  g.state.now = T('2027-01-17T12:00:00Z'); g.hourly(); assert.equal(g.state.mail.length, 0);
  g.state.now = T('2027-01-18T13:00:00Z'); g.hourly(); g.hourly();
  assert.deepEqual(g.state.mail.map((m) => [m.to, m.subject]), [['bo@x.com', 'WRC title closes in 3 days']]);
  g.state.now = T('2027-01-21T02:00:00Z'); g.hourly(); g.hourly();
  assert.equal(g.state.mail.length, 2); assert.equal(g.state.mail[1].subject, 'WRC title closes in 10 hours');
  g.state.now = T('2027-01-21T12:30:00Z'); g.hourly(); g.hourly();
  assert.deepEqual(g.state.mail.slice(2).map((m) => [m.to, m.subject]), [['ann@x.com', 'WRC title is locked in']]);
  assert.ok(g.state.mail[2].body.includes('Ford'));
});
test('two predictions that close together make one email', () => {
  const g = start(); const a = g.join('Ann', 'ann@x.com'); g.call({ a: 'save', token: a.token, picks: { wrc: 'ford' } }); g.state.mail.length = 0;
  g.state.now = T('2027-01-28T12:00:00Z'); g.hourly();
  assert.equal(g.state.mail.length, 1); assert.match(g.state.mail[0].subject, /^2 predictions close in/);
});
test('result emails say who won, what you picked, your points and your place', () => {
  const g = start(); const a = g.join('Ann', 'ann@x.com'); const b = g.join('Bo', 'bo@x.com');
  g.call({ a: 'save', token: a.token, picks: { daytona24: 'porsche', wrc: 'ford', imsa: 'bmw' } }); g.call({ a: 'save', token: b.token, picks: { daytona24: 'bmw', wrc: 'ford', imsa: 'bmw' } });
  g.state.now = T('2027-02-01T10:00:00Z'); g.hourly(); g.state.mail.length = 0; g.state.quota = 100;
  g.state.results = { cats: { daytona24: { status: 'final', winner: 'porsche', changedAt: '2027-02-01T09:30:00Z' }, wrc: { status: 'live', winner: 'toyota', changedAt: '2027-01-25T00:00:00Z' } } };
  g.hourly(); g.hourly(); g.state.now += 2 * H; g.hourly();
  assert.deepEqual(g.state.mail.map((m) => m.subject), ['Daytona 24: you scored 25 points', 'Daytona 24: you scored 0 points']);
  assert.ok(g.state.mail[0].body.includes('Porsche won. You picked Porsche. You scored 25 points.')); assert.ok(g.state.mail[0].body.includes('1st of 2'));
  // Monday 1 Feb, 13:00 UTC onwards: weekly round-up, once.
  g.state.mail.length = 0; g.state.now = T('2027-02-01T13:10:00Z'); g.hourly(); g.state.now += H; g.hourly();
  assert.deepEqual(g.state.mail.map((m) => m.subject), ['You are 1st of 2 this week', 'You are 2nd of 2 this week']);
});
test('email choices, the stop link, and leaving', () => {
  const g = start(); const a = g.join('Ann', 'ann@x.com'); const b = g.join('Bo', 'bo@x.com');
  assert.equal(g.call({ a: 'settings', token: a.token, reminders: false }).me.reminders, false);
  g.state.mail.length = 0; g.state.now = T('2027-01-18T13:00:00Z'); g.hourly();
  assert.deepEqual(g.state.mail.map((m) => m.to), ['bo@x.com']);
  const [, id, key] = g.state.mail[0].htmlBody.match(/#\/stop\/([^/"]+)\/([^"]+)/);
  assert.ok(g.call({ a: 'stop', id, key }).ok);
  g.state.now = T('2027-01-21T02:00:00Z'); g.hourly(); assert.equal(g.state.mail.length, 1);
  assert.equal(g.call({ a: 'settings', token: b.token, name: 'Bobby' }).me.name, 'Bobby');
  assert.ok(g.call({ a: 'leave', token: b.token }).ok);
  assert.deepEqual(g.get().players.map((p) => p.name), ['Ann']); assert.equal(g.call({ a: 'me', token: b.token }).code, 'signin');
});
test('when emails run out for the day, the rest go out the next day', () => {
  const g = start(); for (const n of ['Ann', 'Bob', 'Cat', 'Dan']) g.join(n, `${n.toLowerCase()}@x.com`);
  g.state.mail.length = 0; g.state.quota = 17; g.state.now = T('2027-01-18T13:00:00Z'); g.hourly();
  assert.equal(g.state.mail.length, 2); assert.equal(g.state.quota, 15);
  g.state.quota = 100; g.state.now += 20 * H; g.hourly(); assert.equal(g.state.mail.length, 4);
});
test('keeps working when the website cannot be reached', () => {
  const g = start(); const a = g.join('Ann', 'ann@x.com'); g.state.down = true; g.clearCache();
  assert.deepEqual(g.call({ a: 'save', token: a.token, picks: { wrc: 'ford' } }).saved, ['wrc']); g.hourly();
});
test('running set-up twice keeps one timer and the data', () => {
  const g = start(); g.join('Ann', 'ann@x.com'); g.setup(); assert.equal(g.state.triggers.length, 1); assert.equal(g.get().players.length, 1);
});
test('names that look like dates stay as typed', () => {
  const g = start(); const a = g.join('May 5', 'may@x.com'); g.call({ a: 'save', token: a.token, picks: { wrc: 'ford' } });
  assert.equal(g.get().players[0].name, 'May 5');
  g.call({ a: 'settings', token: a.token, name: '10-12', weekly: false }); const m = g.call({ a: 'me', token: a.token });
  assert.equal(m.me.name, '10-12'); assert.equal(m.me.weekly, false); assert.equal(m.picks.wrc, 'ford'); assert.equal(g.get().players[0].name, '10-12');
});
test('emails use the odds, and wait if the odds cannot be read', () => {
  const g = start(); const a = g.join('Ann', 'ann@x.com'); const b = g.join('Bo', 'bo@x.com');
  g.call({ a: 'save', token: a.token, picks: { daytona24: 'bmw' } }); g.call({ a: 'save', token: b.token, picks: { daytona24: 'porsche' } });
  g.state.season.categories.forEach((c) => { if (c.id !== 'daytona24') c.lockAt = '2027-12-01T00:00:00Z'; }); g.clearCache();
  g.state.mail.length = 0; g.state.quota = 100; g.state.odds = { cats: { daytona24: { chances: { porsche: 0.5, bmw: 0.16, cadillac: 0.34 } } } };
  g.state.now = T('2027-01-30T19:00:00Z'); g.hourly();
  assert.ok(g.state.mail[0].body.includes('BMW. Worth up to 63 points.')); assert.ok(g.state.mail[1].body.includes('Porsche. Worth up to 20 points.'));
  g.state.mail.length = 0; g.state.results = { cats: { daytona24: { status: 'final', winner: 'bmw', changedAt: '2027-02-02T09:30:00Z' } } };
  const odds = g.state.odds; g.state.odds = null; g.state.now = T('2027-02-02T10:00:00Z'); g.hourly(); assert.equal(g.state.mail.length, 0);
  g.state.odds = odds; g.state.now += H; g.hourly();
  assert.deepEqual(g.state.mail.map((m) => m.subject), ['Daytona 24: you scored 63 points', 'Daytona 24: you scored 0 points']);
  assert.ok(g.state.mail[1].body.includes('You picked Porsche, which would have paid 20.'));
});
