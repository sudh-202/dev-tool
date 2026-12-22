// Real phrasings against the real catalog: the site's own lists plus the public table, once as it
// was before the facts were added and once with them. Every line must hold in both.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import source from '../server/catalog-data.generated.js';
import { buildCatalog } from '../server/catalog.js';
import { buildIndex, search } from '../server/search.js';
import { overlay, readFacts } from '../scripts/mock-data-api.mjs';

const rows = JSON.parse(readFileSync(new URL('./fixtures/public-tools.json', import.meta.url), 'utf8'));
const facts = readFacts(fileURLToPath(new URL('../data/facts', import.meta.url)));
const CATALOGS = {
  'before the facts': buildIndex(buildCatalog(source, { public_tools: rows })),
  'with the facts': buildIndex(buildCatalog(source, { public_tools: overlay(rows, facts).rows })),
};

const ANIMATED = /Aceternity|Magic UI|React Bits|Animata|Cult UI|21st|Awesmos|Motion Primitives|Smooth UI|Hover\.Dev/;
const UI = /Aceternity|Magic UI|HeroUI|Mantine|shadcn|coss|Cult UI|21st|Untitled|beUI|daisyUI|Awesmos|Hover\.Dev|Smooth UI/;

// need, what the first three clean matches must include, words read as the subject of the project
const FITS = [
  // The site's own examples (public/skill.md, src/pages/ConnectAgents.tsx).
  ['animated sections for a coffee shop site', ANIMATED, 'coffee'],
  ['I am building a site for a coffee shop and want animated sections. Which component libraries should I use?', ANIMATED, 'coffee'],
  ['I need sound design for a browser game. Which tools and libraries fit, and which are free?', /howler|ZzFX|jsfxr/],
  ['I want visual effects like sparks and smoke in a three.js scene. Which libraries should I use?', /three\.quarks/],
  ['animated hero section', ANIMATED],
  ['sound effects', /howler|ZzFX|jsfxr/],
  ['payment provider', /Stripe/],
  // The same wish for other businesses and in other words.
  ['animated sections coffee website', ANIMATED, 'coffee'],
  ['coffee site with animated sections', ANIMATED, 'coffee'],
  ["I'm creating a coffee site with different animated sections. Which free UI components can I use?", ANIMATED, 'coffee'],
  ['animated website sections for a bakery', ANIMATED, 'bakery'],
  ['animated sections for my barber shop', ANIMATED, 'barber'],
  ['sections for a bakery', /./, 'bakery'],
  ['UI components for a dental clinic website', UI, 'dental,clinic'],
  ['UI components for dentists', UI, 'dentists'],
  ['landing page for a restaurant', /Aceternity|Magic UI|Hover|Awesmos/, 'restaurant'],
  ['landing page for a law firm', /Aceternity|Magic UI|Hover|Awesmos/, 'law,firm'],
  ['landing page for restaurants', /Aceternity|Magic UI|Hover|Awesmos/, 'restaurants'],
  ['logo for a law firm', /Logo/, 'law,firm'],
  ['free icons for a pharmacy website', /Lord|Flaticon|React Icons/, 'pharmacy'],
  ['charts for a hospital app', /chart|boardui|Visualization/i, 'hospital'],
  ['particle background for a nightclub site', /tsParticles|Shaders|Aceternity|Awesmos/, 'nightclub'],
  ['text animation', ANIMATED],
  ['animated UI components', ANIMATED],
  ['sparks and smoke in three.js', /three\.quarks/],
  ['particle effects', /tsParticles|three\.quarks|Effekseer/],
  // What Claude asked in real runs.
  ['payment provider for SaaS subscriptions', /Stripe/],
  ['UI components for a dashboard with charts', /boardui|evilcharts|shadcn|Mantine|21st|Hover|Untitled/],
  ['accept payments', /Stripe/],
  ['payment processing', /Stripe/],
  ['take online payments for a yoga studio', /Stripe/, 'yoga'],
  ['I need a payment provider for my SaaS', /Stripe/],
  ['hosting', /./],
  ['database', /./],
  ['mobile app design inspiration', /Mobbin/],
  ['favicon', /Favicon/],
  ['motion planning for a robot arm', /MoveIt/],
  ['code review', /Review/],
  // Words that only link others must not count as something asked for.
  ['workflow automation between apps', /n8n/],
  ['code review inside GitHub', /Review/],
  ['AI code review', /Review/],
  ['icons across all my pages', /Lord|Flaticon|React Icons/],
  ['sound effects throughout a game', /howler|ZzFX|jsfxr/],
  // ... but "without code" does mean something.
  ['website builder without code', /Modulify|Bolt|PageFlow/],
  ['subscription billing', /Stripe/],
  ['remove the background from a photo', /ByBye|Photopea/],
  ['recurring payments', /Stripe/],
  ['fill PDF forms', /^PDF$/],
  ['fill in a PDF form', /^PDF$/],
  ['merge PDF files', /^PDF$/],
];

// The catalog has part of it (charts, sounds), but not the thing itself: never a clean match.
const HALF = [
  ['heart rate sensor sound', 'heart,rate,sensor'], ['blood pressure chart component', 'blood,pressure'],
  ['underwater acoustic sound recorder', 'underwater,acoustic'], ['medical image viewer component', 'medical,viewer'],
  ['satellite image viewer component', 'satellite,viewer'], ['tax form input component', 'tax'],
  ['soil moisture sensor chart', 'soil,moisture'], ['robot simulation between episodes', 'episodes'],
];

const NOTHING = [
  'library for parsing DICOM medical images', 'library for a DICOM viewer', 'dicom', 'DICOM medical image parser in browser', 'medical imaging viewer library', 'biryani recipe',
  'tax filing software for India', 'a Kubernetes operator for Kafka', 'kubernetes cluster', 'wedding venue in Paris',
  'wedding menu', 'cheap flight tickets', 'flight booking api', 'weather api', 'gift shop', 'library for a coffee shop',
  'software for a dental clinic', 'watch movies', 'dating app', 'gym workout plan', 'invoice generator',
  'bluetooth low energy library', 'legal advice for tenants', 'hotel booking engine',
];

for (const [when, index] of Object.entries(CATALOGS)) {
  test(`${FITS.length} needs find a clean match, ${when}`, () => {
    for (const [need, names, about = ''] of FITS) {
      const { results, subject } = search(index, need);
      const top = results.filter((r) => r.level === 'strong').slice(0, 3).map((r) => r.entry.name);
      assert.ok(top.some((n) => names.test(n)), `${need} -> ${top.join(', ') || 'nothing clean'}`);
      for (const word of about.split(',').filter(Boolean)) assert.ok(subject.includes(word), `${need}: "${word}" should be the subject, got ${subject}`);
    }
  });

  test(`${NOTHING.length} needs find nothing, ${when}`, () => {
    for (const need of NOTHING) {
      assert.deepEqual(search(index, need).results.map((r) => r.entry.name), [], need);
    }
  });

  test(`${HALF.length} half covered needs are partial and say what is missing, ${when}`, () => {
    for (const [need, words] of HALF) {
      const { results } = search(index, need);
      assert.ok(results.length, need);
      for (const r of results) {
        assert.equal(r.level, 'partial', `${need} -> ${r.entry.name}`);
        for (const w of words.split(',')) assert.ok(r.missing.includes(w) || r.matched.some((m) => m.term === w), `${need} -> ${r.entry.name}: ${w}`);
      }
    }
  });

  test(`a clean match covers every word asked for, ${when}`, () => {
    for (const [need] of [...FITS, ...HALF]) {
      for (const r of search(index, need).results) assert.ok(r.level === 'partial' || !r.missing.length, `${need} -> ${r.entry.name}: ${r.missing}`);
    }
  });

  test(`Stripe is the only clean match for payments, ${when}`, () => {
    for (const need of ['payment provider', 'accept payments', 'checkout', 'billing', 'payment processing']) {
      assert.deepEqual(search(index, need).results.filter((r) => r.level === 'strong').map((r) => r.entry.name), ['Stripe'], need);
    }
  });

  test(`PostgreSQL comes first for postgres, ${when}`, () => {
    for (const need of ['postgres', 'PostgreSQL']) assert.equal(search(index, need).results[0].entry.name, 'PostgreSQL', need);
  });

  test(`a missing quality leaves a partial match, ${when}`, () => {
    const { results } = search(index, 'kawaii icons');
    assert.ok(results.length && results.every((r) => r.level === 'partial' && r.missing.includes('kawaii')));
  });

  test(`moving robots and film are not UI animation, ${when}`, () => {
    for (const need of ['animated sections', 'animated UI components', 'animated landing page', 'animation library']) {
      const names = search(index, need).results.map((r) => r.entry.name);
      assert.ok(!names.some((n) => /MoveIt|Natron|Pinocchio|Nav2|robosuite/.test(n)), `${need} -> ${names}`);
    }
  });

  test(`a shop on the site does not find shops, ${when}`, () => {
    for (const need of ['animated sections for a coffee shop site', 'icons for a toy store', 'landing page for a flower shop']) {
      const names = search(index, need).results.map((r) => r.entry.name);
      assert.ok(names.length && !names.some((n) => /Gameloot|GamerPlanet/.test(n)), `${need} -> ${names}`);
    }
  });
}
