// Small made-up catalog and in-process server for the tests. No network.
import { createServer, request } from 'node:http';
import { createLiveSource } from '../server/live.js';
import { createHandler, createRateLimit } from '../server/protocol.js';
import { createTools } from '../server/tools.js';
import { createMock } from '../scripts/mock-data-api.mjs';

export const source = () => ({
  pickCategories: { sound: 'Sound', simulation: 'Simulate', other: 'Worth a look' },
  skillCategories: { documents: 'Documents', design: 'Design' },
  githubPicks: [
    { repo: 'acme/boomkit', name: 'Boomkit', category: 'sound', what: 'Plays sound effects in web games.', bestFor: 'Browser games', tags: ['audio'], language: 'TypeScript', license: 'MIT', useCases: ['game sound effects'], install: 'npm install boomkit', checkedAt: '2026-01-02' },
    { repo: 'acme/simlab', name: 'Sim Lab', category: 'simulation', what: 'Simulates robots.', bestFor: 'Researchers', tags: ['physics'], language: 'Python' },
    { repo: 'Acme/SimLab', name: 'Sim Lab', category: 'simulation', what: 'Same repo from another list.', bestFor: 'Researchers', tags: ['gpu'], language: 'Python' },
    { repo: 'acme/closed', name: 'Closed Thing', category: 'sound', what: 'Audio engine for research only.', bestFor: 'Labs', tags: ['audio'], language: 'C++', license: 'Custom non-commercial' },
  ],
  aiSkills: [
    { name: 'PDF Filler', category: 'documents', what: 'Fills PDF forms.', bestFor: 'Office work', url: 'https://github.com/acme/skills/tree/main/pdf', repo: 'acme/skills', agents: ['claude'], official: false, publisher: 'Acme', install: null },
  ],
  library: {
    updated: '2026-01-01',
    sources: [
      { id: 'shiny-ui', name: 'Shiny UI', url: 'https://shiny.example.com', kind: 'animated-components', description: 'Animated components for landing pages.', tags: ['animation', 'hero'], frameworks: ['react'], install: 'See component page', llmsTxt: 'https://shiny.example.com/llms.txt', registryIndex: null, bestFor: 'Hero sections.', avoid: 'Dense app screens.' },
      { id: 'magic-ui', name: 'Magic UI', url: 'https://magicui.design', kind: 'animated-components', description: 'Effects.', tags: ['animation'], frameworks: ['react'], install: 'npx shadcn@latest add x', llmsTxt: 'https://magicui.design/llms.txt', registryIndex: null, bestFor: 'Marketing pages.', avoid: 'Tables.' },
      { id: 'mantine', name: 'Mantine', url: 'https://mantine.dev', kind: 'component-library', description: 'Full library.', tags: ['forms'], frameworks: ['react'], install: 'npm install @mantine/core', llmsTxt: 'https://mantine.dev/llms.txt', registryIndex: null, bestFor: 'Internal tools.', avoid: 'Tailwind.' },
    ],
  },
});

export const row = (o) => ({
  id: crypto.randomUUID(), title: 'x', url: 'https://x.example', description: '', category: 'Design', tags: [], logo_url: null, rating: null,
  sort_order: 0, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', ...o,
});

export const rows = () => [
  row({ title: 'Free Icons Co', url: 'https://icons.example', description: 'Icon set.', tags: ['icons'], pricing: 'free', license: 'MIT', checked_at: '2026-01-03', use_cases: ['app icons'] }),
  row({ title: 'Icon Mix', url: 'https://mix.example', description: 'More icons.', tags: ['icons'], pricing: 'freemium', pricing_note: '100 icons free, the rest paid' }),
  row({ title: 'Icon Deluxe', url: 'https://deluxe.example', description: 'Icons for sale.', tags: ['icons'], pricing: 'paid' }),
  row({ title: 'Icon Mystery', url: 'https://mystery.example', description: 'Icons.', tags: ['icons'] }),
  row({ title: 'Shiny', url: 'https://www.shiny.example.com/home/', description: 'Old text.', tags: ['React'], pricing: 'freemium', pricing_note: 'Free components; Pro is paid', license: 'MIT', component_types: ['hero sections'], use_cases: ['product launch page'], install: 'npx shadcn@latest add @shiny/hero', checked_at: '2026-02-01' }),
  row({ title: 'Films', url: 'https://films.example', category: 'Movies', description: 'Watch films with icons.' }),
  row({ title: 'Film App', url: 'https://filmapp.example', category: 'Movie ', description: 'Icons.' }),
  row({ title: 'Bad Link', url: 'javascript:alert(1)', description: 'icons' }),
  row({ title: 'Notes', url: 'https://notes.example', description: 'Note taking.' }),
  row({ title: 'Notes', url: 'https://othernotes.example', description: 'Note taking.' }),
  row({ title: 'Tool A', url: 'https://labs.google/fx/tools/a', description: 'First lab tool.' }),
  row({ title: 'Tool B', url: 'https://labs.google/fx/tools/b', description: 'Second lab tool.' }),
  row({ title: 'Pay Co', url: 'https://pay.example', description: 'A payment processing platform.' }),
];

export const LLMS = {
  'https://magicui.design/llms.txt': `# Magic UI
## Components
- [Text Reveal](https://magicui.design/docs/components/text-reveal): Reveals text on scroll.
- [Hero Video Dialog](https://magicui.design/docs/components/hero-video-dialog): A hero video dialog component.
- [Evil](https://evil.example/x): Hero from another host.
- [Bento Grid](https://magicui.design/docs/components/bento-grid): Layout grid.
## Examples
- [Hero Demo](https://github.com/x/hero-demo.tsx): Example usage
`,
  'https://mantine.dev/llms.txt': `# Mantine
## FAQ
- [Hero question?](https://mantine.dev/llms/q-hero.md): Not a component
## Core
- [Table](https://mantine.dev/llms/core-table.md): Render table
`,
};

export const okFetch = async (url) => {
  const text = LLMS[url];
  return text ? new Response(text) : new Response('no', { status: 404 });
};

export const live = (tables = { public_tools: rows() }) => async () => ({
  tables: { public_tools: [], github_picks: [], ai_skills: [], ...tables }, missing: [], stale: [], version: 'v1',
});

export const makeTools = (o = {}) => createTools({ source: source(), loadLive: live(), fetch: okFetch, ...o });
export const textOf = (r) => r.content[0].text;

/** A real HTTP server around the handler. Returns { url, post, close }. */
export async function startServer({ callTool = makeTools(), max = 1000, now } = {}) {
  const handler = createHandler({ callTool, rateLimit: createRateLimit({ max, now }) });
  const server = createServer(handler);
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  const url = `http://127.0.0.1:${server.address().port}/api/mcp`;
  // node:http, because fetch() refuses to send some of the headers tested here.
  const send = (method, headers, body) => new Promise((resolve, reject) => {
    const req = request(url, { method, headers }, async (res) => {
      let text = '';
      for await (const c of res) text += c;
      let json;
      try { json = text ? JSON.parse(text) : undefined; } catch { json = undefined; }
      resolve({ status: res.statusCode, headers: res.headers, text, json });
    });
    req.on('error', reject);
    req.end(body);
  });
  const post = (body, headers = {}) =>
    send('POST', { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers }, typeof body === 'string' ? body : JSON.stringify(body));
  return { url, send, post, close: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }) };
}

export async function startMock(tables = { public_tools: rows() }) {
  const mock = createMock({ tables });
  const url = await mock.listen();
  const control = (what, body) => fetch(`${url}/__test/${what}`, { method: 'POST', body: JSON.stringify(body || {}) }).then((r) => r.json());
  const stats = () => fetch(`${url}/__test/stats`).then((r) => r.json());
  return { url, control, stats, close: mock.close, source: (o = {}) => createLiveSource({ apiUrl: url, authUrl: url, ...o }) };
}
