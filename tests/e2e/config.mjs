// Shared by every part of the local test setup. Nothing here points outside this computer.
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
export const HOST = '127.0.0.1';
const base = Number(process.env.E2E_PORT || 7791); // web, then the data API and Postgres on the next two
export const PORTS = { web: base, api: base + 1, db: base + 2 };
export const WEB = `http://${HOST}:${PORTS.web}`;
export const API = `http://${HOST}:${PORTS.api}`;
/** Throwaway Postgres folder and Vite cache. Made on start, removed on stop. */
const big = '/Volumes/External Storage/AppData';
export const DATA = process.env.E2E_DATA || join(existsSync(big) ? big : tmpdir(), `devtools-e2e-${base}`);
export const PG_BIN = process.env.PG_BIN || '/opt/homebrew/bin';

/** Made-up people. The app sees them through clerk-stub.tsx, the database through their token. */
export const USERS = {
  a: { id: 'user_test_a', name: 'Asha Test', email: 'asha@example.com' },
  b: { id: 'user_test_b', name: 'Ben Test', email: 'ben@example.com' },
  admin: { id: 'user_test_owner', name: 'Olive Owner', email: 'owner@example.com' },
};
