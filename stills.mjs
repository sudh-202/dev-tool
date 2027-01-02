// Pictures for review.
//   node stills.mjs 3.5 21 88.25        one picture at each of these seconds
//   node stills.mjs --shots             three for every shot: early, middle, late
//   node stills.mjs --same 42           draws second 42 first, then again after other moments, and compares
// --out folder (default stills); browser choice as in render.mjs. Also lists text that runs out of its box or is cut off at the edge.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { HERE, serve } from './serve.mjs';
import { launch, open, options } from './browser.mjs';

const argv = process.argv.slice(2);
const o = options(argv);
const plan = JSON.parse(fs.readFileSync(path.join(HERE, 'plan.json'), 'utf8'));
const times = [];
for (let i = 0; i < argv.length; i++) { if (argv[i].startsWith('--')) { if (!['--shots', '--same'].includes(argv[i])) i++; } else times.push(Number(argv[i])); }
if (times.some((t) => !Number.isFinite(t))) { console.error('Give times in seconds, for example: node stills.mjs 3.5 21'); process.exit(1); }
const list = o.shots ? plan.shots.flatMap((s) => [0.25, 0.55, 0.88].map((p) => s.start + (s.end - s.start) * p)) : times;
if (!list.length) { console.error('No times given. See the top of stills.mjs.'); process.exit(1); }

const out = path.resolve(o.out ?? path.join(HERE, 'stills'));
fs.mkdirSync(out, { recursive: true });
const server = await serve();
const browser = await launch(o);
let bad = 0;
try {
  const { page, length, seek } = await open(browser, server.address);
  const shotAt = (t) => plan.shots.findLast((s) => s.start <= t)?.id ?? '';
  const take = async (t) => { await seek(t); return page.screenshot({ type: 'png' }); };
  if (o.same) {
    const hash = (b) => createHash('sha256').update(b).digest('hex');
    for (const t of list) {
      const first = await take(t), a = hash(first);
      for (const other of [0, length * 0.3, length * 0.9, t + 1, t - 1]) await take(Math.min(length, Math.max(0, other)));
      const second = await take(t), b = hash(second);
      if (a !== b) { fs.writeFileSync(path.join(out, `same-${t}-a.png`), first); fs.writeFileSync(path.join(out, `same-${t}-b.png`), second); }
      console.log(`${t.toFixed(2)} s ${shotAt(t)}: ${a === b ? 'the same' : 'DIFFERENT'}`);
      if (a !== b) bad++;
    }
  } else for (const t of list) {
    const file = path.join(out, `${t.toFixed(2).padStart(7, '0')}-${shotAt(t)}.png`);
    fs.writeFileSync(file, await take(t));
    const notes = await page.evaluate(() => {
      const found = [];
      for (const n of document.querySelectorAll('.cap, .label, .code .ln, .tree .tr, .steps li, .fname, .btnbig, .lic p, .prompt, .chap .tx *, .pairs span')) {
        if (!n.offsetParent || !n.textContent.trim()) continue;
        let o = 1; for (let p = n; p && p.id !== 'stage'; p = p.parentElement) o *= Number(getComputedStyle(p).opacity);
        if (o < 0.5) continue;
        const r = n.getBoundingClientRect();
        if (r.left < -1 || r.right > 1921 || r.top < -1 || r.bottom > 1081 || n.scrollWidth > n.clientWidth + 2) found.push(n.textContent.trim().slice(0, 60));
      }
      return found;
    });
    console.log(`${file}${notes.length ? `\n   does not fit: ${notes.join(' | ')}` : ''}`);
  }
} finally {
  await browser.close();
  server.close();
}
process.exitCode = bad ? 1 : 0;
