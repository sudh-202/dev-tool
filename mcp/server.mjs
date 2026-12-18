#!/usr/bin/env node
// Design Library MCP server (stdio, zero dependencies, Node 18+).
//
// Lets Claude browse the catalog in public/library/index.json and talk to the sites in it:
// read their llms.txt, search their component registries and pull component source.
//
//   claude mcp add design-library -- node /path/to/dev-tool/mcp/server.mjs
//
// Env: DESIGN_LIBRARY_URL  catalog URL to use instead of the bundled file
//                          (e.g. https://your-site.vercel.app/library/index.json)

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { isIP } from 'node:net';

const HERE = dirname(fileURLToPath(import.meta.url));
const LOCAL_CATALOG = join(HERE, '..', 'public', 'library', 'index.json');
const DIRECTORY_URL = 'https://ui.shadcn.com/r/registries.json';
const MAX_TEXT = 30000;
const FETCH_TIMEOUT_MS = 15000;
const UA = 'design-library-mcp/1.0';

// ───────────────────────── catalog ─────────────────────────

let catalogCache;
const loadCatalog = async () => {
  if (catalogCache) return catalogCache;
  const remote = process.env.DESIGN_LIBRARY_URL;
  const raw = remote ? await (await fetchWithTimeout(remote)).text() : await readFile(LOCAL_CATALOG, 'utf8');
  catalogCache = JSON.parse(raw);
  return catalogCache;
};

let directoryCache;
const loadDirectory = async () => {
  if (directoryCache) return directoryCache;
  const res = await fetchWithTimeout(DIRECTORY_URL);
  if (!res.ok) throw new Error(`shadcn registry directory returned ${res.status}`);
  directoryCache = await res.json();
  return directoryCache;
};

// ───────────────────────── network safety ─────────────────────────
// Only talk to hosts that appear in the catalog or the shadcn registry directory, over https,
// never to IP literals or localhost. The model supplies ids and paths, not arbitrary URLs.

const hostOf = (u) => {
  try { return new URL(u).hostname.toLowerCase(); } catch { return null; }
};

const allowedHosts = async () => {
  const hosts = new Set();
  const { sources } = await loadCatalog();
  for (const s of sources) {
    for (const key of ['url', 'llmsTxt', 'llmsFullTxt', 'registryIndex', 'registryItem']) {
      const h = s[key] && hostOf(s[key].replace('{name}', 'x'));
      if (h) hosts.add(h);
    }
  }
  try {
    for (const r of await loadDirectory()) {
      const h = hostOf((r.url || '').replace('{name}', 'x'));
      if (h) hosts.add(h);
      const home = hostOf(r.homepage || '');
      if (home) hosts.add(home);
    }
  } catch { /* directory is optional */ }
  return hosts;
};

const assertSafe = async (url) => {
  const u = new URL(url);
  if (u.protocol !== 'https:') throw new Error('Only https URLs are allowed');
  const host = u.hostname.toLowerCase();
  if (isIP(host) || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Refusing to fetch an IP address or local host');
  }
  if (!(await allowedHosts()).has(host)) {
    throw new Error(`${host} is not in the design library catalog or the shadcn registry directory`);
  }
};

async function fetchWithTimeout(url, init = {}) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: ctl.signal, headers: { 'user-agent': UA, accept: '*/*', ...(init.headers || {}) } });
  } finally {
    clearTimeout(timer);
  }
}

const safeFetchText = async (url) => {
  await assertSafe(url);
  const res = await fetchWithTimeout(url, { redirect: 'follow' });
  // A redirect may leave the allowlist; check where we ended up.
  if (res.url && res.url !== url) await assertSafe(res.url);
  if (!res.ok) throw new Error(`${url} returned HTTP ${res.status}`);
  const type = res.headers.get('content-type') || '';
  const body = await res.text();
  return { type, body };
};

const htmlToText = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<\/(p|div|h[1-6]|li|tr|section|header|footer)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n\s*\n+/g, '\n\n')
    .trim();

const page = (text, offset = 0) => {
  const slice = text.slice(offset, offset + MAX_TEXT);
  const more = offset + MAX_TEXT < text.length;
  return more
    ? `${slice}\n\n[truncated: showing characters ${offset}-${offset + slice.length} of ${text.length}. Call again with offset=${offset + MAX_TEXT} for more.]`
    : slice;
};

const findSource = async (id) => {
  const { sources } = await loadCatalog();
  const s = sources.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown source "${id}". Known ids: ${sources.map((x) => x.id).join(', ')}`);
  return s;
};

const summarize = (s) =>
  `${s.id} — ${s.name} [${s.kind}]\n  ${s.description}\n  tags: ${s.tags.join(', ')} | frameworks: ${s.frameworks.join(', ')}\n  best for: ${s.bestFor}\n  site: ${s.url}${s.llmsTxt ? ' | llms.txt: yes' : ''}${s.registryIndex ? ' | registry: yes' : ''}`;

// ───────────────────────── tools ─────────────────────────

const tools = {
  list_sources: {
    description:
      'List UI/design/component sources in the design library. Filter by kind, tag, framework or free text. Call this first when asked to build UI, then let the user choose between 2-3 matches.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Free text matched against name, description, tags and best-for' },
        kind: { type: 'string', description: 'component-library | animated-components | css-framework | blocks | community-marketplace | directory' },
        tag: { type: 'string', description: 'Exact tag, e.g. "animation", "forms", "landing-page"' },
        framework: { type: 'string', description: 'e.g. react, nextjs, vite, any' },
      },
    },
    async run({ query, kind, tag, framework } = {}) {
      const { sources } = await loadCatalog();
      const q = query?.toLowerCase();
      const out = sources.filter((s) =>
        (!kind || s.kind === kind) &&
        (!tag || s.tags.includes(tag.toLowerCase())) &&
        (!framework || s.frameworks.includes(framework.toLowerCase()) || s.frameworks.includes('any')) &&
        (!q || [s.name, s.description, s.bestFor, ...s.tags].join(' ').toLowerCase().includes(q))
      );
      return out.length ? out.map(summarize).join('\n\n') : 'No sources match. Try fewer filters, or use list_registries to search the shadcn directory.';
    },
  },

  get_source: {
    description: 'Full catalog entry for one source: install command, docs endpoints, what it is best and worst for.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
    async run({ id }) {
      return JSON.stringify(await findSource(id), null, 2);
    },
  },

  fetch_docs: {
    description:
      'Read documentation straight from a source\'s site. what="llms" (llms.txt index of docs), "llms-full" (full docs, large), "registry-index" (component list) or "page" (a path on the site, HTML converted to text). Long output is paged with offset.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        what: { type: 'string', enum: ['llms', 'llms-full', 'registry-index', 'page'] },
        path: { type: 'string', description: 'For what="page": a path like /docs/components/button (same site only)' },
        offset: { type: 'number', description: 'Character offset for paging' },
      },
      required: ['id', 'what'],
    },
    async run({ id, what, path, offset = 0 }) {
      const s = await findSource(id);
      let url;
      if (what === 'llms') url = s.llmsTxt;
      else if (what === 'llms-full') url = s.llmsFullTxt;
      else if (what === 'registry-index') url = s.registryIndex;
      else if (what === 'page') url = new URL(path || '/', s.url).toString();
      if (!url) throw new Error(`${s.name} has no ${what} endpoint in the catalog. Try what="page".`);
      if (what === 'page' && hostOf(url) !== hostOf(s.url)) throw new Error('path must stay on the source\'s own site');
      const { type, body } = await safeFetchText(url);
      const text = type.includes('html') ? htmlToText(body) : body;
      return page(text, offset);
    },
  },

  search_registry: {
    description:
      'Search a source for components by name/keyword. Uses its registry index when it has one, otherwise greps its llms.txt. Returns matching names with how to fetch each.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Source id. Omit to search every source that has a registry index or llms.txt' },
        query: { type: 'string' },
      },
      required: ['query'],
    },
    async run({ id, query }) {
      const q = query.toLowerCase();
      const { sources } = await loadCatalog();
      const targets = id ? [await findSource(id)] : sources.filter((s) => s.registryIndex || s.llmsTxt);
      const lines = [];

      await Promise.all(targets.map(async (s) => {
        try {
          if (s.registryIndex) {
            const { body } = await safeFetchText(s.registryIndex);
            const json = JSON.parse(body);
            const items = Array.isArray(json) ? json : json.items || [];
            for (const it of items) {
              const hay = `${it.name} ${it.title || ''} ${it.description || ''}`.toLowerCase();
              if (hay.includes(q)) lines.push(`${s.id}: ${it.name}${it.description ? ` — ${it.description}` : ''} (get_component id=${s.id} name=${it.name})`);
            }
          } else if (s.llmsTxt) {
            const { body } = await safeFetchText(s.llmsTxt);
            for (const line of body.split('\n')) {
              if (line.toLowerCase().includes(q) && line.trim().startsWith('-')) lines.push(`${s.id}: ${line.trim()}`);
            }
          }
        } catch (e) {
          lines.push(`${s.id}: (could not search: ${e.message})`);
        }
      }));

      if (!lines.length) return `No components matching "${query}".`;
      return lines.slice(0, 60).join('\n') + (lines.length > 60 ? `\n… ${lines.length - 60} more` : '');
    },
  },

  get_component: {
    description:
      'Fetch a component\'s source from a source\'s registry (shadcn-style registry item JSON: files with code, dependencies, registryDependencies). Use after search_registry. Then install with the source\'s install command rather than pasting code by hand.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' }, name: { type: 'string' }, offset: { type: 'number' } },
      required: ['id', 'name'],
    },
    async run({ id, name, offset = 0 }) {
      const s = await findSource(id);
      if (!s.registryItem) throw new Error(`${s.name} has no registry item endpoint. Use fetch_docs with what="page" for its docs.`);
      if (!/^[a-z0-9][a-z0-9._-]*$/i.test(name)) throw new Error('Invalid component name');
      const { body } = await safeFetchText(s.registryItem.replace('{name}', name));
      return page(body, offset);
    },
  },

  list_registries: {
    description:
      'Search the live shadcn registry directory (community registries installable with the shadcn CLI). Returns name, homepage, description and health score. Use to discover libraries beyond the curated catalog.',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string' }, limit: { type: 'number', description: 'Default 15, max 50' } },
    },
    async run({ query, limit = 15 }) {
      const dir = await loadDirectory();
      const q = query?.toLowerCase();
      const hits = dir
        .filter((r) => !q || `${r.name} ${r.description || ''} ${r.homepage || ''}`.toLowerCase().includes(q))
        .sort((a, b) => (b.health?.score ?? 0) - (a.health?.score ?? 0))
        .slice(0, Math.min(Math.max(limit, 1), 50));
      if (!hits.length) return 'No registries match.';
      return hits
        .map((r) => `${r.name}  (health ${Math.round(r.health?.score ?? 0)}/100)\n  ${r.homepage}\n  ${r.description || ''}\n  install: npx shadcn@latest add ${r.name}/<component>\n  item url: ${r.url}`)
        .join('\n\n');
    },
  },
};

// ───────────────────────── JSON-RPC over stdio ─────────────────────────

const send = (msg) => process.stdout.write(JSON.stringify(msg) + '\n');

const handle = async (msg) => {
  const { id, method, params } = msg;
  const reply = (result) => id !== undefined && send({ jsonrpc: '2.0', id, result });
  const fail = (code, message) => id !== undefined && send({ jsonrpc: '2.0', id, error: { code, message } });

  switch (method) {
    case 'initialize':
      return reply({
        protocolVersion: params?.protocolVersion || '2025-03-26',
        capabilities: { tools: {} },
        serverInfo: { name: 'design-library', version: '1.0.0' },
      });
    case 'ping':
      return reply({});
    case 'tools/list':
      return reply({
        tools: Object.entries(tools).map(([name, t]) => ({ name, description: t.description, inputSchema: t.inputSchema })),
      });
    case 'tools/call': {
      const tool = tools[params?.name];
      if (!tool) return fail(-32602, `Unknown tool ${params?.name}`);
      try {
        const text = await tool.run(params.arguments || {});
        return reply({ content: [{ type: 'text', text: String(text) }] });
      } catch (e) {
        return reply({ content: [{ type: 'text', text: `Error: ${e.message}` }], isError: true });
      }
    }
    default:
      if (id !== undefined) fail(-32601, `Method not found: ${method}`);
  }
};

let buffer = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buffer += chunk;
  let nl;
  while ((nl = buffer.indexOf('\n')) >= 0) {
    const line = buffer.slice(0, nl).trim();
    buffer = buffer.slice(nl + 1);
    if (!line) continue;
    try { void handle(JSON.parse(line)); } catch { send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); }
  }
});
