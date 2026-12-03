# Proposal

## Why

After its arrival heartbeat the heart sits still. A soft, regular heartbeat keeps it alive and invites visitors to tap it.

This is step 2 of 3. Step 1 (the arrival heartbeat) was approved and archived as `2026-12-03-add-heart-ripple-entrance`.

## What Changes

- While the intro is showing, the heart gives a single soft "lub-dub" every 3 seconds.
- It beats in place: no growing in again, and gentler than on arrival.
- It keeps the same time while the visitor is touching or dragging and while the photos are gliding. It stops while the page is hidden.
- No idle heartbeat with reduced motion.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `landing-intro`: adds the heart's idle heartbeat.

## Impact

`site/js/glass.js`, `site/js/intro.js`, `site/css/base.css`, their tests and the README.
