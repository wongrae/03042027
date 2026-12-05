import test from 'node:test';
import assert from 'node:assert/strict';
import {
  printSize, rotatedBox, stackLayout, cardPose, dragProgress, releaseTarget, initPolaroidStack,
  settleTime, TEASER_PULL, TEASER_HOLD_MS, TEASER_READ_MS, WHEEL_IDLE_MS, DRAG_IDLE_MS, LOAD_MARGIN, LABEL, PEEK, MAX_CARD_PX, GIVE, SETTLE_MS, MIN_SETTLE_MS, DRAG_GAIN,
} from '../site/js/polaroid-stack.js';

const WIDE = { w: 108, h: 86 };
const MIXED = [{ w: 54, h: 86 }, { w: 72, h: 86 }, WIDE, { w: 86, h: 54 }];

test('each print format is recognised from its picture', () => {
  assert.deepEqual(printSize(797, 638), WIDE);
  assert.deepEqual(printSize(640, 1000), { w: 54, h: 86 });
  assert.deepEqual(printSize(820, 1000), { w: 72, h: 86 });
  assert.deepEqual(printSize(1000, 640), { w: 86, h: 54 });
});

test('prints rest wholly inside the section, at one shared scale', () => {
  for (const [W, H] of [[390, 427], [320, 350], [1920, 940], [844, 390]]) {
    const { cards } = stackLayout(W, H, [...MIXED, ...MIXED]);
    const scale = cards[0].width / 54;
    cards.forEach((card, i) => {
      assert.ok(Math.abs(card.width / [...MIXED, ...MIXED][i].w - scale) < 1e-9);
      const box = rotatedBox(card.width, card.height, card.rest.rot);
      assert.ok(card.rest.x - box.w / 2 >= 0 && card.rest.x + box.w / 2 <= W, `${W}×${H} print ${i} across`);
      assert.ok(card.rest.y - box.h / 2 >= 0 && card.rest.y + box.h / 2 <= H, `${W}×${H} print ${i} down`);
      assert.ok(Math.max(card.width, card.height) <= MAX_CARD_PX + 1e-9);
    });
  }
});

test('at the start the pile is empty and only the first print peeks', () => {
  const W = 390;
  const { cards } = stackLayout(W, 427, [WIDE, WIDE, WIDE, WIDE]);
  const poses = cards.map((c, i) => cardPose(c, i, 0));
  const box = rotatedBox(cards[0].width, cards[0].height, poses[0].rot);
  assert.ok(Math.abs((W - (poses[0].x - box.w / 2)) / box.w - PEEK) < 1e-9);
  assert.deepEqual(poses.map((x) => x.visible), [true, false, false, false]);
});

test('the next print takes over the peek, until all are on the pile', () => {
  const { cards } = stackLayout(390, 427, [WIDE, WIDE, WIDE]);
  assert.equal(cardPose(cards[0], 0, 1).x, cards[0].rest.x);
  assert.equal(cardPose(cards[1], 1, 1).x, cards[1].peek.x);
  assert.equal(cardPose(cards[1], 1, 1).visible, true);
  const full = cards.map((c, i) => cardPose(c, i, 3));
  full.forEach((pose, i) => assert.equal(pose.x, cards[i].rest.x));
});

test('a print moves continuously and rests in the same place every time', () => {
  const { cards } = stackLayout(390, 427, [WIDE, WIDE, WIDE]);
  let last = cardPose(cards[2], 2, 0);
  for (let p = 0.01; p <= 2; p += 0.01) {
    const pose = cardPose(cards[2], 2, p);
    assert.ok(Math.abs(pose.x - last.x) < 6 && Math.abs(pose.lift - last.lift) < 0.05);
    assert.ok(pose.x <= last.x + 1e-9); // only ever toward the pile
    last = pose;
  }
  assert.deepEqual(stackLayout(390, 427, [WIDE, WIDE, WIDE]).cards[2].rest, cards[2].rest);
});

test('a drag reaches one step either side, and never past the stack', () => {
  assert.equal(dragProgress(3.7, 1, 4), 2);
  assert.equal(dragProgress(-2, 2, 4), 1);
  assert.equal(dragProgress(-0.4, 0, 4), 0);
  assert.equal(dragProgress(3.6, 3, 4), 3);
});

test('release completes a long or flicked move, and calls off the rest', () => {
  const at = (moved, velocity = 0, base = 1) => releaseTarget({ base, moved, velocity, count: 4 });
  assert.equal(at(0.4), 2);
  assert.equal(at(-0.4), 0);
  assert.equal(at(0.1), 1);
  assert.equal(at(0.1, -1), 2); // quick leftward flick
  assert.equal(at(-0.1, 1), 0);
  assert.equal(at(0.6, 1), 1); // flicked back the way it came
  assert.equal(at(3, -3), 2); // one per swipe, however hard
  assert.equal(at(1, -1, 3), 3); // no looping
});

test('a quicker flick lands sooner, within limits', () => {
  assert.equal(settleTime(0.5, 0), SETTLE_MS);
  assert.equal(settleTime(0.5, -1), SETTLE_MS); // moving the other way
  assert.equal(settleTime(0.5, 0.001), SETTLE_MS);
  assert.equal(settleTime(0.5, 1), MIN_SETTLE_MS);
  assert.equal(settleTime(0.5, 0.0033), 1.5 / 0.0033);
});

// ---- initPolaroidStack with a minimal fake page ----

function setup({ reduce = false, sources = ['a', 'b', 'c', 'd'], captions, teaser, broken = [], observed = null } = {}) {
  const children = [];
  const made = [];
  const classes = new Set();
  const section = new EventTarget();
  const attributes = {};
  Object.assign(section, {
    setAttribute: (n, v) => { attributes[n] = v; },
    removeAttribute: (n) => { delete attributes[n]; },
    clientWidth: 390,
    clientHeight: 427,
    hidden: true,
    append: (el) => children.push(el),
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      contains: (c) => classes.has(c),
    },
  });
  let frame = null;
  let timer = null;
  let now = 1000;
  const win = new EventTarget();
  Object.assign(win, {
    performance: { now: () => now },
    matchMedia: (q) => ({ matches: reduce && q.includes('prefers-reduced-motion') }),
    requestAnimationFrame: (fn) => { frame = fn; return 1; },
    cancelAnimationFrame: () => { frame = null; },
    setTimeout: (fn, ms) => { timer = { fn, ms }; return 1; },
    clearTimeout: () => { timer = null; },
    document: {
      createElement: (tag) => {
        const el = { tag, style: {}, naturalWidth: 797, naturalHeight: 638, remove() {}, append(...kids) { this.kids = kids; } };
        if (tag === 'img') made.push(el);
        return el;
      },
    },
  });
  // `observed` stands in for IntersectionObserver, and records what it was asked.
  if (observed) {
    win.IntersectionObserver = class {
      constructor(callback, options) { Object.assign(observed, { callback, options, watching: false }); }
      observe() { observed.watching = true; }
      disconnect() { observed.watching = false; }
    };
  }
  const stack = initPolaroidStack({ section, sources, captions, teaser, win });
  /** Every print asked for so far arrives, or fails. */
  const arrive = () => {
    // Only the prints themselves: a handwriting picture made later has no handlers.
    for (const img of made.filter((el) => el.onload)) (broken.includes(img.src) ? img.onerror : img.onload)();
  };
  arrive();

  const run = (ms = SETTLE_MS + 100) => {
    for (let spent = 0; frame && spent < ms; spent += 16) {
      const fn = frame;
      frame = null;
      now += 16;
      fn(now);
    }
  };
  let t = 0;
  const pointer = (type, x, { y = 0, wait = 16, pointerType = 'touch' } = {}) => {
    t += wait;
    const event = new Event(type, { cancelable: true });
    const props = { pointerId: 1, pointerType, button: 0, clientX: x, clientY: y, timeStamp: t };
    for (const [key, value] of Object.entries(props)) Object.defineProperty(event, key, { value });
    section.dispatchEvent(event);
  };
  /** Drags by `dx` px and lets go; `hold` stops the finger first, so it isn't a flick. */
  const swipe = (dx, { hold = false, ...opts } = {}) => {
    pointer('pointerdown', 300, opts);
    pointer('pointermove', 300 + dx / 2, opts);
    pointer('pointermove', 300 + dx, opts);
    pointer('pointerup', 300 + dx, { ...opts, wait: hold ? 400 : 5 });
  };
  /** Fires a wheel or key event; returns it, to check preventDefault. */
  const fire = (type, props) => {
    const event = new Event(type, { cancelable: true });
    for (const [key, value] of Object.entries(props)) Object.defineProperty(event, key, { value });
    section.dispatchEvent(event);
    return event;
  };
  /** The pause a mouse drag is waiting on comes to an end. */
  const pause = () => {
    const due = timer;
    timer = null;
    assert.equal(due?.ms ?? DRAG_IDLE_MS, DRAG_IDLE_MS);
    due?.fn();
  };
  return { stack, section, children, classes, attributes, run, pointer, swipe, fire, pause, made, arrive, win };
}

const { travel } = stackLayout(390, 427, [WIDE, WIDE, WIDE, WIDE]);

test('the prints are placed in order once loaded, and nothing moves by itself', () => {
  const { stack, section, children, classes, run } = setup();
  assert.equal(stack.active, true);
  assert.equal(section.hidden, false);
  assert.deepEqual(children.map((c) => c.src), ['a', 'b', 'c', 'd']);
  assert.ok(classes.has('stack-active'));
  run();
  assert.equal(stack.progress(), 0);
  assert.equal(children[2].style.visibility, 'hidden');
});

test('swiping left adds one print and swiping right takes it back', () => {
  const { stack, children, run, swipe } = setup();
  const before = children.map((c) => c.style.transform);
  swipe(-150, { hold: true });
  run();
  assert.equal(stack.progress(), 1);
  swipe(150, { hold: true });
  run();
  assert.equal(stack.progress(), 0);
  assert.deepEqual(children.map((c) => c.style.transform), before);
});

test('the print follows the finger, a little ahead of it, and a short slow drag is undone', () => {
  const { stack, run, pointer } = setup();
  pointer('pointerdown', 300);
  const short = 300 - (travel * 0.15) / DRAG_GAIN; // 15% of the way for the print
  pointer('pointermove', short);
  assert.ok(Math.abs(stack.progress() - 0.15) < 1e-9);
  pointer('pointerup', short, { wait: 400 });
  run();
  assert.equal(stack.progress(), 0);
});

test('a hard flick still moves only one print', () => {
  const { stack, run, swipe } = setup();
  swipe(-2000);
  run();
  assert.equal(stack.progress(), 1);
});

test('a second quick swipe counts, catching the print without a jump', () => {
  const { stack, run, swipe, pointer } = setup();
  swipe(-120);
  run(64); // still settling
  const midway = stack.progress();
  assert.ok(midway > 0 && midway < 1);
  pointer('pointerdown', 300);
  assert.equal(stack.progress(), midway);
  pointer('pointermove', 240);
  pointer('pointermove', 180);
  pointer('pointerup', 180, { wait: 5 });
  run();
  assert.equal(stack.progress(), 2);
});

test('past either end the top print gives a little and returns', () => {
  const { stack, children, run, swipe, pointer } = setup();
  const resting = children[0].style.transform;
  pointer('pointerdown', 100);
  pointer('pointermove', 400);
  const x = (s) => Number(s.match(/translate3d\((-?[\d.]+)px/)[1]);
  assert.ok(x(children[0].style.transform) - x(resting) <= GIVE.max + 0.01);
  assert.ok(x(children[0].style.transform) > x(resting));
  pointer('pointerup', 400);
  run();
  assert.equal(stack.progress(), 0);
  assert.equal(children[0].style.transform, resting);
  for (let i = 0; i < 6; i++) { swipe(-200); run(); }
  assert.equal(stack.progress(), 4);
});

test('vertical movement and cancelled gestures change nothing', () => {
  const { stack, run, pointer } = setup();
  pointer('pointerdown', 300, { y: 0 });
  pointer('pointermove', 290, { y: 80 });
  assert.equal(stack.progress(), 0);
  pointer('pointercancel', 290, { y: 120 });
  pointer('pointerdown', 300);
  pointer('pointermove', 180);
  pointer('pointercancel', 180);
  run();
  assert.equal(stack.progress(), 0);
});

test('reduced motion follows the finger but jumps on release', () => {
  const { stack, swipe, pointer } = setup({ reduce: true });
  pointer('pointerdown', 300);
  const half = 300 - (travel * 0.5) / DRAG_GAIN;
  pointer('pointermove', half);
  assert.ok(Math.abs(stack.progress() - 0.5) < 1e-9);
  pointer('pointerup', half, { wait: 400 });
  assert.equal(stack.progress(), 1); // no frames needed
  swipe(150);
  assert.equal(stack.progress(), 0);
});

test('a print that fails to load is left out; with none the section is hidden', () => {
  assert.deepEqual(setup({ broken: ['b'] }).children.map((c) => c.src), ['a', 'c', 'd']);
  const none = setup({ broken: ['a', 'b', 'c', 'd'] });
  assert.equal(none.stack.active, false);
  assert.equal(none.section.hidden, true);
  assert.equal(setup({ sources: [] }).section.hidden, true);
});

test('a trackpad swipe moves one print, momentum and all, without navigating', () => {
  const { stack, run, fire } = setup();
  const wheel = (deltaX, timeStamp, deltaY = 0) => fire('wheel', { deltaX, deltaY, deltaMode: 0, timeStamp });
  for (let i = 0; i < 60; i++) assert.equal(wheel(40, i * 16).defaultPrevented, true);
  run(2000);
  assert.equal(stack.progress(), 1);
  const later = 60 * 16 + WHEEL_IDLE_MS + 1;
  wheel(40, later);
  run(2000);
  assert.equal(stack.progress(), 2);
  wheel(-40, later + 16); // turning round counts at once
  run(2000);
  assert.equal(stack.progress(), 1);
});

test('vertical and tiny sideways wheel movement leave the stack alone', () => {
  const { stack, run, fire } = setup();
  const down = fire('wheel', { deltaX: 5, deltaY: 60, deltaMode: 0, timeStamp: 0 });
  assert.equal(down.defaultPrevented, false);
  fire('wheel', { deltaX: 10, deltaY: 0, deltaMode: 0, timeStamp: 1000 });
  run(2000);
  assert.equal(stack.progress(), 0);
});

test('the section is focusable and labelled, and the arrow keys add and remove', () => {
  const { stack, section, attributes, run, fire } = setup();
  assert.equal(section.tabIndex, 0);
  assert.deepEqual(attributes, { role: 'group', 'aria-label': LABEL });
  assert.equal(fire('keydown', { key: 'ArrowRight' }).defaultPrevented, true);
  fire('keydown', { key: 'ArrowRight' });
  run(2000);
  assert.equal(stack.progress(), 2);
  fire('keydown', { key: 'ArrowLeft' });
  run(2000);
  assert.equal(stack.progress(), 1);
  assert.equal(fire('keydown', { key: 'ArrowDown' }).defaultPrevented, false);
  stack.destroy();
  assert.deepEqual(attributes, {});
});

/** Feeds wheel events 16ms apart from `start`; returns when the next would be. */
const stream = (fire, deltas, start = 0) => {
  deltas.forEach((deltaX, i) => fire('wheel', { deltaX, deltaY: 0, deltaMode: 0, timeStamp: start + i * 16 }));
  return start + deltas.length * 16;
};
const SWIPE = [4, 12, 30, 48, 52, 44, 36, 30, 24, 20, 16, 13, 11, 9, 7, 6, 5, 4];

test('a second trackpad swipe counts while the first still has momentum', () => {
  const { stack, run, fire } = setup();
  const next = stream(fire, SWIPE);
  stream(fire, SWIPE, next); // no pause between them
  run(2000);
  assert.equal(stack.progress(), 2);
});

test('one big or uneven event in the momentum does not count as a new swipe', () => {
  const { stack, run, fire } = setup();
  stream(fire, [...SWIPE.slice(0, 14), 22, 9, 8, 7, 19, 6, 6, 5, 4, 3]);
  run(2000);
  assert.equal(stack.progress(), 1);
});

test('a paused mouse drag completes without waiting for the button', () => {
  const { stack, classes, run, pointer, pause } = setup();
  const mouse = { pointerType: 'mouse' };
  pointer('pointerdown', 300, mouse);
  pointer('pointermove', 180, mouse);
  pause();
  assert.equal(classes.has('dragging'), false);
  run(2000);
  assert.equal(stack.progress(), 1);
  pointer('pointerup', 180, { ...mouse, wait: 600 }); // the late release changes nothing
  run(2000);
  assert.equal(stack.progress(), 1);
});

test('a paused mouse drag that has barely moved keeps following', () => {
  const { stack, run, pointer, pause } = setup();
  const mouse = { pointerType: 'mouse' };
  pointer('pointerdown', 300, mouse);
  pointer('pointermove', 280, { ...mouse, wait: 300 });
  pause();
  assert.ok(stack.progress() > 0 && stack.progress() < 0.22);
  pointer('pointermove', 140, mouse);
  pointer('pointerup', 140, { ...mouse, wait: 400 });
  run(2000);
  assert.equal(stack.progress(), 1);
});

test('the prints are fetched only once the section is near, taking its height first', () => {
  const observed = {};
  const { stack, section, made, arrive } = setup({ observed });
  assert.equal(section.hidden, false);
  assert.equal(observed.watching, true);
  assert.deepEqual(observed.options, { rootMargin: LOAD_MARGIN });
  observed.callback([{ isIntersecting: false }]);
  assert.equal(made.length, 0);
  observed.callback([{ isIntersecting: true }]);
  assert.equal(observed.watching, false);
  assert.equal(made.length, 4);
  arrive();
  assert.equal(stack.active, true);
});

test('destroying before the section comes near stops watching', () => {
  const observed = {};
  const { stack, made } = setup({ observed });
  stack.destroy();
  assert.equal(observed.watching, false);
  assert.equal(made.length, 0);
});

test('a resize or rotation keeps the same prints on the stack, laid out anew', () => {
  const { stack, section, children, run, swipe, win } = setup();
  for (let i = 0; i < 2; i++) { swipe(-200); run(2000); }
  Object.assign(section, { clientWidth: 844, clientHeight: 390 });
  win.dispatchEvent(new Event('resize'));
  assert.equal(stack.progress(), 2);
  const { cards } = stackLayout(844, 390, [WIDE, WIDE, WIDE, WIDE]);
  children.forEach((img, i) => {
    assert.equal(img.style.width, `${cards[i].width}px`);
    const pose = cardPose(cards[i], i, 2);
    assert.ok(img.style.transform.startsWith(`translate3d(${(pose.x - cards[i].width / 2).toFixed(2)}px`), `print ${i}`);
  });
});

test('each caption stays with its own print, even when one before it is missing', () => {
  const { children } = setup({ captions: ['one', 'two', 'three'], broken: ['b'] });
  const [first, third, fourth] = children;
  assert.deepEqual([first, third].map((c) => c.kids.map((k) => k.src ?? k.textContent)), [['a', 'one'], ['c', 'three']]);
  assert.equal(first.className, 'stack-card');
  assert.ok(parseFloat(first.style.fontSize) > 0);
  assert.equal(fourth.src, 'd'); // no caption: the bare picture
});

test('a caption can be a picture of handwriting, which says its words to screen readers', () => {
  const { children } = setup({ sources: ['a'], captions: [{ ink: 'hand.webp', text: 'under the blossoms' }] });
  const [ink] = children[0].kids[1].kids;
  assert.deepEqual([ink.className, ink.src, ink.alt], ['stack-ink', 'hand.webp', 'under the blossoms']);
});

// ---- the teaser print after the last photo ----

const TEASER = { src: 'teaser', text: 'developing, the story continues' };
const leftOf = (card) => Number(card.style.transform.match(/translate3d\((-?[\d.]+)px/)[1]);
/** A stack with a teaser and every photo on the pile. */
function atTheEnd(options) {
  const page = setup({ teaser: TEASER, ...options });
  for (let i = 0; i < 4; i++) { page.swipe(-200); page.run(2000); }
  const card = page.children.at(-1);
  return { ...page, card, peek: leftOf(card), width: parseFloat(card.style.width) };
}

test('the teaser is one more print, saying its words, peeking after the last photo', () => {
  const { stack, children, card } = atTheEnd();
  assert.equal(children.length, 5);
  assert.equal(stack.progress(), 4);
  assert.equal(card.style.visibility, 'visible');
  assert.deepEqual([card.src, card.alt], [TEASER.src, TEASER.text]);
});

test('the teaser pulls out only so far, never joins the pile, and springs back', () => {
  const { stack, card, peek, width, pointer, run } = atTheEnd();
  pointer('pointerdown', 300);
  pointer('pointermove', 200);
  pointer('pointermove', -2000);
  const out = peek - leftOf(card);
  assert.ok(out > width * TEASER_PULL * 0.9 && out <= width * TEASER_PULL + 0.01);
  assert.equal(stack.progress(), 4);
  pointer('pointerup', -2000, { wait: 5 });
  run(2000);
  assert.equal(stack.progress(), 4);
  assert.equal(leftOf(card), peek);
});

test('one swipe from the photo before adds the last photo without pulling the teaser', () => {
  const { stack, children, pointer, swipe, run } = setup({ teaser: TEASER });
  for (let i = 0; i < 3; i++) { swipe(-200); run(2000); }
  pointer('pointerdown', 300);
  pointer('pointermove', -2000);
  pointer('pointerup', -2000, { wait: 5 });
  run(2000);
  assert.equal(stack.progress(), 4);
  const { cards } = stackLayout(390, 427, [WIDE, WIDE, WIDE, WIDE, WIDE]);
  assert.ok(Math.abs(leftOf(children[4]) - (cards[4].peek.x - cards[4].width / 2)) < 0.01);
});

test('swiping right from the end still takes the last photo back', () => {
  const { stack, swipe, run } = atTheEnd();
  swipe(150, { hold: true });
  run(2000);
  assert.equal(stack.progress(), 3);
});

test('a flicked mouse drag lets the teaser go without waiting for the button', () => {
  const { card, peek, pointer, pause, run } = atTheEnd();
  pointer('pointerdown', 300, { pointerType: 'mouse' });
  pointer('pointermove', 220, { pointerType: 'mouse' });
  pointer('pointermove', 100, { pointerType: 'mouse' });
  pause();
  run(2000);
  assert.equal(leftOf(card), peek);
});

test('a slowly pulled teaser stays out while the mouse holds it', () => {
  const { card, peek, pointer, pause } = atTheEnd();
  const opts = { pointerType: 'mouse', wait: 100 };
  pointer('pointerdown', 300, opts);
  for (let x = 290; x >= 200; x -= 10) pointer('pointermove', x, opts);
  pause();
  assert.ok(peek - leftOf(card) > 20);
});

for (const [name, reduce, hold] of [['slides out and back', false, TEASER_HOLD_MS], ['appears and goes with reduced motion', true, TEASER_READ_MS]]) {
  test(`at the end, the Right arrow makes the teaser ${name}`, () => {
    const page = setup({ teaser: TEASER, reduce });
    const { stack, children, fire, run, win } = page;
    const timers = [];
    win.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return 1; };
    for (let i = 0; i < 4; i++) { fire('keydown', { key: 'ArrowRight' }); run(2000); }
    const card = children.at(-1);
    const peek = leftOf(card);
    fire('keydown', { key: 'ArrowRight' });
    run(2000);
    assert.ok(peek - leftOf(card) > 20);
    assert.equal(timers.at(-1).ms, hold);
    timers.at(-1).fn();
    run(2000);
    assert.equal(leftOf(card), peek);
    assert.equal(stack.progress(), 4);
  });
}

test('if the teaser picture fails to load, the stack ends at the last photo', () => {
  const { children, swipe, run, stack } = setup({ teaser: TEASER, broken: ['teaser'] });
  assert.deepEqual(children.map((c) => c.src), ['a', 'b', 'c', 'd']);
  for (let i = 0; i < 6; i++) { swipe(-200); run(2000); }
  assert.equal(stack.progress(), 4);
});
