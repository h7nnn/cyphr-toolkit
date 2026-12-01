import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { browserPolicy, releaseInventory } from './release-files.mjs';

const media = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8',
};

export async function releaseServer(root) {
  const files = new Map();
  for (const name of await releaseInventory(root)) {
    if (name !== '_headers') files.set('/' + name, await readFile(join(root, name)));
  }
  if (!files.has('/index.html') || !files.has('/sw.js')) throw Error('Build the app before serving it.');
  return createServer((request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Content-Security-Policy', browserPolicy() + "; frame-ancestors 'none'");
    response.setHeader('Cache-Control', 'no-cache');
    const end = (status) => {
      response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
      const message = { 403: 'Forbidden', 404: 'Not found', 405: 'Method not allowed' }[status];
      response.end(request.method === 'HEAD' ? undefined : message + '\n');
    };
    const port = request.socket.localPort;
    if (!['127.0.0.1:' + port, 'localhost:' + port].includes(request.headers.host)) return end(403);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.setHeader('Allow', 'GET, HEAD');
      return end(405);
    }
    // Only exact public paths select bytes. A request is never interpreted as a filesystem path.
    const pathname = (request.url ?? '').split('?', 1)[0];
    const name = pathname === '/' ? '/index.html' : pathname;
    const bytes = files.get(name);
    if (!bytes) return end(404);
    response.writeHead(200, { 'Content-Type': media[extname(name)], 'Content-Length': bytes.length });
    response.end(request.method === 'HEAD' ? undefined : bytes);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.argv[2] === '--port' ? process.argv[3] : 4173);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('Invalid port.');
  const server = await releaseServer(fileURLToPath(new URL('../dist/', import.meta.url)));
  server.listen(port, '127.0.0.1', () => console.log('Atlas at http://127.0.0.1:' + server.address().port + '/'));
}
