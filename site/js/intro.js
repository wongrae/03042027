// Full-screen intro, like afterduskmedia.com: the drag-around photo field fills the
// whole screen with an Enter button in the middle. Enter fades the intro away and
// leaves the home page at the top of the hero.
//
// Whether to show it is decided before the first paint by a small inline script in
// index.html's <head>, which adds `intro-open` to <html> (CSS then shows the intro
// and locks page scrolling). That script skips the intro for visitors arriving from
// another page of this site, using the same rule as cameFromSite() below; a test
// checks the two agree. Without JS the class is never added, so there's no intro.
import { initPhotoField } from './photo-field.js';
import { initGlass, IDLE_RIPPLE } from './glass.js';
import { prefersReducedMotion } from './video-scrub.js';

// Fade-out length; matches the .intro opacity transition in base.css.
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
    if (arrived || !heart) return;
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
      glass?.update(drawn);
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

  function enter() {
    if (leaving) return;
    leaving = true;
    stopIdle();
    doc.removeEventListener?.('visibilitychange', scheduleIdle);
    button?.removeEventListener('click', enter);
    unlock();
    win.scrollTo?.(0, 0); // start at the top of the hero
    intro.classList.add(LEAVING_CLASS); // fades out; clicks pass through to the page
    const finish = () => {
      field.destroy();
      glass.destroy();
      intro.remove(); // focus (if on the button) falls back to the page
      resolveEntered();
    };
    if (prefersReducedMotion(win)) finish();
    else win.setTimeout(finish, FADE_MS);
  }
  button?.addEventListener('click', enter);

  return { active: true, entered, enter };
}
