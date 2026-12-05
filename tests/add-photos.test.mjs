import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  addToPhotoList, BACKDROP, cutoutPolaroid, listedPhotos, nextNumber, planPhotos, setStackList, STACK_FORMATS, stackOrder,
} from '../scripts/polaroid-cutout.mjs';

// A made-up scan: backdrop, a print with a darker rim, and a shadow below it.
function scan({ w = 666, h = 1000, left = 36, top = 36, backdrop = BACKDROP } = {}) {
  const rgb = Buffer.alloc(w * h * 3, backdrop);
  const fill = (x0, y0, x1, y1, v) => {
    for (let y = y0; y < y1; y++) rgb.fill(v, (y * w + x0) * 3, (y * w + x1) * 3);
  };
  const x1 = w - left, y1 = h - top;
  fill(left, y1, x1, y1 + 4, 190); // shadow under the print
  fill(left, top, x1, y1, 210); // rim
  fill(left + 1, top + 1, x1 - 1, y1 - 1, 228); // card
  return { rgb, w, h };
}
const pixel = (rgba, w, x, y) => [...rgba.subarray((y * w + x) * 4, (y * w + x) * 4 + 4)];

test('the print stays solid, the backdrop goes, and the shadow turns see-through', () => {
  const { rgb, w, h } = scan();
  const { rgba, format } = cutoutPolaroid(rgb, w, h);
  assert.equal(format, 'mini');
  assert.deepEqual(pixel(rgba, w, w / 2, h / 2), [228, 228, 228, 255]);
  assert.equal(pixel(rgba, w, 2, 2)[3], 0, 'corner of the file');
  assert.equal(pixel(rgba, w, 10, h / 2)[3], 0, 'margin beside the print');
  assert.ok(pixel(rgba, w, 36, 36)[3] < 64, 'the square corner is rounded off');
  const [r, g, b, a] = pixel(rgba, w, w / 2, h - 34); // 2px into the shadow
  assert.deepEqual([r, g, b], [0, 0, 0]);
  assert.ok(a > 20 && a < 120, `shadow alpha ${a}`);
});

test('square and wide prints are recognised', () => {
  const square = scan({ w: 827, left: 22, top: 20 });
  assert.equal(cutoutPolaroid(square.rgb, square.w, square.h).format, 'square');
  const wide = scan({ w: 1000, h: 808, left: 31, top: 30 });
  assert.equal(cutoutPolaroid(wide.rgb, wide.w, wide.h).format, 'wide');
});

test('a picture on another background, or of another shape, is refused', () => {
  const dark = scan({ backdrop: 40 });
  assert.throws(() => cutoutPolaroid(dark.rgb, dark.w, dark.h), /light grey/);
  const odd = scan({ w: 400 });
  assert.throws(() => cutoutPolaroid(odd.rgb, odd.w, odd.h), /isn't an upright Instax/);
});

test('only new or deleted photos are prepared, and numbers are kept', () => {
  const record = [{ n: '01', source: 'a.jpg', hash: 'A' }, { n: '02', source: 'b.jpg', hash: 'B' }];
  const sources = [{ name: 'IMG_10.jpg', hash: 'D' }, { name: 'IMG_9.jpg', hash: 'C' }, { name: 'a.jpg', hash: 'A' }, { name: 'b.jpg', hash: 'B' }];
  const { todo, problems } = planPhotos(sources, record, (n) => n !== '02');
  assert.deepEqual(todo, [
    { name: 'b.jpg', hash: 'B', n: '02' }, // its web copy was deleted
    { name: 'IMG_9.jpg', hash: 'C', n: null },
    { name: 'IMG_10.jpg', hash: 'D', n: null },
  ]);
  assert.deepEqual(problems, []);
});

test('a changed original is only replaced once its web copy is deleted; repeats are skipped', () => {
  const record = [{ n: '01', source: 'a.jpg', hash: 'A' }];
  const changed = [{ name: 'a.jpg', hash: 'Z' }];
  assert.match(planPhotos(changed, record, () => true).problems[0], /changed since it became photo 01/);
  assert.deepEqual(planPhotos(changed, record, () => false).todo, [{ name: 'a.jpg', hash: 'Z', n: '01' }]);
  const twice = planPhotos([{ name: 'x.jpg', hash: 'X' }, { name: 'y.jpg', hash: 'X' }], record, () => true);
  assert.equal(twice.todo.length, 1);
  assert.match(twice.problems[0], /same picture/);
});

test('new photos are numbered after the highest one and appended to the list', () => {
  assert.equal(nextNumber([]), '01');
  assert.equal(nextNumber(['01', '23', '07']), '24');
  assert.equal(nextNumber(['99']), '100');
  const config = readFileSync(new URL('../site/js/config.js', import.meta.url), 'utf8');
  const before = listedPhotos(config);
  const next = addToPhotoList(config, ['./img/photo-field/900.webp', before[0]]);
  assert.deepEqual(listedPhotos(next), [...before, './img/photo-field/900.webp']);
  assert.equal(addToPhotoList(config, [before[0]]), config);
});

test('a mini lying sideways is accepted for the stack but not for the wall', () => {
  const { rgb, w, h } = scan({ w: 1000, h: 665 });
  assert.equal(cutoutPolaroid(rgb, w, h, STACK_FORMATS).format, 'sideways mini');
  assert.throws(() => cutoutPolaroid(rgb, w, h), /isn't an upright Instax/);
  const wide = scan({ w: 1000, h: 808, left: 31, top: 30 });
  assert.equal(cutoutPolaroid(wide.rgb, wide.w, wide.h, STACK_FORMATS).format, 'wide');
  const odd = scan({ w: 400 });
  assert.throws(() => cutoutPolaroid(odd.rgb, odd.w, odd.h, STACK_FORMATS), /upright or sideways/);
});

test('the stack follows the file names, numbers counted as numbers', () => {
  assert.deepEqual(stackOrder(['10.jpg', '2.JPG', '.DS_Store', 'notes.txt', '1.heic']), ['1.heic', '2.JPG', '10.jpg']);
});

test('the stack list is replaced whole, leaving the rest of the config alone', () => {
  const config = readFileSync(new URL('../site/js/config.js', import.meta.url), 'utf8');
  const paths = ['./img/stack/01.webp', './img/stack/02.webp', './img/stack/03.webp'];
  const next = setStackList(config, paths);
  assert.ok(next.includes("stackPhotos: [\n    './img/stack/01.webp', './img/stack/02.webp',\n    './img/stack/03.webp',\n  ],"));
  assert.deepEqual(listedPhotos(next), listedPhotos(config));
  assert.equal(setStackList(next, paths), next);
  assert.throws(() => setStackList('export const config = {};', paths), /stackPhotos was not found/);
});
