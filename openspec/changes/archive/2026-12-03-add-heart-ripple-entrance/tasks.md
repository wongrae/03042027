# Tasks

## 1. Ripple motion

- [x] 1.1 Add the ripple timeline function and its constants to `site/js/glass.js`; verify tests that it starts small, overshoots, and is exactly at rest by 2 s

## 2. Drawing

- [x] 2.1 Wrap the button, move the canvas behind it and enlarge it (design decision 3), updating `index.html`, `base.css` and the sample patch margin; verify tests pass and headless Chrome screenshots show the resting heart unchanged, with taps and focus ring still following the heart
- [x] 2.2 Add the outline wobble and surface waves to the shader with a loop that runs only while rippling; verify tests that drawing stops once at rest and that `destroy` and context loss cancel the loop

## 3. Arrival

- [x] 3.1 Start the pop on the first photo report, with the 4 s reveal, CSS bounce fallback and reduced-motion case; verify intro tests for each, and that entering mid-ripple works
- [x] 3.2 Describe the ripple and its constants in the README; verify the named constants exist

## 4. Check and approval

- [x] 4.1 In headless Chrome at phone and desktop sizes, capture frames through the ripple with and without `?glass=css`; verify no clipping, blank frames or console errors, and record the result here
  - Result (2026-12-03, Chrome headless, SwiftShader WebGL; phone 390×844 @3x, desktop 1440×900 @2x), frames stepped with a controlled clock: pops from small, overshoots, wobbles and settles with nothing clipped; the resting heart looks as before; `?glass=css` bounces; reduced motion shows it still; taps beside the heart reach the photos; focus ring follows the heart. Console: only the missing favicon and the ReadPixels performance warning, both also present before this change. Softened after the first frames: smaller overshoot (`POP_DECAY_MS`) and fainter rings. Not checked: smoothness on real devices, Safari.
- [x] 4.2 Rae checks on the local preview and a phone, tunes the feel, and records approve or drop here. Step 2 does not start without approval
  - Result (2026-12-03): Rae liked the first liquid version, asked for a heartbeat, compared both on separate local servers and approved the heartbeat. Which devices Rae tried was not recorded.
