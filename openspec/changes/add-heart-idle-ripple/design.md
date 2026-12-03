# Design

## Context

See proposal.md. Step 1 provides a ripple that takes a strength and stops its own drawing when done. The photo field reports each redraw, including while gliding.

## Goals / Non-Goals

**Goals:**
- Occasional movement with no drawing between ripples.

**Non-Goals:**
- A continuous shimmer, or reacting to hover or device tilt.

## Decisions

1. **One restartable timer in the intro.** Pointer, wheel, key and photo reports restart it; it is not set while a pointer is down or the page is hidden. Alternative: a CSS infinite animation, which cannot drive the shader or pause for dragging.
2. **Reuse step 1's ripple at lower strength.** Same look, one thing to tune.
3. **Interval and strength are named constants** so Rae can adjust them on the preview.

## Risks / Trade-offs

- [Repetition becomes distracting] → gentle strength, tunable interval.
- [Self-starting motion bothers some visitors] → short bursts with rests; none with reduced motion.
- [Battery use if left open] → drawing only during each short ripple, never while hidden.
