import { PostgrestClient } from '@supabase/postgrest-js';
import type { Database } from './types';
import { getClerkToken } from '@/lib/clerkToken';

const NEON_DATA_API_URL = import.meta.env.VITE_NEON_DATA_API_URL || "";

if (!NEON_DATA_API_URL) {
  console.warn("Neon Data API is not configured. Set VITE_NEON_DATA_API_URL in your .env file.");
}

const NEON_AUTH_URL = import.meta.env.VITE_NEON_AUTH_URL || "";

// Sign-in is handled by Clerk. Neon is only the database: signed-in requests carry the Clerk
// session JWT as a Bearer token, so Neon must trust Clerk's JWKS
// (Neon Console -> Data API -> Authentication provider -> Clerk).
// The Data API rejects requests with no Authorization header at all, so signed-out visitors
// (who only read the shared catalog) use a short-lived anonymous token from Neon Auth's
// /token/anonymous endpoint. Keep the Neon Auth provider configured and VITE_NEON_AUTH_URL set.
let anonToken: { token: string; expiresAt: number } | null = null;
let anonInflight: Promise<string | null> | null = null;

type AnonymousToken = { token?: string; expires_at?: number };

const readToken = (url: string): Promise<AnonymousToken | null> =>
  fetch(url)
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => (d?.token ? d : null))
    .catch(() => null);

async function getAnonymousToken(): Promise<string | null> {
  if (!NEON_AUTH_URL) return null;
  const now = Date.now();
  if (anonToken && anonToken.expiresAt - 30_000 > now) return anonToken.token;
  if (!anonInflight) {
    // The site's own server first (functions/api/visitor-token.js): Neon answers a browser only on
    // the web addresses registered with it. `vite dev` has no such server, so Neon directly there.
    const direct = `${NEON_AUTH_URL.replace(/\/$/, '')}/token/anonymous`;
    anonInflight = (import.meta.env.DEV ? readToken(direct) : readToken('/api/visitor-token').then((d) => d ?? readToken(direct)))
      .then((d) => {
        if (!d?.token) return null;
        anonToken = { token: d.token, expiresAt: (d.expires_at ?? 0) * 1000 || now + 5 * 60_000 };
        return d.token;
      })
      .catch(() => null)
      .finally(() => { anonInflight = null; });
  }
  return anonInflight;
}

const fetchWithClerkToken: typeof fetch = async (input, init) => {
  const token = (await getClerkToken()) ?? (await getAnonymousToken());
  if (!token) return fetch(input, init);
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${token}`);
  return fetch(input, { ...init, headers });
};

export const neon = new PostgrestClient<Database>(NEON_DATA_API_URL, {
  fetch: fetchWithClerkToken,
});

// Reads of the shared catalog need no account, so they use the anonymous token straight away
// instead of waiting 1-2 s for Clerk to finish loading.
const fetchAnonymous: typeof fetch = async (input, init) => {
  const token = await getAnonymousToken();
  if (!token) return fetch(input, init);
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${token}`);
  return fetch(input, { ...init, headers });
};

export const neonPublic = new PostgrestClient<Database>(NEON_DATA_API_URL, {
  fetch: fetchAnonymous,
});
