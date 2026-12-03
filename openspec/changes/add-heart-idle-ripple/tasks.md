# Tasks

## 1. Idle timer

- [ ] 1.1 Confirm step 1 is approved and archived, and update this plan if its ripple changed; verify `openspec validate add-heart-idle-ripple` passes
- [ ] 1.2 Add the restartable timer and its constants, with pauses for interaction, gliding, hidden page, reduced motion and entering; verify tests with a fake clock for each, and no timer left after entering
- [ ] 1.3 Add the gentle ripple and the CSS bounce fallback; verify tests for both and that nothing draws between ripples
- [ ] 1.4 Document the interval and strength in the README; verify the named constants exist

## 2. Check and approval

- [ ] 2.1 In headless Chrome, watch the intro for 30 seconds with and without dragging; verify the timing and no console errors, and record the result here
- [ ] 2.2 Rae checks on the local preview and a phone, tunes interval and strength, and records approve or drop here. Step 3 does not start without approval
