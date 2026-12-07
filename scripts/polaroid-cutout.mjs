// The image and bookkeeping logic behind scripts/add-photos.mjs, kept separate
// (no files, no ffmpeg) so it can be unit-tested.

export const BACKDROP = 243;  // the scans' light grey background (#F3F3F3)
const SHADOW_REACH = 16;      // px beyond the print where its shadow can still show
// The three Instax formats: height / width of the print in the scans, and its
// [top, bottom] corner radius in px at 1000px on the long side.
export const FORMATS = {
  mini: { aspect: 1.564, radius: [13, 15] },
  square: { aspect: 1.222, radius: [5, 5] },
  wide: { aspect: 0.801, radius: [11, 11] },
};
// The polaroid stack also takes a mini print lying sideways. (The photo wall doesn't.)
export const STACK_FORMATS = { ...FORMATS, 'sideways mini': { aspect: 0.639, radius: [14, 14] } };
const ASPECT_TOLERANCE = 0.06;

const clamp = (v) => Math.max(0, Math.min(1, v));
const median = (a) => a.sort((p, q) => p - q)[a.length >> 1];

// The shadow under a mini print, as alpha for each px below its bottom edge. The square prints'
// scans have a far fainter one, so they are given this.
const BOTTOM_SHADOW = [177, 151, 125, 106, 86, 69, 53, 38, 28, 20, 13, 8, 4, 2, 1];
const SHADOW_TAPER = 10; // px in from each side over which it reaches full strength

/**
 * Darkens the shadow below a cut-out print (`rgba`, w × h × 4 bytes, changed in place) to
 * match the mini prints'. The print itself is untouched.
 */
export function deepenBottomShadow(rgba, w, h) {
  const bottoms = Array.from({ length: w }, (_, x) => {
    let y = h - 1;
    while (y >= 0 && rgba[(y * w + x) * 4 + 3] < 250) y--;
    return y;
  });
  const left = bottoms.findIndex((y) => y >= 0);
  const right = bottoms.findLastIndex((y) => y >= 0);
  for (let x = left; x >= 0 && x <= right; x++) {
    if (bottoms[x] < 0) continue;
    const strength = 0.35 + 0.65 * clamp(Math.min(x - left, right - x) / SHADOW_TAPER);
    BOTTOM_SHADOW.forEach((full, i) => {
      const y = bottoms[x] + 1 + i;
      const q = (y * w + x) * 4;
      const a = Math.round(full * strength);
      if (y >= h || a <= rgba[q + 3]) return;
      for (let c = 0; c < 3; c++) rgba[q + c] = Math.round((rgba[q + c] * rgba[q + 3]) / a);
      rgba[q + 3] = a;
    });
  }
}

/**
 * Makes everything around an Instax print transparent: the print (a rounded
 * rectangle) stays solid, its soft shadow becomes see-through black, and the
 * rest of the backdrop disappears. `rgb` holds w × h × 3 bytes.
 * Throws if the picture isn't a print of one of `formats` on the usual backdrop.
 * @returns {{ rgba: Buffer, format: string, edges: {l:number,r:number,t:number,b:number} }}
 */
export function cutoutPolaroid(rgb, w, h, formats = FORMATS) {
  if (rgb.length !== w * h * 3) throw new Error('the picture could not be read');
  const lum = (x, y) => (rgb[(y * w + x) * 3] * 299 + rgb[(y * w + x) * 3 + 1] * 587 + rgb[(y * w + x) * 3 + 2] * 114) / 1000;
  const depth = Math.min(80, Math.floor(Math.min(w, h) / 3));
  // brightness from one side of the picture inwards, typical of the middle 60% of that side
  const profile = (along, at) => Array.from({ length: depth }, (_, d) => median(
    Array.from({ length: 120 }, (__, i) => at(d, Math.round(along * (0.2 + (0.6 * i) / 119))))));
  const sides = {
    l: profile(h, (d, y) => lum(d, y)),
    r: profile(h, (d, y) => lum(w - 1 - d, y)),
    t: profile(w, (d, x) => lum(x, d)),
    b: profile(w, (d, x) => lum(x, h - 1 - d)),
  };
  const offBackdrop = Object.values(sides).some((p) => Math.abs(p[4] - BACKDROP) > 3);
  if (offBackdrop) throw new Error('the print needs a margin of the usual light grey (#F3F3F3) background on all four sides');
  // Where the print starts: the darkest pixel of its rim, i.e. where brightness first turns
  // back up. The top edge has no rim, so there it is where the fade into the print levels off.
  const edges = {};
  for (const [k, p] of Object.entries(sides)) {
    let i = 3;
    while (i < depth && p[i] > BACKDROP - 3) i++;
    while (i < depth - 1 && (k === 't' ? p[i] - p[i + 1] >= 1 : p[i + 1] <= p[i])) i++;
    if (i >= depth - 2) throw new Error('could not find the edge of the print');
    edges[k] = i;
  }
  const x0 = edges.l, x1 = w - edges.r, y0 = edges.t, y1 = h - edges.b;
  const aspect = (y1 - y0) / (x1 - x0);
  const format = Object.keys(formats).find((f) => Math.abs(formats[f].aspect - aspect) <= ASPECT_TOLERANCE);
  if (!format) {
    const kinds = formats['sideways mini'] ? 'an Instax mini (upright or sideways), square or wide print' : 'an upright Instax mini, square or wide print';
    throw new Error(`its shape (${aspect.toFixed(2)} tall per 1 wide) isn't ${kinds}`);
  }
  const [rt, rb] = formats[format].radius;
  const rgba = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // signed distance from the rounded rectangle (negative inside)
      const px = x + 0.5, py = y + 0.5, r = py < (y0 + y1) / 2 ? rt : rb;
      const qx = Math.abs(px - (x0 + x1) / 2) - ((x1 - x0) / 2 - r);
      const qy = Math.abs(py - (y0 + y1) / 2) - ((y1 - y0) / 2 - r);
      const dist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
      const card = clamp(0.5 - dist);
      const L = lum(x, y);
      const shadow = L < BACKDROP - 1.5 ? clamp((BACKDROP - L) / BACKDROP) * clamp((SHADOW_REACH - dist) / 6) : 0;
      const a = card + (1 - card) * shadow;
      const q = (y * w + x) * 4, s = (y * w + x) * 3;
      for (let c = 0; c < 3; c++) rgba[q + c] = a > 0 ? Math.round((rgb[s + c] * card) / a) : 0;
      rgba[q + 3] = Math.round(a * 255);
    }
  }
  if (format === 'square') deepenBottomShadow(rgba, w, h);
  return { rgba, format, edges };
}

/**
 * Decides which originals still need preparing.
 * `sources`: [{ name, hash }] files in source-media/polaroids.
 * `record`: [{ n, source, hash }] photos prepared before.
 * `exists(n)`: whether site/img/photo-field/<n>.webp is there.
 * @returns {{ todo: {name:string, hash:string, n:string|null}[], problems: string[] }}
 *   n is the number to rebuild, or null for a new photo.
 */
export function planPhotos(sources, record, exists) {
  const todo = [];
  const problems = [];
  const seen = new Set();
  const sorted = sources.slice().sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
  for (const { name, hash } of sorted) {
    if (seen.has(hash)) {
      problems.push(`${name}: the same picture as another file in the folder, so it was skipped.`);
      continue;
    }
    seen.add(hash);
    const same = record.find((r) => r.hash === hash);
    if (same) {
      if (!exists(same.n)) todo.push({ name, hash, n: same.n });
      continue;
    }
    const namesake = record.find((r) => r.source === name);
    if (!namesake) todo.push({ name, hash, n: null });
    else if (!exists(namesake.n)) todo.push({ name, hash, n: namesake.n });
    else {
      problems.push(`${name}: changed since it became photo ${namesake.n}. To replace that photo, delete site/img/photo-field/${namesake.n}.webp and run this again; to add it as another photo, rename the file.`);
    }
  }
  return { todo, problems };
}

/** The next free photo number ('24'), given every number already in use. */
export function nextNumber(used) {
  const max = Math.max(0, ...used.map(Number).filter(Number.isFinite));
  return String(max + 1).padStart(2, '0');
}

const LIST = /(\n[ \t]*photoField: \[)([\s\S]*?)(\n[ \t]*\],)/;

/** The photo paths listed in `photoField` in the text of site/js/config.js. */
export function listedPhotos(configText) {
  const m = configText.match(LIST);
  if (!m) throw new Error('photoField was not found in site/js/config.js');
  return [...m[2].matchAll(/'([^']+)'/g)].map((p) => p[1]);
}

/** config.js text with `added` paths appended to `photoField`, four to a line. */
export function addToPhotoList(configText, added) {
  const have = listedPhotos(configText);
  const all = [...have, ...added.filter((p) => !have.includes(p))];
  if (all.length === have.length) return configText;
  const rows = [];
  for (let i = 0; i < all.length; i += 4) rows.push(`    ${all.slice(i, i + 4).map((p) => `'${p}'`).join(', ')},`);
  return configText.replace(LIST, (_, open, __, close) => `${open}\n${rows.join('\n')}${close}`);
}

/** The picture files among `names`, in the order the stack is built: by name, bottom first. */
export function stackOrder(names) {
  return names
    .filter((name) => /\.(jpe?g|png|heic|tiff?)$/i.test(name) && !name.startsWith('.'))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}

const STACK_LIST = /(\n[ \t]*stackPhotos: \[)([\s\S]*?)(\n[ \t]*\],)/;

/** config.js text with `stackPhotos` replaced by `paths`, two to a line. */
export function setStackList(configText, paths) {
  if (!STACK_LIST.test(configText)) throw new Error('stackPhotos was not found in site/js/config.js');
  const rows = [];
  for (let i = 0; i < paths.length; i += 2) rows.push(`    ${paths.slice(i, i + 2).map((p) => `'${p}'`).join(', ')},`);
  return configText.replace(STACK_LIST, (_, open, __, close) => `${open}\n${rows.join('\n')}${close}`);
}
