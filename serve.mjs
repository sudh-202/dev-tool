// A tiny file server for this folder, only on this computer. film.html needs one: a browser does not load modules from file://.
// Alone: node serve.mjs [port]   then open the address it prints and try  await seek(42)  in the console.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary' };

export const serve = (port = 0) => new Promise((resolve, reject) => {
  const server = http.createServer((request, response) => {
    const file = path.join(HERE, decodeURIComponent(new URL(request.url, 'http://x').pathname));
    if (!file.startsWith(HERE + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { response.writeHead(404).end('Not found'); return; }
    response.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(response);
  });
  server.on('error', reject);
  server.listen(port, '127.0.0.1', () => resolve({ address: `http://127.0.0.1:${server.address().port}`, close: () => { server.close(); server.closeAllConnections?.(); } }));
});

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const s = await serve(Number(process.argv[2]) || 8123);
  console.log(`${s.address}/film.html   (stop with Ctrl+C)`);
}
