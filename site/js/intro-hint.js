// Shows visitors that the intro's photo wall can be dragged: a soft "fingertip" presses below the
// heart and swipes, the wall moving with it. The swipe plays once more if nothing has been touched.
// The visitor's first real drag ends it for good.
import { prefersReducedMotion } from './video-scrub.js';

export const FIRST_MS = 400; // after the photos appear: soon, before a visitor goes for the heart
export const REPLAY_MS = 3000; // the quiet after the first swipe before the second
export const PRESS_MS = 350; // the fingertip appearing and pressing
export const SWIPE_MS = 900;
export const LIFT_MS = 350; // lifting off again
const DRAG_PX = 8; // moving a finger less than this is a tap, not a drag

const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

/**
 * `move(dx, dy)` moves the photo wall by that many px.
 * @returns {{ start: () => void, stop: () => void }}
 */
export function initIntroHint({ intro, section, move, win }) {
  const doc = intro.ownerDocument;
  const reduced = prefersReducedMotion(win);
  const dot = doc.createElement('div');
  dot.className = 'intro-finger';
  dot.setAttribute('aria-hidden', 'true'); // the wall's own label already says how to move it
  intro.append(dot);

  let timer = null;
  let raf = 0;
  let plays = 0;
  let done = false;
  let press = null; // where the visitor's finger went down

  const halt = () => { // ends a swipe in progress or still to come
    if (timer !== null) win.clearTimeout(timer);
    if (raf) win.cancelAnimationFrame(raf);
    timer = null;
    raf = 0;
    dot.style.opacity = '0';
  };
  const wait = (ms) => {
    halt();
    if (!done && !reduced && plays < 2) timer = win.setTimeout(swipe, ms);
  };

  function swipe() {
    timer = null;
    if (doc.hidden) return wait(REPLAY_MS);
    plays += 1;
    const W = section.clientWidth;
    const H = section.clientHeight;
    const dx = Math.min(220, W * 0.42);
    const dy = -Math.min(130, H * 0.13); // up and to the right
    const from = { x: W / 2 - dx / 2, y: H * 0.66 - dy }; // ends up under the heart
    let start = null;
    let at = 0; // how far through the swipe the wall has been moved
    const step = (t) => {
      start ??= t;
      const ms = t - start;
      const next = ease(Math.min(1, Math.max(0, (ms - PRESS_MS) / SWIPE_MS)));
      if (next !== at) move(dx * (next - at), dy * (next - at));
      at = next;
      const down = Math.min(1, ms / PRESS_MS);
      const lift = Math.min(1, Math.max(0, (ms - PRESS_MS - SWIPE_MS) / LIFT_MS));
      dot.style.opacity = String(down * (1 - lift));
      dot.style.transform = `translate(${from.x + dx * at}px, ${from.y + dy * at}px) translate(-50%, -50%) scale(${1.4 - 0.4 * down + 0.3 * lift})`;
      if (lift < 1) raf = win.requestAnimationFrame(step);
      else {
        raf = 0;
        wait(REPLAY_MS);
      }
    };
    raf = win.requestAnimationFrame(step);
  }

  const stop = () => {
    if (done) return;
    done = true;
    halt();
    for (const [type, fn] of listeners) section.removeEventListener(type, fn);
  };
  // A touch takes over from the demonstration at once; only a real drag ends it for good.
  const onDown = (e) => { press = { x: e.clientX, y: e.clientY }; halt(); };
  const onMove = (e) => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > DRAG_PX) stop(); };
  const onUp = () => { press = null; wait(REPLAY_MS); };
  const onKey = (e) => { if (e.key.startsWith('Arrow')) stop(); };
  const listeners = [
    ['pointerdown', onDown], ['pointermove', onMove], ['pointerup', onUp], ['pointercancel', onUp],
    ['wheel', stop], ['keydown', onKey],
  ];
  for (const [type, fn] of listeners) section.addEventListener(type, fn);

  return {
    start() {
      wait(FIRST_MS);
    },
    stop() { // entering the site
      stop();
      dot.remove();
    },
  };
}
