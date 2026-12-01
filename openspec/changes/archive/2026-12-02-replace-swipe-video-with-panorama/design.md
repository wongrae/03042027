# Design

## Context

See proposal.md for motivation. Current state:

- `site/js/swipe.js` holds a progress value (0..1, clamped) that pointer, wheel and arrow-key input change, and passes it to `createScrubVideo` in `site/js/video-scrub.js`. It already solves the gesture side: `touch-action: pan-y` leaves vertical swipes to the browser, horizontal wheel events are captured to stop back/forward navigation, and a flick coasts with exponential decay.
- `site/js/photo-field.js` imports `releaseVelocity`, `decayVelocity` and `wheelPixels` from `swipe.js`.
- `.swipe-shell` is set to 100vw, and its height comes from the still: `aspect-ratio: 848 / 928`, capped at `100svh`. Its wrapper `.page` is limited to 1280px and clips sideways overflow, so on wider screens the video is cut off at 1280px. `intro.js` makes `.page` inert while the intro is up.
- `video-scrub.js` is also used by the hero (and `prefersReducedMotion` by the intro), so it stays.
- The site is plain static files with no build step and no dependencies.

## Goals / Non-Goals

**Goals:**
- Pan a looping image with the same gesture feel as today, smooth on iPhone and Android.
- Swapping the picture means replacing one file.

**Non-Goals:**
- No auto-drift, parallax layers, zoom, or tappable hotspots on the picture.
- No vertical looping or vertical panning.
- No splitting one very long picture into slices. It can be added later if a supplied image is too large for one file.
- No changes to the hero's behaviour.

## Decisions

### 1. A row of repeated `<img>` copies moved with `transform`
The section clips a flex row ("track") of identical image copies. The position is a distance in px along the image; the track is drawn at `translate3d(-wrap(position, tileWidth), 0, 0)`, where `wrap` is a modulo that is never negative. With `ceil(sectionWidth / tileWidth) + 1` copies, every wrapped offset covers the whole section, so looping is only arithmetic: nothing is moved in the DOM while panning. Transforms are handled by the compositor and do not repaint the picture each frame.

Alternatives:
- `background-repeat: repeat-x` with a changing `background-position-x`: the least code, but it repaints on every frame, which risks stutter on phones with a large image.
- `<canvas>` with `drawImage`: redraws each frame, needs its own high-DPI and resize handling, and gains nothing for a single picture.
- A native `overflow-x: scroll` container that jumps `scrollLeft` at the edges: setting `scrollLeft` during an iOS momentum scroll cuts the momentum, and mouse drag would still need script.

### 2. Whole-pixel tile width and device-pixel offsets
Tile width is `round(sectionHeight × naturalWidth / naturalHeight)` and is set on every copy. The offset is rounded to whole device pixels. This avoids hairline seams between neighbouring copies; the distortion is under 1px.

### 3. Pointer position maps 1:1 to image position
While dragging, `position = startPosition - dx`. For touch, the picture starts following only after the finger has moved 6px and more sideways than up or down, so the first movements of a page scroll (before `pointercancel` arrives) don't nudge it, which 1:1 movement would make visible. Momentum reuses `releaseVelocity` and `decayVelocity` with the current constants (`MOMENTUM_MS` 250, `MAX_FLING` 3 px/ms, `MIN_SPEED` 0.02 px/ms); the coast now ends only on low speed, since there are no edges. A horizontal wheel event adds `deltaX` px (no added momentum, as today). An arrow key moves a quarter of the section width. Position and wrap math are pure exported functions so they can be unit tested.

### 4. Shared gesture helpers move to `gesture.js`
`releaseVelocity`, `decayVelocity`, `wheelPixels` and their constants move to `site/js/gesture.js`, imported by `panorama.js` and `photo-field.js`. Leaving them in `panorama.js` would make the intro depend on an unrelated section. Their behaviour does not change.

### 5. The image is declared in the HTML only
`index.html` contains the section with one `<img src="./img/panorama.jpg">`, and `panorama.js` copies it. This gives the no-JavaScript view for free and avoids naming the file twice, so `config.swipeVideo` is removed with no replacement entry. CSS sets the section height to `min(100vw × 928 / 848, 100svh)` (with a `100vh` fallback), the same size as today, and sizes images by height.

`panorama.js` activates once the image has loaded (including when it was already complete before the script ran). On error, or if the image already failed, it sets `hidden` on the section. Until it activates, no listeners or `touch-action` styles are applied. On resize, the tile width and copy count are recomputed and the position is scaled by `newWidth / oldWidth`.

To span wider screens, the 1280px limit moves from `.page` to a `.column` wrapper around the sections before the panorama and another around those after it. `.page` stays as the one full-width wrapper, so the intro still makes everything behind it inert. Splitting `.page` in two instead would leave the panorama reachable by keyboard during the intro.

### 6. Reduced motion
The section activates as normal but never starts a coast. Direct manipulation is user-driven, which matches how the intro photo field treats the same setting.

### 7. Placeholder picture
`scripts/gen-panorama-placeholder.mjs` uses ffmpeg (as the photo-field placeholder script does) to write `site/img/panorama.jpg`, a 7200 × 1800 strip read as four slots of 1800 × 1800:

```
| [ 1 ] | [ 2 ] | [ 3 ] | [ 4 ] |  → loops back to [ 1 ]
```

- Each slot holds a 900 × 900 box (half the strip's height), centred, so there is a 450px margin on every side and the gap between neighbouring boxes is 900px everywhere, including across the loop join.
- Each box has its own colour from the site palette and a large centred number. The background is the page's `#F3F3F5`, flat, so the left and right edges match and the section blends into the ones above. ffmpeg's JPEG conversion rounds that value one shade off, so the script passes `#F3F2F5`, which is saved as exactly `#F3F3F5`.
- The section also has `background: var(--bg)`, so nothing else shows while the picture loads.
- At the section's size a slot is about as wide as a phone screen (about 427px on a 390px-wide phone), so roughly one box shows at a time; a wide desktop shows about two.
- The numbers are required, so the script stops with an error if the ffmpeg build lacks `drawtext` or no font is found. The ffmpeg already on this machine (`~/dev-tools/ffmpeg/`) has `drawtext`.

## Risks / Trade-offs

- [The real picture's edges don't match, so the join is visible] → The media guide says the right edge must continue into the left, and how to check it. The code cannot fix this.
- [A very large image is blurred or dropped by a phone browser, or loads slowly] → The media guide recommends about 1800px tall, at most about 16 million pixels in total (for example 8800 × 1800) and about 2 MB. These are cautious guidelines, not measured limits; check the real picture on a real iPhone.
- [Several copies of a wide layer use more graphics memory] → Only as many copies as needed are created (normally two), all sharing one decoded image.
- [Headless browser tests can pass while touch gestures fail on iPhone] → The final check is on a real iPhone, including swipes that start while the page is still gliding.
- [Edge swipes are taken by the phone as "back", and guests may not know to swipe] → Same as the video section today; accepted, and no swipe cue is added.
- [Pushing to `main` publishes straight away, placeholder included] → The video there now is also a placeholder. Rollback is reverting the commit.
