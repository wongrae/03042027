import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linesShown, FIRST_AT, LAST_AT } from '../site/js/invite-stack.js';

test('the invite lines appear one by one as the stack moves up the screen', () => {
  assert.equal(linesShown(1000, 800, 6), 0);
  assert.equal(linesShown(FIRST_AT * 800 - 0.01, 800, 6), 1);
  assert.equal(linesShown(((FIRST_AT + LAST_AT) / 2) * 800, 800, 6), 3);
  assert.equal(linesShown(LAST_AT * 800, 800, 6), 6);
  assert.equal(linesShown(-500, 800, 6), 6);
});
