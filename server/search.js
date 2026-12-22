// Word search over the catalog. No model and no network: the same question always gets the same
// answer, and every result can say which words matched and where.
//
// How a need is judged:
//  - Each word is weighted by how rare it is in the catalog, so "shader" counts more than "design".
//  - Words that fit almost everything here ("free", "react", "library") never make a match alone.
//  - Coverage is the share of the need (by weight) an entry covers. High = "strong", middle =
//    "partial" (shown as partial, with the words it does not cover), low = not shown at all.

import { clean, stem, stemLine, words } from './text.js';

const STRONG = 0.6;
const PARTIAL = 0.42;
// Lower bar for "icons, but maybe not kawaii ones": see the partial rule in search().
const PARTIAL_KNOWN_THING = 0.28;

const STOP = new Set(`a an the and or of for to in on at by with without from into over under as is are be been was it its this
that these those i im me my we our you your they their he she what which who how where when why can could should would will
shall may might do does did done have has had having not no nor but if then than so such just also very more most much many
some any all each every other another about around up down out off via per etc like
want wants need needs needed looking look find finding search show give get getting got make making made build building
create creating add adding put help helps please use uses using used something someone thing things stuff way ways kind
type types sort good great best better nice cool awesome beautiful pretty stunning amazing polished clean sleek modern
professional quality high top popular new ready easy easily simple quick fast recommend recommended suggest option options
let lets one two three where`.split(/\s+/).map(stem));

// True of so many entries that a match on them alone says nothing.
const GENERIC = new Set(`free website site web online internet library tool react nextjs app application software developer
dev development project product platform service package framework github repo repository open source code coding program
programming javascript typescript tailwind css html resource collection list page section catalog system based support
skill plugin work own small large big custom set ai manager management maker creator file`.split(/\s+/).map(stem));

// Words that mean the same thing for this catalog.
const SAME = [
  ['sound', 'audio', 'sfx', 'sound effect'],
  ['vfx', 'visual effect', 'particle', 'shader', 'post processing', 'postprocessing', 'special effect'],
  ['animation', 'animated', 'motion', 'micro interaction', 'microinteraction'],
  ['ui', 'component', 'user interface'],
  ['icon', 'svg icon', 'iconset', 'pictogram'],
  ['payment', 'checkout', 'billing'],
  ['logo', 'logotype', 'wordmark', 'brand mark'],
  ['font', 'typeface', 'typography'],
  ['chart', 'graph', 'data visualization', 'dataviz', 'plot'],
  ['deploy', 'deployment'],
  ['postgres', 'postgresql'],
  ['coding agent', 'coding assistant', 'ai coding', 'code assistant'],
  ['inspiration', 'showcase', 'gallery'],
  ['3d', 'three js', 'threejs', 'webgl'],
  ['email', 'mail', 'smtp'],
  ['monitoring', 'observability', 'uptime'],
  ['testing', 'qa', 'e2e', 'end to end'],
  ['localization', 'translation', 'i18n', 'l10n', 'internationalization'],
  ['image', 'photo', 'picture'],
  ['robot', 'robotics'],
  ['navbar', 'navigation', 'nav'],
  ['landing page', 'marketing page', 'marketing site', 'marketing website'],
  ['slide', 'presentation', 'powerpoint', 'ppt', 'pptx', 'pitch deck', 'slide deck'],
  ['spreadsheet', 'excel', 'xlsx'],
  ['word document', 'docx'],
  ['auth', 'login', 'sign in', 'authentication', 'sign up', 'signup'],
  ['seo', 'search engine optimization'],
  ['dialog', 'modal', 'popup'],
  ['automation', 'workflow automation'],
  ['llm', 'language model', 'large language model'],
  ['scraping', 'crawl', 'scraper', 'web scraping'],
  ['speech', 'tts', 'text to speech', 'voiceover'],
  ['mockup', 'device frame'],
  ['table', 'data table', 'data grid'],
  ['color palette', 'color scheme'],
  ['cta', 'call to action'],
  ['faq', 'frequently asked question'],
  ['background removal', 'remove background', 'bg removal', 'background remover',
    'remove image background', 'image background removal', 'image bg removal', 'remove bg'],
  ['domain', 'domain name', 'domain registration'],
  ['wireframe', 'prototype', 'prototyping'],
  ['vector', 'svg'],
  ['state management', 'state manager', 'redux'],
];

// Close, not the same: counts for half.
const RELATED = [
  ['hosting', 'deploy'], ['hosting', 'deployment'],
  ['hero', 'landing page'],
  ['sound', 'music'], ['audio', 'music'], ['sound effect', 'music'],
  ['speech', 'voice'], ['text to speech', 'voice'],
  ['navbar', 'menu'], ['navbar', 'header'], ['navigation', 'menu'],
  ['background', 'gradient'],
  ['shader', '3d'],
  ['transition', 'animation'],
  ['illustration', 'image'],
  ['testimonial', 'social proof'],
  ['favicon', 'icon'],
  ['color', 'palette'], ['color palette', 'color'],
  ['interactive', 'animation'],
];

// One way only: asking for a database may give PostgreSQL, asking for Postgres must not give Notion.
const NARROWER = { database: ['postgres', 'postgresql', 'sql'] };

const line = (phrase) => stemLine(phrase).trim();
const same = new Map();
for (const group of SAME) {
  const set = [...new Set(group.map(line))];
  for (const w of set) same.set(w, set);
}
const related = new Map();
for (const [a, b] of RELATED) {
  for (const [x, y] of [[line(a), line(b)], [line(b), line(a)]]) related.set(x, [...(related.get(x) || []), y]);
}
for (const [a, list] of Object.entries(NARROWER)) related.set(line(a), [...(related.get(line(a)) || []), ...list.map(line)]);
const PHRASES = [...same.keys(), ...related.keys(), 'open sourc'].filter((p) => p.includes(' '));

/** The need as terms: known phrases stay together ("landing page"), filler words drop out. */
export function parseNeed(need) {
  const raw = words(need);
  const stems = raw.map(stem);
  const all = [];
  for (let i = 0; i < stems.length;) {
    let size = 1;
    for (const p of PHRASES) {
      const n = p.split(' ').length;
      if (n > size && stems.slice(i, i + n).join(' ') === p) size = n;
    }
    const key = stems.slice(i, i + size).join(' ');
    if (size > 1 || !STOP.has(key)) {
      if (!all.some((t) => t.key === key)) {
        const group = same.get(key) || [key];
        all.push({
          key,
          text: raw.slice(i, i + size).join(' '),
          generic: key === 'open sourc' || GENERIC.has(key),
          alts: [
            [key, 1],
            ...group.filter((w) => w !== key).map((w) => [w, 0.85]),
            ...(related.get(key) || []).map((w) => [w, 0.5]),
          ].map(([w, q]) => [` ${w} `, q]),
        });
      }
    }
    i += size;
  }
  // "free" is a wish about the price, not something to look for in the text.
  const isPrice = (t) => t.key === 'free' || t.key === 'open sourc';
  const wantsFree = all.some(isPrice);
  const terms = all.some((t) => !isPrice(t)) ? all.filter((t) => !isPrice(t)) : all;
  const core = terms.filter((t) => !t.generic);
  // Neighbouring words count extra when an entry has them side by side too ("code review").
  const pairs = stems.slice(1).map((s, i) => [stems[i], s])
    .filter(([a, b]) => !STOP.has(a) && !STOP.has(b) && !(GENERIC.has(a) && GENERIC.has(b)))
    .map((p) => ` ${p.join(' ')} `);
  // "react library" has only general words: search on them, but never call the result strong.
  return core.length
    ? { core, extra: terms.filter((t) => t.generic), pairs, wantsFree, vague: false }
    : { core: terms, extra: [], pairs, wantsFree, vague: true };
}

// field -> [score weight, how much of the word counts as covered, label]
const FIELDS = {
  name: [5, 1, 'name'],
  use_cases: [4, 1, 'use case'],
  component_types: [4, 1, 'component type'],
  tags: [3.5, 1, 'tag'],
  category: [3, 0.9, 'category'],
  description: [1.6, 0.8, 'description'],
  best_for: [1.6, 0.8, 'best for'],
};

/** Prepares entries once per catalog version. */
export function buildIndex(entries) {
  return entries.map((entry) => ({
    entry,
    fields: Object.fromEntries(Object.keys(FIELDS).map((f) => {
      const v = entry[f];
      const items = (Array.isArray(v) ? v : [v]).filter(Boolean);
      // "reactbits" should find "React Bits".
      if (f === 'name' && /\s/.test(entry.name)) items.push(entry.name.replace(/\s+/g, '').toLowerCase());
      return [f, items.map((text) => ({ text, stems: stemLine(text) }))];
    })),
  }));
}

function matchTerm(doc, term) {
  let best = null;
  for (const [field, items] of Object.entries(doc.fields)) {
    const [weight, cover] = FIELDS[field];
    for (const item of items) {
      for (const [alt, quality] of term.alts) {
        // Best by weight and cover together, so "Hero sections" in a text beats a merely related tag.
        const rank = weight * quality * cover * quality;
        if (best && best.rank >= rank) continue;
        if (item.stems.includes(alt)) best = { rank, value: weight * quality, cover: cover * quality, field, text: item.text, exact: quality === 1 };
      }
    }
  }
  return best;
}

/**
 * Ranks the index for a need.
 * Returns { results: [{ entry, level: 'strong'|'partial', score, matched, missing }], vague, terms }.
 */
export function search(index, need, { accept = () => true } = {}) {
  const { core, extra, pairs, wantsFree, vague } = parseNeed(need);
  if (!core.length) return { results: [], vague: true, terms: [] };

  const n = index.length || 1;
  const hits = core.map((t) => index.map((doc) => matchTerm(doc, t)));
  // Rarity over the whole catalog, not the filtered part, so filters do not change the judgement.
  const count = hits.map((row) => row.filter(Boolean).length);
  const unseen = count.map((c) => c === 0);
  // In a long description, a word the catalog has never seen is more often colour than substance.
  const rarity = count.map((c) => Math.min(Math.log(1 + n / (1 + c)), c === 0 && core.length >= 5 ? 3 : Infinity));
  // Mostly words the catalog has never seen: the need is about something else.
  const offTopic = unseen.filter(Boolean).length > core.length / 2;
  const rarest = Math.max(...rarity);
  const total = rarity.reduce((a, b) => a + b, 0);
  const wantsKind = extra.some((t) => t.key === 'skill') ? 'ai-skill'
    : extra.some((t) => t.key === 'github' || t.key === 'repo' || t.key === 'repository') ? 'github-repo' : null;

  const results = [];
  if (!offTopic) index.forEach((doc, d) => {
    if (!accept(doc.entry)) return;
    let score = 0;
    let covered = 0;
    const matched = [];
    const missing = [];
    let missesUnseen = false;
    let known = false;
    let nearOnly = false;
    core.forEach((t, i) => {
      const m = hits[i][d];
      if (!m) {
        missing.push(t.text);
        missesUnseen ||= unseen[i];
        return;
      }
      // Something this catalog is really about: several entries have it, and not only in passing.
      known ||= count[i] >= 3 && m.cover >= 0.85;
      nearOnly ||= m.cover <= 0.5 && rarity[i] === rarest;
      score += rarity[i] * m.value;
      covered += rarity[i] * m.cover;
      matched.push({ term: t.text, field: FIELDS[m.field][2], text: m.text, exact: m.exact, cover: m.cover });
    });
    if (!matched.length) return;
    const coverage = covered / total;
    // "strong" means the whole need, or most of a long one, and more than a passing mention.
    // In a short need the most telling word must really be there, not only a RELATED one.
    const whole = core.length > 3 || (!missing.length && !nearOnly && (core.length > 1 || matched[0].cover >= 0.85));
    const strong = !vague && whole && coverage >= STRONG;
    // A part of the need is worth showing only when that part is something the catalog is about:
    // "kawaii icons" gives icons, "flight booking" does not give Betaflight.
    const partial = missing.length ? known && coverage >= (missesUnseen ? PARTIAL_KNOWN_THING : PARTIAL) : coverage >= PARTIAL;
    if (!strong && !partial) return;
    score *= coverage;
    for (const t of extra) if (matchTerm(doc, t)) score *= 1.04;
    const items = Object.values(doc.fields).flat();
    score *= 1 + 0.35 * Math.min(2, pairs.filter((p) => items.some((i) => i.stems.includes(p))).length);
    if (wantsFree && (doc.entry.pricing === 'free' || doc.entry.pricing === 'freemium')) score *= 1.1;
    if (wantsKind && doc.entry.kinds.includes(wantsKind)) score *= 1.25;
    results.push({ entry: doc.entry, level: strong ? 'strong' : 'partial', score, coverage, matched, missing });
  });
  results.sort((a, b) =>
    (a.level === b.level ? 0 : a.level === 'strong' ? -1 : 1) || b.score - a.score || a.entry.name.localeCompare(b.entry.name));
  return { results, vague, terms: core.map((t) => t.text) };
}

/** 'tag "Audio"' style reasons, from the match itself. */
export const explain = (r, max = 4) =>
  r.matched.slice(0, max).map((m) => {
    if (m.field === 'name' || m.field === 'description') return `${m.term} (${m.field}${m.exact ? '' : ', similar word'})`;
    return `${m.term} (${m.field} "${clean(m.text, 60)}")`;
  }).join(', ');
