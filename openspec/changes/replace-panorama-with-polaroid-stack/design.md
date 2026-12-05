# Design

## Context

- `site/js/panorama.js` fills a full-width section outside `.column` and sets `touch-action: pan-y`, so the browser keeps vertical pans. `site/js/gesture.js` already provides flick speed and wheel units.
- The intro's photo wall uses cut-out prints (`site/img/photo-field/NN.webp`, transparent around the print), made by `npm run photos` from scans on a `#F3F3F3` backdrop. The page background is `#F3F3F5`.
- That cut-out accepts only upright mini, square and wide prints. Rae's reference video includes a mini lying sideways.
- See proposal.md for motivation and `specs/polaroid-stack/spec.md` for behaviour.

## Goals / Non-Goals

**Goals:**
- Movement that is fully reversible and can later take momentum without redoing the animation.
- A prototype on a real phone before Rae prepares the final scans.

**Non-Goals:**
- Momentum that adds several polaroids per flick.
- A hand, motion blur, a tabletop background, tapping or dragging individual polaroids, or opening one full screen.

## Decisions

### New module, not an extension of the panorama
The panorama is a looping translated strip; the stack is finite, layered and per-card. Little would survive but the input handling, which `polaroid-stack.js` follows (touch slop, mostly-sideways test, pointer capture for mouse). Plain DOM images moved with CSS transforms: no canvas, WebGL or animation library.

### One progress number drives everything
`p` runs from 0 (empty pile) to N (every polaroid on it). A pure function maps `p` to every card's position, angle and shadow. For card `i` (from 0), with `u = p − i + 1`:

| `u` | Card |
|---|---|
| ≤ 0 | out of view, right of the window |
| 0 → 1 | slides into the peek position |
| 1 → 2 | travels from the peek to its resting place |
| ≥ 2 | resting on the stack |

Input only changes `p`. Reversing is therefore free, and the travel retraces itself exactly. Alternative: triggered CSS animations per card; rejected, as they can't follow a finger or be caught halfway.

### Release and settling
- A drag changes `p` by `−dx × 1.2 / travel`, where `travel` is the peek-to-rest distance: the card runs a little ahead of the finger. Exact 1:1 felt lethargic on a phone.
- The drag is limited to one whole step either side of the current target (the whole number `p` rests at or is settling toward). This gives one per swipe, while a second quick swipe still counts. Past 0 or N it resists and springs back.
- On release the target moves one step if the card was dragged more than a bit over a fifth of the way or flicked (`releaseVelocity`); then `p` eases to it in 480 ms, or as little as 400 ms after a quick flick.
- A cancelled pointer (the browser took it as a scroll) returns to the target it had.

Later momentum mode replaces only this part: let `p` coast with `decayVelocity` without the one-step limit, then settle on a whole number.

### Trackpad
Wheel events carry no finger-lift, and momentum keeps arriving. So `p` doesn't follow the wheel: sideways movement past a small threshold steps once, and the rest of that swipe is ignored. A new swipe is told by a pause, a change of direction, or the speed picking up again after it had died down.

### macOS three-finger drag
It reaches the page as a mouse drag whose button is released late. So a mouse drag that pauses for 150 ms, far or fast enough to move a print, completes without waiting. A mouse user can still drag back to cancel, as long as they don't pause past that point.

### Landing positions and look
Offsets and angles come from a fixed table indexed by card number (repeating if there are more cards), not random numbers. The shadow is a `drop-shadow` that is larger while the card travels, for the lifted look; the scan's own shadow stays underneath.

### Sizing
All formats are scaled from one base so their relative sizes match real prints (mini 54×86, square 72×86, wide 108×86 mm), limited so the largest plus its offset fits the section. About 15% of the next card peeks.

### Where the pictures come from
`config.js` gets a `stackPhotos` list. For the prototype it lists one file four times: the "It all started under a tree" print (`You (28).png`, 871 × 734, opaque white around a tilted wide print), cut out once by hand to `site/img/stack/prototype.webp`, straightened so the landing table alone sets its angle, without the red corner marks. For the real set, `npm run photos` also reads `source-media/stack/`, writes `site/img/stack/` and rewrites `stackPhotos` in file-name order, so reordering is renaming. This differs from the wall, where numbers are permanent and the list is append-only. A sideways mini is accepted for the stack only; the wall keeps its three formats.

### Loading and fallback
The section ships `hidden`; the script reveals it, reserving its height at once, and fetches images when it is within about a screen of view. A failed image drops out of the list.

## Risks / Trade-offs

- [Guests don't realise it swipes] → the peeking card; check with someone unprompted. A one-time nudge could be added later.
- [iOS Safari treats a drag from the very screen edge as forward navigation] → drags work anywhere in the section, not only on the peek; test on an iPhone.
- [The floating RSVP pill covers the bottom of the stack] → check on a phone and keep the pile slightly above centre if needed.
- [Cards of mixed formats hide each other badly] → order and offsets are tuned with the real set.
- [Decorated frames confuse the cut-out] → the command reports the file; adjust the cut-out then.

## Migration Plan

Deploys with the static site; no data or backend changes. Roll back by reverting the commits. The real scans must replace the prototype list before this goes live.
