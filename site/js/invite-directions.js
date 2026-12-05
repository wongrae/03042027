// "Get directions": the paper plane flies in from the left edge of the screen on a gently wavy path, the
// words appear behind it as it passes, and it settles at their right, where it then hovers. A short
// dotted trail follows it along the path, the dots vanishing as it moves on. It flies once,
// when the words' place comes up the screen. Without this script, or with reduced motion, both are
// simply there.
import { prefersReducedMotion } from './video-scrub.js';

export const FLY_MS = 1500;
export const TRAIL = 70; // px of dotted line still showing behind the plane
// The waves: how far the plane rises and falls (share of its width), how much it tips with them
// (degrees), and how many there are in the flight.
export const BOB = 0.18;
export const TILT = 5;
export const WAVES = 2;
export const FLY_AT = 0.75; // share of the viewport height

/**
 * The flight `elapsed` ms in, for a plane resting at `rest` (its left edge, px across the screen),
 * `width` wide, past words from `from` to `to`: how far it still is from its place (`dx`, 0 or less),
 * how far above or below it (`dy`, px), how it is tipped (`turn`, degrees, nose with the wave) and the
 * share of the words behind its tail (0..1). The waves die away as it comes in.
 */
export function flight(elapsed, { rest, width, from, to }) {
  const t = Math.min(1, Math.max(0, elapsed / FLY_MS));
  const dx = -(rest + width) * (1 - t) * (1 - t); // starts just off the left edge, easing to a stop
  const calm = 1 - t;
  const phase = 2 * Math.PI * WAVES * t;
  const dy = width * BOB * calm ** 0.5 * Math.sin(phase);
  const turn = TILT * calm ** 0.5 * Math.cos(phase);
  const words = Math.min(1, Math.max(0, (rest + dx - from) / (to - from)));
  return { dx, dy, turn, words, done: t >= 1 };
}

export function initInviteDirections({ link = document.querySelector('.invite-directions'), win = window } = {}) {
  const root = link?.parentElement;
  const plane = root?.querySelector('.invite-plane');
  const words = root?.querySelector('.invite-words');
  const trail = root?.querySelector('.invite-trail');
  if (!plane || !words || !trail || prefersReducedMotion(win)) return;

  const reveal = (node, share) => {
    node.style.clipPath = `inset(-20% ${((1 - share) * 100).toFixed(1)}% -20% 0)`;
  };
  reveal(words, 0);
  plane.style.visibility = 'hidden';

  const fly = () => {
    const canvas = root.getBoundingClientRect();
    const text = words.getBoundingClientRect();
    const box = plane.getBoundingClientRect();
    const place = { rest: box.left, width: box.width, from: text.left, to: text.right };
    // The dotted line is the whole path the plane will take, from the screen's edge only as far as the
    // words, so it never crosses them out. A window on it, just behind the plane's tail, is all that
    // shows: the dots stay put and vanish.
    const end = Math.max(0, text.left - 6);
    const dots = [];
    for (let ms = 0; ms <= FLY_MS; ms += 10) {
      const at = flight(ms, place);
      const x = place.rest + at.dx;
      if (x >= -10 && x <= end) dots.push(`${x.toFixed(1)} ${(10 + at.dy).toFixed(1)}`);
    }
    trail.querySelector('path').setAttribute('d', dots.length ? `M${dots.join('L')}` : '');
    trail.style.left = `${-canvas.left}px`;
    trail.style.top = `${box.top + box.height / 2 - canvas.top - 10}px`; // 10: the path's middle in the 20px box
    trail.style.width = `${end}px`;
    const showTrail = (tail) => {
      const mask = `linear-gradient(to right, transparent ${(tail - TRAIL).toFixed(1)}px, #000 ${tail.toFixed(1)}px, transparent ${tail.toFixed(1)}px)`;
      trail.style.webkitMaskImage = mask;
      trail.style.maskImage = mask;
    };
    showTrail(0);
    trail.style.display = 'block';
    plane.style.visibility = '';

    let started = null;
    const step = (now) => {
      started ??= now;
      const at = flight(now - started, place);
      plane.style.transform = `translate(${at.dx.toFixed(1)}px, ${at.dy.toFixed(1)}px) rotate(${at.turn.toFixed(1)}deg)`;
      reveal(words, at.words);
      showTrail(place.rest + at.dx);
      if (!at.done) return void win.requestAnimationFrame(step);
      plane.style.transform = '';
      words.style.clipPath = '';
      plane.classList.add('landed');
      trail.style.display = 'none';
    };
    win.requestAnimationFrame(step);
  };

  const check = () => {
    const box = link.getBoundingClientRect();
    if (box.top >= win.innerHeight * FLY_AT || box.bottom <= 0) return;
    win.removeEventListener('scroll', check);
    fly();
  };
  win.addEventListener('scroll', check, { passive: true });
  check();
}
