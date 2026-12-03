# Tasks

## 1. Soft heartbeat

- [x] 1.1 Let the ripple take beats, length, strength and grow-in, and add the idle settings; verify tests that the arrival is unchanged, and the idle beat has two peaks, never goes below resting size and is at rest by 1.2 s
- [x] 1.2 Add the soft CSS beat for when the glass is not running; verify a test that it can play again each time, and headless Chrome frames with and without `?glass=css`

## 2. Idle timer

- [x] 2.1 Add the repeating timer and interval constant, unaffected by interaction or gliding, stopping for hidden page, reduced motion and entering; verify tests with a fake clock for each, that nothing draws between beats and no timer is left after entering
- [x] 2.2 Document the interval and idle beat in the README; verify the named constants exist

## 3. Check and approval

- [x] 3.1 In headless Chrome, watch the intro for 30 seconds with and without dragging; verify the timing and no console errors, and record the result here

  Result (3 Dec 2026, headless Chrome, 390 × 844, with and without `?glass=css`): soft beats started every 3.0 s, both left alone and through a mouse drag of about 14 s (Rae asked that dragging no longer delay the beat), peaking at 1.084 times resting size and never below it. The only console error was the local server's missing `favicon.ico`. 227 tests pass. Smoothness while dragging on a phone is not covered by this check.

- [x] 3.2 Rae checks on the local preview and a phone, tunes interval and strength, and records approve or drop here. Step 3 does not start without approval

  Approved by Rae (3 Dec 2026), with the beat every 3 s, unaffected by dragging, at the current strength.
