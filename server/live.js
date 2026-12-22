// Reads the owner-managed tables from Neon's Data API with the public anonymous token, the same
// way the site does for signed-out visitors (src/integrations/neon/client.ts). Read only.
//
// Kept in memory for 5 minutes per server instance. When a refresh fails, the last good copy is
// used and the answer says so.

const TTL_MS = 5 * 60_000;
const RETRY_AFTER_FAILURE_MS = 20_000;
const FETCH_TIMEOUT_MS = 6_000;
// With a copy in hand, wait only this long for a newer one.
const REFRESH_PATIENCE_MS = 2_500;
const MAX_BYTES = 8 * 1024 * 1024;

const TABLES = {
  public_tools: 'order=sort_order.asc,title.asc',
  github_picks: 'order=created_at.asc',
  ai_skills: 'order=created_at.asc',
};

export function createLiveSource({ apiUrl, authUrl, fetch: f = fetch, now = Date.now, ttl = TTL_MS, timeout = FETCH_TIMEOUT_MS, patience = REFRESH_PATIENCE_MS, retryAfter = RETRY_AFTER_FAILURE_MS } = {}) {
  const base = (apiUrl || '').replace(/\/+$/, '');
  const auth = (authUrl || '').replace(/\/+$/, '');
  let token = null; // { value, expiresAt }
  const copies = {}; // table -> { rows, at }
  let state = null; // { triedAt, failed: string[] }
  let inflight = null;

  const get = (url, headers) => f(url, { headers: { accept: 'application/json', ...headers }, signal: AbortSignal.timeout(timeout) });

  async function getToken() {
    if (token && token.expiresAt - 30_000 > now()) return token.value;
    const r = await get(`${auth}/token/anonymous`);
    if (!r.ok) throw new Error(`token ${r.status}`);
    const d = await r.json();
    if (!d?.token) throw new Error('no token');
    token = { value: d.token, expiresAt: (Number(d.expires_at) || 0) * 1000 || now() + 5 * 60_000 };
    return token.value;
  }

  async function readTable(name) {
    for (let attempt = 0; ; attempt += 1) {
      const value = await getToken();
      const r = await get(`${base}/${name}?select=*&${TABLES[name]}&limit=5000`, { authorization: `Bearer ${value}` });
      if (r.status === 401 && attempt === 0) {
        if (token?.value === value) token = null;
        continue;
      }
      if (!r.ok) {
        // The two extra tables are optional: "no such table" is an empty list, not a failure.
        const code = await r.json().then((b) => b?.code, () => null);
        if (name !== 'public_tools' && (code === 'PGRST205' || code === '42P01')) return [];
        throw new Error(`${name} ${r.status}`);
      }
      const text = await r.text();
      if (text.length > MAX_BYTES) throw new Error(`${name} too large`);
      const rows = JSON.parse(text);
      if (!Array.isArray(rows)) throw new Error(`${name} is not a list`);
      // An empty main table means a broken permission or project, not an empty catalog.
      if (name === 'public_tools' && !rows.length) throw new Error('public_tools is empty');
      return rows;
    }
  }

  async function refresh() {
    const failed = [];
    if (!base || !auth) {
      failed.push(...Object.keys(TABLES));
    } else {
      // One token request first, so three tables do not ask for three tokens.
      await getToken().catch(() => {});
      await Promise.all(Object.keys(TABLES).map(async (name) => {
        try {
          copies[name] = { rows: await readTable(name), at: now() };
        } catch {
          failed.push(name);
        }
      }));
    }
    state = { triedAt: now(), failed };
  }

  const snapshot = () => {
    const failed = state?.failed ?? Object.keys(TABLES);
    return {
      tables: Object.fromEntries(Object.keys(TABLES).map((n) => [n, copies[n]?.rows ?? []])),
      // Tables with nothing at all to show, and tables showing an older copy.
      missing: failed.filter((n) => !copies[n]),
      stale: failed.filter((n) => copies[n]).map((n) => ({ table: n, at: copies[n].at })),
      version: Object.keys(TABLES).map((n) => copies[n]?.at ?? 0).join('.'),
    };
  };

  return async function load() {
    const wait = state?.failed.length ? retryAfter : ttl;
    if (!state || now() - state.triedAt >= wait) {
      inflight ??= refresh().finally(() => { inflight = null; });
    }
    if (inflight) {
      if (copies.public_tools) {
        let timer;
        await Promise.race([inflight, new Promise((done) => { timer = setTimeout(done, patience); })]);
        clearTimeout(timer);
      } else {
        await inflight;
      }
    }
    return snapshot();
  };
}
