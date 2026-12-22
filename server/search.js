// Word search over the catalog. No model and no network: the same question always gets the same
// answer, and every result can say which words matched and where.
//
// How a need is judged:
//  - Each word is weighted by how rare it is in the catalog, so "shader" counts more than "design".
//  - Words that fit almost everything here ("free", "react", "library") never make a match alone.
//  - Coverage is the share of the need (by weight) an entry covers. High and no word left out =
//    "strong", otherwise "partial" (shown as partial, with the words it does not cover) or not shown.
//  - "icons for a dental clinic": icons are the need, the clinic is only what the project is about.
//    Such words can lift a result but never block one. See splitNeed().

import { clean, stem, stemLine, words } from './text.js';

const STRONG = 0.6;
const PARTIAL = 0.42;
// Lower bar for "icons, but maybe not kawaii ones": see the partial rule in search().
const PARTIAL_KNOWN_THING = 0.18;

// Words that only link others: articles, pronouns, prepositions, conjunctions, auxiliaries, adverbs of degree.
// Pairs that do mean something ("without code", "After Effects") are phrases, read before single words.
const STOP = new Set(`a an the and or of for to in on at by with without from into over under as
between among amongst amid across through throughout during before after above below beneath beside besides behind beyond
inside outside within onto upon toward towards against along alongside near until till since except despite unlike versus vs via per
nor but if then than so because although though while whereas whether unless once either neither both instead rather
is are be been being am was were do does did done doing have has had having can could should would will shall may might must
ought cannot cant dont doesnt didnt isnt arent wont it its this that these those i im ive id me my mine we us our ours you your
yours they them their theirs he him his she her hers what whatever which whichever who whom whose how where when whenever wherever why
not no just only also very quite really even still already yet again always often more most much many less least
some any all each every other another else about around up down out off etc like
want wants need needs needed looking look find finding search show give get getting got make making made build building
create creating add adding put help helps please use uses using used something someone thing things stuff way ways kind
type types sort good great best better nice cool awesome beautiful pretty stunning amazing polished clean sleek modern
professional quality high top popular new ready easy easily simple quick fast recommend recommended suggest option options
let lets one two three where
accept take collect receive send handle enable allow include integrate show display different various several few fit suit
start am alternative alternatives real`.split(/\s+/).map(stem));

// True of so many entries that a match on them alone says nothing.
const GENERIC = new Set(`free website site web online internet library tool react nextjs app application software developer
dev development project product platform service package framework github repo repository open source code coding program
programming javascript typescript tailwind css html resource collection list page section catalog system based support
skill plugin work own small large big custom set ai manager management maker creator file section
shop store business company startup provider processor processing vendor solution api generator generation generate converter`.split(/\s+/).map(stem));

// Words that mean the same thing for this catalog.
const SAME = [
  ['sound', 'audio', 'sfx', 'sound effect'],
  ['vfx', 'visual effect', 'particle', 'shader', 'post processing', 'postprocessing', 'special effect'],
  ['animation', 'animated', 'motion design', 'motion graphic', 'motion effect', 'micro interaction', 'microinteraction'],
  ['ui', 'component', 'user interface'],
  ['icon', 'svg icon', 'iconset', 'pictogram'],
  ['payment', 'checkout', 'billing', 'card payment', 'credit card'],
  ['music', 'background music', 'soundtrack'],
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
  ['speech to text', 'transcription', 'transcribe', 'dictation'],
  ['mockup', 'device frame'],
  ['table', 'data table', 'data grid'],
  ['color palette', 'color scheme'],
  ['cta', 'call to action'],
  ['faq', 'frequently asked question'],
  ['background removal', 'remove background', 'bg removal', 'background remover',
    'remove image background', 'image background removal', 'image bg removal', 'remove bg',
    'remove the background', 'image without background', 'photo without background'],
  ['domain', 'domain name', 'domain registration'],
  ['wireframe', 'prototype', 'prototyping'],
  ['vector', 'svg'],
  ['state management', 'state manager', 'redux'],
  ['no code', 'without code', 'without write code', 'without write any code', 'nocode'],
  ['subscription billing', 'recurring billing', 'recurring payment', 'subscription payment'],
];

// Close, not the same: counts for half.
const RELATED = [
  ['hosting', 'deploy'], ['hosting', 'deployment'],
  ['hero', 'landing page'],
  ['sound', 'music'], ['audio', 'music'], ['sound effect', 'music'],
  ['speech to text', 'speech'],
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
const NARROWER = [
  ['database', ['postgres', 'postgresql', 'sql'], 0.5],
  // A robot arm's motion is not a UI animation, so entries are not matched the other way round.
  ['motion', ['animation', 'animated'], 0.85],
  // A payment provider bills subscriptions; filling a PDF form is work for a PDF tool, not for form inputs.
  ['subscription billing', ['payment', 'billing'], 0.85], ['recurring billing', ['payment', 'billing'], 0.85],
  ['recurring payment', ['payment', 'billing'], 0.85], ['subscription payment', ['payment', 'billing'], 0.85],
  ['pdf form', ['pdf'], 0.95],
  // A website or app builder is what people without code are after.
  ...['no code', 'without code', 'without write code', 'without write any code', 'nocode']
    .map((w) => [w, ['website builder', 'site builder', 'app builder', 'ai builder'], 0.85]),
  ...['spark', 'smoke', 'fire', 'flame', 'explosion', 'dust', 'fog'].map((w) => [w, ['particle', 'visual effect'], 0.85]),
];

// What this catalog is for. A need that names one of these is about that thing, so an unknown word
// next to it ("kawaii icons") leaves a partial match. In any other need the unknown word is the need.
const CAPABILITY = `ui component section block template animation animated motion transition scroll hover text effect microinteraction
icon logo font typography illustration favicon mockup wireframe color palette gradient background shader particle vfx visual effect
3d confetti sound audio music sound effect hero landing page pricing testimonial footer navbar navigation header menu button card form
input modal dialog table chart dashboard carousel slider cursor bento marquee accordion theme design system design inspiration
payment checkout billing hosting deploy email database auth login domain pdf`;

// Parts of a page. find_components may know them by name even when no entry is described that way.
const UI_PART = new Set(`ui component section block button testimonial pricing footer navbar hero modal carousel slider marquee
accordion bento cursor input dialog table chart scroll hover`.split(/\s+/).map(stem));

// "a coffee site", "my dental clinic website": the words in front say what the site is about.
const SITE = `website site web app application page homepage shop store business company startup brand agency studio project game blog portfolio`;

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
const narrower = new Map(NARROWER.map(([a, list, q]) => [line(a), list.map((w) => [line(w), q])]));
const capability = new Set([...CAPABILITY.split(/\s+/), 'landing page', 'visual effect', 'sound effect', 'design system', 'design inspiration',
  'pdf form', 'subscription billing', 'recurring billing', 'recurring payment', 'subscription payment']
  .filter((w) => !['page', 'visual', 'system', 'inspiration', 'landing', 'design'].includes(w)).map(line));
for (const w of [...capability]) for (const x of same.get(w) || []) capability.add(x);
const SITES = new Set(SITE.split(/\s+/).map(stem));
const PHRASES = [...same.keys(), ...related.keys(), ...narrower.keys(), ...capability, 'open sourc', line('after effects')].filter((p) => p.includes(' '));

const BROAD = new Set(['ui', 'component', 'section', 'block', 'template', 'effect', 'animation', 'animated', 'transition'].map(stem));
const BEFORE_SUBJECT = new Set(['for', 'in', 'on', 'to', 'at']);
// "confetti when an order is placed": what follows is the occasion.
const OCCASION = new Set(['when', 'while', 'whenever', 'after', 'during']);
const DETERMINER = new Set(['a', 'an', 'my', 'our', 'the', 'your', 'this', 'their', 'his', 'her', 'some', 'new']);
const ENDS_SUBJECT = new Set(`with without that which who where using want wants need needs so including featuring like via because
should must can`.split(/\s+/));

const termOf = (key, text) => ({
  key,
  text,
  generic: key === 'open sourc' || GENERIC.has(key),
  able: capability.has(key),
  alts: [
    [key, 1],
    ...(same.get(key) || []).filter((w) => w !== key).map((w) => [w, 0.85]),
    ...(narrower.get(key) || []),
    ...(related.get(key) || []).map((w) => [w, 0.5]),
  ].map(([w, q]) => [` ${w} `, q]),
});

/** All terms of a need, each with where it stands: after "for a", after "for", in front of "site". */
function readTerms(need) {
  const terms = [];
  // A full stop or comma ends a thought; the dot in "three.js" does not.
  for (const part of String(need).split(/[.?!](?:\s|$)|[,;:()\n]/)) {
    const raw = words(part);
    const stems = raw.map(stem);
    const row = [];
    let place = 'main'; // 'subject' after "for a ...", 'where' after "in a ...", 'after-for' after a bare "for ..."
    for (let i = 0; i < stems.length;) {
      let size = 1;
      for (const p of PHRASES) {
        const n = p.split(' ').length;
        // In "AI code review" the thing asked for is the review.
        if (p === 'ai code' && stems[i + 2] === 'review') continue;
        if (n > size && stems.slice(i, i + n).join(' ') === p) size = n;
      }
      const link = size === 1 ? raw[i] : ''; // "After Effects" is a name, not an occasion
      if (ENDS_SUBJECT.has(link)) place = 'main';
      else if (OCCASION.has(link) && row.some(Boolean)) place = 'subject';
      else if (BEFORE_SUBJECT.has(link) && DETERMINER.has(raw[i + 1])) place = link === 'for' ? 'subject' : 'where';
      else if (link === 'for') place = 'after-for';
      const key = stems.slice(i, i + size).join(' ');
      if (size > 1 || !STOP.has(key)) row.push({ ...termOf(key, raw.slice(i, i + size).join(' ')), place, site: size === 1 && SITES.has(key) });
      else row.push(null);
      i += size;
    }
    // Words that lead up to "site" without a break: "dental clinic website".
    let leads = false;
    for (const t of row.reverse()) {
      if (!t || t.able) leads = false;
      else if (t.site) leads = true;
      else if (leads) t.leads = true;
    }
    terms.push(...row.reverse().filter(Boolean));
  }
  // The same word twice counts once, where it is most clearly asked for.
  const out = new Map();
  for (const t of terms) {
    const old = out.get(t.key);
    if (!old || (old.place !== 'main' && t.place === 'main')) out.set(t.key, t);
  }
  return [...out.values()];
}

/**
 * Sorts the words of a need into what is asked for (core), general words (extra), and what the
 * project is about (subject). `seen(term)` says in how many entries a term occurs.
 */
export function splitNeed(need, seen) {
  const all = readTerms(need);
  // "free" is a wish about the price, not something to look for in the text.
  const isPrice = (t) => t.key === 'free' || t.key === 'open sourc';
  const wantsFree = all.some(isPrice);
  const terms = all.some((t) => !isPrice(t)) ? all.filter((t) => !isPrice(t)) : all;
  let core = terms.filter((t) => !t.generic);
  let subject = [];
  // "sections for a bakery": nothing else is asked for, so the sections are.
  const sections = terms.filter((t) => t.generic && t.key === 'section');
  if (sections.length && !core.some((t) => t.able)) core.push(...sections);

  // "for a clinic", "on a clinic page": what the project is about.
  const aside = (t) => t.place === 'subject' || t.place === 'where';
  let main = core.filter((t) => !aside(t));
  // "components for a chart": components of all sorts exist, so the chart is part of what is asked for.
  if (main.length && main.every((t) => BROAD.has(t.key))) main = core.filter((t) => !aside(t) || t.able);
  // "fill in a PDF form": the only thing this catalog is for stands after "in a", so it is asked for too.
  else if (!main.some((t) => t.able)) main = core.filter((t) => !aside(t) || (t.able && t.place === 'where'));
  // Only when the rest names something the catalog has: in "library for a DICOM viewer" the viewer is the need.
  if (main.some((t) => t.able || seen(t) >= 3)) {
    subject = core.filter((t) => !main.includes(t));
    core = main;
  }
  const able = core.some((t) => t.able);
  if (able) {
    const asked = main.filter((t) => t.able && t.place !== 'after-for');
    // "icons for dashboards" asks for icons, "effects for text" for both.
    const about = core.filter((t) => (t.place === 'after-for'
      ? asked.length && (!t.able || asked.some((m) => !BROAD.has(m.key)))
      : t.leads && !t.able && !seen(t)));
    subject.push(...about);
    core = core.filter((t) => !about.includes(t));
  }
  const extra = terms.filter((t) => t.generic && !core.includes(t));
  // "react library" has only general words: search on them, but never call the result strong.
  return core.length
    ? { core, extra, subject, wantsFree, able, vague: false }
    : { core: terms, extra: [], subject: [], wantsFree, able: false, vague: true };
}

// Neighbouring words count extra when an entry has them side by side too ("code review").
function neighbours(need) {
  const stems = words(need).map(stem);
  return stems.slice(1).map((s, i) => [stems[i], s])
    .filter(([a, b]) => !STOP.has(a) && !STOP.has(b) && !(GENERIC.has(a) && GENERIC.has(b)))
    .map((p) => ` ${p.join(' ')} `);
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

const UI_WORDS = ['ui', 'web', 'website', 'react', 'css', 'component', 'landing page', 'frontend', 'interface', 'svg', 'lottie'].map(stemLine);
const ANIMATION = new Set([...same.get(line('animation'))]);

/** Prepares entries once per catalog version. */
export function buildIndex(entries) {
  return entries.map((entry) => ({
    entry,
    fields: Object.fromEntries(Object.keys(FIELDS).map((f) => {
      const v = entry[f];
      const items = (Array.isArray(v) ? v : [v]).filter(Boolean);
      // "reactbits" should find "React Bits".
      if (f === 'name' && /\s/.test(entry.name)) items.push(entry.name.replace(/\s+/g, '').toLowerCase());
      return [f, items.map((text) => {
        const stems = stemLine(text);
        // What a description opens with is what the thing is; further on it may be a passing mention.
        return { text, stems, ...(f === 'description' && { opening: ` ${stems.trim().split(' ').slice(0, 8).join(' ')} ` }) };
      })];
    })),
    ui: entry.kinds.includes('ui-library') || entry.component_types.length > 0
      || UI_WORDS.some((w) => stemLine([entry.name, entry.description, entry.category, ...entry.tags, ...entry.use_cases].join(' ')).includes(w)),
  }));
}

function matchTerm(doc, term) {
  let best = null;
  for (const [field, items] of Object.entries(doc.fields)) {
    const [weight, cover] = FIELDS[field];
    for (const item of items) {
      for (const [alt, quality] of term.alts) {
        // Best by weight and cover together, so "Hero sections" in a text beats a merely related tag.
        const c = item.opening?.includes(alt) ? 0.95 : cover;
        const rank = weight * quality * c * quality;
        if (best && best.rank >= rank) continue;
        if (item.stems.includes(alt)) best = { rank, value: weight * quality, cover: c * quality, field, text: item.text, exact: quality === 1 };
      }
    }
  }
  return best;
}

/**
 * Ranks the index for a need.
 * Returns { results: [{ entry, level: 'strong'|'partial', score, matched, missing, about }], vague, subject }.
 * `uiPart`: the need names a part of a page.
 * `subject` holds the words read as what the project is about; `about` those an entry has anyway.
 */
export function search(index, need, { accept = () => true } = {}) {
  // Counted over the whole catalog, not the filtered part, so filters do not change the judgement.
  const rows = new Map();
  const row = (t) => {
    if (!rows.has(t.key)) rows.set(t.key, index.map((doc) => matchTerm(doc, t)));
    return rows.get(t.key);
  };
  const { core, extra, subject, wantsFree, able, vague } = splitNeed(need, (t) => row(t).filter(Boolean).length);
  if (!core.length) return { results: [], vague: true, subject: [] };
  const pairs = neighbours(need);

  // "animated sections" is about screens: an animated film or character is something else.
  const parts = [...core, ...extra].some((t) => ['ui', 'component', 'section', 'block'].map(line).includes(t.key));
  const onScreen = parts || [...core, ...extra].some((t) => ['website', 'site', 'page', 'landing page'].map(line).includes(t.key));
  const n = index.length || 1;
  const hits = core.map((t) => (onScreen && ANIMATION.has(t.key) ? row(t).map((m, d) => (index[d].ui ? m : null)) : row(t)));
  const count = hits.map((r) => r.filter(Boolean).length);
  const unseen = count.map((c) => c === 0);
  // In a long description, a word the catalog has never seen is more often colour than substance.
  const rarity = count.map((c) => Math.min(Math.log(1 + n / (1 + c)), c === 0 && core.length >= 5 ? 3 : Infinity));
  if (able) {
    // Words the catalog has never seen must not outweigh the ones it knows.
    const sum = (want) => rarity.reduce((a, w, i) => a + (unseen[i] === want ? w : 0), 0);
    const shrink = Math.min(1, (0.5 * sum(false)) / (sum(true) || 1));
    unseen.forEach((u, i) => { if (u) rarity[i] *= shrink; });
  }
  // Mostly words the catalog has never seen: the need is about something else.
  const offTopic = !able && unseen.filter(Boolean).length > core.length / 2;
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
    let known = false;
    let nearOnly = false;
    let onAble = !able;
    core.forEach((t, i) => {
      const m = hits[i][d];
      if (!m) {
        missing.push(t.text);
        return;
      }
      // Something this catalog is really about: several entries have it, and not only in passing.
      // For what the catalog is for, one entry is enough: there is only one Stripe.
      known ||= (count[i] >= 3 || t.able) && m.cover > 0.8;
      onAble ||= t.able;
      nearOnly ||= m.cover <= 0.5 && rarity[i] === rarest;
      score += rarity[i] * m.value;
      covered += rarity[i] * m.cover;
      matched.push({ term: t.text, field: FIELDS[m.field][2], text: m.text, exact: m.exact, cover: m.cover });
    });
    if (!matched.length || !onAble) return;
    const coverage = covered / total;
    // "strong" means every word asked for is there, and more than in passing. In a short need the
    // most telling word must really be there, not only a RELATED one.
    const whole = !missing.length && (core.length > 3 || (!nearOnly && (core.length > 1 || matched[0].cover > 0.8)));
    const strong = !vague && whole && coverage >= STRONG;
    // A part of the need is worth showing only when that part is something the catalog is about:
    // "kawaii icons" gives icons, "flight booking" does not give Betaflight.
    const partial = missing.length ? known && coverage >= (able ? PARTIAL_KNOWN_THING : PARTIAL) : coverage >= PARTIAL;
    if (!strong && !partial) return;
    score *= coverage;
    // Having sections at all says more than having an "app" or a "library".
    for (const t of extra) if (row(t)[d]) score *= t.key === 'section' ? 1.4 : 1.04;
    // Sections and components come from UI libraries first, engines and inspiration sites after.
    if (parts && doc.entry.kinds.includes('ui-library')) score *= 1.3;
    const about = subject.filter((t) => row(t)[d]).map((t) => t.text);
    if (subject.length) score *= 1 + (0.6 * about.length) / subject.length;
    const items = Object.values(doc.fields).flat();
    score *= 1 + 0.35 * Math.min(2, pairs.filter((p) => items.some((i) => i.stems.includes(p))).length);
    if (wantsFree && (doc.entry.pricing === 'free' || doc.entry.pricing === 'freemium')) score *= 1.1;
    if (wantsKind && doc.entry.kinds.includes(wantsKind)) score *= 1.25;
    results.push({ entry: doc.entry, level: strong ? 'strong' : 'partial', score, coverage, matched, missing, about });
  });
  results.sort((a, b) =>
    (a.level === b.level ? 0 : a.level === 'strong' ? -1 : 1) || b.score - a.score || a.entry.name.localeCompare(b.entry.name));
  return { results, vague, subject: subject.map((t) => t.text), uiPart: able && (parts || UI_PART.has(core.find((t) => t.able)?.key)) };
}

/** 'tag "Audio"' style reasons, from the match itself. */
export const explain = (r, max = 4) =>
  r.matched.slice(0, max).map((m) => {
    if (m.field === 'name' || m.field === 'description') return `${m.term} (${m.field}${m.exact ? '' : ', similar word'})`;
    return `${m.term} (${m.field} "${clean(m.text, 60)}")`;
  }).join(', ');
