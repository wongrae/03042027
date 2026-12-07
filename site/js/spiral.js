// The home page's opening: the hero starts in black and white with the spiral of words over it.
// The spiral writes itself as the heart opens, falls away like petals as the guest scrolls, and
// the video, already scrubbing, eases back into colour. Needs the scrubbing hero (hero.js); where
// that isn't running, or the artwork can't load, the page is simply the colour hero.
import { SPIRAL } from './spiral-data.js';

// ---- writing: one piece at a time, in order ----
export const SENTENCE_PIECES = 34; // the letters before the long "ooo"
export const LETTER_MS = 25;
export const RING_MS = 3.5;
export const LAND_MS = 160; // each piece settles from slightly large
// ---- leaving, as fractions of the exit distance ----
export const EXIT_VH = 90; // the exit distance, in % of the locked viewport height
export const LAST_START = 0.68; // when the innermost pieces start to leave
export const FALL = 0.3; // how long each piece takes
export const COLOUR_FROM = 0.35; // grey until here, full colour at the end
// Scrolled further than this, writing (or artwork that arrives late) waits until the guest is back.
const LATE_LIMIT = 0.1;

export const SENTENCE = "I'm happy we get to be together in this world";
const BW_SRC = './img/hero-still-bw.jpg';
const ART_SRC = './img/spiral.png';
const PAD = 5;
// On iPhone, a canvas made while the page is first loading draws soft (until a pinch zoom), and
// redrawing on it doesn't help. So the spiral gets a new canvas when it starts writing: when the
// heart is pressed, or, where there is no press (returning guests), this long after the artwork is in.
export const ARRIVAL_MS = 300;

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => t * t * (3 - 2 * t);

/** When piece `i` starts to appear, ms after the writing begins. */
export function appearAt(i) {
  return Math.min(i, SENTENCE_PIECES) * LETTER_MS + Math.max(0, i - SENTENCE_PIECES) * RING_MS;
}

/** How long writing `n` pieces takes, in ms. */
export const writeMs = (n) => appearAt(n - 1) + LAND_MS;

/** How far piece `i` has appeared (0..1), `ms` after the writing began. */
export const writtenAmount = (i, ms) => clamp((ms - appearAt(i)) / LAND_MS);

/** How far piece `i` of `n` has left (0..1) at exit progress `p` (0..1). Outermost go first. */
export const leaveAmount = (i, n, p) => clamp((p - (i / n) * LAST_START) / FALL);

/** How grey the hero is (1 = black and white) at exit progress `p`. */
export const greyAmount = (p) => 1 - ease(clamp((p - COLOUR_FROM) / (1 - COLOUR_FROM)));

/** Exit progress (0..1) for a hero whose top is at `top` px, in a viewport `vh` px tall. */
export const exitProgress = (top, vh) => (vh > 0 ? clamp(-top / ((vh * EXIT_VH) / 100)) : 0);

/** The spiral's box on a `width` × `height` screen: as big as fits, centred, proportions kept. */
export function spiralBox(width, height, art = SPIRAL) {
  const w = Math.min(width * 0.98, height * 0.68, 540);
  const h = (w * art.height) / art.width;
  return { x: (width - w) / 2, y: (height - h) / 2, w, h, scale: w / art.width };
}

/** A number in -1..1 fixed by the piece and `k`, so scrolling back retraces the same path. */
const fixedRandom = (i, k) => (Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;

/**
 * Where piece `i` (centre `cx`, `cy` in artwork px) is drawn after leaving by `e` (0..1): like a
 * petal it drifts out from the middle, lifts, sways, falls, turns and fades.
 */
export function petal(i, cx, cy, e, box, art = SPIRAL) {
  const k = box.scale;
  const outX = (cx - art.width / 2) * k;
  const outY = (cy - art.height * 0.55) * k;
  return {
    x: box.x + cx * k + outX * 0.25 * e + Math.sin(e * 5 + i) * 14 * fixedRandom(i, 2) * e,
    y: box.y + cy * k + outY * 0.1 * e - 18 * Math.sin(Math.PI * e) + (60 + 90 * Math.abs(fixedRandom(i, 3))) * e * e,
    turn: fixedRandom(i, 1) * 3 * e,
    alpha: 1 - ease(e),
  };
}

/**
 * Sets up the opening over a scrubbing hero. Returns null where there is none to set up.
 * `write(delay)` writes the spiral after `delay` ms; `writeOnArrival()` writes it with no press.
 * @param {{ source: { active: boolean, stage?: HTMLElement|null, onDestroy?: (fn: Function) => void },
 *   hero?: HTMLElement|null, win?: Window, art?: typeof SPIRAL }} options
 */
export function initSpiral({ source, hero = globalThis.document?.getElementById('hero'), win = globalThis.window, art = SPIRAL } = {}) {
  const stage = source?.stage;
  if (!source?.active || !stage || !hero || !win) return null;
  const doc = hero.ownerDocument;

  // The black-and-white first frame, over the video until the guest scrolls (the heart's lens
  // carries it too: intro.js looks for #hero-bw).
  const bw = doc.createElement('img');
  bw.id = 'hero-bw';
  bw.alt = '';
  bw.src = BW_SRC;
  stage.append(bw);

  const makeCanvas = () => {
    const el = doc.createElement('canvas');
    el.className = 'spiral';
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', SENTENCE);
    return el;
  };
  let canvas = makeCanvas();
  let ctx = canvas.getContext?.('2d');
  doc.body.append(canvas);
  let arrivalTimer = null; // for writing without a press, see ARRIVAL_MS

  const n = art.pieces.length;
  let sprites = null; // one small canvas per piece, once the artwork is in
  let writeStart = null; // when writing starts (ms, performance.now); -Infinity = show it written
  let held = false; // the artwork came late, with the guest already scrolled: wait for the top
  let waiting = false; // write when the guest is next at the top (no press: see writeOnArrival)
  let frame = 0;
  let size = '';
  let drawn = ''; // what the canvas shows now, so unchanged frames aren't redrawn
  let destroyed = false;

  const now = () => win.performance?.now?.() ?? 0;
  const viewport = () => parseFloat(hero.style.getPropertyValue('--hero-vh')) || win.innerHeight;

  /** Turns the video and still under the black-and-white frame grey by `g` (0..1). */
  function shade(p) {
    const g = greyAmount(p);
    bw.style.visibility = p > 0 ? 'hidden' : '';
    stage.classList.toggle('spiral-grey', g > 0);
    if (g > 0) stage.style.setProperty('--spiral-grey', g.toFixed(3));
    else stage.style.removeProperty('--spiral-grey');
  }

  function fit(width, height) {
    const dpr = Math.min(2, win.devicePixelRatio || 1);
    const next = `${width}x${height}x${dpr}`;
    if (next === size) return;
    size = next;
    drawn = '';
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw() {
    frame = 0;
    if (destroyed) return;
    const vh = viewport();
    const p = exitProgress(hero.getBoundingClientRect().top, vh);
    shade(p);
    if (!sprites) return;
    if (held && p <= LATE_LIMIT) held = false;
    if (waiting && p <= LATE_LIMIT) {
      waiting = false;
      write();
      return;
    }

    const width = win.innerWidth;
    fit(width, vh);
    const ms = writeStart === null || held ? -1 : now() - writeStart;
    const writing = writeStart !== null && !held && ms < writeMs(n);
    const state = ms < 0 || p >= 1 ? 'empty' : writing ? '' : `all ${p}`;
    if (writing) schedule();
    if (state && state === drawn) return;
    drawn = state;
    ctx.clearRect(0, 0, width, vh);
    if (state === 'empty') return;

    const box = spiralBox(width, vh, art);
    art.pieces.forEach(([x, y, w, h], i) => {
      const shown = writtenAmount(i, ms);
      if (shown <= 0) return;
      const e = leaveAmount(i, n, p);
      if (e >= 1) return;
      const at = petal(i, x + w / 2, y + h / 2, e, box, art);
      const k = box.scale * (1 + 0.8 * (1 - shown)); // lands from slightly large
      const sprite = sprites[i];
      ctx.save();
      ctx.globalAlpha = shown * at.alpha;
      ctx.translate(at.x, at.y);
      ctx.rotate(at.turn);
      ctx.drawImage(sprite, (-sprite.width / 2) * k, (-sprite.height / 2) * k, sprite.width * k, sprite.height * k);
      ctx.restore();
    });
  }
  const schedule = () => {
    if (!frame && !destroyed) frame = win.requestAnimationFrame(draw);
  };

  /** Swaps in a new canvas and draws on it at once, so no empty frame shows (see ARRIVAL_MS). */
  function renew() {
    if (destroyed) return;
    const next = makeCanvas();
    const nextCtx = next.getContext('2d');
    if (!nextCtx) return;
    canvas.replaceWith(next);
    canvas = next;
    ctx = nextCtx;
    size = '';
    if (frame) win.cancelAnimationFrame(frame);
    draw();
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (frame) win.cancelAnimationFrame(frame);
    if (arrivalTimer !== null) win.clearTimeout(arrivalTimer);
    win.removeEventListener('scroll', schedule);
    win.removeEventListener('resize', schedule);
    win.removeEventListener('pageshow', onPageShow);
    canvas.remove();
    bw.remove();
    stage.classList.remove('spiral-grey');
    stage.style.removeProperty('--spiral-grey');
  }

  if (!ctx) {
    destroy();
    return null;
  }

  win.addEventListener('scroll', schedule, { passive: true });
  win.addEventListener('resize', schedule);
  win.addEventListener('pageshow', onPageShow);
  source.onDestroy?.(destroy); // the video gave up: back to the plain colour still
  // grey from the start, so the colour still doesn't show while the pictures load
  shade(exitProgress(hero.getBoundingClientRect().top, viewport()));

  const image = new win.Image();
  image.src = ART_SRC;
  const ready = image.decode().then(() => {
    if (destroyed) return;
    sprites = art.pieces.map(([x, y, w, h]) => {
      const sprite = doc.createElement('canvas');
      sprite.width = w + PAD * 2;
      sprite.height = h + PAD * 2;
      sprite.getContext('2d').drawImage(image, x, y, w, h, PAD, PAD, w, h);
      return sprite;
    });
    // late for the press: show it written, and only near the top
    if (writeStart !== null && now() > writeStart) writeStart = -Infinity;
    held = exitProgress(hero.getBoundingClientRect().top, viewport()) > LATE_LIMIT;
    schedule();
  }).catch(destroy);

  function write(delay = 0) {
    if (writeStart !== null) return;
    writeStart = now() + delay;
    renew();
  }

  // waits for the artwork, so a slow download doesn't skip the writing
  function writeOnArrival() {
    if (arrivalTimer !== null) win.clearTimeout(arrivalTimer);
    writeStart = null;
    waiting = false;
    schedule(); // clears a spiral already written
    ready.then(() => {
      if (destroyed) return;
      arrivalTimer = win.setTimeout(() => {
        waiting = true;
        draw();
      }, ARRIVAL_MS);
    });
  }

  // The browser's back button brings the page back as it was left, without running it again.
  function onPageShow(e) {
    if (e.persisted && writeStart !== null) writeOnArrival();
  }

  return { ready, write, writeOnArrival, destroy };
}
