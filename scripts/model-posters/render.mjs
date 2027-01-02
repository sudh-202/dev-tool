// Draws the still picture of each 3D model (public/models/posters). Runs on GitHub: .github/workflows/model-posters.yml
// Usage: node scripts/model-posters/render.mjs <shard> <shards>
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright';

const [shard = 0, shards = 1] = process.argv.slice(2).map(Number);
// ONLY: ids separated by spaces; empty draws all.
const only = (process.env.ONLY ?? '').split(/\s+/).filter(Boolean);
const root = process.cwd();
const types = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary' };
const server = createServer((req, res) => {
  try {
    const data = readFileSync(join(root, normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname))));
    res.writeHead(200, { 'content-type': types[extname(req.url)] ?? 'application/octet-stream' }).end(data);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0);
const list = JSON.parse(readFileSync('src/data/models3d.json', 'utf8')).filter((m) => !only.length || only.includes(m.id)).filter((_, i) => i % shards === shard);
mkdirSync('public/models/posters', { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error(String(e)));
await page.goto(`http://localhost:${server.address().port}/scripts/model-posters/render.html`);
await page.waitForFunction(() => window.ready);
const failed = [];
for (const { id } of list) {
  try {
    const data = Buffer.from(await page.evaluate((m) => window.shoot(m), id), 'base64');
    if (data.length < 900) throw new Error(`only ${data.length} bytes, empty picture?`);
    writeFileSync(`public/models/posters/${id}.webp`, data);
  } catch (e) {
    failed.push(id);
    console.error(id, e.message);
  }
}
await browser.close();
server.close();
console.log(`${list.length - failed.length} of ${list.length} drawn`);
if (failed.length) process.exit(1);
