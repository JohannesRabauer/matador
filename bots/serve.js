// Tiny static server for local play. Serves public/ below /matador/ like GitHub Pages does.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const port = Number(process.env.PORT) || 4172;

createServer(async (req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/' || url === '/matador') { res.writeHead(302, { location: '/matador/' }).end(); return; }
  // Tests in the browser may load the bots; they are never published.
  if (/^\/(bots|public)\/[\w/.-]+\.js$/.test(url) && !url.includes('..')) {
    const js = await readFile(join(root, '..', url)).catch(() => null);
    res.writeHead(js ? 200 : 404, { 'content-type': 'text/javascript' }).end(js || '');
    return;
  }
  const rel = url.replace(/^\/matador\//, '');
  const file = normalize(join(root, rel === '' ? 'index.html' : rel));
  if (!url.startsWith('/matador/') || !file.startsWith(root + sep)) { res.writeHead(404).end('Not found'); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': `${TYPES[extname(file)] || 'application/octet-stream'}; charset=utf-8`, 'cache-control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(port, () => console.log(`http://localhost:${port}/matador/`));
