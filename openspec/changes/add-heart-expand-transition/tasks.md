# Tasks

## 1. Window (the fallback)

- [x] 1.1 Confirm steps 1 and 2 are approved and archived, and update this plan if needed; verify `openspec validate add-heart-expand-transition` passes
- [x] 1.2 Add pure functions for the end size and the hole's path; verify tests that all corners are inside the final heart for tall, wide and square screens
- [x] 1.3 Animate the hole in `intro.js` with locking until the end, repeat-press handling, reduced motion and fade fallback; verify intro tests for each and that everything is removed afterwards

## 2. Press movement

- [ ] 2.1 Replace the press beat and hand-off with the idle "lub-dub", the squeeze to 0.9 and growth only, for the lens, the window and the fade; verify tests that the size changes direction only as specified, that pressing at rest, mid-arrival and mid-idle beat does not jump, that no idle beat follows, that the idle heart's glow fades out in the squeeze, that the flat window's rim has no rose line, and that reduced motion has no beat

## 3. Glass lens

- [ ] 3.1 Port the lens from the prototype into the site: distance texture, still picture of the home page, shader and timeline with named constants; verify tests for the curve, the end size and that everything is released afterwards
- [ ] 3.2 Prepare the lens after the heart arrives; verify a test that the press builds nothing already prepared, and measure the delay on a first press
- [ ] 3.3 Choose lens, window or fade, including lost graphics and no picture; verify a test for each, with no blank screen
- [ ] 3.4 Check frames at phone and desktop sizes and time the entrance; verify a thin heart outline, no pink glow during the growth, nothing left in the corners, no shift at the hand-over, no console errors and no more than 1.7 s, and record the result here
- [ ] 3.5 Update the README on entering the site; verify the named constants exist
- [ ] 3.6 Remove `tools/heart-glass-prototype/` and `tools/heart-glass-prototype-liquid/`; verify nothing refers to them

## 4. Check and approval

- [ ] 4.1 Rae checks smoothness and feel on the local preview, an iPhone and an Android phone, including the first press, and records approve or drop here
