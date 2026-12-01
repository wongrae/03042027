// Hero scroll-scrubbing: the hero becomes a tall scroll section with a pinned
// (sticky) full-viewport stage, and the video's frame follows scroll position
// in both directions (no autoplay). Does nothing — leaving the static still
// layout exactly as designed — when no video is configured, the visitor asked
// for reduced motion, or the browser can't pin the stage / play the video.
import { createScrubVideo, prefersReducedMotion } from './video-scrub.js';

// How much scrolling each second of video gets (in viewport heights, as a %), and the
// bounds on the whole scroll track. 14s of video -> 100 + 14*40 = 660vh, so one swipe
// moves the video a second or two instead of the whole clip.
const SCROLL_VH_PER_SECOND = 40;
const MIN_TRACK_VH = 250;
const MAX_TRACK_VH = 700;
// Extra scrolling at the end where the last frame (the polaroid) stays pinned before the next
// section slides up, on top of the scrubbing above, so guests get a moment to see it finished.
export const HOLD_VH = 25;

/** Height of the hero's scroll track, in vh, for a video of this length (including the hold). */
export function trackVh(duration) {
  const scrub = duration > 0
    ? Math.min(MAX_TRACK_VH, Math.max(MIN_TRACK_VH, Math.round(100 + duration * SCROLL_VH_PER_SECOND)))
    : MIN_TRACK_VH;
  return scrub + HOLD_VH;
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
 * @param {{ src: string|null, hero?: HTMLElement|null, win?: Window }} options
 * @returns {{ active: boolean, progress: () => number, destroy: () => void }}
 */
export function initHero({ src, hero = document.getElementById('hero'), win = window } = {}) {
  const inactive = { active: false, progress: () => 0, destroy() {} };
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
    scrub.schedule();
  };

  const progress = () =>
    scrollProgress(hero.getBoundingClientRect().top, hero.offsetHeight, stage.offsetHeight, (lockedH * HOLD_VH) / 100);

  const scrub = createScrubVideo({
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

  win.addEventListener('scroll', scrub.schedule, { passive: true });
  win.addEventListener('resize', onResize);
  scrub.schedule();

  let destroyed = false;
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    scrub.destroy();
    win.removeEventListener('scroll', scrub.schedule);
    win.removeEventListener('resize', onResize);
    hero.style.height = '';
    hero.style.removeProperty('--hero-vh');
    hero.classList.remove('hero-scrub');
    hero.replaceChildren(...originalChildren);
  }

  return { active: true, progress, destroy };
}
