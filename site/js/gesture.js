// Gesture helpers shared by the draggable sections (the polaroid stack below the
// info section, and the intro's photo field): flick speed, glide slow-down and wheel units.

// Momentum after a swipe is let go: the speed decays with this time constant (ms),
// so a fling coasts about speed × MOMENTUM_MS pixels further. Larger = longer coast.
export const MOMENTUM_MS = 250;
// Only the finger's movement in the last moment before release counts toward its speed.
export const VELOCITY_WINDOW_MS = 100;
export const MAX_FLING = 3; // px/ms
export const MIN_SPEED = 0.02; // px/ms; slower than this and a coast stops

/**
 * Release speed in px/ms (negative = moving left) from recent {t, x} pointer samples.
 * 0 if the finger had stopped (no movement in the last VELOCITY_WINDOW_MS).
 */
export function releaseVelocity(samples, now) {
  const recent = samples.filter((s) => now - s.t <= VELOCITY_WINDOW_MS);
  if (recent.length < 2) return 0;
  const first = recent[0];
  const last = recent[recent.length - 1];
  const dt = last.t - first.t;
  if (!(dt > 0)) return 0;
  return Math.min(MAX_FLING, Math.max(-MAX_FLING, (last.x - first.x) / dt));
}

/** Speed after coasting for dt ms (exponential slow-down). */
export function decayVelocity(v, dt) {
  return v * Math.exp(-dt / MOMENTUM_MS);
}

/** Wheel delta in pixels (some browsers report lines or pages). */
export function wheelPixels(delta, deltaMode, pageWidth) {
  if (deltaMode === 1) return delta * 16;
  if (deltaMode === 2) return delta * pageWidth;
  return delta;
}
