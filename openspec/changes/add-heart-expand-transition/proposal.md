# Proposal

## Why

Pressing the heart currently just fades the intro. Rae wants the heart to open up into the home page, as the liquid glass drop does in the reference video.

This is step 3 of 3. Steps 1 and 2 are approved and archived. A flat heart-shaped window was built first and Rae did not like it. On 3 Dec 2026 Rae approved a prototype of a glass lens instead (squeeze 90%, warp 1), and this plan describes that version. The same day, after comparing pink, red and clear, Rae chose a clear heart in place of the rose one.

## What Changes

- The Enter heart is clear glass instead of rose-tinted, resting, expanding and in its fallbacks, with a soft grey shadow.
- Pressing Enter ends any heartbeat in progress, gives the idle "lub-dub", squeezes the heart to 90% of its size from the top of the "dub", then expands without reversing until it covers the screen. This replaces the fade.
- The expanding heart is a glass lens carrying the home page: the hero comes into focus inside it, bends strongly toward the edge, and settles flat once the screen is covered.
- The shape stays a heart throughout, with an outline as thin as the idle heart's.
- Page scrolling stays locked until the screen is covered (today it unlocks when the fade starts).
- Reduced motion still goes straight to the home page. Browsers that cannot draw the lens get a flat heart-shaped window, and those that cannot draw that keep the fade.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `landing-intro`: changes how entering the site looks, and the heart's colour.

## Impact

`site/js/intro.js`, `site/js/glass.js` (reuses the heart outline and the idle beat, stops a running ripple), new drawing code for the lens, `site/css/base.css`, their tests and the README. The hero itself is not changed. The throwaway prototype folders under `tools/` are removed.
