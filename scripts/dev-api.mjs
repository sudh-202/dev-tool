// Runs the functions in api/ on this machine, the way Vercel serves them.
//
//   node scripts/dev-api.mjs                 http://127.0.0.1:7781/api/mcp
//   PORT=7790 node scripts/dev-api.mjs       another port
//
// Reads .env; a variable that is already set wins, so tests can point it at the mock:
//   VITE_NEON_DATA_API_URL=http://127.0.0.1:7782 VITE_NEON_AUTH_URL=http://127.0.0.1:7782 node scripts/dev-api.mjs
//
// CATALOG_TTL_MS=2000 makes new rows show up after 2 seconds instead of 5 minutes.

import { createServer } from 'node:http';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const envFile = new URL('.env', root);
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
  }
}

const routes = new Map();
for (const file of readdirSync(fileURLToPath(new URL('api/', root)))) {
  if (/^[a-z0-9-]+\.js$/.test(file)) routes.set(`/api/${file.slice(0, -3)}`, (await import(new URL(`api/${file}`, root))).default);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://local');
  const handler = routes.get(url.pathname);
  if (!handler) {
    res.statusCode = 404;
    return res.end('Not found');
  }
  // The small helpers Vercel adds.
  req.query = Object.fromEntries(url.searchParams);
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (body) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(body));
    return res;
  };
  const started = Date.now();
  res.on('finish', () => { if (!process.env.QUIET) console.log(`${req.method} ${url.pathname} ${res.statusCode} ${Date.now() - started}ms`); });
  try {
    await handler(req, res);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.statusCode = 500;
    res.end();
  }
});

server.listen(Number(process.env.PORT) || 7781, '127.0.0.1', () => {
  console.log(`API on http://127.0.0.1:${server.address().port} (${[...routes.keys()].join(', ')})`);
});
