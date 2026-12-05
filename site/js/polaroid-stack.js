// Polaroid stack (the section below the info text): instant prints that sideways
// swipes add to and take from a pile in the middle, while vertical swipes and
// wheel scrolling still scroll the page. The section isn't pinned.
//
// One number drives everything: `p`, how far through the stack the visitor is,
// from 0 (nothing on the pile yet) to the number of prints (all of them). `cardPose` turns `p`
// into where each print is, so going back retraces the way in exactly, and input
// only ever changes `p`.
//
// Touch: CSS `touch-action: pan-y` lets the browser keep vertical pans (page
// scroll) and hands horizontal movement to the pointer events below; if the
// browser takes a gesture as a scroll it sends `pointercancel` and we stop.
import { prefersReducedMotion } from './video-scrub.js';
import { releaseVelocity, wheelPixels } from './gesture.js';

// Where each print comes to rest, in order (repeating if there are more): offset
// from the middle in mm of a real print, and angle in degrees.
export const LANDINGS = [
  { dx: 0, dy: 0, rot: 1.9 }, // fills the tilted corner marks of "Big plans"
  { dx: 4, dy: 3, rot: 4 },
  { dx: -5, dy: 2, rot: -3 },
  { dx: 2, dy: -4, rot: 1.5 },
  { dx: -4, dy: 2, rot: 7 },
  { dx: 5, dy: -2, rot: -3 },
];
export const PEEK = 0.28; // how much of the next print shows at the right edge
export const PEEK_TILT = 6; // extra degrees while it waits there
export const CENTRE_Y = 0.47; // middle of the pile, in section heights (a little high)
export const FILL = { x: 0.94, y: 0.9 }; // how much of the section a resting print may reach
export const MAX_CARD_PX = 480; // longest side of a print on big screens
export const CAPTION_SIZE = 0.076; // handwriting size, as a share of the print's height

// A finger has to move this far (px), more sideways than up or down, before a
// print follows it, so the start of a page scroll doesn't nudge it.
export const TOUCH_SLOP_PX = 6;
// How snappy it feels. DRAG_GAIN: how far a print moves for each px of finger.
export const DRAG_GAIN = 1.2;
export const STEP_AT = 0.22; // let go this far through a move and it completes
export const FLICK_SPEED = 0.25; // px/ms; or this fast, however far
export const SETTLE_MS = 480; // time to land after letting go
export const MIN_SETTLE_MS = 400; // after a quick flick
// Trackpad: sideways movement that adds up to WHEEL_STEP_PX moves one print, and
// the rest of that swipe, momentum and all, is ignored. A new swipe is told by a
// pause, a change of direction, or the speed picking up again after dying down.
export const WHEEL_STEP_PX = 12;
export const WHEEL_IDLE_MS = 120;
export const WHEEL_AGAIN_MS = 200; // no second step from a pick-up sooner than this
export const WHEEL_AGAIN_PX = 8; // a pick-up is at least this much faster per event
// A mouse drag that stops moving this long, far or fast enough to count, completes
// without waiting for the button: macOS three-finger drag releases it late.
export const DRAG_IDLE_MS = 150;
// The prints are fetched once the section is within this distance of the screen.
export const LOAD_MARGIN = '100% 0px'; // one screen above or below
export const LABEL = 'Photos. Swipe or drag left, or press the Right arrow, to add one; the other way to take it back.';
export const GIVE = { ratio: 0.15, max: 24 }; // how the top print yields past either end (px)
// The teaser: an undeveloped print that waits at the edge after the last photo. It can be
// pulled out to show its words, never reaches the pile, and springs back.
export const TEASER_PULL = 0.75; // furthest it comes out beyond the peek, in print widths
export const TEASER_EASE = 0.8; // resistance: lower stiffens sooner
export const TEASER_SPRING_MS = 650;
export const TEASER_OUT_MS = 320; // trackpad or key: time to slide out,
export const TEASER_HOLD_MS = 120; // and to wait there before springing back
export const TEASER_READ_MS = 1500; // the wait with reduced motion, which doesn't slide

// Real print sizes in mm. Mini, square, wide, and a mini lying sideways.
const PRINTS = [{ w: 54, h: 86 }, { w: 72, h: 86 }, { w: 108, h: 86 }, { w: 86, h: 54 }];

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const mix = (a, b, t) => a + (b - a) * t;
const radians = (deg) => (deg * Math.PI) / 180;

/** The real print whose shape is nearest to a picture of this size. */
export function printSize(naturalWidth, naturalHeight) {
  const shape = Math.log(naturalHeight / naturalWidth);
  const off = (p) => Math.abs(Math.log(p.h / p.w) - shape);
  return PRINTS.reduce((best, p) => (off(p) < off(best) ? p : best));
}

/** Width and height of the upright box round a w × h print turned `rot` degrees. */
export function rotatedBox(w, h, rot) {
  const c = Math.abs(Math.cos(radians(rot)));
  const s = Math.abs(Math.sin(radians(rot)));
  return { w: w * c + h * s, h: w * s + h * c };
}

/**
 * Where everything goes in a section of this size, for prints of these sizes (mm).
 * All prints share one scale, so their relative sizes stay true to life.
 * Positions are of each print's centre, in px.
 */
export function stackLayout(sectionWidth, sectionHeight, prints) {
  const centre = { x: sectionWidth / 2, y: sectionHeight * CENTRE_Y };
  const roomY = Math.min(centre.y, sectionHeight - centre.y) * FILL.y;
  let scale = Infinity; // px per mm
  prints.forEach((print, i) => {
    const land = LANDINGS[i % LANDINGS.length];
    const box = rotatedBox(print.w, print.h, land.rot);
    scale = Math.min(
      scale,
      (centre.x * FILL.x) / (Math.abs(land.dx) + box.w / 2),
      roomY / (Math.abs(land.dy) + box.h / 2),
      MAX_CARD_PX / Math.max(print.w, print.h),
    );
  });

  const cards = prints.map((print, i) => {
    const land = LANDINGS[i % LANDINGS.length];
    const width = print.w * scale;
    const height = print.h * scale;
    const rest = { x: centre.x + land.dx * scale, y: centre.y + land.dy * scale, rot: land.rot };
    const rot = land.rot + PEEK_TILT;
    const box = rotatedBox(width, height, rot);
    const peek = { x: sectionWidth + box.w * (0.5 - PEEK), y: rest.y, rot };
    // Fully past the edge, shadow and all.
    const out = { x: sectionWidth + box.w / 2 + 48, y: rest.y, rot: rot + 4 };
    return { width, height, rest, peek, out };
  });

  // Finger travel that moves a print from peek to rest.
  const travels = cards.map((c) => c.peek.x - c.rest.x);
  const travel = travels.length ? travels.reduce((a, b) => a + b, 0) / travels.length : sectionWidth || 1;
  return { cards, travel };
}

/**
 * Print `i` at progress `p`: { x, y, rot, lift, visible }. `lift` is 1 while held
 * above the pile and 0 lying on it. With u = p − i + 1: out of view (u ≤ 0),
 * sliding to the peek (0–1), travelling to the pile (1–2), resting (u ≥ 2).
 */
export function cardPose(card, i, p) {
  const u = p - i + 1;
  if (u >= 2) return { ...card.rest, lift: 0, visible: true };
  if (u <= 0) return { ...card.out, lift: 1, visible: false };
  const [from, to, t] = u <= 1 ? [card.out, card.peek, u] : [card.peek, card.rest, u - 1];
  return {
    x: mix(from.x, to.x, t),
    y: mix(from.y, to.y, t),
    rot: mix(from.rot, to.rot, t),
    // Stays lifted for most of the way in, then comes down as it lands.
    lift: u <= 1 ? 1 : 1 - t * t,
    visible: true,
  };
}

/**
 * `p` for a drag that asks for `raw`: at most one whole step either side of `base`, within the stack.
 * `count`: how many places `p` can rest (one more than the prints: the empty pile counts).
 */
export function dragProgress(raw, base, count) {
  return clamp(raw, Math.max(0, base - 1), Math.min(count - 1, base + 1));
}

/**
 * The whole number to settle on when a drag is let go.
 * `moved`: how far the finger went, in steps (positive = adding, i.e. leftward).
 * `velocity`: px/ms at release (negative = leftward).
 */
export function releaseTarget({ base, moved, velocity, count }) {
  let step = Math.abs(moved) > STEP_AT ? Math.sign(moved) : 0;
  if (Math.abs(velocity) >= FLICK_SPEED) {
    const flick = velocity < 0 ? 1 : -1;
    // A flick back the way it came calls the move off, rather than reversing it.
    step = flick === Math.sign(moved) ? flick : 0;
  }
  return clamp(base + step, 0, count - 1);
}

/**
 * How long to take over the last `distance` steps, when the finger was moving the
 * print at `speed` steps/ms toward them: the quicker the flick, the quicker the landing.
 */
export function settleTime(distance, speed) {
  if (!(speed > 0)) return SETTLE_MS;
  return clamp((3 * Math.abs(distance)) / speed, MIN_SETTLE_MS, SETTLE_MS); // ease-out cubic starts at 3× average
}

/**
 * @param {{ section?: HTMLElement|null, sources?: string[], captions?: (string | { ink: string, text: string })[],
 *   teaser?: { src: string, text: string }|null, win?: Window }} options
 *   `captions[i]` is written on the bottom border of the print at `sources[i]`:
 *   typed words, or a picture of handwriting (`ink`) with the words it says (`text`).
 *   `teaser`: one more print after the last, its picture (`src`) and the words written on it (`text`).
 * @returns {{ active: boolean, progress: () => number, target: () => number, destroy: () => void }}
 */
export function initPolaroidStack({ section = document.getElementById('stack'), sources = [], captions = [], teaser = null, win = window } = {}) {
  let active = false;
  let destroyed = false;
  let images = []; // the prints that loaded, bottom first: a picture, or a picture and its caption
  let prints = []; // their real sizes
  let geometry = null;
  let p = 0;
  let target = 0; // the whole number p rests at or is settling toward
  let give = 0; // px the top print is pushed past an end
  let drag = null; // { id, x, y, start, base, samples, panning }
  let raf = 0;
  let wheel = null; // the trackpad swipe in progress
  let idle = 0; // timer for a paused mouse drag
  let observer = null; // waits for the section to come near before loading
  let teasing = false; // the teaser's picture loaded, and is the last of `images`
  let pull = 0; // px the teaser is drawn out beyond its peek
  let nudgeTimer = 0;

  /** How far `p` can go: every photo on the pile. The teaser, if any, is one more image. */
  const lastRest = () => images.length - (teasing ? 1 : 0);
  const maxPull = () => geometry.cards[images.length - 1].width * TEASER_PULL;
  /** Finger travel past the end → how far the teaser comes out, stiffer the further it is. */
  const pullFor = (travelled) => maxPull() * (1 - Math.exp(-travelled / (maxPull() * TEASER_EASE)));
  const travelFor = (pulled) => -Math.log(1 - clamp(pulled / maxPull(), 0, 0.99)) * maxPull() * TEASER_EASE;

  const render = () => {
    if (!geometry) return;
    const top = Math.max(0, Math.round(p) - 1); // on an empty pile, the peeking print
    images.forEach((img, i) => {
      const card = geometry.cards[i];
      const pose = cardPose(card, i, p);
      const drawnOut = teasing && i === images.length - 1 ? pull : 0;
      const x = pose.x + (i === top ? give : 0) - drawnOut - card.width / 2;
      const y = pose.y - card.height / 2;
      img.style.visibility = pose.visible ? 'visible' : 'hidden';
      img.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${pose.rot.toFixed(2)}deg) scale(${(1 + 0.03 * pose.lift).toFixed(4)})`;
      const lift = Math.round(pose.lift * 20) / 20; // fewer shadow repaints
      const shadow = `drop-shadow(0 ${(2 + 10 * lift).toFixed(1)}px ${(4 + 12 * lift).toFixed(1)}px rgba(40,30,20,${(0.2 + 0.06 * lift).toFixed(3)}))`;
      if (img.style.filter !== shadow) img.style.filter = shadow;
    });
  };

  const layout = () => {
    geometry = stackLayout(section.clientWidth, section.clientHeight, prints);
    images.forEach((img, i) => {
      img.style.width = `${geometry.cards[i].width}px`;
      img.style.height = `${geometry.cards[i].height}px`;
      img.style.fontSize = `${geometry.cards[i].height * CAPTION_SIZE}px`;
    });
    render();
  };

  const stopSettle = () => {
    if (raf) win.cancelAnimationFrame(raf);
    if (nudgeTimer) win.clearTimeout(nudgeTimer);
    raf = 0;
    nudgeTimer = 0;
  };
  const settle = (to, duration = SETTLE_MS) => {
    stopSettle();
    target = to;
    const from = p;
    const fromGive = give;
    const fromPull = pull;
    if (from === to && !fromGive && !fromPull) return;
    if (prefersReducedMotion(win)) {
      p = to;
      give = 0;
      pull = 0;
      render();
      return;
    }
    const started = win.performance.now();
    const frame = (now) => {
      // Never negative: a frame's timestamp can predate the release.
      const t = clamp((now - started) / duration, 0, 1);
      const eased = 1 - (1 - t) ** 3;
      p = t < 1 ? mix(from, to, eased) : to;
      give = t < 1 ? fromGive * (1 - eased) : 0;
      // The teaser springs back: a touch past its peek, then still.
      const s = fromPull ? clamp((now - started) / TEASER_SPRING_MS, 0, 1) : 1;
      pull = s < 1 ? fromPull * Math.exp(-5 * s) * Math.cos(8 * s) : 0;
      render();
      raf = t < 1 || s < 1 ? win.requestAnimationFrame(frame) : 0;
    };
    raf = win.requestAnimationFrame(frame);
  };

  const onPointerDown = (e) => {
    if (drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    stopIdle();
    stopSettle(); // touching a moving print catches it
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start: p, base: target, pulled: pull > 0 ? travelFor(pull) : 0, samples: [{ t: e.timeStamp, x: e.clientX }], panning: false };
    // Mouse drags keep tracking outside the section; touch stays free for the browser's own scrolling.
    if (e.pointerType === 'mouse') {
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
    const last = lastRest();
    const raw = drag.start - (dx * DRAG_GAIN) / geometry.travel;
    p = dragProgress(raw, drag.base, last + 1);
    // Pulling past either end of the stack: the top (or waiting) print yields a little.
    // With a teaser, the far end pulls it out instead of nudging the top print.
    if (teasing) pull = drag.base === last ? pullFor(Math.max(0, drag.pulled - dx)) : 0;
    const past = raw < 0 ? raw : raw > last && !teasing ? raw - last : 0;
    give = clamp((-past * geometry.travel * GIVE.ratio) / DRAG_GAIN, -GIVE.max, GIVE.max);
    render();
    if (e.pointerType === 'mouse') {
      stopIdle();
      idle = win.setTimeout(onDragIdle, DRAG_IDLE_MS);
    }
  };
  const stopIdle = () => {
    if (idle) win.clearTimeout(idle);
    idle = 0;
  };
  /** Where the drag would settle if let go at `x`, `time`, and how quickly. */
  const release = (x, time) => {
    const perPx = DRAG_GAIN / geometry.travel; // steps per px of finger
    const velocity = releaseVelocity(drag.samples, time);
    const to = releaseTarget({ base: drag.base, moved: (drag.x - x) * perPx, velocity, count: lastRest() + 1 });
    return { to, duration: settleTime(to - p, -velocity * perPx * Math.sign(to - p)) };
  };
  const endDrag = () => {
    stopIdle();
    drag = null;
    section.classList.remove('dragging');
  };
  const onPointerEnd = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    // A cancel (the browser took the gesture as a page scroll) or a tap changes nothing.
    const { to, duration } = e.type === 'pointerup' && drag.panning
      ? release(e.clientX, e.timeStamp)
      : { to: drag.base };
    endDrag();
    settle(to, duration);
  };
  /** A mouse drag has paused: complete it if letting go here would move a print. */
  const onDragIdle = () => {
    idle = 0;
    if (!drag) return;
    const last = drag.samples[drag.samples.length - 1];
    const { to, duration } = release(last.x, last.t);
    // A flicked teaser goes back at once (a three-finger drag releases late); one
    // pulled slowly stays out while it is held.
    const flicked = pull > 0 && releaseVelocity(drag.samples, last.t) <= -FLICK_SPEED;
    if (to === drag.base && !flicked) return; // not far enough: keep following
    endDrag();
    settle(to, duration);
  };

  /** One print on (1) or back (−1), for the trackpad and arrow keys. */
  const step = (direction) => {
    if (teasing && direction > 0 && target === lastRest()) nudge();
    else settle(clamp(target + direction, 0, lastRest()));
  };
  /** The trackpad and arrow keys can't hold the teaser, so it slides out and back by itself. */
  const nudge = () => {
    stopSettle();
    const back = (ms) => {
      nudgeTimer = win.setTimeout(() => {
        nudgeTimer = 0;
        settle(target);
      }, ms);
    };
    p = target;
    give = 0;
    if (prefersReducedMotion(win)) {
      pull = maxPull();
      render();
      back(TEASER_READ_MS);
      return;
    }
    const from = pull;
    const started = win.performance.now();
    const frame = (now) => {
      const t = clamp((now - started) / TEASER_OUT_MS, 0, 1);
      pull = mix(from, maxPull() * 0.92, 1 - (1 - t) ** 3);
      render();
      raf = t < 1 ? win.requestAnimationFrame(frame) : 0;
      if (t >= 1) back(TEASER_HOLD_MS);
    };
    raf = win.requestAnimationFrame(frame);
  };

  const onWheel = (e) => {
    // Only mostly-sideways wheel/trackpad gestures; vertical ones scroll the page.
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault(); // stops the trackpad back/forward history swipe
    if (drag) return;
    const dx = wheelPixels(e.deltaX, e.deltaMode, section.clientWidth);
    if (isNewSwipe(dx, e.timeStamp)) wheel = { sum: 0, sign: Math.sign(dx), steppedAt: null, peak: 0, low: null, rising: 0 };
    wheel.at = e.timeStamp;
    wheel.sum += dx;
    wheel.peak = Math.max(wheel.peak, Math.abs(dx));
    if (wheel.steppedAt !== null || Math.abs(wheel.sum) < WHEEL_STEP_PX) return;
    wheel.steppedAt = e.timeStamp;
    step(wheel.sign); // fingers moving left give a positive deltaX
  };
  const isNewSwipe = (dx, time) => {
    if (!wheel || time - wheel.at > WHEEL_IDLE_MS || Math.sign(dx) !== wheel.sign) return true;
    if (wheel.steppedAt === null) return false;
    const speed = Math.abs(dx);
    // Has it died down to half its fastest, and is it now clearly picking up?
    if (wheel.low === null) {
      if (speed < wheel.peak / 2) wheel.low = speed;
      return false;
    }
    if (speed > Math.max(wheel.low * 2, wheel.low + WHEEL_AGAIN_PX)) wheel.rising += 1;
    else {
      wheel.rising = 0;
      wheel.low = Math.min(wheel.low, speed);
    }
    // Twice running: one big event can be two frames delivered together.
    return wheel.rising >= 2 && time - wheel.steppedAt >= WHEEL_AGAIN_MS;
  };
  const onKey = (e) => {
    const direction = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!direction) return;
    e.preventDefault();
    if (!drag) step(direction);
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

  /** The picture and its handwritten line, moving as one card. */
  const captioned = (img, caption) => {
    const card = win.document.createElement('div');
    const line = win.document.createElement('span');
    card.className = 'stack-card';
    img.className = 'stack-photo';
    line.className = 'stack-caption';
    if (caption.ink) {
      const ink = win.document.createElement('img');
      ink.className = 'stack-ink';
      ink.alt = caption.text;
      ink.draggable = false;
      ink.src = caption.ink;
      line.append(ink);
    } else line.textContent = caption;
    card.append(img, line);
    return card;
  };

  const activate = (loaded, extra) => {
    if (destroyed) return;
    if (!loaded.length) {
      section.hidden = true; // no empty block
      return;
    }
    images = loaded.map(({ img, caption }) => (caption ? captioned(img, caption) : img));
    prints = loaded.map(({ img }) => printSize(img.naturalWidth, img.naturalHeight));
    if (extra) {
      teasing = true;
      extra.alt = teaser.text;
      images.push(extra);
      prints.push(printSize(extra.naturalWidth, extra.naturalHeight));
    }
    for (const img of images) section.append(img);
    active = true;
    section.classList.add('stack-active');
    section.tabIndex = 0;
    section.setAttribute('role', 'group');
    section.setAttribute('aria-label', LABEL);
    for (const [type, handler, options] of listeners) section.addEventListener(type, handler, options);
    win.addEventListener('resize', layout);
    layout();
  };

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    observer?.disconnect();
    if (!active) return;
    active = false;
    stopSettle();
    stopIdle();
    for (const [type, handler] of listeners) section.removeEventListener(type, handler);
    win.removeEventListener('resize', layout);
    for (const img of images) img.remove();
    section.classList.remove('stack-active', 'dragging');
    for (const name of ['tabindex', 'role', 'aria-label']) section.removeAttribute(name);
    section.hidden = true;
  }

  // Waits for every print (or its failure), so their order and sizes are known.
  const load = () => {
    const wanted = teaser ? [...sources, teaser.src] : sources;
    let waiting = wanted.length;
    const loaded = new Array(wanted.length);
    const done = () => {
      if (--waiting) return;
      activate(loaded.slice(0, sources.length).filter(Boolean), loaded[sources.length]?.img);
    };
    wanted.forEach((src, i) => {
      const img = win.document.createElement('img');
      img.className = 'stack-card';
      img.alt = '';
      img.draggable = false;
      img.onload = () => {
        loaded[i] = { img, caption: captions[i] };
        done();
      };
      img.onerror = done;
      img.src = src;
    });
  };

  if (section && sources.length) {
    section.hidden = false; // takes its height before the prints arrive
    if (win.IntersectionObserver) {
      observer = new win.IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        load();
      }, { rootMargin: LOAD_MARGIN });
      observer.observe(section);
    } else load();
  }

  return {
    get active() {
      return active;
    },
    progress: () => p,
    target: () => target,
    destroy,
  };
}
