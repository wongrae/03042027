# Design

## Context

See proposal.md. `rippleAt()` in `site/js/glass.js` plays the arrival: it grows the heart in, then follows the two lub-dub pairs in `BEATS` over `RIPPLE_MS`, and `ripple()` draws it only while it runs. Without the bending glass, the `heart-beat` CSS keyframes play instead. The photo field reports each redraw, including while gliding.

## Goals / Non-Goals

**Goals:**
- A soft, regular heartbeat that draws nothing of its own between beats.

**Non-Goals:**
- Changing the arrival heartbeat.
- A continuous pulse, or reacting to hover or device tilt.

## Decisions

1. **One timeline, two settings.** The ripple takes its beats, length, strength and whether to grow in. The arrival keeps its current values; the idle beat is one lub-dub, about half as strong, with no growing. Alternative: replaying the arrival at low strength, which would shrink the heart and beat twice.
2. **One repeating timer in the intro, every 3 seconds.** Interaction does not touch it (Rae's choice, replacing a pause while dragging or gliding); it is cleared while the page is hidden and on entering. Alternative: a repeating CSS animation, which cannot drive the shader.
3. **A separate soft CSS keyframe** for when the glass is not running, restarted each time.
4. **Named constants** for the interval and the idle beat, so Rae can tune them on the preview.

## Risks / Trade-offs

- [A beat during a drag draws the glass twice per frame] → check dragging stays smooth on a phone.
- [Repetition becomes distracting] → soft strength, tunable interval.
- [Too soft to notice on a phone] → Rae judges on a phone.
- [Hiding the static rim glint would make it blink each beat] → it stays visible during the soft beat; it is hidden only on arrival.
- [Self-starting motion bothers some visitors] → short beats with rests between; none with reduced motion.
- [Battery use if left open] → drawing only during each beat, never while hidden.
