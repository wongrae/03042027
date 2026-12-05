import { test } from 'node:test';
import assert from 'node:assert/strict';
import { target, advance, reaches, END, SPEED, PEN_AT } from '../site/js/invite-timeline.js';
import { TIMELINE_PEN } from '../site/js/invite-timeline-pen.js';

test('the timeline pen follows the scroll, at a limited speed, and never backs up', () => {
  assert.equal(target(PEN_AT * 800, 400, 800), 0);
  assert.equal(target(PEN_AT * 800 - 200, 400, 800), 0.5);
  assert.equal(target(-5000, 400, 800), END);
  assert.equal(advance(0.2, 1, 0.5), 0.2 + SPEED * 0.5);
  assert.equal(advance(0.2, 0.25, 1), 0.25);
  assert.equal(advance(0.6, 0.1, 1), 0.6);
});

test('the heart finishes without more scrolling, and so does everything at the end of the page', () => {
  assert.ok(target(PEN_AT * 800 - 399, 400, 800) < 1);
  assert.equal(target(PEN_AT * 800 - 400, 400, 800), END); // the pen has just reached the heart
  assert.equal(target(PEN_AT * 800 - 200, 400, 800, true), END); // nothing left to scroll
});

test('the pen reaches the three times in order, top to bottom', () => {
  const at = [229, 644, 1140].map((y) => reaches(y, TIMELINE_PEN));
  assert.ok(at[0] > 0 && at[0] < at[1] && at[1] < at[2] && at[2] < 1, String(at));
});
