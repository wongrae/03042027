# Design

## Context

See proposal.md. The intro is a fixed layer above the home page, which is already rendered behind it, with the hero still or video at the top. `heartPath()` and `heartDistance()` in `site/js/glass.js` describe the heart exactly. Entering now unlocks the page, fades for 600 ms and removes the intro.

## Goals / Non-Goals

**Goals:**
- A smooth reveal on phones, showing the real home page.

**Non-Goals:**
- Bending the whole screen like the After Effects render. Redrawing photos and hero at full-screen size every frame is likely to stutter.
- Morphing into a circle, or any change to the hero.

## Decisions

1. **Cut a heart-shaped hole in the intro.** `clip-path` on the intro layer, a screen rectangle minus the heart (even-odd), updated each frame. Alternatives: view transitions (uneven support and shape control); drawing the hero into WebGL (much more work).
2. **Glass rim as an overlay.** A thin stroke of highlights and rose follows the hole's edge, and is gone by the end. The button, its canvas and shadow fade in the first part. Bending along the rim can be proposed later if Rae wants more.
3. **End size is computed** from the screen: the smallest heart, centred on the button, that contains all four corners, found with `heartDistance()`.
4. **Unlock at the end.** The intro keeps the page locked and inert until the window has opened, then removes itself and moves on as today.
5. **Duration and easing are named constants**, tuned with Rae.

## Risks / Trade-offs

- [Animating `clip-path` stutters on some phones] → simplify the path; Rae checks on phones; fall back to the fade if it is poor.
- [Hero video not ready, so the window shows the still] → the still matches the video's start.
- [The heart's dip and tip leave corners uncovered until late] → computed end size, tested on tall and wide screens.
- [Looks flatter than the video without full bending] → Rae judges the preview.

## Migration Plan

Build, review on the local preview and a phone, publish only after approval. Rollback is reverting the commit, which restores the fade.
