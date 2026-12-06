// Splits the small moving parts out of the three timeline pictures (originals: invite-time-N.png):
// the disco ball, the two candle flames and the two free hands. Reads the untouched originals in
// source-media/time-originals/ and writes, for each picture, the picture with those parts erased
// (invite-time-N-base.png) plus one transparent cut-out per part (invite-time-N-<part>.png), which keep
// their place by being the same size as the rectangle they came from. Run: node scripts/cut-time-parts.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync, deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

// [x, y, w, h] in each picture's own pixels
export const PARTS = {
  1: { ball: [745, 0, 43, 44] },
  2: { 'flame-a': [99, 121, 9, 15], 'flame-b': [108, 114, 5, 15] },
  3: { 'hand-a': [570, 170, 37, 38], 'hand-b': [738, 184, 50, 24] },
};

const crc = (() => {
  const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  return (buf) => { let c = 0xffffffff; for (const b of buf) c = table[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
})();

export function decode(file) {
  let w = 0, h = 0; const idat = [];
  for (let p = 8; p < file.length;) {
    const len = file.readUInt32BE(p), type = file.toString('latin1', p + 4, p + 8), data = file.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); if (data[8] !== 8 || data[9] !== 6 || data[12] !== 0) throw new Error('expected 8-bit RGBA, not interlaced'); }
    if (type === 'IDAT') idat.push(data);
    p += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat)), stride = w * 4, out = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    for (let i = 0; i < stride; i++) {
      const x = raw[y * (stride + 1) + 1 + i];
      const a = i >= 4 ? out[y * stride + i - 4] : 0, b = y ? out[(y - 1) * stride + i] : 0, c = i >= 4 && y ? out[(y - 1) * stride + i - 4] : 0;
      const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
      const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      out[y * stride + i] = (x + [0, a, b, (a + b) >> 1, paeth][f]) & 255;
    }
  }
  return { w, h, rgba: out };
}

export function encode(w, h, rgba) {
  const raw = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  const chunk = (type, data) => {
    const head = Buffer.alloc(8); head.writeUInt32BE(data.length); head.write(type, 4, 'latin1');
    const tail = Buffer.alloc(4); tail.writeUInt32BE(crc(Buffer.concat([head.subarray(4), data])));
    return Buffer.concat([head, data, tail]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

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
