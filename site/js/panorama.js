// Looping panorama (the section below the info text): a long picture that swipes
// pan sideways and that repeats endlessly, while vertical swipes and wheel
// scrolling over it still scroll the page. The section isn't pinned. The picture
// is the <img> in the HTML; if it fails to load, the section is hidden.
//
// How the loop works: the picture is repeated in a row, one more copy than it
// takes to cover the section, and the row is shifted by the position wrapped to
// one picture width. Moving past either edge therefore just shows the next copy.
//
// Touch: CSS `touch-action: pan-y` lets the browser keep vertical pans (page
// scroll) and hands horizontal movement to the pointer events below; if the
// browser takes a gesture as a scroll it sends `pointercancel` and we stop.
import { prefersReducedMotion } from './video-scrub.js';
import { releaseVelocity, decayVelocity, wheelPixels, MIN_SPEED } from './gesture.js';

// How far one Left/Right arrow key press moves, in section widths.
export const KEY_STEP = 0.25;
// A finger has to move this far (px), more sideways than up or down, before the
// picture follows it, so the start of a page scroll doesn't nudge it.
export const TOUCH_SLOP_PX = 6;

/** `position` brought into 0 ≤ n < width (0 if either number is unusable). */
export function wrapPosition(position, width) {
  if (!(width > 0) || !Number.isFinite(position)) return 0;
  return ((position % width) + width) % width;
}

/** Width in whole px of the picture drawn `height` px tall (0 if a size is missing). */
export function tileWidth(height, naturalWidth, naturalHeight) {
  if (!(height > 0) || !(naturalWidth > 0) || !(naturalHeight > 0)) return 0;
  return Math.max(1, Math.round((height * naturalWidth) / naturalHeight));
}

/** How many copies keep the section covered at every wrapped position. */
export function tileCount(sectionWidth, width) {
  if (!(sectionWidth > 0) || !(width > 0)) return 1;
  return Math.ceil(sectionWidth / width) + 1;
}

/** The position showing the same part of the picture after its width changes. */
export function rescalePosition(position, oldWidth, newWidth) {
  if (!(oldWidth > 0)) return wrapPosition(position, newWidth);
  return wrapPosition((position * newWidth) / oldWidth, newWidth);
}

/**
 * `position()` is how far (px, within one picture width) the view is from the picture's left edge.
 * @param {{ section?: HTMLElement|null, win?: Window }} options
 * @returns {{ active: boolean, position: () => number, destroy: () => void }}
 */
export function initPanorama({ section = document.getElementById('panorama'), win = window } = {}) {
  const img = section?.querySelector('img');
  if (!img) return { active: false, position: () => 0, destroy() {} };
  const track = img.parentElement;

  let active = false;
  let destroyed = false;
  const tiles = [img];
  let width = 0; // of one copy, px
  let pos = 0; // px from the picture's left edge to the section's, 0 ≤ pos < width
  let drag = null; // { id, x, y, start, samples, panning } while a finger/mouse is down
  let coastRaf = 0;
  let coastV = 0;
  let coastT = 0;

  const render = () => {
    const dpr = win.devicePixelRatio || 1;
    // Whole device pixels, so no hairline shows between neighbouring copies.
    const offset = Math.round(pos * dpr) / dpr;
    track.style.transform = `translate3d(${-offset}px, 0, 0)`;
  };
  const moveTo = (next) => {
    pos = wrapPosition(next, width);
    render();
  };

  // Sizes the copies to the section's height and keeps just enough of them.
  const layout = () => {
    const next = tileWidth(section.clientHeight, img.naturalWidth, img.naturalHeight);
    if (!next) return;
    if (drag && width) drag.start *= next / width;
    pos = rescalePosition(pos, width, next);
    width = next;
    const count = tileCount(section.clientWidth, width);
    while (tiles.length < count) {
      const copy = img.cloneNode(false);
      copy.setAttribute('aria-hidden', 'true');
      track.append(copy);
      tiles.push(copy);
    }
    while (tiles.length > count) tiles.pop().remove();
    for (const tile of tiles) tile.style.width = `${width}px`;
    render();
  };

  // After a fling: keep moving at the release speed, slowing down, until it stops.
  const stopCoast = () => {
    if (coastRaf) win.cancelAnimationFrame(coastRaf);
    coastRaf = 0;
  };
  const coast = (t) => {
    coastRaf = 0;
    // Never negative (a frame's timestamp can predate the release), and no jump after a dropped frame.
    const dt = Math.min(64, Math.max(0, t - coastT));
    coastT = Math.max(coastT, t);
    moveTo(pos - coastV * dt);
    coastV = decayVelocity(coastV, dt);
    if (Math.abs(coastV) >= MIN_SPEED) coastRaf = win.requestAnimationFrame(coast);
  };
  const startCoast = (v) => {
    stopCoast();
    if (Math.abs(v) < MIN_SPEED || prefersReducedMotion(win)) return;
    coastV = v;
    coastT = win.performance?.now?.() ?? Date.now();
    coastRaf = win.requestAnimationFrame(coast);
  };

  const onPointerDown = (e) => {
    if (drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    stopCoast(); // touching the picture catches it
    const mouse = e.pointerType === 'mouse';
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start: pos, samples: [{ t: e.timeStamp, x: e.clientX }], panning: mouse };
    // Mouse drags keep tracking outside the section; touch stays free for the browser's own scrolling.
    if (mouse) {
      section.setPointerCapture?.(e.pointerId);
      section.classList.add('dragging');
      e.preventDefault(); // no image drag or text selection
    }
  };
  const onPointerMove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.samples.push({ t: e.timeStamp, x: e.clientX });
    if (drag.samples.length > 20) drag.samples.shift();
    const dx = e.clientX - drag.x;
    if (!drag.panning) {
      if (Math.abs(dx) < TOUCH_SLOP_PX || Math.abs(dx) <= Math.abs(e.clientY - drag.y)) return;
      drag.panning = true;
    }
    moveTo(drag.start - dx); // the picture follows the finger
  };
  const onPointerEnd = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    // Lifting the finger flings; a cancel (the browser took the gesture as a page scroll) doesn't.
    const v = e.type === 'pointerup' && drag.panning ? releaseVelocity(drag.samples, e.timeStamp) : 0;
    drag = null;
    section.classList.remove('dragging');
    startCoast(v);
  };
  const onWheel = (e) => {
    // Only mostly-sideways wheel/trackpad gestures pan; vertical ones scroll the page.
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault(); // stops the trackpad back/forward history swipe
    stopCoast(); // trackpads send their own momentum
    moveTo(pos + wheelPixels(e.deltaX, e.deltaMode, section.clientWidth));
  };
  const onKey = (e) => {
    const direction = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!direction) return;
    e.preventDefault();
    stopCoast();
    moveTo(pos + direction * KEY_STEP * section.clientWidth);
  };

  const listeners = [
    ['pointerdown', onPointerDown],
    ['pointermove', onPointerMove],
    ['pointerup', onPointerEnd],
    ['pointercancel', onPointerEnd],
    ['lostpointercapture', onPointerEnd],
    ['wheel', onWheel, { passive: false }],
    ['keydown', onKey],
  ];

  function activate() {
    if (destroyed || active) return;
    active = true;
    section.classList.add('panorama-active');
    section.tabIndex = 0;
    section.setAttribute('role', 'group');
    section.setAttribute('aria-label', 'Pictures. Swipe or drag left or right, or use the arrow keys, to move along them.');
    for (const [type, handler, options] of listeners) section.addEventListener(type, handler, options);
    win.addEventListener('resize', layout);
    layout();
  }
  function fail() {
    destroy();
    section.hidden = true; // no broken-image icon or empty block
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    img.removeEventListener('load', activate);
    img.removeEventListener('error', fail);
    if (!active) return;
    active = false;
    stopCoast();
    for (const [type, handler] of listeners) section.removeEventListener(type, handler);
    win.removeEventListener('resize', layout);
    while (tiles.length > 1) tiles.pop().remove();
    img.style.width = '';
    track.style.transform = '';
    section.classList.remove('panorama-active', 'dragging');
    section.removeAttribute('tabindex');
    section.removeAttribute('role');
    section.removeAttribute('aria-label');
  }

  // The picture may have loaded, or failed, before this script ran.
  if (img.complete) {
    if (img.naturalWidth > 0) activate();
    else fail();
  } else {
    img.addEventListener('load', activate);
    img.addEventListener('error', fail);
  }

  return {
    get active() {
      return active;
    },
    position: () => pos,
    destroy,
  };
}
