'use strict';

// Test only isolated local copies. No requests to the production portal, a
// third-party tile service, or a real account are necessary.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { once } = require('node:events');
const { parseArgs, isDeepStrictEqual } = require('node:util');
const { chromium } = require('playwright');
const { PNG } = require('pngjs');
const { cases } = require('./scenarios.cjs');

const { values: opts } = parseArgs({ options: {
  reference: { type: 'string', default: '../civora-mockup' },
  candidate: { type: 'string', default: 'dist' },
  out: { type: 'string', default: 'parity-results' },
  filter: { type: 'string', default: '' },
  desktop: { type: 'boolean' }, mobile: { type: 'boolean' },
  smoke: { type: 'boolean' }, 'no-flows': { type: 'boolean' },
  'keep-screens': { type: 'boolean' }, 'strict-pixels': { type: 'boolean' },
} });
const viewports = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
};
const cleanup = [];
const results = [];
const output = path.resolve(opts.out);
const save = (name, contents) => fs.writeFileSync(path.join(output, name), contents);
const json = value => JSON.stringify(value, null, 2) + '\n';
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json' };

async function address(source) {
  if (/^https?:\/\//.test(source)) {
    const url = new URL(source);
    if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) throw Error('Gunakan URL localhost.');
    return url;
  }
  const dir = fs.realpathSync(source);
  fs.accessSync(path.join(dir, 'index.html'));
  const server = http.createServer((req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://127.0.0.1/');
      const file = fs.realpathSync(path.join(dir, pathname === '/' ? 'index.html' : decodeURIComponent(pathname)));
      if (!file.startsWith(dir + path.sep) || !fs.statSync(file).isFile()) throw Error();
      res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    } catch {
      res.writeHead(404).end();
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  cleanup.push(() => server.close());
  return new URL('http://127.0.0.1:' + server.address().port + '/');
}

// Fulfil external dependencies identically in both contexts, even offline.
// Only tile imagery is replaced. Leaflet controls, labels, icons, pin positions,
// and map layout are still part of both the screenshot and the DOM comparison.
const leaflet = path.dirname(require.resolve('leaflet'));
const cors = { 'access-control-allow-origin': '*' };
const font = require.resolve('@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2');
const fontCSS = '@font-face{font-family:"Plus Jakarta Sans";font-style:normal;font-weight:400 800;' +
  'font-display:swap;src:url(https://fonts.gstatic.com/civora-latin.woff2) format("woff2")}';
const tile = PNG.sync.write(new PNG({ width: 256, height: 256, fill: true }));

async function prepare(browser, base, viewport, role) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, reducedMotion: 'reduce',
    locale: 'id-ID', timezoneId: 'Asia/Jakarta', serviceWorkers: 'block' });
  page.setDefaultTimeout(12000);
  page.setDefaultNavigationTimeout(15000);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('response', res => {
    const u = new URL(res.url());
    if (res.status() >= 400 && u.origin === base.origin) errors.push(res.status() + ' ' + u.pathname);
  });
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === base.origin) return route.continue();
    if (url.hostname === 'fonts.googleapis.com') return route.fulfill({ body: fontCSS, contentType: 'text/css', headers: cors });
    if (url.hostname === 'fonts.gstatic.com') return route.fulfill({ path: font, contentType: 'font/woff2', headers: cors });
    const leaf = url.pathname.match(/^\/leaflet@1\.9\.4\/dist\/(leaflet\.(?:js|css)|images\/[\w-]+\.png)$/);
    if (url.hostname === 'unpkg.com' && leaf) return route.fulfill({ path: path.join(leaflet, leaf[1]), headers: cors });
    if (url.hostname.endsWith('.tile.openstreetmap.org') || url.hostname === 'server.arcgisonline.com') {
      return route.fulfill({ body: tile, contentType: 'image/png', headers: cors });
    }
    errors.push('Unexpected request: ' + url.hostname + url.pathname);
    return route.abort();
  });
  await page.clock.setFixedTime(new Date('2026-12-13T13:00:00Z'));
  if (role === 'guest') {
    // Exercise the real intro separately; use reduced motion for screenshots.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const entry = new URL(base);
    entry.hash = 'beranda';
    await page.goto(entry.href, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#intro:not([hidden])');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#intro[hidden]', { state: 'attached' });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    if (errors.length) throw Error('Intro: ' + errors.join('; '));
  } else {
    const demo = new URL(base);
    demo.searchParams.set('demo', '1');
    demo.hash = 'beranda';
    await page.goto(demo.href);
    await page.check('#demo-role-' + role);
    await page.click('#demo-role-form button[type="submit"]');
    await page.locator('#demo-role-form').waitFor({ state: 'hidden' });
    if (errors.length) throw Error('Mode Demo: ' + errors.join('; '));
  }
  return { page, base, errors };
}

async function capture({ page, base, errors }, testCase, index) {
  const url = new URL(base);
  // Force an independent document load between scenarios while preserving the
  // demo account's normal local state within the same group.
  url.searchParams.set('case', String(index));
  url.hash = testCase.hash;
  errors.length = 0;
  await page.goto(url.href, { waitUntil: 'load' });
  await page.locator('#main-content > :first-child').first().waitFor({ state: 'attached' });
  if ((await page.locator('body').getAttribute('data-role')) !== testCase.role) {
    throw Error('Peran aktif tidak cocok: ' + testCase.role);
  }
  if (testCase.role !== 'guest' && testCase.hash !== 'masuk' && new URL(page.url()).hash === '#masuk') {
    throw Error('Halaman portal tidak terbuka: ' + testCase.hash);
  }
  if (testCase.action) await testCase.action(page);
  // Prevent staggered CSS effects leaving different compositor layers in
  // successive captures of the exact same original document.
  await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important;caret-color:transparent!important}' });
  await page.mouse.move(0, 0);
  await page.waitForTimeout(65); // the same-route scroll restoration runs at 40 ms
  await page.evaluate(async () => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    await Promise.all(Array.from(document.images, img => {
      if (img.loading === 'lazy') img.loading = 'eager';
      return img.decode().catch(() => {});
    }));
    await document.fonts.ready;
    // The original map adapter schedules invalidateSize after 100 ms.
    if (document.querySelector('.leaflet-container')) await new Promise(done => setTimeout(done, 140));
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  const dom = await page.evaluate(() => {
    const main = document.getElementById('main-content');
    const clean = s => s.replace(/\s+/g, ' ').trim();
    const controls = Array.from(document.querySelectorAll(
      'a,button,select,input,textarea,hr,[role=button],[role=tab],[role=switch],img:not(.leaflet-tile),h1,h2,h3'
    )).map(el => {
      const a = {};
      for (const attr of ['id', 'href', 'type', 'aria-label', 'aria-current', 'aria-pressed', 'aria-selected',
        'aria-checked', 'aria-expanded', 'role', 'alt', 'placeholder', 'disabled', 'hidden']) {
        if (el.hasAttribute(attr)) a[attr] = el.getAttribute(attr);
      }
      if (el.matches('input:not([type=password]),select,textarea')) a.value = el.value;
      if (el.matches('[type=checkbox],[type=radio]')) a.checked = el.checked;
      // Browser-rendered text respects block boundaries: JSX need not carry
      // indentation whitespace between a card's heading and its body.
      const label = el.localName === 'select' ?
        [...el.options].map(option => [option.value, clean(option.text)]) :
        (el.getClientRects().length ? clean(el.innerText ?? el.textContent) : '');
      return [el.localName, a, label];
    });
    return { hash: location.hash, title: document.title, classes: document.body.className,
      role: document.querySelector('#topbar-role-label')?.textContent,
      text: clean(main.innerText), controls,
      markers: document.querySelectorAll('.leaflet-marker-icon').length,
      brokenImages: Array.from(document.images).filter(im => !im.naturalWidth).map(im => im.getAttribute('src')),
    };
  });
  if (!dom.text) throw Error('Halaman kosong');
  if (errors.length) throw Error(errors.join('; '));
  const image = await page.screenshot({ fullPage: true, animations: 'disabled', caret: 'hide', timeout: 30000 });
  return { dom, image };
}

function pixelDiff(reference, candidate, name) {
  if (reference.equals(candidate)) return { differentPixels: 0 };
  const a = PNG.sync.read(reference), b = PNG.sync.read(candidate);
  const width = Math.max(a.width, b.width), height = Math.max(a.height, b.height);
  const diff = new PNG({ width, height, fill: true });
  let count = 0, maxChannelDelta = 0;
  let x0 = width, x1 = 0, y0 = height, y1 = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ia = (y * a.width + x) * 4, ib = (y * b.width + x) * 4;
      if (x < a.width && x < b.width && y < a.height && y < b.height &&
          a.data.readUInt32LE(ia) === b.data.readUInt32LE(ib)) continue;
      diff.data.writeUInt32BE(0xea187fff, (y * width + x) * 4);
      ++count;
      if (x >= a.width || x >= b.width || y >= a.height || y >= b.height) {
        maxChannelDelta = 255;
      } else {
        for (let k = 0; k < 4; k++) {
          maxChannelDelta = Math.max(maxChannelDelta, Math.abs(a.data[ia + k] - b.data[ib + k]));
        }
      }
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  }
  if (!count) return { differentPixels: 0 };
  save(name + '.diff.png', PNG.sync.write(diff));
  // Chromium may round fractional, antialiased corners differently even
  // across two captures of the unmodified reference. Keep the raw counts.
  const roundingOnly = maxChannelDelta <= 6 && count / (width * height) <= 0.0005;
  return { differentPixels: count, maxChannelDelta, roundingOnly, bounds: [x0, y0, x1, y1], reference: [a.width, a.height], candidate: [b.width, b.height] };
}

async function run() {
  const bases = await Promise.all([address(opts.reference), address(opts.candidate)]);
  const tests = cases(opts.smoke, !opts.smoke && !opts['no-flows']);
  const filter = new RegExp(opts.filter, 'i');
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined, headless: true,
    args: ['--disable-gpu', '--disable-lcd-text', '--disable-threaded-animation',
      '--disable-partial-raster', '--num-raster-threads=1', '--disable-skia-runtime-opts',
      '--run-all-compositor-stages-before-draw'],
  });
  cleanup.push(() => browser.close());
  for (const [mode, viewport] of Object.entries(viewports)) {
    if ((opts.desktop || opts.mobile) && !opts[mode]) continue;
    let sessions, lastRole;
    for (const [i, testCase] of tests.entries()) {
      const { role, hash, label } = testCase;
      const id = [mode, role, hash || 'index', label].filter(Boolean).join('-').replaceAll('/', '-');
      if (!filter.test(id)) continue;
      if (role !== lastRole) {
        if (sessions) await Promise.all(sessions.map(s => s.page.close()));
        sessions = await Promise.all(bases.map(b => prepare(browser, b, viewport, role)));
        lastRole = role;
      }
      const result = { id };
      try {
        const captures = await Promise.allSettled(sessions.map(s => capture(s, testCase, i)));
        for (const [side, c] of captures.entries()) {
          if (c.status === 'rejected') throw Error((side ? 'React: ' : 'HTML: ') + c.reason.message);
        }
        const [ref, cand] = captures.map(c => c.value);
        result.domDifferences = Object.keys(ref.dom).filter(k => !isDeepStrictEqual(ref.dom[k], cand.dom[k]));
        Object.assign(result, pixelDiff(ref.image, cand.image, id));
        result.passed = !result.domDifferences.length &&
          (!result.differentPixels || (!opts['strict-pixels'] && result.roundingOnly));
        if (!result.passed || result.differentPixels || opts['keep-screens']) {
          save(id + '.html.png', ref.image);
          save(id + '.react.png', cand.image);
          save(id + '.html.json', json(ref.dom));
          save(id + '.react.json', json(cand.dom));
        }
      } catch (err) {
        result.passed = false;
        result.error = err.message;
      }
      results.push(result);
      if (result.passed && result.differentPixels) console.log('ROUNDING ' + JSON.stringify(result));
      else console.log(result.passed ? 'PASS ' + id : 'FAIL ' + JSON.stringify(result));
      save('results.json', json(results));
    }
    if (sessions) await Promise.all(sessions.map(s => s.page.close()));
  }
  const count = results.filter(r => r.passed).length;
  const exact = results.filter(r => r.passed && !r.differentPixels).length;
  console.log(count + '/' + results.length + ' sesuai; ' + exact + ' identik tanpa toleransi piksel.');
  if (!count || count !== results.length) process.exitCode = 1;
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => { for (const close of cleanup.reverse()) await close(); });
