// Builds neon-agent-catalog.sql and neon-agent-catalog-rollback.sql from data/facts/*.json.
//
//   node scripts/build-facts-sql.mjs <snapshot.json> [--allow-missing]
//
// <snapshot.json> is an export of the live public_tools rows (id, url, title, description, tags...).
// The SQL only replaces a description that still matches this snapshot, so a later edit by the owner wins.
// The same input always gives the same output: no clock, no random values, fixed order.
// Tags work the same way: "tags" fills an empty list, "tags_replace" (with a "tags_reason") swaps a list
// that has wrong tags in it, and only while the row still has the snapshot's tags.
// It stops when a tool has no facts yet; --allow-missing turns that into a warning.

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FACTS_DIR = join(ROOT, 'data', 'facts');
const BACKUP_SUFFIX = 'backup_20261222';
const PRICING = ['free', 'freemium', 'paid', 'unknown'];
// Movie rows are not tools for this catalog, so they have no facts.
const SKIPPED_CATEGORIES = ['Movies', 'Movie'];

const args = process.argv.slice(2);
const allowMissing = args.includes('--allow-missing');
const snapshotPath = args.find((a) => !a.startsWith('--'));
if (!snapshotPath) {
  console.error('Usage: node scripts/build-facts-sql.mjs <snapshot.json> [--allow-missing]');
  process.exit(1);
}

// ---------- SQL quoting ----------

const isSurrogate = (code) => code >= 0xd800 && code <= 0xdfff;

function text(value) {
  if (value === null || value === undefined) return 'NULL';
  const s = String(value);
  if (s.includes('\0')) throw new Error('A text value contains a NUL character');
  for (let i = 0; i < s.length; i += 1) {
    if (!isSurrogate(s.charCodeAt(i))) continue;
    const pair = s.codePointAt(i) > 0xffff;
    if (!pair) throw new Error('A text value contains a broken character');
    i += 1;
  }
  const quoted = s.replace(/'/g, "''");
  // Backslashes and control characters go in an E'' string so they cannot be changed on the way.
  if (!/[\\\u0001-\u001f\u007f]/.test(quoted)) return `'${quoted}'`;
  const escaped = quoted
    .replace(/\\/g, '\\\\')
    .replace(/[\u0001-\u001f\u007f]/g, (c) => `\\x${c.charCodeAt(0).toString(16).padStart(2, '0')}`);
  return `E'${escaped}'`;
}

const textArray = (values) => (values.length ? `ARRAY[${values.map(text).join(', ')}]::TEXT[]` : `'{}'::TEXT[]`);

// ---------- read and check ----------

const errors = [];
const snapshot = JSON.parse(readFileSync(snapshotPath, 'utf8'));
const byUrl = new Map(snapshot.map((row) => [row.url, row]));
if (byUrl.size !== snapshot.length) errors.push('The snapshot has two rows with the same url');

const files = readdirSync(FACTS_DIR).filter((f) => f.endsWith('.json')).sort();
const facts = new Map();

const isTextList = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string' && x.trim() !== '');
const sameList = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const isTextOrNull = (v) => v === null || (typeof v === 'string' && v.trim() !== '');

for (const file of files) {
  for (const fact of JSON.parse(readFileSync(join(FACTS_DIR, file), 'utf8'))) {
    const where = `${file}: ${fact.url}`;
    const row = byUrl.get(fact.url);
    if (!row) errors.push(`${where}: url is not in the snapshot`);
    else if (row.title !== fact.title) errors.push(`${where}: title is "${fact.title}", snapshot has "${row.title}"`);
    if (facts.has(fact.url)) errors.push(`${where}: listed twice`);
    if (!PRICING.includes(fact.pricing)) errors.push(`${where}: bad pricing "${fact.pricing}"`);
    if (!['ok', 'unreachable'].includes(fact.status)) errors.push(`${where}: bad status "${fact.status}"`);
    for (const key of ['use_cases', 'component_types', 'tags']) {
      if (!isTextList(fact[key])) errors.push(`${where}: ${key} must be a list of text`);
    }
    for (const key of ['description', 'pricing_note', 'license', 'install', 'source_url']) {
      if (!isTextOrNull(fact[key])) errors.push(`${where}: ${key} must be text or null`);
    }
    if (fact.tags_replace !== undefined) {
      const old = row?.tags ?? [];
      if (!isTextList(fact.tags_replace) || !fact.tags_replace.length) errors.push(`${where}: tags_replace must be a list of text, not empty`);
      else {
        if (fact.status !== 'ok') errors.push(`${where}: tags_replace needs a site that was read`);
        if (fact.tags?.length) errors.push(`${where}: use tags or tags_replace, not both`);
        if (typeof fact.tags_reason !== 'string' || !fact.tags_reason.trim()) errors.push(`${where}: tags_replace needs a tags_reason`);
        if (old.every((t) => fact.tags_replace.includes(t))) errors.push(`${where}: tags_replace drops no tag`);
        if (fact.tags_replace.filter((t) => !old.includes(t)).length > 3) errors.push(`${where}: tags_replace adds more than 3 tags`);
      }
    }
    const day = new Date(`${fact.checked_at}T00:00:00Z`);
    if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== fact.checked_at) {
      errors.push(`${where}: bad checked_at "${fact.checked_at}"`);
    }
    facts.set(fact.url, fact);
  }
}

const missing = snapshot.filter((r) => !facts.has(r.url) && !SKIPPED_CATEGORIES.includes(r.category));
if (missing.length) {
  const message = `${missing.length} tools have no facts: ${missing.map((r) => r.title).join(', ')}`;
  if (allowMissing) console.warn(`Warning: ${message}`);
  else errors.push(message);
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}

// A tool whose site could not be opened and that has no facts at all is left out, so the database
// does not say it was checked.
const isBlank = (f) =>
  f.status === 'unreachable' && f.pricing === 'unknown' && f.description === null && f.license === null &&
  f.install === null && f.pricing_note === null && !f.tags.length && !f.use_cases.length && !f.component_types.length;

const ordered = snapshot.filter((r) => facts.has(r.url)).map((row) => ({ row, fact: facts.get(row.url) }));
const used = ordered.filter(({ fact }) => !isBlank(fact));
const left = ordered.filter(({ fact }) => isBlank(fact));
if (!used.length) {
  console.error('No facts to write');
  process.exit(1);
}

const newDescription = ({ row, fact }) => (fact.description === row.description ? null : fact.description);
const oldTags = ({ row }) => row.tags ?? [];
const newTags = (item) => {
  const wanted = oldTags(item).length ? item.fact.tags_replace ?? [] : item.fact.tags;
  return sameList(wanted, oldTags(item)) ? [] : wanted;
};
const comment = (s) => s.replace(/[\r\n]+/g, ' ');

const correctsText = (item) => newDescription(item) !== null;
const fillsTags = (item) => newTags(item).length > 0 && oldTags(item).length === 0;
const correctsTags = (item) => newTags(item).length > 0 && oldTags(item).length > 0;
const count = (test) => used.filter(test).length;

/** A list of names as SQL comment lines of about 100 characters. */
function nameLines(names, indent) {
  const lines = [''];
  names.forEach((name, i) => {
    const word = comment(name) + (i < names.length - 1 ? ',' : '.');
    const last = lines.length - 1;
    if (lines[last] && `${indent}${lines[last]} ${word}`.length > 100) lines.push(word);
    else lines[last] = lines[last] ? `${lines[last]} ${word}` : word;
  });
  return lines.map((line) => `${indent}${line}`).join('\n');
}

// ---------- main file ----------

const valueRow = (item) => {
  const { row, fact } = item;
  return `  (${[
    text(row.url), text(row.description), text(newDescription(item)), textArray(oldTags(item)), textArray(newTags(item)),
    textArray(fact.use_cases), textArray(fact.component_types), text(fact.pricing), text(fact.pricing_note),
    text(fact.license), text(fact.install), text(fact.source_url), `DATE '${fact.checked_at}'`,
  ].join(', ')})`;
};

// The newest edit in the snapshot: anything the owner changed after it is not overwritten.
const snapshotDay = snapshot.map((row) => String(row.updated_at ?? '')).sort().at(-1).slice(0, 10) || 'the snapshot';

const backupBlock = (table) => `
  CREATE TABLE IF NOT EXISTS public.${table}_${BACKUP_SUFFIX} AS TABLE public.${table};
  ALTER TABLE public.${table}_${BACKUP_SUFFIX} ENABLE ROW LEVEL SECURITY;
  REVOKE ALL ON public.${table}_${BACKUP_SUFFIX} FROM PUBLIC, anonymous, authenticated;`;

const emptyTexts = count((item) => correctsText(item) && !item.row.description);
const main = `-- Facts for AI agents: use cases, price, licence and install line for the tools in the shared catalog.
--
-- What this file changes:
--   * Adds 8 columns to public_tools and 4 columns to github_picks.
--   * Fills those columns for ${used.length} tools.
--   * Corrects ${count(correctsText)} descriptions${emptyTexts ? ` (${emptyTexts} of them were empty)` : ''}.
--   * Fills in tags on ${count(fillsTags)} tools that had none.
--   * Corrects wrong tags on ${count(correctsTags)} tools:
${nameLines(used.filter(correctsTags).map(({ row }) => row.title), '--       ')}
--   * Deletes nothing: no tool, no column and no table is removed.
--   A description or tag list you changed since ${snapshotDay} is left as it is, so the real numbers can be lower.
--
-- Backup: before the first change, both tables are copied to public_tools_${BACKUP_SUFFIX} and
-- github_picks_${BACKUP_SUFFIX}. The website cannot read the copies.
--
-- How to run:
--   1. Paste this whole file into the Neon SQL Editor on the production project and run it.
--   2. Then press "Refresh schema cache" (Neon Console -> Postgres database -> Data API).
--      Until you do, the website and the agents do not see the new columns.
--
-- Safe to run again: a tool this file has already filled in is left alone, also if you emptied or
-- changed something in it afterwards. Either everything is changed or nothing is.
-- To undo the description and tag changes, run neon-agent-catalog-rollback.sql.
--
-- Made by scripts/build-facts-sql.mjs from data/facts/*.json. Change those files, not this one.
-- (Neon documents the button above, its API and its CLI, not NOTIFY pgrst, so that is not used.)

BEGIN;

-- Give up after 10 seconds instead of making visitors wait, if something else is using the tables.
SET LOCAL lock_timeout = '10s';
LOCK TABLE public.public_tools, public.github_picks IN ACCESS EXCLUSIVE MODE;

-- 1. Private copies. Taken only on the first run, so they always hold the original text.
DO $$
DECLARE
  t TEXT;
  r TEXT;
BEGIN${backupBlock('public_tools')}
${backupBlock('github_picks')}

  -- Remembers which tools this file has filled in. Kept here because the website cannot change it.
  ALTER TABLE public.public_tools_${BACKUP_SUFFIX} ADD COLUMN IF NOT EXISTS filled_on DATE;

  -- Stop everything if a public role could still read or change a copy.
  FOREACH t IN ARRAY ARRAY['public.public_tools_${BACKUP_SUFFIX}', 'public.github_picks_${BACKUP_SUFFIX}'] LOOP
    FOREACH r IN ARRAY ARRAY['anonymous', 'authenticated'] LOOP
      IF has_table_privilege(r, t, 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER')
         OR has_any_column_privilege(r, t, 'SELECT, INSERT, UPDATE, REFERENCES') THEN
        RAISE EXCEPTION 'Role % still has access to %. Nothing was changed.', r, t;
      END IF;
    END LOOP;
  END LOOP;
END $$;

-- 2. New columns.
ALTER TABLE public.public_tools
  ADD COLUMN IF NOT EXISTS use_cases TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS component_types TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS pricing TEXT NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS pricing_note TEXT,
  ADD COLUMN IF NOT EXISTS license TEXT,
  ADD COLUMN IF NOT EXISTS install TEXT,
  ADD COLUMN IF NOT EXISTS source_url TEXT,
  ADD COLUMN IF NOT EXISTS checked_at DATE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.public_tools'::regclass AND conname = 'public_tools_pricing_check'
  ) THEN
    ALTER TABLE public.public_tools
      ADD CONSTRAINT public_tools_pricing_check CHECK (pricing IN ('free', 'freemium', 'paid', 'unknown'));
  END IF;
END $$;

ALTER TABLE public.github_picks
  ADD COLUMN IF NOT EXISTS license TEXT,
  ADD COLUMN IF NOT EXISTS use_cases TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS install TEXT,
  ADD COLUMN IF NOT EXISTS checked_at DATE;

-- 3. The facts. ${used.length} tools, matched by url.
--    A tool is filled in once (due). After that it is left alone, unless a newer version of this file
--    has a later date for it.
--    description and tags: only where they are still the old ones (old_description, old_tags).
${left.length ? `--    Left out because the site could not be opened: ${left.map(({ row }) => comment(row.title)).join(', ')}.\n` : ''}WITH facts (url, old_description, new_description, old_tags, new_tags, use_cases, component_types, pricing, pricing_note, license, install, source_url, checked_at) AS (
  VALUES
${used.map(valueRow).join(',\n')}
),
plan AS (
  SELECT d.*,
    d.new_description IS NOT NULL
      AND COALESCE(d.description, '') = COALESCE(d.old_description, '') AS set_description,
    cardinality(d.new_tags) > 0 AND COALESCE(d.tags, '{}') = d.old_tags AS set_tags
  FROM (
    SELECT p.id, p.description, p.tags, f.*
    FROM public.public_tools p
    JOIN facts f ON f.url = p.url
    LEFT JOIN public.public_tools_${BACKUP_SUFFIX} b ON b.id = p.id
    WHERE (b.filled_on IS NULL OR b.filled_on < f.checked_at)
      AND (p.checked_at IS NULL OR p.checked_at < f.checked_at)
  ) d
),
remember AS (
  UPDATE public.public_tools_${BACKUP_SUFFIX} b SET filled_on = n.checked_at
  FROM plan n WHERE b.id = n.id
)
UPDATE public.public_tools t SET
  description     = CASE WHEN n.set_description THEN n.new_description ELSE t.description END,
  tags            = CASE WHEN n.set_tags THEN n.new_tags ELSE t.tags END,
  use_cases       = n.use_cases,
  component_types = n.component_types,
  pricing         = n.pricing,
  pricing_note    = n.pricing_note,
  license         = n.license,
  install         = n.install,
  source_url      = n.source_url,
  checked_at      = n.checked_at,
  updated_at      = NOW()
FROM plan n
WHERE t.id = n.id;

COMMIT;

-- 4. Check. "Corrected descriptions" counts rows whose text is different from the private copy.
--    "Changed tags" counts filled-in and corrected tag lists the same way.
SELECT
  COUNT(*) AS all_tools,
  COUNT(*) FILTER (WHERE p.checked_at IS NOT NULL) AS checked,
  COUNT(*) FILTER (WHERE p.pricing <> 'unknown') AS price_known,
  COUNT(*) FILTER (WHERE p.pricing = 'free') AS free,
  COUNT(*) FILTER (WHERE p.pricing = 'freemium') AS freemium,
  COUNT(*) FILTER (WHERE p.pricing = 'paid') AS paid,
  COUNT(*) FILTER (WHERE p.pricing = 'unknown') AS price_unknown,
  COUNT(*) FILTER (WHERE b.id IS NOT NULL AND p.description IS DISTINCT FROM b.description) AS corrected_descriptions,
  COUNT(*) FILTER (WHERE b.id IS NOT NULL AND p.tags IS DISTINCT FROM b.tags) AS changed_tags
FROM public.public_tools p
LEFT JOIN public.public_tools_${BACKUP_SUFFIX} b ON b.id = p.id;
`;

// ---------- rollback file ----------

const changed = used.filter((item) => newDescription(item) !== null || newTags(item).length);

const rollback = `-- Undoes the text changes made by neon-agent-catalog.sql: puts the old descriptions and tags back
-- from the private copy public_tools_${BACKUP_SUFFIX}.
-- Made by scripts/build-facts-sql.mjs. Run it in the Neon SQL Editor. Safe to run again.
-- A description or tag list you changed yourself after that file ran is left alone.
-- The new columns stay, because the website works with or without them.
-- Running neon-agent-catalog.sql again does not bring the new text back by itself; see the end of this file.

BEGIN;

SET LOCAL lock_timeout = '10s';

WITH written (url, new_description, new_tags) AS (
  VALUES
${changed.length
    ? changed.map((item) => `  (${text(item.row.url)}, ${text(newDescription(item))}, ${textArray(newTags(item))})`).join(',\n')
    : `  (NULL::TEXT, NULL::TEXT, '{}'::TEXT[])`}
),
plan AS (
  SELECT p.id, b.description AS old_description, b.tags AS old_tags,
    w.new_description IS NOT NULL AND p.description = w.new_description
      AND b.description IS DISTINCT FROM w.new_description AS reset_description,
    cardinality(w.new_tags) > 0 AND p.tags = w.new_tags
      AND b.tags IS DISTINCT FROM w.new_tags AS reset_tags
  FROM public.public_tools p
  JOIN public.public_tools_${BACKUP_SUFFIX} b ON b.id = p.id
  JOIN written w ON w.url = b.url
)
UPDATE public.public_tools t SET
  description = CASE WHEN n.reset_description THEN n.old_description ELSE t.description END,
  tags        = CASE WHEN n.reset_tags THEN n.old_tags ELSE t.tags END,
  updated_at  = NOW()
FROM plan n
WHERE t.id = n.id AND (n.reset_description OR n.reset_tags);

COMMIT;

-- Check. Rows that still differ from the copy are ones you edited yourself.
SELECT
  COUNT(*) FILTER (WHERE p.description IS DISTINCT FROM b.description) AS descriptions_still_different,
  COUNT(*) FILTER (WHERE p.tags IS DISTINCT FROM b.tags) AS tags_still_different
FROM public.public_tools p
JOIN public.public_tools_${BACKUP_SUFFIX} b ON b.id = p.id;

-- Optional, only if you want to apply neon-agent-catalog.sql again after this. Remove the "-- " in front
-- of the two lines, run them, then run that file. It also resets details you changed by hand
-- (use cases, price, licence, install line) on those tools.
-- UPDATE public.public_tools SET checked_at = NULL WHERE id IN (SELECT id FROM public.public_tools_${BACKUP_SUFFIX} WHERE filled_on IS NOT NULL);
-- UPDATE public.public_tools_${BACKUP_SUFFIX} SET filled_on = NULL;

-- Optional, only if you also want the new columns gone. This deletes the facts in them for good.
-- If you may want to run neon-agent-catalog.sql again one day, run the two UPDATE lines above first,
-- before these. Without them that file adds the columns back but leaves them empty, because the
-- private copy still says the tools were filled in.
-- Remove the "-- " in front of the lines, run them, then refresh the Data API schema cache
-- (Neon Console -> Postgres database -> Data API -> "Refresh schema cache").
-- ALTER TABLE public.public_tools
--   DROP COLUMN IF EXISTS use_cases, DROP COLUMN IF EXISTS component_types, DROP COLUMN IF EXISTS pricing,
--   DROP COLUMN IF EXISTS pricing_note, DROP COLUMN IF EXISTS license, DROP COLUMN IF EXISTS install,
--   DROP COLUMN IF EXISTS source_url, DROP COLUMN IF EXISTS checked_at;
-- ALTER TABLE public.github_picks
--   DROP COLUMN IF EXISTS license, DROP COLUMN IF EXISTS use_cases, DROP COLUMN IF EXISTS install,
--   DROP COLUMN IF EXISTS checked_at;
`;

writeFileSync(join(ROOT, 'neon-agent-catalog.sql'), main);
writeFileSync(join(ROOT, 'neon-agent-catalog-rollback.sql'), rollback);

console.log(`Read ${files.join(', ')}`);
console.log(`${used.length} tools written, ${left.length} left out (site could not be opened)`);
console.log(PRICING.map((p) => `${p}: ${count(({ fact }) => fact.pricing === p)}`).join(', '));
console.log(`${count(correctsText)} descriptions corrected, ${count(fillsTags)} empty tag lists filled, ${count(correctsTags)} tag lists corrected`);
