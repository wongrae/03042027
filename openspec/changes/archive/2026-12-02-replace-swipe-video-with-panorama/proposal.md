# Proposal

## Why

The section below the info text is a video that sideways swipes move through, and it stops at both ends. Rae wants it to be one long picture instead, which guests pan along sideways and which loops around endlessly.

## What Changes

- **BREAKING** The swipe video is replaced by a wide panorama image in the same place on the home page, at the same section height.
- Swiping left (finger moving right to left) moves the view toward the right of the image. Swiping right moves it toward the left. The image follows the finger one to one.
- The image loops: past its right edge it starts again from its left edge, and the other way round, with no end and no gap.
- On screens wider than 1280px the panorama spans the whole window. The other sections keep the 1280px limit. (The video section was cut off at that limit.)
- Vertical swipes still scroll the page. Momentum after a flick, trackpad swipe, mouse drag and the arrow keys carry over from the video.
- Reduced-motion visitors can now pan the image, without momentum. Today they get a still and swiping does nothing.
- Until the real image is supplied, a generated placeholder is used: a long strip with a row of four boxes numbered 1 to 4, each half the section's height, standing in for individual images on the page's background colour. Swiping right to left shows 1, 2, 3, 4, then 1 again; left to right shows 1, 4, 3, 2, then 1 again. Replacing the file under the same name is enough to change it.
- The swipe video, its still and its code are removed.

Not changing: the hero (still a scroll-scrubbed video), the intro photo field, and the gallery teaser.

## Capabilities

### New Capabilities

- `swipe-panorama`: A wide, endlessly looping image below the info section that visitors pan sideways, while vertical swipes over it still scroll the page.

### Modified Capabilities

- `swipe-video`: Retired. All of its requirements are removed (`retire_capabilities: true` in `.openspec.yaml`).
- `photo-field`: "Section placement and visibility" names the swipe video as its neighbour on the page; it now names the panorama.
- `hero-animation`: "Single uploaded asset drives the effect" lists the swipe video clip among the manual media uploads; it now lists the panorama image.

## Impact

- **Code:** `site/js/swipe.js` is replaced by `site/js/panorama.js`. The gesture helpers that `site/js/photo-field.js` imports from `swipe.js` move to `site/js/gesture.js`. Also `site/index.html`, `site/css/base.css`, `site/js/main.js`, `site/js/config.js`, and comments in `site/js/video-scrub.js`.
- **Media:** removes `site/video/swipe.mp4` and `site/img/swipe-still.jpg`; adds `site/img/panorama.jpg` and a script that generates the placeholder.
- **Tests and docs:** `tests/swipe.test.mjs` is replaced by gesture and panorama tests; `README.md` and `MEDIA-GUIDE.md` are updated.
- **Asset needed from Rae:** one wide image whose right edge continues into its left edge. Without that, the loop still works but a visible join shows.
- No new dependencies and no backend changes.
