# Tasks

## 1. Shared gesture helpers

- [x] 1.1 Create `site/js/gesture.js` with `releaseVelocity`, `decayVelocity`, `wheelPixels` and their constants moved unchanged from `swipe.js`, import them from there in `swipe.js` and `photo-field.js`, and move their tests to `tests/gesture.test.mjs`; verify `npm test` passes

## 2. Placeholder picture

- [x] 2.1 Add `scripts/gen-panorama-placeholder.mjs` (per design decision 7, ffmpeg path from `FFMPEG`) and generate `site/img/panorama.jpg`; verify it is 7200 × 1800 and under about 2 MB, shows four boxes reading 1, 2, 3, 4 from left to right, and that two copies side by side have the same gap at the join as between other boxes

## 3. Panorama section

- [x] 3.1 Add `site/js/panorama.js` with pure functions for wrapping the position, tile width, copy count and rescaling on resize; verify unit tests in `tests/panorama.test.mjs` cover both directions past each edge, an image narrower than the section, resize, and zero or missing sizes
- [x] 3.2 Add `initPanorama` to `panorama.js` (load and error handling, tiles, pointer, flick, wheel and arrow-key input, resize, reduced motion, accessible label, `destroy`); verify unit tests with a fake section cover left and right drag direction, coasting past an edge, no coast with reduced motion or after `pointercancel`, and a failed image hiding the section
- [x] 3.3 Replace the swipe video markup, styles and startup with the panorama in `site/index.html`, `site/css/base.css` and `site/js/main.js`, and remove `swipeVideo` from `site/js/config.js`; verify with `npm run serve` that the section sits below the info section at the same height as before, with the gallery teaser under it at `?now=2027-04-03`
- [x] 3.4 Delete `site/js/swipe.js`, `tests/swipe.test.mjs`, `site/video/swipe.mp4` and `site/img/swipe-still.jpg`, and update the comments mentioning the swipe video in `video-scrub.js`, `photo-field.js`, `config.js` and `tests/video-scrub.test.mjs`; verify a search of `site/`, `tests/` and `scripts/` finds no reference to the removed files or `initSwipe`, and `npm test` passes

## 4. Documentation

- [x] 4.1 Update `README.md` (media folder table, replace the "Swipe video" section with a panorama section covering swapping the file, regenerating the placeholder and tuning constants, fix other mentions) and verify the documented generate command runs as written
- [x] 4.2 Add a panorama section to `MEDIA-GUIDE.md` (matching left and right edges and how to check them, size guidance from design.md, what is visible on a phone, originals in `source-media/panorama/`) and update its introduction; verify its numbers match the CSS and placeholder script

## 5. Integration checks

- [x] 5.1 In a desktop browser with the local server, check mouse drag, trackpad swipe (no back navigation), arrow keys, several full loops each way (from box 1, dragging right to left shows 2, 3, 4, 1 and left to right shows 4, 3, 2, 1), a 1920px-wide window, a resize partway along, reduced motion, a missing image and no console errors; also check the hero scrub and intro photo field still work — Result (2026-12-02): passed. Automated headless Chrome checks, plus Rae confirmed the manual check.
- [x] 5.2 Have Rae check on a real iPhone (and an Android phone if available): swipe both ways past both edges, flick, swipe up and down over the section, swipe while the page is still gliding, and rotate the phone; record the result here — Result (2026-12-02): Rae reported the device check passed.

## 6. Review tweaks

- [x] 6.1 Make the placeholder boxes half the strip's height and give the strip and section the page background (`#F3F3F5`); verify in the browser that the boxes measure half the section's height, the rendered colour matches the info section's at phone and desktop sizes, and `npm test` passes

## Workflow follow-up

- Supply the real panorama as `site/img/panorama.jpg`.
- Archive the change after review; this also retires the `swipe-video` spec.
