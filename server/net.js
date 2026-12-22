// Outbound requests for find_components. The server only ever fetches the addresses written in
// our own library index (public/library/index.json); nothing a caller sends becomes a URL.
// Redirects are followed by hand and must stay on a host from that index.

const MAX_REDIRECTS = 3;

const bare = (host) => host.toLowerCase().replace(/^www\./, '');

export class BlockedUrl extends Error {}

export function createSafeFetch({ urls, fetch: f = fetch, maxBytes = 3 * 1024 * 1024, timeout = 6_000 }) {
  const allowedUrls = new Set(urls);
  const allowedHosts = new Set(urls.map((u) => bare(new URL(u).hostname)));

  const check = (u) => {
    if (u.protocol !== 'https:' || u.username || u.password || u.port) throw new BlockedUrl('address not allowed');
    // Only www. may differ from a listed host. IP addresses and local names are never listed.
    if (!allowedHosts.has(bare(u.hostname))) throw new BlockedUrl('host not in the library index');
  };

  return async function safeFetchText(url) {
    if (!allowedUrls.has(url)) throw new BlockedUrl('address not in the library index');
    const signal = AbortSignal.timeout(timeout);
    let current = new URL(url);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      check(current);
      const res = await f(current.href, {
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
      if (!res.ok) {
        await res.body?.cancel().catch(() => {});
        throw new Error(`HTTP ${res.status}`);
      }
      return readCapped(res, maxBytes);
    }
    throw new Error('too many redirects');
  };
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
