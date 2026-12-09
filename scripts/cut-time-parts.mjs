// Splits the small moving parts out of the three timeline pictures (originals: invite-time-N.png):
// the disco ball, the six dancers, the ribbon end of the table and the two free hands. Reads the untouched originals in
// source-media/time-originals/ and writes, for each picture, the picture with those parts erased
// (invite-time-N-base.png) plus one transparent cut-out per part (invite-time-N-<part>.png), which keep
// their place by being the same size as the rectangle they came from. Run: node scripts/cut-time-parts.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { decode, encode } from './png.mjs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

// [x, y, w, h] in each picture's own pixels
export const PARTS = {
  1: { ball: [745, 0, 43, 43], 'dancer-1': [586, 35, 40, 93], 'dancer-2': [636, 35, 47, 93], 'dancer-3': [705, 35, 61, 93], 'dancer-4': [776, 35, 63, 93], 'dancer-5': [861, 35, 41, 93], 'dancer-6': [902, 35, 62, 93] }, // the six dancers, left to right
  2: { ribbon: [150, 0, 83, 34] },
  3: { 'hand-a': [570, 170, 37, 38], 'hand-b': [738, 184, 50, 24] },
};

// The lettering in picture 1 first read "DOOR OPENS". This moves the final S to just after DOOR and slides OPEN
// along (the same letters, so the line keeps its width): "DOORS OPEN". Columns are those of the original art.
function doorsOpen(rgba, w) {
  const y0 = 80, y1 = 121; // the second line
  const grab = (x0, x1) => { const out = []; for (let y = y0; y < y1; y++) out.push(Buffer.from(rgba.subarray((y * w + x0) * 4, (y * w + x1 + 1) * 4))); return out; };
  const s = grab(296, 323), open = grab(165, 290);
  for (let y = y0; y < y1; y++) rgba.fill(0, (y * w + 140) * 4, (y * w + 340) * 4);
  s.forEach((row, i) => row.copy(rgba, ((y0 + i) * w + 145) * 4));
  open.forEach((row, i) => row.copy(rgba, ((y0 + i) * w + 198) * 4));
}

for (const [n, parts] of Object.entries(PARTS)) {
  const { w, h, rgba } = decode(readFileSync(`${root}source-media/time-originals/invite-time-${n}.png`));
  if (n === '1') doorsOpen(rgba, w);
  const base = Buffer.from(rgba);
  for (const [name, [x0, y0, pw, ph]] of Object.entries(parts)) {
    const cut = Buffer.alloc(pw * ph * 4);
    for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
      const from = ((y0 + y) * w + x0 + x) * 4;
      rgba.copy(cut, (y * pw + x) * 4, from, from + 4);
      base.fill(0, from, from + 4);
    }
    writeFileSync(`${root}site/img/invite-time-${n}-${name}.png`, encode(pw, ph, cut));
  }
  writeFileSync(`${root}site/img/invite-time-${n}-base.png`, encode(w, h, base));
}
