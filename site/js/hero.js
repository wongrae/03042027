// Hero scroll-scrubbing: the hero becomes a tall scroll section with a pinned
// (sticky) full-viewport stage, and the video's frame follows scroll position
// in both directions (no autoplay). Does nothing — leaving the static still
// layout exactly as designed — when no video is configured, the visitor asked
// for reduced motion, or the browser can't pin the stage / play the video.
import { createScrubVideo, prefersReducedMotion } from './video-scrub.js';

// The hero clip has two parts, scrubbed at different paces: the couple running, then the
// polaroid. Each pace is how much scrolling one second of video gets, in viewport heights
// as a % (lower = faster). If the clip changes, check where its polaroid starts.
export const POLAROID_START_S = 1; // frame 50 of the 50fps clip
export const RUN_VH_PER_SECOND = 121;
export const POLAROID_VH_PER_SECOND = RUN_VH_PER_SECOND / 6; // six times as fast as the running
// Extra scrolling at the end where the last frame (the polaroid) stays pinned before the next
// section slides up, on top of the scrubbing above, so guests get a moment to see it finished.
export const HOLD_VH = 12.5;
// The track used until the video's length is known.
const DEFAULT_TRACK_VH = 250;

/** Scrolling (vh) it takes to scrub from the start of the clip to its end. */
function scrubVh(duration) {
  const run = Math.min(duration, POLAROID_START_S);
  return run * RUN_VH_PER_SECOND + (duration - run) * POLAROID_VH_PER_SECOND;
}

/** Height of the hero's scroll track, in vh, for a video of this length (including the hold). */
export function trackVh(duration) {
  const track = duration > 0 ? Math.round(100 + scrubVh(duration)) : DEFAULT_TRACK_VH;
  return track + HOLD_VH;
}

/**
 * How far through the video (0..1 of its length) to be, given how far through the scrubbing
 * scroll the visitor is (0..1): slower through the running, faster through the polaroid.
 */
export function videoProgress(scrolled, duration) {
  if (!(duration > 0)) return scrolled;
  const vh = scrolled * scrubVh(duration);
  const runVh = Math.min(duration, POLAROID_START_S) * RUN_VH_PER_SECOND;
  const time = vh <= runVh ? vh / RUN_VH_PER_SECOND : POLAROID_START_S + (vh - runVh) / POLAROID_VH_PER_SECOND;
  return Math.min(1, time / duration);
}

/**
 * The viewport height (px) the hero is sized from. In-app browsers such as the Google app resize
 * the page as their toolbars slide in and out, so sizes in vh reflow mid-scroll: the video
 * re-crops and jumps to another frame. So the height is locked: it only grows (toolbars hiding),
 * never shrinks (toolbars showing), and starts over only when the width changes (rotation).
 */
export function lockedViewportHeight(prev, prevWidth, width, height) {
  if (!(height > 0)) return prev > 0 ? prev : 0;
  if (!(prev > 0) || width !== prevWidth) return height;
  return Math.max(prev, height);
}

/**
 * Scroll progress 0..1 through the hero's scroll track (0 = top of hero at the viewport top).
 * It reaches 1 `holdPx` before the end of the track, so the last frame holds for that long.
 */
export function scrollProgress(trackTop, trackHeight, stageHeight, holdPx = 0) {
  const distance = trackHeight - stageHeight - Math.max(0, holdPx || 0);
  if (!(distance > 0)) return 0;
  return Math.min(1, Math.max(0, -trackTop / distance));
}

export function canScrub(win = globalThis.window) {
  try {
    if (!win) return false;
    if (prefersReducedMotion(win)) return false;
    // Sticky pinning needs ancestors that don't create a scroll container (overflow-x:clip).
    return !!win.CSS?.supports?.('overflow-x', 'clip');
  } catch {
    return false;
  }
}

/**
 * `stage` is the pinned box holding the still and video; `onDestroy` runs a function if the hero
 * goes back to the plain still (both used by the opening, spiral.js).
 * With `startWhen` (a promise), the video isn't created, so doesn't start downloading, until
 * it settles: the intro's photos then get the connection to themselves. The still shows meanwhile.
 * @param {{ src: string|null, hero?: HTMLElement|null, win?: Window, startWhen?: Promise<unknown>|null }} options
 * @returns {{ active: boolean, progress: () => number, destroy: () => void,
 *   stage: HTMLElement|null, onDestroy: (fn: () => void) => void }}
 */
export function initHero({ src, hero = document.getElementById('hero'), win = window, startWhen = null } = {}) {
  const inactive = { active: false, progress: () => 0, destroy() {}, stage: null, onDestroy() {} };
  if (!src || !hero || !canScrub(win)) return inactive;

  const doc = hero.ownerDocument;
  const stillImg = hero.querySelector('#hero-still');
  const originalChildren = [...hero.childNodes];

  // On a refresh, start at the top instead of letting the browser jump back to where the
  // visitor was: that jump lands before the hero has grown to its scroll length, flashing
  // the section below and then snapping the video to a frame part-way through.
  // iOS Safari can restore the old position anyway (before this runs, or at page load), so
  // also scroll to the top ourselves, now and once loading finishes, unless the visitor has
  // already started scrolling or the link points somewhere on the page.
  try {
    if ('scrollRestoration' in win.history) win.history.scrollRestoration = 'manual';
  } catch {
    /* ignore */
  }
  let touched = false;
  const markTouched = () => {
    touched = true;
  };
  const interactions = ['touchstart', 'wheel', 'keydown', 'pointerdown'];
  for (const type of interactions) win.addEventListener(type, markTouched, { passive: true, once: true });
  const toTop = () => {
    if (!touched && !win.location?.hash && win.scrollY > 0) win.scrollTo(0, 0);
  };
  toTop();
  win.addEventListener('load', () => {
    toTop();
    win.requestAnimationFrame(toTop); // Safari can restore just after the load event
    for (const type of interactions) win.removeEventListener(type, markTouched);
  }, { once: true });

  // Pin the existing hero content inside a sticky stage and make the hero tall.
  const stage = doc.createElement('div');
  stage.className = 'hero-stage';
  stage.append(...originalChildren);
  hero.append(stage);
  hero.classList.add('hero-scrub');

  // Lock the hero's sizes to a viewport height in px (see lockedViewportHeight). Start from the
  // larger of the window's height and the browser's own 100vh, which Safari already keeps fixed at
  // the full height, so Safari behaves exactly as with vh units.
  const probe = doc.createElement('div');
  probe.style.cssText = 'position:absolute; top:0; left:0; width:0; height:100vh; visibility:hidden; pointer-events:none;';
  hero.append(probe);
  let duration = NaN;
  let lockedW = 0;
  let lockedH = 0;
  const applySize = () => {
    const width = win.innerWidth;
    const height = Math.max(win.innerHeight || 0, probe.offsetHeight || 0);
    const next = lockedViewportHeight(lockedH, lockedW, width, height);
    lockedW = width;
    if (next === lockedH) return;
    lockedH = next;
    hero.style.setProperty('--hero-vh', lockedH + 'px');
    hero.style.height = Math.round((trackVh(duration) * lockedH) / 100) + 'px';
  };
  applySize();
  const onResize = () => {
    applySize();
    schedule();
  };

  const progress = () =>
    videoProgress(
      scrollProgress(hero.getBoundingClientRect().top, hero.offsetHeight, stage.offsetHeight, (lockedH * HOLD_VH) / 100),
      duration,
    );

  let destroyed = false;
  const whenDestroyed = [];
  // The video, once it has been started (see startWhen): until then the still shows.
  let scrub = null;
  const schedule = () => scrub?.schedule();
  const startVideo = () => {
    if (destroyed || scrub) return;
    scrub = createScrubVideo({
      src,
      name: 'hero',
      poster: stillImg?.getAttribute('src'),
      win,
      progress,
      onMeta: (video) => {
        duration = video.duration;
        hero.style.height = Math.round((trackVh(duration) * lockedH) / 100) + 'px';
      },
      onFail: () => destroy(), // fall back to the static still
    });
    (stillImg ? stillImg.after.bind(stillImg) : stage.prepend.bind(stage))(scrub.video);
    scrub.schedule();
  };

  win.addEventListener('scroll', schedule, { passive: true });
  win.addEventListener('resize', onResize);
  if (startWhen) Promise.resolve(startWhen).then(startVideo, startVideo);
  else startVideo();

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    for (const fn of whenDestroyed.splice(0)) fn();
    scrub?.destroy();
    win.removeEventListener('scroll', schedule);
    win.removeEventListener('resize', onResize);
    hero.style.height = '';
    hero.style.removeProperty('--hero-vh');
    hero.classList.remove('hero-scrub');
    hero.replaceChildren(...originalChildren);
  }

  return { active: true, progress, destroy, stage, onDestroy: (fn) => whenDestroyed.push(fn) };
}
