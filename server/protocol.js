// MCP over Streamable HTTP, stateless, JSON answers only, no dependencies.
//
// Two generations of clients are served on the same address:
//  - 2026-07-28: no handshake. Every request carries its version and capabilities in params._meta
//    and mirrors version, method and tool name in HTTP headers, which must agree with the body.
//    https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http
//  - 2025-03-26, 2025-06-18, 2025-11-25: initialize, notifications/initialized, then requests.
//    No session id is given out, so any server instance can answer any request.

import { INSTRUCTIONS, TOOL_DEFS } from './tools.js';
import { clean } from './text.js';

export const MODERN = '2026-07-28';
export const LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26'];
const SUPPORTED = [MODERN, ...LEGACY];
export const SERVER_INFO = { name: 'devtools-catalog', title: 'DevTools catalog', version: '1.0.0' };
const CAPABILITIES = { tools: {} };
const LIST_TTL_MS = 5 * 60_000;

export const MAX_BODY = 16 * 1024;
const MAX_BATCH = 5;
const BODY_TIMEOUT_MS = 10_000;

const META = 'io.modelcontextprotocol/';

// JSON-RPC and MCP error codes. HTTP-level refusals (403, 405, 413, 415, 429) reuse the HTTP
// number: the spec asks for own codes outside the reserved -32768..-32000 range.
const PARSE = -32700;
const INVALID = -32600;
const NO_METHOD = -32601;
const PARAMS = -32602;
const INTERNAL = -32603;
const HEADER_MISMATCH = -32020;
const BAD_VERSION = -32022;

class RpcError extends Error {
  constructor(status, code, message, data) {
    super(message);
    Object.assign(this, { status, code, data });
  }
}

// ───────────────────────── browser access ─────────────────────────

/**
 * The spec asks servers to check Origin against DNS rebinding: a web page that tricks a browser
 * into reaching a server on the user's own machine or network, using that user's access. This
 * server is public, has no login, no cookies and no per-user data, so a page that calls it learns
 * nothing it could not fetch itself. Any real https site may therefore call it (claude.ai runs
 * from its own origin, others will too), as may a local page over http, such as MCP Inspector.
 * Refused: "null" (sandboxed frames, local files), anything that is not exactly one origin, and
 * plain http from other hosts, which is what a rebinding attack on a local copy would send.
 * No Origin at all is normal: command-line clients do not send one.
 */
export function originAllowed(origin) {
  if (origin === undefined) return true;
  if (typeof origin !== 'string' || origin.length > 300) return false;
  let u;
  try { u = new URL(origin); } catch { return false; }
  if (u.origin !== origin) return false; // a path, a list, odd spelling, or "null"
  if (u.protocol === 'https:') return true;
  return u.protocol === 'http:' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname);
}

const CORS = {
  // "*" and never Allow-Credentials: browsers send no cookies here.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization, MCP-Protocol-Version, Mcp-Method, Mcp-Name, Mcp-Session-Id, Last-Event-ID',
  'Access-Control-Expose-Headers': 'Retry-After',
  'Access-Control-Max-Age': '86400',
};

// ───────────────────────── rate limit ─────────────────────────

/**
 * Best effort only. The counters live in the memory of one server instance; Vercel may run several
 * and restarts them at will, so the true limit per caller can be higher. It stops one runaway
 * agent, not a determined attacker. For that, add a rule in the Vercel firewall.
 */
export function createRateLimit({ max = 60, windowMs = 60_000, now = Date.now, maxKeys = 5_000 } = {}) {
  const seen = new Map();
  return function hit(key, cost = 1) {
    const t = now();
    let w = seen.get(key);
    if (!w || t >= w.until) {
      if (seen.size >= maxKeys) {
        // Oldest first (a renewed caller is put back at the end), so stop at the first live one.
        for (const [k, v] of seen) {
          if (t < v.until) break;
          seen.delete(k);
        }
        // Still full of active callers: drop the oldest rather than grow without end.
        if (seen.size >= maxKeys) seen.delete(seen.keys().next().value);
      }
      seen.delete(key);
      w = { used: 0, until: t + windowMs };
      seen.set(key, w);
    }
    w.used += cost;
    return w.used <= max ? 0 : Math.max(1, Math.ceil((w.until - t) / 1000));
  };
}

// Vercel overwrites these headers itself, so callers cannot fake them there.
const callerOf = (req) => {
  const h = req.headers['x-real-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0];
  return clean(String(h || req.socket?.remoteAddress || 'unknown'), 64);
};

// ───────────────────────── reading the body ─────────────────────────

async function readBody(req) {
  if (Number(req.headers['content-length']) > MAX_BODY) throw new RpcError(413, 413, `Request too large: at most ${MAX_BODY / 1024} KB.`);
  const chunks = [];
  let size = 0;
  if (!req.readableEnded && !req.destroyed) {
    const timer = setTimeout(() => req.destroy(new Error('slow body')), BODY_TIMEOUT_MS);
    try {
      for await (const chunk of req.iterator ? req.iterator({ destroyOnReturn: false }) : req) {
        size += chunk.length;
        if (size > MAX_BODY) throw new RpcError(413, 413, `Request too large: at most ${MAX_BODY / 1024} KB.`);
        chunks.push(Buffer.from(chunk));
      }
    } catch (e) {
      if (e instanceof RpcError) throw e;
      throw new RpcError(400, PARSE, 'The request body could not be read.');
    } finally {
      clearTimeout(timer);
    }
  }
  let text = Buffer.concat(chunks).toString('utf8');
  if (!text) {
    // Some hosts read the stream first and leave the result on req.body (reading it can throw).
    let body;
    try { body = req.body; } catch { throw new RpcError(400, PARSE, 'The body is not valid JSON.'); }
    if (body && typeof body === 'object' && !Buffer.isBuffer(body)) {
      if (Buffer.byteLength(JSON.stringify(body)) > MAX_BODY) throw new RpcError(413, 413, `Request too large: at most ${MAX_BODY / 1024} KB.`);
      return body;
    }
    text = body ? String(body) : '';
  }
  if (Buffer.byteLength(text) > MAX_BODY) throw new RpcError(413, 413, `Request too large: at most ${MAX_BODY / 1024} KB.`);
  try {
    return JSON.parse(text);
  } catch {
    throw new RpcError(400, PARSE, 'The body is not valid JSON.');
  }
}

// ───────────────────────── one message ─────────────────────────

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const validId = (id) => typeof id === 'string' || Number.isInteger(id);

/** Header value, decoded when the client had to send it as "=?base64?...?=". */
const headerValue = (v) => {
  const m = typeof v === 'string' && v.match(/^=\?base64\?([A-Za-z0-9+/]*={0,2})\?=$/);
  return m ? Buffer.from(m[1], 'base64').toString('utf8') : v;
};

/** Which generation a request belongs to. Throws the error the spec asks for when it does not add up. */
function eraOf(msg, headers) {
  const header = headers['mcp-protocol-version'];
  const meta = isObject(msg.params) ? msg.params._meta : undefined;
  const inBody = isObject(meta) ? meta[`${META}protocolVersion`] : undefined;
  const unsupported = (requested) =>
    new RpcError(400, BAD_VERSION, 'Unsupported protocol version', { supported: SUPPORTED, requested: clean(String(requested), 40) });

  if (inBody === undefined) {
    // initialize always opens the older handshake, whatever the header says.
    if (msg.method === 'initialize' || header === undefined || LEGACY.includes(header)) return 'legacy';
    if (header !== MODERN) throw unsupported(header);
    throw new RpcError(400, PARAMS, `Missing params._meta["${META}protocolVersion"]`);
  }
  if (typeof inBody !== 'string') throw new RpcError(400, PARAMS, `params._meta["${META}protocolVersion"] must be text`);
  if (header === undefined) throw new RpcError(400, HEADER_MISMATCH, 'Header mismatch: MCP-Protocol-Version header is missing');
  if (header !== inBody) throw new RpcError(400, HEADER_MISMATCH, 'Header mismatch: MCP-Protocol-Version header does not match the version in params._meta');
  if (LEGACY.includes(inBody)) return 'legacy';
  if (inBody !== MODERN) throw unsupported(inBody);

  if (headers['mcp-method'] !== msg.method) {
    throw new RpcError(400, HEADER_MISMATCH, `Header mismatch: Mcp-Method header ${headers['mcp-method'] === undefined ? 'is missing' : 'does not match the method in the body'}`);
  }
  if (msg.method === 'tools/call' && headerValue(headers['mcp-name']) !== msg.params.name) {
    throw new RpcError(400, HEADER_MISMATCH, `Header mismatch: Mcp-Name header ${headers['mcp-name'] === undefined ? 'is missing' : 'does not match params.name'}`);
  }
  if (!isObject(meta[`${META}clientCapabilities`])) {
    throw new RpcError(400, PARAMS, `Missing params._meta["${META}clientCapabilities"]`);
  }
  return 'modern';
}

async function answer(msg, era, callTool) {
  const params = isObject(msg.params) ? msg.params : {};
  const cached = era === 'modern' ? { ttlMs: LIST_TTL_MS, cacheScope: 'public' } : {};
  switch (msg.method) {
    case 'initialize': {
      if (era === 'modern') break;
      const asked = params.protocolVersion;
      return {
        protocolVersion: LEGACY.includes(asked) ? asked : LEGACY[0],
        capabilities: CAPABILITIES,
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      };
    }
    case 'ping':
      if (era === 'modern') break;
      return {};
    case 'server/discover':
      return { supportedVersions: SUPPORTED, capabilities: CAPABILITIES, instructions: INSTRUCTIONS, ttlMs: LIST_TTL_MS, cacheScope: 'public' };
    case 'tools/list':
      if (params.cursor !== undefined) throw new RpcError(200, PARAMS, 'Unknown cursor: the tool list has one page');
      return { tools: TOOL_DEFS, ...cached };
    case 'tools/call':
      if (typeof params.name !== 'string') throw new RpcError(200, PARAMS, 'params.name is required');
      if (!TOOL_DEFS.some((t) => t.name === params.name)) throw new RpcError(200, PARAMS, `Unknown tool: ${clean(params.name, 60)}`);
      return callTool(params.name, params.arguments);
    default:
  }
  // Older clients treat any HTTP error as a broken connection, so only new ones get the 404.
  throw new RpcError(era === 'modern' ? 404 : 200, NO_METHOD,
    msg.method === 'initialize' ? `Method not found: initialize. This version has no handshake. Supported versions: ${SUPPORTED.join(', ')}` : `Method not found: ${clean(msg.method, 60)}`);
}

const errorBody = (e, id) => ({
  jsonrpc: '2.0',
  ...(validId(id) ? { id } : {}),
  error: { code: e.code, message: e.message, ...(e.data ? { data: e.data } : {}) },
});

/** Returns { status, body }; body is undefined for a notification. */
async function handleMessage(msg, headers, callTool) {
  const id = isObject(msg) ? msg.id : undefined;
  try {
    if (!isObject(msg) || msg.jsonrpc !== '2.0') throw new RpcError(400, INVALID, 'Not a JSON-RPC 2.0 message');
    if (msg.method === undefined && ('result' in msg || 'error' in msg)) {
      // Older clients may answer server requests; this server never asks any.
      if (headers['mcp-protocol-version'] === MODERN) throw new RpcError(400, INVALID, 'Responses are not accepted');
      return { status: 202 };
    }
    if (typeof msg.method !== 'string' || !msg.method) throw new RpcError(400, INVALID, '"method" is missing');
    if (!('id' in msg)) return { status: 202 };
    if (!validId(id)) throw new RpcError(400, INVALID, '"id" must be text or a whole number');
    if (msg.params !== undefined && !isObject(msg.params)) throw new RpcError(400, PARAMS, '"params" must be an object');

    const era = eraOf(msg, headers);
    const result = await answer(msg, era, callTool);
    return {
      status: 200,
      body: {
        jsonrpc: '2.0',
        id,
        result: era === 'modern' ? { resultType: 'complete', ...result, _meta: { [`${META}serverInfo`]: SERVER_INFO } } : result,
      },
    };
  } catch (e) {
    if (e instanceof RpcError) return { status: e.status, body: errorBody(e, id) };
    console.error('[mcp] unexpected:', e?.message);
    return { status: 500, body: errorBody({ code: INTERNAL, message: 'Internal error' }, id) };
  }
}

// ───────────────────────── HTTP ─────────────────────────

/** A plain Node (req, res) handler. */
export function createHandler({ callTool, rateLimit = createRateLimit() }) {
  const send = (res, status, body, headers = {}) => {
    res.statusCode = status;
    for (const [k, v] of Object.entries({ ...CORS, Vary: 'Origin', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers })) res.setHeader(k, v);
    if (body === undefined) return res.end();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify(body));
  };
  const refuse = (res, status, message, headers) => send(res, status, errorBody({ code: status, message }), headers);

  return async function handler(req, res) {
    try {
      if (!originAllowed(req.headers.origin)) return refuse(res, 403, 'Origin not allowed');
      if (req.method === 'OPTIONS') return send(res, 204);
      if (req.method !== 'POST') {
        return refuse(res, 405, 'This is an MCP server: it answers POST requests from AI agents. How to connect: https://allinonedevtools.vercel.app/connect', { Allow: 'POST, OPTIONS' });
      }
      const caller = callerOf(req);
      const tooMany = (seconds) => refuse(res, 429, `Too many requests. Try again in ${seconds} seconds.`, { 'Retry-After': String(seconds) });
      let wait = rateLimit(caller);
      if (wait) return tooMany(wait);
      if (!/^application\/json\s*(;|$)/i.test(req.headers['content-type'] || '')) return refuse(res, 415, 'Content-Type must be application/json');

      const body = await readBody(req);
      if (!Array.isArray(body)) {
        const r = await handleMessage(body, req.headers, callTool);
        return send(res, r.status, r.body);
      }

      // Only 2025-03-26 has batches; it is also the version of a request without the header.
      if ((req.headers['mcp-protocol-version'] ?? '2025-03-26') !== '2025-03-26') throw new RpcError(400, INVALID, 'Batches are not supported in this protocol version');
      if (!body.length || body.length > MAX_BATCH) throw new RpcError(400, INVALID, `A batch must have 1 to ${MAX_BATCH} messages`);
      if (body.some((m) => m?.method === 'initialize')) throw new RpcError(400, INVALID, 'initialize cannot be part of a batch');
      wait = body.length > 1 ? rateLimit(caller, body.length - 1) : 0;
      if (wait) return tooMany(wait);
      const answers = (await Promise.all(body.map((m) => handleMessage(m, req.headers, callTool)))).map((r) => r.body).filter(Boolean);
      return answers.length ? send(res, 200, answers) : send(res, 202);
    } catch (e) {
      if (e instanceof RpcError) return send(res, e.status, errorBody(e), e.status === 413 ? { Connection: 'close' } : {});
      console.error('[mcp] unexpected:', e?.message);
      return send(res, 500, errorBody({ code: INTERNAL, message: 'Internal error' }));
    }
  };
}
