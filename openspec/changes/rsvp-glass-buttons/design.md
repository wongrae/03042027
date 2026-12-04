# Design

## Context

The Enter heart has two layers of glass: a CSS look (`.intro-enter` and `.intro-heart` in `site/css/base.css`) and, on top of it, a WebGL lens (`site/js/glass.js`) that bends the photos behind it. RSVP buttons are styled by `.btn-primary`, `.btn-outline`, `.pill-choice` and `.stepper button` in the same stylesheet, and sit on a flat `#F3F3F5` background. The home page's `.float-pill` is shared by the RSVP link and the Phase 2 countdown, and floats over video and photos. See proposal.md for scope.

## Goals / Non-Goals

**Goals:** one family of glass styles, CSS only, that reads clearly both on a flat background and over pictures.

**Non-Goals:** refraction or WebGL, new markup or script (beyond the touch handler below), restyling text fields or cards, changing the heart.

## Decisions

- **CSS glass only.** For the form buttons, the lens bends and blurs what is behind it; behind these buttons is a single colour, so it would show nothing. For the same reason they have no `backdrop-filter`. Alternative: reuse `glass.js` per button, which costs WebGL contexts and script for no visible gain.
- **Restyle the existing classes** instead of adding a `.glass` class. No JS changes, and the `aria-checked` and `:disabled` selectors keep driving state. The four classes are used only on the RSVP page.
- **Floating button: the same clear glass, on `a.float-pill` only,** so the countdown `div` is untouched. It adds the heart's CSS blur (`blur(7px) saturate(180%)`, with the `-webkit-` prefix), and a white text halo for the label. Fallbacks follow the heart's: about .92 white without blur support, .96 under reduced transparency. Alternative: the earlier .65 white fill (always readable, but not clear enough for the user).

- **Liquid glass from light alone** (the user's reference: Apple's WWDC25 Liquid Glass picture; no warping). Corner blooms over a faintly grey body, shaded sides and inner crescents by inset `box-shadow`, a wide soft shadow, and on `::after` a gradient rim masked to a ring with a faint rainbow glint along the bottom. The grey is what lets white highlights show on `#F3F3F5`. Alternative: the earlier white rim and fill, which the user found did not read as glass.
- **All clear, no tint** (the user's choice after seeing a clay-tinted version). Fill is the heart's .18 white, .32 on hover, with `--ink` text. The main button looks like the others and stands out by its full width.
- **Glossy at rest, frosted matte on click** (the user's choice). Gloss is the highlights above; the rim goes when matte. Matte is a `::before` layer behind the label (milky fill plus an SVG grain, short drop shadow), shown on `:active` and on checked pills (with a weight 500 label). It appears at once and fades out over .35s, so a quick tap is still seen. The form's buttons have only a flat colour behind them, so the frost is imitated; the floating button's matte is see-through over its real blur. No coloured ring.
- **Empty `ontouchstart` on `<body>`** in both pages: iPhone Safari otherwise doesn't apply `:active` to taps.
- **Motion with the `scale` property**, as the heart's hover does: about 1.03 on hover (the heart's 1.08 is too much for full-width buttons) and .95 on press, with the heart's springy easing. Hover applies only under `(hover:hover)`, so taps don't stick.
- **Corners:** `border-radius:999px` for buttons and pills; the stepper stays circular.

## Risks / Trade-offs

- [Without a colour or outline, selection rests on matte against gloss] → check on a real phone; a tick mark is the next step if it is missed.
- [Clear glass on a flat background is subtle and may not look like buttons on a dim phone screen] → the grey ring and shadow carry the edge; check on a real phone and strengthen them if needed.
- [Floating label over very dark pictures relies on the halo, with no guaranteed contrast ratio] → accepted for clearness; check over the real panorama picture.
- [Blur over the playing hero video could stutter on older phones] → the area is small; check scrolling on a real phone.
- [Main button no longer stands out by colour] → it keeps its full width; revisit at review if it gets missed.
- [Two-line pill labels on narrow phones in a capsule shape] → check at 320px wide and adjust padding.
- [Text fields stay as flat underlines beside rounded glass buttons] → accepted for this change.

## Open Questions

None.
