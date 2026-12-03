# Design

## Context

See proposal.md. The intro is a fixed layer above the home page, which is already rendered behind it, with the hero still or video at the top. `heartPath()` and `heartDistance()` in `site/js/glass.js` describe the heart exactly. The first build of this change cuts a flat heart-shaped window with `clip-path` after a press "lub-dub"; it stays as the fallback. The approved look was tried in `tools/heart-glass-prototype/proto.js`, which had no fallbacks, reduced motion or resize handling (removed once ported to `site/js/lens.js`; it is in commit a76cd77).

## Goals / Non-Goals

**Goals:**
- A glass lens like the reference video, in the shape of the heart.
- A smooth reveal on phones that ends on the real home page.

**Non-Goals:**
- Bending the photos outside the heart.
- Morphing into a circle, or any change to the hero.
- Version B of the prototype (a longer, "dense liquid" squeeze).

## Decisions

1. **Only the home page is bent.** A full-screen WebGL canvas draws the lens, using a still copy of the home page's first screen (the hero video's current frame, or the still image, where it sits on the page). The photos show through the transparent canvas outside the heart, so they need no redrawing. Alternative: the flat window, which Rae rejected; redrawing photos and hero every frame, which is likely to stutter.
2. **The movement.** The idle beat's "lub-dub" (`IDLE_RIPPLE`), then from the top of the "dub" (about 0.33 s) a squeeze to 0.9 of resting size over 0.27 s, then only growth. The size follows one curve that never overshoots; the expansion reaches past the corners about 0.66 s after the squeeze ends. A beat already playing is stopped and eased from, so the cut does not snap.
3. **The lens look**, taken from the prototype at warp 1: the glass is clear (it was rose-tinted until Rae chose clear on 3 Dec 2026), the hero comes from soft to sharp, stretches toward the edge and is magnified in the middle, with narrow colour fringes. The edge highlight, glint and wrapped colour band follow the idle heart's, but the expanding heart has no shadow of its own (`?glow=0`, the prototype's default); the idle heart's soft shadow, now grey, fades out during the squeeze. Where bending is off, the heart is frosted white, or nearly solid white for reduced transparency. The flat window's rim is white only, to match. After the screen is covered the bending slides off the screen edges, the picture settles to its real size, and the canvas cross-fades to the page.
4. **The heart's outline is a distance texture**, computed once from `heartDistance()`, so each pixel is cheap.
5. **Prepared before the press.** The distance texture and the graphics program are made after the heart has arrived, because one first press of the prototype paused for 386 ms before moving.
6. **Fallbacks.** Reduced motion goes straight to the home page. Where the bending glass is not running (no WebGL, `?glass=css`, reduced transparency), or the lens fails or has no picture to draw, the same "lub-dub" and squeeze lead into the flat window. Where that cannot be cut either, they lead into the fade. Losing the graphics part way finishes the entrance without leaving a blank screen.
7. **End size is computed** from the screen: a heart, centred on the button, that contains all four corners, with room for the lens's edge, found with `heartDistance()`.
8. **Unlock when covered.** The intro keeps the page locked and inert until the screen is covered, then removes itself and moves on as today.
9. **Durations, depth and strength are named constants**, within 1.7 s in all (about 1.6 s as approved).

## Risks / Trade-offs

- [A full-screen shader stutters on some phones] → cap the drawing scale; Rae checks on phones; fall back to the flat window if it is poor.
- [The still picture does not line up with the page, so the hand-over jumps] → draw it from the element's own position and cropping; check frames at phone and desktop sizes.
- [Looks plainer on desktop, where the hero has flat panels either side] → Rae judges the preview.
- [Brief smearing near the screen edge as it settles] → seen in the prototype and accepted with it; the strength is a constant.
- [Releasing graphics stalls at the end, as seen with software graphics] → release only after the page is showing.
- [The longer entrance feels slow] → it starts moving on the press; Rae tunes it on a phone.

## Migration Plan

Build, review on the local preview and a phone, publish only after approval. Rollback is reverting the commit, which restores the fade.
