// The product, rebuilt from the real page: same texts, colours and sizes, as sharp HTML.
(() => {
  const { el, esc } = F;
  const D = window.DATA, C = window.CONFIG, M = D.models;
  const icon = (name, size = 18, width = 2) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${D.icons[name]}</svg>`;
  const solid = (name, size, color) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}" stroke="${color}" stroke-width="2" stroke-linejoin="round">${D.icons[name]}</svg>`;
  const glyph = (name, size) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 256 256">${D.glyphs[name] ?? ''}</svg>`;
  const num = (n) => n.toLocaleString('en');

  const ARC1 = 'M26.461 12.3052C24.8165 11.2064 22.8831 10.6199 20.9053 10.6199V0.619934C24.8609 0.619934 28.7277 1.79291 32.0167 3.99054C35.3056 6.18817 37.8691 9.31174 39.3829 12.9663C40.8966 16.6208 41.2927 20.6421 40.521 24.5217C39.7493 28.4014 37.8444 31.965 35.0474 34.7621C32.2503 37.5591 28.6867 39.4639 24.8071 40.2356C20.9275 41.0073 16.9061 40.6113 13.2516 39.0975C9.59708 37.5838 6.47351 35.0203 4.27588 31.7313C2.07825 28.4423 0.905273 24.5756 0.905273 20.6199H10.9053C10.9053 22.5977 11.4918 24.5311 12.5906 26.1756C13.6894 27.8201 15.2512 29.1018 17.0784 29.8587C18.9057 30.6156 20.9164 30.8136 22.8562 30.4278C24.796 30.0419 26.5778 29.0895 27.9763 27.691C29.3749 26.2925 30.3273 24.5106 30.7131 22.5708C31.099 20.631 30.9009 18.6204 30.1441 16.7931C29.3872 14.9658 28.1055 13.404 26.461 12.3052Z';
  const ARC2 = 'M10.9053 0.619965C10.9053 1.93318 10.6466 3.23354 10.1441 4.4468C9.64153 5.66006 8.90493 6.76245 7.97635 7.69103C7.04776 8.61962 5.94537 9.35621 4.73211 9.85876C3.51886 10.3613 2.2185 10.62 0.905279 10.62L0.905273 20.6199C3.53171 20.6199 6.13244 20.1026 8.55895 19.0976C10.9855 18.0925 13.1902 16.6193 15.0474 14.7621C16.9046 12.9049 18.3778 10.7001 19.3829 8.27363C20.388 5.84712 20.9053 3.24637 20.9053 0.619934L10.9053 0.619965Z';
  const mark = (size) => `<svg class="mk" width="${size}" height="${size}" viewBox="0 0 42 41"><path class="mk1" fill="#00A8E8" fill-rule="evenodd" d="${ARC1}"/><path class="mk2" fill="#00A8E8" fill-rule="evenodd" d="${ARC2}"/></svg>`;
  const logo = (size, font) => `<span class="logo" style="gap:${size * 0.24}px">${mark(size)}<span class="wordmark" style="font-size:${font}px">dev<b>tools</b></span></span>`;

  let uid = 0;
  const agent = (name, size) => {
    const id = `ag${++uid}`;
    if (name === 'claude') return `<svg width="${size}" height="${size}" viewBox="0 0 24 24">${Array.from({ length: 12 }, (_, i) => `<line x1="12" y1="12" x2="12" y2="${i % 2 ? 4.2 : 2.4}" stroke="#D97757" stroke-width="2.4" stroke-linecap="round" transform="rotate(${i * 30} 12 12)"/>`).join('')}</svg>`;
    if (name === 'gemini') return `<svg width="${size}" height="${size}" viewBox="0 0 24 24"><defs><linearGradient id="${id}" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#4285F4"/><stop offset=".55" stop-color="#9B72CB"/><stop offset="1" stop-color="#D96570"/></linearGradient></defs><path d="M12 1C12 7.1 16.9 12 23 12C16.9 12 12 16.9 12 23C12 16.9 7.1 12 1 12C7.1 12 12 7.1 12 1Z" fill="url(#${id})"/></svg>`;
    const dots = [[12, 5.4], [16.24, 6.94], [18.5, 10.85], [17.72, 15.3], [14.26, 18.2], [9.74, 18.2], [6.28, 15.3], [5.5, 10.85], [7.76, 6.94]];
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24"><defs><linearGradient id="${id}" x1="12" y1="1" x2="12" y2="23" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#C7B4F7"/><stop offset=".45" stop-color="#7E8CF9"/><stop offset="1" stop-color="#3D5BF2"/></linearGradient></defs><g fill="url(#${id})"><circle cx="12" cy="12" r="8"/>${dots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.6"/>`).join('')}</g><path d="M8 9.2L10.8 12L8 14.8" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M12.6 14.8H16.2" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/></svg>`;
  };
  const AGENT = { claude: 'Claude', codex: 'Codex', gemini: 'Gemini' };

  /** The page tiles of the side menu. */
  const PAGES = {
    github: { name: 'GitHub Picks', path: 'github', bg: '#fff', fg: '#0B1424', icon: 'github' },
    anim: { name: 'Animations', path: 'animations', bg: '#F59E0B', fg: '#0B1424', icon: 'person-standing' },
    models: { name: '3D Models', path: 'models', bg: '#8FB0FF', fg: '#0B1424', icon: 'box' },
    skills: { name: 'AI Skills', path: 'ai-skills', bg: '#fff', fg: '#0B1424', icon: '' },
  };
  const pageTile = (id, size) => `<span class="ptile" style="width:${size}px;height:${size}px;background:${PAGES[id].bg};color:${PAGES[id].fg}">${PAGES[id].icon ? icon(PAGES[id].icon, size * 0.58) : agent('claude', size * 0.66)}</span>`;

  const side = (active) => {
    const row = (name, label, color, extra = '') => `<div class="srow"><i style="background:${color}">${icon(name, 14)}</i>${label}${extra}</div>`;
    const sub = (id, label) => `<div class="srow sub${id === active ? ' on' : ''}">${pageTile(id, 24)}${label}</div>`;
    return `<aside class="side"><div class="sbrand">${logo(32, 24)}<p>Your developer tools hub</p></div>
      ${row('folder', 'All Tools', '#00A8E8')}${row('heart', 'Favorites', '#8B5CF6')}${row('layout-grid', 'Categories', '#F05B5B', `<u>${icon('chevron-down', 15)}</u>`)}${row('compass', 'Explore', '#00A8E8', `<u>${icon('chevron-up', 15)}</u>`)}
      ${sub('github', 'GitHub picks')}${sub('anim', 'Animations')}${sub('models', '3D models')}${sub('skills', 'AI skills')}
      ${row('wrench', 'Workspace', '#2FC58B', `<u>${icon('chevron-down', 15)}</u>`)}
      <div class="sfoot"><span class="sb1">Create account</span><span class="sb2">Sign in</span></div></aside>`;
  };

  /** A browser window, 1440 wide. Gives back its parts. */
  const win = (active, inner, o = {}) => {
    const path = PAGES[active].path;
    const node = el(`<div class="win"><div class="wbar"><i></i><i></i><i></i><span class="addr">${icon('lock', 13)}<span class="adr">${C.SITE}/${path}</span></span></div><div class="wbody">${side(active)}<main class="page ${o.theme ?? 'gp'}"><div class="scroll">${inner}</div></main></div></div>`);
    node.address = node.querySelector('.adr');
    node.page = node.querySelector('.page');
    node.scroll = node.querySelector('.scroll');
    return node;
  };

  const field = (hint, cls = '') => `<span class="field ${cls}">${icon('search', 16)}<span class="hint">${hint}</span><span class="val"></span><kbd>/</kbd></span>`;
  /** Types into a field: hides the hint, shows the text. */
  const fill = (node, t, d, value) => {
    F.tick((now) => { const on = now >= t - 0.25; node.querySelector('.hint').style.display = on ? 'none' : ''; node.querySelector('kbd').style.display = on ? 'none' : ''; node.classList.toggle('focus', on); });
    F.type(node.querySelector('.val'), t, d, value, { until: t + d + 1.2 });
  };

  // ---------------------------------------------------------------- GitHub Picks
  const ghHead = () => `<header class="phead"><span class="ptitle">${pageTile('github', 38)}<h1>GitHub Picks</h1><span class="count"></span></span><span class="sel w210">All collections ${icon('chevron-down', 15)}</span><span class="seg"><b class="s-new on">Newest</b><b>Most stars</b><b>A–Z</b><b class="s-best">Best match</b></span>${field('Search name or topic', 'w230')}<span class="solid">${icon('plus', 14)} Add a repo</span></header>`;
  const ghCats = () => `<div class="pills"><span class="pill on" data-c="all">${icon('layout-grid', 14)}All <em>${D.picks.total}</em></span>${D.picks.categories.map((c) => `<span class="pill" data-c="${c.id}"><img src="${c.image}" alt="">${esc(c.label)} <em>${c.count}</em></span>`).join('')}</div>`;
  const ghLogo = (p) => p.specific
    ? p.logo ? `<span class="glogo${p.square ? ' sq' : ''}"><img src="${p.logo}" alt=""></span>` : `<span class="glogo none" style="background:${p.color}">${glyph(p.glyph, 24)}</span>`
    : `<span class="gmid" style="background:${p.logo && p.glyph ? '#fff' : p.color}">${p.logo ? `<img src="${p.logo}" alt="">` : glyph(p.glyph, 34)}</span>`;
  const ghCard = (p) => `<article class="gcard"><div class="gpic"><img src="${p.image}" alt=""><span class="gshade"></span><span class="role"><i style="background:${p.color}"></i>${esc(p.job)}</span>${p.stars ? `<span class="stars">${solid('star', 12, '#FBBF24')}${p.stars}</span>` : ''}${ghLogo(p)}<span class="gacts">${p.install ? `<i>${icon('terminal', 14)}</i>` : ''}<i>${icon('copy', 14)}</i><i>${icon('arrow-up-right', 14)}</i></span></div>
    <div class="gbody"><div class="gtop"><h3>${esc(p.name)}</h3><span class="lang"><i style="background:${p.languageColor}"></i>${esc(p.language ?? '')}</span></div><p>${esc(p.what)}</p><div class="gfoot"><span>${p.tags.map((t) => `<i class="tag"><u style="background:${p.color}"></u>${esc(t)}</i>`).join('')}</span><span class="best" style="border-color:${p.color}88;background:${p.color}22"><b style="background:${p.color}">Best</b>${esc(p.bestFor)}</span></div></div></article>`;
  const ghPanel = (p) => `<section class="gpanel"><div class="gphead"><img src="${p.image}" alt=""><span class="gplogo"><img src="${p.logo}" alt=""></span></div><div class="gpbody"><h2>${esc(p.name)}</h2><p class="mut">${esc(p.job)}</p><p class="mut">${esc(p.repo)}</p><p class="lead">${esc(p.what)}</p><dl>${[['Good for', p.bestFor], ['Use it to', p.useCases.join(', ')], ['Language', p.language], ['Licence', p.license], ['Stars', p.stars], ['Category', p.category]].filter((r) => r[1]).map(([a, b]) => `<dt>${a}</dt><dd data-k="${a}">${esc(b)}</dd>`).join('')}</dl></div><div class="gpfoot"><span class="solid">Open on GitHub ${icon('arrow-up-right', 15)}</span><span class="ghost">${icon('copy', 15)}<b>Copy link</b></span><span class="ghost inst">${icon('terminal', 15)}<b>Copy install</b></span></div></section>`;

  // ---------------------------------------------------------------- Animations
  const BODY = { human: ['Human', '#F59E0B'], canine: ['Dogs & wolves', '#EA580C'], heavyhooved: ['Large hoofed', '#A855F7'], leanhooved: ['Slim hoofed', '#EC4899'], fish: ['Fish', '#0EA5E9'], frog: ['Frogs', '#22C55E'], bird: ['Birds', '#38BDF8'], lizard: ['Lizards', '#10B981'], rodentia: ['Rodents', '#EAB308'], seaturtle: ['Sea turtles', '#14B8A6'] };
  const anHead = () => `<header class="phead"><span class="ptitle">${pageTile('anim', 38)}<span><span class="tline"><h1>Animation Library</h1><span class="count"></span></span><small>Hover to play · Click for 3D viewer &amp; GLB download</small></span></span>${field('Search: walk, sword, dance', 'w300')}</header>`;
  const anBar = () => `<div class="pills"><span class="pill d3">${icon('box', 14)}3D Download <em>${D.animations.download3d}</em></span><s></s><span class="pill on" data-c="all">${icon('layout-grid', 14)}All <em class="n-all">${D.animations.total}</em></span>${Object.entries(BODY).map(([k, [label, color]]) => `<span class="pill" data-c="${k}"><i style="background:${color}"></i>${esc(label)} <em>${D.animations.bodies[k]}</em></span>`).join('')}</div>`;
  const anCard = (c) => `<article class="acard" data-id="${c.id}"><div class="astage"><canvas data-g3 width="560" height="420"></canvas><span class="role"><i style="background:${BODY[c.body][1]}"></i>${BODY[c.body][0]}</span><span class="b3d">${icon('box', 10, 2.6)}3D</span><span class="plays"><b class="p0">${solid('play', 9, '#fff')}</b><b class="p1"><i></i>Playing</b></span></div><div class="abody"><h3>${esc(c.name)}</h3><p>${esc(c.source)}${icon('download', 13)}</p></div></article>`;
  const anViewer = (c) => `<section class="aview"><div class="avhead"><span class="chip"><i style="background:${BODY[c.body][1]}"></i>${BODY[c.body][0]}</span><span class="mut">${esc(c.source)}</span><h2>${esc(c.name)}</h2><p class="mut">${esc(c.text)}</p></div><div class="astage big"><canvas data-g3 width="1264" height="948"></canvas><span class="drag">${icon('move-3d', 14)} Drag to rotate</span></div><div class="avfoot"><span class="amber">${icon('download', 16)} Model + animation (.glb)</span><span class="plain">${icon('download', 16)} Animation only (.glb)</span></div><p class="mut avnote">Ready to drop into Three.js, Blender, Unity or Godot.</p></section>`;

  // ---------------------------------------------------------------- 3D models
  /** Counts of the tabs. The unfiltered ones follow CONFIG.MODEL_TOTAL. */
  const tabCounts = (state) => {
    if (state === 'animated') return M.countsAnimated;
    if (state === 'light') return M.countsLight;
    const list = M.categories.map((c) => c.count);
    list[0] = C.MODEL_TOTAL - list.slice(1).reduce((a, b) => a + b, 0);
    return list;
  };
  const sum = (l) => l.reduce((a, b) => a + b, 0);
  const mdHero = () => { const d = M.showcase[0]; return `<section class="hero"><div class="htext"><h1>3D models</h1><p>${num(C.MODEL_TOTAL)} models for games and 3D scenes, ${M.animated} of them with motions in the file. Every one is a GLB, free to download.</p><span class="outline">${icon('shuffle', 17)} Open a random model</span></div><canvas data-g3 width="1000" height="700"></canvas><div class="hinfo"><b>${esc(d.name)}</b><span>${d.dims[1]} m tall</span><span>${num(d.tris)} triangles</span></div><span class="blue hopen">Open model</span><div class="hthumbs">${M.showcase.map((m, i) => `<i class="${i ? '' : 'on'}"><img src="${m.poster}" alt=""></i>`).join('')}</div></section>`; };
  const mdTabs = () => `<nav class="mtabs"><span class="on">All <em data-n="all"></em></span>${M.categories.map((c, i) => `<span data-c="${c.id}">${esc(c.label)} <em data-n="${i}"></em></span>`).join('')}</nav>`;
  const mdTools = () => `<div class="mtools">${field('Search models', 'grow')}<span class="tog" data-t="animated">Animated</span><span class="tog" data-t="rigged">Rigged</span><span class="tog" data-t="textured">Textured</span><span class="sel w166" data-t="weight"><span class="wv">Any weight</span>${icon('chevron-down', 15)}</span><span class="sel w136">Featured ${icon('chevron-down', 15)}</span><span class="sizes"><b class="on">${icon('grid-2x2', 17)}</b><b>${icon('grid-3x3', 17)}</b></span></div>`;
  const mdCard = (m) => `<article class="mcard"><div class="mstage"><img src="${m.poster}" alt="">${m.clips ? `<span class="motions">${solid('play', 10, 'currentColor')} ${m.clips} ${m.clips === 1 ? 'motion' : 'motions'}</span>` : ''}</div><div class="mbody"><div><h3>${esc(m.name)}</h3><p><span>${esc(m.label)}</span><span>${m.trisShort} triangles</span><span>${m.size}</span></p>${m.credit ? `<p class="by">By ${esc(m.credit.author)}, ${esc(m.credit.licence)}</p>` : ''}</div>${icon('download', 18)}</div></article>`;
  const factRows = (m) => [['Width', `${m.dims[0]} m`], ['Height', `${m.dims[1]} m`], ['Depth', `${m.dims[2]} m`], ['Triangles', num(m.tris)], ['File size', m.size], ['Motions in the file', m.clips || 'None'], ['Skeleton', m.rigged ? 'Rigged' : 'None'], ['Textures', m.textured ? 'Included' : 'Plain colours']];
  const licence = (m) => (m.credit ? `Based on ${m.credit.title} by ${m.credit.author}, changed for this library. Licence: ${m.credit.licence}. Name the author when you use it.` : 'Made by DevTools. Free to use in your projects.');
  const mdFacts = (m) => `<aside class="facts"><h2>${esc(m.name)}</h2><p class="mut">${esc(m.label)}, ${M.danPlace} of ${C.MODEL_TOTAL} in this list</p><div class="fbtn"><span class="blue dl">${icon('download', 18)} Download GLB</span><span class="outline cl">${icon('link', 16)} Copy link</span></div><dl>${factRows(m).map(([a, b]) => `<div data-k="${a}"><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><h4>Use it in your project</h4><div class="snip"><div class="stabs"><span data-s="three" class="on">Three.js</span><span data-s="fiber">React Three Fiber</span><span data-s="html">HTML</span></div>${['three', 'fiber', 'html'].map((k) => `<pre data-s="${k}">${esc(M.snippets[k])}</pre>`).join('')}<div class="scopy">${icon('copy', 16)} <b>Copy code</b></div></div><h4>Licence</h4><p class="mut">${esc(licence(m))}</p></aside>`;
  const mdDialog = (m) => `<section class="mdlg"><div class="mview"><canvas data-g3 width="2020" height="1680"></canvas><span class="rnd l">${icon('chevron-left', 20)}</span><span class="rnd r">${icon('chevron-right', 20)}</span><div class="dock"><b>Animation</b><span class="sw"><i></i></span>${icon('pause', 18)}<span class="sel w160"><span class="clip"></span>${icon('chevron-down', 15)}</span><span class="sel w76">1x ${icon('chevron-down', 15)}</span><span class="track"><i></i><u></u></span><span class="secs mut"></span>${icon('grid-3x3', 18)}${icon('moon', 18)}${icon('rotate-ccw', 18)}${icon('maximize', 18)}</div></div>${mdFacts(m)}</section>`;

  // ---------------------------------------------------------------- AI skills
  const badges = (list, size = 20) => `<span class="abadges">${list.map((a) => `<i style="width:${size}px;height:${size}px">${agent(a, size * 0.7)}</i>`).join('')}</span>`;
  const skHead = () => `<header class="phead"><span class="ptitle"><span class="cycle">${agent('claude', 27)}</span><h1>AI Skills</h1></span>${field('Search skills and guides', 'w340')}<span class="solid">${icon('plus', 15)} Add a skill</span></header><div class="skbar"><span class="seg big">${['All', 'Skills', 'Visual guides', 'Saved', 'Install', 'Top installs', 'Sources'].map((n, i) => `<b class="${i ? '' : 'on'}" data-t="${n}">${n === 'Saved' ? icon('bookmark', 14) : ''}${n}</b>`).join('')}</span><span class="skf"><span class="sel w180" data-t="topic">${icon('sliders-horizontal', 15)}All topics ${icon('chevron-down', 15)}</span><span class="sel w140" data-t="agent">All agents ${icon('chevron-down', 15)}</span></span></div><p class="mut skn"></p>`;
  const skTile = (s) => s.kind === 'guide'
    ? `<article class="stile"><div class="spic"><img src="${s.image}" alt=""><span class="sgrad"></span><span class="sbadge">Visual guide</span><span class="sacts"><i>${icon('bookmark', 16)}</i></span></div><div class="stext"><h3>${esc(s.name)}</h3><p>${esc(s.line)}</p><div class="sfootr"><span>${esc(s.field)}</span>${s.before ? '<b>Compare</b>' : ''}</div></div></article>`
    : `<article class="stile"><div class="spic"><img src="${s.cover}" alt=""><span class="sgrad"></span><span class="semb">${icon(s.icon, 38)}</span><span class="sbadge">Skill</span><span class="sacts">${s.install ? `<i>${icon('copy', 16)}</i>` : ''}<i>${icon('arrow-up-right', 16)}</i></span></div><div class="stext"><h3>${esc(s.name)}</h3><p>${esc(s.what)}</p><div class="sfootr"><span>${esc(s.label)}</span>${badges(s.agents)}</div></div></article>`;
  const skDialog = (s) => `<section class="sdlg"><div class="sdtop"><span class="pub">${esc(s.publisher.charAt(0))}</span><span class="mut">${esc(s.publisher)}${s.official ? ' · Official' : ''}</span>${badges(s.agents)}</div><h2>${esc(s.name)}</h2><p>${esc(s.what)}</p><p class="bf"><strong>Best for</strong> ${esc(s.bestFor)}</p><div class="scode"><code>${esc(s.install)}</code><span class="cpy">${icon('copy', 16)}</span></div><p class="lnk">Open the source ${icon('arrow-up-right', 15)}</p></section>`;
  const guideDialog = (g) => `<section class="gdlg"><p class="mut"><b class="sky">${esc(g.field)}</b> › Skill</p><h2>${esc(g.name)}</h2><div class="gcols"><div><div class="cmp"><img src="${g.image}" alt=""><img class="bef" src="${g.before}" alt=""><span class="cline"><i>${icon('chevrons-left-right', 18)}</i></span><em class="cl">${esc(g.labels[0])}</em><em class="cr">${esc(g.labels[1])}</em></div><p class="mut note">Drag to compare · AI-generated pictures</p></div><div><p class="gab">${esc(g.about)}</p><div class="gpr"><div><b>Example prompt</b><span class="sky cpp">${icon('copy', 15)} <b>Copy prompt</b></span></div><p>${esc(g.prompt)}</p></div></div></div></section>`;

  // ---------------------------------------------------------------- teaching pieces
  const KEY = /^(import|from|const|let|await|new|export|function|return|default|async|if|for|of)$/;
  const paint = (line) => {
    const out = [];
    const re = /(\/\/.*$)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`[^`]*`)|([A-Za-z_$][\w$]*)|(\d+(?:\.\d+)?)|(\s+|[^\w\s])/g;
    for (let m; (m = re.exec(line)); ) {
      const [all, comment, string, name, number] = m;
      const next = line.slice(re.lastIndex);
      const kind = comment ? 'c' : string ? 's' : number ? 'n' : name ? (KEY.test(name) ? 'k' : /^\s*\(/.test(next) || /^[A-Z]/.test(name) ? 'f' : '') : '';
      out.push(kind ? `<i class="${kind}">${esc(all)}</i>` : esc(all));
    }
    return out.join('') || ' ';
  };
  /** Code that can be read from a sofa: 32 px unless told otherwise. */
  const code = (title, source, o = {}) => el(`<section class="code" style="--cs:${o.size ?? 32}px"><div class="cbar">${icon('file', 20)}<span>${esc(title)}</span></div><div class="clines">${source.split('\n').map((l) => `<div class="ln">${paint(l)}</div>`).join('')}</div></section>`);
  const term = (title = 'Terminal') => el(`<section class="code term"><div class="cbar">${icon('terminal', 20)}<span>${esc(title)}</span></div><div class="clines"></div></section>`);
  const steps = (list) => el(`<ol class="steps">${list.map((s, i) => `<li><b>${i + 1}</b><span>${esc(s)}</span></li>`).join('')}</ol>`);
  /** Files of a project: [depth, name, 'dir' | 'new' | '']. */
  const tree = (rows) => el(`<section class="tree">${rows.map(([depth, name, kind]) => `<div class="tr ${kind === 'new' ? 'new' : ''}" style="padding-left:${depth * 38}px">${icon(kind === 'dir' ? 'folder-open' : 'file', 28)}<span>${esc(name)}</span></div>`).join('')}</section>`);

  window.UI = { icon, solid, glyph, num, mark, logo, agent, AGENT, PAGES, pageTile, win, fill, ghHead, ghCats, ghCard, ghPanel, anHead, anBar, anCard, anViewer, BODY, tabCounts, sum, mdHero, mdTabs, mdTools, mdCard, mdFacts, mdDialog, factRows, licence, skHead, skTile, skDialog, guideDialog, badges, code, term, steps, tree, paint };
})();
