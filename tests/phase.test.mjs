import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getPhase, daysToGo, resolveNow } from '../site/js/phase.js';

const cfg = {
  weddingDate: '2027-04-03T00:00:00+08:00',
  rsvpDeadline: '2027-03-01T23:59:59+08:00',
};
const at = (iso) => Date.parse(iso);

test('before the RSVP deadline is Phase 1', () => {
  assert.equal(getPhase(at('2026-10-13T00:00:00+08:00'), cfg), 1);
  assert.equal(getPhase(at('2027-03-01T23:59:58+08:00'), cfg), 1);
});

test('on or after the deadline and before the wedding is Phase 2', () => {
  assert.equal(getPhase(at('2027-03-01T23:59:59+08:00'), cfg), 2);
  assert.equal(getPhase(at('2027-03-20T12:00:00+08:00'), cfg), 2);
  assert.equal(getPhase(at('2027-04-02T23:59:59+08:00'), cfg), 2);
});

test('on or after the wedding date is Phase 3', () => {
  assert.equal(getPhase(at('2027-04-03T00:00:00+08:00'), cfg), 3);
  assert.equal(getPhase(at('2027-04-04T09:00:00+08:00'), cfg), 3);
  assert.equal(getPhase(at('2030-01-01T00:00:00+08:00'), cfg), 3);
});

test('phase is the same instant whichever offset it is written in', () => {
  // 2027-04-02T16:00:00Z is exactly 2027-04-03 00:00 in Singapore
  assert.equal(getPhase(at('2027-04-02T15:59:59Z'), cfg), 2);
  assert.equal(getPhase(at('2027-04-02T16:00:00Z'), cfg), 3);
  // the same instants as seen from London / Los Angeles
  assert.equal(getPhase(at('2027-04-02T17:00:00+01:00'), cfg), 3);
  assert.equal(getPhase(at('2027-04-02T09:00:00-07:00'), cfg), 3);
  assert.equal(getPhase(at('2027-04-02T08:59:59-07:00'), cfg), 2);
});

test('config dates written in another offset still compare correctly', () => {
  const utcCfg = { weddingDate: '2027-04-02T16:00:00Z', rsvpDeadline: '2027-03-01T15:59:59Z' };
  assert.equal(getPhase(at('2027-03-01T23:59:59+08:00'), utcCfg), 2);
  assert.equal(getPhase(at('2027-04-03T00:00:00+08:00'), utcCfg), 3);
});

test('days to go counts calendar days to the wedding', () => {
  assert.equal(daysToGo(at('2027-01-31T00:00:00+08:00'), cfg), 62);
  assert.equal(daysToGo(at('2027-01-31T23:59:59+08:00'), cfg), 62);
});

test('days to go is 1 all through the day before', () => {
  assert.equal(daysToGo(at('2027-04-02T00:00:00+08:00'), cfg), 1);
  assert.equal(daysToGo(at('2027-04-02T23:59:59+08:00'), cfg), 1);
});

test('days to go never goes negative once the wedding has started', () => {
  assert.equal(daysToGo(at('2027-05-01T00:00:00+08:00'), cfg), 0);
});

const loc = (hostname, search) => ({ hostname, search });

test('?now= overrides the clock on localhost and 127.0.0.1', () => {
  assert.equal(resolveNow(loc('localhost', '?now=2027-04-03'), 1), at('2027-04-03T00:00:00+08:00'));
  assert.equal(resolveNow(loc('127.0.0.1', '?now=2027-03-20T12:00'), 1), at('2027-03-20T12:00:00+08:00'));
  assert.equal(resolveNow(loc('localhost', '?now=2027-03-20T12:00:00Z'), 1), at('2027-03-20T12:00:00Z'));
});

test('a date-only ?now= is read as Singapore midnight and lands in the right phase', () => {
  const ms = resolveNow(loc('localhost', '?now=2027-04-03'), 0);
  assert.equal(getPhase(ms, cfg), 3);
  assert.equal(getPhase(resolveNow(loc('localhost', '?now=2027-03-20'), 0), cfg), 2);
  assert.equal(getPhase(resolveNow(loc('localhost', '?now=2026-12-01'), 0), cfg), 1);
});

test('?now= is ignored on any non-local host', () => {
  assert.equal(resolveNow(loc('raeandrayven.github.io', '?now=2027-04-03'), 42), 42);
  assert.equal(resolveNow(loc('example.com', '?now=2027-04-03'), 42), 42);
  assert.equal(resolveNow(loc('localhost.evil.com', '?now=2027-04-03'), 42), 42);
});

test('missing or invalid ?now= falls back to the given clock', () => {
  assert.equal(resolveNow(loc('localhost', ''), 42), 42);
  assert.equal(resolveNow(loc('localhost', '?now=banana'), 42), 42);
  assert.equal(resolveNow(loc('localhost', '?other=1'), 42), 42);
});

const memStore = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
};

test('a ?now= preview is remembered for the session on localhost so it carries to other pages', () => {
  const s = memStore();
  assert.equal(resolveNow(loc('localhost', '?now=2027-04-03'), 1, s), at('2027-04-03T00:00:00+08:00'));
  // a later page with no query string still previews the same date
  assert.equal(resolveNow(loc('localhost', ''), 1, s), at('2027-04-03T00:00:00+08:00'));
  // a new ?now= replaces it
  assert.equal(resolveNow(loc('localhost', '?now=2027-03-20'), 1, s), at('2027-03-20T00:00:00+08:00'));
  assert.equal(resolveNow(loc('localhost', ''), 1, s), at('2027-03-20T00:00:00+08:00'));
});

test('?now= with no value clears the remembered preview', () => {
  const s = memStore();
  resolveNow(loc('localhost', '?now=2027-04-03'), 1, s);
  assert.equal(resolveNow(loc('localhost', '?now='), 99, s), 99);
  assert.equal(resolveNow(loc('localhost', ''), 99, s), 99);
});

test('an invalid ?now= keeps the previous preview and does not store garbage', () => {
  const s = memStore();
  resolveNow(loc('localhost', '?now=2027-04-03'), 1, s);
  assert.equal(resolveNow(loc('localhost', '?now=banana'), 99, s), 99);
  assert.equal(resolveNow(loc('localhost', ''), 99, s), at('2027-04-03T00:00:00+08:00'));
});

test('nothing is stored or read on non-local hosts', () => {
  const s = memStore();
  s.setItem('rr.now', '2027-04-03');
  assert.equal(resolveNow(loc('example.com', '?now=2027-04-03'), 42, s), 42);
  assert.equal(resolveNow(loc('example.com', ''), 42, s), 42);
  const s2 = memStore();
  resolveNow(loc('example.com', '?now=2027-04-03'), 42, s2);
  assert.equal(s2.getItem('rr.now'), null);
});

test('blocked storage still supports the query-string preview', () => {
  const blocked = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
  assert.equal(resolveNow(loc('localhost', '?now=2027-04-03'), 1, blocked), 1); // falls back safely
  assert.equal(resolveNow(loc('localhost', ''), 1, blocked), 1);
});
