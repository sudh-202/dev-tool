// Puts everything together. window.ready settles when film is built; window.seek(seconds) shows exactly that moment.
(() => {
  const { PLAN, el, clamp, ramp } = F;
  window.DURATION = PLAN.duration;
  window.CUES = F.cues;

  const bar = document.getElementById('bar'), caps = document.getElementById('caps'), foot = document.getElementById('foot'), fade = document.getElementById('fade');
  const spans = PLAN.chapters.map((c) => { const own = PLAN.shots.filter((s) => s.chapter === c.id); return { ...c, start: own[0].start, end: own[own.length - 1].end }; });
  const parts = [];
  let x = 96;
  const gap = 10, room = 1728 - gap * (spans.length - 1);
  for (const c of spans) {
    const w = (room * (c.end - c.start)) / PLAN.duration;
    const line = el(`<div class="seg-line" style="left:${x}px;width:${w}px"><i></i></div>`);
    const name = el(`<div class="seg-name">${F.esc(c.title)}</div>`);
    bar.append(line, name);
    parts.push({ ...c, fill: line.firstElementChild, name });
    x += w + gap;
  }
  const between = (t, from, to, a = 0.45, b = 0.35) => clamp(ramp(t, from, a) * (1 - ramp(t, to - b, b)));

  const rows = [];
  const buildCaptions = () => {
    for (const c of F.captions) {
      const node = el(`<div class="cap">${c.value.split(' ').map((w) => `<span>${F.esc(w)} </span>`).join('')}</div>`);
      caps.append(node);
      rows.push({ ...c, node, words: [...node.children] });
    }
  };

  const glows = [...document.querySelectorAll('.glow')], dots = document.getElementById('dots');
  const seek = (time) => {
    const t = clamp(time, 0, PLAN.duration);
    glows[0].style.transform = `translate(${Math.sin(t * 0.07) * 120}px,${Math.cos(t * 0.06) * 70}px)`;
    glows[1].style.transform = `translate(${Math.cos(t * 0.05) * 130}px,${Math.sin(t * 0.08) * 80}px)`;
    glows[2].style.transform = `translate(${Math.sin(t * 0.045 + 2) * 180}px,0)`;
    dots.style.transform = `translate(${-((t * 3) % 44)}px,${-((t * 1.5) % 44)}px)`;
    F.draw(t);
    let any = 0;
    for (const r of rows) {
      const on = t >= r.from && t < r.to + 0.05;
      r.node.style.display = on ? 'block' : 'none';
      if (!on) continue;
      const out = 1 - ramp(t, r.to - 0.3, 0.3, 'power2.in');
      any = Math.max(any, ramp(t, r.from, 0.4) * out);
      r.words.forEach((w, i) => {
        const p = ramp(t, r.from + i * 0.045, 0.5, 'power3.out');
        w.style.opacity = p * out;
        w.style.transform = `translateY(${(1 - p) * 18}px)`;
      });
    }
    foot.style.opacity = 0.35 + 0.65 * any;
    parts.forEach((c, i) => {
      c.fill.style.transform = `scaleX(${clamp((t - c.start) / (c.end - c.start))})`;
      c.name.style.opacity = i === 0 || i === parts.length - 1 ? 0 : between(t, c.start + 2.5, c.end);
    });
    bar.style.opacity = ramp(t, 1.5, 0.8) * (1 - ramp(t, PLAN.duration - 2.2, 0.8));
    fade.style.opacity = Math.max(1 - ramp(t, 0, 0.7), ramp(t, PLAN.duration - 1, 0.95));
  };

  window.ready = (async () => {
    const faces = ['400 40px "DM Serif Display"', 'italic 400 40px "DM Serif Display"', '300 20px "Kantumruy Pro"', '400 20px "Kantumruy Pro"', '500 20px "Kantumruy Pro"', '600 20px "Kantumruy Pro"', '700 20px "Kantumruy Pro"', '400 20px "JetBrains Mono"', '500 20px "JetBrains Mono"'];
    const got = await Promise.all(faces.map((f) => document.fonts.load(f)));
    got.forEach((g, i) => { if (!g.length) throw new Error(`Font did not load: ${faces[i]}`); });
    for (let i = 0; !window.G3 && i < 600; i++) await new Promise((r) => setTimeout(r, 50));
    if (!window.G3) throw new Error('js/three-stage.js did not load. Open the page through a server (node serve.mjs), not as a file.');
    await G3.load();
    F.build(document.getElementById('shots'));
    buildCaptions();
    F.cues.sort((a, b) => a.t - b.t);
    for (const img of document.images) img.decoding = 'sync';
    await Promise.all([...document.images].map((img) => img.decode().catch(() => { throw new Error(`Picture did not load: ${img.src}`); })));
    seek(0);
    window.seek = seek;
    return PLAN.duration;
  })();
  window.seek = async (t) => { await window.ready; seek(t); };
})();
