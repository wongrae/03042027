import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createScrubVideo, END_MARGIN } from '../site/js/video-scrub.js';

// A minimal fake browser: just enough of window, document and <video> for createScrubVideo.
class FakeVideo extends EventTarget {
  constructor(page) {
    super();
    this.page = page;
    this.paused = true;
    this.seeking = false;
    this.duration = 1;
    this.currentTime = 0;
    this.error = null;
    this.plays = 0;
    this.loads = 0;
    const classes = new Set();
    this.classList = { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) };
  }
  setAttribute() {}
  play() {
    this.plays++;
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
  load() {
    this.loads++;
    this.error = null;
  }
  after(other) {
    this.page.splice(this.page.indexOf(this) + 1, 0, other);
  }
  remove() {
    const i = this.page.indexOf(this);
    if (i >= 0) this.page.splice(i, 1);
  }
}

function fakeBrowser() {
  const page = []; // the video elements in the page, in order (later = on top)
  const created = [];
  const doc = new EventTarget();
  doc.visibilityState = 'visible';
  doc.createElement = () => {
    const v = new FakeVideo(page);
    created.push(v);
    return v;
  };
  const timers = [];
  const win = new EventTarget();
  Object.assign(win, {
    document: doc,
    location: { search: '' },
    requestAnimationFrame: () => 0, // updates aren't needed for these tests
    cancelAnimationFrame() {},
    setInterval: () => 0, // watchdog off
    clearInterval() {},
    setTimeout: (fn) => timers.push(fn),
  });
  const runTimers = () => {
    while (timers.length) timers.shift()();
  };
  const setVisibility = (state) => {
    doc.visibilityState = state;
    doc.dispatchEvent(new Event('visibilitychange'));
  };
  return { win, page, created, runTimers, setVisibility };
}

/** Takes a video through load → play → "a frame was shown" → paused, as iOS would. */
function bringUp(video, runTimers) {
  video.dispatchEvent(new Event('loadedmetadata'));
  video.dispatchEvent(new Event('loadeddata'));
  video.dispatchEvent(new Event('playing'));
  runTimers();
}

function setup() {
  const b = fakeBrowser();
  let failed = 0;
  const scrub = createScrubVideo({ src: 'x.mp4', win: b.win, progress: () => 0, onFail: () => failed++ });
  b.page.push(scrub.video); // what hero.js / swipe.js do
  const first = scrub.video;
  bringUp(first, b.runTimers);
  return { ...b, scrub, first, failed: () => failed };
}

test('the first video is primed: played once, then paused and shown', () => {
  const { first } = setup();
  assert.equal(first.plays, 1);
  assert.equal(first.paused, true);
  assert.ok(first.classList.contains('ready'));
});

test('coming back to the tab swaps in a fresh video over the old one, then removes the old one', () => {
  const { scrub, first, page, created, runTimers, setVisibility } = setup();
  setVisibility('hidden');
  assert.equal(created.length, 1, 'nothing happens while hidden');
  setVisibility('visible');
  assert.equal(created.length, 2, 'a fresh video is made on return');
  const fresh = created[1];
  assert.deepEqual(page, [first, fresh], 'placed on top of the old one');
  assert.equal(fresh.poster, undefined, 'no poster (it would flash the first frame)');
  assert.equal(scrub.video, first, 'the old one stays in charge until the fresh one is ready');

  fresh.dispatchEvent(new Event('loadedmetadata'));
  fresh.dispatchEvent(new Event('loadeddata'));
  assert.ok(!fresh.classList.contains('ready'), 'still hidden: not yet shown a frame');
  fresh.dispatchEvent(new Event('playing'));
  runTimers(); // frame shown → paused, seeked → revealed → old removed after the fade
  assert.equal(fresh.paused, true);
  assert.ok(fresh.classList.contains('ready'));
  assert.equal(scrub.video, fresh);
  assert.deepEqual(page, [fresh], 'old video removed');
});

test('a quick hide/show before the fresh video is ready replaces the pending one', () => {
  const { first, page, created, setVisibility } = setup();
  setVisibility('hidden');
  setVisibility('visible');
  setVisibility('hidden');
  setVisibility('visible');
  assert.equal(created.length, 3);
  assert.deepEqual(page, [first, created[2]], 'only one fresh video waiting');
});

test('returning from the back/forward cache swaps in a fresh video too', () => {
  const { win, created } = setup();
  const e = new Event('pageshow');
  e.persisted = true;
  win.dispatchEvent(e);
  assert.equal(created.length, 2);
});

test('if the fresh video fails, the old one is kept and the hero does not fall back', () => {
  const { first, page, created, setVisibility, failed } = setup();
  setVisibility('hidden');
  setVisibility('visible');
  const fresh = created[1];
  fresh.error = { code: 4 };
  fresh.dispatchEvent(new Event('error')); // reloads once
  fresh.error = { code: 4 };
  fresh.dispatchEvent(new Event('error')); // gives up
  assert.deepEqual(page, [first]);
  assert.equal(failed(), 0);
});

test('a media error while hidden is ignored', () => {
  const { first, setVisibility, failed } = setup();
  setVisibility('hidden');
  first.error = { code: 3 };
  first.dispatchEvent(new Event('error'));
  assert.equal(first.loads, 0);
  assert.equal(failed(), 0);
});

test('a visible error retries once, then falls back to the still', () => {
  const { first, failed } = setup();
  first.error = { code: 4 };
  first.dispatchEvent(new Event('error'));
  assert.equal(first.loads, 1);
  assert.equal(failed(), 0);
  first.error = { code: 4 };
  first.dispatchEvent(new Event('error'));
  assert.equal(failed(), 1);
});

test('after destroy, visibility changes are ignored and every video is removed', () => {
  const { scrub, page, created, setVisibility } = setup();
  setVisibility('hidden');
  setVisibility('visible');
  scrub.destroy();
  assert.deepEqual(page, []);
  setVisibility('hidden');
  setVisibility('visible');
  assert.equal(created.length, 2);
});

test('scrolling to the very end stops just short of the last instant (iOS would treat it as ended)', () => {
  const b = fakeBrowser();
  const frames = [];
  b.win.requestAnimationFrame = (fn) => frames.push(fn);
  let p = 1;
  const scrub = createScrubVideo({ src: 'x.mp4', win: b.win, progress: () => p });
  const video = scrub.video;
  video.duration = 1.24;
  const flush = () => {
    for (let i = 0; i < 200 && frames.length; i++) frames.shift()();
  };
  scrub.schedule();
  flush();
  assert.equal(video.currentTime, 1.24 - END_MARGIN);
  assert.ok(1.24 - video.currentTime < 1 / 100, 'still inside the last frame of a 100fps clip');
  p = 0.5;
  scrub.schedule();
  flush();
  assert.ok(Math.abs(video.currentTime - 0.62) < 0.02, 'other positions are unchanged');
});
