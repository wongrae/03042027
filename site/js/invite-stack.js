// The "You are invited" stack in the text section: the lines appear one by one as the guest scrolls
// (and go again on the way back). Without this script, or with reduced motion, all of them show.
import { prefersReducedMotion } from './video-scrub.js';

// Where the top line is on screen (share of the viewport height) when the first and last lines appear.
export const FIRST_AT = 0.85;
export const LAST_AT = 0.3;

/** How many of `count` lines show, for the top line at `top` px. */
export function linesShown(top, viewportHeight, count) {
  if (!(viewportHeight > 0)) return count;
  const p = (FIRST_AT - top / viewportHeight) / (FIRST_AT - LAST_AT);
  if (p < 0) return 0;
  return Math.min(count, Math.floor(p * (count - 1) + 1e-9) + 1);
}

export function initInviteStack({ root = document.querySelector('.info-art'), win = window } = {}) {
  const lines = root ? [...root.querySelectorAll('.invite-line')] : [];
  if (!lines.length || prefersReducedMotion(win)) return;
  const hearts = root.querySelector('.invite-hearts');
  hearts?.classList.add('armed'); // he waits off to the right until she is knocked off (only with this script running: otherwise both just stand there)
  let queued = false;
  const update = () => {
    queued = false;
    // The top line never moves (the others only slide inside their own place), so it measures the scroll.
    const shown = linesShown(lines[0].parentElement.getBoundingClientRect().top + lines[0].offsetTop, win.innerHeight, lines.length);
    lines.forEach((line, i) => line.classList.toggle('waiting', i >= shown));
    if (shown >= lines.length) hearts?.classList.add('hit'); // the last line has landed: she is knocked off, once; she stays on his head after that
  };
  const schedule = () => {
    if (queued) return;
    queued = true;
    win.requestAnimationFrame(update);
  };
  win.addEventListener('scroll', schedule, { passive: true });
  win.addEventListener('resize', schedule);
  update();
}
