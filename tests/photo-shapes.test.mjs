import { test } from 'node:test';
import assert from 'node:assert/strict';
import { webpSize, readShapes, shapeOf } from '../scripts/photo-shapes.mjs';
import { photoShapes } from '../site/js/photo-shapes.js';
import { config } from '../site/js/config.js';
import { photoLayout } from '../site/js/photo-layout.js';
import { handLayoutPhotos } from '../site/js/photo-field.js';

test('photo-shapes.js matches the photos on disk (run `npm run shapes` if this fails)', () => {
  assert.deepEqual(photoShapes, readShapes());
});

test('every photo on the wall has a known shape, so the wall never waits to read one', () => {
  for (const src of [...config.photoField, ...handLayoutPhotos(photoLayout)]) {
    assert.ok(photoShapes[src] > 0, `${src} has no shape in photo-shapes.js`);
  }
});

test('webpSize reads the extended, lossy and lossless headers, and rejects anything else', () => {
  const riff = (chunk, body) => {
    const b = Buffer.alloc(40);
    b.write('RIFF', 0, 'ascii');
    b.write('WEBP', 8, 'ascii');
    b.write(chunk, 12, 'ascii');
    body(b);
    return b;
  };
  const vp8x = riff('VP8X', (b) => { b.writeUIntLE(999, 24, 3); b.writeUIntLE(1499, 27, 3); });
  assert.deepEqual(webpSize(vp8x), { w: 1000, h: 1500 });
  const lossy = riff('VP8 ', (b) => { b[23] = 0x9d; b[24] = 0x01; b[25] = 0x2a; b.writeUInt16LE(640, 26); b.writeUInt16LE(480, 28); });
  assert.deepEqual(webpSize(lossy), { w: 640, h: 480 });
  const lossless = riff('VP8L', (b) => { b[20] = 0x2f; b.writeUInt32LE((799) | (599 << 14), 21); });
  assert.deepEqual(webpSize(lossless), { w: 800, h: 600 });
  assert.equal(webpSize(Buffer.from('not a webp file at all, really not')), null);
  assert.equal(shapeOf({ w: 3, h: 2 }), 0.6667);
});
