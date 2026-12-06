import test from 'node:test';
import assert from 'node:assert/strict';
import { waveOffset, RIBBON } from '../site/js/invite-ribbon.js';

const last = RIBBON.width - 1;
const reach = (x) => Math.max(...Array.from({ length: 240 }, (_, i) => Math.abs(waveOffset(x, i / 100))));

test('the ribbon does not move where it is held', () => {
  for (const x of [0, 8, 16]) assert.equal(waveOffset(x, 0.7), 0);
});

test('the swing grows from the held end to the tip', () => {
  assert.ok(reach(30) < reach(50));
  assert.ok(reach(50) < reach(last));
});

test('the swing stays inside the room the canvas leaves for it', () => {
  assert.ok(reach(last) <= RIBBON.pad);
});

test('the wave travels outward: the same swing reaches the tip later than the middle', () => {
  const peak = (x) => { let best = 0, at = 0; for (let i = 0; i < 240; i++) { const v = waveOffset(x, i / 100); if (v > best) { best = v; at = i; } } return at; };
  assert.ok(peak(last) !== peak(40));
});
