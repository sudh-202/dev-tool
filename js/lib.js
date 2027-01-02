// The timeline. Every picture is worked out from the time alone: no clock, no random numbers, nothing kept from the picture before.
(() => {
  const PLAN = window.PLAN;
  const DEFAULTS = { o: 1, x: 0, y: 0, s: 1, sx: 1, r: 0, b: 0, cr: 0, w: 0, v: 0 };
  const eases = {};
  const ease = (name) => (eases[name] ??= gsap.parseEase(name) || ((p) => p));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, p) => a + (b - a) * p;
  /** 0 before `from`, 1 after `from + length`, eased in between. */
  const ramp = (t, from, length, name = 'power2.inOut') => ease(name)(clamp((t - from) / length));

  const lines = Object.fromEntries(PLAN.lines.map((l) => [l.id, l]));
  /** A moment inside a spoken line: 0 is its first word, 1 its end. */
  const at = (id, part = 0) => lines[id].start + lines[id].len * part;
  /** About when a word is spoken. */
  const word = (id, text) => {
    const i = lines[id].text.toLowerCase().indexOf(text.toLowerCase());
    if (i < 0) throw new Error(`Line ${id} does not contain "${text}"`);
    return at(id, i / lines[id].text.length);
  };

  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const shots = [];
  const cues = [];
  const captions = [];
  let cur = null;

  const shot = (id, build) => {
    const plan = PLAN.shots.find((s) => s.id === id);
    if (!plan) throw new Error(`plan.js has no shot ${id}`);
    shots.push({ ...plan, build, tracks: new Map(), ticks: [] });
  };

  const nodesOf = (target) => (typeof target === 'string' ? [...cur.root.querySelectorAll(target)] : target instanceof Element ? [target] : [...target]);

  /** Moves properties over time. o opacity, x y pixels, s scale, sx scale across, r turn, b blur, cr cut from the right in %, w width in px, v own number. */
  const an = (target, t, d, props, o = {}) => {
    const nodes = nodesOf(target);
    if (!nodes.length) throw new Error(`${cur.id}: nothing to move for ${target}`);
    nodes.forEach((node, i) => {
      const from = t + (o.stagger || 0) * i;
      let track = cur.tracks.get(node);
      if (!track) cur.tracks.set(node, (track = {}));
      for (const [key, value] of Object.entries(props)) {
        const list = (track[key] ??= []);
        const [a, b] = Array.isArray(value) ? value : [list.length ? list[list.length - 1].b : DEFAULTS[key], value];
        list.push({ t: from, d: Math.max(d, 0.001), a, b, e: ease(o.ease || 'power3.out') });
      }
    });
    return target;
  };
  /** The usual way in and out. */
  const show = (target, t, o = {}) => an(target, t, o.d ?? 0.6, { o: [0, 1], y: [o.y ?? 26, 0], b: [o.b ?? 8, 0] }, o);
  const hide = (target, t, o = {}) => an(target, t, o.d ?? 0.35, { o: 0 }, { ease: 'power2.in', ...o });
  const pop = (target, t, o = {}) => an(target, t, o.d ?? 0.55, { o: [0, 1], s: [o.s ?? 0.86, 1] }, { ease: 'back.out(1.5)', ...o });
  /** Runs for every picture of this shot. */
  const tick = (fn) => cur.ticks.push(fn);
  /** Puts a class on between two times. */
  const mark = (node, name, from, to = Infinity) => tick((t) => node.classList.toggle(name, t >= from && t < to));
  /** Text that changes at given times: [[time, text], ...]; the first one is there from the start. */
  const text = (node, list) => tick((t) => { let now = list[0][1]; for (const [from, value] of list) if (t >= from) now = value; if (node.textContent !== now) node.textContent = now; });
  /** Typing, letter by letter. */
  const type = (node, t, d, value, o = {}) => {
    node.classList.add('typed');
    const until = o.until ?? t + d + 0.5;
    tick((now) => {
      const n = Math.round(value.length * clamp((now - t) / d));
      const shown = now < t ? o.before ?? '' : value.slice(0, n);
      if (node.textContent !== shown) node.textContent = shown;
      node.classList.toggle('caret', now >= t - 0.3 && now < until);
    });
    for (let i = 0; i < value.length; i += 2) cue(t + (d * i) / value.length, 'key');
  };
  const cue = (t, kind) => cues.push({ t: Math.round(t * 1000) / 1000, kind });

  /** The place of a node inside a world, before any movement. A place that is already known is given back as it is. */
  const place = (node, root) => {
    if (!(node instanceof Element)) return { cx: node.x + node.w / 2, cy: node.y + node.h / 2, ...node };
    let x = 0, y = 0;
    for (let n = node; n && n !== root; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; if (!n.offsetParent) break; }
    return { x, y, w: node.offsetWidth, h: node.offsetHeight, cx: x + node.offsetWidth / 2, cy: y + node.offsetHeight / 2 };
  };

  const CENTRE_Y = 486;
  /** A camera over a flat world. keys: [time, node or [x, y] or box, zoom or 0 to fit, seconds to get there]. */
  const camera = (world, keys) => {
    const views = keys.map(([t, what, zoom, d = 1.1]) => {
      const p = Array.isArray(what) ? { cx: what[0], cy: what[1], w: 1, h: 1 } : place(what, world);
      const z = zoom || Math.min(1660 / p.w, 800 / p.h, 2.6);
      return { t, d, x: p.cx, y: p.cy, z: Math.log(z) };
    });
    const start = cur.start;
    const view = (t) => {
      let now = { ...views[0] };
      for (const v of views.slice(1)) {
        if (t < v.t) break;
        const p = ease('power3.inOut')(clamp((t - v.t) / v.d));
        now = { x: lerp(now.x, v.x, p), y: lerp(now.y, v.y, p), z: lerp(now.z, v.z, p) };
      }
      return { x: now.x, y: now.y, z: Math.exp(now.z) * (1 + 0.0022 * (t - start)) };
    };
    world.classList.add('world');
    tick((t) => { const v = view(t); world.style.transform = `translate(${(960 - v.x * v.z).toFixed(3)}px,${(CENTRE_Y - v.y * v.z).toFixed(3)}px) scale(${v.z.toFixed(5)})`; });
    world.view = view;
    return view;
  };

  const ARROW = '<svg class="cur" viewBox="0 0 24 24" width="30" height="30"><path d="M4 2.5 L4 19 L8.3 15.2 L11.2 21.6 L14.2 20.3 L11.4 14 L17.2 13.6 Z" fill="#fff" stroke="#0B1424" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  /** A pointer in a world. stops: [time of arrival, node or [x, y], 'click' or nothing, [dx, dy] as parts of the node]. */
  const pointer = (world, stops, out) => {
    const arrow = el(ARROW), ring = el('<i class="ripple"></i>');
    world.append(ring, arrow);
    const points = stops.map(([t, what, act, part = [0.5, 0.5]]) => {
      const p = Array.isArray(what) ? { x: what[0], y: what[1], w: 0, h: 0 } : place(what, world);
      if (act === 'click') cue(t + 0.12, 'click');
      return { t, x: p.x + p.w * part[0], y: p.y + p.h * part[1], act };
    });
    const first = points[0];
    tick((t) => {
      let x = first.x + 130, y = first.y + 150;
      let pressed = 0, wave = null;
      points.forEach((p, i) => {
        const travel = Math.min(0.75, i ? Math.max(0.25, (p.t - points[i - 1].t) * 0.8) : 0.75);
        const q = ramp(t, p.t - travel, travel, 'power2.inOut');
        x = lerp(x, p.x, q); y = lerp(y, p.y, q);
        if (p.act === 'click') {
          const c = (t - p.t - 0.08) / 0.3;
          if (c > 0 && c < 1) pressed = Math.sin(c * Math.PI);
          const k = (t - p.t - 0.14) / 0.6;
          if (k > 0 && k < 1) wave = [p, k];
        }
      });
      const z = world.view ? world.view(t).z : 1;
      const size = (1.5 / z) * (1 - 0.14 * pressed);
      const seen = clamp((t - first.t + 0.9) / 0.3) * (out ? clamp((out - t) / 0.3) : 1);
      arrow.style.opacity = seen;
      arrow.style.transform = `translate(${x - 4 * size}px,${y - 2.5 * size}px) scale(${size})`;
      ring.style.opacity = wave ? 0.75 * (1 - wave[1]) : 0;
      if (wave) ring.style.transform = `translate(${wave[0].x - 30}px,${wave[0].y - 30}px) scale(${(0.3 + 0.9 * wave[1]) / z * 1.4})`;
    });
  };

  /** A line around something, to say: look here. */
  const ring = (world, node, from, to, pad = 7) => {
    const p = place(node, world);
    const r = el(`<i class="ring" style="left:${p.x - pad}px;top:${p.y - pad}px;width:${p.w + pad * 2}px;height:${p.h + pad * 2}px"></i>`);
    world.append(r);
    an(r, from, 0.35, { o: [0, 1], s: [1.06, 1] });
    an(r, to, 0.3, { o: 0 }, { ease: 'power2.in' });
    return r;
  };

  /** One sentence at the lower left. */
  const caption = (from, to, value) => captions.push({ from, to, value, shot: cur.id });

  const apply = (node, track, t) => {
    const v = {};
    for (const key in track) {
      const list = track[key];
      let value = list[0].a;
      for (const s of list) { if (t < s.t) break; value = lerp(s.a, s.b, s.e(clamp((t - s.t) / s.d))); }
      v[key] = value;
    }
    const st = node.style;
    if ('o' in v) st.opacity = clamp(v.o).toFixed(4);
    if ('x' in v || 'y' in v || 's' in v || 'r' in v || 'sx' in v) st.transform = `translate(${(v.x ?? 0).toFixed(3)}px,${(v.y ?? 0).toFixed(3)}px) scale(${((v.s ?? 1) * (v.sx ?? 1)).toFixed(5)},${(v.s ?? 1).toFixed(5)}) rotate(${(v.r ?? 0).toFixed(3)}deg)`;
    if ('b' in v) st.filter = v.b > 0.05 ? `blur(${v.b.toFixed(2)}px)` : 'none';
    if ('cr' in v) st.clipPath = `inset(-20% ${v.cr.toFixed(2)}% -20% -5%)`;
    if ('w' in v) st.width = `${v.w.toFixed(2)}px`;
    if ('v' in v) st.setProperty('--v', v.v.toFixed(4));
  };

  const build = (host) => {
    for (const s of shots) {
      s.root = document.createElement('section');
      s.root.className = 'sc';
      s.root.id = s.id;
      host.append(s.root);
      cur = s;
      try { s.build(s.root, s); } catch (e) { e.message = `Shot ${s.id}: ${e.message}`; throw e; }
      for (const track of s.tracks.values()) for (const list of Object.values(track)) list.sort((a, b) => a.t - b.t);
    }
    shots.sort((a, b) => a.start - b.start);
    const missing = PLAN.shots.filter((p) => !shots.some((s) => s.id === p.id));
    if (missing.length) throw new Error(`No picture for ${missing.map((m) => m.id)}`);
    cur = null;
  };

  const IN = 0.65, OUT = 0.45;
  const draw = (t) => {
    shots.forEach((s, i) => {
      const last = i === shots.length - 1;
      const seen = t >= s.start && (last || t < s.end + 0.3);
      if (!seen) { if (s.seen !== false) { s.root.style.display = 'none'; s.seen = false; } return; }
      if (s.seen !== true) { s.root.style.display = 'block'; s.seen = true; }
      for (const [node, track] of s.tracks) apply(node, track, t);
      for (const fn of s.ticks) fn(t);
      const p = i ? ramp(t, s.start, IN, 'power3.out') : 1;
      const q = last ? 0 : ramp(t, s.end - 0.15, OUT, 'power2.in');
      const st = s.root.style;
      st.opacity = (p * (1 - q)).toFixed(4);
      st.transform = `scale(${(0.965 + 0.035 * p + 0.045 * q).toFixed(5)})`;
      const blur = 14 * (1 - p) + 14 * q;
      st.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : 'none';
    });
  };

  window.F = { PLAN, shot, an, show, hide, pop, tick, mark, text, type, cue, place, camera, pointer, ring, caption, captions, cues, at, word, el, esc, clamp, lerp, ramp, ease, build, draw, shots, now: () => cur };
})();
