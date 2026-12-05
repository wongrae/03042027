// The RSVP button: stay filled for a moment after a tap, so the press is seen, then open the page.
const HOLD_MS = 350;

export function initInviteRsvp(link) {
  // iOS Safari only applies :active (the dip and the flicks) to elements that listen for touches.
  link.addEventListener('touchstart', () => {}, { passive: true });
  link.addEventListener('click', (e) => {
    // New tab or window: leave it to the browser.
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    link.classList.add('pressed');
    setTimeout(() => location.assign(link.href), HOLD_MS);
  });
  // Coming back with "Back" can restore the page as it was left.
  addEventListener('pageshow', () => link.classList.remove('pressed'));
}
