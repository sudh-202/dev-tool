// Opens film.html in a browser that is already installed. Shared by render.mjs and stills.mjs.
import { chromium } from 'playwright-core';

export const options = (argv) => {
  const o = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i];
  return o;
};

/** --browser path, or --channel chrome | msedge | chromium; --gl angle backend: d3d11 on Windows, gl or vulkan on Linux, swiftshader without a graphics card. */
export const launch = (o) => {
  const gl = o.gl ?? (process.platform === 'win32' ? 'd3d11' : '');
  const args = ['--force-color-profile=srgb', '--hide-scrollbars', '--disable-checker-imaging', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--font-render-hinting=none', '--js-flags=--max-old-space-size=3072'];
  if (gl) args.push(`--use-angle=${gl}`);
  const found = o.browser ?? process.env.FILM_BROWSER;
  return chromium.launch({ headless: true, args, ...(found ? { executablePath: found } : { channel: o.channel ?? 'chrome' }) });
};

export const open = async (browser, address) => {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const problems = [];
  page.on('pageerror', (e) => problems.push(String(e.stack ?? e)));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('requestfailed', (r) => problems.push(`Not loaded: ${r.url()}`));
  // nothing from outside: the film must not depend on the network
  await page.route('**/*', (route) => (route.request().url().startsWith(address) || /^(data|blob):/.test(route.request().url()) ? route.continue() : (problems.push(`Outside address: ${route.request().url()}`), route.abort())));
  page.setDefaultTimeout(300_000);
  await page.goto(`${address}/film.html`);
  const length = await page.evaluate(() => window.ready).catch((e) => { throw new Error([e.message, ...problems].join('\n')); });
  if (problems.length) throw new Error(problems.join('\n'));
  const seek = async (t) => {
    await page.evaluate(async (time) => { window.seek(time); if (window.FILM_ERROR) throw new Error(window.FILM_ERROR); await new Promise((r) => requestAnimationFrame(() => r())); }, t);
    if (problems.length) throw new Error(problems.join('\n'));
  };
  return { page, length, seek };
};
