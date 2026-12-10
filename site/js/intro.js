// Full-screen intro, like afterduskmedia.com: the drag-around photo field fills the
// whole screen with an Enter button in the middle. On Enter the heart gives a "lub-dub",
// squeezes a little from the top of the "dub", then grows until the home page fills the
// screen, at the top of the hero. It grows as a glass lens carrying the page (lens.js);
// where that can't be drawn, as a flat window cut in the intro; failing that, it fades.
//
// Whether to show it is decided before the first paint by a small inline script in
// index.html's <head>, which adds `intro-open` to <html> (CSS then shows the intro
// and locks page scrolling). That script skips the intro for visitors arriving from
// another page of this site, using the same rule as cameFromSite() below; a test
// checks the two agree. Without JS the class is never added, so there's no intro.
import { initPhotoField } from './photo-field.js?v=2';
import {
  initGlass, rippleAt, buttonBox, heartPath, heartFit, heartDistance, IDLE_RIPPLE, RIPPLE_MS, GLASS_CLASS,
} from './glass.js';
import { createLens, curve, lensAt, LENS_IN, LENS_COVERED_MS, LENS_END_MS } from './lens.js';
import { prefersReducedMotion } from './video-scrub.js';

// ---- Entering: the idle "lub-dub", a squeeze from the top of the "dub", then growth only ----
/** When the "dub" is at its biggest, ms from the press. */
export const PEAK_MS = (() => {
  let at = 260;
  for (let t = at + 1; t < 500; t++) if (rippleAt(t, IDLE_RIPPLE).scale > rippleAt(at, IDLE_RIPPLE).scale) at = t;
  return at;
})();
export const SQUEEZE_TO = 0.9; // the size at the bottom of the squeeze (1 = resting)
export const SQUEEZE_MS = 270; // from the top of the "dub" to there; matches the glow's fade in base.css
export const LOW_MS = PEAK_MS + SQUEEZE_MS;
// [ms after the squeeze, size]: how the heart grows. At the last it covers the screen.
export const GROW = [[150, 1.3], [300, 2.7], [500, 7]];
export const COVER_MS = 660;
export const PRESS_BLEND_MS = 150; // for a beat that was cut off to ease into the entrance
export const LENS_REACH = 1.2; // the lens grows this much past the corners, so none of its edge is left
export const WINDOW_HEART_FADE_MS = 200; // the button fading as the flat window opens
export const RIM_IN_MS = 100; // the flat window's rim appears by this long after the squeeze...
export const RIM_OUT_MS = 300; // ...and starts to go at this, gone when the screen is covered
const END_MARGIN = 1.03; // the window grows this much past the last corner, so no rim is left in it
// The lens is built this long after the heart arrives (once its arrival ripple is over).
export const PREPARE_MS = RIPPLE_MS + 200;
// The graphics are released this long after the page is showing: it can stall for a moment.
export const RELEASE_MS = 200;
export const PRESSED_CLASS = 'pressed'; // on the button's wrapper: its glow fades out
export const OPENING_CLASS = 'intro-opening'; // on the intro: the window is open
export const RIM_CLASS = 'intro-rim';
// Fade-out length (where there's no window); matches the .intro opacity transition in base.css.
export const FADE_MS = 600;
// The heart shows by this long after the page starts, photos or not; matches heart-reveal in base.css.
export const ARRIVE_LIMIT_MS = 4000;
export const ARRIVED_CLASS = 'arrived'; // on the button's wrapper: show it
export const BOUNCE_CLASS = 'bounce'; // a simple CSS bounce, where the glass can't ripple
export const SOFT_BEAT_CLASS = 'soft-beat'; // the same for the idle heartbeat
// While the intro is up, the heart beats softly this often (from the start of one beat to the next).
export const IDLE_MS = 3000;
// A mouse over the heart swells it (base.css) and gives one beat.
export const HOVER_CLASS = 'hover'; // on the button's wrapper
export const OPEN_CLASS = 'intro-open';
export const LEAVING_CLASS = 'intro-leaving';

/**
 * True when the visitor came here from another page of this same site (e.g. "Back"
 * from the RSVP page), so the intro is skipped. `location` needs origin and pathname.
 * `navType` is the navigation entry's type: a reload keeps the old referrer but is not an arrival.
 */
export function cameFromSite(referrer, location, navType) {
  if (navType === 'reload' || !referrer || !location) return false;
  try {
    const from = new URL(referrer);
    return from.origin === location.origin && from.pathname !== location.pathname;
  } catch {
    return false;
  }
}

const smooth = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };

/**
 * The heart's size `t` ms after pressing, from the top of the "dub" on: down to SQUEEZE_TO,
 * then only up, to `end` (at least past the last GROW point) at LOW_MS + COVER_MS.
 */
export function entranceSize(end) {
  const points = [
    [PEAK_MS, rippleAt(PEAK_MS, IDLE_RIPPLE).scale],
    [LOW_MS, SQUEEZE_TO],
    ...GROW.map(([t, s]) => [LOW_MS + t, s]),
    [LOW_MS + COVER_MS, Math.max(end, GROW.at(-1)[1] + 1)],
  ];
  const log = curve(points.map(([t, s]) => [t, Math.log(s)]));
  return (t) => Math.exp(log(t));
}

/**
 * The heart `t` ms after pressing, as a rippleAt() state, for t up to the end of the squeeze
 * and on. `from` is how it was when pressed: it eases from there, so a cut-off beat doesn't
 * snap. The idle beat exactly, then its shaking dies away as it squeezes.
 */
export function pressStateAt(t, from = rippleAt(Infinity), size = entranceSize(0)) {
  if (t <= PEAK_MS) {
    const beat = rippleAt(t, IDLE_RIPPLE);
    const left = 1 - smooth(t / PRESS_BLEND_MS); // how much of `from` remains
    return {
      scale: beat.scale + (from.scale - 1) * left,
      wobble: beat.wobble + (from.wobble - beat.wobble) * left,
      wobblePhase: left > 0.5 ? from.wobblePhase : beat.wobblePhase,
      wave: beat.wave + (from.wave - beat.wave) * left,
      wavePhase: left > 0.5 ? from.wavePhase : beat.wavePhase,
      done: false,
    };
  }
  const peak = rippleAt(PEAK_MS, IDLE_RIPPLE);
  const calm = 1 - smooth((t - PEAK_MS) / SQUEEZE_MS);
  return { ...peak, scale: size(t), wobble: peak.wobble * calm, wave: peak.wave * calm };
}

/**
 * The smallest size of a w × h button's heart, centred at (cx, cy) on a W × H screen, that
 * covers all four corners (with END_MARGIN to spare).
 */
export function windowEndScale({ w, h, cx, cy, W, H }) {
  const fit = heartFit(w, h);
  const covers = (s) => [[0, 0], [W, 0], [0, H], [W, H]]
    .every(([x, y]) => heartDistance(w / 2 + (x - cx) / s, h / 2 + (y - cy) / s, fit) < 0);
  let lo = 0;
  let hi = 1;
  while (!covers(hi) && hi < 1e4) hi *= 2;
  for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (covers(m)) hi = m; else lo = m; }
  return hi * END_MARGIN;
}

/** The button's heart outline as points from the middle of its w × h box. */
export function heartPoints(w, h) {
  return heartPath(w, h).slice(1, -1).split('L').map((p) => {
    const [x, y] = p.split(' ').map(Number);
    return [x - w / 2, y - h / 2];
  });
}

/** SVG paths for the heart at size s around (cx, cy), and for a W × H screen with that heart cut out. */
export function holePaths(points, { cx, cy, s, W, H }) {
  const heart = `${points.map(([x, y], i) => `${i ? 'L' : 'M'}${(cx + x * s).toFixed(1)} ${(cy + y * s).toFixed(1)}`).join('')}Z`;
  return { heart, hole: `M0 0H${W}V${H}H0Z${heart}` };
}

/** Whether this browser can cut the window. */
function canCutWindow(win, doc) {
  return !!win.CSS?.supports?.('clip-path', "path(evenodd, 'M0 0H1V1Z')") && !!doc.createElementNS;
}

/**
 * The hero as the page shows it now: the opening's black-and-white frame while there is one
 * (spiral.js), else its video's frame, or the still; null if that isn't ready.
 */
function heroPicture(doc) {
  const bw = doc.getElementById?.('hero-bw');
  // never the colour picture in its place: the page would turn grey as the lens hands over
  if (bw) return bw.complete && bw.naturalWidth > 0 ? bw : null;
  const video = doc.querySelector?.('.hero-stage > .scrub-video.ready');
  if (video?.readyState >= 2) return video;
  const still = doc.getElementById?.('hero-still');
  return still?.complete && still.naturalWidth > 0 ? still : null;
}

/** The size of a heart that CSS is animating (1 if it isn't). */
function cssScale(el, win) {
  const m = win.getComputedStyle?.(el)?.transform?.match(/^matrix\(([^,]+),([^,]+)/);
  return m ? Math.hypot(Number(m[1]), Number(m[2])) : 1;
}

/**
 * `onEnter` is called when an animated entrance starts (not when the intro is skipped, or just
 * disappears for reduced motion).
 * `shapes` (src → height / width) lets the photo wall lay itself out before its photos download.
 * `shown` settles once the photos have faded in (at once when there is no intro).
 * @param {{ photos?: string[]|null, layout?: object|null, shapes?: Record<string, number>|null,
 *   intro?: HTMLElement|null, page?: HTMLElement|null, win?: Window, onEnter?: () => void }} options
 * @returns {{ active: boolean, entered: Promise<void>, shown: Promise<void>, enter: () => void }}
 */
export function initIntro({
  photos, layout = null, shapes = null,
  intro = globalThis.document?.getElementById('intro'),
  page = globalThis.document?.querySelector('.page'),
  win = globalThis.window,
  onEnter = null,
  hint = null, // intro-hint.js: shows that the wall can be dragged
} = {}) {
  const inactive = { active: false, entered: Promise.resolve(), shown: Promise.resolve(), enter() {} };
  if (!intro || !win) return inactive;
  const doc = intro.ownerDocument;
  const root = doc.documentElement;

  const unlock = () => {
    root.classList.remove(OPEN_CLASS);
    if (page) page.inert = false;
  };
  if (!root.classList.contains(OPEN_CLASS)) {
    intro.remove(); // skipped (or no inline script): the home page shows directly
    return inactive;
  }

  const section = intro.querySelector('.intro-field');
  const button = intro.querySelector('.intro-enter');
  // The Enter button's glass redraws whenever the photos move (falls back to CSS glass).
  let glass = null;
  // After arriving, the heart gives a soft "lub-dub" every IDLE_MS, whatever the visitor
  // is doing. One timer; none while the page is hidden.
  const heart = button?.parentElement;
  const now = () => win.performance?.now?.() ?? 0;
  let idleTimer = null;
  let arrived = false;
  let leaving = false;
  let opening = false; // the lens or window has taken over from the button
  // The lens, built ahead of the press: null if not yet, false if it can't be.
  let lens = null;
  let prepareTimer = null;
  const prepareLens = () => {
    if (prepareTimer !== null) win.clearTimeout(prepareTimer);
    prepareTimer = null;
    // only where the button's bending glass is showing
    if (lens === null && button?.classList.contains(GLASS_CLASS)) {
      lens = createLens({ doc, win, w: button.offsetWidth, h: button.offsetHeight }) || false;
    }
  };
  const stopIdle = () => {
    if (idleTimer !== null) win.clearTimeout(idleTimer);
    idleTimer = null;
  };
  let calmAt = 0; // when the latest arrival or beat is over
  const scheduleIdle = () => {
    stopIdle();
    if (!arrived || leaving || doc.hidden || prefersReducedMotion(win)) return;
    idleTimer = win.setTimeout(idleBeat, IDLE_MS);
  };
  function idleBeat() {
    stopIdle(); // a hover calls this early: the beat it was waiting for must not also happen
    if (leaving || doc.hidden || prefersReducedMotion(win)) return;
    calmAt = now() + IDLE_RIPPLE.ms;
    heart.classList.remove(BOUNCE_CLASS, SOFT_BEAT_CLASS);
    if (!glass?.ripple(IDLE_RIPPLE)) {
      void heart.offsetWidth; // lets the CSS animation play again
      heart.classList.add(SOFT_BEAT_CLASS);
    }
    scheduleIdle();
  }

  // The heart arrives once, when the photos have faded in: it pops up and ripples (or
  // just bounces without the glass). If that takes too long, CSS has already shown it.
  const arrive = () => {
    if (arrived || leaving || !heart) return;
    arrived = true;
    const late = now() >= ARRIVE_LIMIT_MS;
    heart.classList.add(ARRIVED_CLASS);
    calmAt = now() + RIPPLE_MS;
    if (!late && !prefersReducedMotion(win) && !glass?.ripple()) heart.classList.add(BOUNCE_CLASS);
    scheduleIdle();
    if (!prefersReducedMotion(win) && button?.classList.contains(GLASS_CLASS)) {
      prepareTimer = win.setTimeout(prepareLens, PREPARE_MS);
    }
  };
  // Touch has no hovering, so only a mouse counts. The beat also restarts the idle wait.
  const hoverIn = (e) => {
    if (e.pointerType !== 'mouse' || leaving || !heart || prefersReducedMotion(win)) return;
    heart.classList.add(HOVER_CLASS);
    if (arrived && now() >= calmAt) idleBeat(); // never on top of a beat still playing
  };
  const hoverOut = () => heart?.classList.remove(HOVER_CLASS);
  /** Hands the swell over to the entrance: returns its size now and takes it off at once. */
  const dropHover = () => {
    if (!heart?.classList.contains(HOVER_CLASS)) return 1;
    const swell = parseFloat(win.getComputedStyle?.(heart)?.scale) || 1;
    heart.style.transition = 'none';
    hoverOut();
    return swell;
  };
  let guide = null;
  let resolveShown;
  const shown = new Promise((resolve) => { resolveShown = resolve; });
  const field = initPhotoField({
    photos, layout, shapes, win, panWheel: true, section,
    label: 'Photos. Drag, scroll, or use the arrow keys, to move around.',
    onRender: (drawn) => {
      if (!opening) glass?.update(drawn); // once the page starts to show, the button is only fading
    },
    onShown: () => {
      resolveShown();
      arrive();
      if (!leaving) guide?.start();
    },
  });
  if (!field.active) {
    // No photos configured: show the home page rather than an empty screen.
    unlock();
    intro.remove();
    return inactive;
  }

  if (page) page.inert = true; // keeps Tab focus out of the page behind the intro
  glass = initGlass({ button, section, win });
  guide = hint?.({ intro, section, move: field.move, win });
  doc.addEventListener?.('visibilitychange', scheduleIdle);

  let resolveEntered;
  const entered = new Promise((resolve) => { resolveEntered = resolve; });

  const unlockToTop = () => {
    unlock();
    win.scrollTo?.(0, 0); // start at the top of the hero
  };
  const removeIntro = () => {
    field.destroy();
    intro.remove(); // focus (if on the button) falls back to the page
  };
  const release = () => {
    glass.destroy();
    if (lens) lens.destroy();
    lens = false;
  };
  const finish = () => {
    removeIntro();
    release();
    resolveEntered();
  };
  const fadeOut = () => {
    unlockToTop();
    intro.classList.add(LEAVING_CLASS); // clicks pass through to the page
    win.setTimeout(finish, FADE_MS);
  };
  /** Puts the heart in a beat's state, with or without the bending glass. */
  const pose = (state) => {
    if (!opening) glass.show(state);
    if (heart) heart.style.transform = `scale(${state.scale.toFixed(4)})`;
  };
  /** Where the button's heart is on the screen. */
  const place = () => {
    const w = button.offsetWidth;
    const h = button.offsetHeight;
    const box = buttonBox(button.getBoundingClientRect(), section.getBoundingClientRect(), w, h);
    return { w, h, cx: box.x + w / 2, cy: box.y + h / 2, W: section.clientWidth, H: section.clientHeight };
  };

  /** Starts the flat window; returns how to draw it `since` ms after the squeeze. */
  function openWindow(points, size) {
    opening = true;
    const svg = (tag, className) => {
      const el = doc.createElementNS('http://www.w3.org/2000/svg', tag);
      el.setAttribute('class', className);
      el.setAttribute('aria-hidden', 'true');
      return el;
    };
    const rim = svg('svg', RIM_CLASS);
    const line = svg('path', `${RIM_CLASS}-light`);
    rim.append(line);
    intro.append(rim);
    intro.classList.add(OPENING_CLASS);
    return (since) => {
      const at = place();
      const s = size(LOW_MS + since);
      const paths = holePaths(points, { ...at, s });
      section.style.clipPath = `path(evenodd, '${paths.hole}')`;
      line.setAttribute('d', paths.heart);
      rim.style.opacity = String(smooth(since / RIM_IN_MS) * (1 - smooth((since - RIM_OUT_MS) / (COVER_MS - RIM_OUT_MS))));
      heart.style.transform = `scale(${s.toFixed(4)})`;
      heart.style.opacity = String(1 - smooth(since / WINDOW_HEART_FADE_MS));
    };
  }

  /** How to enter: the lens, the flat window or the fade, with what each needs. */
  function chooseEntrance() {
    if (heart && button && section) {
      const at = place();
      prepareLens();
      if (lens && button.classList.contains(GLASS_CLASS) && lens.start({ ...at, hero: heroPicture(doc) })) {
        return { kind: 'lens', at, end: windowEndScale(at) * LENS_REACH };
      }
      if (lens) lens.remove();
      if (canCutWindow(win, doc)) {
        // the outline is worked out now: it takes a moment, which would show as a hitch later
        return { kind: 'window', at, end: windowEndScale(at), points: heartPoints(at.w, at.h) };
      }
    }
    return { kind: 'fade', end: 0 };
  }

  function enter() {
    if (leaving) return;
    leaving = true;
    stopIdle();
    guide?.stop();
    if (prepareTimer !== null) win.clearTimeout(prepareTimer);
    doc.removeEventListener?.('visibilitychange', scheduleIdle);
    button?.removeEventListener('click', enter);
    button?.removeEventListener('pointerenter', hoverIn);
    button?.removeEventListener('pointerleave', hoverOut);
    if (prefersReducedMotion(win)) {
      unlockToTop();
      finish();
      return;
    }
    win.scrollTo?.(0, 0);
    onEnter?.();

    // Stop whatever beat is playing, remembering the heart as it was at that moment.
    const from = { ...glass.hold() };
    if (heart) {
      if (from.scale === 1) from.scale = cssScale(heart, win);
      heart.classList.remove(BOUNCE_CLASS, SOFT_BEAT_CLASS);
      heart.classList.add(ARRIVED_CLASS);
    }
    from.scale *= dropHover();
    const way = chooseEntrance();
    const size = entranceSize(way.end);
    let draw = null; // the flat window
    let start = null;
    let covered = false; // the page covers the screen

    /** One frame of the lens, `since` ms after the squeeze; false once there is no more. */
    const lensFrame = (since, s) => {
      // a rotated or resized screen no longer matches the copy of the page, and lost graphics
      // can't draw: either way, show the page itself
      const moved = !covered && (section.clientWidth !== way.at.W || section.clientHeight !== way.at.H);
      const look = lensAt(since);
      if (moved || !lens.draw(look, s)) {
        lens.remove();
        return false;
      }
      if (!covered) {
        heart.style.opacity = look.presence < 1 ? '1' : '0'; // stays solid under the lens as it fades in
        if (since >= LENS_IN[1]) opening = true;
        if (since >= LENS_COVERED_MS) { // the page itself can show underneath
          covered = true;
          unlockToTop();
          removeIntro();
        }
      }
      return since < LENS_END_MS;
    };
    const endLens = () => {
      if (!covered) {
        unlockToTop();
        removeIntro();
      }
      lens.remove();
      resolveEntered();
      win.setTimeout(release, RELEASE_MS);
    };

    const step = (now) => {
      start ??= now;
      const t = now - start;
      const since = t - LOW_MS;
      if (t >= PEAK_MS) heart?.classList.add(PRESSED_CLASS);
      if (way.kind === 'lens') {
        const state = pressStateAt(t, from, size);
        if (!covered) pose(state);
        if (since >= 0 && !lensFrame(since, state.scale)) {
          endLens();
          return;
        }
      } else if (since < 0) {
        pose(pressStateAt(t, from, size));
      } else if (way.kind === 'fade') {
        pose(pressStateAt(LOW_MS, from, size));
        fadeOut();
        return;
      } else {
        // clean up a frame after the window covers the screen, so that picture is painted
        if (covered) {
          unlockToTop();
          finish();
          return;
        }
        draw ||= (pose(pressStateAt(LOW_MS, from, size)), openWindow(way.points, size));
        draw(Math.min(COVER_MS, since));
        covered = since >= COVER_MS;
      }
      win.requestAnimationFrame(step);
    };
    pose(pressStateAt(0, from, size));
    win.requestAnimationFrame(step);
  }
  button?.addEventListener('click', enter);
  button?.addEventListener('pointerenter', hoverIn);
  button?.addEventListener('pointerleave', hoverOut);

  return { active: true, entered, shown, enter };
}
