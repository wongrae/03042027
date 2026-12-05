// The red circle round the date, in disappearing ink: while the pen is still drawing it, the ink dries
// away oldest first, trailing behind; a little after it has all gone the pen draws it again, for as long
// as the calendar is on screen. The line is redrawn here from the pen's route (not uncovered from the designer's picture), so
// only the pen tip ever grows, even where the two loops run close. Without this script, or with reduced
// motion, the picture is simply there.
import { prefersReducedMotion } from './video-scrub.js';
import { PEN } from './invite-circle-pen.js';

export const DRAW_MS = 1800;
// How long after the pen starts the first ink begins to dry. Less than DRAW_MS, so it trails the pen.
export const DRY_AFTER_MS = 800;
export const DRY_MS = 1800;
export const BLANK_MS = 1250;
const CYCLE_MS = DRY_AFTER_MS + DRY_MS + BLANK_MS;
// How much of the route is part-dried at once (share of its length), and in how many steps of faintness.
export const SOFT = 0.3;
const STEPS = 8;
// The circle starts when its top is this far up the screen (share of the viewport height).
export const DRAW_AT = 0.65;
// How much heavier than the designer's line to draw. The line keeps its fountain-pen thick and thin. The
// still picture, invite-circle.png, is drawn at this weight too.
export const NIB = 1.4;

const ease = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
};

/**
 * The ink `elapsed` ms after the first stroke began. `to`: how far along the route the pen has got
 * (0..1). `dry`: the drying front; ink before `dry - SOFT` is gone, ink past `dry` is still full.
 */
export function ink(elapsed) {
  const t = Math.max(0, elapsed) % CYCLE_MS;
  const drying = t - DRY_AFTER_MS;
  if (drying >= DRY_MS) return { to: 0, dry: 0 }; // blank
  return { to: ease(t / DRAW_MS), dry: drying > 0 ? ease(drying / DRY_MS) * (1 + SOFT) : 0 };
}

const f = (n) => n.toFixed(2);

/** SVG path for the ink between `from` and `to` (shares of the route, 0..1), with round ends. */
export function inkPath(from, to, pen = PEN, nib = NIB) {
  const last = pen.length - 1;
  const a = Math.min(1, Math.max(0, from)) * last;
  const b = Math.min(1, Math.max(0, to)) * last;
  if (!(b - a > 0.01)) return '';
  const at = (i) => {
    const k = Math.min(last - 1, Math.floor(i));
    return pen[k].map((v, j) => v + (pen[k + 1][j] - v) * (i - k));
  };
  const points = [at(a)];
  for (let k = Math.floor(a) + 1; k < b; k++) points.push(pen[k]);
  points.push(at(b));

  const sides = points.map(([x, y, width], i) => {
    const [px, py] = points[Math.max(0, i - 1)];
    const [nx, ny] = points[Math.min(points.length - 1, i + 1)];
    const length = Math.hypot(nx - px, ny - py) || 1;
    const dx = (-(ny - py) / length) * ((width * nib) / 2);
    const dy = ((nx - px) / length) * ((width * nib) / 2);
    return [`${f(x + dx)} ${f(y + dy)}`, `${f(x - dx)} ${f(y - dy)}`];
  });
  // Many small pieces all wound the same way, so where the line crosses itself no hole appears.
  let d = '';
  for (let i = 0; i < sides.length - 1; i++) d += `M${sides[i][0]}L${sides[i + 1][0]}L${sides[i + 1][1]}L${sides[i][1]}Z`;
  for (const [x, y, width] of [points[0], points[points.length - 1]]) {
    const corners = Array.from({ length: 10 }, (_, i) => {
      const turn = (-2 * Math.PI * i) / 10;
      return `${f(x + (Math.cos(turn) * width * nib) / 2)} ${f(y + (Math.sin(turn) * width * nib) / 2)}`;
    });
    d += `M${corners.join('L')}Z`;
  }
  return d;
}

export function initInviteCircle({ root = document.querySelector('.invite-circle'), win = window } = {}) {
  if (!root || prefersReducedMotion(win)) return;
  const doc = root.ownerDocument;
  const svg = (name) => doc.createElementNS('http://www.w3.org/2000/svg', name);
  const drawing = svg('svg');
  drawing.setAttribute('viewBox', '0 0 390 405');
  // One stretch of line per strength of ink: the part-dried steps, then everything still full.
  const bands = Array.from({ length: STEPS }, (_, i) => {
    const band = svg('path');
    band.setAttribute('fill-opacity', String((i + 1) / STEPS));
    drawing.append(band);
    return band;
  });
  root.replaceChildren(drawing); // in place of the picture

  const show = ({ to, dry }) => {
    const edge = (i) => Math.max(0, dry - SOFT + (SOFT * i) / STEPS);
    bands.forEach((band, i) => {
      const end = i === STEPS - 1 ? to : Math.min(to, edge(i + 2));
      band.setAttribute('d', inkPath(edge(i + 1), end));
    });
  };

  let started = null;
  let frame = 0;
  let running = false;
  const step = (now) => {
    started ??= now;
    show(ink(now - started));
    frame = win.requestAnimationFrame(step);
  };
  const check = () => {
    const box = root.getBoundingClientRect();
    if (!running && box.top < win.innerHeight * DRAW_AT && box.bottom > 0) {
      running = true;
      frame = win.requestAnimationFrame(step);
    } else if (running && (box.top > win.innerHeight || box.bottom < 0)) {
      running = false; // off screen: rest, and start afresh next time
      win.cancelAnimationFrame(frame);
      started = null;
      show({ to: 0, dry: 0 });
    }
  };
  show({ to: 0, dry: 0 });
  win.addEventListener('scroll', check, { passive: true });
  win.addEventListener('resize', check);
  check();
}
