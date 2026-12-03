import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  glassPatch, photosUnder, wantsGlass, glassScale, buttonBox, initGlass,
  GLASS_CLASS, MAX_SCALE, PATCH_MARGIN_PX, BEND_PX, BLUR_PX, WRAP_PX,
} from '../site/js/glass.js';
import { fakeGlassPage, photo } from './fake-gl.mjs';

// ---------- pure helpers ----------

test('the patch is the button grown by a margin for the bent and blurred samples', () => {
  const box = { x: 100, y: 400, w: 140, h: 46 };
  assert.deepEqual(glassPatch(box, 10), { x: 90, y: 390, w: 160, h: 66 });
  const m = PATCH_MARGIN_PX;
  assert.deepEqual(glassPatch(box), { x: 100 - m, y: 400 - m, w: 140 + 2 * m, h: 46 + 2 * m });
  // the furthest sample: pulled out by the bend and the rim's wrap, then spread 3 sigma by the blur
  assert.ok(m >= BEND_PX + WRAP_PX + 3 * BLUR_PX, 'room for the furthest sample');
  assert.deepEqual(glassPatch(box, -5), box);
});

test('only photos overlapping the patch are drawn, bottom layer first', () => {
  const patch = { x: 100, y: 100, w: 100, h: 50 };
  const a = { x: 150, y: 125, w: 40, h: 40, z: 5 }; // inside
  const b = { x: 90, y: 90, w: 30, h: 30, z: 1 }; // overlaps a corner
  const c = { x: 300, y: 125, w: 100, h: 50, z: 9 }; // to the right, touching only at its edge
  const d = { x: 150, y: 125, w: 400, h: 400, z: 3 }; // covers it all
  const e = { x: 150, y: 20, w: 40, h: 40, z: 2 }; // above
  const zero = { x: 150, y: 125, w: 0, h: 10, z: 4 };
  assert.deepEqual(photosUnder([a, b, c, d, e, zero, null], patch), [b, d, a]);
  // equal layers keep their reported order
  const p = { ...a, z: 1 }, q = { ...a, z: 1 };
  assert.deepEqual(photosUnder([p, q], patch), [p, q]);
  assert.deepEqual(photosUnder(null, patch), []);
});

test('the effect is tried unless ?glass=css or reduced transparency', () => {
  assert.equal(wantsGlass({ search: '' }), true);
  assert.equal(wantsGlass({ search: '?x=1' }), true);
  assert.equal(wantsGlass({ search: '?glass=css' }), false);
  assert.equal(wantsGlass({ search: '?a=1&glass=css' }), false);
  assert.equal(wantsGlass({ search: '?glass=webgl' }), true);
  assert.equal(wantsGlass({ search: '', reducedTransparency: true }), false);
  assert.equal(wantsGlass(), true);
});

test('drawing scale follows the screen, capped at 2x', () => {
  assert.equal(glassScale(1), 1);
  assert.equal(glassScale(1.5), 1.5);
  assert.equal(glassScale(3), MAX_SCALE);
  assert.equal(MAX_SCALE, 2);
  assert.equal(glassScale(undefined), 1);
  assert.equal(glassScale(NaN), 1);
  assert.equal(glassScale(0.5), 1);
});

test('the button box keeps its centre but ignores the press animation\'s scaling', () => {
  // pressed: drawn at 95% around its centre
  const pressed = { left: 128.5, top: 400.15, width: 133, height: 43.7 };
  const box = buttonBox(pressed, { left: 0, top: 10 }, 140, 46);
  assert.ok(Math.abs(box.x + box.w / 2 - 195) < 1e-9 && Math.abs(box.y + box.h / 2 - 412) < 1e-9);
  assert.equal(box.w, 140);
  assert.equal(box.h, 46);
  assert.deepEqual(buttonBox({ left: 10, top: 20, width: 30, height: 40 }, { left: 0, top: 0 }, 0, 0), { x: 10, y: 20, w: 30, h: 40 });
});

// ---------- initGlass with a fake page ----------

// The photo a drawn picture came from (photos are drawn from shrunk copies, canvases).
const origin = (src) => (src?.tag === 'canvas' ? origin(src.ctx.drawn[0].img) : src);
// The off-screen patch: the second canvas made (after the button's own).
const patchCanvas = (p) => p.canvases[1];

// Photos around the button (box: x 125, y 399, 140 × 46, in px of the section).
const PHOTOS = () => [
  photo(195, 420, 200, 240, 3),
  photo(120, 380, 160, 200, 7),
  photo(20, 20, 100, 120, 9), // far away
];

test('it draws on each report: photos under the button into the patch, uploads it, and turns the running class on', () => {
  const p = fakeGlassPage();
  const g = initGlass({ button: p.button, section: p.section, win: p.win });
  assert.equal(g.active, true);
  const canvas = p.glassCanvas();
  assert.ok(canvas, 'a canvas inside the button');
  assert.equal(p.button.children[0], canvas, 'before the label');
  assert.equal(canvas.attrs['aria-hidden'], 'true');
  assert.equal(p.button.classList.contains(GLASS_CLASS), false, 'not before the first draw');
  const gl = canvas.gl;
  assert.equal(gl.draws(), 0, 'nothing drawn without a report');

  const photos = PHOTOS();
  g.update(photos);
  assert.equal(gl.draws(), 1);
  assert.equal(p.button.classList.contains(GLASS_CLASS), true);
  // capped at 2x on a 3x screen
  assert.equal(canvas.width, 280);
  assert.equal(canvas.height, 92);
  const off = patchCanvas(p);
  const m = PATCH_MARGIN_PX;
  assert.equal(off.width, (140 + 2 * m) * 2, 'the picture behind at the same 2x as the canvas');
  // only the two photos under the button, bottom first, placed relative to the patch
  assert.deepEqual(off.ctx.drawn.map((d) => origin(d.img)), [photos[0].img, photos[1].img]);
  // each drawn from a copy shrunk in halving steps to between 1 and 2 times its drawn size
  for (const d of off.ctx.drawn) {
    assert.equal(d.img.tag, 'canvas');
    const want = Math.round(d.w * 2);
    assert.ok(d.img.width >= want && d.img.width < 2 * want, `copy ${d.img.width}px for ${want}px`);
  }
  const k = 2;
  assert.deepEqual(off.ctx.drawn[0].matrix, [k, 0, 0, k, -(125 - m) * k, -(399 - m) * k]);
  assert.deepEqual([off.ctx.drawn[0].x, off.ctx.drawn[0].y, off.ctx.drawn[0].w, off.ctx.drawn[0].h], [95, 300, 200, 240]);
  assert.ok(gl.calls.some((c) => c[0] === 'texImage2D' && c.at(-1) === off), 'the patch is uploaded');

  const made = p.canvases.length;
  g.update(photos);
  assert.equal(gl.draws(), 2, 'one draw per report');
  assert.equal(gl.passes(), 6, 'blur across, blur down, then the glass');
  // the two blur passes draw into textures, the glass onto the canvas
  const fbs = gl.calls.filter((c) => c[0] === 'bindFramebuffer').slice(-3).map((c) => c[2]);
  assert.ok(fbs[0] && fbs[1] && fbs[0] !== fbs[1] && fbs[2] === null);
  assert.equal(p.canvases.length, made, 'shrunk copies are reused');
});

test('resizing redraws the last report; image loads redraw too; nothing draws before a report', () => {
  const p = fakeGlassPage();
  const g = initGlass({ button: p.button, section: p.section, win: p.win });
  const gl = p.glassCanvas().gl;
  p.win.fire('resize');
  assert.equal(gl.draws(), 0, 'no report yet, nothing to draw');
  const late = photo(195, 420, 200, 240, 4, { complete: false });
  g.update([...PHOTOS(), late]);
  const off = patchCanvas(p);
  assert.ok(!off.ctx.drawn.some((d) => origin(d.img) === late.img), 'a photo still loading is skipped');
  // the late photo arrives
  late.img.complete = true;
  late.img.naturalWidth = 1000;
  late.img.dispatch('load');
  assert.equal(gl.draws(), 2);
  assert.ok(off.ctx.drawn.some((d) => origin(d.img) === late.img));
  // rotate: the button moves
  p.button.getBoundingClientRect = () => ({ left: 352, top: 172, width: 140, height: 46 });
  p.section.getBoundingClientRect = () => ({ left: 0, top: 0, width: 844, height: 390 });
  p.win.fire('resize');
  assert.equal(gl.draws(), 3);
  assert.deepEqual(gl.calls.filter((c) => c[0] === 'uniform2f' && c[1] === 'u_margin').length, 2, 're-measured');
  // the last report is redrawn around the button's new place
  const m = PATCH_MARGIN_PX;
  assert.deepEqual(off.ctx.matrix, [2, 0, 0, 2, -(352 - m) * 2, -(172 - m) * 2]);
  g.destroy();
});

test('if any step fails, the button keeps the CSS glass: no running class and no canvas left', () => {
  for (const failAt of ['webgl', '2d', 'createShader', 'compile', 'link', 'upload', 'framebuffer']) {
    const p = fakeGlassPage({ failAt });
    const g = initGlass({ button: p.button, section: p.section, win: p.win });
    g.update(PHOTOS());
    g.update(PHOTOS());
    assert.equal(p.button.classList.contains(GLASS_CLASS), false, failAt);
    assert.equal(p.glassCanvas(), undefined, `${failAt}: canvas removed`);
    assert.equal(p.winListeners.resize?.size || 0, 0, `${failAt}: listeners removed`);
  }
});

test('losing the graphics context during the intro falls back to the CSS glass', () => {
  const p = fakeGlassPage();
  const g = initGlass({ button: p.button, section: p.section, win: p.win });
  const canvas = p.glassCanvas();
  g.update(PHOTOS());
  assert.equal(p.button.classList.contains(GLASS_CLASS), true);
  canvas.gl.lose();
  const ev = canvas.dispatch('webglcontextlost');
  assert.equal(ev.prevented, true);
  assert.equal(p.button.classList.contains(GLASS_CLASS), false);
  assert.equal(p.glassCanvas(), undefined);
  g.update(PHOTOS()); // ignored
  assert.equal(canvas.gl.draws(), 1);
  // lost without the event reaching us first: noticed at the next draw
  const p2 = fakeGlassPage();
  const g2 = initGlass({ button: p2.button, section: p2.section, win: p2.win });
  g2.update(PHOTOS());
  p2.glassCanvas().gl.lose();
  g2.update(PHOTOS());
  assert.equal(p2.button.classList.contains(GLASS_CLASS), false);
});

test('?glass=css and reduced transparency skip the effect entirely', () => {
  for (const opts of [{ search: '?glass=css' }, { reduceTransparency: true }]) {
    const p = fakeGlassPage(opts);
    const g = initGlass({ button: p.button, section: p.section, win: p.win });
    assert.equal(g.active, false);
    g.update(PHOTOS());
    assert.equal(p.canvases.length, 0, 'no canvas made');
    assert.equal(p.button.classList.contains(GLASS_CLASS), false);
  }
  assert.equal(initGlass({ button: null, section: {}, win: {} }).active, false);
});

test('destroy() removes the canvas, the class and the listeners, and releases the context', () => {
  const p = fakeGlassPage();
  const g = initGlass({ button: p.button, section: p.section, win: p.win });
  const gl = p.glassCanvas().gl;
  const loading = photo(195, 420, 200, 240, 4, { complete: false });
  g.update([...PHOTOS(), loading]);
  g.destroy();
  assert.equal(p.glassCanvas(), undefined);
  assert.equal(p.button.classList.contains(GLASS_CLASS), false);
  assert.equal(p.winListeners.resize.size, 0);
  assert.equal(loading.img.listeners.load.size, 0);
  assert.equal(gl.released, true);
  g.update(PHOTOS());
  p.win.fire('resize');
  assert.equal(gl.draws(), 1, 'nothing more drawn');
  g.destroy(); // twice is fine
});
