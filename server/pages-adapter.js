// Runs a Node-style (req, res) handler, the kind Vercel calls, as a Cloudflare Pages function.
// Only what the handlers in api/ use is here: headers, method, query, the body as a stream, and
// setHeader / status / json / end on the way back.

const MAX_READ = 64 * 1024;

export function toPagesFunction(handler) {
  return async function onRequest({ request }) {
    const url = new URL(request.url);
    const headers = Object.fromEntries(request.headers);
    // Cloudflare sets this one itself, so a caller cannot fake it. The others can be faked here.
    delete headers['x-forwarded-for'];
    headers['x-real-ip'] = request.headers.get('cf-connecting-ip') || 'unknown';

    const req = {
      method: request.method,
      url: url.pathname + url.search,
      query: Object.fromEntries(url.searchParams),
      headers,
      readableEnded: !request.body,
      destroyed: false,
      destroy() { this.destroyed = true; },
      async *[Symbol.asyncIterator]() {
        const reader = request.body.getReader();
        let size = 0;
        try {
          for (;;) {
            const { done, value } = await reader.read();
            if (done) return;
            size += value.length;
            yield value;
            if (size > MAX_READ) return;
          }
        } finally {
          reader.cancel().catch(() => {});
        }
      },
    };

    return new Promise((resolve, reject) => {
      const out = new Headers();
      const res = {
        statusCode: 200,
        setHeader(name, value) { out.set(name, String(value)); return res; },
        status(code) { res.statusCode = code; return res; },
        json(body) {
          if (!out.has('content-type')) out.set('content-type', 'application/json; charset=utf-8');
          return res.end(JSON.stringify(body));
        },
        end(body) {
          out.delete('connection'); // not allowed on a Worker response
          resolve(new Response([204, 304].includes(res.statusCode) ? null : body ?? null, { status: res.statusCode, headers: out }));
        },
      };
      Promise.resolve(handler(req, res)).catch(reject);
    });
  };
}
