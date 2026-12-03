# Proposal

## Why

The intro's glass heart is simply there when the page opens. Rae wants it to arrive the way the circle does at the start of an After Effects liquid glass tutorial (https://www.youtube.com/watch?v=kwqmhA1f17g): it appears and ripples like liquid, then settles. After trying that, Rae chose to have it beat like a heart.

This is step 1 of 3. Step 2 (`add-heart-idle-ripple`) and step 3 (`add-heart-expand-transition`) wait for Rae's approval of the step before.

## What Changes

- When the intro opens and the photos are in place, the heart grows in and beats twice ("lub-dub, lub-dub"): each beat swells it, shakes its outline and sends waves across its surface, bending the photos behind, then it settles into today's heart.
- Where the bending glass cannot run, the heart beats in the same rhythm without bending.
- With reduced motion, the heart just appears, as today.
- The heart stays usable throughout.

The video itself could not be viewed while planning (only its title), so the motion follows Rae's description and is tuned with Rae on the preview.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `landing-intro`: adds how the Enter button arrives.

## Impact

- `site/js/glass.js` (ripple in the drawing, canvas larger than the button), `site/js/intro.js`, `site/css/base.css`, `site/index.html` (wrapper around the button).
- Tests (`tests/glass.test.mjs`, `tests/intro.test.mjs`, `tests/fake-gl.mjs`) and README.
- No new dependencies.
