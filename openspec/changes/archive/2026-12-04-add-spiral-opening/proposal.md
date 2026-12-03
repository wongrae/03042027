# Proposal

## Why

After the heart intro, the home page opens straight onto the colour hero video. Rae wants an opening moment of its own: the scene in black and white with the designer's spiral ("I'm happy we get to be together in this world") writing itself over it, which then gives way to the video as the guest starts scrolling. The look was tried and approved in the throwaway preview `site/preview/spiral/`.

## What Changes

- The heart opens onto the hero's first frame in **black and white**, instead of colour.
- While the heart is opening, the spiral **writes itself** from "I'm" round to "RLD", outermost first, complete about 2 seconds after it starts.
- On scroll, the letters and "o"s **fall away like petals**, outermost first.
- The video **scrubs from the first scroll**, while the spiral is still leaving. It starts in black and white and eases back to colour as the spiral goes.
- Scrolling back to the top brings back the black-and-white scene and the whole spiral.
- Guests returning from another page of the site see the spiral already written.
- Reduced motion, or no working hero video: the colour still as today, with no spiral over it.
- The hero's scroll length and pace, and the clip itself, do not change.
- The spiral **stays** at the top of the text section below the video as well (Rae's choice).

## Capabilities

### New Capabilities
- `spiral-opening`: the black-and-white opening of the hero, the spiral that writes itself over it, how it leaves on scroll and colour returns, and its fallbacks.

### Modified Capabilities
- `hero-animation`: the hero is no longer footage only; the spiral may sit over it at the opening.
- `landing-intro`: the heart's lens shows the hero as it will appear (black and white at the opening), and the spiral writes above the entrance.

## Impact

- `site/index.html`, `site/css/base.css`: the black-and-white still and the spiral's drawing layer.
- New `site/js/spiral.js` and its data; new `site/img/spiral.png` and `site/img/hero-still-bw.jpg`.
- `site/js/hero.js`, `site/js/intro.js`, `site/js/main.js`: connecting the opening to the scroll position and the heart press.
- `tests/`: new spiral tests; hero and intro tests extended.
- `scripts/`: a small tool that cuts the artwork into letters in writing order.
- `MEDIA-GUIDE.md`: a new hero clip also needs a new black-and-white still.
- `site/preview/love/` and `site/preview/spiral/` are deleted once the real page matches.
- No new dependencies and no backend changes.
