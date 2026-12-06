// The ribbon at the far end of the dining table waves as if someone were holding it where it meets the table
// and swinging it from side to side: the wave starts at that end and travels out to the tip, which swings widest.
// The ribbon picture is redrawn into a canvas one column at a time, each column lifted or dropped by its share
// of the wave. Only while it is on screen. With reduced motion (or no canvas) the plain picture stays.
import { prefersReducedMotion } from './video-scrub.js';

// the ribbon picture's own size in px (scripts/cut-time-parts.mjs), room above and below for the swing, and the
// canvas's pixels per picture pixel
export const RIBBON = { width: 83, height: 34, pad: 16, scale: 2 };
const WAVE = { held: 16, amplitude: 11, wavelength: 80, period: 2.4 }; // columns, px, columns, seconds

/** How far column `x` of the ribbon is lifted (negative) or dropped, in picture px, `seconds` into the wave. */
export function waveOffset(x, seconds, wave = WAVE, width = RIBBON.width) {
  const along = Math.min(1, Math.max(0, (x - wave.held) / (width - 1 - wave.held)));
  const swing = along * along * (3 - 2 * along); // nothing where it's held, the most at the tip
  const phase = seconds / wave.period - Math.max(0, x - wave.held) / wave.wavelength;
  return wave.amplitude * swing * Math.sin(2 * Math.PI * phase);
}

export function initInviteRibbon({ root = document, win = window } = {}) {
  const holder = root.querySelector('.invite-ribbon');
  const picture = holder?.querySelector('img');
  if (!picture || prefersReducedMotion(win) || typeof win.IntersectionObserver !== 'function') return;
  const start = () => {
    const { width, height, pad, scale } = RIBBON;
    const canvas = root.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = (height + 2 * pad) * scale;
    canvas.style.top = `${(-pad / height) * 100}%`;
    canvas.style.height = `${((height + 2 * pad) / height) * 100}%`;
    canvas.setAttribute('aria-hidden', 'true');
    const context = canvas.getContext('2d');
    if (!context) return;
    context.imageSmoothingQuality = 'high';
    const draw = (seconds) => {
      context.clearRect(0, 0, canvas.width, canvas.height);
      for (let x = 0; x < width; x++) {
        context.drawImage(picture, x, 0, 1, height, x * scale, (pad + waveOffset(x, seconds)) * scale, scale, height * scale);
      }
    };
    draw(0);
    holder.append(canvas);
    picture.style.visibility = 'hidden';

    let frame = 0;
    let began = 0;
    const tick = (now) => {
      if (!began) began = now;
      draw((now - began) / 1000);
      frame = win.requestAnimationFrame(tick);
    };
    new win.IntersectionObserver((entries) => {
      const visible = entries[entries.length - 1].isIntersecting;
      if (visible && !frame) frame = win.requestAnimationFrame(tick);
      if (!visible && frame) { win.cancelAnimationFrame(frame); frame = 0; began = 0; }
    }).observe(holder);
  };
  if (picture.complete && picture.naturalWidth) start();
  else picture.addEventListener('load', start, { once: true });
}
