import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addPhotoPreload, bundle, preloadScript, wallPhotos } from '../scripts/build-site.mjs';

const site = fileURLToPath(new URL('../site/', import.meta.url));
const run = (source) => import(`data:text/javascript,${encodeURIComponent(source)}`);

function fixture(files) {
  const dir = mkdtempSync(join(tmpdir(), 'bundle-'));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(join(dir, name, '..'), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  return dir;
}

test('a bundle runs like the modules: shared modules once, dependencies first, renamed imports, private names kept apart', async () => {
  const dir = fixture({
    'log.js': `export const seen = [];\nexport function note(x) { seen.push(x); }\n`,
    'a.js': `import { note } from './log.js';\nconst secret = 'a';\nnote(secret);\nexport const fromA = () => secret;\n`,
    'b.js': `import { note as write } from './log.js?v=3';\nconst secret = 'b';\nwrite(secret);\nexport class B { get v() { return secret; } }\n`,
    'main.js': `import {\n  fromA,\n} from './a.js';\nimport { B } from './b.js';\nimport { seen } from './log.js';\nexport const result = [fromA(), new B().v, seen.join('')];\n`,
  });
  try {
    const { source, files } = bundle(join(dir, 'main.js'));
    assert.deepEqual(files.map((f) => f.slice(dir.length + 1)), ['log.js', 'a.js', 'b.js', 'main.js']);
    assert.equal((source.match(/---- log\.js ----/g) || []).length, 1, 'log.js included once');
    // the entry's own exports aren't needed by anyone: check it ran by its side effects instead
    assert.match(source, /^const result = /m, 'the entry is included, without its export');
    globalThis.__bundleResult = null;
    await run(source.replace(/^const result = /m, 'globalThis.__bundleResult = '));
    assert.deepEqual(globalThis.__bundleResult, ['a', 'b', 'ab']);
  } finally {
    delete globalThis.__bundleResult;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('module syntax the bundler does not handle fails the build instead of publishing a broken page', () => {
  for (const [text, why] of [
    [`export default 1;\n`, 'default export'],
    [`const a = 1;\nexport { a };\n`, 'export list'],
    [`export const x = () => import('./other.js');\n`, 'dynamic import'],
    [`export const u = import.meta.url;\n`, 'import.meta'],
    [`import x from './log.js';\n`, 'default import'],
  ]) {
    const dir = fixture({ 'main.js': text, 'log.js': 'export const y = 1;\n', 'other.js': 'export const z = 1;\n' });
    try {
      assert.throws(() => bundle(join(dir, 'main.js')), /unsupported module syntax/, why);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  const dir = fixture({ 'a.js': `import { b } from './b.js';\nexport const a = 1;\n`, 'b.js': `import { a } from './a.js';\nexport const b = 2;\n` });
  try {
    assert.throws(() => bundle(join(dir, 'a.js')), /circular/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("each of the site's pages bundles, every module once", () => {
  for (const entry of ['main.js', 'rsvp.js', 'gallery.js']) {
    const { source, files } = bundle(join(site, 'js', entry));
    assert.equal(new Set(files).size, files.length);
    assert.ok(files.at(-1).endsWith(entry), 'the page script runs last');
    assert.doesNotMatch(source, /^\s*(import|export)\b/m);
  }
});

test('the preload starts exactly the photos the wall shows, only when the intro shows, after the intro decision', async () => {
  const photos = await wallPhotos(site);
  const { photoLayout } = await import('../site/js/photo-layout.js');
  assert.deepEqual(photos, [...new Set(photoLayout.photos.map((p) => p.src))]);
  const html = readFileSync(join(site, 'index.html'), 'utf8');
  const out = addPhotoPreload(html, photos);
  const decide = out.indexOf("classList.add('intro-open')");
  const preload = out.indexOf('__introPhotos');
  assert.ok(decide > 0 && preload > decide, 'runs after the intro is decided');
  assert.ok(preload < out.indexOf('</head>'), 'and before anything else downloads');
  assert.equal(out.replace(`\n${preloadScript(photos).trimEnd()}`, ''), html, 'nothing else changes');
  // runs only when the intro shows
  for (const open of [true, false]) {
    const made = [];
    const win = { document: { documentElement: { classList: { contains: () => open } } } };
    const code = preloadScript(['./a.webp', './b.webp']).replace(/<\/?script>/g, '');
    new Function('window', 'document', 'Image', code)(win, win.document, class { set src(v) { made.push(v); } });
    assert.deepEqual(made, open ? ['./a.webp', './b.webp'] : []);
  }
});
