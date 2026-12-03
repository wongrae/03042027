# Design

## Context

See proposal.md for motivation and `specs/` for behaviour. A throwaway preview (deleted after approval) set the look and timing, with shortcuts the real page must not take.

- `hero.js` pins the hero, scrubs the video through `video-scrub.js`, and owns the locked viewport height used for all sizes.
- `intro.js` runs the heart entrance. Its lens (`lens.js`) draws a copy of the hero with canvas `drawImage`, picking the ready video, else `#hero-still`. CSS filters are not carried into that copy.
- Layers: intro at z-index 100, lens at 101.
- The working tree holds uncommitted work (the `rsvp-glass-buttons` change and the text-section preview picture) in `index.html` and `base.css`. This change builds on top of it and must not undo it.

## Goals / Non-Goals

**Goals:**
- Match the approved preview.
- Keep the scroll pace, track length and video file as they are.
- Keep the page working as today whenever any part of the opening cannot run.

**Non-Goals:**
- Changing the spiral in the text section below (it stays).
- Changing the heart entrance's timing or look, beyond which picture it carries.
- Redrawing or restyling the artwork.

## Decisions

**1. A separate `spiral.js`, told the scroll position by the hero.** It draws the spiral and sets how grey the hero is. Timing maths (when each piece appears and leaves, how grey the picture is) are pure functions, so they can be tested without a canvas. Alternative: put it all in `hero.js`, which would mix video scrubbing with drawing.

**2. One canvas over the whole window, above the lens (z-index 102), taking no pointer events.** It must be above the entrance while writing, and falling pieces must not be clipped. It is sized from the same locked viewport height as the hero, at a device pixel ratio of at most 2, and left empty and idle once every piece has gone.

**3. Pieces are cut out ahead of time.** A script in `scripts/` finds each letter and "o" in the artwork, orders them along the spiral and writes their boxes to a small JS module. The artwork cuts into one clean path of 360 pieces. Alternatives: work it out in the browser on each visit (wasted time on phones), or ask the designer for layered files (not needed).

**4. Black and white at rest is a real picture; while moving it is a CSS filter.** `hero-still-bw.jpg` is made from the hero still. It sits over the video at the very top, so the lens can draw it and iPhones show it before the video is ready. On the first scroll it is hidden and the video (and still) beneath get `grayscale()`, easing to none. Alternatives: fading the black-and-white still out over a moving video (ghosted double image); encoding a black-and-white clip (kept as the fallback if the filter stutters).

**5. The lens is told which picture to carry.** The picture `intro.js` hands to the lens becomes the black-and-white still when the opening is active, else what it picks today. The preview's trick of moving the `hero-still` id is not used.

**6. `intro.js` reports the press.** `initIntro` takes a callback called when an animated entrance starts; writing begins `LOW_MS` later, when the heart starts to grow. Skipped, inactive or reduced-motion intros do not call it. Alternative: a second click listener on the button, which would also fire for presses the intro ignores.

**7. Values from the approved preview:**
- Writing: 34 sentence pieces at 25 ms each, the rest at 3.5 ms each, each landing over 160 ms from slightly large (about 2.2 s in all).
- Leaving: over 90% of the locked viewport height; piece *i* of *N* starts at `i/N × 0.68` and takes 0.3.
- Colour: grey until 0.35 of that distance, full colour at 1.
- Size: the smallest of 98% of the width, 68% of the height and 540 px.
- Motion per piece is fixed by its index, so scrolling back retraces it.

**8. Nothing shows until everything needed is ready.** The opening turns on only when the hero can scrub (`canScrub`) and the artwork has decoded. If the hero tears itself down, the opening removes its canvas, black-and-white still and filter with it.

## Risks / Trade-offs

- [`grayscale()` on a seeking video may stutter on iPhone] → Check on a real iPhone early. If it does, switch to a black-and-white copy of the clip's first second or so, faded over the colour one, and update this design.
- [Drawing 360 pieces each frame while scrolling] → Draw only on writing or scroll changes, skip pieces that are not yet visible or already gone.
- [The shade may shift when the still hands over to the filtered video] → Make the black-and-white still with the same weighting as CSS `grayscale()`.
- [Thin red letters are hard to read over dark areas, with no glow] → Accepted by Rae.
- [On iPhone a canvas made while the page is first loading draws soft until a pinch zoom] → Confirmed on Rae's phone: redrawing on that canvas does not help; a canvas made at the heart press is clear. So `write()` makes a new canvas. With no press (returning guests) a new one is made 300 ms after the spiral is first shown. Why WebKit does this is not known.
- [The artwork is 735 × 720 and a little soft on large screens] → A bigger copy cut from the designer's text page was tried and looked worse (soft edges, ink left see-through by removing its grey background). Only an SVG or a fresh, transparent export from the original drawing would improve it; re-run the cutting script then.
- [A slow connection could leave the artwork not ready at the press] → Start loading it with the intro; if it is late, show it complete once ready, and only while the guest is still near the top.
