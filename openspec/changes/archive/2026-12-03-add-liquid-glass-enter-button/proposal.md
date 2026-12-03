# Proposal

## Why

The intro's Enter button has a "liquid glass" look after iOS 26, but without the most recognisable part of that effect: the picture behind bending around the glass's edges. The browser's own way of doing that does not work in Safari, so iPhone guests would never see it. Rae wants to try a custom version that works on iPhones and Android phones alike.

## What Changes

- The Enter button bends the photo wall behind it around its rounded edges, like a lens, while keeping the blur, richer colour, bright rim and highlights it has now.
- The bending follows the wall as it is dragged, flicked, scrolled or moved with the keyboard, including each photo's slight trailing.
- The effect is drawn by the site itself (a small graphics-chip drawing inside the button), so it does not depend on browser support for filtering what is behind an element.
- Where it cannot run, or the visitor asks for less transparency, the button looks as it does today.
- Adding `?glass=css` to the address shows today's look, so the two can be compared on the same phone.
- The button becomes a rose-tinted glass heart with no text (design decision 8): the same bending, blur, wrapped rim colours and highlights, in a heart shape with a round, apple-like dip and full, gently curving sides. "Enter" stays as its name for screen readers, only the heart responds to taps, and the fallback is a frosted rose heart.
- This is a trial on the local preview. It is published only if Rae approves it on real phones; otherwise the change is dropped and today's look stays.

Not changing: the button's position, its name for screen readers ("Enter") and what it does; the photo wall's arrangement and movement; the rest of the site.

Not an exact copy of Apple's effect: no tilt-reactive highlights, shape morphing or colour adaptation.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `landing-intro`: the Enter button's styling is no longer a placeholder; it is a rose glass heart that bends the photos behind it, with a fallback.

## Impact

- **Code:** a new `site/js/glass.js`; `site/js/photo-field.js` reports where it has drawn each photo; `site/js/intro.js` connects the two; `site/css/base.css` makes the button a heart and gains a style for when the effect is running; `site/index.html` drops the visible word.
- **Tests and docs:** new tests for the glass logic, additions to the photo field and intro tests, and a README note.
- **Performance:** extra drawing work on each frame in which the wall moves; none while it is still.
- No new dependencies, media or backend changes.
