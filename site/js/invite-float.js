// A gentle float-in: pictures marked data-float start a little low and clear (.float-wait) and drift up into
// place the first time they come into view. Done once, not replayed on the way back up. No IntersectionObserver
// or reduced motion: nothing is hidden, so the page just shows as designed.
import { prefersReducedMotion } from './video-scrub.js';

export function initInviteFloat({ root = document, win = window } = {}) {
  if (prefersReducedMotion(win) || typeof win.IntersectionObserver !== 'function') return;
  const watcher = new win.IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      watcher.unobserve(entry.target);
      entry.target.classList.add('float-go');
      entry.target.classList.remove('float-wait');
    }
  }); // as soon as any of it shows: "See you there!" sits near the very end of the page, so a margin could keep it from ever triggering
  for (const node of root.querySelectorAll('[data-float]')) {
    node.classList.add('float-wait');
    watcher.observe(node);
  }
}
