import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wheelPixels, releaseVelocity, decayVelocity } from '../site/js/gesture.js';

const W = 400;

test('release speed comes from the last moment of the swipe, with its direction', () => {
  const left = [{ t: 0, x: 300 }, { t: 50, x: 250 }, { t: 100, x: 200 }];
  assert.equal(releaseVelocity(left, 100), -1); // 100px left in 100ms
  const right = [{ t: 0, x: 0 }, { t: 40, x: 20 }];
  assert.equal(releaseVelocity(right, 40), 0.5);
  // only the last 100ms counts: an early fast part followed by a slow finish is slow
  const slowFinish = [{ t: 0, x: 0 }, { t: 100, x: -400 }, { t: 200, x: -410 }];
  assert.equal(releaseVelocity(slowFinish, 200), -0.1);
});

test('no fling when the finger stopped before lifting, or with too few samples', () => {
  assert.equal(releaseVelocity([{ t: 0, x: 0 }, { t: 50, x: -100 }], 400), 0); // held still for 350ms
  assert.equal(releaseVelocity([{ t: 0, x: 0 }], 0), 0);
  assert.equal(releaseVelocity([], 0), 0);
  assert.equal(releaseVelocity([{ t: 10, x: 0 }, { t: 10, x: -50 }], 10), 0); // same timestamp
});

test('a very fast flick is capped', () => {
  assert.equal(releaseVelocity([{ t: 0, x: 1000 }, { t: 10, x: 0 }], 10), -3);
});

test('momentum slows down smoothly and the same in any frame rate', () => {
  assert.ok(decayVelocity(-1, 16) > -1 && decayVelocity(-1, 16) < 0);
  // two 16ms frames slow it down exactly as much as one 32ms frame
  assert.ok(Math.abs(decayVelocity(decayVelocity(1, 16), 16) - decayVelocity(1, 32)) < 1e-12);
  assert.ok(decayVelocity(1, 2000) < 0.001); // gone after a couple of seconds
});

test('wheel deltas in lines or pages are converted to pixels', () => {
  assert.equal(wheelPixels(30, 0, W), 30);
  assert.equal(wheelPixels(3, 1, W), 48);
  assert.equal(wheelPixels(1, 2, W), W);
});
