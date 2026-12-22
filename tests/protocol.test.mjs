import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimit, originAllowed } from '../server/protocol.js';
import { startServer } from './helpers.mjs';

let s;
before(async () => { s = await startServer(); });
after(() => s.close());

const V = 'io.modelcontextprotocol/protocolVersion';
const C = 'io.modelcontextprotocol/clientCapabilities';
const modern = (method, params = {}, o = {}) => ({
  body: { jsonrpc: '2.0', id: 1, method, params: { ...params, _meta: { [V]: '2026-07-28', [C]: {}, ...o.meta } } },
  headers: { 'mcp-protocol-version': '2026-07-28', 'mcp-method': method, ...(params.name ? { 'mcp-name': params.name } : {}), ...o.headers },
});
const send = (m) => s.post(m.body, m.headers);
const legacy = (method, params, id = 1) => ({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) });

// ───────── older clients ─────────

test('initialize works for every older version and offers the newest one otherwise', async () => {
  for (const [asked, got] of [['2025-03-26', '2025-03-26'], ['2025-06-18', '2025-06-18'], ['2025-11-25', '2025-11-25'], ['2024-11-05', '2025-11-25'], ['2099-01-01', '2025-11-25'], [undefined, '2025-11-25']]) {
    const r = await s.post(legacy('initialize', { protocolVersion: asked, capabilities: {}, clientInfo: { name: 't', version: '1' } }));
    assert.equal(r.status, 200);
    assert.equal(r.json.result.protocolVersion, got);
    assert.equal(r.json.result.serverInfo.name, 'devtools-catalog');
    assert.ok(r.json.result.capabilities.tools);
    assert.ok(r.json.result.instructions.length < 4096);
    assert.equal(r.headers['mcp-session-id'], undefined);
  }
});

test('the older flow: initialized, ping, list, call', async () => {
  const h = { 'mcp-protocol-version': '2025-11-25' };
  const n = await s.post({ jsonrpc: '2.0', method: 'notifications/initialized' }, h);
  assert.deepEqual([n.status, n.text], [202, '']);
  assert.deepEqual((await s.post(legacy('ping'), h)).json, { jsonrpc: '2.0', id: 1, result: {} });
  const list = await s.post(legacy('tools/list'), h);
  assert.match(list.headers['content-type'], /^application\/json/);
  assert.equal(list.json.result.tools.length, 4);
  assert.equal(list.json.result.resultType, undefined);
  const c = await s.post(legacy('tools/call', { name: 'list_categories', arguments: {} }, 'abc'), h);
  assert.equal(c.json.id, 'abc');
  assert.match(c.json.result.content[0].text, /entries in the DevTools catalog/);
});

test('no version header means 2025-03-26', async () => {
  assert.equal((await s.post(legacy('tools/list'))).status, 200);
});

test('unknown method: error in a 200 for older clients, 404 for new ones', async () => {
  const a = await s.post(legacy('resources/list'));
  assert.deepEqual([a.status, a.json.error.code], [200, -32601]);
  const b = await send(modern('resources/list'));
  assert.deepEqual([b.status, b.json.error.code], [404, -32601]);
  for (const gone of ['initialize', 'ping']) assert.equal((await send(modern(gone))).status, 404, gone);
});

// ───────── 2026-07-28 ─────────

test('server/discover', async () => {
  const r = await send(modern('server/discover'));
  assert.equal(r.status, 200);
  const x = r.json.result;
  assert.equal(x.resultType, 'complete');
  assert.ok(x.supportedVersions.includes('2026-07-28'));
  assert.ok(x.capabilities.tools);
  assert.equal(x._meta['io.modelcontextprotocol/serverInfo'].name, 'devtools-catalog');
  assert.equal(x.cacheScope, 'public');
  assert.ok(Number.isInteger(x.ttlMs) && x.ttlMs >= 0);
});

test('tools/list and tools/call without a handshake', async () => {
  const l = (await send(modern('tools/list'))).json.result;
  assert.deepEqual([l.resultType, l.cacheScope, l.tools.length], ['complete', 'public', 4]);
  const c = (await send(modern('tools/call', { name: 'find_tools', arguments: { need: 'icons' } }))).json.result;
  assert.equal(c.resultType, 'complete');
  assert.match(c.content[0].text, /Free Icons Co/);
  const encoded = modern('tools/call', { name: 'list_categories' }, { headers: { 'mcp-name': `=?base64?${Buffer.from('list_categories').toString('base64')}?=` } });
  assert.equal((await send(encoded)).status, 200);
});

test('headers must agree with the body', async () => {
  const cases = {
    'no version header': modern('tools/list', {}, { headers: { 'mcp-protocol-version': undefined } }),
    'other version header': modern('tools/list', {}, { headers: { 'mcp-protocol-version': '2025-11-25' } }),
    'no method header': modern('tools/list', {}, { headers: { 'mcp-method': undefined } }),
    'other method header': modern('tools/list', {}, { headers: { 'mcp-method': 'tools/call' } }),
    'no name header': modern('tools/call', { name: 'get_tool', arguments: { id: 'x' } }, { headers: { 'mcp-name': undefined } }),
    'other name header': modern('tools/call', { name: 'get_tool', arguments: { id: 'x' } }, { headers: { 'mcp-name': 'find_tools' } }),
  };
  for (const [what, m] of Object.entries(cases)) {
    for (const k of Object.keys(m.headers)) if (m.headers[k] === undefined) delete m.headers[k];
    const r = await send(m);
    assert.deepEqual([r.status, r.json.error.code, r.json.id], [400, -32020, 1], what);
  }
});

test('unsupported versions are refused with the list of supported ones', async () => {
  const r = await send(modern('tools/list', {}, { meta: { [V]: '1900-01-01' }, headers: { 'mcp-protocol-version': '1900-01-01' } }));
  assert.deepEqual([r.status, r.json.error.code], [400, -32022]);
  assert.ok(r.json.error.data.supported.includes('2026-07-28') && r.json.error.data.supported.includes('2025-11-25'));
  assert.equal(r.json.error.data.requested, '1900-01-01');
  assert.equal((await s.post(legacy('tools/list'), { 'mcp-protocol-version': '1999-09-09' })).status, 400);
});

test('missing _meta fields are refused', async () => {
  const a = await s.post(legacy('tools/list'), { 'mcp-protocol-version': '2026-07-28', 'mcp-method': 'tools/list' });
  assert.deepEqual([a.status, a.json.error.code], [400, -32602]);
  const b = await send(modern('tools/list', {}, { meta: { [C]: undefined } }));
  assert.deepEqual([b.status, b.json.error.code], [400, -32602]);
});

// ───────── broken messages ─────────

test('unknown tool and bad arguments', async () => {
  const u = await s.post(legacy('tools/call', { name: 'delete_everything', arguments: {} }));
  assert.equal(u.json.error.code, -32602);
  const b = await s.post(legacy('tools/call', { name: 'find_tools', arguments: { need: 'x'.repeat(301) } }));
  assert.equal(b.json.result.isError, true);
  for (const name of ['__proto__', 'constructor']) assert.equal((await s.post(legacy('tools/call', { name }))).json.error.code, -32602);
});

test('messages that are not JSON-RPC', async () => {
  for (const [body, code] of [['{oops', -32700], ['', -32700], ['"text"', -32600], ['null', -32600], ['{}', -32600], ['{"jsonrpc":"1.0","id":1,"method":"ping"}', -32600], ['{"jsonrpc":"2.0","id":null,"method":"ping"}', -32600], ['{"jsonrpc":"2.0","id":{},"method":"ping"}', -32600], ['{"jsonrpc":"2.0","id":1,"method":5}', -32600], ['{"jsonrpc":"2.0","id":1,"method":"ping","params":[1]}', -32602]]) {
    const r = await s.post(body);
    assert.deepEqual([r.status, r.json.error.code], [400, code], body);
    assert.doesNotMatch(r.text, /at .*\.js|node:/);
  }
});

test('batches: small ones for 2025-03-26 only', async () => {
  const ping = (id) => legacy('ping', undefined, id);
  const ok = await s.post([ping(1), { jsonrpc: '2.0', method: 'notifications/initialized' }, ping(2)]);
  assert.deepEqual(ok.json.map((m) => m.id), [1, 2]);
  assert.equal((await s.post([{ jsonrpc: '2.0', method: 'notifications/initialized' }])).status, 202);
  assert.equal((await s.post(Array.from({ length: 6 }, (_, i) => ping(i)))).status, 400);
  assert.equal((await s.post([])).status, 400);
  assert.equal((await s.post([ping(1)], { 'mcp-protocol-version': '2025-11-25' })).status, 400);
  assert.equal((await s.post([ping(1)], { 'mcp-protocol-version': '2026-07-28' })).status, 400);
});

// ───────── HTTP ─────────

test('GET, DELETE and others get 405', async () => {
  for (const m of ['GET', 'DELETE', 'PUT', 'HEAD']) {
    const r = await s.send(m, { accept: 'text/event-stream' });
    assert.equal(r.status, 405, m);
    assert.equal(r.headers.allow, 'POST, OPTIONS');
  }
});

test('OPTIONS answers a browser preflight without credentials', async () => {
  const r = await s.send('OPTIONS', { origin: 'https://claude.ai', 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type,mcp-protocol-version,mcp-method,mcp-name' });
  assert.equal(r.status, 204);
  assert.equal(r.headers['access-control-allow-origin'], '*');
  assert.equal(r.headers['access-control-allow-credentials'], undefined);
  for (const h of ['content-type', 'mcp-protocol-version', 'mcp-method', 'mcp-name']) assert.ok(r.headers['access-control-allow-headers'].toLowerCase().includes(h), h);
});

test('Origin: real sites and local pages yes, null and nonsense no', async () => {
  for (const ok of [undefined, 'https://claude.ai', 'https://some.example:8443', 'http://localhost:6274', 'http://127.0.0.1:3000', 'http://[::1]:3000']) assert.ok(originAllowed(ok), String(ok));
  for (const bad of ['null', '', 'claude.ai', 'https://', 'https://a.example/path', 'https://a.example, https://b.example', 'http://evil.example', 'http://localhost.evil.example', 'file://', 'javascript:alert(1)', 'https://u:p@a.example']) assert.ok(!originAllowed(bad), bad);
  assert.equal((await s.post(legacy('ping'), { origin: 'null' })).status, 403);
  assert.equal((await s.send('OPTIONS', { origin: 'null' })).status, 403);
  const r = await s.post(legacy('ping'), { origin: 'https://claude.ai' });
  assert.deepEqual([r.status, r.headers['access-control-allow-origin']], [200, '*']);
});

test('a body over 16 KB gets 413, with or without a declared length', async () => {
  const big = JSON.stringify(legacy('ping', { pad: 'x'.repeat(17_000) }));
  assert.equal((await s.post(big)).status, 413);
  assert.equal((await s.post(big, { 'transfer-encoding': 'chunked' })).status, 413);
  assert.equal((await s.post(JSON.stringify(legacy('ping', { pad: 'x'.repeat(15_000) })))).status, 200);
});

test('the body must be JSON by content type', async () => {
  assert.equal((await s.post(legacy('ping'), { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await s.post(legacy('ping'), { 'content-type': 'application/json; charset=utf-8' })).status, 200);
});

test('too many requests get 429 with Retry-After, per caller, for one minute', async () => {
  let t = 0;
  const x = await startServer({ max: 3, now: () => t });
  try {
    const go = (ip) => x.post(legacy('ping'), { 'x-forwarded-for': ip });
    for (let i = 0; i < 3; i += 1) assert.equal((await go('10.0.0.1')).status, 200);
    const r = await go('10.0.0.1');
    assert.equal(r.status, 429);
    assert.ok(Number(r.headers['retry-after']) >= 1 && Number(r.headers['retry-after']) <= 60);
    assert.equal((await go('10.0.0.2')).status, 200);
    t = 60_000;
    assert.equal((await go('10.0.0.1')).status, 200);
  } finally { await x.close(); }
});

test('the counter list does not grow without end', () => {
  const hit = createRateLimit({ max: 1, maxKeys: 10, now: () => 0 });
  for (let i = 0; i < 1000; i += 1) assert.equal(hit(`ip${i}`), 0);
  assert.ok(hit('ip999') > 0);
});

test('a host that already read the body leaves it on req.body', async () => {
  const { createHandler } = await import('../server/protocol.js');
  const handler = createHandler({ callTool: async () => ({ content: [] }) });
  const run = (req) => new Promise((done) => {
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(body) { done({ status: this.statusCode, body }); } };
    // Assigned, not spread: spreading would already read a body that throws.
    handler(Object.assign(Object.create(req), { method: 'POST', headers: { 'content-type': 'application/json' }, readableEnded: true }), res);
  });
  assert.equal((await run({ body: legacy('ping') })).status, 200);
  assert.equal((await run({ body: JSON.stringify(legacy('ping')) })).status, 200);
  assert.equal((await run({ body: Buffer.from(JSON.stringify(legacy('ping'))) })).status, 200);
  assert.equal((await run({ get body() { throw new Error('Invalid JSON'); } })).status, 400);
});
