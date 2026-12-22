// find_components: real component names from the UI libraries in public/library/index.json.
//
// Each library publishes its list differently, so each has a short reading rule below. All of them
// come down to one shape: { name, url, description, section, install, note, pro }.
// Checked against the live files on 2026-12-22.
//
// A list can name a component that its registry does not have, or only gives to paying users. So
// an install command is passed on only after its registry address answered (see confirm()).

import { clean, stemLine } from './text.js';
import { splitNeed } from './search.js';
import { createSafeFetch } from './net.js';

const TTL_MS = 6 * 60 * 60_000;
const RETRY_AFTER_FAILURE_MS = 60_000;
const BUDGET_MS = 9_000;
// Limits for the install checks of one call: how many, how many at once, how long.
const CHECKS = 40;
const CHECKS_AT_ONCE = 12;
const CHECK_MS = 4_000;

// Where each library's registry keeps one component, as its own docs or the shadcn directory give it.
const REGISTRY = {
  'shadcn-ui': 'https://ui.shadcn.com/r/styles/new-york-v4/{name}.json',
  'magic-ui': 'https://magicui.design/r/{name}.json',
  'aceternity-ui': 'https://ui.aceternity.com/registry/{name}.json',
  'react-bits': 'https://reactbits.dev/r/{name}',
  'cult-ui': 'https://www.cult-ui.com/r/{name}.json',
  animata: 'https://animata.design/r/{name}.json',
  'coss-ui': 'https://coss.com/ui/r/{name}.json',
};

const lastPart = (url) => new URL(url).pathname.replace(/\.md$/, '').split('/').filter(Boolean).pop() || '';
const safeName = (s) => (/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(s) ? s : null);
const command = (prefix, name) => (safeName(name) ? `${prefix}${name}` : null);

/** "- [Name](https://link): description" lines of an llms.txt, with the heading they sit under. */
export function parseLlms(text, siteHost) {
  const out = [];
  const path = [];
  for (const row of text.split('\n')) {
    const h = row.match(/^(#{1,4})\s+(.+?)\s*$/);
    if (h) {
      path.length = h[1].length - 1;
      path[h[1].length - 1] = h[2];
      continue;
    }
    const m = row.match(/^\s*[-*]\s+\[([^\]]{1,120})\]\((https:\/\/[^)\s]{1,300})\)(?:\s*[:–-]\s*(.*))?$/);
    if (!m) continue;
    let host;
    try { host = new URL(m[2]).hostname.replace(/^www\./, ''); } catch { continue; }
    // A list may only point at its own site.
    if (host !== siteHost && !host.endsWith(`.${siteHost}`)) continue;
    out.push({ name: m[1], url: m[2], description: m[3] || '', section: path.filter(Boolean).at(-1) || '', path: path.filter(Boolean).join(' / ') });
  }
  return out;
}

const fromSections = (pattern, extra) => ({ llms, host }) =>
  parseLlms(llms, host).filter((c) => pattern.test(c.path)).map((c) => ({ ...c, ...extra?.(c) }));

const RULES = {
  'shadcn-ui': ({ llms, registry, host }) => {
    const listed = parseLlms(llms || '', host).filter((c) => / \/ Components( \/|$)/.test(` / ${c.path}`));
    const byName = new Map(listed.map((c) => [lastPart(c.url), c]));
    const names = registry ? registry.map((i) => i.name) : [...byName.keys()];
    return names.map((name) => ({
      name: byName.get(name)?.name || name,
      url: `https://ui.shadcn.com/docs/components/${name}`,
      description: byName.get(name)?.description || '',
      section: byName.get(name)?.section || '',
      install: command('npx shadcn@latest add ', name),
    }));
  },

  // The directory lists other people's registries, not single components.
  'shadcn-directory': ({ registry }) => registry
    .filter((r) => /^@[A-Za-z0-9._-]+$/.test(r.name || '') && /^https:\/\/[^\s"'<>]+$/.test(r.homepage || '') && !r.health?.hidden)
    .map((r) => ({
      name: r.name,
      url: r.homepage,
      description: r.description || '',
      section: 'Component library to install from',
      install: `npx shadcn@latest add ${r.name}/<component>`,
      note: Number.isFinite(r.health?.score) ? `registry health ${Math.round(r.health.score)}/100` : null,
      health: r.health?.score ?? 0,
      collection: true,
    })),

  'magic-ui': fromSections(/ \/ Components$/, (c) => ({ install: command('npx shadcn@latest add @magicui/', lastPart(c.url)) })),

  'aceternity-ui': ({ llms, registry, host }) => {
    const installable = new Set((registry || []).map((i) => i.name));
    return parseLlms(llms, host)
      .filter((c) => /^https:\/\/ui\.aceternity\.com\/(components|blocks|templates|pages)\//.test(c.url))
      .filter((c) => !/install-|add-utilities|\/cli$/.test(c.url))
      .map((c) => {
        const id = lastPart(c.url);
        // Its page of prices: "All-Access includes all 17 templates, 184 blocks and 5 pages."
        const pro = /^Pro Blocks/i.test(c.section) || /\.com\/(templates|pages)\//.test(c.url);
        return {
          ...c,
          section: c.section.replace(/^Pro Blocks:\s*/i, ''),
          install: !pro && installable.has(id) ? command('npx shadcn@latest add @aceternity/', id) : null,
          note: pro ? 'Pro: needs a paid Aceternity account' : null,
          pro,
        };
      });
  },

  'react-bits': fromSections(
    / \/ (Text Animations|Animations|Components|Micro|Backgrounds|Pro (Components|Blocks|App UI|Templates)[^/]*)$/,
    (c) => {
      const pro = /^Pro /.test(c.section);
      const cli = c.description.match(/\s*CLI:\s*`([^`]+)`\.?/);
      const id = !pro && cli && safeName(cli[1]) ? `${cli[1]}-TS-TW` : null;
      return {
        section: c.section.replace(/\s*\(.*\)$/, ''),
        description: c.description.replace(cli?.[0] ?? '\u0000', ''),
        id,
        install: id && `npx shadcn@latest add https://reactbits.dev/r/${id}`,
        note: pro ? 'React Bits Pro, a separate paid library' : null,
        pro,
      };
    },
  ),

  // 12,000+ community components: the list has the category pages, not every component.
  '21st-dev': fromSections(/ \/ (Component categories|Component libraries on 21st)$/, () => ({ section: 'Category page', note: 'opens a page with many components' })),

  'cult-ui': fromSections(/ \/ Components$/, (c) => ({ url: c.url.replace(/\.md$/, ''), install: command('npx shadcn@latest add @cult-ui/', lastPart(c.url)) })),

  animata: ({ llms, host }) => parseLlms(llms, host).flatMap((c) => {
    const m = c.url.match(/^https:\/\/animata\.design\/docs\/([a-z0-9-]+)\/([a-z0-9._-]+?)(\.md)?$/i);
    if (!m || /^Guides/i.test(c.section)) return [];
    return [{ ...c, url: c.url.replace(/\.md$/, ''), id: `${m[1]}/${m[2]}`, install: `npx shadcn@latest add https://animata.design/r/${m[1]}/${m[2]}.json` }];
  }),

  heroui: ({ llms, host }) => parseLlms(llms, host)
    .filter((c) => /\/en\/docs\/react\/components\/[^/]+$/.test(c.url))
    .map((c) => ({ ...c, section: '' })),

  mantine: fromSections(/ \/ (Core|Dates|Charts|Schedule|Code-highlight|Emoji|X)$/),

  // One long guide: components are "### Name" headings under "## daisyUI components".
  daisyui: ({ llms }) => {
    const part = llms.split(/^## daisyUI components\s*$/m)[1]?.split(/^## /m)[0] || '';
    return part.split(/^### /m).slice(1).flatMap((block) => {
      const name = block.split('\n')[0].trim();
      const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const cls = block.match(/^- component: `([a-z0-9-]+)`/m)?.[1];
      return id ? [{ name, url: `https://daisyui.com/components/${id}/`, description: cls ? `CSS class: ${cls}` : '', section: '' }] : [];
    });
  },

  'coss-ui': fromSections(/ \/ (Components|Chat UI)$/, (c) => ({
    url: c.url.replace(/\.md$/, ''),
    install: /\/components\//.test(c.url) ? command('npx shadcn@latest add @coss/', lastPart(c.url)) : null,
  })),
};

export function createComponentFinder({ library, fetch: f, now = Date.now, ttl = TTL_MS, budget = BUDGET_MS, timeout }) {
  const sources = library.sources;
  const listUrls = (s) => [s.llmsTxt, s.registryIndex].filter(Boolean);
  const readable = sources.filter((s) => listUrls(s).length && RULES[s.id]);
  const unreadable = sources.filter((s) => !readable.includes(s));
  const net = createSafeFetch({ urls: readable.flatMap(listUrls), patterns: Object.values(REGISTRY), fetch: f, timeout });

  const texts = new Map(); // url -> { value, at, error, triedAt, inflight }
  const lists = new Map(); // source id -> { at, items }
  const checks = new Map(); // registry address -> { status, at }

  function readUrl(url) {
    let c = texts.get(url);
    if (!c) texts.set(url, (c = { value: null, at: 0, triedAt: -Infinity, inflight: null }));
    const fresh = c.value !== null && now() - c.at < ttl;
    const justFailed = c.triedAt > c.at && now() - c.triedAt < RETRY_AFTER_FAILURE_MS;
    if (fresh || (justFailed && !c.inflight)) return c.value !== null ? Promise.resolve(c) : Promise.reject(new Error('unreachable'));
    c.inflight ??= net(url)
      .then((value) => { c.value = value; c.at = now(); return c; })
      .catch((e) => {
        c.triedAt = now();
        if (c.value !== null) return c; // keep yesterday's list rather than none
        throw e;
      })
      .finally(() => { c.inflight = null; });
    return c.inflight;
  }

  async function load(s) {
    const [llms, registry] = await Promise.all([
      s.llmsTxt ? readUrl(s.llmsTxt).catch(() => null) : null,
      s.registryIndex ? readUrl(s.registryIndex).catch(() => null) : null,
    ]);
    if (!llms && !registry) throw new Error('unreachable');
    const stamp = `${llms?.at ?? 0}.${registry?.at ?? 0}`;
    const cached = lists.get(s.id);
    if (cached?.stamp === stamp) return cached.items;
    let json = null;
    if (registry) {
      const parsed = JSON.parse(registry.value);
      json = (Array.isArray(parsed) ? parsed : parsed.items || []).filter((i) => i && typeof i.name === 'string');
    }
    const host = new URL(s.url).hostname.replace(/^www\./, '');
    const seen = new Set();
    const items = [];
    for (const c of RULES[s.id]({ llms: llms?.value ?? '', registry: json, host })) {
      const url = c.url;
      if (seen.has(url)) continue;
      seen.add(url);
      const item = {
        library: s.id,
        name: clean(c.name, 80),
        url,
        // Commands inside a description are not confirmed, so they do not pass.
        description: clean(String(c.description).replace(/\s*\b(install|cli|run)?:?\s*`[^`]*\b(npx|npm|pnpm|yarn|bunx?)\b[^`]*`\.?/gi, ''), 160),
        section: clean(c.section, 60),
        install: c.install || null,
        // Every install command ends in the name the registry knows.
        check: c.install && REGISTRY[s.id] ? REGISTRY[s.id].replace('{name}', c.id || c.install.split(/[ /]/).pop()) : null,
        note: c.note || null,
        pro: !!c.pro,
        health: c.health,
        collection: !!c.collection,
      };
      items.push({ ...item, stems: { name: stemLine(`${item.name} ${item.name.replace(/[^A-Za-z0-9]/g, '')}`), section: stemLine(item.section), description: stemLine(item.description) } });
    }
    // A list that parses to nothing means the site changed its format: say so, do not say "no match".
    if (!items.length) throw new Error('no components in its list');
    lists.set(s.id, { stamp, items });
    return items;
  }

  const WEIGHT = { name: 5, section: 3, description: 1.5 };

  function best(item, t) {
    let v = 0;
    for (const [f, w] of Object.entries(WEIGHT)) {
      for (const [alt, q] of t.alts) if (w * q > v && item.stems[f].includes(alt)) v = w * q;
    }
    return v;
  }

  function rank(items, query) {
    const { core, extra, subject } = splitNeed(query, (t) => items.filter((i) => best(i, t)).length);
    // Here "button component" is about buttons: drop the words every entry shares.
    const useful = core.filter((t) => !['ui', 'component', 'animat', 'animation'].includes(t.key));
    const terms = useful.length ? useful : core;
    const soft = core.filter((t) => !terms.includes(t));
    const whole = ` ${core.map((t) => t.key).join(' ')} `;
    const full = [];
    const part = [];
    for (const item of items) {
      const scores = terms.map((t) => best(item, t));
      const hit = scores.filter(Boolean).length;
      if (!hit) continue;
      let score = scores.reduce((a, b) => a + b, 0) / terms.length;
      for (const t of [...soft, ...extra]) if (best(item, t)) score += 1;
      // "accordion" should open with the accordion itself.
      if (item.stems.name.startsWith(whole)) score += item.stems.name.length <= whole.length * 2 + 1 ? 1.5 : 0.5;
      const missing = terms.filter((_, i) => !scores[i]).map((t) => t.text);
      if (hit === terms.length) full.push({ item, score, missing });
      else if (hit / terms.length >= 0.5 && Math.max(...scores) >= 3) part.push({ item, score, missing });
    }
    return { full: full.sort(order), part: part.sort(order), subject: subject.map((t) => t.text) };
  }

  // What anybody can use comes before what needs an account.
  const order = (a, b) => (a.item.pro || a.item.locked ? 1 : 0) - (b.item.pro || b.item.locked ? 1 : 0)
    || b.score - a.score || (b.item.health ?? 0) - (a.item.health ?? 0) || a.item.name.localeCompare(b.item.name);

  /** Looks up the best matches in their registry. The answers are kept, so this is quick the next time. */
  async function confirm(matches, perLibrary, ms) {
    const count = new Map();
    const todo = [];
    for (const { item } of matches) {
      const n = count.get(item.library) || 0;
      if (!item.check || n >= perLibrary) continue;
      count.set(item.library, n + 1);
      const c = checks.get(item.check);
      if (!c || now() - c.at >= (c.status ? ttl : RETRY_AFTER_FAILURE_MS)) todo.push(item.check);
    }
    if (ms <= 0) return;
    todo.length = Math.min(todo.length, CHECKS);
    const stop = AbortSignal.timeout(ms);
    // Raced as well, in case a request does not listen to the signal.
    let timer;
    const late = new Promise((done) => { timer = setTimeout(done, ms); });
    await Promise.race([late, Promise.all(Array.from({ length: CHECKS_AT_ONCE }, async () => {
      while (todo.length && !stop.aborted) {
        const url = todo.shift();
        // Only a clear answer counts. Anything else (500, 429, no answer) is asked again later.
        const status = await net.status(url, stop).then((s) => ([200, 401, 402, 403, 404, 410].includes(s) ? s : null), () => null);
        checks.set(url, { status, at: now() });
      }
    }))]);
    clearTimeout(timer);
  }

  /** The same match with an install command only when its registry address is known to work. */
  const checked = (m) => {
    if (!m.item.install || m.item.collection) return m;
    const status = checks.get(m.item.check)?.status;
    if (status === 200) return m;
    const locked = [401, 402, 403].includes(status);
    return { ...m, item: { ...m.item, install: null, locked, note: locked ? m.item.note || 'sign-in needed, check before promising free' : m.item.note, onPage: !locked } };
  };

  /** @param libraryId an id from the library index, or undefined for all of them */
  async function find(query, libraryId) {
    const chosen = libraryId ? readable.filter((s) => s.id === libraryId) : readable;
    const items = [];
    const failed = [];
    const started = Date.now();
    let timer;
    const late = new Promise((done) => { timer = setTimeout(done, budget, 'late'); });
    await Promise.all(chosen.map(async (s) => {
      const r = await Promise.race([load(s).catch(() => 'failed'), late]);
      if (Array.isArray(r)) items.push(...r);
      else failed.push(s.name);
    }));
    clearTimeout(timer);
    const r = rank(items, query);
    const shown = r.full.length ? r.full : r.part;
    // Budget first: a slow list leaves less time for the checks, never more time in all.
    await confirm(shown, libraryId ? 30 : 6, Math.min(CHECK_MS, budget - (Date.now() - started)));
    return {
      full: r.full.map(checked).sort(order),
      part: r.part.map(checked).sort(order),
      subject: r.subject,
      searched: chosen.filter((s) => !failed.includes(s.name)).map((s) => s.name),
      failed: failed.sort(),
      noList: (libraryId ? unreadable.filter((s) => s.id === libraryId) : unreadable).map((s) => ({ name: s.name, url: s.url })),
    };
  }

  return { find, sources };
}
