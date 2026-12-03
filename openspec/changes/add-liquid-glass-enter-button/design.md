# Design

## Context

See proposal.md. The button (`.intro-enter`) is centred over `.intro-field`. Its current glass is CSS only: `backdrop-filter` blur and saturation, gradients, shadows and a masked rim. `site/js/photo-field.js` positions `<img>` elements (same-origin WebP with transparency) by transforms in one `render()` function, called from its animation frame and on resize. The only things behind the button are those images and the flat page background. The site has no dependencies and no build step.

## Goals / Non-Goals

**Goals:**
- Edge refraction that behaves the same on iPhone and Android.
- No drawing while the wall is still.
- Removable in one commit if Rae does not like it.

**Non-Goals:**
- A general effect for other buttons or content.
- Matching Apple's rendering exactly, or reacting to device tilt.
- Capturing arbitrary page content behind the button.

## Decisions

1. **Redraw the photos ourselves rather than filter the page.** `backdrop-filter: url(#svg)` is not supported by Safari, and screenshotting the DOM is slow and incomplete. Because we know every photo's position, we can draw the patch behind the button directly.
2. **2D canvas to compose, WebGL to blur and bend.** An off-screen 2D canvas draws the background and the photos overlapping the button area (button plus a margin for the bent and blurred samples), in stacking order, at the same resolution as the button's canvas (capped at 2x). That canvas is uploaded as one texture. WebGL then draws in three short passes: a Gaussian blur across and then down (into two small textures at one texel per CSS pixel), and a final pass that draws the rounded-rectangle glass: displacement that grows toward the rim, sampling the blurred picture (and, toward the rim, some of the sharp one so the bending shows), saturation and brightness, and edge highlights. Alternatives: a single pass with a scattered multi-sample blur (tried first: grainy on a detailed picture and blocky, shimmering "like light on water" on a coarse one, as seen on an iPhone); drawing each photo as a WebGL quad (much more code for a tiny patch). Plain WebGL 1, no library. Blur is done in WebGL because 2D canvas filters are not dependable in Safari.
3. **The photo field reports what it drew.** `initPhotoField` takes an optional `onRender` callback, called at the end of `render()` with each photo's image, centre, size and layer. The glass draws in the same frame, so it cannot drift. Alternative: reading transforms back from the DOM (slower, fragile). Images finishing loading also trigger a redraw.
4. **A canvas inside the button, under the text.** `aria-hidden`, no pointer events. The button's label, focus outline, press animation, rim and outer shadow stay in CSS.
5. **CSS glass stays as the base; the effect is an upgrade.** A class is added to the button only after the first successful draw; it switches off the CSS blur and tint. Missing WebGL, a shader error, a lost context, `prefers-reduced-transparency`, or `?glass=css` all mean the class is absent or removed. Nothing needs to detect device or browser names.
6. **Resolution capped at 2x.** The picture is blurred anyway, and this limits work on 3x phones.
7. **Teardown with the intro.** The glass is destroyed with the photo field and releases its graphics context.

Tuning values (rim width, bend strength, blur, tint) are named constants at the top of `glass.js`.

## Risks / Trade-offs

- [Older phones stutter while dragging] → small patch, 2x cap, no idle drawing; compare with `?glass=css`; drop the change if it is noticeably worse.
- [Uploading a canvas each frame is slow on some iPhones] → measured on Rae's phones before publishing; the patch can be drawn at lower resolution.
- [Colours differ slightly between the canvas and the photos beside it] → photos are already sRGB; check on a wide-colour iPhone screen.
- [Looks unconvincing on a button this small] → Rae judges it on the local preview; nothing is published without approval.
- [Cannot be fully tested here] → unit tests and headless Chrome cover logic and drawing; Safari and real-phone behaviour need Rae's check.

## Migration Plan

Build and review on the local preview. Publish only after Rae approves it on a phone. Rollback is reverting the implementation commit, which leaves today's CSS glass.
