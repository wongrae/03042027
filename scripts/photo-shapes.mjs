// Writes site/js/photo-shapes.js: the shape (height / width) of every photo on the
// intro's wall, so the wall can lay itself out before any photo has downloaded.
// `npm run photos` runs this after adding photos; run it by hand with
//   npm run shapes
// if photos in site/img/photo-field/ are changed some other way.
// tests/photo-shapes.test.mjs fails if the file is out of step with the photos.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
export const PHOTO_DIR = at('site/img/photo-field');
export const SHAPES_FILE = at('site/js/photo-shapes.js');

/** Width and height in px of a WebP file's picture, from its header; null if it isn't a WebP. */
export function webpSize(buf) {
  if (buf.length < 30 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') return null;
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8X') {
    // canvas size, each stored as (size - 1) in 24 bits
    return { w: buf.readUIntLE(24, 3) + 1, h: buf.readUIntLE(27, 3) + 1 };
  }
  if (chunk === 'VP8 ') {
    // lossy: after the 3-byte frame tag and the 9d 01 2a start code, 14-bit width and height
    if (buf[23] !== 0x9d || buf[24] !== 0x01 || buf[25] !== 0x2a) return null;
    return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === 'VP8L') {
    // lossless: after the 0x2f signature, 14 bits of (width - 1) then 14 bits of (height - 1)
    if (buf[20] !== 0x2f) return null;
    const bits = buf.readUInt32LE(21);
    return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
  }
  return null;
}

/** Height / width, rounded to 4 decimals (plenty for laying out a photo). */
export const shapeOf = ({ w, h }) => Math.round((h / w) * 1e4) / 1e4;

/** { './img/photo-field/NN.webp': height / width } for every WebP photo in the folder. */
export function readShapes(dir = PHOTO_DIR) {
  const shapes = {};
  for (const name of readdirSync(dir).filter((f) => f.endsWith('.webp')).sort()) {
    const size = webpSize(readFileSync(join(dir, name)));
    if (size) shapes[`./img/photo-field/${name}`] = shapeOf(size);
  }
  return shapes;
}

/** The source of site/js/photo-shapes.js for these shapes. */
export function shapesSource(shapes) {
  const lines = Object.entries(shapes).map(([src, a]) => `  ${JSON.stringify(src)}: ${a},`);
  return `// Made by scripts/photo-shapes.mjs (npm run shapes): do not edit by hand.
// The shape (height / width) of each photo on the intro's wall, so the wall can be
// laid out before the photos have downloaded.
export const photoShapes = {
${lines.join('\n')}
};
`;
}

export function writeShapes() {
  const shapes = readShapes();
  writeFileSync(SHAPES_FILE, shapesSource(shapes));
  return Object.keys(shapes).length;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log(`Wrote the shapes of ${writeShapes()} photo(s) to site/js/photo-shapes.js.`);
}
