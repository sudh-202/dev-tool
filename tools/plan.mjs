// Works out when every line and shot starts, and writes plan.js (for the film), plan.json (for the sound) and captions.srt.
// Without measured voices it uses the longest allowed length of each line. After vo.py it reads vo/dur.json and uses the real lengths.
// Usage: node tools/plan.mjs [folder with dur.json, default vo]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const n = JSON.parse(fs.readFileSync(path.join(root, 'narration.json'), 'utf8'));
const file = path.resolve(root, process.argv[2] ?? 'vo', 'dur.json');
const dur = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
const r = (x) => Math.round(x * 1000) / 1000;
let t = 0, measured = 0;
const lines = [], shots = [];
for (const s of n.shots) {
  const start = t;
  const own = n.lines.filter((l) => l.shot === s.id);
  t += s.lead;
  own.forEach((l, i) => {
    if (i) t += n.gap;
    const len = dur[l.id] ?? l.max;
    if (dur[l.id]) { measured++; if (dur[l.id] > l.max) console.warn(`${l.id} is ${dur[l.id]} s, longer than the ${l.max} s it was given; the film makes room for it.`); }
    l.start = r(t);
    lines.push({ id: l.id, shot: l.shot, text: l.text, start: r(t), len: r(len) });
    t += len;
  });
  t += s.hold;
  // whole frames, so that a shot never begins between two pictures
  t = Math.round(t * 60) / 60;
  shots.push({ id: s.id, chapter: s.chapter, start: r(start), end: r(t) });
}
const plan = { fps: 60, duration: r(t), voice: measured === lines.length ? 'measured' : measured ? 'partly measured' : 'estimated', chapters: n.chapters, shots, lines };
fs.writeFileSync(path.join(root, 'plan.json'), JSON.stringify(plan, null, 1));
fs.writeFileSync(path.join(root, 'plan.js'), `// Made by tools/plan.mjs. Do not edit by hand.\nwindow.PLAN = ${JSON.stringify(plan, null, 1)};\n`);
fs.writeFileSync(path.join(root, 'narration.json'), JSON.stringify(n, null, 1) + '\n');

// captions: at most two lines of about 42 letters
const clock = (x) => { const ms = Math.round(x * 1000), p = (v, l = 2) => String(v).padStart(l, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
const wrap = (text, width) => { const out = ['']; for (const w of text.split(' ')) { if ((out.at(-1) + ' ' + w).trim().length > width) out.push(w); else out[out.length - 1] = (out.at(-1) + ' ' + w).trim(); } return out; };
const srt = [];
for (const l of lines) {
  const parts = Math.ceil(l.text.length / 80), rows = wrap(l.text, Math.min(46, Math.ceil(l.text.length / (parts * 2)) + 6)), blocks = [];
  for (let i = 0; i < rows.length; i += 2) blocks.push(rows.slice(i, i + 2));
  const total = blocks.reduce((a, b) => a + b.join(' ').length, 0);
  let at = l.start;
  for (const b of blocks) { const d = (l.len * b.join(' ').length) / total; srt.push(`${srt.length + 1}\n${clock(at)} --> ${clock(at + d - 0.04)}\n${b.join('\n')}\n`); at += d; }
}
fs.writeFileSync(path.join(root, 'captions.srt'), srt.join('\n'));
console.log(`${shots.length} shots, ${lines.length} lines, ${plan.duration} s (${Math.floor(t / 60)} min ${Math.round(t % 60)} s), voice lengths ${plan.voice}`);
for (const s of shots) console.log(s.start.toFixed(2).padStart(7), s.end.toFixed(2).padStart(7), (s.end - s.start).toFixed(1).padStart(5), s.id);
