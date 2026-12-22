// A stand-in for the Neon Data API, for tests without the real database.
//
//   node scripts/mock-data-api.mjs path/to/public_tools.json
//   PORT=7782 (default), HOST is always 127.0.0.1
//
// Serves /token/anonymous, /public_tools, /github_picks and /ai_skills. Every data/facts/*.json is
// laid over the rows by url, as if neon-agent-catalog.sql had been run. Add --before to skip that
// and serve the table as it is without the new columns.
//
// Test switches (POST):
//   /__test/add-row   {"table":"public_tools","row":{...}}   add a row
//   /__test/down      {"down":true|false,"mode":"error"|"hang","tables":["public_tools"]}
//                     no "tables" = everything including the token
//   /__test/reset     back to the start
// GET /__test/stats   how often each address was asked

import { createServer } from 'node:http';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const FACT_COLUMNS = {
  use_cases: [], component_types: [], pricing: 'unknown', pricing_note: null, license: null, install: null, source_url: null, checked_at: null,
};
const defaults = () => structuredClone(FACT_COLUMNS);

export function readFacts(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.json')).sort()
    .flatMap((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')));
}

/** The rows after the SQL: new columns with their defaults, then the facts for the same url. */
export function overlay(rows, facts) {
  const byUrl = new Map(facts.map((x) => [x.url, x]));
  let applied = 0;
  const out = rows.map((r) => {
    const row = { ...defaults(), ...r };
    const x = byUrl.get(r.url);
    if (!x) return row;
    applied += 1;
    for (const k of Object.keys(FACT_COLUMNS)) if (x[k] !== undefined && x[k] !== null) row[k] = x[k];
    if (x.description) row.description = x.description;
    if (x.tags?.length && !r.tags?.length) row.tags = x.tags;
    // A full corrected list for rows that had wrong tags: replaces, never merges.
    if (x.tags_replace?.length && r.tags?.length) row.tags = x.tags_replace;
    return row;
  });
  return { rows: out, applied };
}

export function createMock({ tables = {} } = {}) {
  const start = { public_tools: [], github_picks: [], ai_skills: [], ...tables };
  let data = structuredClone(start);
  let down = null;
  let hits = {};

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://local');
    const reply = (status, body) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(body));
    };
    if (url.pathname.startsWith('/__test/')) {
      const what = url.pathname.slice(8);
      if (what === 'stats') return reply(200, hits);
      let text = '';
      for await (const c of req) text += c;
      let body;
      try { body = text ? JSON.parse(text) : {}; } catch { return reply(400, { message: 'bad json' }); }
      if (what === 'reset') { data = structuredClone(start); down = null; hits = {}; return reply(200, { ok: true }); }
      if (what === 'down') { down = body.down === false ? null : { mode: body.mode || 'error', tables: body.tables }; return reply(200, { down: !!down }); }
      if (what === 'add-row') {
        const table = body.table || 'public_tools';
        if (!data[table] || !body.row) return reply(400, { message: 'need table and row' });
        const now = new Date().toISOString();
        const row = { id: randomUUID(), created_at: now, ...(table === 'public_tools' ? { ...defaults(), description: null, category: 'Other', tags: [], logo_url: null, rating: null, sort_order: 0, updated_at: now } : {}), ...body.row };
        data[table].push(row);
        return reply(200, row);
      }
      return reply(404, { message: 'unknown switch' });
    }

    const name = url.pathname.slice(1);
    hits[name] = (hits[name] || 0) + 1;
    if (down && (!down.tables || down.tables.includes(name))) {
      if (down.mode === 'hang') return undefined; // never answers
      return reply(503, { message: 'database is down' });
    }
    if (name === 'token/anonymous') return reply(200, { token: 'mock-anonymous-token', expires_at: Math.floor(Date.now() / 1000) + 900 });
    if (req.method !== 'GET') return reply(405, { message: 'read only' });
    if (req.headers.authorization !== 'Bearer mock-anonymous-token') return reply(401, { message: 'missing token' });
    if (!data[name]) return reply(404, { code: 'PGRST205', message: `Could not find the table 'public.${name}' in the schema cache` });
    let rows = data[name];
    const order = (url.searchParams.get('order') || '').split(',').filter(Boolean).map((o) => o.split('.')[0]);
    if (order.length) rows = [...rows].sort((a, b) => { for (const k of order) { if (a[k] < b[k]) return -1; if (a[k] > b[k]) return 1; } return 0; });
    return reply(200, rows);
  });

  return {
    server,
    listen: (port = 0) => new Promise((done) => { server.listen(port, '127.0.0.1', () => done(`http://127.0.0.1:${server.address().port}`)); }),
    close: () => new Promise((done) => { server.closeAllConnections?.(); server.close(done); }),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const before = args.includes('--before');
  const snapshot = args.find((a) => !a.startsWith('--'));
  if (!snapshot) {
    console.error('Usage: node scripts/mock-data-api.mjs path/to/public_tools.json [--before]');
    process.exit(1);
  }
  const rows = JSON.parse(readFileSync(snapshot, 'utf8'));
  const facts = before ? [] : readFacts(fileURLToPath(new URL('../data/facts', import.meta.url)));
  const laid = before ? { rows, applied: 0 } : overlay(rows, facts);
  const mock = createMock({ tables: { public_tools: laid.rows } });
  const url = await mock.listen(Number(process.env.PORT) || 7782);
  console.log(`Mock Data API on ${url}: ${rows.length} tools, facts laid over ${laid.applied} of them${before ? ' (before the SQL)' : ` (${facts.length} facts read)`}`);
}
