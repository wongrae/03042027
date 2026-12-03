# Design

## Context

See proposal.md. `site/js/glass.js` draws the heart's glass in WebGL, only when the photo field reports a redraw. The heart's outline is an exact distance function, copied into CSS `clip-path` and SVG backgrounds for a 116 × 108 button. The button's clip limits taps to the heart and also clips the canvas inside it. Photos are placed only after all have loaded.

## Goals / Non-Goals

**Goals:**
- A liquid heartbeat that is smooth on Rae's phones.
- A ripple that steps 2 and 3 can reuse.

**Non-Goals:**
- Repeating the ripple (step 2) or expanding on click (step 3).
- Matching the After Effects render frame for frame.

## Decisions

1. **One timeline function.** A pure function of elapsed time and strength returns the heart's scale, wobble and wave: it grows in, then follows a list of beats (`BEATS`), each swelling quickly, relaxing more slowly and shaking the glass. A first version used a single damped-spring pop; Rae compared the two and chose the heartbeat. It can be unit tested and reused. Alternative: CSS keyframes, which cannot drive the shader.
2. **Wobble in the shader.** The shader shifts the point it measures the heart distance from by a few pixels, varying with angle and time, and adds rings moving outward that offset where the photos are sampled. Alternative: animating `clip-path` each frame, which gives no surface waves and leaves the SVG copies still.
3. **Canvas outside the button's clip.** A wrapper holds the canvas and the button as siblings. The canvas is a little larger than the button so the wobble is not cut off, sits behind it and ignores pointers. The button keeps its clip, so the tap area and focus ring do not change. Centring, pop and press transforms move to the wrapper. The static CSS rim glint is hidden while rippling.
4. **Own animation loop only while rippling.** It redraws with the last photo report and stops when settled, so a resting intro draws nothing, as now. Photo reports keep drawing as usual.
5. **Start on the first photo report, with a time limit.** The wrapper is hidden by a CSS animation that reveals it after 4 s even if scripts never run; the script starts the pop sooner. Without WebGL or with `?glass=css`, CSS keyframes with the same rhythm are used.

Strength, duration, wave count and wobble size are named constants beside the other tuning values.

## Risks / Trade-offs

- [Older phones drop frames during the ripple] → small area, 2x cap, under 2 s; Rae checks on phones.
- [Wobbled distance is no longer exact, so the rim may look uneven] → keep the wobble to a few pixels.
- [Moving the canvas changes how the resting heart looks] → compare screenshots before and after.
- [It may not feel like the video] → tune constants with Rae on the preview.

## Migration Plan

Build, review on the local preview and a phone, publish only after approval. Rollback is reverting the commit.
