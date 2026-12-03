# Tasks

The approved preview (`site/preview/spiral/`) was deleted after Rae approved the real page. Run tests with `~/dev-tools/node/bin/node --test`.

## 1. Artwork and pictures

- [x] 1.1 Add `site/img/spiral.png` and a script in `scripts/` that writes the pieces' boxes, in writing order, to a JS module in `site/js/`; verify it gives one path from "I'm" to "RLD" (about 360 pieces) with a test of the module's count, bounds and first and last pieces
- [x] 1.2 Make `site/img/hero-still-bw.jpg` from the hero still with the same grey weighting as CSS `grayscale()`; verify it matches the filtered colour still side by side in a browser
- [x] 1.3 Add the black-and-white still step to `MEDIA-GUIDE.md`; verify the written command reproduces the file

## 2. Spiral and scroll

- [x] 2.1 Write the timing functions in `site/js/spiral.js` (when each piece appears, how far it has left, how grey the hero is) with tests: complete within 2.5 s, outermost leaves first, all gone and no grey at the end, same result scrolling back
- [x] 2.2 Draw the spiral on its canvas and switch between the black-and-white still and the filtered video; connect it in `hero.js` / `main.js` and add the styles to `base.css`; verify in a narrow browser window that the video moves on the first scroll and everything returns at the top
- [x] 2.3 Add the fallbacks (reduced motion, cannot scrub, video fails, artwork fails or is late) with tests for each, and verify that the existing hero track length and pace tests pass unchanged
- [x] 2.4 Give the canvas its spoken sentence and no pointer events; verify the RSVP link can be clicked through it and the sentence appears once in the accessibility tree

## 3. Heart entrance

- [x] 3.1 Add the entrance-started callback to `initIntro` and have the lens carry the black-and-white still when the opening is active; extend `tests/intro.test.mjs` for both, including that skipped and reduced-motion intros do not call it
- [x] 3.2 Start writing `LOW_MS` after the press, and show the spiral complete when the intro is skipped; verify by pressing the heart, returning from the RSVP page, and opening with `?glass=css`

## 4. Checks on the finished page

- [x] 4.1 Run the whole test suite and verify it passes
- [x] 4.2 Check on a real iPhone: smoothness of the filtered video and falling pieces, no shade jump on first scroll, no colour flash during the entrance; if it stutters, stop and revisit design decision 4
- [x] 4.3 After Rae approves the real page, delete `site/preview/love/` and `site/preview/spiral/` (leave `site/preview/index.html`, which belongs to other work); verify no page refers to them

## Workflow follow-up

- Archive the change once Rae is happy with it on the published site.
