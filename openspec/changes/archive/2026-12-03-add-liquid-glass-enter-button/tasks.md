# Tasks

## 1. Photo positions from the field

- [x] 1.1 Add an optional `onRender` callback to `initPhotoField` (design decision 3); verify a test in `tests/photo-field.test.mjs` that the reported positions and sizes match the image transforms after layout and after a move, and that `npm test` passes

## 2. Glass effect

- [x] 2.1 Create `site/js/glass.js` with pure functions for the patch around the button, which photos overlap it and in what order, and when to use the effect (`?glass=css`, reduced transparency, no WebGL); verify unit tests in `tests/glass.test.mjs` cover each
- [x] 2.2 Add the drawing: 2D composite, WebGL shader, canvas inside the button, 2x cap, redraw on report, image load and resize, context loss and `destroy`; verify with a fake page that failure at any step leaves the button without the running class, and that nothing draws without a report
- [x] 2.3 Connect it in `site/js/intro.js` and add the running-state style in `site/css/base.css`; verify intro tests cover entering with and without the effect and that it is destroyed with the field, and `npm test` passes
- [x] 2.4 Update the README's description of the button (how the effect works, tuning constants, `?glass=css`); verify the named constants and files exist

## 3. Integration checks

- [x] 3.1 In headless Chrome at phone and desktop sizes, compare screenshots with and without `?glass=css`: photo edges bend at the rim, the picture in the button lines up with the photos around it before and after moving and resizing, the label is readable over light and dark photos, no drawing happens while still, and no console errors; record the result here
  - Result (2026-12-03, Chrome 158 headless, SwiftShader WebGL; phone 390×844 @3x incl. rotation to 844×390, desktop 1440×900 @2x): glass runs (`glass-live`, CSS backdrop-filter off); `?glass=css` gives the frosted look with no canvas. Picture in the button lines up with the photos around it at start, after three drags and after rotation; straight print edges and shadow lines curve at the rim. Label readable over white borders, light, blue and dark photos (slightly less light than the CSS look over the darkest). Draws: 1 on load, 0 while still, ~58 during a flick's glide, 0 after it settles. No console errors.
  - Fixed during the check: the shaders' float precision differed (program failed to link, silently falling back to CSS), now shared; the blur was grainy, so the patch is drawn at `PATCH_SCALE` 0.5 texels per CSS px.
  - Follow-up after Rae's first look on Chrome for Mac (2026-12-03): the bending was invisible (too weak under the blur) and slow drags looked glitchy. Bending strengthened (`RIM_PX` 20, `BEND_PX` 16, stronger mid-rim curve) and the blur now fades toward the rim (`BLUR_PX` 6 in the middle). Photos are now shrunk once in halving steps and reused, instead of being shrunk ~12× in one step every frame. All 2D canvases are kept in ordinary memory, which removed a "GPU stall due to ReadPixels" warning seen in headless Chrome. The glitch was not reproduced headless, so its cause is unconfirmed; Rae to recheck.
  - Rae's iPhone recording (2026-12-03) showed the picture in the button shimmering "like light on a water surface" while moving: the blurred picture was made of visible blocks (patch at 0.5 texel per CSS px, 6 screen px per texel on a 3x iPhone) that re-formed each frame as photos slid over the fixed grid, made worse at the rim by the lens. Redesigned (design.md decision 2): the patch is drawn at the canvas's resolution (2x cap) and blurred with a two-pass Gaussian in WebGL at 1 texel per CSS px; the lens pass mixes in the sharp picture toward the rim (`RIM_CLEAR`). Headless Chrome, phone size: 8 zoomed frames of a slow move show smooth gradients with no blocks; glass on at phone and desktop sizes, 0 draws while still, no console errors with a warm cache (a one-time "GPU stall due to ReadPixels" appears on a cold first load, while the photos are first shrunk). Rae to recheck on the iPhone.
  - Rae's request (2026-12-03): colours of the polaroids around the button should wrap around its rim, as on iPhone. Added a thin band along the outline (`WRAP_BAND_PX` 7) that samples much further out (`WRAP_PX` 28) from the smooth blurred picture, with stronger colour there (`RIM_SATURATION`), no white tint in the band, edge highlights tinted by the rim colour instead of white, a larger patch margin to match, and the CSS rim glint at 40% while the glass runs. Headless Chrome, six spots at phone size: purple, pink, orange and blue streaks follow the outline next to coloured photos, the label stays readable, no errors.
- [x] 3.2 Have Rae check on the local preview on an iPhone and an Android phone: look, readability, dragging and flicking smoothness, rotation, and comparison with `?glass=css`; record the result and the decision to keep or drop here
  - Result (2026-12-03): Rae checked the glass pill on an iPhone (screen recordings; shimmer and colour wrap fixed above) and on Chrome for Mac, then chose a heart without text instead (section 4). After shaping the heart on the local preview, Rae decided to keep it and asked to archive, commit and push. An Android check is not recorded.

## 4. Rose glass heart

- [x] 4.1 Make the button a rose-tinted glass heart without visible text (design decision 8): heart distance in the shader and JS, the outline for CSS `clip-path` and SVG copies, rose tint, `aria-label="Enter"`, frosted rose fallback; verify tests that the CSS copies match the outline, the button is named "Enter", and the shape fits its box
- [x] 4.2 Shape it with Rae on the preview: a round, apple-like dip (`HEART_DIP`, `HEART_DEPTH`), a rounder tip (`HEART_TIP`) and fuller lower sides (`HEART_FULL`), built from circular arcs so the distance to the outline stays exact; verify a test against a brute-force distance, and in headless Chrome that the glass runs, follows the outline and logs no errors
  - Result (2026-12-03): 116 × 108 px heart; glass on at six spots of the wall, rim and wrapped colours follow the outline, no console errors; distances within 0.02 px of a brute-force check.

## Workflow follow-up

- If kept: commit, push when Rae asks, and archive this change.
- If dropped: remove the implementation and delete or archive this change without applying its spec.
