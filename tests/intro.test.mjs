import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cameFromSite, initIntro, FADE_MS, OPEN_CLASS, LEAVING_CLASS, ARRIVE_LIMIT_MS, ARRIVED_CLASS, BOUNCE_CLASS, SOFT_BEAT_CLASS, IDLE_MS,
  PEAK_MS, LOW_MS, COVER_MS, SQUEEZE_TO, SQUEEZE_MS, LENS_REACH, PREPARE_MS, RELEASE_MS, PRESSED_CLASS, OPENING_CLASS, RIM_CLASS,
  entranceSize, pressStateAt, windowEndScale, heartPoints, holePaths, HOVER_CLASS } from '../site/js/intro.js';
import { GLASS_CLASS, RIPPLE_CLASS, RIPPLE_MS, IDLE_RIPPLE, rippleAt, heartFit, heartDistance } from '../site/js/glass.js';
import { REVEAL_MS } from '../site/js/photo-field.js';
import { LENS_CLASS, LENS_COVERED_MS, LENS_END_MS, FIELD_SIZE, FIELD_HALF_PX, FIELD_RANGE_PX, curve, lensAt, distanceField, coverCrop } from '../site/js/lens.js';
import { fakeGL, fake2D } from './fake-gl.mjs';

const HOME = { origin: 'https://example.github.io', pathname: '/site/' };

// [referrer, came from another page of this site?]
const REFERRERS = [
  ['https://example.github.io/site/rsvp/', true],
  ['https://example.github.io/site/gallery/?x=1', true],
  ['https://example.github.io/site/', false], // same page
  ['https://other.example.com/site/rsvp/', false],
  ['https://wa.me/', false],
  ['', false],
  ['not a url', false],
];

test('cameFromSite: only another page of the same site counts', () => {
  for (const [ref, expected] of REFERRERS) assert.equal(cameFromSite(ref, HOME), expected, ref || '(empty)');
  assert.equal(cameFromSite('https://example.github.io/site/rsvp/', null), false);
  // a refresh keeps the referrer, but shows the intro again
  assert.equal(cameFromSite('https://example.github.io/site/rsvp/', HOME, 'reload'), false);
  assert.equal(cameFromSite('https://example.github.io/site/rsvp/', HOME, 'navigate'), true);
});

test('the inline <head> script in index.html makes the same decision as cameFromSite', () => {
  const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  const head = html.slice(0, html.indexOf('</head>'));
  const code = head.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(code && code.includes(OPEN_CLASS), 'the head has the intro script');
  for (const navType of ['navigate', 'reload', 'back_forward', undefined]) for (const [ref] of REFERRERS) {
    const performance = { getEntriesByType: () => (navType ? [{ type: navType }] : []) };
    const classes = new Set();
    const document = { referrer: ref, documentElement: { classList: { add: (c) => classes.add(c) } } };
    new Function('document', 'location', 'performance', code)(document, HOME, performance);
    assert.equal(classes.has(OPEN_CLASS), !cameFromSite(ref, HOME, navType), `${navType} ${ref || '(empty)'}`);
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
function fakePage({ open = true, reduce = false, glass = false, search = '', cut = true, hero = true, lensFails = null } = {}) {
  const gls = [];
  const createElement = (tag) => {
    const el = fakeEl(tag);
    if (glass && tag === 'canvas') {
      el.getContext = (kind) => (kind === '2d' ? (el.ctx ||= fake2D()) : (el.gl ||= (gls.push(fakeGL({ failAt: gls.length ? lensFails : null })), gls.at(-1))));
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
  doc.body = body;
  const still = Object.assign(fakeEl('img'), { complete: true, naturalWidth: 1080, naturalHeight: 1920 });
  still.getBoundingClientRect = () => ({ left: 0, top: -1, width: 390, height: 846 });
  const parts = { 'hero-still': hero ? still : null }; // tests add 'hero-bw' for the opening
  doc.getElementById = (id) => parts[id] || null;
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
  return { parts, still, doc, body, intro, field, button, heart, page, win, timers, scrolls, runTimers, isOpen, gls, advance, fireWin, setHidden, hasFrame, endFrames, play, listening };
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

const ENTRANCE = LOW_MS + COVER_MS; // the flat window
const THROUGH = LOW_MS + Math.max(COVER_MS, LENS_END_MS) + 20; // either way, and the frame after
const scaleOf = (el) => Number(el.style.transform?.match(/scale\(([\d.]+)\)/)?.[1] ?? 1);
const settle = () => new Promise((resolve) => setTimeout(resolve, 0)); // photos measured and placed
const lensOf = (p) => p.body.children.find((c) => c.className === LENS_CLASS);

// an intro with the photos placed and the heart arrived
const ready = async (opts) => {
  const p = fakePage(opts);
  const r = initIntro({ photos: PHOTOS, intro: p.intro, page: p.page, win: p.win });
  await settle();
  p.advance(REVEAL_MS); // the photos have faded in, so the heart arrives
  p.endFrames();
  return { p, r };
};

// plays an entrance 10ms at a time, noting the heart's size while the button is there
const watch = (p, ms = THROUGH) => {
  const sizes = [scaleOf(p.heart)];
  p.play(0);
  for (let t = 10; t <= ms; t += 10) { p.play(10); sizes.push(scaleOf(p.heart)); }
  return sizes;
};

test('the entrance is the idle "lub-dub", a squeeze from the top of the "dub", then growth only, within 1.7s', () => {
  assert.ok(LOW_MS + Math.max(COVER_MS, LENS_END_MS) <= 1700);
  const size = entranceSize(30);
  const at = (t) => pressStateAt(t, rippleAt(Infinity), size).scale;
  for (let t = 0; t <= PEAK_MS; t += 5) assert.ok(Math.abs(at(t) - rippleAt(t, IDLE_RIPPLE).scale) < 1e-9, `the idle beat at ${t}`);
  assert.ok(rippleAt(PEAK_MS, IDLE_RIPPLE).scale > 1);
  assert.ok(Math.abs(at(LOW_MS) - SQUEEZE_TO) < 1e-9 && SQUEEZE_TO < 1);
  for (let t = PEAK_MS + 1; t <= LOW_MS; t++) assert.ok(at(t) <= at(t - 1) + 1e-9, `only squeezing at ${t}`);
  for (let t = LOW_MS + 1; t <= LOW_MS + COVER_MS; t++) assert.ok(at(t) >= at(t - 1) - 1e-9, `only growing at ${t}`);
  assert.ok(Math.abs(at(LOW_MS + COVER_MS) - 30) < 1e-6);
  assert.equal(pressStateAt(LOW_MS, rippleAt(Infinity), size).wobble, 0, 'its shaking has died away');
  assert.equal(pressStateAt(LOW_MS, rippleAt(Infinity), size).wave, 0);
});

test('the press eases from a cut-off beat without a jump', () => {
  const from = rippleAt(300);
  const start = pressStateAt(0, from);
  assert.ok(Math.abs(start.scale - from.scale) < 1e-9);
  assert.ok(Math.abs(start.wobble - from.wobble) < 1e-9);
  assert.ok(Math.abs(start.wave - from.wave) < 1e-9);
});

test('pressing at rest, mid-arrival or mid-idle beat plays the entrance from the heart\'s size, with or without the glass', async () => {
  for (const opts of [{ glass: true }, { glass: true, hero: false }, {}, { cut: false }]) {
    for (const when of ['rest', 'arrival', 'idle']) {
      const p = fakePage(opts);
      let css = 'none';
      p.win.getComputedStyle = (el) => (el === p.heart ? { transform: css } : {});
      const r = initIntro({ photos: PHOTOS, intro: p.intro, page: p.page, win: p.win });
      await settle();
      p.advance(REVEAL_MS); // the heart arrives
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
      p.button.dispatch('click');
      const name = `${when} ${JSON.stringify(opts)}`;
      assert.ok(Math.abs(scaleOf(p.heart) - size) < 1e-3, `${name}: no snap (${scaleOf(p.heart)} from ${size})`);
      const sizes = watch(p, LOW_MS - 10);
      const low = sizes.indexOf(Math.min(...sizes.slice(PEAK_MS / 20)));
      assert.ok(sizes.slice(low - 5, low + 1).every((s, i, a) => !i || s <= a[i - 1]), `${name}: squeezing`);
      assert.ok(Math.abs(sizes.at(-1) - SQUEEZE_TO) < 0.01, `${name}: down to the squeeze`);
      assert.equal(p.heart.classList.contains(PRESSED_CLASS), true, `${name}: glow fading`);
      assert.equal(p.heart.classList.contains(SOFT_BEAT_CLASS), false, name);
      assert.equal(p.heart.classList.contains(BOUNCE_CLASS), false, name);
      assert.equal(p.heart.classList.contains(RIPPLE_CLASS), false, name);
      p.play(THROUGH - LOW_MS);
      p.advance(60000);
      p.runTimers();
      await r.entered;
      assert.equal(p.timers.length, 0, `${name}: no idle beat follows`);
      assert.equal(p.hasFrame(), false, name);
      assert.equal(p.intro.removed, true, name);
    }
  }
});

test('the glow fades from the top of the "dub", over the squeeze, and the flat window has no rose line', async () => {
  const { p } = await ready();
  p.button.dispatch('click');
  p.play(PEAK_MS - 20);
  assert.equal(p.heart.classList.contains(PRESSED_CLASS), false);
  p.play(30);
  assert.equal(p.heart.classList.contains(PRESSED_CLASS), true);
  const css = readFileSync(new URL('../site/css/base.css', import.meta.url), 'utf8');
  assert.match(css, new RegExp(`transition:opacity \\.${SQUEEZE_MS / 10}s`));
  assert.match(css, new RegExp(`\\.intro-heart\\.${PRESSED_CLASS}::before\\{opacity:0;\\}`));
  assert.doesNotMatch(css, new RegExp(`${RIM_CLASS}-rose`));
});

test('where only the window can be drawn, it grows with the page locked, then unlocks at the top and removes the intro', async () => {
  const { p, r } = await ready();
  p.button.dispatch('click');
  p.play(LOW_MS - 10);
  assert.equal(p.field.style.clipPath, undefined, 'only the beat and squeeze so far');
  p.play(20);
  assert.match(p.field.style.clipPath, /^path\(evenodd, 'M0 0H390V844H0ZM.*Z'\)$/);
  assert.equal(p.intro.classList.contains(OPENING_CLASS), true);
  assert.equal(p.intro.classList.contains(LEAVING_CLASS), false, 'no fade');
  const rim = p.intro.children.find((c) => c.attrs.class === RIM_CLASS);
  assert.deepEqual(rim.children.map((c) => c.attrs.class), [`${RIM_CLASS}-light`], 'a white rim only');
  let last = scaleOf(p.heart);
  for (let i = 0; i < 5; i++) {
    p.play(COVER_MS / 10);
    assert.ok(scaleOf(p.heart) > last, 'keeps growing');
    last = scaleOf(p.heart);
  }
  assert.equal(p.heart.style.opacity, '0', 'button faded');
  assert.equal(p.isOpen(), true, 'still locked');
  assert.equal(p.page.inert, true);
  assert.notEqual(p.intro.removed, true);
  p.play(COVER_MS - 370); // to just short of covered
  assert.notEqual(p.intro.removed, true, 'the full window is drawn first');
  p.play(30);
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

test('where it can be drawn, the lens carries the page in, unlocks once the screen is covered and is released afterwards', async () => {
  const { p, r } = await ready({ glass: true });
  p.advance(PREPARE_MS);
  p.button.dispatch('click');
  const lens = lensOf(p);
  assert.ok(lens, 'on the screen from the press');
  const gl = p.gls[1];
  const size = () => gl.calls.filter((c) => c[0] === 'uniform1f' && c[1] === 'u_size').at(-1)?.[2];
  p.play(LOW_MS - 10);
  assert.equal(size(), undefined, 'clear until the squeeze ends');
  p.play(150);
  assert.equal(p.field.style.clipPath, undefined, 'no window cut');
  assert.equal(p.heart.style.opacity, '0', 'the button is under the lens');
  assert.ok(size() > 1);
  let last = size();
  for (let i = 0; i < 4; i++) { p.play(100); assert.ok(size() > last, 'keeps growing'); last = size(); }
  assert.equal(p.isOpen(), true, 'locked until covered');
  assert.equal(p.page.inert, true);
  p.play(LENS_COVERED_MS - 520);
  assert.equal(p.isOpen(), false, 'covered: the page is underneath');
  assert.equal(p.page.inert, false);
  assert.equal(p.intro.removed, true);
  assert.ok(lensOf(p), 'the lens is still fading away');
  assert.ok(last >= windowEndScale({ w: 116, h: 108, cx: 195, cy: 422, W: 390, H: 844 }) * 0.5);
  p.play(LENS_END_MS - LENS_COVERED_MS + 20);
  await r.entered;
  assert.equal(lensOf(p), undefined, 'lens off the screen');
  assert.equal(p.hasFrame(), false);
  assert.notEqual(gl.released, true, 'not while it could hold back the picture');
  assert.deepEqual(p.timers.map((t) => t.ms), [RELEASE_MS]);
  p.runTimers();
  assert.equal(gl.released, true, 'lens graphics released');
  assert.equal(p.gls[0].released, true, 'and the button glass');
  assert.equal(p.heart.children.some((c) => c.tag === 'canvas'), false);
  assert.equal(p.listening(), 0);
});

test('the lens is built once the heart has arrived, so the press builds nothing new', async () => {
  const { p } = await ready({ glass: true });
  assert.equal(p.gls.length, 1, 'only the button glass so far');
  assert.ok(PREPARE_MS > RIPPLE_MS, 'after the arrival ripple');
  p.advance(PREPARE_MS);
  assert.equal(p.gls.length, 2, 'lens prepared');
  const built = () => p.gls[1].calls.filter((c) => c[0] === 'compileShader' || (c[0] === 'texImage2D' && c[4] === FIELD_SIZE)).length;
  const before = built();
  assert.equal(before, 3, 'two shaders and the distance field');
  p.button.dispatch('click');
  assert.equal(p.gls.length, 2);
  assert.equal(built(), before);
});

test('a press before the lens is ready builds it then', async () => {
  const { p } = await ready({ glass: true });
  p.button.dispatch('click');
  assert.equal(p.gls.length, 2);
  assert.ok(lensOf(p));
  assert.equal(p.timers.length, 0, 'nothing left to prepare');
});

test('no lens, no picture or no bending glass: the flat window instead', async () => {
  for (const opts of [
    { glass: true, lensFails: 'compile' }, { glass: true, lensFails: 'link' }, { glass: true, lensFails: 'upload' },
    { glass: true, hero: false }, { glass: true, search: '?glass=css' }, {},
  ]) {
    const { p, r } = await ready(opts);
    p.advance(PREPARE_MS);
    p.button.dispatch('click');
    p.play(LOW_MS + 100);
    const name = JSON.stringify(opts);
    assert.equal(lensOf(p), undefined, name);
    assert.match(p.field.style.clipPath, /^path\(evenodd/, name);
    p.play(THROUGH);
    await r.entered;
    assert.equal(p.intro.removed, true, name);
    assert.equal(p.isOpen(), false, name);
  }
});

test('losing the graphics part way shows the page, with nothing left over it', async () => {
  for (const when of [100, LOW_MS + 200, LOW_MS + LENS_COVERED_MS + 40]) {
    const { p, r } = await ready({ glass: true });
    p.button.dispatch('click');
    p.play(when);
    p.gls[1].lose();
    p.play(Math.max(20, LOW_MS + 30 - when));
    await r.entered;
    assert.equal(lensOf(p), undefined, `lost at ${when}`);
    assert.equal(p.intro.removed, true);
    assert.equal(p.isOpen(), false);
    assert.equal(p.page.inert, false);
    assert.equal(p.hasFrame(), false);
  }
});

test('a screen that changes size during the lens shows the page itself', async () => {
  const { p, r } = await ready({ glass: true });
  p.button.dispatch('click');
  p.play(LOW_MS + 200);
  p.field.clientWidth = 844;
  p.field.clientHeight = 390;
  p.play(20);
  await r.entered;
  assert.equal(lensOf(p), undefined);
  assert.equal(p.isOpen(), false);
});

test('pressing again during the entrance does not restart it', async () => {
  for (const opts of [{}, { glass: true }]) {
    const { p, r } = await ready(opts);
    p.button.dispatch('click');
    p.play(100);
    p.button.dispatch('click');
    r.enter();
    p.play(LOW_MS);
    r.enter();
    p.play(THROUGH - LOW_MS - 100);
    assert.equal(p.intro.removed, true, 'finished on time');
    r.enter();
    assert.equal(p.hasFrame(), false);
    assert.equal(p.scrolls.length, 2, 'one press: to the top at the start and the end');
  }
});

test('where neither can be drawn, the heart beats and squeezes, then the intro fades', async () => {
  const { p, r } = await ready({ cut: false });
  p.button.dispatch('click');
  p.play(80);
  assert.ok(scaleOf(p.heart) > 1.01, 'beating');
  assert.equal(p.intro.classList.contains(LEAVING_CLASS), false);
  p.play(LOW_MS - 80);
  assert.ok(Math.abs(scaleOf(p.heart) - SQUEEZE_TO) < 0.01, 'squeezed');
  assert.equal(p.intro.classList.contains(LEAVING_CLASS), true);
  assert.equal(p.isOpen(), false, 'unlocked as the fade starts');
  assert.equal(p.field.style.clipPath, undefined);
  assert.deepEqual(p.timers.map((t) => t.ms), [FADE_MS]);
  assert.ok(LOW_MS + FADE_MS <= 1700);
  p.runTimers();
  await r.entered;
  assert.equal(p.intro.removed, true);
});

// ---------- the lens and its sizes ----------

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
    assert.ok(Math.abs(entranceSize(s * LENS_REACH)(LOW_MS + COVER_MS) - Math.max(s * LENS_REACH, 8)) < 1e-6, `${W}x${H} reached`);
  }
});

test('the hole is the screen with the button\'s heart, scaled about its middle, cut out', () => {
  const points = heartPoints(116, 108);
  const { heart, hole } = holePaths(points, { cx: 195, cy: 422, s: 2, W: 390, H: 844 });
  assert.ok(hole.startsWith('M0 0H390V844H0ZM'));
  assert.ok(hole.endsWith(heart));
  assert.ok(heart.startsWith(`M195.0 ${(422 + points[0][1] * 2).toFixed(1)}L`), 'starts at the dip');
});

test('the lens curve passes through its points without overshooting them', () => {
  const points = [[0, 1.3], [510, 1.12], [850, 1]];
  const c = curve(points);
  for (const [t, v] of points) assert.ok(Math.abs(c(t) - v) < 1e-9);
  for (let t = 1; t <= 850; t++) assert.ok(c(t) <= c(t - 1) + 1e-9 && c(t) >= 1);
  assert.equal(c(-5), 1.3);
  assert.equal(c(2000), 1);
});

test('the lens starts soft, and ends clear, sharp, flat and unmagnified before it fades', () => {
  const start = lensAt(0);
  assert.equal(start.presence, 0);
  assert.ok(start.tint >= 0 && start.focus === 0 && start.zoom > 1 && start.rim === 1 && start.opacity === 1);
  const covered = lensAt(LENS_COVERED_MS);
  assert.deepEqual(covered, { presence: 1, tint: 0, focus: 1, zoom: 1, edge: 0, rim: 0, bend: 0, opacity: 1 });
  assert.equal(lensAt(COVER_MS).bend, 1, 'bending until the heart is past the screen');
  assert.equal(lensAt(LENS_END_MS).opacity, 0);
});

test('the distance field holds the heart\'s distances, the same both sides', () => {
  const field = distanceField(116, 108);
  assert.equal(field.length, FIELD_SIZE * FIELD_SIZE * 4);
  const fit = heartFit(116, 108);
  const read = (i, j) => ((field[(j * FIELD_SIZE + i) * 4] * 256 + field[(j * FIELD_SIZE + i) * 4 + 1]) / 65535) * 2 * FIELD_RANGE_PX - FIELD_RANGE_PX;
  const where = (i) => ((i + 0.5) / FIELD_SIZE) * 2 * FIELD_HALF_PX - FIELD_HALF_PX;
  for (const [i, j] of [[128, 128], [60, 100], [200, 90], [128, 200]]) {
    const real = heartDistance(58 + where(i), 54 + where(j), fit);
    assert.ok(Math.abs(read(i, j) - Math.max(-FIELD_RANGE_PX, Math.min(FIELD_RANGE_PX, real))) < 0.01);
    assert.equal(read(i, j), read(FIELD_SIZE - 1 - i, j));
  }
});

test('the hero is copied as object-fit: cover shows it', () => {
  const crop = coverCrop({ left: 10, top: -1, width: 400, height: 800 }, 1000, 1000, '50% 83%');
  assert.deepEqual([crop.sx, crop.sy, crop.sw, crop.sh], [250, 0, 500, 1000]);
  assert.deepEqual([crop.x, crop.y, crop.w, crop.h], [10, -1, 400, 800]);
  const wide = coverCrop({ left: 0, top: 0, width: 800, height: 400 }, 1000, 1000, '50% 100%');
  assert.deepEqual([wide.sx, wide.sy, wide.sw, wide.sh], [0, 500, 1000, 500]);
});

test('with reduced motion, Enter removes the intro at once with no beat, lens or fade', async () => {
  const p = fakePage({ reduce: true, glass: true });
  const r = initIntro({ photos: PHOTOS, intro: p.intro, page: p.page, win: p.win });
  await settle();
  p.button.dispatch('click');
  assert.equal(p.timers.length, 0, 'and no lens was waiting to be built');
  assert.equal(p.gls.length, 1);
  assert.equal(p.intro.removed, true);
  assert.equal(p.isOpen(), false);
  assert.equal(p.heart.classList.contains(PRESSED_CLASS), false);
  await r.entered;
});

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
  p.runTimers(); // released a moment later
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
  // with reduced motion there is no fade to wait for
  assert.equal(p.heart.classList.contains(ARRIVED_CLASS), !!opts?.reduce, 'not while the photos fade in');
  p.advance(REVEAL_MS);
  assert.equal(p.heart.classList.contains(ARRIVED_CLASS), true);
  return { p, r, has: (c) => p.heart.classList.contains(c) };
};

test('the heart ripples once the photos have faded in, and can be pressed mid-ripple', async () => {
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

test('a mouse over the heart swells it and gives one beat, never on top of one still playing', async () => {
  const { p, has, beats } = await waiting();
  const over = (pointerType = 'mouse') => p.button.dispatch('pointerenter', { pointerType });
  over('touch');
  assert.equal(has(HOVER_CLASS), false);
  over();
  assert.equal(has(HOVER_CLASS), true);
  assert.equal(beats(), 0, 'still arriving');
  p.button.dispatch('pointerleave');
  assert.equal(has(HOVER_CLASS), false);
  p.advance(RIPPLE_MS);
  const before = beats();
  over();
  assert.equal(beats(), before + 1);
  over();
  assert.equal(beats(), before + 1, 'the beat is still playing');
});

test('reduced motion has no swell', async () => {
  const { p, has } = await arrival({ reduce: true });
  p.button.dispatch('pointerenter', { pointerType: 'mouse' });
  assert.equal(has(HOVER_CLASS), false);
});

test('pressing a swollen heart starts the entrance from its size, with no jump', async () => {
  for (const opts of [{ glass: true }, {}]) {
    const { p, has } = await arrival(opts);
    p.endFrames();
    p.win.getComputedStyle = (el) => (el === p.heart ? { transform: 'none', scale: '1.08' } : {});
    p.button.dispatch('pointerenter', { pointerType: 'mouse' });
    p.button.dispatch('click');
    assert.equal(has(HOVER_CLASS), false);
    assert.equal(p.heart.style.transition, 'none');
    assert.ok(Math.abs(scaleOf(p.heart) - 1.08) < 1e-3, `${scaleOf(p.heart)}`);
  }
});

test('hovering restarts the idle wait: there is only ever one heartbeat timer', async () => {
  const { p, beats } = await waiting();
  for (let i = 0; i < 3; i++) {
    p.advance(RIPPLE_MS);
    p.button.dispatch('pointerenter', { pointerType: 'mouse' });
    p.button.dispatch('pointerleave');
    assert.equal(p.timers.filter((t) => t.ms === IDLE_MS).length, 1, `after hover ${i + 1}`);
  }
  const before = beats();
  p.advance(IDLE_MS * 4);
  assert.equal(beats(), before + 4);
});

// ---------- the opening (spiral.js): told of the press, and carried by the lens ----------

test('onEnter is told when an animated entrance starts, once, and not for a skipped or reduced-motion intro', async () => {
  for (const [opts, expected] of [[{}, 1], [{ glass: true }, 1], [{ cut: false }, 1], [{ reduce: true }, 0], [{ open: false }, 0]]) {
    const p = fakePage(opts);
    let calls = 0;
    const r = initIntro({ photos: PHOTOS, intro: p.intro, page: p.page, win: p.win, onEnter: () => { calls++; } });
    await settle();
    assert.equal(calls, 0, 'not before the press');
    r.enter();
    r.enter();
    assert.equal(calls, expected, JSON.stringify(opts));
  }
});

test('the lens carries the black-and-white opening frame when there is one, never the colour still in its place', async () => {
  for (const [loaded, lensUp] of [[true, true], [false, false]]) {
    const { p } = await ready({ glass: true });
    const bw = Object.assign({ ...p.still }, { complete: loaded, naturalWidth: loaded ? 1080 : 0 });
    let asked = 0;
    bw.getBoundingClientRect = () => { asked++; return { left: 0, top: -1, width: 390, height: 846 }; };
    p.parts['hero-bw'] = bw;
    p.button.dispatch('click');
    assert.equal(Boolean(lensOf(p)), lensUp, `loaded: ${loaded}`);
    assert.equal(asked > 0, loaded, 'the copy is taken from the black-and-white frame');
    if (!loaded) {
      p.play(LOW_MS + 100);
      assert.match(p.field.style.clipPath, /^path\(evenodd/, 'the window shows the real (grey) page instead');
    }
  }
});
