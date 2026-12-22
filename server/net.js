// Outbound requests for find_components. The server only ever reads the addresses written in our
// own library index (public/library/index.json), and checks that an install address built from
// one of our own patterns plus a component name out of such a list exists. Nothing a caller sends
// becomes a URL. Redirects are followed by hand and must stay on a host from that index.

const MAX_REDIRECTS = 3;

const bare = (host) => host.toLowerCase().replace(/^www\./, '');

export class BlockedUrl extends Error {}

const ITEM_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*(\/[A-Za-z0-9][A-Za-z0-9._-]*)?$/;

/**
 * @param urls     addresses that may be read
 * @param patterns addresses that may be checked, with one {name} in them
 * Returns a function that reads a listed address as text, with .status(url, signal) for the checks.
 */
export function createSafeFetch({ urls, patterns = [], fetch: f = fetch, maxBytes = 3 * 1024 * 1024, timeout = 6_000 }) {
  const allowedUrls = new Set(urls);
  const allowedHosts = new Set([...urls, ...patterns].map((u) => bare(new URL(u).hostname)));
  const fits = (url) => patterns.some((p) => {
    const [before, after] = p.split('{name}');
    return url.startsWith(before) && url.endsWith(after) && ITEM_NAME.test(url.slice(before.length, url.length - after.length));
  });

  const check = (u) => {
    if (u.protocol !== 'https:' || u.username || u.password || u.port) throw new BlockedUrl('address not allowed');
    // Only www. may differ from a listed host. IP addresses and local names are never listed.
    if (!allowedHosts.has(bare(u.hostname))) throw new BlockedUrl('host not in the library index');
  };

  async function open(url, method, signal) {
    let current = new URL(url);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      check(current);
      const res = await f(current.href, {
        method,
        redirect: 'manual',
        signal,
        headers: { 'user-agent': 'devtools-catalog-mcp/1.0', accept: 'text/plain, application/json, text/markdown' },
      });
      if (res.status >= 300 && res.status < 400) {
        const next = res.headers.get('location');
        await res.body?.cancel().catch(() => {});
        if (!next) throw new Error(`HTTP ${res.status}`);
        current = new URL(next, current);
        continue;
      }
      return res;
    }
    throw new Error('too many redirects');
  }

  async function text(url) {
    if (!allowedUrls.has(url)) throw new BlockedUrl('address not in the library index');
    const res = await open(url, 'GET', AbortSignal.timeout(timeout));
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      throw new Error(`HTTP ${res.status}`);
    }
    return readCapped(res, maxBytes);
  }

  /** Asks for the headers only. */
  async function status(url, signal) {
    if (!fits(url)) throw new BlockedUrl('address does not fit an install pattern');
    const res = await open(url, 'HEAD', signal);
    await res.body?.cancel().catch(() => {});
    // Some sites answer a missing file with a page instead of a 404.
    if (res.ok && !/json/i.test(res.headers.get('content-type') || '')) return 404;
    return res.status;
  }

  return Object.assign(text, { status });
}

async function readCapped(res, maxBytes) {
  if (Number(res.headers.get('content-length')) > maxBytes) {
    await res.body?.cancel().catch(() => {});
    throw new Error('response too large');
  }
  if (!res.body) return '';
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.length;
    if (size > maxBytes) throw new Error('response too large'); // leaving the loop cancels the stream
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}
