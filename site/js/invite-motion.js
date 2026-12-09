// The little movements in the timeline drawings (the disco ball, the candle flames, the two free hands) are
// CSS animations; this only lets them run while their drawing is on screen, so a phone isn't animating what
// nobody can see. No IntersectionObserver or reduced motion: they stay still, which looks like the original.
import { prefersReducedMotion } from './video-scrub.js';

export function initInviteMotion({ root = document, win = window } = {}) {
  if (prefersReducedMotion(win) || typeof win.IntersectionObserver !== 'function') return;
  const watcher = new win.IntersectionObserver((entries) => {
    for (const entry of entries) entry.target.classList.toggle('live', entry.isIntersecting);
  });
  for (const node of root.querySelectorAll('.invite-time, .invite-kiss')) watcher.observe(node);
}
