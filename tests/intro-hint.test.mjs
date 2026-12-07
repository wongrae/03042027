// The intro's swiping fingertip (site/js/intro-hint.js), with a hand-cranked clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { initIntroHint, FIRST_MS, REPLAY_MS, PRESS_MS, SWIPE_MS, LIFT_MS } from '../site/js/intro-hint.js';

function setup({ reduced = false } = {}) {
  const timers = new Map();
  const frames = new Map();
  let id = 0;
  const win = {
    matchMedia: () => ({ matches: reduced }),
    setTimeout: (fn, ms) => { timers.set(++id, { fn, ms }); return id; },
    clearTimeout: (i) => timers.delete(i),
    requestAnimationFrame: (fn) => { frames.set(++id, fn); return id; },
    cancelAnimationFrame: (i) => frames.delete(i),
  };
  const handlers = {};
  const section = {
    clientWidth: 400,
    clientHeight: 800,
    addEventListener: (type, fn) => { handlers[type] = fn; },
    removeEventListener: (type) => { delete handlers[type]; },
  };
  let dot = null;
  const intro = {
    ownerDocument: { hidden: false, createElement: () => ({ style: {}, setAttribute() {}, remove() { dot = null; } }) },
    append: (el) => { dot = el; },
  };
  const moved = { x: 0, y: 0 };
  const hint = initIntroHint({ intro, section, win, move: (x, y) => { moved.x += x; moved.y += y; } });
  /** The delay of the one swipe waiting to happen, or null. */
  const waiting = () => [...timers.values()][0]?.ms ?? null;
  /** Fires the waiting timer and runs the swipe to its end. */
  const play = () => {
    const [[key, { fn }]] = timers;
    timers.delete(key);
    fn();
    for (let t = 0; frames.size; t += 50) {
      const [[frame, step]] = frames;
      frames.delete(frame);
      step(t);
      assert.ok(t < PRESS_MS + SWIPE_MS + LIFT_MS + 100, 'the swipe ends');
    }
  };
  return { hint, handlers, moved, waiting, play, dot: () => dot };
}

test('the swipe moves the wall sideways, plays a second time, then stops', () => {
  const { hint, moved, waiting, play } = setup();
  hint.start();
  assert.equal(waiting(), FIRST_MS);
  play();
  const once = moved.x;
  assert.ok(once < -100);
  assert.equal(waiting(), REPLAY_MS);
  play();
  assert.ok(Math.abs(moved.x - 2 * once) < 0.001);
  assert.equal(waiting(), null);
});

test('a tap puts the swipe off; a real drag ends it for good', () => {
  const { hint, handlers, waiting } = setup();
  hint.start();
  handlers.pointerdown({ clientX: 10, clientY: 10 });
  assert.equal(waiting(), null);
  handlers.pointermove({ clientX: 12, clientY: 11 });
  handlers.pointerup();
  assert.equal(waiting(), REPLAY_MS);
  handlers.pointerdown({ clientX: 10, clientY: 10 });
  handlers.pointermove({ clientX: 60, clientY: 10 });
  assert.equal(waiting(), null);
  assert.deepEqual(Object.keys(handlers), []);
});

test('entering removes the fingertip and anything waiting', () => {
  const { hint, waiting, dot } = setup();
  hint.start();
  hint.stop();
  assert.equal(waiting(), null);
  assert.equal(dot(), null);
});

test('no swipe with reduced motion', () => {
  const { hint, waiting } = setup({ reduced: true });
  hint.start();
  assert.equal(waiting(), null);
});
