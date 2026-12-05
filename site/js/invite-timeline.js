// The timeline draws itself with the scroll: the pen runs down the line, each time appears as the pen
// reaches it, then the pen goes round the heart and colours it in. The heart needs no more scrolling once the
// pen gets there: the page ends soon after, so there may be none left. What is drawn stays drawn. The line is
// redrawn from its route; the heart is the designer's picture, uncovered by mask lines. Without this
// script, or with reduced motion, everything is simply there.
import { prefersReducedMotion } from './video-scrub.js';
import { inkPath } from './invite-circle.js';
import { TIMELINE_PEN, HEART_EDGE, HEART_SCRIBBLE } from './invite-timeline-pen.js';

// The pen keeps to this height on screen (share of the viewport height) as the guest scrolls.
export const PEN_AT = 0.72;
// Progress runs 0..1 down the line, then on to 1 + EDGE + SCRIBBLE for the heart.
export const EDGE = 0.1;
export const SCRIBBLE = 0.16;
export const END = 1 + EDGE + SCRIBBLE;
// The fastest the pen moves (progress per second), so a quick scroll still shows it drawing.
export const SPEED = 0.8;
// Where the line sits in the design's lower part (the picture the layers lie over, 1290 px wide).
const LINE = { x: 391, y: 355 };

/**
 * Where the pen should get to, for the line's top `top` px down the screen and its height `height`. Once it
 * is down the whole line, or the page can scroll no further (`atEnd`: tall screens), that is the finished heart.
 */
export function target(top, height, viewportHeight, atEnd = false) {
  if (!(height > 0)) return 0;
  const scrolled = (viewportHeight * PEN_AT - top) / height;
  return atEnd || scrolled >= 1 ? END : Math.max(0, scrolled);
}

/** The next progress: towards `goal` at no more than SPEED, and never backwards. */
export function advance(now, goal, seconds) {
  return Math.max(now, Math.min(goal, now + SPEED * seconds));
}

/** Share of the route at which the pen first gets down to height `y` (the line picture's pixels). */
export function reaches(y, pen = TIMELINE_PEN) {
  const i = pen.findIndex((point) => point[1] >= y);
  return i < 0 ? 1 : i / (pen.length - 1);
}

export function initInviteTimeline({ root = document.querySelector('.invite-timeline'), win = window } = {}) {
  if (!root || prefersReducedMotion(win)) return;
  const doc = root.ownerDocument;
  const el = (name, attributes) => {
    const node = doc.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  };

  const picture = root.querySelector('.invite-line-picture');
  const ink = el('path', { class: 'invite-timeline-ink', transform: `translate(${LINE.x} ${LINE.y})` });
  picture.replaceWith(ink);

  const heart = root.querySelector('.invite-heart-picture');
  const mask = el('mask', { id: 'invite-heart-mask', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: 191, height: 192 });
  const stroke = (d, width) =>
    el('path', { d, pathLength: 1, fill: 'none', stroke: '#fff', 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const edge = stroke(HEART_EDGE, 22);
  const scribble = stroke(HEART_SCRIBBLE, 26);
  mask.append(edge, scribble);
  heart.before(mask);
  heart.setAttribute('mask', 'url(#invite-heart-mask)');
  const uncover = (path, share) => {
    // hidden outright at nothing, or the round cap would leave a dot
    path.setAttribute('visibility', share > 0 ? 'visible' : 'hidden');
    path.setAttribute('stroke-dasharray', `${share} 2`);
  };

  const times = [...root.parentElement.querySelectorAll('.invite-time')].map((node) => {
    node.classList.add('waiting');
    return { node, at: reaches(Number(node.dataset.at)) };
  });

  const show = (p) => {
    ink.setAttribute('d', inkPath(0, Math.min(1, p), TIMELINE_PEN, 1));
    uncover(edge, Math.min(1, Math.max(0, (p - 1) / EDGE)));
    uncover(scribble, Math.min(1, Math.max(0, (p - 1 - EDGE) / SCRIBBLE)));
    for (const time of times) if (p > 0 && p >= time.at) time.node.classList.remove('waiting');
  };

  let progress = 0;
  let last = null;
  let frame = 0;
  const goal = () => {
    const box = root.getBoundingClientRect();
    const scale = box.width / 1290;
    const first = TIMELINE_PEN[0][1];
    const length = TIMELINE_PEN[TIMELINE_PEN.length - 1][1] - first;
    // not before any scrolling: a page that is still loading can look as if it ends here
    const atEnd = win.scrollY > 0 && win.scrollY + win.innerHeight >= doc.documentElement.scrollHeight - 4;
    return target(box.top + (LINE.y + first) * scale, length * scale, win.innerHeight, atEnd);
  };
  const step = (now) => {
    const seconds = last === null ? 1 / 60 : Math.min(0.05, (now - last) / 1000);
    last = now;
    const to = goal();
    progress = advance(progress, to, seconds);
    show(progress);
    frame = progress < to ? win.requestAnimationFrame(step) : 0;
    if (!frame) last = null;
  };
  const check = () => {
    if (!frame && goal() > progress) frame = win.requestAnimationFrame(step);
  };
  show(0);
  win.addEventListener('scroll', check, { passive: true });
  win.addEventListener('resize', check);
  check();
}
