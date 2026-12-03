// Full-screen intro, like afterduskmedia.com: the drag-around photo field fills the
// whole screen with an Enter button in the middle. On Enter the heart gives a "lub-dub",
// and out of the "dub" a heart-shaped window grows until the home page fills the screen,
// at the top of the hero. Browsers that can't cut the window fade the intro out instead.
//
// Whether to show it is decided before the first paint by a small inline script in
// index.html's <head>, which adds `intro-open` to <html> (CSS then shows the intro
// and locks page scrolling). That script skips the intro for visitors arriving from
// another page of this site, using the same rule as cameFromSite() below; a test
// checks the two agree. Without JS the class is never added, so there's no intro.
import { initPhotoField } from './photo-field.js';
import {
  initGlass, rippleAt, buttonBox, heartPath, heartFit, heartDistance, IDLE_RIPPLE, PRESS_RIPPLE,
} from './glass.js';
import { prefersReducedMotion } from './video-scrub.js';

// ---- Entering: the press "lub-dub", then the window ----
export const HANDOFF_MS = 310; // from the press: the window takes over as the "dub" swells
export const WINDOW_MS = 1000; // for the window to grow past every corner
export const WINDOW_EASE = 3; // how much the growth speeds up (1 = steady)
export const PRESS_BLEND_MS = 150; // for a beat that was cut off to ease into the press beat
export const HEART_FADE = 0.3; // the button has faded by this fraction of the window's growth
export const RIM_IN = 0.12; // the rim has appeared by this fraction...
export const RIM_OUT = 0.6; // ...and starts to go at this one, gone by the end
const END_MARGIN = 1.03; // grows this much past the last corner, so no rim is left in it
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
export const OPEN_CLASS = 'intro-open';
export const LEAVING_CLASS = 'intro-leaving';

/**
 * True when the visitor came here from another page of this same site (e.g. "Back"
 * from the RSVP page), so the intro is skipped. `location` needs origin and pathname.
 */
export function cameFromSite(referrer, location) {
  if (!referrer || !location) return false;
  try {
    const from = new URL(referrer);
    return from.origin === location.origin && from.pathname !== location.pathname;
  } catch {
    return false;
  }
}

const smooth = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };

/**
 * The press beat `t` ms after pressing, as a rippleAt() state. `from` is how the heart was
 * when pressed: the beat starts from there and eases away from it, so a cut-off beat doesn't
 * snap. Its shaking has died down by HANDOFF_MS, so the window's outline matches the heart's.
 */
export function pressBeatAt(t, from = rippleAt(Infinity)) {
  const beat = rippleAt(t, PRESS_RIPPLE);
  const left = 1 - smooth(t / PRESS_BLEND_MS); // how much of `from` remains
  const calm = 1 - smooth(t / HANDOFF_MS);
  return {
    scale: beat.scale + (from.scale - 1) * left,
    wobble: beat.wobble * calm + from.wobble * left,
    wobblePhase: left > 0.5 ? from.wobblePhase : beat.wobblePhase,
    wave: beat.wave * calm + from.wave * left,
    wavePhase: left > 0.5 ? from.wavePhase : beat.wavePhase,
    done: false,
  };
}

/**
 * The window's size (1 = the button's heart) at fraction `u` of its growth: it starts at the
 * heart's size and speed at the hand-off and speeds up to `end`.
 */
export function windowScale(u, end) {
  const start = pressBeatAt(HANDOFF_MS).scale;
  const speed = (start - pressBeatAt(HANDOFF_MS - 1).scale) * WINDOW_MS; // per whole growth
  const x = Math.min(1, Math.max(0, u));
  return start + speed * x + (end - start - speed) * x ** WINDOW_EASE;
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

/** The size of a heart that CSS is animating (1 if it isn't). */
function cssScale(el, win) {
  const m = win.getComputedStyle?.(el)?.transform?.match(/^matrix\(([^,]+),([^,]+)/);
  return m ? Math.hypot(Number(m[1]), Number(m[2])) : 1;
}

/**
 * @param {{ photos?: string[]|null, layout?: object|null, intro?: HTMLElement|null,
 *   page?: HTMLElement|null, win?: Window }} options
 * @returns {{ active: boolean, entered: Promise<void>, enter: () => void }}
 */
export function initIntro({
  photos, layout = null,
  intro = globalThis.document?.getElementById('intro'),
  page = globalThis.document?.querySelector('.page'),
  win = globalThis.window,
} = {}) {
  const inactive = { active: false, entered: Promise.resolve(), enter() {} };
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
  let opening = false; // the window has taken over from the press beat
  const stopIdle = () => {
    if (idleTimer !== null) win.clearTimeout(idleTimer);
    idleTimer = null;
  };
  const scheduleIdle = () => {
    stopIdle();
    if (!arrived || leaving || doc.hidden || prefersReducedMotion(win)) return;
    idleTimer = win.setTimeout(idleBeat, IDLE_MS);
  };
  function idleBeat() {
    idleTimer = null;
    if (leaving || doc.hidden || prefersReducedMotion(win)) return;
    heart.classList.remove(BOUNCE_CLASS, SOFT_BEAT_CLASS);
    if (!glass?.ripple(IDLE_RIPPLE)) {
      void heart.offsetWidth; // lets the CSS animation play again
      heart.classList.add(SOFT_BEAT_CLASS);
    }
    scheduleIdle();
  }

  // The heart arrives once, when the photos are first placed: it pops up and ripples (or
  // just bounces without the glass). If that takes too long, CSS has already shown it.
  const arrive = () => {
    if (arrived || leaving || !heart) return;
    arrived = true;
    const late = now() >= ARRIVE_LIMIT_MS;
    heart.classList.add(ARRIVED_CLASS);
    if (!late && !prefersReducedMotion(win) && !glass?.ripple()) heart.classList.add(BOUNCE_CLASS);
    scheduleIdle();
  };
  const field = initPhotoField({
    photos, layout, win, panWheel: true, section,
    label: 'Photos. Drag, scroll, or use the arrow keys, to move around.',
    onRender: (drawn) => {
      if (!opening) glass?.update(drawn); // once the window opens, the button is only fading
      arrive();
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
  doc.addEventListener?.('visibilitychange', scheduleIdle);

  let resolveEntered;
  const entered = new Promise((resolve) => { resolveEntered = resolve; });

  const unlockToTop = () => {
    unlock();
    win.scrollTo?.(0, 0); // start at the top of the hero
  };
  const finish = () => {
    field.destroy();
    glass.destroy();
    intro.remove(); // focus (if on the button) falls back to the page
    resolveEntered();
  };
  const fadeOut = () => {
    unlockToTop();
    intro.classList.add(LEAVING_CLASS); // clicks pass through to the page
    win.setTimeout(finish, FADE_MS);
  };
  /** Puts the heart in a beat's state, with or without the bending glass. */
  const pose = (state) => {
    glass.show(state);
    if (heart) heart.style.transform = `scale(${state.scale.toFixed(4)})`;
  };

  /** Starts the window; returns how to draw it at fraction u of its growth. */
  function openWindow(points) {
    pose(pressBeatAt(HANDOFF_MS)); // at rest in shape, for the hand-off
    opening = true;
    const svg = (tag, className) => {
      const el = doc.createElementNS('http://www.w3.org/2000/svg', tag);
      el.setAttribute('class', className);
      el.setAttribute('aria-hidden', 'true');
      return el;
    };
    const rim = svg('svg', RIM_CLASS);
    const lines = [svg('path', `${RIM_CLASS}-rose`), svg('path', `${RIM_CLASS}-light`)];
    rim.append(...lines);
    intro.append(rim);
    intro.classList.add(OPENING_CLASS);
    const w = button.offsetWidth;
    const h = button.offsetHeight;
    let screen = null; // measured again if the screen changes size
    return (u) => {
      const W = section.clientWidth;
      const H = section.clientHeight;
      if (screen?.W !== W || screen.H !== H) {
        const box = buttonBox(button.getBoundingClientRect(), section.getBoundingClientRect(), w, h);
        const at = { w, h, cx: box.x + w / 2, cy: box.y + h / 2, W, H };
        screen = { ...at, end: windowEndScale(at) };
      }
      const s = windowScale(u, screen.end);
      const paths = holePaths(points, { ...screen, s });
      section.style.clipPath = `path(evenodd, '${paths.hole}')`;
      for (const line of lines) line.setAttribute('d', paths.heart);
      rim.style.opacity = String(smooth(u / RIM_IN) * (1 - smooth((u - RIM_OUT) / (1 - RIM_OUT))));
      heart.style.transform = `scale(${s.toFixed(4)})`;
      heart.style.opacity = String(1 - smooth(u / HEART_FADE));
    };
  }

  function enter() {
    if (leaving) return;
    leaving = true;
    stopIdle();
    doc.removeEventListener?.('visibilitychange', scheduleIdle);
    button?.removeEventListener('click', enter);
    if (prefersReducedMotion(win)) {
      unlockToTop();
      finish();
      return;
    }
    win.scrollTo?.(0, 0);

    // Stop whatever beat is playing, remembering the heart's size at that moment.
    const from = { ...glass.hold() };
    if (heart) {
      if (from.scale === 1) from.scale = cssScale(heart, win);
      heart.classList.remove(BOUNCE_CLASS, SOFT_BEAT_CLASS);
      heart.classList.add(ARRIVED_CLASS);
    }
    const windowed = !!(heart && button && section) && canCutWindow(win, doc);
    // worked out now: it takes a moment, which would show as a hitch at the hand-off
    const points = windowed ? heartPoints(button.offsetWidth, button.offsetHeight) : null;
    let draw = null;
    let start = null;
    let covered = false; // the fully open window has been drawn
    const step = (now) => {
      start ??= now;
      const t = now - start;
      if (!windowed) {
        if (t >= PRESS_RIPPLE.ms) {
          pose(rippleAt(Infinity));
          fadeOut();
          return;
        }
        pose(pressBeatAt(t, from));
      } else if (t < HANDOFF_MS) {
        pose(pressBeatAt(t, from));
      } else {
        // Clean up a frame after the window covers the screen: removing the glass can stall
        // for a moment, which mustn't hold back that last picture.
        if (covered) {
          unlockToTop();
          finish();
          return;
        }
        draw ||= openWindow(points);
        const u = (t - HANDOFF_MS) / WINDOW_MS;
        draw(Math.min(1, u));
        covered = u >= 1;
      }
      win.requestAnimationFrame(step);
    };
    pose(pressBeatAt(0, from));
    win.requestAnimationFrame(step);
  }
  button?.addEventListener('click', enter);

  return { active: true, entered, enter };
}
