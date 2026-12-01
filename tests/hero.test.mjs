import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  scrollProgress, canScrub, initHero, trackVh, videoProgress, lockedViewportHeight,
  HOLD_VH, POLAROID_START_S, RUN_VH_PER_SECOND, POLAROID_VH_PER_SECOND,
} from '../site/js/hero.js';

test('progress is 0 at the top of the hero and 1 once the pinned stage has been scrolled through', () => {
  // track 2250px tall, stage 900px → 1350px of scrubbing
  assert.equal(scrollProgress(0, 2250, 900), 0);
  assert.equal(scrollProgress(-675, 2250, 900), 0.5);
  assert.equal(scrollProgress(-1350, 2250, 900), 1);
});

test('progress is proportional to scroll position in both directions', () => {
  const at = (scrollY) => scrollProgress(-scrollY, 2250, 900);
  const down = [0, 270, 540, 810, 1080, 1350].map(at);
  assert.deepEqual(down.map((p) => Math.round(p * 100)), [0, 20, 40, 60, 80, 100]);
  const up = [1350, 1080, 810, 540, 270, 0].map(at);
  assert.deepEqual(up, [...down].reverse()); // reversible: same value at the same position
});

test('progress is clamped before and after the hero', () => {
  assert.equal(scrollProgress(300, 2250, 900), 0); // hero still below the viewport top
  assert.equal(scrollProgress(-5000, 2250, 900), 1); // scrolled well past
});

test('a track no taller than its stage cannot scrub (no divide by zero)', () => {
  assert.equal(scrollProgress(-100, 900, 900), 0);
  assert.equal(scrollProgress(-100, 500, 900), 0);
  assert.equal(scrollProgress(-100, NaN, 900), 0);
});

const fakeWin = ({ reduce = false, clip = true } = {}) => ({
  matchMedia: (q) => ({ matches: reduce && q.includes('prefers-reduced-motion') }),
  CSS: { supports: (prop, value) => clip && prop === 'overflow-x' && value === 'clip' },
});

test('scrubbing is allowed only without reduced-motion and with sticky-friendly overflow support', () => {
  assert.equal(canScrub(fakeWin()), true);
  assert.equal(canScrub(fakeWin({ reduce: true })), false);
  assert.equal(canScrub(fakeWin({ clip: false })), false);
  assert.equal(canScrub(undefined), false);
  assert.equal(canScrub({}), false);
});

test('without a video, or when scrubbing is not allowed, the hero is left untouched', () => {
  let touched = false;
  const hero = new Proxy({}, { get() { touched = true; return () => {}; } });
  for (const opts of [
    { src: null, hero, win: fakeWin() },
    { src: '', hero, win: fakeWin() },
    { src: './img/hero.mp4', hero, win: fakeWin({ reduce: true }) },
    { src: './img/hero.mp4', hero, win: fakeWin({ clip: false }) },
    { src: './img/hero.mp4', hero: null, win: fakeWin() },
  ]) {
    const h = initHero(opts);
    assert.equal(h.active, false);
    assert.equal(h.progress(), 0);
    h.destroy(); // safe to call
  }
  assert.equal(touched, false, 'inactive hero must not be modified');
});

test('the scroll track fits both paces, plus the end hold', () => {
  assert.equal(HOLD_VH, 12.5);
  assert.equal(POLAROID_START_S, 1);
  assert.equal(RUN_VH_PER_SECOND, 121);
  assert.equal(POLAROID_VH_PER_SECOND, 121 / 6);
  assert.equal(trackVh(1.88), 239 + HOLD_VH); // 100 + 1s * 121 + 0.88s * 121/6
  assert.equal(trackVh(0.5), 161 + HOLD_VH); // ends before the polaroid: running pace only
  assert.equal(trackVh(NaN), 250 + HOLD_VH);
  assert.equal(trackVh(0), 250 + HOLD_VH);
});

test('the polaroid scrubs six times as fast as the running part, with no jump between them', () => {
  const d = 1.88;
  const total = RUN_VH_PER_SECOND + (d - 1) * POLAROID_VH_PER_SECOND; // vh of scrubbing
  const timeAt = (vh) => videoProgress(vh / total, d) * d;
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
  near(timeAt(0), 0);
  near(timeAt(60.5), 0.5);
  near(timeAt(121), 1); // the polaroid starts
  near(timeAt(121 + 121 / 12), 1.5); // a sixth of the scrolling for the same half second
  near(timeAt(total), d);
  assert.equal(videoProgress(1, d), 1);
  assert.equal(videoProgress(0.5, 0.8), 0.5); // no polaroid: one even pace
  assert.equal(videoProgress(0.5, NaN), 0.5);
});

test('with a hold, progress reaches the last frame early and stays there', () => {
  // track 2475px, stage 900px, hold 225px → 1350px of scrubbing, then 225px on the last frame
  assert.equal(scrollProgress(0, 2475, 900, 225), 0);
  assert.equal(scrollProgress(-675, 2475, 900, 225), 0.5);
  assert.equal(scrollProgress(-1350, 2475, 900, 225), 1);
  assert.equal(scrollProgress(-1500, 2475, 900, 225), 1); // inside the hold
  assert.equal(scrollProgress(-1575, 2475, 900, 225), 1); // end of the track
  assert.equal(scrollProgress(-675, 2475, 900, NaN), scrollProgress(-675, 2475, 900)); // bad hold = none
});

test('the hero height is locked: toolbars showing never shrink it, hiding them can grow it', () => {
  let h = lockedViewportHeight(0, 0, 430, 760); // first measurement
  assert.equal(h, 760);
  h = lockedViewportHeight(h, 430, 430, 860); // toolbars hide: page grows
  assert.equal(h, 860);
  h = lockedViewportHeight(h, 430, 430, 760); // toolbars come back: ignored
  assert.equal(h, 860);
  h = lockedViewportHeight(h, 430, 932, 380); // rotated: start over
  assert.equal(h, 380);
  assert.equal(lockedViewportHeight(500, 430, 430, 0), 500); // bad reading: keep
  assert.equal(lockedViewportHeight(0, 0, 430, NaN), 0);
});
