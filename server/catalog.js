// Merges the four catalog sources into one list of entries with the same fields:
//   library index (public/library/index.json), public_tools, GitHub picks, AI skills.
//
// Database rows are read field by field (never spread), so a column added later cannot leak out.

import { clean, cleanList, slug } from './text.js';

export const KINDS = ['website', 'ui-library', 'github-repo', 'ai-skill'];
const PRICING = ['free', 'freemium', 'paid', 'unknown'];

// Not developer resources; the owner keeps them for himself.
const DROPPED_CATEGORIES = /^movies?$/i;

// Hosts where many unrelated products live side by side: the path decides what the entry is.
const SHARED_HOSTS = new Set([
  'github.com', 'gitlab.com', 'bitbucket.org', 'codeberg.org', 'huggingface.co', 'npmjs.com',
  'labs.google', 'labs.google.com', 'gumroad.com', 'medium.com', 'dev.to', 'youtube.com', 'x.com',
  'figma.com', 'framer.com', 'sites.google.com', 'docs.google.com', 'producthunt.com', 'reddit.com',
]);

// ───────────────────────── links ─────────────────────────

/** The link as given when it is a plain http(s) link, else null. */
export function safeUrl(value) {
  if (typeof value !== 'string') return null;
  const raw = value.trim();
  if (!raw || raw.length > 500 || /[\s<>"'`\\\u0000-\u001f\u007f]/.test(raw)) return null;
  try {
    const u = new URL(raw);
    if ((u.protocol !== 'https:' && u.protocol !== 'http:') || u.username || u.password) return null;
    if (!u.hostname.includes('.')) return null;
    return raw;
  } catch {
    return null;
  }
}

const TRACKING = /^(utm_.*|ref|source|feature|fbclid|gclid)$/i;

/** What a link points at, in a form that can be compared: { host, path, key, shared, root }. */
export function siteKey(url) {
  const u = new URL(url);
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  let path = u.pathname.toLowerCase().replace(/\.git$/, '').replace(/\/+$/, '');
  if (/^\/(home|index\.html?|en)$/.test(path)) path = '';
  const query = [...u.searchParams].filter(([k]) => !TRACKING.test(k)).map(([k, v]) => `${k}=${v}`).join('&');
  const shared = SHARED_HOSTS.has(host) || host.endsWith('.gumroad.com');
  return { host, path, shared, root: !path && !query, key: `${host}${path}${query ? `?${query}` : ''}` };
}

const githubRepo = (url) => {
  const { host, path } = siteKey(url);
  return host === 'github.com' ? path.match(/^\/([^/]+\/[^/]+)$/)?.[1] ?? null : null;
};

// ───────────────────────── licence ─────────────────────────

const OPEN_SOURCE =
  /^(the )?(mit|apache|bsd|0bsd|isc|zlib|unlicense|mpl|epl|[al]?gpl|gnu|boost|bsl-1\.0|cc0|ofl|wtfpl|artistic|ncsa|postgresql|python|psf|ecl|eupl|mulan)\b/i;
const NOT_OPEN = /non-?commercial|\bnc\b|commons clause|business source|busl|elastic|sspl|source.available|proprietary|other|custom/i;

export const isOpenSource = (license) => !!license && OPEN_SOURCE.test(license) && !NOT_OPEN.test(license);

// ───────────────────────── one entry ─────────────────────────

const isoDate = (v) => (typeof v === 'string' ? v.match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? null : null);

// Install commands may span lines; every line is cleaned on its own.
const cleanInstall = (v) =>
  typeof v === 'string' ? v.split(/\r?\n/).slice(0, 6).map((l) => clean(l, 300)).filter(Boolean).join('\n') || null : null;

function makeEntry(kind, o) {
  const url = safeUrl(o.url);
  const name = clean(o.name, 100);
  if (!url || !name) return null;
  const license = clean(o.license, 80) || null;
  let pricing = PRICING.includes(o.pricing) ? o.pricing : 'unknown';
  let pricing_note = clean(o.pricing_note, 200) || null;
  if (kind === 'github-repo' && pricing === 'unknown' && isOpenSource(license)) {
    pricing = 'free';
    pricing_note = pricing_note || `Open source (${license})`;
  }
  return {
    id: '',
    name,
    kind,
    kinds: [kind],
    url,
    description: clean(o.description, 400),
    category: clean(o.category, 60) || 'Other',
    tags: cleanList(o.tags, 25, 50),
    use_cases: cleanList(o.use_cases, 12, 80),
    component_types: cleanList(o.component_types, 40, 60),
    best_for: clean(o.best_for, 250) || null,
    avoid: clean(o.avoid, 250) || null,
    pricing,
    pricing_note,
    license,
    install: cleanInstall(o.install),
    checked_at: isoDate(o.checked_at),
    source_id: o.source_id || null,
  };
}

// ───────────────────────── the four sources ─────────────────────────

const LIBRARY_KIND = {
  'component-library': 'Component library',
  'animated-components': 'Animated components',
  'css-framework': 'CSS framework',
  blocks: 'Page blocks',
  'community-marketplace': 'Component marketplace',
  directory: 'Component directory',
};

const fromLibrary = (library) =>
  library.sources.map((s) =>
    makeEntry('ui-library', {
      source_id: s.id,
      name: s.name,
      url: s.url,
      description: s.description,
      category: LIBRARY_KIND[s.kind] || 'UI library',
      tags: [...(s.tags || []), ...(s.frameworks || []).filter((f) => f !== 'any')],
      best_for: s.bestFor,
      avoid: s.avoid,
      install: s.install,
      pricing: s.pricing,
      pricing_note: s.pricing_note,
      license: s.license,
      checked_at: s.checkedAt || library.updated,
    }));

// The table has no "kind" column. A row that lists component types and is installed or described as
// components is a library ("beUI"); one that only has pictures or templates of them is a website.
const isUiLibrary = (r) =>
  Array.isArray(r.component_types) && r.component_types.length > 0
  && (!!r.install || /\bcomponents?\b/i.test([r.description, ...(Array.isArray(r.use_cases) ? r.use_cases : [])].join(' ')));

const fromPublicTool = (r) => {
  if (DROPPED_CATEGORIES.test(String(r.category || '').trim())) return null;
  const url = safeUrl(r.url);
  if (!url) return null;
  return makeEntry(githubRepo(url) ? 'github-repo' : isUiLibrary(r) ? 'ui-library' : 'website', {
    name: r.title,
    url,
    description: r.description,
    category: r.category,
    tags: r.tags,
    use_cases: r.use_cases,
    component_types: r.component_types,
    pricing: r.pricing,
    pricing_note: r.pricing_note,
    license: r.license,
    install: r.install,
    checked_at: r.checked_at,
  });
};

const pickEntry = (p, labels) =>
  /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(p.repo || '')
    ? makeEntry('github-repo', {
      name: p.name,
      url: `https://github.com/${p.repo}`,
      description: p.what,
      category: labels[p.category] || p.category,
      tags: [...(Array.isArray(p.tags) ? p.tags : []), p.language].filter(Boolean),
      use_cases: p.use_cases,
      best_for: p.best_for,
      license: p.license,
      install: p.install,
      checked_at: p.checked_at,
    })
    : null;

const fromPickFile = (p, labels) =>
  pickEntry({
    repo: p.repo, name: p.name, what: p.what, category: p.category, tags: p.tags, language: p.language,
    best_for: p.bestFor, use_cases: p.useCases, license: p.license, install: p.install, checked_at: p.checkedAt,
  }, labels);

const fromPickRow = (r, labels) =>
  pickEntry({
    repo: r.repo, name: r.name, what: r.what, category: r.category, tags: r.tags, language: r.language,
    best_for: r.best_for, use_cases: r.use_cases, license: r.license, install: r.install, checked_at: r.checked_at,
  }, labels);

const AGENTS = { claude: 'Claude', codex: 'Codex', gemini: 'Gemini' };

const skillEntry = (s, bestFor, labels) =>
  makeEntry('ai-skill', {
    name: s.name,
    url: s.url,
    description: s.what,
    category: labels[s.category] || s.category,
    tags: [...(Array.isArray(s.agents) ? s.agents.map((a) => AGENTS[a]).filter(Boolean) : []), s.publisher].filter(Boolean),
    best_for: bestFor,
    install: s.install,
  });

// ───────────────────────── merging ─────────────────────────

const isCommand = (s) => !!s && /^(npx|npm|pnpm|yarn|bun|bunx|pip|uv|cargo|brew|go|git|claude|\/plugin|gemini|curl)\b/.test(s.replace(/^\//, '/'));
const union = (a, b) => {
  const seen = new Set(a.map((x) => x.toLowerCase()));
  return [...a, ...b.filter((x) => !seen.has(x.toLowerCase()))];
};

/**
 * Adds what `b` knows to `a`. `a` keeps its own name, link and description, and its price and
 * licence too, unless `fresher`: a price confirmed in the database beats the one in a file.
 */
function mergeInto(a, b, fresher = false) {
  a.kinds = union(a.kinds, b.kinds);
  // A library also listed as a plain website is a library.
  if (a.kinds.length > 1) a.kinds = a.kinds.filter((k) => k !== 'website');
  a.kind = a.kinds[0];
  a.description = a.description || b.description;
  a.tags = union(a.tags, b.tags);
  a.use_cases = union(a.use_cases, b.use_cases);
  a.component_types = union(a.component_types, b.component_types);
  a.best_for = a.best_for || b.best_for;
  a.avoid = a.avoid || b.avoid;
  a.license = (fresher && b.license) || a.license || b.license;
  if (b.pricing !== 'unknown' && (fresher || a.pricing === 'unknown')) {
    // The note explains the price, so the two always travel together.
    if (b.pricing !== a.pricing || b.pricing_note) a.pricing_note = b.pricing_note;
    a.pricing = b.pricing;
  }
  if (!isCommand(a.install)) a.install = isCommand(b.install) ? b.install : a.install || b.install;
  if (b.checked_at && (!a.checked_at || b.checked_at > a.checked_at)) a.checked_at = b.checked_at;
}

/**
 * @param source the generated hardcoded lists
 * @param live   { public_tools: row[], github_picks: row[], ai_skills: row[] }
 */
export function buildCatalog(source, live = {}) {
  const entries = [];
  const byKey = new Map();

  const add = (entry, findMatch, fresher) => {
    if (!entry) return;
    const k = siteKey(entry.url);
    const hit = byKey.get(k.key) || findMatch?.(k, entry);
    if (hit) return mergeInto(hit, entry, fresher);
    entries.push(entry);
    byKey.set(k.key, entry);
  };

  for (const e of fromLibrary(source.library)) add(e);
  const libraries = entries.map((e) => ({ e, k: siteKey(e.url) }));

  // A library and a website on the same host are the same thing, whatever page the link opens.
  const sameSite = (k) => {
    if (k.shared) return null;
    const onHost = libraries.filter((l) => l.k.host === k.host);
    return (onHost.find((l) => l.k.root) || (onHost.length === 1 ? onHost[0] : null))?.e ?? null;
  };

  // Same name and same address but for the ending: notion.so and notion.com are one product.
  // kiro.dev and xkiro.com are not.
  const brand = (k) => k.host.replace(/\.[a-z]+$/, '');
  const sameBrand = (k, entry) => (k.root && !k.shared
    ? entries.find((e) => { const o = siteKey(e.url); return o.root && brand(o) === brand(k) && slug(e.name) === slug(entry.name); })
    : null);

  const rows = (name) => (Array.isArray(live[name]) ? live[name].filter((r) => r && typeof r === 'object') : []);
  for (const r of rows('public_tools')) add(fromPublicTool(r), (k, e) => sameSite(k) || sameBrand(k, e), true);
  for (const p of source.githubPicks) add(fromPickFile(p, source.pickCategories));
  for (const r of rows('github_picks')) add(fromPickRow(r, source.pickCategories));
  for (const s of source.aiSkills) add(skillEntry(s, s.bestFor, source.skillCategories));
  for (const s of rows('ai_skills')) add(skillEntry(s, s.best_for, source.skillCategories));

  assignIds(entries);
  return entries;
}

// The id is the name as a slug ("magic-ui"). When two entries share a name ("Notion" twice), each
// gets its host or repo owner added, so no id depends on the order of the list.
function assignIds(entries) {
  const base = (e) => e.source_id || slug(e.name) || slug(siteKey(e.url).key);
  const count = new Map();
  for (const e of entries) count.set(base(e), (count.get(base(e)) || 0) + 1);
  const used = new Set();
  for (const e of entries) {
    const b = base(e);
    let id = b;
    if (count.get(b) > 1 && !e.source_id) {
      const k = siteKey(e.url);
      const path = k.path.split('/').filter(Boolean);
      id = `${b}-${slug(k.host === 'github.com' ? path[0] : k.host)}`;
      if (used.has(id)) id = slug(`${b}-${k.key}`);
    }
    for (let n = 2; used.has(id); n += 1) id = `${slug(id)}-${n}`;
    e.id = id.slice(0, 120);
    used.add(e.id);
  }
}
