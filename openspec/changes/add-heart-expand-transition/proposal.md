# Proposal

## Why

Pressing the heart currently just fades the intro. Rae wants the heart to open up into the home page, as the circle does in the reference video.

This is step 3 of 3. **Do not implement until Rae has approved `add-heart-idle-ripple`**, and revisit this plan against what was approved before it.

## What Changes

- Pressing Enter makes the heart grow from the middle into a heart-shaped window showing the home page and hero, with a glassy rim, until it covers the screen. This replaces the fade.
- The shape stays a heart throughout.
- Page scrolling stays locked until the window has opened (today it unlocks when the fade starts).
- Reduced motion still goes straight to the home page; browsers that cannot draw the window keep the fade.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `landing-intro`: changes how entering the site looks.

## Impact

`site/js/intro.js`, `site/js/glass.js` (reuses the heart outline), `site/css/base.css`, their tests and the README. The hero itself is not changed.
