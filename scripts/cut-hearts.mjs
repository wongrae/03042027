// Splits site/img/invite-hearts.png (the two hearts) into the woman on the left (invite-heart-she.png) and the
// man on the right (invite-heart-he.png) so they can move on their own. The gap between them is empty, so
// the cut is a straight vertical line. Run: node scripts/cut-hearts.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { decode, encode } from './png.mjs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
export const CUT = 210; // pixel column where the woman ends and the man begins

const { w, h, rgba } = decode(readFileSync(`${root}site/img/invite-hearts.png`));
const slice = (x0, x1) => {
  const out = Buffer.alloc((x1 - x0) * h * 4);
  for (let y = 0; y < h; y++) rgba.copy(out, y * (x1 - x0) * 4, (y * w + x0) * 4, (y * w + x1) * 4);
  return out;
};
// Make sure nothing is drawn on the cut itself.
for (let y = 0; y < h; y++) if (rgba[(y * w + CUT) * 4 + 3] || rgba[(y * w + CUT - 1) * 4 + 3]) console.warn(`ink on the cut at row ${y}`);
writeFileSync(`${root}site/img/invite-heart-she.png`, encode(CUT, h, slice(0, CUT)));
writeFileSync(`${root}site/img/invite-heart-he.png`, encode(w - CUT, h, slice(CUT, w)));
console.log(`she ${CUT}x${h}, he ${w - CUT}x${h}`);
