# Proposal

## Why

On afterduskmedia.com the drag-around photo field isn't a section part-way down the page: it *is* the first screen. Rae wants the same opening for the wedding site. Guests land on a full-screen wall of photos they can push around, then press Enter to go into the site, which starts at the hero video as it does today. The photo field already exists (below the swipe video), so this moves the effect to the front rather than building something new.

## What Changes

- **New full-screen intro.** When a visitor opens the home page, the photo field fills the whole screen, above everything else. It behaves as the field does today: drag in any direction, endless repeat, glide after a flick, the depth effect, the same afterdusk arrangement and photos (`config.photoField`, or the hand-made layout from the layout editor).
- **Enter button (placeholder).** A simple "Enter" button sits fixed in the middle of the screen, on top of the photos. Its look is a placeholder for now, in the style of the existing outline pill. Clicking it fades the intro out and shows the home page at the top of the hero video.
- **The page behind is locked while the intro is up:** it can't be scrolled, and keyboard focus can't reach it. Since nothing can scroll, every mouse-wheel and trackpad direction over the intro moves the photos (today only sideways ones do).
- **Returning guests skip it.** The intro shows on every fresh visit and on reload, but not when a guest comes back to the home page from another page of the site (the "Back" links on the RSVP and gallery pages).
- **BREAKING (layout): the photo field section below the swipe video is removed.** The intro replaces it. In Phase 3 the gallery teaser now follows the swipe video directly.

## Capabilities

### New Capabilities
- `landing-intro`: the full-screen intro: when it shows and when it is skipped, the Enter button, locking the page behind it, and leaving it.

### Modified Capabilities
- `photo-field`: the field now lives in the full-screen intro instead of a 75%-height section below the swipe video. Its placement, height and wheel-scrolling requirements change; its arrangement, drag, momentum, depth, keyboard, reduced-motion, hand-made layout and photo requirements stay as they are.
- `swipe-video`: its placement requirement says the photo field renders directly below it; now the gallery teaser does in Phase 3, and nothing in Phases 1 and 2.

## Impact

- **Code:** `site/index.html` (intro markup, a tiny inline script in `<head>`, the old `#photo-field` section removed), `site/css/base.css`, `site/js/main.js`, `site/js/photo-field.js` (two small options). New `site/js/intro.js` and `tests/intro.test.mjs`; `tests/photo-field.test.mjs` gains cases for the new options.
- **Layout editor:** its "phone screen" outline assumes the 75%-height section (375 × 500); it becomes a full phone screen.
- **Docs:** README's "Photo field (below the swipe video)" section is rewritten for the intro.
- **Out of scope:** the Enter button's final design, any intro text, logo or wordmark, an intro animation (photos flying in), afterdusk's desktop mouse-follow effect, and remembering "entered" across visits.
