import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ink, inkPath, DRAW_MS, DRY_AFTER_MS, DRY_MS, BLANK_MS, SOFT } from '../site/js/invite-circle.js';

test('the date circle dries behind the pen, stays blank, then draws again', () => {
  assert.deepEqual(ink(0), { to: 0, dry: 0 });
  assert.deepEqual(ink(DRY_AFTER_MS / 2).dry, 0);
  assert.ok(DRY_AFTER_MS < DRAW_MS);
  // while the pen is drawing, drying has begun but never catches up with it
  for (let t = DRY_AFTER_MS + 50; t <= DRAW_MS; t += 50) {
    const { to, dry } = ink(t);
    assert.ok(dry > 0 && dry < to, `at ${t}ms`);
  }
  assert.deepEqual(ink(DRY_AFTER_MS + DRY_MS / 2), { to: ink(DRY_AFTER_MS + DRY_MS / 2).to, dry: (1 + SOFT) / 2 });
  assert.deepEqual(ink(DRY_AFTER_MS + DRY_MS), { to: 0, dry: 0 });
  const cycle = DRY_AFTER_MS + DRY_MS + BLANK_MS;
  assert.deepEqual(ink(cycle + DRAW_MS / 2), ink(DRAW_MS / 2));
});

test('the ink path covers only the stretch asked for', () => {
  const pen = [[0, 0, 2], [10, 0, 2], [20, 0, 2], [30, 0, 2]];
  assert.equal(inkPath(0, 0, pen, 1), '');
  assert.equal(inkPath(0.7, 0.5, pen, 1), '');
  const xs = inkPath(0, 0.5, pen, 1).match(/-?[\d.]+/g).map(Number).filter((_, i) => i % 2 === 0);
  assert.equal(Math.min(...xs), -1);
  assert.equal(Math.max(...xs), 16); // halfway (15) plus the round end
});
