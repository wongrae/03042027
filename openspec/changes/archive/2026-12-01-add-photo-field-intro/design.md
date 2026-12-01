# Design

## Context

The home page (`site/index.html`) is static HTML with ES-module scripts, no build step, tested with `node --test` on pure functions and small fake-DOM objects. Today its order is: hero (scroll-scrubbed video, `hero.js`), info, swipe video (`swipe.js`), the photo field section (`#photo-field`, 75svh tall, `photo-field.js`), then the Phase 3 gallery teaser and the fixed floating pill.

`initPhotoField({ photos, layout, section, win })` is already self-contained: it mounts into any element, measures that element's size (`clientWidth`/`clientHeight`) to size the photos, waits for it to be near the viewport (IntersectionObserver), and has a `destroy()` that removes everything. Things in it that assume a section inside a scrolling page:
- `onWheel` ignores vertical-dominant wheel events so the page can scroll.
- The `aria-label` text mentions only dragging and arrow keys.

`hero.js` already forces the page to the top on load (`scrollRestoration = 'manual'` plus `scrollTo(0, 0)` unless the visitor has touched the page), and its video loads and primes on its own (muted `play()`/`pause()`), with no user gesture needed. Scripts are `type="module"`, so they run after the first paint.

Reference (afterduskmedia.com): the field is the whole page, there's no scrolling, and every wheel direction pans it.

## Goals / Non-Goals

**Goals:**
- Reuse `photo-field.js` as is, with only small, opt-in options; no second copy of the drag engine.
- No flash of the home page before the intro, and no blank screen if JS or photos are missing.
- After Enter, the home page behaves exactly as today (hero at the top, scrubbing from frame 0).

**Non-Goals:**
- Final Enter button design, intro text or logo, entrance animation of the photos.
- Remembering "entered" across visits or tabs.

## Decisions

### 1. The intro is a fixed overlay in the same page, not a separate page
`<div class="intro" id="intro">` sits before `.page` in `index.html`: `position: fixed; inset: 0; z-index` above the floating pill, `background: var(--bg)`. Inside it, the field element `<section class="intro-field">` (`position:absolute; inset:0`) and, as a sibling on top of it, `<button class="intro-enter" type="button">Enter</button>` centred with `position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%)`. Being a sibling, not a child, of the field means pressing the button never starts a drag.

Because the home page is already loaded behind the intro, the hero video and stills load while guests play with the photos, so the hero is usually ready when they press Enter.
- *Alternative:* a separate intro page (`/`) linking to the home page (`/home/`). Clean separation, but it changes every URL guests have been sent, reloads everything on Enter, and the hero would load only then. Rejected.

### 2. No flash: a tiny inline script decides before first paint
Module scripts run after the page first paints, so without help the hero would show for a moment before the intro appears. A few lines of plain inline `<script>` in `<head>` (before the stylesheet's effects are painted) add `intro-open` to `<html>` unless the visitor came from another page of this site (Decision 5). CSS then does the rest:
- `.intro` is `display: none` by default and shown only under `html.intro-open`, so without JS there's no intro at all.
- `html.intro-open` sets `overflow: hidden` on `html` and `body` (scroll lock, Decision 4).

`intro.js` then mounts the field if `html` has `intro-open`. If the field can't start (empty `photoField` and no hand-made layout), it removes the class straight away, so the visitor sees the home page instead of an empty screen. Photos fade in as they load; until then the intro is the plain `--bg` background with the Enter button, which already works.

### 3. Sizing: the full visible screen, including phone toolbars
The intro is `position: fixed; inset: 0`, which on phones follows the visible area as toolbars slide (unlike `100vh`). The field already re-measures on `resize` (which mobile browsers fire as toolbars move), keeps its offset in `u`, and only rebuilds images when the copy count changes, so toolbar changes keep it filled. `photoUnit` uses the area, so the full-screen field has slightly bigger photos than the 75% section did (a 390 × 844 phone: u ≈ 212 instead of ≈ 184); the `DENSITY`/`U_MIN`/`U_MAX` constants stay, and Rae can tune `DENSITY` after a phone check.

### 4. Locking the page behind
- **Scroll:** `overflow: hidden` on `html` and `body` under `html.intro-open`, and the field keeps `touch-action: none; overscroll-behavior: contain`, so a swipe on iOS doesn't scroll or rubber-band the page underneath. Every wheel event over the field is `preventDefault`ed (Decision 6).
- **Focus:** `intro.js` sets `inert` on `.page` while the intro is up (supported by all current browsers; where it isn't, the overlay still covers the page visually). The field (`tabindex=0`) and the Enter button are the only focusable things.
- `.page` is never `display: none`, so the hero's sticky stage and its sizing (`hero.js` measures the window, not the hero) are already correct when the intro goes.

### 5. When to skip: arriving from another page of the site
The inline script skips the intro when `document.referrer` has the same origin as the page and a different path (e.g. `/rsvp/` → `/`). Everything else shows it: a new visit, a link from WhatsApp, a bookmark, a reload (a reload keeps the original referrer, so a reload after coming back from RSVP also skips, which is fine). Back/forward navigation from the browser's own buttons usually restores the page from the back-forward cache in whatever state it was left (entered), so it doesn't reappear there either.

The rule also lives in `intro.js` as a pure, exported `cameFromSite(referrer, location)` used by the tests; a test reads the inline script from `index.html` and checks that it makes the same decisions, so the two can't drift.
- *Alternative:* `sessionStorage` "entered" flag. Also skips on reload, so Rae couldn't re-check the intro with a reload while working on it. Rae chose the referrer rule.

### 6. Two opt-in options on `initPhotoField`
- `panWheel` (default `false`): when `true`, every wheel event moves the field: `deltaX` sideways and `deltaY` vertically (wheel down = field moves up, like dragging up), both `preventDefault`ed, with `wheelPixels` converting line/page modes using the section's width and height respectively. Off by default so the function's behaviour for any other caller is unchanged.
- `label` (default: today's text): the intro passes "Photos. Drag, scroll, or use the arrow keys, to move around."

### 7. Entering
`intro.js` handles the button's `click` (which covers Enter and Space on a focused button):
1. Remove `intro-open` from `html`, remove `inert` from `.page`, `scrollTo(0, 0)` (the lock prevented scrolling, but this guards against any restored position).
2. Add `intro-leaving` to the intro: `opacity: 0` over 600ms and `pointer-events: none`, so the page underneath can be used during the fade.
3. After the fade (`FADE_MS`, or at once with reduced motion), `destroy()` the field and remove the intro element, freeing the images and listeners.

Focus moves to the start of the page (the document body), so the next Tab lands on the page's first link, not on a removed element.

### 8. Removing the old section
`<section id="photo-field">` and its `initPhotoField` call in `main.js` go. The `.photo-field-shell` CSS (75svh height) goes; `.photo-field-layer`, `.photo-field-photo` and the `.photo-field-active` rules stay, since the intro field uses the same classes. `config.photoField` and `photo-layout.js` are unchanged and now feed the intro.

### 9. Files
- `site/index.html`: inline `<script>` in `<head>`; `#intro` (field + button) before `.page`; `#photo-field` removed.
- `site/css/base.css`: `.intro`, `html.intro-open` lock, `.intro-enter` (placeholder: outline pill in `--clay` on `--bg`, like `.float-pill`, larger), `.intro-leaving` fade, reduced-motion override; `.photo-field-shell` removed.
- `site/js/intro.js`: `cameFromSite`, `FADE_MS`, `initIntro({ photos, layout, intro, page, win })` → `{ active, entered, enter }`.
- `site/js/photo-field.js`: `panWheel` and `label` options.
- `site/js/main.js`: call `initIntro({ photos: config.photoField, layout: photoLayout })` instead of `initPhotoField`.
- `tools/photo-layout-editor/editor.js`: `PHONE` becomes a full phone screen (375 × 667 is the smallest common one).

## Risks / Trade-offs

- [The intro delays the invitation for guests who just want the date] → One tap. The Enter button is visible from the first paint, before the photos load.
- [A photo appears twice on screen] → Measured while applying: on full-screen phones Rae's hand-made layout shows at most a ~2% edge sliver of a second copy; the automatic layout up to ~29% (mostly its two deliberate repeats, 20 photos in 22 slots, which already broke the old "no photo twice" rule in the 75% section) and ~9% otherwise. Rae chose to keep the photo size (no `DENSITY` change) and drop the "no photo twice" rule from the spec; she will fine-tune repeats in the layout editor.
- [Referrer is stripped (privacy settings, `noreferrer` links)] → The intro just shows; one extra tap. Acceptable.
- [Old Safari without `inert`] → Focus could reach the page behind with Tab, but nothing visible changes and scrolling is still locked. Acceptable.
- [iOS address bar on scroll-locked pages] → With `overflow: hidden` the toolbars don't collapse during the intro, which is fine because the fixed overlay fits whatever is visible; the hero locks its own height after entering as today.
- [Heavier first load: photos + hero video at once] → The 20 photos are resized JPEGs (~330 KB placeholders); the hero video was already loading at once before. Real photos must still be resized as the README says.

## Migration Plan

Pushing to `main` deploys as usual. Rollback is reverting the change; there's no data or URL change. To turn the intro off without a revert, empty `config.photoField` (the home page then shows directly), but that also removes the photos entirely.

## Open Questions

- Final Enter button look and wording (placeholder for now).
