import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2'
};
export async function serveFile(root, req, res) {
  try {
    if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405); return res.end('Method not allowed'); }
    const url = new URL(req.url, 'http://localhost');
    const path = decodeURIComponent(url.pathname);
    if (path === '/admin/') {
      await stat(resolve(root, 'admin.html'));
      res.writeHead(307, { Location: '/admin' + url.search });
      return res.end();
    }
    const asset = path === '/admin' ? '/admin.html' : path;
    const file = resolve(root, `.${asset === '/' ? '/index.html' : asset}`);
    if (!file.startsWith(root + sep)) { res.writeHead(403); return res.end('Forbidden'); }
    const info = await stat(file);
    if (!info.isFile()) { res.writeHead(404); return res.end('Not found'); }
    const body = req.method === 'HEAD' ? undefined : await readFile(file);
    res.writeHead(200, {
      'Content-Type': types[extname(file)] || 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(body);
  } catch { res.writeHead(404); res.end('Not found'); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const directory = process.argv.includes('--production') ? 'storefront-build' : 'dist';
  const root = resolve(dirname(fileURLToPath(import.meta.url)), directory);
  const port = Number(process.env.PORT || 4174);
  const server = createServer((req, res) => serveFile(root, req, res));
  server.listen(port, '127.0.0.1', () => console.log(`GYMALKO is ready at http://127.0.0.1:${server.address().port}`));
  server.on('error', error => { console.error(error.code === 'EADDRINUSE' ? `Port ${port} is in use. Set PORT to another local port and restart.` : error.message); process.exitCode = 1; });
}
