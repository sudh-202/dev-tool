// A throwaway Postgres with the repo's real SQL files loaded. Listens on 127.0.0.1 only.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { DATA, HOST, PG_BIN, PORTS, ROOT, USERS } from './config.mjs';

const PG = join(DATA, 'pg');
// No PG* setting of the person's own shell may redirect us to another database.
// Postgres on a Mac does not start without a locale.
const env = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('PG'))), LC_ALL: 'en_US.UTF-8' };
const bin = (name, args, opts = {}) => execFileSync(join(PG_BIN, name), args, { env, stdio: 'pipe', ...opts });

export class SqlError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** Runs SQL as the superuser. `vars` are psql variables: use them in the text as :'name'. */
export function sql(text, vars = {}) {
  const args = ['-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose', '-h', HOST, '-p', String(PORTS.db), '-U', 'postgres', '-d', 'postgres'];
  for (const [k, v] of Object.entries(vars)) args.push('-v', `${k}=${v}`);
  return new Promise((resolve, reject) => {
    const p = spawn(join(PG_BIN, 'psql'), args, { env });
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('error', reject);
    p.on('close', (code) => {
      if (code === 0) return resolve(out.trim());
      const m = err.match(/ERROR:\s+(\w{5}): (.*)/);
      reject(new SqlError(m?.[1] ?? 'XXXXX', m?.[2] ?? err));
    });
    p.stdin.end(text);
  });
}

/** Runs one statement the way the Data API does: role `anonymous`, with the token's claims. */
export const as = (sub, statement, vars = {}) =>
  sql(
    `BEGIN;
SELECT set_config('request.jwt.claims', :'claims', true) \\gset
SET LOCAL ROLE anonymous;
${statement};
COMMIT;`,
    { claims: JSON.stringify(sub ? { sub, role: 'anonymous' } : { role: 'anonymous' }), ...vars }
  );

export const readSql = (file) =>
  readFileSync(join(ROOT, file), 'utf8')
    .replaceAll('<OWNER_CLERK_USER_ID>', USERS.admin.id)
    .replaceAll('OWNER_CLERK_USER_ID', USERS.admin.id)
    .replaceAll('<OWNER_EMAIL>', USERS.admin.email);

const FILES = ['neon-schema.sql', 'neon-public-tools.sql', 'neon-community.sql', 'neon-admin-extras.sql', 'neon-ai-skills.sql', 'neon-notebook.sql', 'neon-design-sites.sql', 'neon-agent-catalog.sql'];

/** `submissions: false` leaves neon-user-submissions.sql out, like the live site before it is run. */
export async function startDb({ submissions = true } = {}) {
  stopDb();
  mkdirSync(DATA, { recursive: true });
  bin('initdb', ['-D', PG, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--no-sync']);
  bin('pg_ctl', ['-D', PG, '-w', '-l', join(DATA, 'pg.log'), '-o', `-h ${HOST} -p ${PORTS.db} -c unix_socket_directories='' -c fsync=off`, 'start'], { stdio: 'ignore' });
  await sql(readFileSync(join(ROOT, 'tests/e2e/local-setup.sql'), 'utf8'));
  for (const f of FILES) await sql(readSql(f));
  await sql(readSql('tests/e2e/local-policies.sql'));
  if (submissions) await sql(readSql('neon-user-submissions.sql'));
}

export function stopDb() {
  if (existsSync(join(PG, 'postmaster.pid'))) {
    try {
      bin('pg_ctl', ['-D', PG, '-w', '-m', 'immediate', 'stop']);
    } catch {
      /* it was not running any more */
    }
  }
  rmSync(DATA, { recursive: true, force: true });
}

