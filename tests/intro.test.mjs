import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cameFromSite, initIntro, FADE_MS, OPEN_CLASS, LEAVING_CLASS, ARRIVE_LIMIT_MS, ARRIVED_CLASS, BOUNCE_CLASS, SOFT_BEAT_CLASS, IDLE_MS,
  HANDOFF_MS, WINDOW_MS, HEART_FADE, OPENING_CLASS, RIM_CLASS, pressBeatAt, windowScale, windowEndScale, heartPoints, holePaths } from '../site/js/intro.js';
import { GLASS_CLASS, RIPPLE_CLASS, RIPPLE_MS, IDLE_RIPPLE, PRESS_RIPPLE, rippleAt, heartFit, heartDistance } from '../site/js/glass.js';
import { fakeGL, fake2D } from './fake-gl.mjs';

const HOME = { origin: 'https://example.github.io', pathname: '/site/' };

// [referrer, came from another page of this site?]
const REFERRERS = [
  ['https://example.github.io/site/rsvp/', true],
  ['https://example.github.io/site/gallery/?x=1', true],
  ['https://example.github.io/site/', false], // same page (e.g. a reload that kept it)
  ['https://other.example.com/site/rsvp/', false],
  ['https://wa.me/', false],
  ['', false],
  ['not a url', false],
];

test('cameFromSite: only another page of the same site counts', () => {
  for (const [ref, expected] of REFERRERS) assert.equal(cameFromSite(ref, HOME), expected, ref || '(empty)');
  assert.equal(cameFromSite('https://example.github.io/site/rsvp/', null), false);
});

test('the inline <head> script in index.html makes the same decision as cameFromSite', () => {
  const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  const head = html.slice(0, html.indexOf('</head>'));
  const code = head.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(code && code.includes(OPEN_CLASS), 'the head has the intro script');
  for (const [ref, fromSite] of REFERRERS) {
    const classes = new Set();
    const document = { referrer: ref, documentElement: { classList: { add: (c) => classes.add(c) } } };
    new Function('document', 'location', code)(document, HOME);
    assert.equal(classes.has(OPEN_CLASS), !fromSite, ref || '(empty)');
  }
});

// ---------- initIntro with a tiny fake DOM ----------

function fakeEl(tag) {
  const listeners = {};
  const attrs = {};
  const classes = new Set();
  const el = {
    tag, children: [], parent: null, style: {}, hidden: false, attrs, listeners,
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      contains: (c) => classes.has(c),
    },
    setAttribute: (k, v) => { attrs[k] = String(v); },
    removeAttribute: (k) => { delete attrs[k]; },
    addEventListener: (t, fn) => { (listeners[t] ||= new Set()).add(fn); },
    removeEventListener: (t, fn) => { listeners[t]?.delete(fn); },
    dispatch: (t, e = {}) => { for (const fn of [...(listeners[t] || [])]) fn({ type: t, preventDefault() { e.prevented = true; }, ...e }); return e; },
    append: (...kids) => kids.forEach((k) => { k.parent = el; el.children.push(k); }),
    prepend: (...kids) => kids.forEach((k) => { k.parent = el; el.children.unshift(k); }),
    replaceChildren: () => { el.children = []; },
    remove: () => { if (el.parent) el.parent.children = el.parent.children.filter((k) => k !== el); el.removed = true; },
    setPointerCapture() {},
    get parentElement() { return el.parent; },
  };
  return el;
}

class FakeImage {
  set src(v) {
    queueMicrotask(() => {
      [this.naturalWidth, this.naturalHeight] = [640, 800];
      this.onload?.();
    });
  }
}

// glass: give canvases a (fake) WebGL and 2D context, so the Enter button's glass can run.
function fakePage({ open = true, reduce = false, glass = false, search = '', cut = true } = {}) {
  const gls = [];
  const createElement = (tag) => {
    const el = fakeEl(tag);
    if (glass && tag === 'canvas') {
      el.getContext = (kind) => (kind === '2d' ? (el.ctx ||= fake2D()) : (el.gl ||= (gls.push(fakeGL()), gls.at(-1))));
    }
    return el;
  };
  const doc = { createElement, createElementNS: (ns, tag) => createElement(tag), documentElement: fakeEl('html') };
  if (open) doc.documentElement.classList.add(OPEN_CLASS);
  const body = fakeEl('body');
  const intro = fakeEl('div');
  const field = fakeEl('section');
  const button = fakeEl('button');
  const page = fakeEl('div');
  const heart = fakeEl('div');
  for (const el of [intro, field, button, page, heart]) el.ownerDocument = doc;
  heart.append(button);
  field.clientWidth = 390;
  field.clientHeight = 844;
  field.getBoundingClientRect = () => ({ left: 0, top: 0, width: 390, height: 844 });
  button.offsetWidth = 116;
  button.offsetHeight = 108;
  button.getBoundingClientRect = () => ({ left: 137, top: 368, width: 116, height: 108 });
  intro.append(field, heart);
  body.append(intro, page);
  intro.querySelector = (sel) => ({ '.intro-field': field, '.intro-enter': button })[sel] || null;
  const timers = [];
  let timerId = 0;
  let time = 0;
  const winListeners = {};
  const frames = new Map();
  let frameId = 0;
  let clock = 0; // frame timestamps
  const docListeners = {};
  doc.addEventListener = (t, fn) => { (docListeners[t] ||= new Set()).add(fn); };
  doc.removeEventListener = (t, fn) => { docListeners[t]?.delete(fn); };
  const scrolls = [];
  const win = {
    Image: FakeImage,
    matchMedia: (q) => ({ matches: reduce && q.includes('prefers-reduced-motion') }),
    requestAnimationFrame: (fn) => { frames.set(++frameId, fn); return frameId; },
    cancelAnimationFrame: (id) => { frames.delete(id); },
    CSS: { supports: () => cut },
    performance: { now: () => time },
    addEventListener: (t, fn) => { (winListeners[t] ||= new Set()).add(fn); },
    removeEventListener: (t, fn) => { winListeners[t]?.delete(fn); },
    setTimeout: (fn, ms) => { timers.push({ fn, ms, due: time + ms, id: ++timerId }); return timerId; },
    clearTimeout: (id) => { const i = timers.findIndex((t) => t.id === id); if (i >= 0) timers.splice(i, 1); },
    location: { search },
    devicePixelRatio: 2,
    scrollTo: (x, y) => scrolls.push([x, y]),
  };
  const runTimers = () => timers.splice(0).forEach((t) => t.fn());
  const isOpen = () => doc.documentElement.classList.contains(OPEN_CLASS);
  // moves the clock on, running timers as they fall due
  const advance = (ms) => {
    const end = time + ms;
    for (;;) {
      const next = timers.filter((t) => t.due <= end).sort((a, b) => a.due - b.due)[0];
      if (!next) break;
      timers.splice(timers.indexOf(next), 1);
      time = next.due;
      next.fn();
    }
    time = end;
  };
  const fire = (map, type, e = {}) => { for (const fn of [...(map[type] || [])]) fn({ type, ...e }); };
  const fireWin = (type, e) => fire(winListeners, type, e);
  const setHidden = (hidden) => { doc.hidden = hidden; fire(docListeners, 'visibilitychange'); };
  const hasFrame = () => frames.size > 0;
  const drawFrames = () => { const due = [...frames.values()]; frames.clear(); due.forEach((fn) => fn(clock)); };
  const endFrames = () => { while (frames.size) { drawFrames(); clock += 500; } };
  // draws the waiting frames, then one every `step` ms until `ms` have passed
  const play = (ms, step = 10) => { drawFrames(); for (let t = 0; t < ms; t += step) { clock += step; drawFrames(); } };
  const listening = () => [winListeners, docListeners].flatMap((m) => Object.values(m)).reduce((n, s) => n + s.size, 0);
  return { doc, intro, field, button, heart, page, win, timers, scrolls, runTimers, isOpen, gls, advance, fireWin, setHidden, hasFrame, endFrames, play, listening };
}

const PHOTOS = Array.from({ length: 20 }, (_, i) => `./img/photo-field/${String(i + 1).padStart(2, '0')}.jpg`);

test('without .intro-open (skipped, or no inline script) there is no intro and the page is left alone', () => {
  const p = fakePage({ open: false });
  const r = initIntro({ photos: PHOTOS, intro: p.intro, page: p.page, win: p.win });
  assert.equal(r.active, false);
  assert.equal(p.intro.removed, true);
  assert.equal(p.field.listeners.pointerdown, undefined, 'no field mounted');
  assert.notEqual(p.page.inert, true);
});

test('with no photos, the intro is dropped so the home page shows instead of an empty screen', () => {
  for (const photos of [[], null]) {
    const p = fakePage();
    const r = initIntro({ photos, intro: p.intro, page: p.page, win: p.win });
    assert.equal(r.active, false);
    assert.equal(p.isOpen(), false);
    assert.equal(p.intro.removed, true);
    assert.notEqual(p.page.inert, true);
  }
});

test('while the intro is up the field is mounted full screen with every wheel direction, and the page is inert', async () => {
  const p = fakePage();
  const r = initIntro({ photos: PHOTOS, intro: p.intro, page: p.page, win: p.win });
  assert.equal(r.active, true);
  assert.equal(p.isOpen(), true);
  assert.equal(p.page.inert, true);
  assert.match(p.field.attrs['aria-label'], /scroll/);
  // a vertical wheel moves the photos instead of being left to the (locked) page
  await new Promise((resolve) => setTimeout(resolve, 0));
  const wheel = p.field.dispatch('wheel', { deltaX: 0, deltaY: 50, deltaMode: 0 });
  assert.equal(wheel.prevented, true);
});

const ENTRANCE = HANDOFF_MS + WINDOW_MS;
const THROUGH = ENTRANCE + 10; // and the frame after, which cleans up
const scaleOf = (el) => Number(el.style.transform?.match(/scale\(([\d.]+)\)/)?.[1] ?? 1);

test('Enter beats, opens a growing window with the page locked, then unlocks at the top and removes the intro', async () => {
  assert.ok(ENTRANCE <= 1500);
  const p = fakePage();
  const r = initIntro({ photos: PHOTOS, intro: p.intro, page: p.page, win: p.win });
  await settle();
  p.button.dispatch('click');
  p.play(HANDOFF_MS - 10);
  assert.equal(p.field.style.clipPath, undefined, 'only the beat so far');
  assert.ok(scaleOf(p.heart) > 1, 'the dub is swelling');
  p.play(10);
  assert.match(p.field.style.clipPath, /^path\(evenodd, 'M0 0H390V844H0ZM.*Z'\)$/);
  assert.equal(p.intro.classList.contains(OPENING_CLASS), true);
  assert.equal(p.intro.classList.contains(LEAVING_CLASS), false, 'no fade');
  const rim = p.intro.children.find((c) => c.attrs.class === RIM_CLASS);
  assert.ok(rim, 'rim drawn');
  assert.equal(p.heart.style.opacity, '1');
  let last = scaleOf(p.heart);
  for (let i = 0; i < 5; i++) {
    p.play(WINDOW_MS / 10);
    assert.ok(scaleOf(p.heart) > last, 'keeps growing');
    last = scaleOf(p.heart);
  }
  assert.equal(p.heart.style.opacity, '0', 'button faded');
  assert.equal(p.isOpen(), true, 'still locked');
  assert.equal(p.page.inert, true);
  assert.notEqual(p.intro.removed, true);
  p.play(WINDOW_MS / 2 - 10);
  assert.notEqual(p.intro.removed, true, 'the full window is drawn first');
  p.play(20);
  await r.entered;
  assert.equal(p.isOpen(), false);
  assert.equal(p.page.inert, false);
  assert.deepEqual(p.scrolls.at(-1), [0, 0]);
  assert.equal(p.intro.removed, true, 'rim goes with it');
  assert.equal(p.field.listeners.pointerdown.size, 0, 'field listeners removed');
  assert.equal(p.hasFrame(), false);
  assert.equal(p.timers.length, 0);
  assert.equal(p.listening(), 0);
});

test('pressing again during the beat or the window does not restart it', async () => {
  const p = fakePage();
  const r = initIntro({ photos: PHOTOS, intro: p.intro, page: p.page, win: p.win });
  await settle();
  p.button.dispatch('click');
  p.play(100);
  p.button.dispatch('click');
  r.enter();
  p.play(HANDOFF_MS);
  r.enter();
  p.play(THROUGH - HANDOFF_MS - 100);
  assert.equal(p.intro.removed, true, 'finished on time');
  r.enter();
  assert.equal(p.hasFrame(), false);
  assert.equal(p.scrolls.length, 2, 'one press: to the top at the start and the end');
});

test('where the window cannot be cut, the heart beats and then the intro fades', async () => {
  const p = fakePage({ cut: false });
  const r = initIntro({ photos: PHOTOS, intro: p.intro, page: p.page, win: p.win });
  await settle();
  p.button.dispatch('click');
  p.play(80);
  assert.ok(scaleOf(p.heart) > 1.05, 'beating');
  assert.equal(p.intro.classList.contains(LEAVING_CLASS), false);
  p.play(PRESS_RIPPLE.ms);
  assert.equal(p.intro.classList.contains(LEAVING_CLASS), true);
  assert.equal(p.isOpen(), false, 'unlocked as the fade starts');
  assert.equal(p.field.style.clipPath, undefined);
  assert.deepEqual(p.timers.map((t) => t.ms), [FADE_MS]);
  assert.ok(PRESS_RIPPLE.ms + FADE_MS <= 1500);
  p.runTimers();
  await r.entered;
  assert.equal(p.intro.removed, true);
});

// presses and follows the heart's size up to the hand-off
const pressAndWatch = async (p, r) => {
  const before = scaleOf(p.heart);
  p.button.dispatch('click');
  const first = scaleOf(p.heart);
  const sizes = [first];
  for (let t = 0; t < HANDOFF_MS; t += 10) { p.play(10); sizes.push(scaleOf(p.heart)); }
  p.play(THROUGH);
  await r.entered;
  return { before, first, sizes };
};

test('pressing at rest, mid-arrival or mid-idle beat plays the press beat from the heart\'s size, with or without the glass', async () => {
  for (const opts of [{ glass: true }, {}]) {
    for (const when of ['rest', 'arrival', 'idle']) {
      const p = fakePage(opts);
      let css = 'none';
      p.win.getComputedStyle = (el) => (el === p.heart ? { transform: css } : {});
      const r = initIntro({ photos: PHOTOS, intro: p.intro, page: p.page, win: p.win });
      await settle();
      let size = 1;
      if (when !== 'arrival') p.endFrames();
      if (when === 'idle') p.advance(IDLE_MS);
      if (when !== 'rest') {
        if (opts.glass) {
          p.play(80);
          size = scaleOf(p.heart);
          assert.notEqual(size, 1, `${when}: mid-beat`);
        } else {
          size = 1.08;
          css = `matrix(${size}, 0, 0, ${size}, 0, 0)`; // what the CSS animation shows
        }
      }
      const { first, sizes } = await pressAndWatch(p, r);
      const name = `${when} ${opts.glass ? 'glass' : 'css'}`;
      assert.ok(Math.abs(first - size) < 1e-3, `${name}: no snap (${first} from ${size})`);
      assert.ok(Math.abs(sizes.at(-1) - windowScale(0, 10)) < 0.03, `${name}: ends at the hand-off size`);
      assert.equal(p.heart.classList.contains(SOFT_BEAT_CLASS), false, name);
      assert.equal(p.heart.classList.contains(BOUNCE_CLASS), false, name);
      assert.equal(p.heart.classList.contains(RIPPLE_CLASS), false, name);
      assert.equal(p.timers.length, 0, `${name}: no idle beat follows`);
      assert.equal(p.hasFrame(), false, name);
    }
  }
});

test('the press beat eases from a cut-off beat, and hands over still growing and not shaking', () => {
  const from = rippleAt(300);
  assert.ok(Math.abs(pressBeatAt(0, from).scale - from.scale) < 1e-9);
  assert.equal(pressBeatAt(0, from).wobble, from.wobble);
  const end = pressBeatAt(HANDOFF_MS, from);
  assert.equal(end.wobble, 0);
  assert.equal(end.wave, 0);
  assert.equal(end.scale, pressBeatAt(HANDOFF_MS).scale);
  const speed = (a, b) => b - a;
  const before = speed(pressBeatAt(HANDOFF_MS - 1).scale, end.scale);
  const after = speed(windowScale(0, 12), windowScale(1 / WINDOW_MS, 12));
  assert.ok(before > 0 && Math.abs(after - before) < before * 0.05, `same speed: ${before} then ${after}`);
  assert.equal(windowScale(0, 12), end.scale);
  assert.ok(Math.abs(windowScale(1, 12) - 12) < 1e-9);
  assert.ok(HEART_FADE < 1);
});

test('the final heart covers every corner of tall, wide and square screens', () => {
  const [w, h] = [116, 108];
  const fit = heartFit(w, h);
  for (const [W, H] of [[390, 844], [320, 1200], [1920, 1080], [2560, 700], [800, 800]]) {
    const [cx, cy] = [W / 2, H / 2];
    const s = windowEndScale({ w, h, cx, cy, W, H });
    const inside = (x, y, k) => heartDistance(w / 2 + (x - cx) / k, h / 2 + (y - cy) / k, fit) < 0;
    const corners = [[0, 0], [W, 0], [0, H], [W, H]];
    assert.ok(corners.every(([x, y]) => inside(x, y, s)), `${W}x${H} covered`);
    assert.ok(!corners.every(([x, y]) => inside(x, y, s * 0.9)), `${W}x${H} not much bigger than needed`);
  }
});

test('the hole is the screen with the button\'s heart, scaled about its middle, cut out', () => {
  const points = heartPoints(116, 108);
  const { heart, hole } = holePaths(points, { cx: 195, cy: 422, s: 2, W: 390, H: 844 });
  assert.ok(hole.startsWith('M0 0H390V844H0ZM'));
  assert.ok(hole.endsWith(heart));
  assert.ok(heart.startsWith(`M195.0 ${(422 + points[0][1] * 2).toFixed(1)}L`), 'starts at the dip');
});

test('with reduced motion, Enter removes the intro at once with no fade', async () => {
  const p = fakePage({ reduce: true });
  const r = initIntro({ photos: PHOTOS, intro: p.intro, page: p.page, win: p.win });
  p.button.dispatch('click');
  assert.equal(p.timers.length, 0);
  assert.equal(p.hasFrame(), false, 'no beat');
  assert.equal(p.intro.removed, true);
  assert.equal(p.isOpen(), false);
  await r.entered;
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 0)); // photos measured and placed

test('where it can run, the Enter button gets the bending glass, drawn as the photos are placed; Enter removes it with the field', async () => {
  const p = fakePage({ glass: true });
  const r = initIntro({ photos: PHOTOS, intro: p.intro, page: p.page, win: p.win });
  await settle();
  const canvas = p.heart.children.find((c) => c.tag === 'canvas');
  assert.ok(canvas, 'glass canvas beside the button');
  assert.ok(p.gls[0].draws() >= 1, 'drawn once the photos were placed');
  assert.equal(p.button.classList.contains(GLASS_CLASS), true);
  p.button.dispatch('click');
  assert.equal(p.button.classList.contains(GLASS_CLASS), true, 'still shown while entering');
  p.play(THROUGH);
  await r.entered;
  assert.equal(p.button.classList.contains(GLASS_CLASS), false);
  assert.equal(p.heart.children.some((c) => c.tag === 'canvas'), false, 'canvas removed');
  assert.equal(p.gls[0].released, true, 'graphics context released');
  assert.equal(p.field.listeners.pointerdown.size, 0, 'field destroyed too');
});

test('without graphics support, or with ?glass=css, the button keeps the CSS glass and still enters', async () => {
  for (const opts of [{ glass: false }, { glass: true, search: '?glass=css' }]) {
    const p = fakePage(opts);
    const r = initIntro({ photos: PHOTOS, intro: p.intro, page: p.page, win: p.win });
    await settle();
    assert.equal(p.button.classList.contains(GLASS_CLASS), false);
    assert.equal(p.heart.children.some((c) => c.tag === 'canvas'), false, 'no blank canvas left behind');
    p.button.dispatch('click');
    p.play(THROUGH);
    await r.entered;
    assert.equal(p.intro.removed, true);
    assert.equal(p.isOpen(), false);
  }
});

// ---------- the heart's arrival ----------

const arrival = async (opts, now = 0) => {
  const p = fakePage(opts);
  if (now) p.win.performance.now = () => now; // otherwise the fake clock
  const r = initIntro({ photos: PHOTOS, intro: p.intro, page: p.page, win: p.win });
  assert.equal(p.heart.classList.contains(ARRIVED_CLASS), false, 'not before the photos are placed');
  await settle();
  assert.equal(p.heart.classList.contains(ARRIVED_CLASS), true);
  return { p, r, has: (c) => p.heart.classList.contains(c) };
};

test('the heart ripples once the photos are placed, and can be pressed mid-ripple', async () => {
  const { p, r, has } = await arrival({ glass: true });
  assert.equal(has(RIPPLE_CLASS), true);
  assert.equal(has(BOUNCE_CLASS), false);
  p.button.dispatch('click');
  assert.equal(has(RIPPLE_CLASS), false, 'ripple stopped');
  p.play(THROUGH);
  await r.entered;
  assert.equal(p.intro.removed, true);
});

test('without the glass the heart bounces; reduced motion or a very late arrival just shows it', async () => {
  for (const opts of [{ glass: false }, { glass: true, search: '?glass=css' }]) {
    const { has } = await arrival(opts);
    assert.equal(has(BOUNCE_CLASS), true);
  }
  for (const [opts, now] of [[{ glass: true, reduce: true }, 0], [{ glass: true }, ARRIVE_LIMIT_MS], [{}, ARRIVE_LIMIT_MS + 1]]) {
    const { has } = await arrival(opts, now);
    assert.equal(has(BOUNCE_CLASS), false);
    assert.equal(has(RIPPLE_CLASS), false);
  }
  const css = readFileSync(new URL('../site/css/base.css', import.meta.url), 'utf8');
  assert.match(css, new RegExp(`animation:heart-reveal 0s ${ARRIVE_LIMIT_MS / 1000}s forwards`));
});

// ---------- the idle heartbeat ----------

// Waits on the intro without the glass; beats() counts the soft beats started.
const waiting = async (opts = {}) => {
  const w = await arrival(opts);
  let count = 0;
  const { add } = w.p.heart.classList;
  w.p.heart.classList.add = (...c) => { if (c.includes(SOFT_BEAT_CLASS)) count += 1; add(...c); };
  return { ...w, beats: () => count };
};

test('after arriving, the heart beats softly every 3s', async () => {
  assert.equal(IDLE_MS, 3000);
  assert.ok(RIPPLE_MS < IDLE_MS && IDLE_RIPPLE.ms < IDLE_MS, 'one beat is over before the next');
  const { p, has, beats } = await waiting();
  p.advance(IDLE_MS - 1);
  assert.equal(beats(), 0);
  p.advance(1);
  assert.equal(beats(), 1);
  assert.equal(has(BOUNCE_CLASS), false, 'the arrival bounce cannot replay');
  p.advance(IDLE_MS - 1);
  assert.equal(beats(), 1);
  p.advance(1);
  assert.equal(beats(), 2, 'plays again each time');
  assert.equal(p.timers.length, 1);
});

test('touching, dragging, scrolling, keys and moving photos do not delay the beat', async () => {
  const { p, beats } = await waiting();
  p.intro.dispatch('pointerdown', { pointerId: 1 });
  p.field.dispatch('pointerdown', { pointerId: 1, button: 0, clientX: 10, clientY: 10, timeStamp: 0 });
  for (let i = 1; i <= 4; i++) {
    p.advance(IDLE_MS - 1);
    p.field.dispatch('pointermove', { pointerId: 1, clientX: 10 + i * 20, clientY: 10, timeStamp: i });
    p.field.dispatch('wheel', { deltaX: 5, deltaY: 5, deltaMode: 0 });
    p.field.dispatch('keydown', { key: 'ArrowLeft' });
    p.endFrames();
    p.advance(1);
    assert.equal(beats(), i);
  }
});

test('a hidden page has no beat; returning gives one after 3s, not several', async () => {
  const { p, beats } = await waiting();
  p.advance(1000);
  p.setHidden(true);
  assert.equal(p.timers.length, 0);
  p.advance(300000);
  p.setHidden(false);
  p.advance(IDLE_MS - 1);
  assert.equal(beats(), 0);
  p.advance(1);
  assert.equal(beats(), 1);
});

test('reduced motion never beats, and entering leaves no timer or listener behind', async () => {
  const still = await waiting({ reduce: true });
  still.p.advance(60000);
  assert.equal(still.beats(), 0);
  assert.equal(still.p.timers.length, 0);

  const { p, r, beats } = await waiting();
  p.button.dispatch('click');
  assert.equal(p.timers.length, 0, 'idle timer cleared');
  p.play(THROUGH);
  p.advance(60000);
  await r.entered;
  assert.equal(p.listening(), 0);
  assert.equal(beats(), 0);
  assert.equal(p.timers.length, 0);
});

test('with the glass, the idle beat ripples it, drawing nothing between beats', async () => {
  const { p, has } = await arrival({ glass: true });
  p.endFrames();
  const drawn = p.gls[0].draws();
  p.advance(IDLE_MS - 1);
  assert.equal(p.gls[0].draws(), drawn, 'nothing drawn while waiting');
  assert.equal(p.hasFrame(), false);
  p.advance(1);
  assert.equal(p.hasFrame(), true);
  assert.equal(has(SOFT_BEAT_CLASS), false);
  p.endFrames();
  const after = p.gls[0].draws();
  assert.ok(after > drawn);
  p.advance(IDLE_MS - 1);
  assert.equal(p.gls[0].draws(), after);
  assert.equal(p.hasFrame(), false);
});

test('the CSS soft beat is as long as the idle ripple, and off with reduced motion', () => {
  const css = readFileSync(new URL('../site/css/base.css', import.meta.url), 'utf8');
  assert.match(css, new RegExp(`\\.${SOFT_BEAT_CLASS}\\{animation:heart-soft-beat ${IDLE_RIPPLE.ms / 1000}s`));
  assert.match(css.slice(css.lastIndexOf('prefers-reduced-motion: reduce', css.indexOf('responsive sizing'))), new RegExp(SOFT_BEAT_CLASS));
});
