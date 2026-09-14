import { createClient, SupabaseAuthAdapter } from "@neondatabase/neon-js";
import type { Database } from './types';

const NEON_AUTH_URL = import.meta.env.VITE_NEON_AUTH_URL || "";
const NEON_DATA_API_URL = import.meta.env.VITE_NEON_DATA_API_URL || "";

if (!NEON_AUTH_URL || !NEON_DATA_API_URL) {
  console.warn("Neon is not fully configured. Set VITE_NEON_AUTH_URL and VITE_NEON_DATA_API_URL in your .env file.");
}

// This talks to Neon only. SupabaseAuthAdapter is an export of @neondatabase/neon-js --
// Neon's own name for the adapter that gives its auth client (.signInWithPassword, .signUp,
// .getSession, .signOut) the same method shape the Supabase JS client has, so code written
// against that shape ports over unchanged. Underneath it is Neon Auth, i.e. Better Auth.
// Reach the raw Better Auth client with neon.auth.getBetterAuthInstance().
export const neon = createClient<Database>({
  auth: { adapter: SupabaseAuthAdapter(), url: NEON_AUTH_URL },
  dataApi: { url: NEON_DATA_API_URL },
});
