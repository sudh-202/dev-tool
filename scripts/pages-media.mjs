// Cloudflare Pages answers a request for part of a file with the whole file, and Safari then does not play video.
// After the build this cuts the media files into parts beside the original; functions/[[path]].js joins the asked-for
// bytes again (server/joinParts.js). Files over 25 MB, which Pages refuses, are kept as parts only.
// Usage: node scripts/pages-media.mjs <build folder> [folder/ or file, ...]   (default: every .mp4)
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative, resolve, sep } from 'node:path';

const DIST = resolve(process.argv[2] || 'dist');
const wanted = process.argv.slice(3);
const LIMIT = 25 * 1024 * 1024;
const PART = 4 * 1024 * 1024;
const routes = new Set();
for (const entry of readdirSync(DIST, { recursive: true })) {
  const path = join(DIST, entry);
  if (statSync(path).isDirectory() || /\.part(\d+|s\.json)$/.test(path)) continue;
  const { size } = statSync(path);
  const url = '/' + relative(DIST, path).split(sep).join('/');
  const folder = wanted.find((w) => w.endsWith('/') && url.startsWith(w));
  if (size <= LIMIT && !url.endsWith('.mp4') && !folder && !wanted.includes(url)) continue;
  const data = readFileSync(path);
  for (let i = 0; i * PART < size; i++) writeFileSync(`${path}.part${i}`, data.subarray(i * PART, (i + 1) * PART));
  const etag = createHash('sha256').update(data).digest('hex').slice(0, 24);
  writeFileSync(`${path}.parts.json`, JSON.stringify({ size, part: PART, etag }));
  if (size > LIMIT) rmSync(path);
  routes.add(folder ? `${folder}*` : url);
  console.log(`${url}: ${(size / 1048576).toFixed(1)} MB in ${Math.ceil(size / PART)} parts`);
}
const file = join(DIST, '_routes.json');
const old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { version: 1, include: [], exclude: [] };
old.include = [...new Set([...old.include, ...routes])];
if (old.include.length > 100) throw new Error('Cloudflare Pages allows 100 routes');
if (old.include.length) writeFileSync(file, JSON.stringify(old));
