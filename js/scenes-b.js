// 3D Models, AI Skills, the small project, the end.
(() => {
  const { shot, an, show, hide, pop, tick, mark, text, type, cue, place, camera, pointer, ring, caption, at, word, el, esc, clamp, ramp } = F;
  const { live, world, canvas, chapter, stepper, lines } = S;
  const D = window.DATA, C = window.CONFIG, M = D.models;
  const dan = M.byId['dan-the-robot'], dog = M.byId.dog;
  const big = `${C.MODEL_TOTAL} models`;
  const creditLine = (id) => { const m = M.byId[id]; return `${m.credit.title} by ${m.credit.author}, ${m.credit.licence}`; };

  // ================================================================ 3D Models
  shot('m-title', (root, s) => {
    chapter(root, s, 'models', `${big}, each one a GLB file`);
    const c = canvas(900, 1000, 'left:1000px;top:0', 1.1);
    root.append(c);
    an(c, s.start + 0.3, 0.9, { o: [0, 1], x: [80, 0] });
    live(c, (t) => ({ model: 'dan-the-robot', fit: 'Idle', layers: [{ clip: 'Idle', time: t }], az: 0.75 - (t - s.start) * 0.1, el: 0.12, zoom: 0.86 }));
  });

  shot('m-parade', (root, s) => {
    const c = canvas(1920, 1080, 'left:0;top:0');
    root.append(c);
    const words = [s.start + 0.45, ...['animals', 'vehicles', 'buildings', 'trees', 'small things'].map((w) => word('m2', w))];
    tick((t) => G3.parade(c, t, words));
    words.forEach((t) => cue(t - 0.1, 'pop'));
    const by = el(`<div class="credit" style="right:96px;top:48px">${esc(creditLine('dog'))}</div>`);
    root.append(by);
    show(by, words[1]);
    caption(words[0], s.end, `${big} for games and 3D scenes`);
  });

  shot('m-page', (root, s) => {
    const win = UI.win('models', `${UI.mdHero()}${UI.mdTabs()}${UI.mdTools()}<p class="mshow"></p><div class="mgrids"><div class="grid g4c ga">${M.featured.slice(0, 8).map(UI.mdCard).join('')}</div><div class="grid g4c gb">${M.animatedFirst.map(UI.mdCard).join('')}</div><div class="grid g4c gc">${M.light.map(UI.mdCard).join('')}</div></div>`);
    win.page.classList.add('mpage');
    const v = world(root, win, 1440, 866);
    const $ = (q) => win.querySelector(q);
    const UPBY = 378;
    const off = (node) => { const p = place(node, v); return { ...p, y: p.y - UPBY, cy: p.cy - UPBY }; };
    const cat = word('m3', 'category'), name = word('m3', 'type'), anim = word('m3', 'Animated'), rig = word('m3', 'Rigged'), light = word('m3', 'For a light'), under = word('m3', 'under one');
    an(win.scroll, cat - 0.75, 1, { y: [0, -UPBY] }, { ease: 'power3.inOut' });
    live($('.hero canvas'), (t) => ({ model: 'dan-the-robot', fit: 'Idle', layers: [{ clip: 'Idle', time: t }], az: 0.3, el: 0.12, zoom: 0.98 }), -Infinity, cat + 0.5);

    const counts = [UI.tabCounts(), UI.tabCounts('animated'), UI.tabCounts('light')];
    const t1 = anim + 0.25, t2 = under + 0.45;
    counts[0].forEach((n, i) => text($(`[data-n="${i}"]`), [[0, String(n)], [t1, String(counts[1][i])], [t2, String(counts[2][i])]]));
    const totals = counts.map(UI.sum);
    text($('[data-n="all"]'), [[0, String(totals[0])], [t1, String(totals[1])], [t2, String(totals[2])]]);
    text($('.mshow'), [[0, `Showing 1 to 12 of ${totals[0]}`], [t1, `Showing 1 to 12 of ${totals[1]}`], [t2, `Showing 1 to 12 of ${totals[2]}`]]);
    text(win.address, [[0, `${C.SITE}/models`], [t1, `${C.SITE}/models?animated=1`], [t2, `${C.SITE}/models?animated=1&weight=light`]]);
    text($('.wv'), [[0, 'Any weight'], [t2, 'Under 1 MB']]);
    mark($('.tog[data-t="animated"]'), 'on', t1);
    mark($('.mtabs [data-c="people"]'), 'over', cat, cat + 0.5); mark($('.mtabs [data-c="animals"]'), 'over', cat + 0.5, cat + 1);
    an($('.ga'), t1, 0.25, { o: [1, 0] }, { ease: 'power1.out' });
    an($('.gb'), t1 + 0.05, 0.4, { o: [0, 1], y: [16, 0] });
    an($('.gb'), t2, 0.25, { o: 0 }, { ease: 'power1.out' });
    an($('.gc'), t2 + 0.05, 0.4, { o: [0, 1], y: [16, 0] });

    const weight = off($('[data-t="weight"]'));
    const menu = el(`<div class="menu" style="left:${weight.x - 8}px;top:${weight.y + 42}px"><div>Any weight</div><div class="hit">Under 1 MB</div><div>Under 5k triangles</div></div>`);
    win.append(menu);
    an(menu, light + 0.35, 0.2, { o: [0, 1], y: [-8, 0] });
    an(menu, t2 - 0.05, 0.15, { o: 0 });

    camera(v, [
      [0, [720, 433], 1.13],
      [cat - 0.6, [700, 250], 1.5, 1.2],
      [anim - 0.5, [860, 270], 1.5, 1],
      [light - 0.2, [940, 270], 1.6, 1],
      [t2 + 0.2, [760, 420], 1.18, 1.1],
    ]);
    pointer(v, [
      [cat, off($('.mtabs [data-c="people"]'))], [cat + 0.6, off($('.mtabs [data-c="animals"]'))],
      [name + 0.2, off($('.mtools .field')), null, [0.3, 0.5]],
      [anim + 0.1, off($('.tog[data-t="animated"]')), 'click'],
      [rig + 0.1, off($('.tog[data-t="rigged"]'))],
      [light + 0.2, weight, 'click'],
      [under + 0.3, [weight.x + 70, weight.y + 42 + 5 + 48], 'click'],
    ]);
    ring(v, off($('.tog[data-t="rigged"]')), rig, light - 0.2, 5);
    caption(s.start + 0.5, name - 0.1, 'Choose a category');
    caption(name, anim - 0.1, 'Or type a name');
    caption(anim, rig - 0.1, 'Animated: motions in the file');
    caption(rig, light - 0.1, 'Rigged: with a skeleton');
    caption(light, s.end, 'Under 1 MB: for a light page');
  });

  const CLIPS = { Idle: 3.2, Run: 0.4667, Wave: 1.7, Think: 2.6 };
  shot('m-dan', (root, s) => {
    const dlg = el(UI.mdDialog(dan));
    dlg.querySelector('pre[data-s="three"]').classList.add('on');
    const v = world(root, dlg, 1400, 840);
    const turn = word('m4', 'turn'), run = word('m4', 'He can') - 0.1, wave = word('m4', 'wave') + 0.1, think = word('m4', 'think') + 0.35;
    const list = [['Idle', -100], ['Run', run], ['Wave', wave], ['Think', think]];
    const now = (t) => { let k = 0; list.forEach(([, from], i) => { if (t >= from) k = i; }); return k; };
    live(dlg.querySelector('canvas'), (t) => {
      const k = now(t), w = k ? ramp(t, list[k][1], 0.22) : 1;
      const layer = (i, weight) => ({ clip: list[i][0], time: t - (i ? list[i][1] : 0), weight });
      return { model: 'dan-the-robot', box: [[-0.5, 0, -0.45], [0.5, 1.36, 0.45]], layers: w < 1 ? [layer(k - 1, 1 - w), layer(k, w)] : [layer(k, 1)], az: 0.6 + 6.28 * ramp(t, turn, 2.2), el: 0.16, zoom: 0.86 };
    });
    text(dlg.querySelector('.clip'), list.map(([n, from]) => [from, n]));
    const secs = dlg.querySelector('.secs'), track = dlg.querySelector('.track');
    tick((t) => { const k = now(t), d = CLIPS[list[k][0]], x = (t - (k ? list[k][1] : 0)) % d; track.style.setProperty('--v', (x / d).toFixed(4)); secs.textContent = `${x.toFixed(1)} / ${d.toFixed(1)} s`; });
    list.slice(1).forEach(([, t]) => cue(t, 'tick'));
    camera(v, [[0, [700, 530], 1.12], [turn - 0.5, [520, 545], 1.16, 1.1], [run - 0.6, [505, 575], 1.22, 1.1]]);
    pointer(v, [[turn, [330, 470]], [turn + 1.9, [720, 455]], [run, dlg.querySelector('.dock .sel'), 'click']], think + 0.9);
    caption(s.start + 0.5, run - 0.7, 'Open a model and turn it around');
    caption(run - 0.5, s.end, `${dan.name}: ${dan.clips} motions in the file`);
  });

  shot('m-facts', (root, s) => {
    const c = canvas(900, 900, 'left:510px;top:10px', 1.2);
    root.append(c);
    const w = ['size', 'triangles', 'file size', 'skeleton', 'textures'].map((x) => word('m5', x) - 0.1);
    const bar = el('<div class="abs" style="width:3px;background:#5CC8F5"></div>');
    root.append(bar);
    an(bar, w[0], 0.5, { o: [0, 1] });
    tick((t) => {
      const wire = ramp(t, w[1], 0.35) * (1 - ramp(t, w[2], 0.35)), bones = ramp(t, w[3], 0.35) * (1 - ramp(t, w[4], 0.35));
      const az = 0.45 - (t - s.start) * 0.07;
      G3.one(c, { model: 'dan-the-robot', box: [[-0.5, 0, -0.45], [0.5, 1.3, 0.45]], layers: [{ clip: 'Idle', time: t }], az, el: 0.1, zoom: 0.95, wire, bones, body: 1 - 0.72 * bones });
      const a = G3.project(0, 0, 0), b = G3.project(0, 1.27, 0);
      const top = 10 + b[1] * 900, bottom = 10 + a[1] * 900;
      bar.style.left = '692px'; bar.style.top = `${top.toFixed(2)}px`; bar.style.height = `${(bottom - top).toFixed(2)}px`;
    });
    const rows = [
      ['left', 300, 'Size', `${dan.dims[0]} × ${dan.dims[1]} × ${dan.dims[2]} m`, 690],
      ['left', 560, 'Triangles', UI.num(dan.tris), 830],
      ['right', 210, 'File size', dan.size, 1090],
      ['right', 430, 'Skeleton', 'Rigged', 1080],
      ['right', 650, 'Textures', 'Included', 1060],
    ];
    rows.forEach(([side, y, name, value, to], i) => {
      const left = side === 'left';
      const label = el(`<div class="label" style="${left ? 'left:96px' : 'left:1370px'};top:${y - 42}px"><small>${name}</small><b>${esc(value)}</b></div>`);
      root.append(label);
      const from = left ? 96 + label.offsetWidth + 22 : 1350;
      const x = Math.min(from, to), len = Math.abs(to - from);
      const line = el(`<div class="wire" style="left:${x}px;top:${y}px;width:${len}px;transform-origin:${left ? 0 : 100}% 50%"></div>`);
      root.append(line);
      show(label, w[i], { y: 14 });
      an(line, w[i] + 0.05, 0.5, { sx: [0, 1] });
      an(line, (w[i + 1] ?? s.end) - 0.05, 0.3, { o: 0.35 });
      cue(w[i], 'tick');
    });
    caption(s.start + 0.45, s.end, 'The facts you need before you download');
  });

  shot('m-move', (root, s) => {
    const train = word('m6', 'and the train') + 0.1;
    [['city-taxi', 96, 5], [C.VEHICLE_SLOT, 976, 4.4]].forEach(([id, x, speed], i) => {
      const plate = el(`<div class="plate stagebg" style="left:${x}px;top:110px;width:848px;height:700px"></div>`);
      const c = canvas(848, 700, 'left:0;top:0', 1.2);
      plate.append(c);
      root.append(plate);
      an(plate, s.start + 0.15 + i * 0.15, 0.8, { o: [0, 1], y: [60, 0] });
      an(plate, train - 0.25, 0.5, { o: 0, x: i ? 200 : -200 }, { ease: 'power2.in' });
      tick((t) => { if (t < train + 0.4) G3.drive(c, id, t, { speed, also: id === 'city-bus' ? [{ clip: 'LED', time: (t - s.start) * 2 }] : [], az: 0.95 - (t - s.start) * 0.03, el: 0.2, zoom: 1.02 }); });
    });
    const wide = el('<div class="plate stagebg" style="left:96px;top:110px;width:1728px;height:740px"></div>');
    const c = canvas(1728, 740, 'left:0;top:0');
    wide.append(c);
    root.append(wide);
    an(wide, train + 0.05, 0.6, { o: [0, 1], s: [0.96, 1] });
    cue(train, 'whoosh'); cue(train + 0.9, 'doors');
    live(c, (t) => ({ model: 'commuter-train-car', layers: [{ clip: 'Doors', time: Math.max(0, t - train - 0.5), once: true }], az: 1.32 - (t - train) * 0.035, el: 0.07, zoom: 1.45 + 0.06 * (t - train), pan: [0, -0.04] }), train - 0.1);
    caption(s.start + 0.4, train - 0.2, C.VEHICLE_SLOT === 'city-bus' ? 'Wheels that turn, a sign that changes' : 'Wheels that turn');
    caption(train, s.end, 'Doors that open');
  });

  shot('m-use', (root, s) => {
    const facts = el(UI.mdFacts(dan));
    facts.style.cssText = 'left:0;right:auto;border:1px solid var(--line);border-radius:12px';
    const v = world(root, facts, 390, 840);
    const $ = (q) => facts.querySelector(q);
    const press = at('m7') + 0.2, put = word('m7', 'put the file'), copy = word('m7', 'Then copy'), fiber = word('m7', 'React'), html = word('m7', 'plain HTML') + 0.1;
    const Z = 2.35, X = 195 - 438 / Z;
    camera(v, [[0, [X, 190], Z], [copy - 0.7, [X, 610], Z, 1.2]]);
    [['three', -1, fiber + 0.15], ['fiber', fiber + 0.15, html + 0.15], ['html', html + 0.15, Infinity]].forEach(([k, a, b]) => facts.querySelectorAll(`[data-s="${k}"]`).forEach((n) => mark(n, 'on', a, b)));
    pointer(v, [[press, $('.dl'), 'click'], [copy, $('.scopy'), 'click'], [fiber, $('.stabs [data-s="fiber"]'), 'click'], [html, $('.stabs [data-s="html"]'), 'click']]);
    text($('.scopy b'), [[0, 'Copy code'], [copy + 0.25, 'Copied'], [copy + 1.5, 'Copy code']]);
    const tree = UI.tree([[0, 'my-project', 'dir'], [1, 'public', 'dir'], [2, 'dan-the-robot.glb', 'new'], [1, 'src', 'dir'], [2, 'main.js', '']]);
    tree.style.cssText = 'left:110px;top:300px;width:660px;z-index:2';
    root.append(tree);
    show(tree, s.start + 0.35, { y: 40 });
    const row = tree.children[2];
    an(row, put + 0.15, 0.7, { o: [0, 1], x: [320, 0], y: [-120, 0] }, { ease: 'power3.inOut' });
    cue(put + 0.7, 'pop');
    caption(s.start + 0.5, put - 0.1, 'Download the GLB');
    caption(put, copy - 0.1, 'Put it in your public folder');
    caption(copy, s.end, 'Copy the code for your setup');
  });

  shot('m-code', (root, s) => {
    const other = at('m9'), ask = word('m9', 'Ask');
    const source = M.snippets.three.split('\n');
    const last = source.findIndex((l) => l.includes('clipAction'));
    const named = [...source.slice(0, last), "const run = THREE.AnimationClip.findByName(gltf.animations, 'Run');", 'mixer.clipAction(run).play();', ...source.slice(last + 1)];
    const a = UI.code('src/main.js', source.join('\n'), { size: 30 }), b = UI.code('src/main.js', named.join('\n'), { size: 30 });
    for (const p of [a, b]) { p.style.cssText += 'left:96px;top:96px;width:1728px;height:640px'; root.append(p); }
    show(a, s.start + 0.15, { y: 40 });
    lines(a, s.start + 0.4, 0.05);
    const la = a.querySelectorAll('.ln'), lb = b.querySelectorAll('.ln');
    const load = word('m8', 'loads') - 0.1, add = word('m8', 'adds') - 0.1, play = word('m8', 'plays') - 0.1;
    mark(la[source.findIndex((l) => l.includes('loadAsync'))], 'lit', load, add);
    mark(la[source.findIndex((l) => l.startsWith('scene.add'))], 'lit', add, play);
    [last - 1, last].forEach((i) => mark(la[i], 'lit', play));
    an(b, ask - 0.15, 0.25, { o: [0, 1] }, { ease: 'none' });
    an([lb[last], lb[last + 1]], ask, 0.5, { o: [0, 1], x: [-20, 0] }, { stagger: 0.12 });
    [last, last + 1].forEach((i) => mark(lb[i], 'lit', ask));
    const c = canvas(620, 760, 'left:1270px;top:170px', 1.3);
    root.append(c);
    pop(c, add + 0.05);
    cue(add, 'pop');
    const run = word('m9', 'Here') + 0.25;
    live(c, (t) => {
      const box = [[-0.55, 0, -0.5], [0.55, 1.5, 0.5]], x = ramp(t, play + 0.2, 0.25), y = ramp(t, run, 0.25);
      const layers = y > 0 ? [{ clip: 'Cheer', time: t - play, weight: 1 - y }, { clip: 'Run', time: t - run, weight: y }] : [{ clip: 'Idle', time: t, weight: 1 - x }, { clip: 'Cheer', time: t - play, weight: x }];
      return { model: 'dan-the-robot', box, layers, az: 0.55, el: 0.12, zoom: 0.94 };
    }, add - 0.1);
    cue(run, 'pop');
    caption(load, other - 0.1, 'The code from the page plays the first motion');
    caption(other, s.end, 'For another motion, ask for it by name');
  });

  shot('m-licence', (root, s) => {
    const times = [s.start + 0.3, word('m10', 'Some models') - 0.1, word('m10', 'A few') - 0.1];
    const rows = [
      [`<img src="${dan.poster}" alt="" style="height:170px">`, dan.name, UI.licence(dan)],
      [`<img src="${dog.poster}" alt="" style="height:170px">`, dog.name, UI.licence(dog)],
      [`<div style="width:227px;height:140px;border-radius:20px;background:#1B2A42;display:grid;place-items:center;font:600 40px 'Kantumruy Pro'">BY-NC</div>`, 'A few models', 'For non-commercial use only.'],
    ];
    rows.forEach(([pic, name, line], i) => {
      const row = el(`<div class="abs lic" style="left:96px;top:${86 + i * 244}px;width:1728px">${pic}<div><h3>${esc(name)}</h3><p>${esc(line)}</p></div></div>`);
      root.append(row);
      an(row, times[i], 0.7, { o: [0, 1], y: [40, 0], b: [8, 0] });
      cue(times[i], 'tick');
    });
    caption(s.start + 0.5, s.end, 'Every model page names its licence');
  });

  // ================================================================ AI Skills
  shot('s-title', (root, s) => {
    chapter(root, s, 'skills', 'Instructions that teach an agent one job');
    ['claude', 'codex', 'gemini'].forEach((a, i) => {
      const t = s.start + 1.1 + i * 0.22, named = word('s1', UI.AGENT[a]);
      const row = el(`<div class="abs" style="left:1210px;top:${170 + i * 230}px;display:flex;align-items:center;gap:44px"><span style="width:170px;height:170px;border-radius:44px;background:#fff;display:grid;place-items:center">${UI.agent(a, 112)}</span><span style="font-size:60px;font-weight:600">${UI.AGENT[a]}</span></div>`);
      root.append(row);
      pop(row, t);
      cue(t, 'pop');
      an(row, named - 0.1, 0.25, { s: [1, 1.07] });
      an(row, named + 0.55, 0.3, { s: [1.07, 1] });
    });
  });

  shot('s-page', (root, s) => {
    const win = UI.win('skills', `${UI.skHead()}<div class="grids" style="margin-top:0"><div class="grid g4c ga">${D.skills.page.map(UI.skTile).join('')}</div><div class="grid g4c gb">${D.skills.hits.map(UI.skTile).join('')}</div></div>`, { theme: 'navy' });
    const v = world(root, win, 1440, 866);
    const three = D.skills.three;
    const dim = el('<div class="dim" style="top:46px;border-radius:0 0 16px 16px"></div>');
    const dlg = el(UI.skDialog(three));
    win.append(dim, dlg);
    const $ = (q) => win.querySelector(q);
    const open = at('s3') + 0.1, typing = open - 1.5, found = open - 0.75, who = word('s3', 'who'), best = word('s3', 'best'), copy = word('s3', 'copy');
    const total = D.skills.total + D.skills.guidesTotal;
    text($('.skn'), [[0, `${total} results`], [found, `${D.skills.hitCount} ${D.skills.hitCount === 1 ? 'result' : 'results'}`]]);
    text(win.address, [[0, `${C.SITE}/ai-skills`], [found, `${C.SITE}/ai-skills?q=three.js`]]);
    UI.fill($('.field'), typing, 0.65, 'three.js');
    an($('.ga'), found - 0.05, 0.25, { o: [1, 0] }, { ease: 'power1.out' });
    an(win.querySelectorAll('.gb .stile'), found + 0.05, 0.45, { o: [0, 1], y: [20, 0] });
    an(dim, open + 0.25, 0.4, { o: [0, 1] });
    an(dlg, open + 0.25, 0.5, { o: [0, 1], s: [0.95, 1] });
    cue(open + 0.25, 'whoosh');
    const r = (q, w, until) => ring(v, $(q), word('s2', w) - 0.1, until ?? word('s2', w) + 0.75, 4);
    r('.seg [data-t="Skills"]', 'skills'); r('.seg [data-t="Visual guides"]', 'visual'); r('.seg [data-t="Top installs"]', 'top');
    r('.sel[data-t="topic"]', 'topic'); r('.sel[data-t="agent"]', 'agent');
    camera(v, [
      [0, [720, 433], 1.13],
      [at('s2') - 0.3, [640, 220], 1.7, 1.2],
      [word('s2', 'Filter') - 0.3, [1050, 220], 1.7, 1],
      [found - 0.1, [620, 300], 1.55, 1],
      [open + 0.3, dlg, 2.3, 1.1],
    ]);
    pointer(v, [
      [typing - 0.15, $('.field'), 'click', [0.4, 0.5]],
      [open, $('.gb .stile h3'), 'click', [0.4, 0.5]],
      [copy, dlg.querySelector('.cpy'), 'click'],
    ]);
    ring(v, dlg.querySelector('.sdtop'), who, best - 0.1, 7);
    ring(v, dlg.querySelector('.bf'), best, copy - 0.3, 7);
    const cpy = dlg.querySelector('.cpy'), done = el(`<span class="cpy" style="position:absolute;color:#8FE3A0">${UI.icon('check', 18, 3)}</span>`);
    dlg.append(done);
    const p = place(cpy, dlg);
    done.style.left = `${p.x}px`; done.style.top = `${p.y}px`;
    an(done, copy + 0.25, 0.15, { o: [0, 1] });
    caption(s.start + 0.5, typing - 0.2, 'Skills, visual guides, top installs');
    caption(typing, open, 'Search for what you work with');
    caption(open + 0.2, copy - 0.1, 'Who made it, and what it is best for');
    caption(copy, s.end, 'Copy the install command');
  });

  shot('s-folder', (root, s) => {
    const run = at('s4') + 0.1, folder = word('s4', 'folder') - 0.5, file = word('s4', 'text file') - 0.2;
    const term = UI.term('Terminal, in your project folder');
    term.style.cssText = 'left:96px;top:80px;width:1728px;height:176px';
    term.querySelector('.clines').innerHTML = '<div><span class="pr">$ </span><span class="cmd"></span></div>';
    root.append(term);
    show(term, s.start + 0.2, { y: 40 });
    type(term.querySelector('.cmd'), run, 1.1, D.skills.three.install);
    const tree = UI.tree([[0, 'my-project', 'dir'], [1, '.claude', 'dir'], [2, 'skills', 'dir'], [3, 'threejs-loaders', 'dir'], [4, 'SKILL.md', 'new'], [1, 'public', 'dir'], [1, 'src', 'dir']]);
    tree.style.cssText = 'left:96px;top:300px;width:690px';
    root.append(tree);
    an(tree, folder - 0.2, 0.6, { o: [0, 1], y: [40, 0] });
    an(tree.children, folder, 0.4, { o: [0, 1], x: [-16, 0] }, { stagger: 0.07 });
    const md = UI.code('SKILL.md', `---\nname: threejs-loaders\ndescription: "Loading three.js\n assets: glTF with Draco, meshopt\n and KTX2 compression, …"\n---\n\n# Three.js Loaders`, { size: 32 });
    md.querySelectorAll('.ln').forEach((n) => { n.textContent = n.textContent; });
    md.style.cssText += 'left:826px;top:300px;width:998px;height:500px';
    root.append(md);
    an(md, file, 0.6, { o: [0, 1], x: [60, 0], b: [8, 0] });
    mark(tree.children[4], 'hit', file);
    cue(file, 'pop');
    caption(run, file - 0.1, 'Run it in your project');
    caption(file, s.end, 'A skill is a folder with a text file');
  });

  shot('s-guide', (root, s) => {
    const g = D.skills.guides.find((x) => x.id === 'frame-check');
    const dlg = el(UI.guideDialog(g));
    const v = world(root, dlg, 1180, 600);
    const cmp = dlg.querySelector('.cmp'), line = place(cmp, v);
    const compare = word('s5', 'Compare') - 0.2, copy = word('s5', 'copy the prompt') + 0.1;
    an(cmp, s.start, 0.1, { v: [0.5, 0.5] });
    an(cmp, compare, 0.9, { v: 0.86 }, { ease: 'power2.inOut' });
    an(cmp, compare + 0.9, 0.9, { v: 0.2 }, { ease: 'power2.inOut' });
    const h = dlg.offsetHeight;
    camera(v, [[0, [590, h / 2], Math.min(1.42, 830 / h)], [copy - 0.7, [690, h / 2], Math.min(1.6, 900 / h), 1.1]]);
    const y = line.y + 175;
    pointer(v, [[compare, [line.x + 310, y]], [compare + 0.9, [line.x + 620 * 0.86, y]], [compare + 1.8, [line.x + 620 * 0.2, y]], [copy, dlg.querySelector('.cpp'), 'click']]);
    text(dlg.querySelector('.cpp b'), [[0, 'Copy prompt'], [copy + 0.25, 'Copied']]);
    caption(s.start + 0.5, copy - 0.1, 'Compare the two pictures');
    caption(copy, s.end, 'Then copy the example prompt');
  });

  // ================================================================ one small project
  shot('t-parts', (root, s) => {
    const title = el('<div class="abs serif" style="left:96px;top:70px;font-size:92px;line-height:1.1">One small project</div>');
    root.append(title);
    an(title, s.start + 0.3, 0.9, { o: [0, 1], y: [40, 0], b: [12, 0] });
    const W = 414, G = 24;
    const street = ['grocery-store', 'cherry-blossom-tree', 'dan-the-robot', 'vending-machine', 'postbox', 'city-taxi'];
    const parts = [
      ['github', 'Three.js', 'npm install three', word('t2', 'Three.js')],
      ['models', 'A street and a robot', 'public/*.glb', word('t2', 'A street')],
      ['anim', 'A sprint', 'sprint.glb', word('t2', 'A sprint')],
      ['skills', D.skills.three.name, 'threejs-loaders', word('t2', 'And the')],
    ];
    parts.forEach(([id, name, line, t], i) => {
      const x = 96 + i * (W + G);
      const plate = el(`<div class="plate ${id === 'anim' ? 'animbg' : id === 'models' ? 'stagebg' : ''}" style="left:${x}px;top:220px;width:${W}px;height:410px"></div>`);
      if (id === 'github') plate.append(el(`<div style="position:absolute;inset:0;background:#fff;display:grid;place-items:center"><img src="${D.picks.search[0].logo}" alt="" style="width:210px;height:210px;object-fit:contain"></div>`));
      if (id === 'models') street.forEach((m, k) => plate.append(el(`<img class="abs" src="${M.byId[m].poster}" alt="" style="left:${10 + (k % 2) * 198}px;top:${8 + Math.floor(k / 2) * 133}px;width:192px;height:128px;object-fit:contain">`)));
      if (id === 'anim') { const c = canvas(W, 410, 'left:0;top:0', 1.3); plate.append(c); live(c, (now) => ({ model: 'mannequin', fit: 'Sprint_Loop', layers: [{ clip: 'Sprint_Loop', time: now }], az: 0.8, el: 0.12, zoom: 0.95 }), t - 0.6); }
      if (id === 'skills') plate.append(el(`<div style="position:absolute;inset:0;display:grid;place-items:center"><div style="width:190px;height:190px;border-radius:48px;background:#fff;display:grid;place-items:center">${UI.agent('claude', 126)}</div></div>`));
      const label = el(`<div class="abs" style="left:${x}px;top:662px;width:${W}px"><div style="display:flex;align-items:center;gap:14px;font-size:27px;color:#B7D0E8">${UI.pageTile(id, 44)}${UI.PAGES[id].name}</div><div style="font-size:37px;font-weight:600;margin-top:16px;white-space:nowrap">${esc(name)}</div><div class="fname" style="font-size:30px;margin-top:14px;white-space:nowrap">${esc(line)}</div></div>`);
      root.append(plate, label);
      an(plate, t - 0.2, 0.8, { o: [0, 1], y: [80, 0], b: [10, 0] });
      show(label, t + 0.05);
      cue(t - 0.2, 'whoosh');
    });
  });

  const ASK = 'Load the models from the public folder. Put Dan under the cherry tree and let him wave. Let the runner sprint along the street.';
  shot('t-prompt', (root, s) => {
    const box = el(`<div class="prompt" style="left:96px;top:190px;width:1030px;height:470px"><div style="display:flex;align-items:center;gap:18px;font-size:30px;color:#B7D0E8;margin-bottom:22px"><span style="width:58px;height:58px;border-radius:16px;background:#fff;display:grid;place-items:center">${UI.agent('claude', 38)}</span>Your agent, in the project folder</div><span class="q"></span></div>`);
    root.append(box);
    show(box, s.start + 0.2, { y: 40 });
    const t = at('t3') + 0.5, d = Math.min(4.6, s.end - t - 1);
    type(box.querySelector('.q'), t, d, ASK, { until: s.end });
    const tree = UI.tree([[0, 'my-project', 'dir'], [1, '.claude/skills', 'dir'], [1, 'public', 'dir'], [2, 'dan-the-robot.glb', ''], [2, 'grocery-store.glb', ''], [2, 'cherry-blossom-tree.glb', ''], [2, 'sprint.glb', ''], [1, 'src/main.js', '']]);
    tree.style.cssText = 'left:1156px;top:190px;width:668px';
    root.append(tree);
    show(tree, s.start + 0.45, { y: 40 });
    const hit = (i, w) => mark(tree.children[i], 'hit', t + (d * ASK.indexOf(w)) / ASK.length, s.end);
    hit(2, 'public'); hit(3, 'Dan'); hit(5, 'cherry'); hit(6, 'sprint');
    caption(s.start + 0.4, s.end, 'Say what you want, in plain words');
  });

  shot('t-world', (root, s) => {
    const c = canvas(1920, 1080, 'left:0;top:0');
    root.append(c);
    tick((t) => G3.street(c, t - s.start, s.end - s.start));
    cue(s.start, 'shimmer');
    const by = el(`<div class="credit" style="right:96px;top:40px;padding:10px 18px;border-radius:12px;background:rgba(8,18,34,.78);color:#EAF4FF;text-align:right;line-height:1.4">${esc(creditLine('dog'))}<br>${esc(creditLine('blue-butterfly'))}</div>`);
    root.append(by);
    show(by, s.start + 1);
    caption(s.start + 1, s.end, 'A small world that moves');
  });

  shot('c-end', (root, s) => {
    const row = el(`<div class="abs" style="left:0;top:190px;width:1920px;display:flex;justify-content:center;gap:44px">${Object.keys(UI.PAGES).map((k) => UI.pageTile(k, 118)).join('')}</div>`);
    const logo = el(`<div class="abs" style="left:0;top:400px;width:1920px;display:flex;justify-content:center">${UI.logo(150, 150)}</div>`);
    const url = el(`<div class="mid" style="top:640px;font-size:58px;font-weight:600;color:#fff">${C.SITE}</div>`);
    root.append(row, logo, url);
    ['Code', 'motion', 'models', 'skills'].forEach((w, i) => { const t = word('c1', w) - 0.1; pop(row.children[i], Math.max(t, s.start + 0.4)); cue(Math.max(t, s.start + 0.4), 'pop'); });
    const t = word('c1', 'Open') - 0.3;
    an(logo.querySelector('.mk'), t, 1.1, { o: [0, 1], r: [-60, 0], s: [0.8, 1] });
    an(logo.querySelector('.wordmark'), t + 0.3, 0.9, { o: [0, 1], cr: [100, 0], x: [-30, 0] });
    show(url, t + 1);
    cue(t, 'chapter'); cue(t + 1, 'shimmer');
  });
})();
