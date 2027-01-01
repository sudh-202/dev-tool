// The whole feature in a real browser, on desktop (1440) and phone (390, with finger taps).
//
//   node tests/e2e/flows.mjs                    everything
//   node tests/e2e/flows.mjs 390 approve        one width, only checks whose name has "approve"
//   SHOTS=/some/folder node tests/e2e/flows.mjs also saves screenshots there
//
// Starts and removes its own database, data API, site and browser. See serve.mjs to look around by hand.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { API, PORTS, USERS } from './config.mjs';
import { launch, sleep } from './browser.mjs';
import { sql } from './db.mjs';
import { start } from './serve.mjs';

const args = process.argv.slice(2);
const widths = args.filter((a) => /^\d+$/.test(a)).map(Number);
const only = args.filter((a) => !/^\d+$/.test(a)).join(' ');
const SHOTS = process.env.SHOTS;

const failNext = (method, table, times = 1) => fetch(`${API}/__test/fail`, { method: 'POST', body: JSON.stringify({ method, table, times }) });
const row = async (q) => JSON.parse((await sql(`SELECT coalesce(json_agg(t), '[]') FROM (${q}) t`)) || '[]');
const reset = async () => {
  await sql(`TRUNCATE user_submissions, tool_suggestions, app_users, tools; DELETE FROM github_picks; DELETE FROM ai_skills;
    DELETE FROM public_tools WHERE url LIKE '%example%';
    INSERT INTO github_picks (repo, name, what, best_for, category, collection, tags, created_at) VALUES
      ('older/table-kit', 'Table kit', 'Ready-made tables.', 'Website makers', 'other', 'More picks', '{tables}', now() - interval '2 days'),
      ('21ar/open-ui', 'Open UI', 'Buttons, forms and layouts to copy.', 'Website makers', 'design', 'Design finds', '{components}', now() - interval '1 hour');`);
};

const checks = [];
const check = (name, fn) => checks.push([name, fn]);

const SEARCH = 'form[role=search]';
const barInView = (p) => p.evaluate(`(() => { const r = document.querySelector('${SEARCH}').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()`);
const card = (repo) => `[...document.querySelectorAll('#github-picks-board a[href="https://github.com/${repo}"]')].length`;
const dialogOpen = (p, title) => p.until(`document.querySelector('[role=dialog]')?.innerText.includes(${JSON.stringify(title)})`, `the dialog "${title}"`);
const dialogClosed = (p) => p.until(`!document.querySelector('[role=dialog]')`, 'the dialog to close');
const inQueue = (name) => `[...document.querySelectorAll('[data-review]')].find((li) => li.innerText.includes(${JSON.stringify(name)}))`;

check('github search: "/" opens the field, and clearing brings the list back', async (p, shot) => {
  await p.goto('/github');
  await p.see('repos worth using');
  assert.ok(await p.has('button', 'Collection: All collections'));
  assert.equal(await p.evaluate(`document.querySelector('[aria-label="Sort"] [aria-pressed=true]').innerText`), 'Newest');
  const y = await p.evaluate('scrollY');
  await p.key('/');
  assert.equal(await p.evaluate(`document.activeElement.type`), 'search');
  assert.ok(await barInView(p));
  assert.equal(await p.evaluate('scrollY'), y, 'the page did not move');
  await shot('all-picks');
  await p.type('open ui');
  await p.until(card('21ar/open-ui'), 'Open UI in the results');
  await p.key('Enter');
  await sleep(700);
  assert.equal(await p.evaluate(`document.querySelector('${SEARCH} input').value`), 'open ui');
  await shot('search-open-ui');
  await p.click('button', 'Clear search', SEARCH);
  await p.see('repos worth using');
});

check('github search: finds built-in and added repos by words, link and category', async (p) => {
  await p.goto('/github');
  await p.see('repos worth using');
  await p.click('field', /^Search repos/, SEARCH);
  for (const [q, repo] of [['open-ui', '21ar/open-ui'], ['https://github.com/21AR/Open-UI', '21ar/open-ui'], ['tables website', 'older/table-kit'], ['ros mcp', 'robotmcp/ros-mcp-server']]) {
    await p.type(q);
    await p.until(card(repo), `${repo} for "${q}"`);
  }
  await p.type('https://github.com/no/thing');
  await p.see('Add no/thing');
  await p.type('');
  await p.click('button', /^Collection:/);
  await p.click('any', /^Design finds/, '[role=menu]');
  await p.until(`${card('21ar/open-ui')} && !${card('older/table-kit')}`, 'only the chosen collection');
  await p.click('button', 'Remove filter Design finds');
  await p.until(card('older/table-kit'), 'the whole list again');
});

check('github: a role finds its repo, and a card opens and closes its details', async (p, shot) => {
  await p.goto('/github');
  await p.see('repos worth using');
  await p.click('field', /^Search repos/, SEARCH);
  await p.type('world builder');
  await p.until(card('princeton-vl/infinigen'), 'Infinigen for "world builder"');
  await p.click('button', 'Infinigen', '#github-picks-board');
  await dialogOpen(p, 'Copy link');
  await dialogOpen(p, 'BSD-3-Clause');
  await shot('details');
  await p.key('Escape');
  await dialogClosed(p);
  assert.equal(await p.evaluate('document.activeElement.textContent'), 'Infinigen', 'the focus is back on the card');
  await p.click('button', 'Clear search', SEARCH);
  await p.click('button', /^Games:/, '[aria-label="Filter by category"]');
  await p.see('Make games');
  await p.until(`${card('CoplayDev/unity-mcp')} && !${card('robotmcp/ros-mcp-server')}`, 'only games');
});

check('github: a new pick shows on the next visit, and a failed refresh keeps the list', async (p) => {
  await p.goto('/github');
  await p.until(card('21ar/open-ui'));
  await sql(`INSERT INTO github_picks (repo, name) VALUES ('fresh/pick', 'Fresh pick')`);
  // As if the last visit was two minutes ago.
  await p.evaluate(`(() => { const k = 'github-picks-db-v1', c = JSON.parse(localStorage.getItem(k)); c.at -= 120000; localStorage.setItem(k, JSON.stringify(c)); })()`);
  await p.goto('/github');
  await p.until(card('fresh/pick'), 'the new pick');
  await p.evaluate(`(() => { const k = 'github-picks-db-v1', c = JSON.parse(localStorage.getItem(k)); c.at -= 120000; localStorage.setItem(k, JSON.stringify(c)); })()`);
  await failNext('GET', 'github_picks', 5);
  await p.goto('/github');
  await sleep(1500);
  assert.ok(await p.evaluate(card('fresh/pick')), 'still there after a failed refresh');
  await failNext('GET', 'github_picks', 0);
});

check('signed out: every Add button goes to sign-in and comes back to the open form', async (p, shot) => {
  for (const [path, button, title, back] of [['/github', 'Add a repo', 'Add a repo', '/github'], ['/ai-skills', 'Add a skill', 'Add a skill', '/ai-skills'], ['/ai-skills', /Tool$/, 'Add New Tool', '/']]) {
    await p.goto(path, 'out');
    await p.click('button', button);
    await p.until(`location.pathname === '/login'`, 'the sign-in page');
    if (path === '/github') await shot('login');
    assert.ok(!(await p.has('button', 'Your submissions')), 'no bar on the sign-in page');
    await p.click('button', 'Sign in as a');
    await dialogOpen(p, title);
    assert.equal(await p.evaluate('location.pathname + location.search'), back);
    await p.key('Escape');
    await dialogClosed(p);
  }
});

const openMine = (p) => p.click('button', /^Your repos/);

const addRepo = async (p, repo, choice, shot) => {
  await p.goto('/github', 'a');
  await p.click('button', 'Add a repo', 'header');
  await dialogOpen(p, 'Add a repo');
  await p.fill(/^GitHub link/, repo);
  await p.click('button', 'Fill from GitHub');
  await p.until(`document.querySelector('[role=dialog] textarea').value.includes('fake GitHub')`, 'the description from GitHub');
  if (choice) await p.click('any', choice);
  await shot?.('add-repo');
  await p.click('button', choice ? 'Send to the admin' : 'Save for me');
  await dialogClosed(p);
};

check('repo: keeping one for yourself, invisible to everyone else', async (p, shot, other) => {
  await addRepo(p, 'https://github.com/me/my-kit/tree/main', null, shot);
  await p.see('Your repos');
  await p.see('Only you');
  await shot('your-repos');
  await p.click('field', /^Search repos/, SEARCH);
  await p.type('my kit');
  await p.until(card('me/my-kit'));
  await p.see('Yours (Only you)');
  const [r] = await row('SELECT * FROM user_submissions');
  assert.deepEqual([r.user_id, r.status, r.url, r.repo, r.language], [USERS.a.id, 'private', 'https://github.com/me/my-kit', 'me/my-kit', 'TypeScript']);

  for (const who of ['b', 'out']) {
    const q = await other(who);
    await q.goto('/github');
    await q.see('repos worth using');
    await q.click('field', /^Search repos/, SEARCH);
    await q.type('me/my-kit');
    await q.see('0 repos match');
  }
  const admin = await other('admin');
  await admin.goto('/admin');
  await admin.see('Nothing is waiting');
  assert.ok(!(await admin.text()).includes('my-kit'));
});

check('repo: send, admin edits and approves, everyone sees it', async (p, shot, other) => {
  await addRepo(p, 'me/my-kit', 'Send to the admin to publish for everyone');
  await p.see('Waiting for review');
  const admin = await other('admin');
  await admin.goto('/admin');
  await admin.see('1 waiting for review');
  await admin.click('button', /^Edit/, '[data-review]');
  await admin.fill('Name', 'My kit, renamed', '[data-review]');
  await admin.select('Category', 'design', '[data-review]');
  await admin.evaluate(`document.querySelector('[data-review]').scrollIntoView({ block: 'center' })`);
  await shot('admin-review', admin);
  await admin.click('button', 'Approve my-kit', '[data-review]');
  await admin.see('Waiting (0)');
  await admin.see('Reviewed (1)');
  const [pick] = await row(`SELECT * FROM github_picks WHERE repo = 'me/my-kit'`);
  assert.deepEqual([pick.name, pick.category, pick.collection], ['My kit, renamed', 'design', 'Sent in by users']);

  const visitor = await other('out');
  await visitor.goto('/github');
  await visitor.until(card('me/my-kit'));
  await visitor.see('My kit, renamed');
  await p.goto('/github');
  await p.see('Yours (Published)');
  await openMine(p);

  // Their own later change stays theirs.
  await p.click('button', 'Edit my-kit');
  await dialogOpen(p, 'This one is published');
  await p.fill('Name', 'Private new name');
  await p.click('button', 'Save for me');
  await dialogClosed(p);
  await p.see('Private new name');
  assert.equal((await row(`SELECT name FROM github_picks WHERE repo = 'me/my-kit'`))[0].name, 'My kit, renamed');
  assert.equal((await row('SELECT status FROM user_submissions'))[0].status, 'private');
});

check('repo: take back, send again, edit and delete', async (p) => {
  await addRepo(p, 'me/my-kit', 'Send to the admin to publish for everyone');
  await openMine(p);
  await p.click('button', 'Take back');
  await p.see('Only you');
  await p.click('button', 'Send to the admin');
  await p.see('Waiting for review');
  assert.equal((await row('SELECT status FROM user_submissions'))[0].status, 'pending');
  await p.click('button', 'Edit my-kit');
  await dialogOpen(p, 'Edit my-kit');
  await p.fill('Name', 'Better');
  await p.click('button', 'Send to the admin');
  await dialogClosed(p);
  await p.see('Better');
  await p.click('button', 'Delete Better');
  await p.click('button', 'Keep');
  await p.click('button', 'Delete Better');
  await p.click('button', 'Delete');
  await p.gone('Your repos');
  assert.equal((await row('SELECT id FROM user_submissions')).length, 0);
});

check('repo: clear messages for a repo that is missing, already public, or added twice', async (p) => {
  await p.goto('/github');
  await p.click('button', 'Add a repo', 'header');
  await p.fill(/^GitHub link/, 'missing/repo');
  await p.click('button', 'Fill from GitHub');
  await p.until(`document.querySelector('[role=dialog] [role=alert]').innerText`, 'a message');
  await p.fill(/^GitHub link/, 'https://github.com/21AR/open-ui');
  await p.fill('Name', 'Open UI');
  await p.fill('What it does', 'x');
  await p.click('any', 'Send to the admin to publish for everyone');
  await p.click('button', 'Send to the admin');
  await p.see('Everyone can already see this one');
  await p.click('any', 'Only for me');
  await p.click('button', 'Save for me');
  await dialogClosed(p);
  await p.see('Your repos');
  await p.click('button', 'Add a repo', 'header');
  await p.fill(/^GitHub link/, '21ar/open-ui');
  await p.fill('Name', 'Open UI');
  await p.fill('What it does', 'x');
  await p.click('button', 'Save for me');
  await p.see('You already added this one');
});

check('skill: send, the admin rejects it, it stays yours', async (p, shot, other) => {
  await p.goto('/ai-skills');
  await p.click('button', 'Add a skill', 'main, #root');
  await dialogOpen(p, 'Add a skill');
  await p.fill('Skill link', 'javascript:alert(1)');
  await p.fill('Name', 'Neat skill');
  await p.fill('What it does', 'Does a neat thing');
  await p.click('button', 'Save for me');
  await p.see('starting with https://');
  await p.fill('Skill link', 'https://github.com/me/skills/tree/main/skills/neat');
  await p.click('any', 'Codex');
  await p.fill(/^Install command/, 'npx skills add me/skills');
  await p.click('any', 'Send to the admin to publish for everyone');
  await p.fill(/^Note for the admin/, 'Please have a look');
  await shot('add-skill');
  await p.click('button', 'Send to the admin');
  await dialogClosed(p);
  await p.see('Your skills');
  const admin = await other('admin');
  await admin.goto('/admin');
  await admin.see('Please have a look');
  await admin.see('npx skills add me/skills');
  await admin.click('button', 'Reject Neat skill');
  await admin.see('Waiting (0)');
  assert.equal((await row('SELECT id FROM ai_skills')).length, 0);
  await p.goto('/ai-skills');
  await p.see('Not accepted');
  await p.click('button', 'Your skills');
  await p.evaluate(`document.querySelector('[aria-label="Your skills"]').scrollIntoView({ block: 'center' })`);
  await shot('your-skills');
});

check('skill: approving again works after the second step failed; never marked official', async (p, shot, other) => {
  await sql(`INSERT INTO user_submissions (user_id, user_name, kind, url, repo, name, what, category, agents, status, submitted_at)
             VALUES ('${USERS.a.id}', 'Asha', 'skill', 'https://github.com/me/skills', 'me/skills', 'Neat skill', 'Neat', 'design', '{claude}', 'pending', now())`);
  const admin = await other('admin');
  await admin.goto('/admin');
  await admin.see('Neat skill');
  await failNext('PATCH', 'user_submissions');
  await admin.click('button', 'Approve Neat skill');
  await admin.see('Press Approve again');
  assert.equal((await row('SELECT status FROM user_submissions'))[0].status, 'pending');
  await admin.click('button', 'Approve Neat skill');
  await admin.see('Waiting (0)');
  const skills = await row('SELECT * FROM ai_skills');
  assert.deepEqual(skills.map((s) => [s.name, s.official, s.publisher]), [['Neat skill', false, 'me']]);
  assert.equal((await row('SELECT status FROM user_submissions'))[0].status, 'approved');
  const visitor = await other('out');
  await visitor.goto('/ai-skills');
  await visitor.see('Neat skill');
});

check('admin: an item the sender changed meanwhile is not published', async (p, shot, other) => {
  await addRepo(p, 'me/my-kit', 'Send to the admin to publish for everyone');
  const admin = await other('admin');
  await admin.goto('/admin');
  await admin.until(inQueue('my-kit'));
  await openMine(p);
  await p.click('button', 'Take back');
  await p.see('Only you');
  await admin.click('button', 'Approve my-kit');
  await admin.see('changed or took back');
  assert.equal((await row(`SELECT id FROM github_picks WHERE repo = 'me/my-kit'`)).length, 0);
});

const addTool = async (p, name) => {
  await p.goto('/ai-skills', 'a');
  await p.click('button', /Tool$/, '[aria-label="Add your own"]');
  await dialogOpen(p, 'Add New Tool');
  await p.fill('Name*', name);
  await p.fill('URL*', `https://${name.toLowerCase()}.example.com`);
  await p.fill('Add category and press Enter', 'Design');
  await p.key('Enter');
  await p.click('any', 'Send to the admin to publish for everyone');
};

check('tool: added for yourself and sent, then approved for everyone', async (p, shot, other) => {
  await addTool(p, 'Zebra');
  await p.evaluate(`[...document.querySelectorAll('[role=dialog] fieldset')].pop().scrollIntoView({ block: 'center' })`);
  await shot('add-tool');
  await p.click('button', 'Add and send to the admin');
  await dialogClosed(p);
  await p.see('Saved and sent to the admin');
  const [tool] = await row('SELECT * FROM tools');
  const [sent] = await row('SELECT * FROM tool_suggestions');
  assert.deepEqual([tool.title, tool.user_id, sent.title, sent.status], ['Zebra', USERS.a.id, 'Zebra', 'pending']);
  await p.click('button', 'Your submissions');
  await dialogOpen(p, 'Tools you sent to the admin');
  await p.see('Waiting for review');
  await shot('your-submissions');
  const admin = await other('admin');
  await admin.goto('/admin');
  await admin.click('button', 'Approve Zebra');
  await admin.see('Waiting (0)');
  assert.equal((await row(`SELECT id FROM public_tools WHERE title = 'Zebra'`)).length, 1);
});

check('tool: when sending fails, the tool is still saved', async (p) => {
  await addTool(p, 'Yak');
  await failNext('POST', 'tool_suggestions');
  await p.click('button', 'Add and send to the admin');
  await p.see('Saved, but not sent to the admin');
  assert.equal((await row('SELECT id FROM tools')).length, 1);
  assert.equal((await row('SELECT id FROM tool_suggestions')).length, 0);
});

check('admin queue: a dangerous link cannot be opened or approved', async (p, shot, other) => {
  await sql(`INSERT INTO tool_suggestions (user_id, user_name, title, url) VALUES ('${USERS.b.id}', 'Ben', 'Bad link', 'javascript:alert(1)')`);
  const admin = await other('admin');
  await admin.goto('/admin');
  await admin.until(inQueue('Bad link'));
  assert.equal(await admin.evaluate(`${inQueue('Bad link')}.querySelectorAll('a').length`), 0);
  assert.equal((await admin.boxOf('button', 'Approve Bad link')).disabled, true);
  await admin.click('button', 'Reject Bad link');
  await admin.see('Reviewed (1)');
});

check('admin: publishes straight away, and a skill can go to GitHub picks too', async (p, shot, other) => {
  const admin = await other('admin');
  await admin.goto('/github');
  await admin.click('button', 'Add a repo', 'header');
  await admin.fill(/^GitHub link/, 'boss/repo');
  await admin.click('button', 'Fill from GitHub');
  await admin.until(`document.querySelector('[role=dialog] textarea').value`);
  await admin.click('any', 'Publish for everyone now');
  await admin.click('button', 'Publish for everyone');
  await dialogClosed(admin);
  await admin.until(card('boss/repo'));
  assert.deepEqual((await row(`SELECT collection FROM github_picks WHERE repo = 'boss/repo'`))[0], { collection: 'More picks' });

  await admin.goto('/admin');
  const link = 'https://github.com/maker/ui-skill';
  await admin.fill(/^(Skill link|https:)/, link, 'section[aria-labelledby*=skill] form, form:has(textarea.font-mono)');
  const form = 'form:has(textarea.font-mono)';
  assert.equal(await admin.evaluate(`document.querySelector('${form} input[placeholder^="GitHub repo"]').value`), 'maker/ui-skill');
  assert.equal(await admin.evaluate(`document.querySelector('${form} input[placeholder^="Publisher"]').value`), 'maker');
  await admin.fill(/^(Skill name|Name)/, 'UI skill', form);
  await admin.fill(/^What it does/, 'Makes screens', form);
  await admin.see('Also show on GitHub picks');
  await shot('admin-ai-skill', admin);
  await admin.click('button', 'Add to AI skills', form);
  await admin.see('It shows on the AI skills page and on GitHub picks.');
  assert.equal((await row(`SELECT id FROM github_picks WHERE repo = 'maker/ui-skill'`)).length, 1);
  assert.equal((await row(`SELECT repo FROM ai_skills`))[0].repo, 'maker/ui-skill');
});

check('ai skills: a saved row with a full link as repo gets its publisher and picture', async (p) => {
  await sql(`INSERT INTO ai_skills (name, url, repo, publisher, what) VALUES ('Open UI', 'https://github.com/21ar/open-ui', 'https://github.com/21ar/open-ui', '', 'UI parts')`);
  await p.goto('/ai-skills');
  await p.see('Open UI');
  await p.see('21ar');
  assert.ok(await p.evaluate(`!!document.querySelector('img[src*="github.com/21ar"]') || !document.querySelector('img[src*="https://github.com/https"]')`));
  await p.click('field', /search skills/i);
  await p.type('open-ui');
  await p.until(`[...document.querySelectorAll('h3')].some((h) => h.innerText.includes('Open UI'))`);
});

const PAGES = ['/', '/favorites', '/recent', '/categories', '/category/design', '/settings', '/prompts', '/notebook', '/workbench', '/bookmarks', '/sheet', '/skills', '/github', '/ai-skills', '/connect', '/admin'];
check('the "Add your own" bar is on every page, usable, and covers nothing', async (p, shot, other) => {
  const admin = await other('admin');
  for (const path of PAGES) {
    await admin.goto(path);
    await admin.until(`document.querySelector('[aria-label="Add your own"]')`, `the bar on ${path}`);
    await sleep(500);
    const seen = await admin.evaluate(`(() => {
      const bars = document.querySelectorAll('[aria-label="Add your own"]');
      const small = [...bars[0].querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).length;
      const r = bars[0].getBoundingClientRect();
      const hidden = [...bars[0].querySelectorAll('button')].filter((b) => { const q = b.getBoundingClientRect(); const t = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return !b.contains(t); }).length;
      return { bars: bars.length, small, hidden, pos: getComputedStyle(bars[0]).position, wide: document.documentElement.scrollWidth > document.documentElement.clientWidth, inside: r.left >= 0 && r.right <= innerWidth };
    })()`);
    assert.deepEqual(seen, { bars: 1, small: 0, hidden: 0, pos: 'static', wide: false, inside: true }, path);
    await shot(`page${path.replaceAll('/', '-')}`, admin);
  }
  await admin.goto('/no-such-page');
  assert.ok(!(await admin.evaluate(`!!document.querySelector('[aria-label="Add your own"]')`)), 'not on the 404 page');
  await admin.goto('/sheet');
  const extra = await admin.evaluate('document.documentElement.scrollHeight - innerHeight');
  assert.ok(extra <= (admin.phone ? 110 : 2), `the sheet page does not scroll twice (${extra}px extra)`);
});

check('dialogs fit the screen and scroll by finger', async (p) => {
  await p.goto('/ai-skills');
  await p.click('button', 'Add a skill', '#root');
  await dialogOpen(p, 'Add a skill');
  const d = await p.evaluate(`(() => { const e = document.querySelector('[role=dialog]'), r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, side: e.scrollWidth - e.clientWidth, room: e.scrollHeight - e.clientHeight, focus: e.contains(document.activeElement), h: innerHeight, w: innerWidth }; })()`);
  assert.ok(d.top >= 0 && d.bottom <= d.h && d.left >= 0 && d.right <= d.w && d.side <= 0 && d.focus, JSON.stringify(d));
  if (!p.phone) return;
  assert.ok(d.room > 0, 'longer than the screen');
  const page = await p.evaluate('scrollY');
  for (let i = 0; i < 4; i++) await p.swipe(200, 650, 250);
  const s = await p.evaluate(`(() => { const e = document.querySelector('[role=dialog]'); return { left: e.scrollHeight - e.clientHeight - e.scrollTop, page: scrollY }; })()`);
  assert.ok(s.left < 2, `scrolled to the end (${s.left}px left)`);
  assert.equal(s.page, page, 'the page behind did not move');
});

check('dark mode', async (p, shot, other) => {
  await sql(`INSERT INTO user_submissions (user_id, kind, url, repo, name, status, submitted_at) VALUES
    ('${USERS.a.id}', 'repo', 'https://github.com/me/one', 'me/one', 'One', 'private', NULL), ('${USERS.a.id}', 'repo', 'https://github.com/me/two', 'me/two', 'Two', 'pending', now()),
    ('${USERS.a.id}', 'repo', 'https://github.com/me/three', 'me/three', 'Three', 'approved', now()), ('${USERS.a.id}', 'repo', 'https://github.com/me/four', 'me/four', 'Four', 'rejected', now())`);
  const q = await other('a', { dark: true });
  await q.goto('/github');
  await q.see('Show all 4');
  await q.click('button', 'Show all 4');
  assert.ok(await q.evaluate(`document.documentElement.classList.contains('dark')`));
  await shot('dark-github', q);
  await q.click('button', 'Add a repo', 'header');
  await dialogOpen(q, 'Add a repo');
  await shot('dark-add-repo', q);
});

// Keep last: it removes the table.
check('before the SQL file is run: pages work and Add says it is not switched on yet', async (p, shot, other) => {
  await sql('DROP TABLE user_submissions');
  await p.goto('/github');
  await p.until(card('21ar/open-ui'));
  await p.click('button', 'Add a repo', 'header');
  await p.see('not switched on yet');
  assert.equal((await p.boxOf('button', 'Save for me')).disabled, true);
  await shot('not-switched-on');
  await p.key('Escape');
  await p.goto('/ai-skills');
  await p.see('AI Skills');
  const admin = await other('admin');
  await admin.goto('/admin');
  await admin.see('People cannot send repos and skills yet');
  await sql(`INSERT INTO tool_suggestions (user_id, user_name, title, url) VALUES ('${USERS.b.id}', 'Ben', 'Still works', 'https://still.example.com')`);
  await admin.goto('/admin');
  await admin.click('button', 'Approve Still works');
  await admin.see('Waiting (0)');
});

/* ------------------------------------------------------------------ run */

let failed = 0;
let cleanUp = async () => {};
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => void cleanUp().finally(() => process.exit(130)));
for (const width of widths.length ? widths : [1440, 390]) {
  const stop = await start();
  const browser = await launch();
  cleanUp = async () => {
    await browser.close();
    await stop();
  };
  try {
    // The first visit builds the packages, which takes a while.
    const warm = await browser.page({ width });
    for (let i = 0; i < 6; i++) if (await warm.goto('/github').then(() => true, () => false)) break;
    await warm.close();
    for (const [name, fn] of checks.filter(([n]) => n.includes(only))) {
      const pages = [];
      const open = async (as, extra = {}) => {
        const p = await browser.page({ width, height: width < 768 ? 844 : 900, as, ...extra });
        pages.push(p);
        return p;
      };
      const t = Date.now();
      try {
        if (!name.startsWith('before the SQL')) await reset();
        const p = await open(/signed out|^github/.test(name) ? 'out' : 'a');
        await fn(p, (file, page = p) => (SHOTS ? page.shot(join(SHOTS, `${width}-${file}.png`)) : undefined), open);
        for (const q of pages) {
          const bad = q.errors.filter((e) => !/Error getting sample tool|Failed to load resource/.test(e));
          assert.deepEqual(q.leaks, [], 'no request left this computer');
          assert.ok(!bad.some((e) => /Uncaught|TypeError|ReferenceError|Warning:/.test(e)), bad.join('\n'));
        }
        console.log(`ok    ${width}  ${name}  (${((Date.now() - t) / 1000).toFixed(1)}s)`);
      } catch (e) {
        failed += 1;
        console.log(`FAIL  ${width}  ${name}\n      ${String(e.message).split('\n').slice(0, 14).join('\n      ')}`);
        if (SHOTS) for (const [i, q] of pages.entries()) await q.shot(join(SHOTS, `FAIL-${width}-${name.replace(/\W+/g, '-').slice(0, 40)}-${i}.png`)).catch(() => {});
      }
      for (const q of pages) await q.close();
    }
  } finally {
    await cleanUp();
    cleanUp = async () => {};
  }
}
console.log(failed ? `${failed} failed` : `All checks passed. Ports ${Object.values(PORTS).join(', ')} are free again.`);
process.exit(failed ? 1 : 0);
