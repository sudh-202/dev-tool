// Opening, GitHub Picks, Animations.
(() => {
  const { shot, an, show, hide, pop, tick, mark, text, type, cue, place, camera, pointer, ring, caption, at, word, el, esc, clamp, lerp, ramp } = F;
  const D = window.DATA, C = window.CONFIG;

  /** Draws a 3D picture only when something in it changed. */
  const live = (canvas, options, from = -Infinity, to = Infinity) => tick((t) => {
    if (t < from || t > to) return;
    const o = options(t);
    const key = JSON.stringify(o);
    if (canvas.key === key) return;
    canvas.key = key;
    G3.one(canvas, o);
  });
  const world = (root, node, w, h) => { const v = el(`<div class="world" style="width:${w}px;height:${h}px"></div>`); v.append(node); root.append(v); return v; };
  const canvas = (w, h, style, q = 1) => el(`<canvas class="abs" width="${Math.round(w * q)}" height="${Math.round(h * q)}" style="width:${w}px;height:${h}px;${style}"></canvas>`);

  /** The card that opens a chapter: icon, name, one line, address, and a picture on the right. */
  const chapter = (root, s, page, line) => {
    const p = UI.PAGES[page];
    root.classList.add('chap');
    const box = el(`<div class="tx">${UI.pageTile(page, 132)}<h1>${p.name}</h1><p>${esc(line)}</p><div class="url">${C.SITE}/${p.path}</div></div>`);
    root.append(box);
    pop(box.children[0], s.start + 0.25);
    an(box.children[1], s.start + 0.4, 0.9, { o: [0, 1], y: [50, 0], b: [14, 0] });
    show(box.children[2], s.start + 0.95);
    show(box.children[3], s.start + 1.35);
    cue(s.start + 0.1, 'whoosh');
    cue(s.start + 0.4, 'chapter');
  };
  window.S = { live, world, canvas, chapter };

  // ================================================================ opening
  shot('o-logo', (root, s) => {
    const box = el(`<div class="abs" style="left:0;top:330px;width:1920px;display:flex;justify-content:center">${UI.logo(190, 190)}</div>`);
    const tag = el('<div class="mid" style="top:600px;font-size:40px;color:#B7D0E8">Your developer tools hub</div>');
    root.append(box, tag);
    an(box.querySelector('.mk2'), 0.35, 0.8, { o: [0, 1] });
    an(box.querySelector('.mk1'), 0.6, 1, { o: [0, 1] });
    an(box.querySelector('.mk'), 0.3, 1.3, { r: [-70, 0], s: [0.7, 1] });
    an(box.querySelector('.wordmark'), 0.9, 1, { cr: [100, 0], x: [-40, 0], o: [0, 1] });
    show(tag, 1.7);
    cue(0.3, 'chapter');
    const t = word('o1', 'Four') - 0.2;
    an(box, t, 1, { y: -130, s: 0.72 }, { ease: 'power3.inOut' });
    an(tag, t, 0.4, { o: 0 });
    const row = el(`<div class="abs" style="left:0;top:560px;width:1920px;display:flex;justify-content:center;gap:70px">${Object.entries(UI.PAGES).map(([k, p]) => `<div style="text-align:center;width:270px">${UI.pageTile(k, 130)}<div style="font-size:36px;font-weight:600;margin-top:24px">${p.name}</div></div>`).join('')}</div>`);
    root.append(row);
    pop(row.children, t + 0.45, { stagger: 0.16 });
    for (let i = 0; i < 4; i++) cue(t + 0.45 + i * 0.16, 'pop');
  });

  shot('o-four', (root, s) => {
    const W = 410, H = 640, L = 116, G = 16;
    const ids = ['github', 'anim', 'models', 'skills'];
    const words = ['GitHub', 'Animations', '3D Models', 'AI Skills'].map((w) => word('o2', w) - 0.15);
    words[0] = s.start + 0.35;
    const sub = ['for code', 'for movement', 'for your scene', 'for your agent'];
    ids.forEach((id, i) => {
      const plate = el(`<div class="plate ${id === 'anim' ? 'animbg' : id === 'models' ? 'stagebg' : ''}" style="left:${L + i * (W + G)}px;top:110px;width:${W}px;height:${H}px"></div>`);
      const label = el(`<div class="abs" style="left:${L + i * (W + G)}px;top:776px;width:${W}px;display:flex;gap:18px;align-items:center">${UI.pageTile(id, 68)}<div><div style="font-size:36px;font-weight:600;line-height:1.15">${UI.PAGES[id].name}</div><div style="font-size:28px;color:#B7D0E8">${sub[i]}</div></div></div>`);
      root.append(plate, label);
      an(plate, words[i], 0.9, { o: [0, 1], y: [90, 0], s: [0.94, 1], b: [12, 0] });
      show(label, words[i] + 0.25);
      cue(words[i], 'whoosh');
      if (id === 'github') {
        const pics = [D.picks.search[4], D.picks.search[0], D.picks.newest[0]].map((p) => p.image);
        pics.forEach((src, k) => { const img = el(`<img src="${src}" alt="" class="abs" style="left:0;top:${k * 214}px;width:${W}px;height:212px;object-fit:cover">`); plate.append(img); });
      }
      if (id === 'anim') { const c = canvas(W, H, 'left:0;top:0', 1.2); plate.append(c); live(c, (t) => ({ model: 'mannequin', fit: 'Dance_Loop', layers: [{ clip: 'Dance_Loop', time: t }], az: 0.5, el: 0.12, zoom: 1.0 })); }
      if (id === 'models') { const c = canvas(W, H, 'left:0;top:0', 1.2); plate.append(c); live(c, (t) => ({ model: 'dan-the-robot', fit: 'Wave', layers: [{ clip: 'Wave', time: t }], az: 0.35, el: 0.14, zoom: 0.95 })); }
      if (id === 'skills') {
        const marks = el(`<div class="abs" style="inset:0;display:grid;place-items:center;align-content:center;gap:34px">${['claude', 'codex', 'gemini'].map((a) => `<div style="width:150px;height:150px;border-radius:38px;background:#fff;display:grid;place-items:center">${UI.agent(a, 98)}</div>`).join('')}</div>`);
        plate.append(marks);
        pop(marks.children, words[i] + 0.35, { stagger: 0.15 });
      }
    });
    caption(at('o3'), s.end, 'What each one offers, and how to use it');
  });

  // ================================================================ GitHub Picks
  shot('g-title', (root, s) => {
    chapter(root, s, 'github', 'Open source projects, sorted by the job they do');
    [[D.picks.search[4], 1120, 120, -5], [D.picks.search[2], 1230, 360, 3], [D.picks.search[0], 1080, 590, -2]].forEach(([p, x, y, r], i) => {
      const card = el(`<div class="fan" style="left:${x}px;top:${y}px"><img src="${p.image}" alt=""></div>`);
      root.append(card);
      an(card, s.start + 0.35 + i * 0.16, 1.1, { o: [0, 1], x: [240, 0], r: [r + 8, r], b: [12, 0] });
    });
  });

  shot('g-page', (root, s) => {
    const win = UI.win('github', `${UI.ghHead()}${UI.ghCats()}<div class="grids"><div class="grid g3c ga">${D.picks.newest.map(UI.ghCard).join('')}</div><div class="grid g3c gb">${D.picks.search.map(UI.ghCard).join('')}</div></div>`);
    const v = world(root, win, 1440, 866);
    const three = D.picks.search[0];
    const dim = el('<div class="dim" style="top:46px;border-radius:0 0 16px 16px"></div>');
    const panel = el(UI.ghPanel(three));
    panel.style.top = '46px';
    win.append(dim, panel);
    const $ = (q) => win.querySelector(q);
    const first = $('.gb .gcard');

    const cat = word('g2', 'category'), search = word('g2', 'search'), typing = word('g2', 'three.js') - 0.1, found = typing + 0.95;
    const g3 = at('g3'), open = at('g4') + 0.05, panelAt = open + 0.3, copy = word('g4', 'Copy install');

    text($('.count'), [[0, `${D.picks.total} repos`], [found, `${D.picks.search.length} matches`]]);
    text(win.address, [[0, `${C.SITE}/github`], [found, `${C.SITE}/github?q=three.js`]]);
    mark($('.phead'), 'searching', found);
    mark($('.s-new'), 'on', 0, found); mark($('.s-best'), 'on', found);
    UI.fill($('.field'), typing, 0.75, 'three.js');
    an($('.ga'), found - 0.05, 0.25, { o: [1, 0] }, { ease: 'power1.out' });
    an(win.querySelectorAll('.gb .gcard'), found + 0.05, 0.5, { o: [0, 1], y: [22, 0] }, { stagger: 0.05 });
    an(dim, panelAt, 0.4, { o: [0, 1] });
    an(panel, panelAt, 0.65, { x: [460, 0] });
    cue(panelAt, 'whoosh');

    const pill = (id) => $(`.pill[data-c="${id}"]`);
    ['games', 'vfx', 'sound'].forEach((id, i) => mark(pill(id), 'over', cat + i * 0.42, cat + (i + 1) * 0.42));
    camera(v, [
      [0, [720, 433], 1.13],
      [cat - 0.9, [620, 190], 1.75, 1.2],
      [search - 0.35, [1030, 180], 1.8, 0.9],
      [found - 0.1, [700, 420], 1.2, 1],
      [g3 - 0.5, first, 2.45, 1.2],
      [panelAt, [1215, 560], 1.7, 1.2],
      [copy - 1.1, [1215, 665], 1.7, 0.9],
    ]);
    pointer(v, [
      [cat, pill('games')], [cat + 0.45, pill('vfx')], [cat + 0.9, pill('sound')],
      [search + 0.15, $('.field'), 'click', [0.4, 0.5]],
      [open, first.querySelector('h3'), 'click', [0.3, 0.6]],
      [copy, panel.querySelector('.inst'), 'click'],
    ]);
    ring(v, first.querySelector('.role'), word('g3', 'job') - 0.1, word('g3', 'language') - 0.05, 5);
    ring(v, first.querySelector('.lang'), word('g3', 'language'), word('g3', 'and what'), 5);
    ring(v, first.querySelector('.best'), word('g3', 'and what') + 0.1, g3 + F.PLAN.lines.find((l) => l.id === 'g3').len + 0.2, 5);
    ring(v, panel.querySelector('[data-k="Use it to"]'), word('g4', 'uses') - 0.1, word('g4', 'licence') - 0.05, 6);
    ring(v, panel.querySelector('[data-k="Licence"]'), word('g4', 'licence'), word('g4', 'Then'), 6);
    text(panel.querySelector('.inst b'), [[0, 'Copy install'], [copy + 0.25, 'Copied']]);
    caption(s.start + 0.5, search - 0.1, 'Choose a category');
    caption(search, g3 - 0.3, 'Or search by name or topic');
    caption(g3, open - 0.1, 'The job, the language, what it is best for');
    caption(open + 0.1, copy - 0.4, 'Open a card to read more');
    caption(copy - 0.3, s.end, 'Copy the install command');
  });

  const FIRST = `import * as THREE from 'three';

const scene = new THREE.Scene();
const knot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(),
  new THREE.MeshNormalMaterial(),
);
scene.add(knot);

const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight);
camera.position.z = 5;

const renderer = new THREE.WebGLRenderer();
renderer.setSize(innerWidth, innerHeight);
document.body.append(renderer.domElement);
renderer.setAnimationLoop((time) => {
  knot.rotation.y = time / 1000;
  renderer.render(scene, camera);
});`;

  /** Lights up one step after another. times: when each begins. */
  const stepper = (root, s, list, times) => {
    const node = UI.steps(list);
    root.append(node);
    [...node.children].forEach((li, i) => { mark(li, 'now', times[i], times[i + 1] ?? Infinity); mark(li, 'done', times[i + 1] ?? Infinity); });
    show(node.children, s.start + 0.3, { stagger: 0.1, y: 14 });
    return node;
  };
  /** Lets the lines of a code panel appear. */
  const lines = (panel, t, each = 0.07) => an(panel.querySelectorAll('.ln'), t, 0.45, { o: [0, 1], x: [-14, 0] }, { stagger: each });
  Object.assign(window.S, { stepper, lines });

  shot('g-use', (root, s) => {
    const paste = at('g5') + 0.1, imp = word('g5', 'Import'), scene = word('g5', 'and you') + 0.3;
    stepper(root, s, ['Copy the command', 'Run it in your project', 'Import it in your code'], [s.start - 1, paste, imp]);
    const term = UI.term('Terminal, in your project folder');
    term.style.cssText = 'left:260px;top:330px;width:1400px;height:290px';
    term.querySelector('.clines').innerHTML = '<div><span class="pr">$ </span><span class="cmd"></span></div><div class="okl">added 1 package</div>';
    root.append(term);
    show(term, s.start + 0.35, { y: 40 });
    type(term.querySelector('.cmd'), paste + 0.1, 0.9, D.picks.search[0].install);
    an(term.querySelector('.okl'), paste + 1.35, 0.2, { o: [0, 1] });
    an(term, imp - 0.25, 0.45, { o: 0, y: -60, b: 10 }, { ease: 'power2.in' });
    const code = UI.code('src/main.js', FIRST, { size: 30 });
    code.classList.add('tight');
    code.style.cssText += 'left:96px;top:140px;width:1728px;height:872px';
    root.append(code);
    an(code, imp + 0.05, 0.6, { o: [0, 1], y: [50, 0], b: [10, 0] });
    lines(code, imp + 0.25, 0.05);
    mark(code.querySelector('.ln'), 'lit', imp + 0.6);
    const out = el('<div class="plate" style="left:1190px;top:226px;width:594px;height:334px;background:#000"></div>');
    const c = canvas(594, 334, 'left:0;top:0', 1.5);
    out.append(c);
    root.append(out);
    pop(out, scene);
    cue(scene, 'shimmer');
    tick((t) => { if (t >= scene - 0.05) G3.first(c, t - scene + 0.4); });
  });

  // ================================================================ Animations
  shot('a-title', (root, s) => {
    chapter(root, s, 'anim', `${D.animations.total} clips of people and animals`);
    const c = canvas(900, 960, 'left:1000px;top:20px', 1.1);
    root.append(c);
    an(c, s.start + 0.3, 0.9, { o: [0, 1], x: [80, 0] });
    live(c, (t) => ({ model: 'mannequin', fit: 'Sprint_Loop', layers: [{ clip: 'Sprint_Loop', time: t }], az: 0.9 - (t - s.start) * 0.07, el: 0.1, zoom: 0.82 }));
  });

  const Q = 'Quaternius · CC0', K = 'Kenney · CC0';
  const CARDS = [
    { id: 'walk', name: 'Walk', body: 'human', source: Q, model: 'mannequin', clip: 'Walk_Loop', pack: 'mannequin', time: 0.25 },
    { id: 'dance', name: 'Dance', body: 'human', source: Q, model: 'mannequin', clip: 'Dance_Loop', pack: 'mannequin', time: 0.2 },
    { id: 'gallop', name: 'Gallop', body: 'heavyhooved', source: Q, model: 'horse', clip: 'Gallop', pack: 'horses', time: 0.1 },
    { id: 'jog', name: 'Jog forward', body: 'human', source: Q, model: 'mannequin', clip: 'Jog_Fwd_Loop', pack: 'mannequin', time: 0.2 },
    { id: 'swim', name: 'Swimming normal', body: 'fish', source: Q, model: 'koi', clip: 'Swimming_Normal', pack: 'fish', time: 0.3 },
    { id: 'walkw', name: 'Walk', body: 'human', source: Q, model: 'woman', clip: 'Female_Walk', pack: 'women', time: 0.3 },
    { id: 'gallopd', name: 'Gallop', body: 'canine', source: Q, model: 'fox', clip: 'Gallop', pack: 'dogs', time: 0.1 },
    { id: 'sword', name: 'Sword attack', body: 'human', source: Q, model: 'mannequin', clip: 'Sword_Attack', pack: 'mannequin', time: 0.5 },
    { id: 'mini', name: 'Walk', body: 'human', source: K, model: 'mini', clip: 'walk', pack: 'mini', time: 0.15 },
    { id: 'talk', name: 'Idle talking', body: 'human', source: Q, model: 'mannequin', clip: 'Idle_Talking_Loop', pack: 'mannequin', time: 0.6 },
  ];
  const FOUND = [
    { id: 'two', name: 'two cycle sprint', body: 'human', source: 'Hyper3D · 3D', model: 'mannequin', clip: 'two-cycle-sprint', pack: 'mannequin', time: 0.3 },
    { id: 'sprint', name: 'Sprint', body: 'human', source: Q, model: 'mannequin', clip: 'Sprint_Loop', pack: 'mannequin', time: 0.15, text: 'Mannequin' },
    { id: 'sprintm', name: 'Sprint', body: 'human', source: K, model: 'mini', clip: 'sprint', pack: 'mini', time: 0.1 },
  ];
  const viewOf = (c) => { const v = D.animations.packs[c.pack].view ?? {}; return { az: v.azimuth ?? 0.5, el: v.elevation ?? 0.15 }; };

  shot('a-page', (root, s) => {
    const win = UI.win('anim', `${UI.anHead()}${UI.anBar()}<div class="grids"><div class="grid g5c ga">${CARDS.map(UI.anCard).join('')}</div><div class="grid g5c gb">${FOUND.map(UI.anCard).join('')}</div></div>`);
    const v = world(root, win, 1440, 866);
    const dim = el('<div class="dim" style="top:46px;border-radius:0 0 16px 16px"></div>');
    const view = el(UI.anViewer(FOUND[1]));
    view.style.top = '60px';
    win.append(dim, view);
    const $ = (q) => win.querySelector(q);
    const hover = at('a2') + 0.15, filter = word('a2', 'Filter'), press = word('a2', '3D Download');
    const typing = word('a3', 'sprint') - 0.1, found = typing + 0.75, open = word('a3', 'open it') + 0.1, turn = word('a3', 'turn');

    [...CARDS, ...FOUND].forEach((c) => {
      const node = $(`.acard[data-id="${c.id}"]`), hot = c.id === 'dance';
      if (hot) mark(node, 'hot', hover, filter - 0.1);
      const inA = CARDS.includes(c);
      live(node.querySelector('canvas'), (t) => ({ model: c.model, fit: c.clip, layers: [{ clip: c.clip, time: c.time + (hot ? clamp(t - hover, 0, filter - 0.1 - hover) : 0) }], ...viewOf(c), zoom: 0.94 }), inA ? -Infinity : found - 0.2, inA ? found + 0.5 : Infinity);
    });
    text($('.count'), [[0, `${D.animations.total} clips`], [press + 0.2, `${D.animations.download3d} clips`], [found, '3 clips']]);
    text(win.address, [[0, `${C.SITE}/animations`], [found, `${C.SITE}/animations?q=sprint`]]);
    mark($('.d3'), 'sel3', press + 0.2);
    text($('.n-all'), [[0, String(D.animations.total)], [press + 0.2, String(D.animations.download3d)], [found, '3']]);
    for (const [k, n] of Object.entries(D.animations.bodies3d)) {
      const pill = $(`.pill[data-c="${k}"]`);
      if (!n) mark(pill, 'gone', press + 0.2); else { text(pill.querySelector('em'), [[0, String(D.animations.bodies[k])], [press + 0.2, String(n)], [found, k === 'human' ? '3' : '0']]); if (k !== 'human') mark(pill, 'gone', found); }
    }
    UI.fill($('.field'), typing, 0.6, 'sprint');
    an($('.ga'), found - 0.05, 0.25, { o: [1, 0] }, { ease: 'power1.out' });
    an(win.querySelectorAll('.gb .acard'), found + 0.05, 0.5, { o: [0, 1], y: [22, 0] }, { stagger: 0.07 });
    an(dim, open + 0.25, 0.4, { o: [0, 1] });
    an(view, open + 0.25, 0.5, { o: [0, 1], s: [0.95, 1] });
    cue(open + 0.25, 'whoosh');
    const big = view.querySelector('canvas');
    live(big, (t) => ({ model: 'mannequin', fit: 'Sprint_Loop', layers: [{ clip: 'Sprint_Loop', time: t }], az: 0.5 + 3.6 * ramp(t, turn, 2.6), el: 0.15, zoom: 0.96 }), open);

    mark($('.pill[data-c="human"]'), 'over', filter + 0.05, filter + 0.5);
    mark($('.pill[data-c="canine"]'), 'over', filter + 0.5, filter + 0.9);
    const dance = $('.acard[data-id="dance"]'), sprint = $('.acard[data-id="sprint"]');
    camera(v, [
      [0, [720, 433], 1.13],
      [hover - 0.5, [dance.offsetWidth * 2 + 260, 310], 1.95, 1.2],
      [filter - 0.5, [640, 190], 1.75, 1],
      [typing - 0.9, [1000, 200], 1.6, 1],
      [found, [560, 330], 1.75, 1],
      [open + 0.25, view, 1.17, 1],
    ]);
    const stage = place(view.querySelector('.astage'), v);
    pointer(v, [
      [hover, dance, null, [0.5, 0.55]],
      [filter + 0.1, $('.pill[data-c="human"]')], [filter + 0.55, $('.pill[data-c="canine"]')],
      [press, $('.d3'), 'click'],
      [typing - 0.25, $('.field'), 'click', [0.3, 0.5]],
      [open, sprint, 'click', [0.5, 0.5]],
      [turn, [stage.x + 180, stage.y + 330]],
      [turn + 2.3, [stage.x + 520, stage.y + 320]],
    ]);
    caption(s.start + 0.5, filter - 0.1, 'Hover to play');
    caption(filter, press - 0.1, 'Filter by body');
    caption(press, typing - 0.3, `3D Download: ${D.animations.download3d} clips with a file, the rest are videos`);
    caption(typing - 0.2, open, 'Search for a move');
    caption(open + 0.2, s.end, 'Turn the figure to see every side');
  });

  shot('a-two', (root, s) => {
    const one = word('a4', 'Model plus') - 0.1, two = word('a4', 'Animation only') - 0.1;
    [[96, one, 'amber', 'Model + animation (.glb)', 'sprint.glb', 1, 0], [976, two, 'plain', 'Animation only (.glb)', 'sprint-animation.glb', 0, 1]].forEach(([x, t, cls, label, file, body, bones], i) => {
      const plate = el(`<div class="plate animbg" style="left:${x}px;top:196px;width:848px;height:620px"></div>`);
      const c = canvas(848, 620, 'left:0;top:0', 1.25);
      const name = el(`<div class="abs fname" style="left:32px;bottom:30px">${file}</div>`);
      plate.append(c, name);
      const btn = el(`<div class="abs" style="left:${x}px;top:92px"><span class="btnbig ${cls}" style="${cls === 'plain' ? 'background:#1B2A42;border:1px solid #45608a;color:#fff' : ''}">${UI.icon('download', 30)} ${label}</span></div>`);
      root.append(plate, btn);
      show(btn, s.start + 0.35 + i * 0.25);
      an(plate, t + 0.15, 0.8, { o: [0, 1], y: [60, 0], b: [10, 0] });
      show(name, t + 0.7);
      cue(t, 'pop');
      live(c, (now) => ({ model: 'mannequin', fit: 'Sprint_Loop', layers: [{ clip: 'Sprint_Loop', time: now }], az: 0.75, el: 0.12, zoom: 0.95, body, bones }), t - 0.1);
    });
    caption(one, two - 0.1, 'A figure that already moves');
    caption(two, s.end, 'Only the motion, without the figure');
  });

  const PLAY = `import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const figure = await loader.loadAsync('/walk.glb');
const sprint = await loader.loadAsync('/sprint-animation.glb');
scene.add(figure.scene);

const mixer = new THREE.AnimationMixer(figure.scene);
mixer.clipAction(sprint.animations[0]).play();`;

  shot('a-code', (root, s) => {
    const load = word('a5', 'load'), play = word('a5', 'play'), bones = at('a6');
    const code = UI.code('src/main.js', PLAY, { size: 30 });
    code.style.cssText += 'left:96px;top:90px;width:1728px;height:560px';
    root.append(code);
    show(code, s.start + 0.2, { y: 40 });
    lines(code, s.start + 0.45, 0.06);
    const ln = code.querySelectorAll('.ln');
    [4, 5].forEach((i) => mark(ln[i], 'lit', load, play - 0.1));
    [8, 9].forEach((i) => mark(ln[i], 'lit', play));
    const c = canvas(600, 760, 'left:1290px;top:130px', 1.3);
    root.append(c);
    an(c, load, 0.7, { o: [0, 1], x: [50, 0] });
    live(c, (t) => {
      const w = ramp(t, play + 0.5, 0.45);
      return { model: 'mannequin', fit: 'Sprint_Loop', layers: [{ clip: 'Idle_Loop', time: t, weight: 1 - w }, { clip: 'Sprint_Loop', time: t, weight: w }], az: 0.7, el: 0.1, zoom: 0.9, bones: ramp(t, bones + 0.3, 0.6), body: 1 - 0.68 * ramp(t, bones + 0.3, 0.6) };
    }, load - 0.1);
    cue(play + 0.5, 'pop');
    const ok = `<span class="ok">${UI.icon('check', 34, 3)}</span>`;
    const pairs = el(`<div class="pairs" style="left:130px;top:690px"><span class="h">Bones of the figure</span><span></span><span class="h">Bones in the motion</span>${['DEF-hips', 'DEF-head'].map((b) => `<span>${b}</span>${ok}<span>${b}</span>`).join('')}</div>`);
    root.append(pairs);
    show([...pairs.children], word('a6', 'same') - 0.5, { stagger: 0.06, y: 12 });
    caption(s.start + 0.5, bones - 0.1, 'Two files: a figure and a motion');
    caption(bones + 0.1, word('a6', 'So') - 0.1, 'The bones must have the same names');
    caption(word('a6', 'So'), s.end, 'Download a figure once, then add more moves');
  });
})();
