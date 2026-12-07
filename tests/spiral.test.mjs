import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SPIRAL } from '../site/js/spiral-data.js';
import {
  initSpiral, appearAt, writeMs, writtenAmount, leaveAmount, greyAmount, exitProgress, spiralBox, petal,
  SENTENCE, SENTENCE_PIECES, LETTER_MS, RING_MS, EXIT_VH,
} from '../site/js/spiral.js';
import { initHero } from '../site/js/hero.js';

test('the cut pieces cover the artwork in writing order', () => {
  const png = readFileSync(new URL('../site/img/spiral.png', import.meta.url));
  assert.deepEqual([SPIRAL.width, SPIRAL.height], [png.readUInt32BE(16), png.readUInt32BE(20)]);
  assert.equal(SPIRAL.pieces.length, 360);
  for (const [x, y, w, h] of SPIRAL.pieces) {
    assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= SPIRAL.width && y + h <= SPIRAL.height);
  }
  const mid = ([x, y, w, h]) => [x + w / 2, y + h / 2];
  const [ix, iy] = mid(SPIRAL.pieces[0]); // the "I" of "I'm", top left
  assert.ok(ix < SPIRAL.width * 0.2 && iy < SPIRAL.height * 0.12);
  const [dx, dy] = mid(SPIRAL.pieces.at(-1)); // the "D" of "RLD", in the middle
  assert.ok(Math.abs(dx - SPIRAL.width / 2) < SPIRAL.width * 0.08 && Math.abs(dy - SPIRAL.height / 2) < SPIRAL.height * 0.08);
  // one unbroken line: every step is to a near neighbour (word gaps are the widest)
  for (let i = 1; i < SPIRAL.pieces.length; i++) {
    const [a, b] = [mid(SPIRAL.pieces[i - 1]), mid(SPIRAL.pieces[i])];
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < SPIRAL.width * 0.07, `step ${i}`);
  }
});

const N = SPIRAL.pieces.length;

test('it writes in order, the sentence slower than the rings, and is complete within 2.5 s', () => {
  for (let i = 1; i < N; i++) assert.ok(appearAt(i) > appearAt(i - 1));
  assert.equal(appearAt(1) - appearAt(0), LETTER_MS);
  assert.equal(appearAt(SENTENCE_PIECES + 2) - appearAt(SENTENCE_PIECES + 1), RING_MS);
  assert.ok(writeMs(N) <= 2500, `${writeMs(N)} ms`);
  assert.equal(writtenAmount(0, -1), 0);
  assert.equal(writtenAmount(N - 1, writeMs(N)), 1);
});

test('the outermost pieces leave first, and all are gone by the end', () => {
  assert.ok(leaveAmount(0, N, 0.1) > 0);
  assert.equal(leaveAmount(N - 1, N, 0.1), 0);
  for (const p of [0.2, 0.5, 0.8]) {
    for (let i = 1; i < N; i++) assert.ok(leaveAmount(i, N, p) <= leaveAmount(i - 1, N, p));
  }
  for (let i = 0; i < N; i++) {
    assert.equal(leaveAmount(i, N, 0), 0);
    assert.equal(leaveAmount(i, N, 1), 1);
  }
});

test('the hero starts grey and ends in full colour', () => {
  assert.equal(greyAmount(0), 1);
  assert.equal(greyAmount(1), 0);
  assert.ok(greyAmount(0.6) > 0 && greyAmount(0.6) < 1);
});

test('everything follows the scroll position, so scrolling back retraces it', () => {
  assert.equal(exitProgress(0, 800), 0);
  assert.equal(exitProgress(-(800 * EXIT_VH) / 200, 800), 0.5);
  assert.equal(exitProgress(-5000, 800), 1);
  assert.equal(exitProgress(-100, 0), 0);
  const box = spiralBox(390, 844);
  assert.deepEqual(petal(7, 100, 100, 0.4, box), petal(7, 100, 100, 0.4, box));
  const rest = petal(7, 100, 100, 0, box);
  assert.ok(Math.abs(rest.x - (box.x + 100 * box.scale)) < 1e-9 && Math.abs(rest.y - (box.y + 100 * box.scale)) < 1e-9);
  assert.equal(rest.alpha, 1);
  assert.ok(rest.turn === 0); // (or -0)
});

test('the whole spiral fits on narrow, short and wide screens', () => {
  for (const [w, h] of [[320, 780], [390, 560], [1440, 900]]) {
    const b = spiralBox(w, h);
    assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= w && b.y + b.h <= h);
    assert.ok(Math.abs(b.w / b.h - SPIRAL.width / SPIRAL.height) < 1e-9);
  }
});

// ---------- initSpiral with a tiny fake page ----------
function fakePage({ artFails = false, top = 0 } = {}) {
  const drawn = []; // sprites drawn on the big canvas since it was last cleared
  const el = (tag) => {
    const node = {
      tag, children: [], parent: null, attrs: {}, width: 0, height: 0,
      style: Object.assign({}, {
        setProperty(k, v) { this[k] = v; },
        removeProperty(k) { delete this[k]; },
        getPropertyValue(k) { return this[k] || ''; },
      }),
      classes: new Set(),
      setAttribute(k, v) { this.attrs[k] = v; },
      append(...kids) { for (const k of kids) { k.parent = this; this.children.push(k); } },
      replaceWith(next) { next.parent = this.parent; this.parent.children.splice(this.parent.children.indexOf(this), 1, next); this.parent = null; },
      remove() { if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1); this.parent = null; },
    };
    node.classList = { toggle: (c, on) => (on ? node.classes.add(c) : node.classes.delete(c)), remove: (c) => node.classes.delete(c) };
    if (tag === 'canvas') {
      node.getContext = () => ({
        setTransform() {}, save() {}, restore() {}, translate() {}, rotate() {},
        clearRect() { drawn.length = 0; },
        drawImage(img) { if (img.tag === 'canvas') drawn.push(img); },
      });
    }
    return node;
  };
  const body = el('body');
  const doc = { createElement: el, body };
  const hero = el('div');
  hero.ownerDocument = doc;
  hero.top = top;
  hero.getBoundingClientRect = () => ({ top: hero.top });
  hero.style.setProperty('--hero-vh', '800px');
  const stage = el('div');
  let clock = 0;
  const frames = [];
  const listeners = {};
  const timers = [];
  let loadArt;
  const win = {
    innerWidth: 390, innerHeight: 800, devicePixelRatio: 2,
    performance: { now: () => clock },
    requestAnimationFrame: (fn) => frames.push(fn),
    cancelAnimationFrame() {},
    setTimeout: (fn, ms) => timers.push({ fn, ms }),
    clearTimeout() {},
    addEventListener: (t, fn) => { (listeners[t] ||= new Set()).add(fn); },
    removeEventListener: (t, fn) => { listeners[t]?.delete(fn); },
    Image: class {
      decode() { return new Promise((ok, fail) => { loadArt = () => (artFails ? fail(new Error('404')) : ok()); }); }
    },
  };
  let giveUp = null;
  const source = { active: true, stage, onDestroy: (fn) => { giveUp = fn; } };
  const frame = () => { for (const fn of frames.splice(0)) fn(clock); };
  const spiral = initSpiral({ source, hero, win });
  return {
    spiral, hero, stage, body, drawn, listeners, timers,
    canvas: () => body.children.find((c) => c.tag === 'canvas'),
    bw: () => stage.children.find((c) => c.id === 'hero-bw'),
    async art() { loadArt(); await spiral.ready; frame(); },
    wait(ms) { clock += ms; frame(); },
    scroll(y) { hero.top = -y; for (const fn of listeners.scroll || []) fn(); frame(); },
    pageShow(persisted) { for (const fn of listeners.pageshow || []) fn({ persisted }); frame(); },
    videoFails: () => giveUp(),
  };
}

test('there is no opening without a scrubbing hero (reduced motion, no sticky, no video)', () => {
  const reduced = { matchMedia: () => ({ matches: true }), CSS: { supports: () => true } };
  const source = initHero({ src: './video/hero.mp4', hero: {}, win: reduced });
  assert.equal(source.active, false);
  assert.equal(initSpiral({ source, hero: {}, win: reduced }), null);
});

test('grey from the start, nothing written until asked, then written piece by piece', async () => {
  const p = fakePage();
  assert.ok(p.stage.classes.has('spiral-grey'), 'no colour while the pictures load');
  assert.ok(p.bw());
  assert.equal(p.canvas().attrs['aria-label'], SENTENCE);
  await p.art();
  assert.equal(p.drawn.length, 0);
  p.spiral.write(600);
  p.wait(500);
  assert.equal(p.drawn.length, 0, 'waits for the heart to grow');
  p.wait(600);
  assert.ok(p.drawn.length > 10 && p.drawn.length < N);
  p.wait(3000);
  assert.equal(p.drawn.length, N);
});

test('written on arrival when there is no intro; leaves and returns with the scroll', async () => {
  const p = fakePage();
  p.spiral.writeOnArrival();
  await p.art();
  const first = p.canvas();
  assert.equal(p.drawn.length, 0);
  assert.equal(p.timers.length, 1);
  p.timers[0].fn();
  assert.notEqual(p.canvas(), first, 'a new canvas, made after loading');
  assert.equal(p.body.children.filter((c) => c.tag === 'canvas').length, 1);
  p.wait(600);
  assert.ok(p.drawn.length > 10 && p.drawn.length < N, 'piece by piece');
  p.wait(3000);
  assert.equal(p.drawn.length, N);
  p.scroll(300);
  assert.ok(p.drawn.length > 0 && p.drawn.length < N);
  assert.equal(p.bw().style.visibility, 'hidden', 'the moving video shows through, greyed');
  assert.ok(p.stage.classes.has('spiral-grey'));
  p.scroll(800);
  assert.equal(p.drawn.length, 0);
  assert.equal(p.stage.classes.has('spiral-grey'), false);
  p.scroll(0);
  assert.equal(p.drawn.length, N);
  assert.equal(p.bw().style.visibility, '');
  assert.equal(p.stage.style['--spiral-grey'], '1.000');
});

test('artwork that arrives after the press shows written; with no press, writing waits for the top', async () => {
  const late = fakePage();
  late.spiral.write(600);
  late.wait(900);
  await late.art();
  assert.equal(late.drawn.length, N);

  const scrolled = fakePage();
  scrolled.spiral.writeOnArrival();
  scrolled.scroll(300);
  await scrolled.art();
  scrolled.timers[0].fn();
  scrolled.wait(4000);
  assert.equal(scrolled.drawn.length, 0, 'no popping in mid-scroll');
  scrolled.scroll(0);
  scrolled.wait(600);
  assert.ok(scrolled.drawn.length > 10 && scrolled.drawn.length < N, 'written once in view');
  scrolled.wait(3000);
  assert.equal(scrolled.drawn.length, N);
});

test('if the artwork or the video fails, nothing of the opening is left', async () => {
  for (const fail of ['art', 'video']) {
    const p = fakePage({ artFails: fail === 'art' });
    p.spiral.writeOnArrival();
    if (fail === 'art') await p.art();
    else p.videoFails();
    assert.equal(p.canvas(), undefined, fail);
    assert.equal(p.bw(), undefined, fail);
    assert.equal(p.stage.classes.has('spiral-grey'), false, fail);
    assert.equal(p.listeners.scroll.size + p.listeners.resize.size + p.listeners.pageshow.size, 0, fail);
  }
});

test('pressing the heart makes a new canvas to write on, once', async () => {
  const p = fakePage();
  await p.art();
  const first = p.canvas();
  p.spiral.write(600);
  const second = p.canvas();
  assert.notEqual(second, first);
  assert.equal(second.attrs['aria-label'], SENTENCE);
  p.spiral.write(600);
  assert.equal(p.canvas(), second);
  p.wait(4000);
  assert.equal(p.drawn.length, N);
  assert.equal(p.canvas(), second);
  assert.equal(p.timers.length, 0);
});

test("back with the browser's button: written again once the guest is at the top", async () => {
  const p = fakePage();
  await p.art();
  p.spiral.write(0);
  p.wait(4000);
  p.scroll(800); // down at the RSVP button
  p.pageShow(true);
  await p.spiral.ready;
  p.timers.at(-1).fn();
  p.scroll(300);
  assert.equal(p.drawn.length, 0, 'nothing on the way up');
  p.scroll(0);
  p.wait(600);
  assert.ok(p.drawn.length > 10 && p.drawn.length < N);
  p.wait(3000);
  assert.equal(p.drawn.length, N);
  p.pageShow(false);
  assert.equal(p.drawn.length, N, 'an ordinary load changes nothing');
});
