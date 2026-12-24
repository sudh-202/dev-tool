// GET /api/skills-sh on Cloudflare Pages: the same handler as api/skills-sh.js.
// Vercel's CDN kept each answer for 6 hours; here Cloudflare's cache does, so skills.sh still
// sees only a handful of requests a day.
import handler from '../../api/skills-sh.js';
import { toPagesFunction } from '../../server/pages-adapter.js';

const run = toPagesFunction(handler);

export async function onRequestGet(context) {
  const limit = new URL(context.request.url).searchParams.get('limit') || '20';
  const key = new Request(new URL(`/api/skills-sh?limit=${encodeURIComponent(limit)}`, context.request.url));
  const hit = await caches.default.match(key);
  if (hit) return hit;
  const res = await run(context);
  if (res.ok) context.waitUntil(caches.default.put(key, res.clone()));
  return res;
}
