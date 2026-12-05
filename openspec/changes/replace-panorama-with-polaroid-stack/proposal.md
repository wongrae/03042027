# Proposal

## Why

The section below the info text is a looping panorama that still holds a placeholder. Rae wants it to be a stack of polaroids instead, which guests build up by swiping, like laying instant prints down on a table one at a time.

## What Changes

- **BREAKING** The looping panorama is replaced by a polaroid stack in the same place on the home page, at the same section height and full window width, on the page's plain light grey.
- One polaroid is already lying in the middle. The next one peeks in from the right edge, as the cue to swipe.
- Swiping from right to left brings the peeking polaroid in onto the stack, following the finger and settling when let go. Swiping from left to right sends the top one back out to the right, the way it came.
- One swipe moves one polaroid. The stack starts and ends: it doesn't loop.
- Each polaroid always lands in the same place, at its own slight angle, so the pile looks hand-placed.
- Vertical swipes still scroll the page. Trackpad, mouse drag and the arrow keys work too.
- Rae supplies one scan per polaroid, in order. The prototype stacks four copies of one print (the "It all started under a tree" polaroid), for trying the feel on a phone first.
- The panorama's code, placeholder picture, placeholder generator and tests are removed.

Not included: a hand, as in Rae's reference video, and swipes that keep bringing in polaroids by momentum (noted in the design as a possible later change).

## Capabilities

### New Capabilities

- `polaroid-stack`: A stack of polaroids below the info section that visitors add to and take from with sideways swipes, while vertical swipes over it still scroll the page.

### Modified Capabilities

- `swipe-panorama`: Retired. All of its requirements are removed (`retire_capabilities: true` in `.openspec.yaml`).
- `photo-field`: "Section placement and visibility" names the panorama as its neighbour on the page; it now names the polaroid stack.
- `hero-animation`: "Single uploaded asset drives the effect" lists the panorama image among the manual media uploads; it now lists the stack's polaroids.

## Impact

- **Code:** `site/js/panorama.js` is replaced by `site/js/polaroid-stack.js`; `site/js/gesture.js` is reused. Also `site/index.html`, `site/css/base.css`, `site/js/main.js`, `site/js/config.js`.
- **Media tooling:** `npm run photos` also prepares the stack's scans, and accepts a mini print lying sideways.
- **Media:** removes `site/img/panorama.jpg`; adds `site/img/stack/`.
- **Tests and docs:** `tests/panorama.test.mjs` is replaced by stack tests; `README.md` and `MEDIA-GUIDE.md` are updated.
- **Asset needed from Rae:** about 6 to 10 scans, numbered in stacking order.
- No new dependencies and no backend changes.
