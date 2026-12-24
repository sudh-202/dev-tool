// POST /api/mcp on Cloudflare Pages: the same handler as api/mcp.js.
import handler from '../../api/mcp.js';
import { toPagesFunction } from '../../server/pages-adapter.js';

export const onRequest = toPagesFunction(handler);
