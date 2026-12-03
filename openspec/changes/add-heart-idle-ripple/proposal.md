# Proposal

## Why

Once the heart has arrived it sits still. An occasional ripple keeps it alive and invites visitors to tap it.

This is step 2 of 3. **Do not implement until Rae has approved `add-heart-ripple-entrance`**, and revisit this plan against what was approved there.

## What Changes

- While the intro is showing, the heart ripples again, more gently, about every 5 seconds.
- It waits while the visitor is dragging or the photos are gliding, and while the page is hidden.
- No repeating ripple with reduced motion.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `landing-intro`: adds the heart's idle ripple.

## Impact

`site/js/intro.js`, `site/js/glass.js`, `site/css/base.css`, their tests and the README. Depends on step 1.
