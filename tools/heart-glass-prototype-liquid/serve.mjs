// THROWAWAY prototype server for the heart "glass lens" entrance. Serves ./site as it is,
// adding proto.js to the home page. Nothing here is published.
// Version B: the squeeze meets resistance, like a dense liquid.
// Usage: node tools/heart-glass-prototype-liquid/serve.mjs [port]  → http://localhost:8091/
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = fileURLToPath(new URL('../../site', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4' };
const port = Number(process.argv[2] || 8091);

createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const base = path === '/__proto.js' ? here : root;
    const file = normalize(join(base, path === '/__proto.js' ? 'proto.js' : path));
    if (!file.startsWith(normalize(base))) throw new Error('forbidden');
    let body = await readFile(file);
    if (path === '/index.html') body = Buffer.from(body.toString('utf8').replace('</body>', '<script type="module" src="/__proto.js"></script></body>'));
    // the real intro doesn't know the prototype took the press: let it be told to stop beating
    if (path === '/js/intro.js') {
      const mark = '  function enter() {';
      const text = body.toString('utf8');
      if (!text.includes(mark)) throw new Error('intro.js changed: the prototype cannot stop its heartbeat');
      body = Buffer.from(text.replace(mark, `  win.addEventListener('proto-press', () => { leaving = true; stopIdle(); glass.hold(); win.protoGlass = glass; });\n${mark}`));
    }
    const headers = { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes' };
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (range) {
      const start = Number(range[1]);
      const end = range[2] ? Math.min(Number(range[2]), body.length - 1) : body.length - 1;
      res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${body.length}`, 'Content-Length': end - start + 1 }).end(body.subarray(start, end + 1));
    } else res.writeHead(200, headers).end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(port, () => {
  console.log(`On this computer:      http://localhost:${port}/`);
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list) if (a.family === 'IPv4' && !a.internal) console.log(`Phone, same Wi-Fi:     http://${a.address}:${port}/`);
  }
  console.log('Add ?slow=4 to watch it in slow motion. Ctrl+C to stop.');
});
