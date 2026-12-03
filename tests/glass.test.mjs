import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  glassPatch, photosUnder, wantsGlass, glassScale, buttonBox, initGlass, heartFit, heartDistance, heartPath, rgb,
  rippleAt, ARRIVAL_RIPPLE, IDLE_RIPPLE, GLASS_CLASS, RIPPLE_CLASS, RIPPLE_MS, CANVAS_PAD_PX, MAX_SCALE, PATCH_MARGIN_PX, BEND_PX, BLUR_PX, WRAP_PX,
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

// ---------- the heart ----------

// Points along the heart's SVG path (M, L and circular A commands only, as heartPath writes them).
function pathPoints(d, steps = 40) {
  const out = [];
  const cmds = d.match(/[MLAZ][^MLAZ]*/g);
  let cur = null;
  for (const c of cmds) {
    const n = (c.slice(1).match(/-?[\d.]+/g) || []).map(Number);
    if (c[0] === 'M') { cur = n; out.push(cur); }
    if (c[0] === 'L') {
      for (let i = 1; i <= steps; i++) out.push([cur[0] + ((n[0] - cur[0]) * i) / steps, cur[1] + ((n[1] - cur[1]) * i) / steps]);
      cur = n;
    }
    if (c[0] === 'A') {
      const [r, , , large, sweep, x, y] = n;
      // centre of a circular arc from cur to (x, y), clockwise on screen (sweep 1), small arc
      assert.equal(sweep, 1); assert.equal(large, 0);
      const mx = (cur[0] + x) / 2, my = (cur[1] + y) / 2;
      const half = Math.hypot(x - cur[0], y - cur[1]) / 2;
      const h = Math.sqrt(Math.max(0, r * r - half * half));
      const ux = (x - cur[0]) / (2 * half), uy = (y - cur[1]) / (2 * half);
      const cx = mx - uy * h, cy = my + ux * h; // clockwise on screen: centre to the right of the chord
      let a0 = Math.atan2(cur[1] - cy, cur[0] - cx), a1 = Math.atan2(y - cy, x - cx);
      if (a1 < a0) a1 += 2 * Math.PI;
      for (let i = 1; i <= steps; i++) { const a = a0 + ((a1 - a0) * i) / steps; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
      cur = [x, y];
    }
  }
  return out;
}

test('the heart\'s SVG path runs along the outline the shader draws', () => {
  for (const [w, h] of [[132, 120], [200, 100], [80, 120]]) {
    const fit = heartFit(w, h);
    const pts = pathPoints(heartPath(w, h));
    assert.ok(pts.length > 100);
    for (const [x, y] of pts) assert.ok(Math.abs(heartDistance(x, y, fit)) < 0.1, `${w}×${h}: (${x.toFixed(1)}, ${y.toFixed(1)}) is ${heartDistance(x, y, fit).toFixed(3)}px off`);
  }
});

test('the heart fits its box, 1px in, centred, with a dip at the top and a rounded tip', () => {
  const [w, h] = [132, 120];
  const fit = heartFit(w, h);
  let minX = w, maxX = 0, minY = h, maxY = 0;
  for (let x = 0; x <= w; x += 0.25) {
    for (let y = 0; y <= h; y += 0.25) {
      if (heartDistance(x, y, fit) < 0) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    }
  }
  assert.ok(minX >= 1 && maxX <= w - 1 && minY >= 1 && maxY <= h - 1, 'inside the box');
  assert.ok(Math.abs((minX + maxX) / 2 - w / 2) < 0.5 && Math.abs((minY + maxY) / 2 - h / 2) < 0.5, 'centred');
  assert.ok(maxX - minX > w - 4 || maxY - minY > h - 4, 'fills the box one way');
  // the dip: the middle of the top is outside, below it inside; the lobes reach higher
  const top = (x) => { for (let y = 0; y < h; y += 0.25) if (heartDistance(x, y, fit) < 0) return y; return h; };
  assert.ok(top(w / 2) - top(w / 2 - 0.22 * w) > 3, 'a dip between the lobes');
  // the tip is rounded: the bottom row of the heart is several px wide
  let bottomWidth = 0;
  for (let x = 0; x <= w; x += 0.25) if (heartDistance(x, maxY - 1, fit) < 0) bottomWidth += 0.25;
  assert.ok(bottomWidth > 4, `tip ${bottomWidth}px wide 1px up`);
  assert.ok(heartDistance(w / 2, h / 2, fit) < -30, 'the middle is well inside');
  assert.ok(heartDistance(1, h - 1, fit) > 20 && heartDistance(w - 1, h - 1, fit) > 20, 'bottom corners are outside');
});

test('the distance the glass bends by is exact everywhere, inside and out', () => {
  // the rim's bending and the wrapped colours rely on it, deep inside the heart too
  const [w, h] = [116, 108];
  const fit = heartFit(w, h);
  const outline = pathPoints(heartPath(w, h), 1);
  const nearest = (x, y) => Math.min(...outline.map(([ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length];
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - ax - t * dx, y - ay - t * dy);
  }));
  for (let y = 0; y <= h; y += 3) {
    for (let x = 0; x <= w; x += 3) {
      const d = heartDistance(x, y, fit);
      assert.ok(Math.abs(Math.abs(d) - nearest(x, y)) < 0.15, `(${x}, ${y}): ${d.toFixed(2)} vs ${nearest(x, y).toFixed(2)}`);
    }
  }
});

test('every copy of the heart in base.css is heartPath() for the button\'s size, and the button is named "Enter"', () => {
  const css = readFileSync(new URL('../site/css/base.css', import.meta.url), 'utf8');
  const rule = css.match(/\.intro-enter\{([^}]*)\}/)[1];
  const w = Number(rule.match(/width:(\d+)px/)[1]);
  const h = Number(rule.match(/height:(\d+)px/)[1]);
  const want = heartPath(w, h);
  const copies = [...css.matchAll(/path\('([^']+)'\)|[^i]d='([^']+)'/g)].map((m) => m[1] || m[2]);
  assert.ok(copies.length >= 4, 'clip, rim glint, focus ring and shadow');
  for (const c of copies) assert.equal(c, want);
  // the SVG pictures are drawn for the same box
  for (const v of css.matchAll(/viewBox='([^']+)'/g)) assert.equal(v[1], `0 0 ${w} ${h}`);
  // the shadow behind it is the same size
  const shadow = css.match(/\.intro-heart::before\{([^}]*)\}/)[1];
  assert.match(shadow, new RegExp(`width:${w}px; height:${h}px`));
  const html = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  assert.match(html, /<div class="intro-heart"><button class="intro-enter" type="button" aria-label="Enter"><\/button><\/div>/, 'no visible text, named Enter');
  const canvasRule = css.match(/\.intro-enter-glass\{([^}]*)\}/)[1];
  assert.match(canvasRule, new RegExp(`left:-${CANVAS_PAD_PX}px; top:-${CANVAS_PAD_PX}px`));
  assert.match(canvasRule, new RegExp(`width:calc\\(100% \\+ ${2 * CANVAS_PAD_PX}px\\)`));
});

test('hex colours convert for the shader', () => {
  assert.deepEqual(rgb('#FF0080'), [1, 0, 128 / 255]);
  assert.deepEqual(rgb('000000'), [0, 0, 0]);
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
  assert.ok(canvas, 'a canvas beside the button');
  assert.equal(p.heart.children[0], canvas, 'behind the button');
  assert.equal(canvas.attrs['aria-hidden'], 'true');
  assert.equal(p.button.classList.contains(GLASS_CLASS), false, 'not before the first draw');
  const gl = canvas.gl;
  assert.equal(gl.draws(), 0, 'nothing drawn without a report');

  const photos = PHOTOS();
  g.update(photos);
  assert.equal(gl.draws(), 1);
  assert.equal(p.button.classList.contains(GLASS_CLASS), true);
  // capped at 2x on a 3x screen
  assert.equal(canvas.width, (140 + 2 * CANVAS_PAD_PX) * 2);
  assert.equal(canvas.height, (46 + 2 * CANVAS_PAD_PX) * 2);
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

// ---------- the arrival ripple ----------

test('the ripple starts small, overshoots, wobbles, and is exactly at rest by 2s', () => {
  assert.ok(rippleAt(0).scale < 0.5);
  const times = Array.from({ length: RIPPLE_MS / 10 }, (_, i) => i * 10);
  const peaks = times.filter((t, i) => i && rippleAt(t).scale > 1.05 && rippleAt(t).scale > rippleAt(t - 10).scale && rippleAt(t).scale >= rippleAt(t + 10).scale);
  assert.equal(peaks.length, 4, 'lub-dub, lub-dub');
  assert.ok(rippleAt(300).wobble > 1 && rippleAt(300).wave > 1);
  // never past the room the canvas has
  assert.ok(times.every((t) => rippleAt(t).wobble < CANVAS_PAD_PX));
  assert.ok(RIPPLE_MS <= 2000);
  // eases into rest, with no jump at the end
  const last = rippleAt(RIPPLE_MS - 10);
  assert.ok(Math.abs(last.scale - 1) < 0.001 && last.wobble < 0.02 && last.wave < 0.02, 'still at the end');
  for (const t of [RIPPLE_MS, 5000, Infinity]) {
    const r = rippleAt(t);
    assert.deepEqual([r.scale, r.wobble, r.wave, r.done], [1, 0, 0, true]);
  }
  assert.equal(rippleAt(300, { ...ARRIVAL_RIPPLE, strength: 0.5 }).wobble, rippleAt(300).wobble / 2);
});

test('the idle beat is one soft lub-dub in place, at rest by 1.2s', () => {
  const at = (t) => rippleAt(t, IDLE_RIPPLE);
  const times = Array.from({ length: IDLE_RIPPLE.ms / 5 }, (_, i) => i * 5);
  const peaks = times.filter((t, i) => i && at(t).scale > 1.02 && at(t).scale > at(t - 5).scale && at(t).scale >= at(t + 5).scale);
  assert.equal(peaks.length, 2, 'lub-dub');
  assert.ok(times.every((t) => at(t).scale >= 1), 'never shrinks or grows in again');
  const arrivalTimes = Array.from({ length: RIPPLE_MS / 5 }, (_, i) => i * 5);
  const most = (list, f, key) => Math.max(...list.map((t) => f(t)[key]));
  for (const key of ['wobble', 'wave']) assert.ok(most(times, at, key) <= most(arrivalTimes, rippleAt, key) * 0.6, `softer ${key}`);
  assert.ok(most(times, at, 'scale') - 1 <= (most(arrivalTimes, rippleAt, 'scale') - 1) * 0.6);
  assert.ok(IDLE_RIPPLE.ms <= 1200);
  assert.equal(at(IDLE_RIPPLE.ms).done, true);
  assert.equal(at(IDLE_RIPPLE.ms).scale, 1);
});

test('ripple(IDLE_RIPPLE) draws only until at rest and leaves the rim glint showing', () => {
  const p = fakeGlassPage();
  const g = initGlass({ button: p.button, section: p.section, win: p.win });
  g.update(PHOTOS());
  assert.equal(g.ripple(IDLE_RIPPLE), true);
  assert.equal(p.heart.classList.contains(RIPPLE_CLASS), false);
  assert.equal(p.heart.style.transform, 'scale(1.0000)');
  let frames = 0;
  while (p.step(1000 + frames * 100)) frames += 1;
  assert.equal(frames, IDLE_RIPPLE.ms / 100 + 1);
  assert.equal(p.heart.style.transform, '');
});

test('ripple() redraws every frame until at rest, then stops', () => {
  const p = fakeGlassPage();
  const g = initGlass({ button: p.button, section: p.section, win: p.win });
  assert.equal(g.ripple(), false, 'nothing to ripple before the first draw');
  g.update(PHOTOS());
  const gl = p.glassCanvas().gl;
  assert.equal(g.ripple(), true);
  assert.equal(p.heart.classList.contains(RIPPLE_CLASS), true);
  assert.match(p.heart.style.transform, /^scale\(0\./, 'starts small');
  let frames = 0;
  while (p.step(1000 + frames * 100)) frames += 1;
  assert.equal(frames, RIPPLE_MS / 100 + 1);
  assert.equal(gl.draws(), 2 + frames, 'the first report, the start, and one per frame');
  assert.equal(p.heart.style.transform, '');
  assert.equal(p.heart.classList.contains(RIPPLE_CLASS), false);
  assert.equal(gl.calls.filter((c) => c[1] === 'u_wobble').at(-1)[2], 0, 'the last drawing is the resting heart');
});

test('while the photos move during a ripple, the heart is drawn once a frame', () => {
  const p = fakeGlassPage();
  const g = initGlass({ button: p.button, section: p.section, win: p.win });
  g.update(PHOTOS());
  const gl = p.glassCanvas().gl;
  g.ripple(IDLE_RIPPLE);
  const before = gl.draws();
  for (let i = 0; i < 5; i++) {
    g.update(PHOTOS());
    p.step(1000 + i * 16);
  }
  assert.equal(gl.draws(), before + 5, 'only the photo reports draw');
  assert.notEqual(p.heart.style.transform, 'scale(1.0000)', 'the beat carries on');
  // the photos stop: the ripple draws again
  p.step(1096);
  assert.equal(gl.draws(), before + 6);
  g.destroy();
});

test('destroy() and a lost context stop the ripple', () => {
  for (const stop of [(p, g) => g.destroy(), (p) => p.glassCanvas().dispatch('webglcontextlost')]) {
    const p = fakeGlassPage();
    const g = initGlass({ button: p.button, section: p.section, win: p.win });
    g.update(PHOTOS());
    g.ripple();
    stop(p, g);
    assert.equal(p.step(100), false, 'no frame left');
    assert.equal(p.heart.style.transform, '');
    assert.equal(p.heart.classList.contains(RIPPLE_CLASS), false);
    assert.equal(g.ripple(), false);
  }
});
