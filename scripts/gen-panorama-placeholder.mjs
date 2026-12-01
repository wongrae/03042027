// Generates the placeholder strip for the looping panorama below the info section:
// site/img/panorama.jpg, a row of four boxes numbered 1 to 4 standing in for
// individual pictures, using ffmpeg (no other dependencies).
//
// The strip is four equal slots with a box, half the strip's height, centred in each,
// so the gap between boxes is the same everywhere, including where the right edge
// loops back to the left. The background is the page's, so only the boxes stand out.
//
// Usage:  node scripts/gen-panorama-placeholder.mjs
//         FFMPEG=/path/to/ffmpeg node scripts/gen-panorama-placeholder.mjs
//
// Overwrites the file, so don't run it once your real picture is in place.
import { spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ffmpeg = process.env.FFMPEG || 'ffmpeg';
const outFile = fileURLToPath(new URL('../site/img/panorama.jpg', import.meta.url));

const SLOT = 1800; // each slot is SLOT × SLOT px
const BOX = SLOT / 2; // the box centred in it: half the strip's height
const MARGIN = (SLOT - BOX) / 2;
// The page background is #F3F3F5 (--bg in site/css/base.css). ffmpeg's conversion to JPEG rounds that
// one shade off, so this nearby value is given instead: it is saved as exactly #F3F3F5.
const BACKGROUND = 'F3F2F5';
const COLOURS = ['A9695A', '8C8560', '6B4A3C', '8F8275']; // boxes 1 to 4 (Warm Muted palette)

const font = [
  '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
  'C:/Windows/Fonts/arialbd.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
].find((f) => existsSync(f));
if (!font) {
  console.error('No font found for the box numbers. Add the path of a .ttf file to the list in this script.');
  process.exit(1);
}
const fontArg = font.replace(/:/g, '\\:');

const filters = COLOURS.flatMap((colour, i) => {
  const x = i * SLOT + MARGIN;
  return [
    `drawbox=x=${x}:y=${MARGIN}:w=${BOX}:h=${BOX}:color=0x${colour}:t=fill`,
    `drawtext=fontfile='${fontArg}':text='${i + 1}':fontsize=${BOX / 2}:fontcolor=white:x=${x}+(${BOX}-text_w)/2:y=${MARGIN}+(${BOX}-text_h)/2`,
  ];
});

const result = spawnSync(
  ffmpeg,
  [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'lavfi', '-i', `color=c=0x${BACKGROUND}:s=${SLOT * COLOURS.length}x${SLOT},format=rgb24`,
    // Convert to JPEG's colour space precisely, or the background comes out a shade off the page's.
    '-vf', [...filters, 'scale=out_color_matrix=bt601:out_range=pc:flags=accurate_rnd+full_chroma_int', 'format=yuvj444p'].join(','),
    '-frames:v', '1', '-q:v', '3', outFile,
  ],
  { encoding: 'utf8' },
);
if (result.error) {
  console.error(`Could not run ffmpeg (${ffmpeg}). Set FFMPEG to its full path.`);
  process.exit(1);
}
if (result.status !== 0) {
  console.error(result.stderr);
  console.error('ffmpeg failed. The box numbers need an ffmpeg build that includes the drawtext filter.');
  process.exit(1);
}
console.log(`panorama.jpg  ${SLOT * COLOURS.length} × ${SLOT}  ${Math.round(statSync(outFile).size / 1024)} KB`);
