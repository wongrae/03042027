// Cuts the spiral artwork (site/img/spiral.png) into its letters and "o"s, in the order they are
// written, and saves their boxes to site/js/spiral-data.js. Run it again if the artwork changes:
//   node scripts/cut-spiral.mjs            (FFMPEG=/path/to/ffmpeg if ffmpeg isn't on the PATH)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const path = (p) => fileURLToPath(new URL(p, import.meta.url));
const png = path('../site/img/spiral.png');
const out = path('../site/js/spiral-data.js');

// sizes for an artwork 735 px wide; they grow with the artwork
const SMALL = 18; // pixels: anything smaller is a dot, apostrophe or broken stroke
const JOIN_PX = 14; // ...which joins the nearest letter this close
const SOLID = 70; // alpha above which a pixel is ink
const EDGE = 0; // pixels added round each box
const TURN_COST = 1.1; // how strongly the walk prefers to keep its direction

/** Connected blobs of ink in an RGBA image. */
function blobs(data, W, H) {
  const ink = (i) => data[i * 4 + 3] > SOLID && data[i * 4 + 1] < 200;
  const seen = new Uint8Array(W * H);
  const found = [];
  for (let s = 0; s < W * H; s++) {
    if (seen[s] || !ink(s)) continue;
    const stack = [s];
    const box = { x0: W, y0: H, x1: 0, y1: 0, n: 0 };
    seen[s] = 1;
    while (stack.length) {
      const p = stack.pop();
      const x = p % W;
      const y = (p / W) | 0;
      Object.assign(box, { x0: Math.min(box.x0, x), x1: Math.max(box.x1, x), y0: Math.min(box.y0, y), y1: Math.max(box.y1, y), n: box.n + 1 });
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          const n = ny * W + nx;
          if (nx >= 0 && ny >= 0 && nx < W && ny < H && !seen[n] && ink(n)) { seen[n] = 1; stack.push(n); }
        }
      }
    }
    found.push(box);
  }
  return found;
}

const centre = (b) => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
const gap = (a, b) => Math.hypot(centre(a)[0] - centre(b)[0], centre(a)[1] - centre(b)[1]);

/** Whole letters: small marks joined to their neighbours, stray specks dropped. */
function letters(found, k) {
  const big = found.filter((b) => b.n >= SMALL * k * k);
  for (const t of found.filter((b) => b.n < SMALL * k * k)) {
    const to = big.reduce((a, b) => (gap(t, b) < gap(t, a) ? b : a));
    if (gap(t, to) > JOIN_PX * k) continue;
    Object.assign(to, { x0: Math.min(to.x0, t.x0), x1: Math.max(to.x1, t.x1), y0: Math.min(to.y0, t.y0), y1: Math.max(to.y1, t.y1) });
  }
  return big;
}

/** Writing order: from the sentence's first letter, always on to the next one along the line. */
function walk(all, height) {
  let at = all.filter((b) => b.y0 < height * 0.12).reduce((a, b) => (b.x0 < a.x0 ? b : a));
  const left = new Set(all);
  left.delete(at);
  const order = [at];
  let dir = [1, 0];
  while (left.size) {
    let best;
    let bestCost = Infinity;
    for (const b of left) {
      const dx = centre(b)[0] - centre(at)[0];
      const dy = centre(b)[1] - centre(at)[1];
      const r = Math.hypot(dx, dy) || 1;
      const cost = r * (1 + TURN_COST * (1 - (dx * dir[0] + dy * dir[1]) / r));
      if (cost < bestCost) { bestCost = cost; best = b; }
    }
    const r = gap(at, best) || 1;
    const mix = [0, 1].map((k) => dir[k] * 0.4 + ((centre(best)[k] - centre(at)[k]) / r) * 0.6);
    const m = Math.hypot(...mix) || 1;
    dir = [mix[0] / m, mix[1] / m];
    at = best;
    left.delete(at);
    order.push(at);
  }
  return order;
}

const header = readFileSync(png);
const width = header.readUInt32BE(16);
const height = header.readUInt32BE(20);
const data = execFileSync(process.env.FFMPEG || 'ffmpeg', ['-v', 'error', '-i', png, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1 << 28 });
const pieces = walk(letters(blobs(data, width, height), width / 735), height).map((b) => [b.x0 - EDGE, b.y0 - EDGE, b.x1 - b.x0 + 1 + EDGE * 2, b.y1 - b.y0 + 1 + EDGE * 2]);

writeFileSync(out, `// Made by scripts/cut-spiral.mjs from site/img/spiral.png: don't edit by hand.
// pieces: [x, y, width, height] in the artwork's pixels, in writing order.
export const SPIRAL = {
  width: ${width},
  height: ${height},
  pieces: [
${pieces.map((p) => `    [${p.join(', ')}],`).join('\n')}
  ],
};
`);
console.log(`${pieces.length} pieces written to site/js/spiral-data.js`);
