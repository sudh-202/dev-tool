// Makes the film.
//   node render.mjs --from 0 --to 3000 --out frames [--workers 3]   frames 0 to 2999; without --from/--to the whole film
//   node render.mjs --cues                                          cues.json with the moments for the interface sounds
//   node render.mjs --join --out frames [--audio mix.wav] [--video devtools-explainer.mp4]
// Stopped halfway? Start the same command again: finished frames are kept, each is written as .part and renamed when complete.
// Browser choice: --browser "path" or --channel msedge; graphics: --gl d3d11 | gl | vulkan | swiftshader.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { HERE, serve } from './serve.mjs';
import { launch, open, options } from './browser.mjs';

const o = options(process.argv.slice(2));
const plan = JSON.parse(fs.readFileSync(path.join(HERE, 'plan.json'), 'utf8'));
const FPS = plan.fps, TOTAL = Math.round(plan.duration * FPS);
const out = path.resolve(o.out ?? path.join(HERE, 'frames'));
const name = (f) => path.join(out, `${String(f).padStart(6, '0')}.jpg`);

if (o.join) {
  const missing = [];
  for (let f = 0; f < TOTAL; f++) if (!fs.existsSync(name(f))) missing.push(f);
  if (missing.length) { console.error(`${missing.length} of ${TOTAL} frames are missing, the first is ${missing[0]}. Render them first.`); process.exit(1); }
  const audio = path.resolve(o.audio ?? path.join(HERE, 'mix.wav')), video = path.resolve(o.video ?? path.join(HERE, 'devtools-explainer.mp4'));
  const sound = fs.existsSync(audio);
  if (!sound) console.warn(`No sound at ${audio}: the video will be silent.`);
  const part = video.replace(/\.mp4$/, '.part.mp4');
  const args = ['-y', '-framerate', String(FPS), '-i', path.join(out, '%06d.jpg'), ...(sound ? ['-i', audio] : []),
    '-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', String(o.crf ?? 16), '-profile:v', 'high', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    ...(sound ? ['-c:a', 'aac', '-b:a', '256k', '-ar', '48000'] : []), '-t', String(plan.duration), '-movflags', '+faststart', part];
  const run = spawnSync(o.ffmpeg ?? 'ffmpeg', args, { stdio: 'inherit' });
  if (run.error || run.status) { console.error(run.error?.message ?? 'ffmpeg stopped with an error'); process.exit(1); }
  fs.renameSync(part, video);
  console.log(`Done: ${video}`);
  process.exit(0);
}

const server = await serve();
const browser = await launch(o);
try {
  if (o.cues) {
    const { page } = await open(browser, server.address);
    const cues = await page.evaluate(() => window.CUES);
    fs.writeFileSync(path.join(HERE, 'cues.json'), JSON.stringify(cues, null, 1));
    console.log(`cues.json: ${cues.length} sounds`);
  } else {
    fs.mkdirSync(out, { recursive: true });
    // frames made for another plan would not fit together
    const stamp = path.join(out, 'plan.json'), now = JSON.stringify(plan);
    if (fs.existsSync(stamp) && fs.readFileSync(stamp, 'utf8') !== now) throw new Error(`${out} holds frames of an older plan. Empty it, or give another --out.`);
    fs.writeFileSync(stamp, now);
    const from = Math.max(0, Number(o.from ?? 0)), to = Math.min(TOTAL, Number(o.to ?? TOTAL));
    const todo = [];
    for (let f = from; f < to; f++) if (!fs.existsSync(name(f))) todo.push(f);
    console.log(`${todo.length} of ${to - from} frames to make (film: ${TOTAL})`);
    const began = Date.now();
    let next = 0, done = 0;
    // long unbroken runs: the browser draws a picture a little differently after a jump
    const long = Math.max(60, Math.ceil(todo.length / Number(o.workers ?? 3)));
    await Promise.all(Array.from({ length: Math.min(Number(o.workers ?? 3), todo.length) }, async () => {
      const { page, seek } = await open(browser, server.address);
      // neighbours go to the same worker in small runs
      for (;;) {
        const run = todo.slice(next, next + long);
        next += long;
        if (!run.length) break;
        for (let f = Math.max(0, run[0] - 12); f < run[0]; f++) { await seek(f / FPS); await page.screenshot({ type: 'jpeg', quality: 20 }); }
        for (const f of run) {
          await seek(f / FPS);
          const part = `${name(f)}.part`;
          fs.writeFileSync(part, await page.screenshot({ type: 'jpeg', quality: 96 }));
          fs.renameSync(part, name(f));
          if (++done % 300 === 0 || done === todo.length) { const s = (Date.now() - began) / 1000; console.log(`${done}/${todo.length}  ${(done / s).toFixed(1)} a second, about ${Math.round(((todo.length - done) * s) / done / 60)} min left`); }
        }
      }
      await page.close();
    }));
  }
} finally {
  await browser.close();
  server.close();
}
