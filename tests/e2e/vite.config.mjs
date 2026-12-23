// The real app with a stand-in for Clerk and a local data API. The normal build never reads this file.
import { join, resolve } from 'node:path';
import react from '@vitejs/plugin-react-swc';
import { defineConfig } from 'vite';
import { API, DATA, HOST, PORTS, ROOT, USERS } from './config.mjs';

const env = {
  VITE_NEON_DATA_API_URL: API,
  VITE_NEON_AUTH_URL: API,
  VITE_CLERK_PUBLISHABLE_KEY: 'pk_test_local',
  VITE_OWNER_USER_ID: USERS.admin.id,
  VITE_ADMIN_EMAILS: '',
};

export default defineConfig({
  root: ROOT,
  // Not the project folder: the real .env files are never read.
  envDir: resolve(ROOT, 'tests/e2e'),
  cacheDir: join(DATA, 'vite'),
  define: {
    ...Object.fromEntries(Object.entries(env).map(([k, v]) => [`import.meta.env.${k}`, JSON.stringify(v)])),
    __E2E_USERS__: JSON.stringify(USERS),
    __E2E_API__: JSON.stringify(API),
  },
  plugins: [react()],
  resolve: { alias: { '@clerk/react': resolve(ROOT, 'tests/e2e/clerk-stub.tsx'), '@': resolve(ROOT, 'src') } },
  server: {
    host: HOST,
    port: PORTS.web,
    strictPort: true,
    // The browser itself refuses to send anything to another computer (pictures and fonts may load).
    headers: { 'Content-Security-Policy': `connect-src 'self' ws://${HOST}:${PORTS.web} ${API}; form-action 'self'; frame-src 'self'` },
    watch: { ignored: ['**/dist/**', '**/graphify-out/**'] },
  },
});
