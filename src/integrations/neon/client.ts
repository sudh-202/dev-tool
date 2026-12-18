import { PostgrestClient } from '@supabase/postgrest-js';
import type { Database } from './types';
import { getClerkToken } from '@/lib/clerkToken';

const NEON_DATA_API_URL = import.meta.env.VITE_NEON_DATA_API_URL || "";

if (!NEON_DATA_API_URL) {
  console.warn("Neon Data API is not configured. Set VITE_NEON_DATA_API_URL in your .env file.");
}

// Sign-in is handled by Clerk. Neon is only the database: signed-in requests carry the Clerk
// session JWT as a Bearer token, so Neon must trust Clerk's JWKS
// (Neon Console -> Data API -> Authentication provider -> Clerk).
// Signed-out visitors still read the shared catalog: with no token the request goes out without
// an Authorization header and Neon serves it as the `anonymous` role (see neon-public-tools.sql).
const fetchWithClerkToken: typeof fetch = async (input, init) => {
  const token = await getClerkToken();
  if (!token) return fetch(input, init);
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${token}`);
  return fetch(input, { ...init, headers });
};

export const neon = new PostgrestClient<Database>(NEON_DATA_API_URL, {
  fetch: fetchWithClerkToken,
});
