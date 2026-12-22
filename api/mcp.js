// POST /api/mcp: the DevTools catalog as a public, read-only MCP server for AI agents.
// No login, no secrets, no writes. The parts live in server/:
//   protocol.js   MCP over HTTP, limits, CORS
//   tools.js      the four tools and their wording
//   catalog.js    one list out of the four sources
//   live.js       reads from the database, cached
//   search.js     ranking
//   components.js component names from the UI libraries
//
// The two addresses below are the ones the site itself ships to every browser.

import source from '../server/catalog-data.generated.js';
import { createLiveSource } from '../server/live.js';
import { createHandler } from '../server/protocol.js';
import { createTools } from '../server/tools.js';

export default createHandler({
  callTool: createTools({
    source,
    loadLive: createLiveSource({
      apiUrl: process.env.VITE_NEON_DATA_API_URL,
      authUrl: process.env.VITE_NEON_AUTH_URL,
      // Unset in production: five minutes. Local checks set it low to see new rows sooner.
      ttl: Number(process.env.CATALOG_TTL_MS) || undefined,
    }),
  }),
});
