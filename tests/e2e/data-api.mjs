// The part of the Neon Data API (PostgREST) this app uses, in front of the local Postgres.
// Every request runs as role `anonymous` with the fake token's user, so the real policies decide.
import { createServer } from 'node:http';
import { HOST, PORTS, WEB } from './config.mjs';
import { as, sql } from './db.mjs';

const name = (s) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw Object.assign(new Error(`bad name ${s}`), { code: 'PGRST100' });
  return `"${s}"`;
};
const OPS = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' };

/** Test switches: table or function name -> how many more requests fail. */
const failing = new Map();

async function run(req, url, body) {
  const path = url.pathname.slice(1);
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  const { sub } = JSON.parse(Buffer.from(token.split('.')[1] || 'e30', 'base64url').toString() || '{}');
  const vars = {};
  const bind = (v) => {
    const k = `v${Object.keys(vars).length}`;
    vars[k] = v;
    return `:'${k}'`;
  };

  if (path.startsWith('rpc/')) {
    const args = Object.entries(JSON.parse(body || '{}')).map(([k, v]) => `${name(k)} => ${bind(JSON.stringify(v))}::jsonb`);
    const out = await as(sub, `SELECT to_json(public.${name(path.slice(4))}(${args}))`, vars);
    return { data: JSON.parse(out || 'null') };
  }

  const table = `public.${name(path)}`;
  const where = [];
  let order = '';
  let limit = '';
  let cols = '*';
  for (const [k, v] of url.searchParams) {
    if (k === 'select') cols = v === '*' || !v ? '*' : v.split(',').map(name).join(', ');
    else if (k === 'order') order = ` ORDER BY ${v.split(',').map((o) => { const [c, dir] = o.split('.'); return `${name(c)} ${dir === 'desc' ? 'DESC' : 'ASC'}`; })}`;
    else if (k === 'limit') limit = ` LIMIT ${Number(v)}`;
    else if (k === 'offset' || k === 'on_conflict' || k === 'columns') continue;
    else {
      const [, op, value] = v.match(/^(\w+)\.([\s\S]*)$/) || [];
      if (op === 'in') where.push(`${name(k)}::text IN (${[...value.slice(1, -1).matchAll(/"((?:[^"\\]|\\.)*)"|([^,]+)/g)].map((m) => bind(m[1] ?? m[2]))})`);
      else if (op === 'is' && value === 'null') where.push(`${name(k)} IS NULL`);
      else if (OPS[op]) where.push(`${name(k)} ${OPS[op]} ${bind(value)}`);
      else throw Object.assign(new Error(`filter not supported here: ${k}=${v}`), { code: 'PGRST100' });
    }
  }
  const cond = where.length ? ` WHERE ${where.join(' AND ')}` : '';
  const prefer = req.headers.prefer || '';

  if (req.method === 'GET' || req.method === 'HEAD') {
    const count = prefer.includes('count=exact') ? Number(await as(sub, `SELECT count(*) FROM ${table}${cond}`, vars)) : undefined;
    const out = await as(sub, `SELECT coalesce(json_agg(t), '[]') FROM (SELECT ${cols} FROM ${table}${cond}${order}${limit}) t`, vars);
    return { data: JSON.parse(out), count };
  }

  let write;
  if (req.method === 'DELETE') write = `DELETE FROM ${table}${cond}`;
  else {
    const rows = [].concat(JSON.parse(body));
    const fields = [...new Set(rows.flatMap(Object.keys))].map(name);
    if (req.method === 'PATCH') {
      write = `UPDATE ${table} SET (${fields}) = ROW(${fields.map((f) => `(SELECT ${f} FROM json_populate_record(NULL::${table}, ${bind(JSON.stringify(rows[0]))}))`)})${cond}`;
    } else {
      write = `INSERT INTO ${table} (${fields}) SELECT ${fields} FROM json_populate_recordset(NULL::${table}, ${bind(JSON.stringify(rows))})`;
      if (prefer.includes('resolution=')) {
        const target = (url.searchParams.get('on_conflict') || 'id').split(',').map(name);
        write += ` ON CONFLICT (${target}) DO ${prefer.includes('ignore-duplicates') ? 'NOTHING' : `UPDATE SET ${fields.map((f) => `${f} = EXCLUDED.${f}`)}`}`;
      }
    }
  }
  // Like PostgREST: rows only come back (and so must be readable) when the caller asks for them.
  if (!prefer.includes('return=representation')) {
    await as(sub, write, vars);
    return { data: null };
  }
  return { data: JSON.parse(await as(sub, `WITH w AS (${write} RETURNING ${cols}) SELECT coalesce(json_agg(w), '[]') FROM w`, vars)) };
}

/** Fake GitHub answers, so tests never ask the real one. `missing/…` does not exist. */
const stars = (repo) => [...repo].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 90000, 7) + 100;
const github = (path, query) => {
  const repo = path.match(/^\/repos\/([^/]+\/[^/]+)$/)?.[1];
  if (repo?.startsWith('missing/')) return [404, { message: 'Not Found' }];
  if (repo) return [200, { full_name: repo, name: repo.split('/')[1], description: `About ${repo.split('/')[1]}, from the fake GitHub.`, language: 'TypeScript', topics: ['ui', 'components'], stargazers_count: stars(repo) }];
  return [200, { items: [...query.matchAll(/repo:([^\s+]+)/g)].map(([, r]) => ({ full_name: r, stargazers_count: stars(r) })) }];
};

export function startApi() {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, `http://${HOST}`);
    res.setHeader('Access-Control-Allow-Origin', WEB);
    res.setHeader('Access-Control-Allow-Headers', '*, authorization');
    res.setHeader('Access-Control-Allow-Methods', '*');
    res.setHeader('Access-Control-Expose-Headers', 'content-range');
    const reply = (status, data) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json');
      res.end(data === undefined || req.method === 'HEAD' ? undefined : JSON.stringify(data));
    };
    if (req.method === 'OPTIONS') return reply(204);
    let body = '';
    for await (const c of req) body += c;
    try {
      if (url.pathname === '/token/anonymous') return reply(200, { token: `x.${Buffer.from('{"role":"anonymous"}').toString('base64url')}.x`, expires_at: Math.floor(Date.now() / 1000) + 900 });
      if (url.pathname.startsWith('/__github')) return reply(...github(url.pathname.slice(9), url.searchParams.get('q') ?? ''));
      if (url.pathname === '/__test/fail') {
        const { table, method, times } = JSON.parse(body);
        failing.set(`${method} ${table}`, times);
        return reply(200, { ok: true });
      }
      if (url.pathname === '/__test/sql') return reply(200, { out: await sql(body) });

      const key = `${req.method} ${url.pathname.slice(1)}`;
      if (failing.get(key) > 0) {
        failing.set(key, failing.get(key) - 1);
        return reply(503, { code: 'TEST', message: 'The database did not answer (test).' });
      }
      const { data, count } = await run(req, url, body);
      if (count !== undefined) res.setHeader('Content-Range', `*/${count}`);
      if (data === null) return reply(req.method === 'POST' ? 201 : 204);
      if ((req.headers.accept || '').includes('vnd.pgrst.object')) {
        return data.length === 1 ? reply(200, data[0]) : reply(406, { code: 'PGRST116', message: 'Cannot coerce the result to a single JSON object' });
      }
      return reply(200, data);
    } catch (e) {
      const status = { 42501: 403, 23505: 409, '42P01': 404, PGRST100: 400 }[e.code] ?? 400;
      reply(status, e.code === '42P01' ? { code: 'PGRST205', message: `Could not find the table 'public.${url.pathname.slice(1)}' in the schema cache` } : { code: e.code || 'XX000', message: e.message });
    }
  });
  return new Promise((resolve) => server.listen(PORTS.api, HOST, () => resolve(server)));
}
