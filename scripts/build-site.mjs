// Prepares a copy of ./site for publishing, in place. Run by the deploy workflow on the
// copy it uploads, never on ./site itself (which stays as written, for `npm run serve`):
//   node scripts/build-site.mjs <copy of site>
//
// GitHub Pages sometimes takes seconds to send a file it hasn't sent lately, and every
// file the page needs is another chance of that. So:
//   1. Each page's scripts (about 30 small modules for the home page) become one file,
//      instead of a chain the browser discovers one import at a time.
//   2. The home page starts downloading the intro's wall photos as soon as it opens,
//      alongside the scripts, instead of only once the scripts have run.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const IDENT = /^[A-Za-z_$][\w$]*$/;
const IMPORT = /^import\s*\{([^}]*)\}\s*from\s*'([^']+)';?[ \t]*$/gm;
const EXPORT = /^export (async function\*?|function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm;

/** File path of a relative import, without any ?v=… cache-busting query. */
const resolveImport = (from, spec) => {
  if (!spec.startsWith('./') && !spec.startsWith('../')) throw new Error(`${from}: only relative imports are supported (${spec})`);
  return resolve(dirname(from), spec.replace(/[?#].*$/, ''));
};

/** `a, b as c` → `a, b: c` (a destructuring pattern). */
function importPattern(list, file) {
  return list.split(',').map((s) => s.trim()).filter(Boolean).map((part) => {
    const [name, alias, extra] = part.split(/\s+as\s+/);
    if (extra !== undefined || !IDENT.test(name) || (alias !== undefined && !IDENT.test(alias))) {
      throw new Error(`${file}: can't read the import "${part}"`);
    }
    return alias ? `${name}: ${alias}` : name;
  }).join(', ');
}

/**
 * Joins an ES module and everything it imports into one module's source. Each module runs
 * in its own function scope, in the order the browser would run them (dependencies
 * first), and hands its exports to those importing it. Supports what this site uses:
 * named imports from relative paths and `export` on declarations. Anything else (export
 * lists, default exports, dynamic import, import.meta, circular imports) is refused,
 * so the build fails instead of publishing a broken page.
 */
export function bundle(entry) {
  const order = []; // files, dependencies before dependents
  const ids = new Map(); // file → variable holding its exports
  const parsed = new Map();
  const visiting = new Set();
  const visit = (file) => {
    if (ids.has(file)) return;
    if (visiting.has(file)) throw new Error(`circular import through ${file}`);
    visiting.add(file);
    const src = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    const imports = [...src.matchAll(IMPORT)].map((m) => ({ text: m[0], names: m[1], file: resolveImport(file, m[2]) }));
    for (const imp of imports) visit(imp.file);
    visiting.delete(file);
    parsed.set(file, { src, imports });
    ids.set(file, `__mod${ids.size}`);
    order.push(file);
  };
  visit(resolve(entry));

  const parts = order.map((file) => {
    const { src, imports } = parsed.get(file);
    let body = src;
    for (const imp of imports) body = body.replace(imp.text, `const { ${importPattern(imp.names, file)} } = ${ids.get(imp.file)};`);
    const exported = [...body.matchAll(EXPORT)].map((m) => m[2]);
    body = body.replace(EXPORT, (m, kind, name) => `${kind} ${name}`);
    const left = body.match(/^\s*(import|export)\b.*$/m) || body.match(/\bimport\s*\(|\bimport\.meta\b/);
    if (left) throw new Error(`${file}: unsupported module syntax: ${left[0].trim().slice(0, 80)}`);
    const name = relative(dirname(resolve(entry)), file).split(sep).join('/');
    if (file === resolve(entry)) return `// ---- ${name} ----\n{\n${body}\n}\n`;
    return `// ---- ${name} ----\nconst ${ids.get(file)} = (() => {\n${body}\nreturn { ${exported.join(', ')} };\n})();\n`;
  });
  return { source: parts.join('\n'), files: order };
}

/** Every index.html under dir. */
function pages(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return pages(path);
    return name === 'index.html' ? [path] : [];
  });
}

const MODULE_SCRIPT = /<script type="module" src="([^"]+)"><\/script>/g;

/** Replaces each page's module script with one bundled file next to it. Returns what was done. */
export function bundlePages(siteDir) {
  const done = [];
  for (const page of pages(siteDir)) {
    let html = readFileSync(page, 'utf8');
    html = html.replace(MODULE_SCRIPT, (tag, src) => {
      const entry = resolve(dirname(page), src.replace(/[?#].*$/, ''));
      const { source, files } = bundle(entry);
      const out = join(dirname(entry), `${basename(entry, '.js')}.bundle.js`);
      writeFileSync(out, source);
      const hash = createHash('sha256').update(source).digest('hex').slice(0, 10);
      const href = src.replace(/[^/]+$/, `${basename(out)}?v=${hash}`);
      done.push(`${relative(siteDir, page)}: ${files.length} scripts → ${relative(siteDir, out)}`);
      return `<script type="module" src="${href}"></script>`;
    });
    writeFileSync(page, html);
  }
  return done;
}

/** The photos the intro's wall shows: the hand layout's if it places any, otherwise the photo list. */
export async function wallPhotos(siteDir) {
  // Loaded from their text, so they count as modules wherever the copy is (neither imports anything).
  const load = (name) => import(`data:text/javascript,${encodeURIComponent(readFileSync(join(siteDir, 'js', name), 'utf8'))}`);
  const { config } = await load('config.js');
  const { photoLayout } = await load('photo-layout.js');
  const placed = [...new Set((photoLayout?.photos || []).map((p) => p?.src).filter((s) => typeof s === 'string' && s))];
  return placed.length ? placed : (config.photoField || []).filter(Boolean);
}

/** The script that starts the wall's photos downloading, only if the intro will show. */
export function preloadScript(photos) {
  return `<script>
  // Added when publishing (scripts/build-site.mjs): start the intro's photos downloading now,
  // alongside the scripts, rather than once the scripts have run. Only if the intro shows.
  (function () {
    if (!document.documentElement.classList.contains('intro-open')) return;
    window.__introPhotos = ${JSON.stringify(photos)}.map(function (src) { var i = new Image(); i.src = src; return i; });
  })();
</script>
`;
}

/** Adds the preload script to the home page, straight after the script that decides on the intro. */
export function addPhotoPreload(html, photos) {
  const marker = "if (show) document.documentElement.classList.add('intro-open');";
  const at = html.indexOf(marker);
  const end = at < 0 ? -1 : html.indexOf('</script>', at);
  if (end < 0) throw new Error('index.html: could not find the script that decides on the intro');
  const after = end + '</script>'.length;
  return `${html.slice(0, after)}\n${preloadScript(photos).trimEnd()}${html.slice(after)}`;
}

async function main(siteDir) {
  if (!siteDir) throw new Error('usage: node scripts/build-site.mjs <copy of site>');
  const dir = resolve(siteDir);
  const photos = await wallPhotos(dir); // read before bundling changes anything
  for (const line of bundlePages(dir)) console.log(line);
  const home = join(dir, 'index.html');
  writeFileSync(home, addPhotoPreload(readFileSync(home, 'utf8'), photos));
  console.log(`index.html: starts ${photos.length} wall photos downloading at once`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv[2]).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
