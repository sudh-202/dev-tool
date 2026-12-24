// GET /api/visitor-token: the short-lived anonymous token signed-out visitors read the shared
// catalog with. Neon Auth hands it to browsers only on the web addresses registered there, so the
// site's own server asks for it. The token is the same public one Neon gives any visitor.
let last = null; // { body, expiresAt }

export async function onRequestGet({ env }) {
  const now = Date.now();
  if (!last || last.expiresAt - 90_000 < now) {
    try {
      const r = await fetch(`${(env.VITE_NEON_AUTH_URL || '').replace(/\/+$/, '')}/token/anonymous`, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(6_000),
      });
      const d = r.ok ? await r.json() : null;
      if (!d?.token) return Response.json({ error: 'No visitor token right now' }, { status: 502, headers: { 'cache-control': 'no-store' } });
      const expiresAt = (Number(d.expires_at) || 0) * 1000 || now + 5 * 60_000;
      last = { body: { token: d.token, expires_at: Math.floor(expiresAt / 1000) }, expiresAt };
    } catch {
      return Response.json({ error: 'No visitor token right now' }, { status: 502, headers: { 'cache-control': 'no-store' } });
    }
  }
  const maxAge = Math.max(0, Math.floor((last.expiresAt - now) / 1000) - 60);
  return Response.json(last.body, { headers: { 'cache-control': `private, max-age=${maxAge}` } });
}
