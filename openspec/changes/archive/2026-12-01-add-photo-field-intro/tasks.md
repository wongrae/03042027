# Tasks

## 1. Photo field options

- [x] 1.1 In `site/js/photo-field.js`, add `panWheel` (default `false`) and `label` (default: the current text) to `initPhotoField`, per design Decision 6. With `panWheel`, every wheel event is `preventDefault`ed and moves the field by `-deltaX` / `-deltaY` (through `wheelPixels`, using the section's width / height). In `tests/photo-field.test.mjs` add: by default a vertical wheel is ignored and not prevented (unchanged); with `panWheel` a vertical wheel moves the field vertically and is prevented, a diagonal one moves both axes; `label` sets the `aria-label`. Verify `npm test` passes

## 2. Intro

- [x] 2.1 Add `site/js/intro.js` with `cameFromSite(referrer, location)`, `FADE_MS` and `initIntro({ photos, layout, intro, page, win })`, per Decisions 2, 4, 5 and 7: mounts the field with `panWheel` and the intro label only when `html.intro-open` is set; removes the class (no intro) if the field doesn't start; sets/clears `inert` on `.page`; Enter click unlocks, scrolls to top, fades, then destroys the field and removes the intro; no fade with reduced motion
- [x] 2.2 Add `tests/intro.test.mjs` with a small fake DOM (as in `photo-field.test.mjs`): `cameFromSite` (same origin other path → true; same path, other origin, empty or malformed referrer → false); no intro without the class; empty photos → class removed and page not inert; Enter → class removed, page not inert, `scrollTo(0,0)` called, field destroyed and intro removed after `FADE_MS` (immediately with reduced motion); a second click does nothing. Also a test that reads the inline `<head>` script from `site/index.html`, runs it against fake `document`/`location` objects, and checks it agrees with `cameFromSite` for the same cases. Verify `npm test` passes

## 3. Page

- [x] 3.1 In `site/index.html`: add the inline `<head>` script (Decision 2), add `#intro` with `.intro-field` and the `.intro-enter` "Enter" button before `.page`, and remove `<section id="photo-field">` and its comment
- [x] 3.2 In `site/css/base.css`: add `.intro` (hidden unless `html.intro-open`; fixed, full screen, above `.float-pill`), `html.intro-open` scroll lock on `html` and `body`, `.intro-field` (absolute, fills the intro), the placeholder `.intro-enter` pill (with `:hover` and `:focus-visible`), `.intro-leaving` (600ms opacity fade, `pointer-events: none`) and a reduced-motion override; remove `.photo-field-shell`
- [x] 3.3 In `site/js/main.js`, replace the `initPhotoField` call with `initIntro({ photos: config.photoField, layout: photoLayout })`. Verify in Chrome (via `npm run serve`): the intro shows with no flash of the hero on load and reload; dragging, flicking, mouse wheel (both directions) and trackpad all move the photos and never scroll the page; Tab reaches only the field and the button; Enter fades to the hero at its first frame and scrolling scrubs it; there's no photo field section below the swipe video; with `?now=` in Phase 3 the gallery teaser follows the swipe video; arriving via the RSVP page's "Back" link shows no intro; no console errors

## 4. Editor and docs

- [x] 4.1 In `tools/photo-layout-editor/editor.js`, change `PHONE` to a full phone screen (375 × 667) and its comment. Verify the editor still loads and the outline is the new size
- [x] 4.2 Measure how much a second copy of a photo shows on a full phone screen (390 × 844 and 412 × 915) at many drag offsets, for the automatic and the hand-made layout. (Done while applying: up to ~2% for the hand-made layout, up to ~29% for the automatic one.) Per Rae's decision, keep the photo size and drop the "no photo twice on a phone screen" rule from the "Densely filled" requirement (spec delta + design risk note); the 92% coverage and 40%-visible checks stay as they are
- [x] 4.3 Rewrite README's "Photo field (below the swipe video)" section for the intro: what guests see, the Enter button (placeholder; where to restyle it: `.intro-enter` in `base.css`), when it's skipped, how wheel/trackpad behave there, and that swapping photos, the photo list, the editor and the tuning constants work as before. Update any other README mention of the section's position or `75svh` height

## 5. Device checks

- [x] 5.1 Chrome DevTools phone emulation (iPhone SE, a 412 × 915 Pixel, portrait and landscape) and a 1920px desktop window: the field fills the screen with no empty bands, rotating keeps it filled, the button stays centred, and Enter leads to a correctly sized hero. `npm test` passes
- [x] 5.2 **(Rae)** On a real iPhone and an Android phone: the intro shows on opening the link, swiping never scrolls or rubber-bands the page behind, address-bar changes leave no gap, Enter goes to the hero and it scrubs as before, "Back" from RSVP skips the intro

## Workflow follow-up

- After Rae's phone check, sync the `landing-intro`, `photo-field` and `swipe-video` specs, then archive the change.
