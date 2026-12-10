// Prepares Instax scans for the intro's photo wall and for the polaroid stack.
//
// Usage:  put the scans in source-media/polaroids/ (wall) or source-media/stack/
//         (stack), then
//           npm run photos
//
// Wall. For each file not prepared before, it:
//   - converts the colours to sRGB and resizes to 1000px on the long side
//   - makes everything around the print transparent (see polaroid-cutout.mjs)
//   - saves site/img/photo-field/NN.webp, without any camera or location data
//   - adds it to photoField in site/js/config.js
//   - records its shape in site/js/photo-shapes.js (see photo-shapes.mjs)
// scripts/photo-record.json remembers which original became which number, so
// existing photos keep their numbers.
//
// Stack. Every file is prepared afresh, in file-name order (bottom of the pile
// first), into site/img/stack/01.webp, 02.webp, …, and `stackPhotos` in
// config.js is rewritten to match: renaming the originals reorders the pile. A
// mini lying sideways is accepted too. With no scans there, the stack is left alone.
//
// Originals are only read.
//
// Needs ffmpeg with WebP support: set FFMPEG to its path if it isn't found.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  addToPhotoList, cutoutPolaroid, FORMATS, listedPhotos, nextNumber, planPhotos, setStackList, STACK_FORMATS, stackOrder,
} from './polaroid-cutout.mjs';
import { writeShapes } from './photo-shapes.mjs';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const sourceDir = at('source-media/polaroids');
const outDir = at('site/img/photo-field');
const configFile = at('site/js/config.js');
const recordFile = at('scripts/photo-record.json');
const stackSourceDir = at('source-media/stack');
const stackOutDir = at('site/img/stack');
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

function prepare(from, to, workDir, formats = FORMATS) {
  const png = join(workDir, 'photo.png');
  rmSync(png, { force: true });
  toPng(from, png);
  const header = readFileSync(png);
  const w = header.readUInt32BE(16);
  const h = header.readUInt32BE(20);
  const rgb = run(ffmpeg, ['-v', 'error', '-i', png, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
  const { rgba, format } = cutoutPolaroid(rgb, w, h, formats);
  run(ffmpeg, ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', '-',
    '-frames:v', '1', '-c:v', 'libwebp', '-quality', '82', '-compression_level', '6', '-pix_fmt', 'yuva420p', '-map_metadata', '-1', to], { input: rgba });
  return format;
}

const stackNames = existsSync(stackSourceDir) ? stackOrder(readdirSync(stackSourceDir)) : [];
if (!existsSync(sourceDir) && !stackNames.length) stop('Put the scans in source-media/polaroids/ (photo wall) or source-media/stack/ (polaroid stack) first.');
if (spawnSync(ffmpeg, ['-version']).error) stop(`Could not run ffmpeg (${ffmpeg}). Set FFMPEG to its full path.`);

const sources = (existsSync(sourceDir) ? readdirSync(sourceDir) : [])
  .filter((name) => /\.(jpe?g|png|heic|tiff?)$/i.test(name) && !name.startsWith('.'))
  .map((name) => ({ name, hash: createHash('sha256').update(readFileSync(join(sourceDir, name))).digest('hex') }));
let record = existsSync(recordFile) ? JSON.parse(readFileSync(recordFile, 'utf8')) : [];
const outFile = (n) => join(outDir, `${n}.webp`);
const { todo, problems } = planPhotos(sources, record, (n) => existsSync(outFile(n)));

if ((todo.length || stackNames.length) && process.platform !== 'darwin') {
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

console.log(done.length ? `\nPrepared ${done.length} photo(s) for the wall.` : '\nNo new photos for the wall.');
// The wall lays itself out from these shapes before its photos download.
if (done.length) writeShapes();

// The stack is rebuilt whole. Nothing is replaced until the new set is ready.
if (stackNames.length) {
  console.log('\nPolaroid stack, bottom first:');
  const stackWork = mkdtempSync(join(tmpdir(), 'stack-'));
  try {
    const ready = [];
    for (const name of stackNames) {
      const file = `${String(ready.length + 1).padStart(2, '0')}.webp`;
      try {
        const format = prepare(join(stackSourceDir, name), join(stackWork, file), stackWork, STACK_FORMATS);
        ready.push(file);
        console.log(`${name} → ${file} (${format})`);
      } catch (e) {
        problems.push(`stack/${name}: left out, because ${e.message}.`);
      }
    }
    if (ready.length) {
      mkdirSync(stackOutDir, { recursive: true });
      for (const old of readdirSync(stackOutDir).filter((f) => /^\d+\.webp$/.test(f))) rmSync(join(stackOutDir, old));
      for (const file of ready) copyFileSync(join(stackWork, file), join(stackOutDir, file));
      writeFileSync(configFile, setStackList(readFileSync(configFile, 'utf8'), ready.map((f) => `./img/stack/${f}`)));
      console.log(`The stack now has ${ready.length} print(s).`);
    } else console.log('None could be prepared, so the stack is unchanged.');
  } finally {
    rmSync(stackWork, { recursive: true, force: true });
  }
}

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
