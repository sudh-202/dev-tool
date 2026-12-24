// Answers for one file that scripts/pages-media.mjs cut into parts, byte ranges included. Only those files reach
// this code (_routes.json in the build); everything else is a plain static file.
const TYPES = { glb: 'model/gltf-binary', mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4' };

/** The bytes asked for as [start, end], null for the whole file, or false when the range cannot be served. */
export function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header || '');
  if (!m || (!m[1] && !m[2])) return null;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  return start >= size || start > end ? false : [start, end];
}

export async function joinParts({ request, env, waitUntil }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
  const url = new URL(request.url);
  const asset = (suffix) => env.ASSETS.fetch(new URL(url.pathname + suffix, url.origin));
  const info = await asset('.parts.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!info) return env.ASSETS.fetch(request);

  const etag = `"${info.etag}"`;
  const headers = new Headers({
    'content-type': TYPES[url.pathname.split('.').pop()] || 'application/octet-stream',
    'cache-control': 'public, max-age=3600, must-revalidate',
    'accept-ranges': 'bytes',
    etag,
    'x-content-type-options': 'nosniff',
  });
  if (request.headers.get('if-none-match')?.replace(/^W\//, '') === etag) return new Response(null, { status: 304, headers });

  const ifRange = request.headers.get('if-range');
  const range = ifRange && ifRange !== etag ? null : parseRange(request.headers.get('range'), info.size);
  if (range === false) {
    headers.set('content-range', `bytes */${info.size}`);
    return new Response(null, { status: 416, headers });
  }
  const [start, end] = range || [0, info.size - 1];
  headers.set('content-length', String(end - start + 1));
  if (range) headers.set('content-range', `bytes ${start}-${end}/${info.size}`);
  const status = range ? 206 : 200;
  if (request.method === 'HEAD') return new Response(null, { status, headers });

  const { readable, writable } = typeof FixedLengthStream === 'undefined' ? new TransformStream() : new FixedLengthStream(end - start + 1);
  const copy = (async () => {
    for (let i = Math.floor(start / info.part); i * info.part <= end; i++) {
      const res = await asset(`.part${i}`);
      if (!res.ok) throw new Error(`part ${i}: ${res.status}`);
      const from = Math.max(0, start - i * info.part);
      const to = Math.min(info.part, end + 1 - i * info.part);
      if (from === 0 && to === Math.min(info.part, info.size - i * info.part)) {
        await res.body.pipeTo(writable, { preventClose: true });
      } else {
        const writer = writable.getWriter();
        await writer.write(new Uint8Array(await res.arrayBuffer()).subarray(from, to));
        writer.releaseLock();
      }
    }
    await writable.close();
  })().catch((e) => writable.abort(e).catch(() => {}));
  waitUntil?.(copy);
  return new Response(readable, { status, headers });
}
