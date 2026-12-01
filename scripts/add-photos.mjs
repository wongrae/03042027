// Prepares new Instax scans for the intro's photo wall.
//
// Usage:  put the scans in source-media/polaroids/, then
//           npm run photos
//
// For each file not prepared before, it:
//   - converts the colours to sRGB and resizes to 1000px on the long side
//   - makes everything around the print transparent (see polaroid-cutout.mjs)
//   - saves site/img/photo-field/NN.webp, without any camera or location data
//   - adds it to photoField in site/js/config.js
// Originals are only read. scripts/photo-record.json remembers which original
// became which number, so existing photos keep their numbers.
//
// Needs ffmpeg with WebP support: set FFMPEG to its path if it isn't found.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addToPhotoList, cutoutPolaroid, listedPhotos, nextNumber, planPhotos } from './polaroid-cutout.mjs';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const sourceDir = at('source-media/polaroids');
const outDir = at('site/img/photo-field');
const configFile = at('site/js/config.js');
const recordFile = at('scripts/photo-record.json');
const SRGB = '/System/Library/ColorSync/Profiles/sRGB Profile.icc';
const LONG_SIDE = 1000;

const stop = (message) => {
  console.error(message);
  process.exit(1);
};

const portable = join(homedir(), 'dev-tools', 'ffmpeg', 'ffmpeg');
const ffmpeg = process.env.FFMPEG || (existsSync(portable) ? portable : 'ffmpeg');

function run(command, args, options = {}) {
  const r = spawnSync(command, args, { maxBuffer: 1e8, ...options });
  if (r.error) throw new Error(`could not run ${command}`);
  if (r.status !== 0) throw new Error(String(r.stderr).trim() || `${command} failed`);
  return r.stdout;
}

/** Original → resized sRGB PNG. Colour conversion uses macOS's sips. */
function toPng(from, to) {
  if (process.platform === 'darwin') {
    run('sips', ['--matchTo', SRGB, '-Z', String(LONG_SIDE), '-s', 'format', 'png', from, '--out', to]);
  } else {
    run(ffmpeg, ['-v', 'error', '-y', '-i', from, '-vf', `scale=${LONG_SIDE}:${LONG_SIDE}:force_original_aspect_ratio=decrease:flags=lanczos`, '-frames:v', '1', to]);
  }
}

function prepare(from, to, workDir) {
  const png = join(workDir, 'photo.png');
  rmSync(png, { force: true });
  toPng(from, png);
  const header = readFileSync(png);
  const w = header.readUInt32BE(16);
  const h = header.readUInt32BE(20);
  const rgb = run(ffmpeg, ['-v', 'error', '-i', png, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
  const { rgba, format } = cutoutPolaroid(rgb, w, h);
  run(ffmpeg, ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', '-',
    '-frames:v', '1', '-c:v', 'libwebp', '-quality', '82', '-compression_level', '6', '-pix_fmt', 'yuva420p', '-map_metadata', '-1', to], { input: rgba });
  return format;
}

if (!existsSync(sourceDir)) stop('Put the new scans in source-media/polaroids/ first.');
if (spawnSync(ffmpeg, ['-version']).error) stop(`Could not run ffmpeg (${ffmpeg}). Set FFMPEG to its full path.`);

const sources = readdirSync(sourceDir)
  .filter((name) => /\.(jpe?g|png|heic|tiff?)$/i.test(name) && !name.startsWith('.'))
  .map((name) => ({ name, hash: createHash('sha256').update(readFileSync(join(sourceDir, name))).digest('hex') }));
let record = existsSync(recordFile) ? JSON.parse(readFileSync(recordFile, 'utf8')) : [];
const outFile = (n) => join(outDir, `${n}.webp`);
const { todo, problems } = planPhotos(sources, record, (n) => existsSync(outFile(n)));

if (todo.length && process.platform !== 'darwin') {
  console.warn('Note: colour conversion needs macOS. Export the scans as sRGB before adding them here.');
}

const workDir = mkdtempSync(join(tmpdir(), 'photos-'));
const done = [];
try {
  for (const { name, hash, n: previous } of todo) {
    const used = [
      ...record.map((r) => r.n),
      ...readdirSync(outDir).map((f) => f.match(/^(\d+)\./)?.[1]).filter(Boolean),
      ...listedPhotos(readFileSync(configFile, 'utf8')).map((p) => p.match(/(\d+)\.\w+$/)?.[1]).filter(Boolean),
    ];
    const n = previous || nextNumber(used);
    try {
      const format = prepare(join(sourceDir, name), outFile(n), workDir);
      record = [...record.filter((r) => r.n !== n), { n, source: name, hash }].sort((a, b) => a.n - b.n);
      writeFileSync(recordFile, `[\n${record.map((r) => `  ${JSON.stringify(r)}`).join(',\n')}\n]\n`);
      writeFileSync(configFile, addToPhotoList(readFileSync(configFile, 'utf8'), [`./img/photo-field/${n}.webp`]));
      done.push(n);
      console.log(`${name} → ${n}.webp (${format}${previous ? ', rebuilt' : ''})`);
    } catch (e) {
      problems.push(`${name}: not added, because ${e.message}.`);
    }
  }
} finally {
  rmSync(workDir, { recursive: true, force: true });
}

console.log(done.length ? `\nPrepared ${done.length} photo(s).` : '\nNo new photos to prepare.');
for (const p of problems) console.warn(p);

// A hand-made layout shows only the photos placed in it, so point out any that aren't.
const { photoLayout } = await import(new URL('../site/js/photo-layout.js', import.meta.url));
if (photoLayout?.photos?.length) {
  const placed = new Set(photoLayout.photos.map((p) => p.src));
  const missing = listedPhotos(readFileSync(configFile, 'utf8')).filter((p) => !placed.has(p));
  if (missing.length) {
    console.log(`\nNot on the photo wall yet: ${missing.map((p) => p.split('/').pop()).join(', ')}`);
    console.log('Place them with the layout editor (npm run serve, then http://localhost:8080/__layout-editor/), then Save.');
  }
}
if (problems.length) process.exitCode = 1;
