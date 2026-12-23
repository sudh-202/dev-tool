// The whole app on this computer only: throwaway Postgres with the real SQL files, a small data API,
// and the site with a stand-in for sign-in. Everything is removed again on Ctrl+C.
//
//   node tests/e2e/serve.mjs                    then open http://127.0.0.1:7791/github?as=a
//   node tests/e2e/serve.mjs --no-submissions   without neon-user-submissions.sql (the site before it is run)
//
// ?as=a | ?as=b (two normal people), ?as=admin (the owner), ?as=out (signed out).
// E2E_PORT=7791 is the site; the data API and Postgres use the next two ports.
import { fileURLToPath } from 'node:url';
import { ROOT, WEB } from './config.mjs';
import { startApi } from './data-api.mjs';
import { startDb, stopDb } from './db.mjs';

export async function start(options) {
  await startDb(options);
  const api = await startApi();
  // Vite loads its config from the project's own packages.
  const { createServer } = await import('vite');
  const web = await createServer({ configFile: `${ROOT}/tests/e2e/vite.config.mjs`, logLevel: 'warn' });
  await web.listen();
  return async () => {
    await web.close();
    api.closeAllConnections();
    api.close();
    stopDb();
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const stop = await start({ submissions: !process.argv.includes('--no-submissions') });
  console.log(`Ready: ${WEB}/github?as=a   (as=a, b, admin or out). Ctrl+C stops and removes everything.`);
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => void stop().then(() => process.exit(0)));
}
