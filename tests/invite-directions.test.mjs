import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flight, FLY_MS } from '../site/js/invite-directions.js';

test('the plane flies from off screen to its place, leaving the words behind it', () => {
  const place = { rest: 220, width: 30, from: 150, to: 210 };
  const start = flight(0, place);
  assert.equal(start.dx, -250);
  assert.equal(start.words, 0);
  const end = flight(FLY_MS, place);
  assert.ok(end.done && end.dx === 0);
  assert.equal(end.words, 1);
  // gentle waves on the way, gone on landing
  assert.ok(Math.abs(end.dy) < 1e-9 && Math.abs(end.turn) < 1e-9);
  const rises = Array.from({ length: 30 }, (_, i) => flight((i * FLY_MS) / 30, place).dy);
  assert.ok(Math.max(...rises) > 2 && Math.min(...rises) < -2 && Math.max(...rises.map(Math.abs)) < place.width * 0.2);
  let last = start;
  for (let t = 100; t <= FLY_MS; t += 100) {
    const now = flight(t, place);
    assert.ok(now.dx >= last.dx && now.words >= last.words);
    last = now;
  }
});
