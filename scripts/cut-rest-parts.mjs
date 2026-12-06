// Splits lettering out of two flat pictures so it can float in on its own: the venue heading and "See you there!"
// (with its two hearts) from the lower picture, and "Big plans are" / "in the works..." from the Big plans picture.
// Reads the untouched originals in source-media/*-original/ and writes the picture with those parts blanked to its
// background, plus one jpg per part (site/img/<picture>-<part>.jpg), each cut from exactly the rectangle it came from
// so it drops back in the same place. The page puts them back with the percentages this prints.
// Needs macOS sips for the JPEG <-> PNG step. Run: node scripts/cut-rest-parts.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { decode, encode } from './png.mjs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dir = mkdtempSync(`${tmpdir()}/rest-`);
const sips = (...a) => execFileSync('sips', a, { stdio: 'ignore' });

// [picture name, original, [part name, first row, last row]...]: each part is the ink found between those rows.
const PICTURES = [
  ['invite-rest', 'rest-original', [['venue', 0, 400], ['seeyou', 1800, 2500]]],
  ['invite-bigplans', 'bigplans-original', [['top', 0, 372], ['bottom', 1180, 1400]]],
];

for (const [name, folder, parts] of PICTURES) {
  sips('-s', 'format', 'png', `${root}source-media/${folder}/${name}.jpg`, '--out', `${dir}/in.png`);
  const { w, h, rgba } = decode(readFileSync(`${dir}/in.png`));
  const bg = [rgba[0], rgba[1], rgba[2], 255];
  const inked = (x, y) => { const i = (y * w + x) * 4; return Math.abs(rgba[i] - bg[0]) + Math.abs(rgba[i + 1] - bg[1]) + Math.abs(rgba[i + 2] - bg[2]) > 60; };
  // Bounding box of the ink between two rows, plus a margin for the JPEG's soft edges.
  const box = (y0, y1, pad = 12) => {
    let x0 = w, x1 = -1, ya = h, yb = -1;
    for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) if (inked(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); ya = Math.min(ya, y); yb = Math.max(yb, y); }
    if (x1 < 0) throw new Error(`nothing inked between rows ${y0} and ${y1}`);
    x0 = Math.max(0, x0 - pad); ya = Math.max(0, ya - pad); x1 = Math.min(w - 1, x1 + pad); yb = Math.min(h - 1, yb + pad);
    return [x0, ya, x1 - x0 + 1, yb - ya + 1];
  };
  const base = Buffer.from(rgba);
  for (const [part, r0, r1] of parts) {
    const [x0, y0, pw, ph] = box(r0, r1);
    const cut = Buffer.alloc(pw * ph * 4);
    for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
      const from = ((y0 + y) * w + x0 + x) * 4;
      rgba.copy(cut, (y * pw + x) * 4, from, from + 4);
      Buffer.from(bg).copy(base, from);
    }
    writeFileSync(`${dir}/${part}.png`, encode(pw, ph, cut));
    sips('-s', 'format', 'jpeg', '-s', 'formatOptions', '92', `${dir}/${part}.png`, '--out', `${root}site/img/${name}-${part}.jpg`);
    console.log(name, part, [x0, y0, pw, ph], `left:${(x0 / w * 100).toFixed(3)}% top:${(y0 / h * 100).toFixed(3)}% width:${(pw / w * 100).toFixed(3)}%`);
  }
  writeFileSync(`${dir}/base.png`, encode(w, h, base));
  sips('-s', 'format', 'jpeg', '-s', 'formatOptions', '92', `${dir}/base.png`, '--out', `${root}site/img/${name}.jpg`);
}
