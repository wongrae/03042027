# Tasks

## 1. Prototype

- [x] 1.1 Add `site/js/polaroid-stack.js` with the pure `p` → card layout function, landing table and sizing, with tests in `tests/polaroid-stack.test.mjs` for the peek, reversibility, stable positions and fit; verify `npm test` passes
- [x] 1.2 Add drag input, one-step limit, release and settling, edge resistance, vertical-scroll handling and reduced motion, with tests for each; verify `npm test` passes
- [x] 1.3 Replace the panorama section with the stack in `site/index.html`, `base.css`, `main.js` and `config.js`, with `stackPhotos` listing `img/stack/prototype.webp` (cut out and straightened from Rae's tree polaroid, no red corner marks) four times; verify with `npm run serve` that it sits below the info section in all three phases and that adding and removing look right
- [x] 1.4 Rae tries it on a phone over the local network (swipe feel, peek width, angles, speed, RSVP pill overlap, right-edge drag, page scroll over the section); apply the adjustments, update design.md or the specs if behaviour changed, and verify Rae approves

## 2. Complete the input and fallbacks

- [x] 2.1 Add trackpad stepping, arrow keys, focus ring and accessible label, with tests; verify a trackpad swipe adds exactly one and does not navigate
- [x] 2.2 Add near-view loading, missing-image handling, resize/rotation and the no-JavaScript hidden state, with tests; verify with a deliberately wrong path in `stackPhotos` and with JavaScript off

## 3. Remove the panorama

- [x] 3.1 Delete `panorama.js`, `panorama.test.mjs`, `panorama.jpg`, `gen-panorama-placeholder.mjs` and the panorama CSS, and fix comments that mention it; verify `npm test` passes and a search of `site/`, `scripts/` and `tests/` finds no use of the removed files
- [x] 3.2 Replace the panorama text in `README.md` with how the stack works and its tuning values; verify the paths and names it gives exist

## 4. Real polaroids

- [x] 4.1 Extend `npm run photos` to prepare `source-media/stack/` into `site/img/stack/` in file-name order and accept a sideways mini, with tests in `tests/add-photos.test.mjs`; verify the photo wall's files and list are unchanged
- [x] 4.2 Document in `MEDIA-GUIDE.md` how to scan, name and prepare the stack's prints, replacing the panorama section; verify the documented command runs as written
- [x] 4.3 Prepare Rae's scans, tune offsets for them and drop the prototype list; verify every print is cut out cleanly and Rae approves the stack on a phone
- [x] 4.4 Write a caption on each print's bottom border (`stackCaptions`); verify all fit in two lines at 390 px wide

## 5. Teaser print

- [x] 5.1 Add the blank "more to come" print after the last photo (`stackTeaser`), with tests; verify `npm test` passes
- [x] 5.2 Rae tries the teaser on a phone (pull distance, spring, wording fit); verify Rae approves

> The spec changes are already synced into `openspec/specs/`: archive with `--skip-specs`.
