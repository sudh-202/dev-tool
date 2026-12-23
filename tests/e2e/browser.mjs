// A small driver for a headless Chromium over its own debugging protocol, because Playwright is not a
// dependency of this project. Uses the Chromium that Playwright already saved on this Mac (CHROME=... to change).
import { spawn } from 'node:child_process';
import { existsSync, globSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { API, DATA, WEB } from './config.mjs';

const found = () =>
  process.env.CHROME ||
  ['/Volumes/External Storage/AppData/ms-playwright', '/Volumes/External Storage/AppData/ms-playwright-mcp', process.env.PLAYWRIGHT_BROWSERS_PATH]
    .filter((d) => d && existsSync(d))
    .flatMap((d) => globSync(`${d}/chromium_headless_shell-*/chrome-headless-shell-*/chrome-headless-shell`))
    .sort()
    .pop();

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch() {
  const exe = found();
  if (!exe) throw new Error('No Chromium found. Set CHROME to a chrome-headless-shell.');
  const profile = join(DATA, 'chrome');
  rmSync(profile, { recursive: true, force: true });
  const proc = spawn(exe, ['--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((resolve, reject) => {
    let text = '';
    proc.stderr.on('data', (d) => {
      text += d;
      const m = text.match(/ws:\/\/\S+/);
      if (m) resolve(m[0]);
    });
    proc.on('exit', () => reject(new Error(`Chromium stopped: ${text}`)));
  });
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let next = 0;
  const waiting = new Map();
  const handlers = [];
  ws.addEventListener('message', ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) {
      const w = waiting.get(m.id);
      waiting.delete(m.id);
      if (m.error) w.reject(new Error(`${w.method}: ${m.error.message}`));
      else w.resolve(m.result);
    } else handlers.forEach((h) => h(m));
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++next;
      waiting.set(id, { resolve, reject, method });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });

  /** A fresh page with its own storage, as one of the test people. */
  async function page({ width = 1440, height = 900, as = 'out', dark = false } = {}) {
    const phone = width < 768;
    const { browserContextId } = await send('Target.createBrowserContext');
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId, width, height });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const cmd = (m, p) => send(m, p, sessionId);
    const errors = [];
    const blocked = [];
    const leaks = [];
    handlers.push((m) => {
      if (m.sessionId !== sessionId) return;
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
      if (m.method === 'Fetch.requestPaused') {
        const { requestId, request } = m.params;
        // Fonts, pictures and everything else outside this computer never leave the browser.
        const local = request.url.startsWith(WEB) || request.url.startsWith(API) || /^(data|blob):/.test(request.url);
        if (!local) (request.method === 'GET' && ['Image', 'Font', 'Stylesheet'].includes(m.params.resourceType) ? blocked : leaks).push(request.url);
        void (local ? cmd('Fetch.continueRequest', { requestId }) : cmd('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' })).catch(() => {});
      }
    });
    await cmd('Page.enable');
    await cmd('Runtime.enable');
    await cmd('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
    await cmd('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: phone ? 2 : 1, mobile: phone });
    if (phone) await cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }] });

    const evaluate = async (expression) => {
      const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    };
    const until = async (expression, what = expression, ms = 15000) => {
      const end = Date.now() + ms;
      for (;;) {
        // A navigation can drop the page while it is being asked.
        const v = await evaluate(`!!(${expression})`).catch(() => null);
        if (v) return v;
        if (Date.now() > end) throw new Error(`Waited for: ${what}\nPage says: ${(await evaluate('document.body.innerText').catch(() => '')).slice(0, 700)}`);
        await sleep(60);
      }
    };

    // Finds things the way a person or a screen reader does: by role and visible name.
    const FIND = `(role, name, within) => {
      const sel = { button: 'button,[role=button],summary', link: 'a[href]', field: 'input,textarea,select', radio: 'input[type=radio]', checkbox: 'input[type=checkbox]', any: '*' }[role];
      const text = (el) => {
        const own = (l) => { const c = l.cloneNode(true); c.querySelectorAll('select,textarea').forEach((x) => x.remove()); return c.textContent; };
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return el.getAttribute('aria-label') || [...(el.labels ?? [])].map(own).join(' ') || el.placeholder || '';
        return el.getAttribute('aria-label') || el.textContent || '';
      };
      const root = within ? document.querySelector(within) : document.querySelector('[role=dialog]') ?? document;
      return [...(root?.querySelectorAll(sel) ?? [])].filter((el) => (el.offsetParent !== null || el.getClientRects().length) && (name instanceof RegExp ? name.test(text(el).replace(/\\s+/g, ' ').trim()) : text(el).replace(/\\s+/g, ' ').trim() === name));
    }`;
    const js = (v) => (v instanceof RegExp ? v.toString() : JSON.stringify(v ?? null));
    const has = (role, name, within) => evaluate(`!!(${FIND})(${js(role)}, ${js(name)}, ${js(within)})[0]`);
    const boxOf = async (role, name, within) => {
      await until(`!!(${FIND})(${js(role)}, ${js(name)}, ${js(within)})[0]`, `${role} ${name}${within ? ` in ${within}` : ''}`);
      return evaluate(`(async () => {
        const el = (${FIND})(${js(role)}, ${js(name)}, ${js(within)})[0];
        // Off the screen, or scrolled out of view inside a dialog: scroll to it first, like a person would.
        const reachable = () => { const r = el.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.top >= 0 && r.bottom <= innerHeight && !!t && (el.contains(t) || t.contains(el)) && t !== document.body; };
        if (!reachable()) el.scrollIntoView({ block: 'center', behavior: 'instant' });
        await new Promise((r) => setTimeout(r, 60));
        const r = el.getBoundingClientRect();
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        const top = document.elementFromPoint(x, y);
        const label = el.closest('label');
        return { x, y, w: r.width, h: r.height, covered: !(top && (el.contains(top) || top.contains(el) || label?.contains(top))), by: top?.outerHTML?.slice(0, 120), disabled: !!el.disabled };
      })()`);
    };
    const tapAt = async (x, y) => {
      if (phone) {
        await cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        for (const type of ['mousePressed', 'mouseReleased']) await cmd('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
      }
    };
    /** A real click or finger tap. Fails when something covers the target or it is disabled. */
    const click = async (role, name, within) => {
      let b;
      for (let i = 0; i < 40; i++) {
        b = await boxOf(role, name, within);
        if (!b.covered && !b.disabled) break;
        await sleep(100);
      }
      if (b.covered) throw new Error(`${role} ${name} is covered by ${b.by}`);
      if (b.disabled) throw new Error(`${role} ${name} is disabled`);
      await tapAt(b.x, b.y);
      await sleep(80);
    };
    const key = async (k, code = k, vk = { Enter: 13, Escape: 27, Tab: 9 }[k]) => {
      await cmd('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, ...(k === 'Enter' ? { text: '\r' } : {}) });
      await cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk });
      await sleep(60);
    };
    const type = async (text) => {
      await evaluate('document.activeElement?.select?.()');
      if (text) await cmd('Input.insertText', { text });
      else for (const t of ['keyDown', 'keyUp']) await cmd('Input.dispatchKeyEvent', { type: t, key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
      await sleep(60);
    };
    const fill = async (label, text, within) => {
      await click('field', label, within);
      await type(text);
    };
    const select = async (label, value, within) => {
      await boxOf('field', label, within);
      await evaluate(`(() => { const el = (${FIND})('field', ${js(label)}, ${js(within)})[0]; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, ${js(value)}); el.dispatchEvent(new Event('change', { bubbles: true })); })()`);
      await sleep(80);
    };
    const swipe = async (x, fromY, toY) => {
      await cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: fromY }] });
      for (let i = 1; i <= 10; i++) {
        await cmd('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: fromY + ((toY - fromY) * i) / 10 }] });
        await sleep(16);
      }
      await cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(300);
    };
    let person = as;
    const goto = async (path, user) => {
      if (user) person = user;
      const url = new URL(path, WEB);
      if (person) url.searchParams.set('as', person);
      person = null; // remembered by the page from here on
      await cmd('Page.navigate', { url: url.href });
      await until(`document.readyState === 'complete' && !!document.querySelector('#root')?.innerText.trim()`, `${path} to load`);
      await sleep(300);
    };
    const text = () => evaluate('document.body.innerText');
    const see = (t, ms) => until(`${t instanceof RegExp ? `${t}.test(document.body.innerText)` : `document.body.innerText.includes(${js(t)})`}`, `the text ${t}`, ms);
    const gone = (t) => until(`!document.body.innerText.includes(${js(t)})`, `the text "${t}" to go away`);
    const shot = async (file) => {
      await sleep(250);
      const { data } = await cmd('Page.captureScreenshot', { format: 'png' });
      mkdirSync(join(file, '..'), { recursive: true });
      writeFileSync(file, Buffer.from(data, 'base64'));
    };
    return { goto, evaluate, until, has, boxOf, click, key, type, fill, select, swipe, text, see, gone, shot, errors, blocked, leaks, phone, width, height, close: () => send('Target.disposeBrowserContext', { browserContextId }) };
  }
  return {
    page,
    close: async () => {
      const ended = new Promise((r) => proc.once('exit', r));
      proc.kill();
      await ended;
    },
  };
}
