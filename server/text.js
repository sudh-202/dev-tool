// Text helpers shared by the MCP server: cleaning untrusted catalog text, and turning text into
// comparable word stems for the search.

// Some catalog rows were pasted through the wrong character set ("‚Äî" for a dash).
const MOJIBAKE = [
  ['‚Äî', '—'], ['‚Äì', '–'], ['‚Äë', '-'], ['‚Äê', '-'], ['‚Äô', "'"], ['‚Äò', "'"],
  ['‚Äú', '"'], ['‚Äù', '"'], ['‚Ä¶', '…'], ['‚ÄØ', ' '], ['¬†', ' '],
];

/**
 * One safe line from untrusted text: no control, zero-width or text-direction characters, no line
 * breaks, at most `max` characters. Returns '' for anything that is not text.
 */
export function clean(value, max = 300) {
  if (typeof value !== 'string') return '';
  // Bound the work before the regexes run.
  let s = value.slice(0, max * 4 + 200);
  for (const [bad, good] of MOJIBAKE) if (s.includes(bad)) s = s.split(bad).join(good);
  s = s
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ')
    .replace(/[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff\u{e0000}-\u{e007f}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (s.length <= max) return s;
  // Cut on whole characters so an emoji is never split in half.
  return `${[...s.slice(0, max)].slice(0, max - 1).join('').replace(/[\ud800-\udbff]$/, '').trimEnd()}…`;
}

export const cleanList = (value, maxItems = 20, maxLength = 60) =>
  Array.isArray(value)
    ? [...new Set(value.map((v) => clean(v, maxLength)).filter(Boolean))].slice(0, maxItems)
    : [];

export const slug = (s) =>
  String(s ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

// ───────────────────────── word stems ─────────────────────────

const SPELLING = {
  colour: 'color', colours: 'colors', grey: 'gray', licence: 'license', centre: 'center',
  catalogue: 'catalog', localisation: 'localization', visualisation: 'visualization',
  optimisation: 'optimization', js: 'javascript', ts: 'typescript',
  // Words the light rules below would cut too short.
  theming: 'theme', themed: 'theme', coding: 'code', writing: 'write', naming: 'name', styling: 'style',
  styled: 'style', caching: 'cache', routing: 'route', sharing: 'share', tuning: 'tune', gaming: 'game',
  prices: 'pricing', price: 'pricing', priced: 'pricing', postgresql: 'postgres', string: 'string', drawing: 'draw',
};

/** Light stemming: plurals and the animate/animated/animation family. Never touches short words. */
export function stem(word) {
  let w = Object.hasOwn(SPELLING, word) ? SPELLING[word] : word;
  if (w.length > 4 && w.endsWith('ies')) w = `${w.slice(0, -3)}y`;
  else if (w.length > 5 && /(ss|sh|ch|x)es$/.test(w)) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith('s') && !/(ss|us|is|as)$/.test(w)) w = w.slice(0, -1);

  if (w.length > 6 && /(ation|ating|ator)$/.test(w)) return w.replace(/(ation|ating|ator)$/, 'at');
  if (w.length > 5 && /(ated|ate)$/.test(w)) return w.replace(/(ated|ate)$/, 'at');
  const m = w.match(/^(.{3,})(ing|ed)$/);
  if (m && /[aeiouy]/.test(m[1])) {
    let base = m[1];
    if (/([bdgkmnprt])\1$/.test(base)) base = base.slice(0, -1);
    return base.replace(/e$/, '');
  }
  // "scrape" meets "scraping"; short words keep their e ("theme" is not "them").
  // Stripe is not a LED strip.
  if (w.length > 5 && w.endsWith('e') && w !== 'stripe') return w.slice(0, -1);
  return w;
}

// Names the capital letter rule takes apart, so "GitHub" and "github" stay one word.
const SPLIT_NAMES = /\b(?:web gl|web gpu|git hub|git lab|you tube|java script|type script|postgre sql|my sql|open ai|graph ql|mongo db)\b/g;

/** Words of a text, lower case. "SplitText" is read as "split text", "SaaS" and "iOS" stay whole. */
export const words = (text) =>
  String(text ?? '')
    .replace(/([a-z\d]{2})([A-Z][a-z]|[A-Z]{2,}\b)/g, '$1 $2')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/\bself[ -]host/g, 'selfhost') // "self-hosted" is not "hosting"
    .replace(SPLIT_NAMES, (m) => m.replace(' ', ''))
    .match(/[a-z0-9]+/g) || [];

/** " stem stem stem " with spaces at both ends, so `includes(' x y ')` finds whole words and phrases. */
export const stemLine = (text) => ` ${words(text).map(stem).join(' ')} `;
