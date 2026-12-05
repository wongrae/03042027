// The doodled tear-off calendar shown in place of the RSVP button once RSVPs close (#tpl-countdown).
export function initInviteCountdown(root) {
  const [today, old] = root.querySelectorAll('.number');
  const label = root.querySelector('.label');
  // Tear yesterday's page off the first time it is seen.
  new IntersectionObserver((entries, seen) => {
    if (!entries[0].isIntersecting) return;
    seen.disconnect();
    root.classList.add('torn');
  }, { rootMargin: '0px 0px -25% 0px' }).observe(root);

  return {
    show(days) {
      const words = days === 1 ? 'day to go' : 'days to go';
      today.textContent = days;
      old.textContent = days + 1;
      label.textContent = words;
      root.setAttribute('aria-label', `${days} ${words}`);
    },
  };
}
