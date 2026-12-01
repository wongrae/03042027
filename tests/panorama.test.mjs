import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  wrapPosition, tileWidth, tileCount, rescalePosition, initPanorama, KEY_STEP,
} from '../site/js/panorama.js';

test('moving past either edge of the picture wraps to the other', () => {
  assert.equal(wrapPosition(0, 1000), 0);
  assert.equal(wrapPosition(250, 1000), 250);
  assert.equal(wrapPosition(1000, 1000), 0); // exactly at the right edge
  assert.equal(wrapPosition(1010, 1000), 10);
  assert.equal(wrapPosition(-10, 1000), 990); // left of the left edge
  assert.equal(wrapPosition(5250, 1000), 250); // many loops one way
  assert.equal(wrapPosition(-5250, 1000), 750); // and the other
});

test('a missing or unusable size or position is safe', () => {
  for (const [position, width] of [[10, 0], [10, NaN], [10, undefined], [NaN, 1000], [Infinity, 1000]]) {
    assert.equal(wrapPosition(position, width), 0);
  }
  assert.equal(tileWidth(0, 7200, 1800), 0);
  assert.equal(tileWidth(400, 0, 1800), 0);
  assert.equal(tileWidth(400, 7200, undefined), 0);
  assert.equal(tileCount(0, 1000), 1);
  assert.equal(tileCount(400, 0), 1);
});

test('the picture is drawn at the section height, in whole pixels', () => {
  assert.equal(tileWidth(400, 7200, 1800), 1600);
  assert.equal(tileWidth(427, 7200, 1800), 1708);
  assert.equal(tileWidth(100, 1000, 300), 333);
});

test('there are always enough copies to cover the section, even for a narrow picture', () => {
  assert.equal(tileCount(390, 1708), 2);
  for (const [section, width] of [[390, 1708], [1920, 1920], [1920, 600], [1921, 600], [390, 100]]) {
    const count = tileCount(section, width);
    // at the largest offset (one whole picture) the row still reaches the section's right edge
    assert.ok(count * width - width >= section, `${section} / ${width}`);
  }
});

test('resizing keeps the same part of the picture in view', () => {
  assert.equal(rescalePosition(400, 1600, 800), 200);
  assert.equal(rescalePosition(1200, 1600, 3200), 2400);
  assert.equal(rescalePosition(0, 0, 1600), 0); // first layout
});

// ---- initPanorama with a minimal fake page ----

class FakeImg extends EventTarget {
  constructor(track, { complete = true, naturalWidth = 7200, naturalHeight = 1800 } = {}) {
    super();
    Object.assign(this, { parentElement: track, complete, naturalWidth, naturalHeight, style: {}, attributes: {} });
  }
  setAttribute(name, value) { this.attributes[name] = value; }
  cloneNode() { return new FakeImg(this.parentElement, this); }
  remove() {
    const list = this.parentElement.children;
    list.splice(list.indexOf(this), 1);
  }
}

function setup({ reduce = false, width = 400, height = 400, image } = {}) {
  const track = { style: {}, children: [], append(el) { this.children.push(el); } };
  const img = new FakeImg(track, image);
  track.children.push(img);
  const classes = new Set();
  const attributes = {};
  const section = new EventTarget();
  Object.assign(section, {
    clientWidth: width,
    clientHeight: height,
    hidden: false,
    querySelector: () => img,
    setAttribute: (n, v) => { attributes[n] = v; },
    removeAttribute: (n) => { delete attributes[n]; },
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      contains: (c) => classes.has(c),
    },
  });
  let frame = null;
  let now = 1000;
  const win = new EventTarget();
  Object.assign(win, {
    devicePixelRatio: 1,
    performance: { now: () => now },
    matchMedia: (q) => ({ matches: reduce && q.includes('prefers-reduced-motion') }),
    requestAnimationFrame: (fn) => { frame = fn; return 1; },
    cancelAnimationFrame: () => { frame = null; },
  });
  const panorama = initPanorama({ section, win });
  /** Runs animation frames (16ms apart) until the glide ends; returns how many ran. */
  const glide = () => {
    let n = 0;
    while (frame && n < 1000) {
      const fn = frame;
      frame = null;
      now += 16;
      fn(now);
      n++;
    }
    return n;
  };
  const fire = (type, props = {}) => {
    const event = new Event(type, { cancelable: true });
    for (const [key, value] of Object.entries(props)) Object.defineProperty(event, key, { value });
    section.dispatchEvent(event);
    return event;
  };
  const pointer = (type, x, t, { y = 0, pointerType = 'touch' } = {}) =>
    fire(type, { pointerId: 1, pointerType, button: 0, clientX: x, clientY: y, timeStamp: t });
  /** A drag from x0 to x1 released while still moving (or `end`ed another way). */
  const swipe = (x0, x1, { end = 'pointerup', ...opts } = {}) => {
    pointer('pointerdown', x0, 0, opts);
    pointer('pointermove', (x0 + x1) / 2, 20, opts);
    pointer('pointermove', x1, 40, opts);
    pointer(end, x1, 45, opts);
  };
  return { panorama, section, img, track, win, attributes, glide, fire, pointer, swipe };
}

// With a 400px-tall section the 7200 × 1800 picture is 1600px wide.
const W = 1600;

test('once the picture has loaded, the section is repeated, sized and labelled', () => {
  const { panorama, section, track, attributes } = setup();
  assert.equal(panorama.active, true);
  assert.equal(panorama.position(), 0); // starts at the left edge
  assert.equal(track.children.length, 2);
  for (const tile of track.children) assert.equal(tile.style.width, `${W}px`);
  assert.equal(track.children[1].attributes['aria-hidden'], 'true');
  assert.equal(section.tabIndex, 0);
  assert.match(attributes['aria-label'], /arrow keys/);
  assert.ok(section.classList.contains('panorama-active'));
});

test('a picture still loading activates the section when it arrives', () => {
  const { panorama, img, track } = setup({ image: { complete: false, naturalWidth: 0, naturalHeight: 0 } });
  assert.equal(panorama.active, false);
  Object.assign(img, { naturalWidth: 7200, naturalHeight: 1800 });
  img.dispatchEvent(new Event('load'));
  assert.equal(panorama.active, true);
  assert.equal(track.children.length, 2);
});

test('a failed picture hides the section, whether it failed before or after the script ran', () => {
  const early = setup({ image: { complete: true, naturalWidth: 0, naturalHeight: 0 } });
  assert.equal(early.section.hidden, true);
  assert.equal(early.panorama.active, false);

  const late = setup({ image: { complete: false, naturalWidth: 0, naturalHeight: 0 } });
  assert.equal(late.section.hidden, false);
  late.img.dispatchEvent(new Event('error'));
  assert.equal(late.section.hidden, true);
  assert.equal(late.panorama.active, false);
});

test('a finger moving right to left goes toward the right of the picture, one to one', () => {
  const { panorama, track, pointer } = setup();
  pointer('pointerdown', 300, 0);
  pointer('pointermove', 180, 500);
  assert.equal(panorama.position(), 120);
  assert.equal(track.style.transform, 'translate3d(-120px, 0, 0)');
});

test('a finger moving left to right goes toward the left, looping round from the start', () => {
  const { panorama, pointer } = setup();
  pointer('pointerdown', 100, 0);
  pointer('pointermove', 250, 500);
  assert.equal(panorama.position(), W - 150);
});

test('a finger that stops before lifting leaves the picture where it is', () => {
  const { panorama, pointer, glide } = setup();
  pointer('pointerdown', 300, 0);
  pointer('pointermove', 200, 20);
  pointer('pointerup', 200, 600); // held still
  assert.equal(glide(), 0);
  assert.equal(panorama.position(), 100);
});

test('a flick glides on in the same direction, straight across either edge', () => {
  const left = setup();
  left.pointer('pointerdown', 0, 0);
  left.pointer('pointermove', 90, 500); // 90px short of looping round from the start
  left.pointer('pointermove', -1500, 1000);
  left.pointer('pointermove', -1540, 1020);
  assert.equal(left.panorama.position(), 1540);
  left.pointer('pointerup', -1540, 1025); // 2px/ms leftward, so about 500px of glide
  assert.ok(left.glide() > 10);
  assert.ok(left.panorama.position() > 300 && left.panorama.position() < 600, `${left.panorama.position()}`);

  const right = setup();
  right.swipe(0, 80); // from the start, rightward at 2px/ms
  assert.ok(right.glide() > 10);
  const p = right.panorama.position();
  assert.ok(p < W - 400 && p > W - 700, `${p}`);
});

test('touching a gliding picture stops it', () => {
  const { panorama, swipe, pointer, glide } = setup();
  swipe(300, 220);
  pointer('pointerdown', 100, 100);
  const caught = panorama.position();
  assert.equal(glide(), 0);
  assert.equal(panorama.position(), caught);
});

test('no glide after pointercancel (the browser took the gesture) or with reduced motion', () => {
  const cancelled = setup();
  cancelled.swipe(300, 220, { end: 'pointercancel' });
  assert.equal(cancelled.glide(), 0);
  assert.equal(cancelled.panorama.position(), 80);

  const reduced = setup({ reduce: true });
  reduced.swipe(300, 220);
  assert.equal(reduced.glide(), 0);
  assert.equal(reduced.panorama.position(), 80); // still follows the finger
});

test('a vertical touch swipe does not nudge the picture or set it gliding', () => {
  const { panorama, pointer, glide } = setup();
  pointer('pointerdown', 200, 0, { y: 500 });
  pointer('pointermove', 197, 10, { y: 495 }); // within the slop
  pointer('pointermove', 188, 20, { y: 450 }); // mostly vertical
  pointer('pointerup', 180, 30, { y: 400 });
  assert.equal(glide(), 0);
  assert.equal(panorama.position(), 0);
});

test('a mouse drag follows at once, without starting an image drag', () => {
  const { panorama, section, pointer } = setup();
  const down = pointer('pointerdown', 100, 0, { pointerType: 'mouse' });
  assert.equal(down.defaultPrevented, true);
  assert.ok(section.classList.contains('dragging'));
  pointer('pointermove', 97, 10, { pointerType: 'mouse' });
  assert.equal(panorama.position(), 3);
  pointer('pointerup', 97, 600, { pointerType: 'mouse' });
  assert.ok(!section.classList.contains('dragging'));
});

test('a sideways trackpad swipe pans and is kept from the browser; a vertical one is left alone', () => {
  const { panorama, fire } = setup();
  const sideways = fire('wheel', { deltaX: 60, deltaY: 5, deltaMode: 0 });
  assert.equal(sideways.defaultPrevented, true);
  assert.equal(panorama.position(), 60);
  const vertical = fire('wheel', { deltaX: 5, deltaY: 60, deltaMode: 0 });
  assert.equal(vertical.defaultPrevented, false);
  assert.equal(panorama.position(), 60);
});

test('the arrow keys step along the picture and loop', () => {
  const { panorama, fire } = setup();
  const step = KEY_STEP * 400;
  assert.equal(fire('keydown', { key: 'ArrowLeft' }).defaultPrevented, true);
  assert.equal(panorama.position(), W - step);
  fire('keydown', { key: 'ArrowRight' });
  fire('keydown', { key: 'ArrowRight' });
  assert.equal(panorama.position(), step);
  assert.equal(fire('keydown', { key: 'ArrowDown' }).defaultPrevented, false);
});

test('resizing re-sizes the copies and keeps the same part in view', () => {
  const { panorama, section, track, win, fire } = setup();
  fire('wheel', { deltaX: 400, deltaY: 0, deltaMode: 0 }); // a quarter of the way along
  section.clientHeight = 200; // picture now 800px wide
  section.clientWidth = 1900; // and the section much wider than it
  win.dispatchEvent(new Event('resize'));
  assert.equal(panorama.position(), 200);
  assert.equal(track.children.length, 4);
  for (const tile of track.children) assert.equal(tile.style.width, '800px');
  section.clientWidth = 400;
  win.dispatchEvent(new Event('resize'));
  assert.equal(track.children.length, 2);
});

test('destroy puts the section back as it was', () => {
  const { panorama, section, img, track, attributes, fire } = setup();
  panorama.destroy();
  assert.equal(track.children.length, 1);
  assert.equal(img.style.width, '');
  assert.equal(track.style.transform, '');
  assert.ok(!section.classList.contains('panorama-active'));
  assert.deepEqual(attributes, {});
  fire('wheel', { deltaX: 60, deltaY: 0, deltaMode: 0 });
  assert.equal(track.style.transform, '');
  panorama.destroy(); // safe twice
});

test('without a section the call does nothing', () => {
  const panorama = initPanorama({ section: null, win: {} });
  assert.equal(panorama.active, false);
  assert.equal(panorama.position(), 0);
  panorama.destroy();
});
