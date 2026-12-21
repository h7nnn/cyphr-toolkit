import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { tsImport } from 'tsx/esm/api';

const require = createRequire(import.meta.url);
const { methods } = await tsImport('../src/catalog.ts', import.meta.url);
const executable = methods.filter((m) => !['Desk', 'Archive'].includes(m.group));
const server = await preview({
  configFile: false,
  build: {outDir: process.env.CYPHR_QA_ROOT || 'dist'},
  preview: { host: '127.0.0.1', port: 0 },
  logLevel: 'error',
});
const web = 'http://127.0.0.1:' + server.httpServer.address().port + '/';
const file = pathToFileURL(resolve('release/CYPHR-GRATICULE.html')).href;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const results = [];
const add = (name, detail) => {
  results.push({ name, detail });
  console.log('PASS', name);
};
await mkdir('proof', { recursive: true });
const shot = async (p, name, fullPage = false) => {
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: 'proof/' + name, animations: 'disabled', fullPage });
};
const nav = async (p, screen) => {
  const link = p.locator('nav [data-screen="' + screen + '"]');
  if (!(await link.isVisible())) await p.locator('#nav-toggle').click();
  await link.click();
};
async function waitText(p, id, text) {
  await p.waitForFunction(
    ([id, want]) => document.querySelector(id)?.textContent === want,
    [id, text],
  );
}
async function gotoBar(p, n) {
  await p.locator('#asof-slider').fill(String(n));
  await p.waitForFunction(
    (n) => document.querySelector('#asof-status')?.textContent?.startsWith('Bar ' + n + ' of '),
    n,
  );
}
async function download(p, action, path) {
  const [item] = await Promise.all([p.waitForEvent('download'), action()]);
  assert.equal(await item.failure(), null);
  await item.saveAs(path);
  return readFile(path, 'utf8');
}
async function a11y(p, where) {
  if (!(await p.evaluate(() => !!window.axe)))
    await p.evaluate(await readFile(require.resolve('axe-core/axe.min.js'), 'utf8'));
  const out = await p.evaluate(async () => {
    const r = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
    });
    return r.violations.map((x) => ({
      id: x.id,
      nodes: x.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
    }));
  });
  assert.deepEqual(out, [], where);
  return out.length;
}
const errors = [],
  remote = [];
try {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    acceptDownloads: true,
    locale: 'en-GB',
    timezoneId: 'UTC',
  });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith(web)) remote.push(r.url());
  });
  await p.goto(web + '#/intelligence');
  await waitText(p, '#asof-status', 'Bar 64 of 64');
  await shot(p, 'atlas-cover.png');
  await shot(p, 'atlas-intelligence-full.png', true);
  assert.equal(await p.locator('details.finding').count(), 5);
  assert.equal(await p.locator('.atlas-plate').getByRole('img').first().isVisible(), true);
  assert.match(await p.locator('#figure-dataset').innerText(), /Synthetic/i);
  await a11y(p, 'Intelligence');
  add('New-profile opening spread', {
    bars: 64,
    findings: 5,
    requestedThirdPartyAssets: remote.length,
  });
  for (const width of [320, 390, 768, 1024]) {
    await p.setViewportSize({ width, height: 844 });
    assert.ok(
      await p.evaluate((w) => document.documentElement.scrollWidth <= w + 1, width),
      'Intelligence document overflow at ' + width,
    );
    if (width === 390 || width === 320) await shot(p, 'atlas-' + width + '.png');
  }
  await p.setViewportSize({ width: 1440, height: 960 });
  await gotoBar(p, 1);
  await waitText(p, '#asof-status', 'Bar 1 of 64');
  assert.equal(await p.locator('[data-cursor-step="-1"]').isDisabled(), true);
  await gotoBar(p, 24);
  await p.locator('#observation-range-position summary').click();
  assert.ok((await p.locator('#observation-range-position tbody tr').count()) >= 5);
  const at24 = await p.locator('#atlas-close').textContent();
  const brief = await download(
    p,
    () => p.locator('[data-dossier]').click(),
    'proof/research-bar-24.md',
  );
  assert.match(brief, /2026-08-06/);
  assert.match(brief, /Source|source/);
  await p.locator('#observation-range-position .finding-actions a').first().click();
  await p.waitForSelector('.sb-reading h2, [data-reading] h2, .sb-paper h2');
  assert.match(p.url(), /sourcebook\/course-half/);
  await p.goBack();
  await waitText(p, '#asof-status', 'Bar 24 of 64');
  assert.equal(await p.locator('#atlas-close').textContent(), at24);
  await p.locator('#observation-participation summary').click();
  await p.locator('#observation-participation [data-save-finding]').click();
  await waitText(p, 'main h1', 'Volume and range');
  await nav(p, 'plate');
  const portable = JSON.parse(
    await download(
      p,
      () => p.locator('[data-action="json"]').click(),
      'proof/volume-at-bar-24.json',
    ),
  );
  assert.equal(portable.dataset.bars.length, 24);
  assert.match(portable.record.dataOrigin, /Synthetic/);
  assert.equal(portable.dataset.bars.at(-1).timestamp, '2026-08-06T16:00:00.000Z');
  add('Cutoff, source and saved study', {
    bar: 24,
    observedClose: at24,
    datasetHash: portable.dataset.checksum,
    observedThrough: portable.dataset.bars.at(-1).timestamp,
  });
  await nav(p, 'methods');
  await p.waitForSelector('.dir-row');
  assert.equal(await p.locator('.dir-row').count(), executable.length);
  await a11y(p, 'Method index');
  await shot(p, 'atlas-method-index.png');
  await p.locator('#dir-search').fill('three point');
  await p.locator('.dir-row[data-method="three-point-chart"]').waitFor();
  await p.locator('.dir-row[data-method="three-point-chart"]').click();
  await waitText(p, 'main h1', 'Three-point reversal chart');
  assert.equal(await p.locator('select[name="inputSource"]').inputValue(), 'Attached dataset');
  assert.equal(await p.locator('[name="ohlc"]').isVisible(), false);
  await p.locator('select[name="inputSource"]').selectOption('Manual OHLC');
  assert.equal(await p.locator('[name="ohlc"]').isVisible(), true);
  await p.locator('#method-form button[type="submit"]').click();
  await p.waitForFunction(() =>
    document.querySelector('.method-origin')?.textContent.includes('Manual OHLC'),
  );
  await shot(p, 'atlas-reversal.png');
  await p.goBack();
  await p.locator('#dir-search').waitFor();
  assert.equal(await p.locator('#dir-search').inputValue(), 'three point');
  await p.locator('#dir-search').fill('absent-zyxq-8271');
  await p.locator('[data-dir-reset]').waitFor();
  await p.locator('[data-dir-reset]').click();
  await p.locator('[data-dir-family="Time"]').click();
  assert.equal(
    await p.locator('.dir-row').count(),
    executable.filter((x) => x.group === 'Time').length,
  );
  await p.reload();
  assert.equal(await p.locator('[data-dir-family="Time"]').getAttribute('aria-pressed'), 'true');
  await p.setViewportSize({ width: 320, height: 800 });
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= 321),
    'Directory overflow',
  );
  await a11y(p, 'Method index at 320');
  add('Method discovery', {
    executable: executable.length,
    fullTextLookup: true,
    backAndReload: true,
  });
  await p.setViewportSize({ width: 1440, height: 960 });
  await nav(p, 'sourcebook');
  await p.waitForSelector('.sb-works');
  await shot(p, 'atlas-sourcebook.png');
  await a11y(p, 'Research source library');
  assert.equal(await p.locator('.sb-works').count(), 1);
  await p.waitForFunction(() => Boolean(navigator.serviceWorker?.controller));
  await ctx.setOffline(true);
  await p.goto(web + '#/intelligence/6');
  await p.waitForSelector('#asof-status');
  assert.match(await p.locator('#asof-status').textContent(), /Bar 6 of 24/);
  assert.equal(await p.evaluate(() => navigator.onLine), false);
  add('Offline Atlas routes', { workerControlled: true, observedBars: 6 });
  await nav(p, 'intelligence');
  await p.locator('.front-actions [data-action="import"]').click();
  const csv =
    'timestamp,open,high,low,close,volume\n2025-03-07T16:00:00-05:00,-5,-3,-7,-4,0\n2025-03-10T16:00:00-04:00,-4,3,-4,2,\n2025-03-11T16:00:00-04:00,2,4,1,3,20';
  await p
    .locator('#import-file')
    .setInputFiles({ name: 'signed-quote.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await p.locator('#import-form details summary').click();
  await p.locator('[name="symbol"]').fill('SAMPLE');
  await p.locator('[name="timezone"]').fill('America/New_York');
  await p.locator('[name="unit"]').fill('USD');
  await p.locator('#import-form button.primary-btn').click();
  await p.locator('[data-action="confirm-csv"]').click();
  await waitText(p, '#asof-status', 'Bar 3 of 3');
  assert.equal(await p.locator('#atlas-close').textContent(), '3.00');
  assert.match(await p.locator('#atlas-stamp').textContent(), /16:00 America\/New_York/);
  await p.locator('#observation-participation summary').click();
  assert.match(await p.locator('#observation-participation').innerText(), /Missing/);
  await nav(p, 'workspace');
  await waitText(p, 'main h1', 'Weekly and monthly ranges');
  assert.match(await p.locator('.result-ledger').innerText(), /USD/);
  await nav(p, 'overview');
  await p.locator('[data-action="new"]').click();
  await p.locator('#new-form .primary-btn').click();
  await nav(p, 'intelligence');
  await p.locator('.empty-intel').waitFor();
  assert.equal(await p.locator('#asof-slider').count(), 0);
  add('Imported history and manual study', {
    origin: 'local CSV',
    negativeOpeningPrice: -5,
    zone: 'America/New_York',
    optionalVolume: true,
    manualEmptyState: true,
  });
  await ctx.close();

  const local = await browser.newContext({
    offline: true,
    viewport: { width: 1280, height: 880 },
    acceptDownloads: true,
  });
  const q = await local.newPage();
  q.on('pageerror', (e) => errors.push(e.message));
  q.on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.isNavigationRequest()) remote.push(r.url());
  });
  let standaloneMode = 'Local file, offline from initial navigation';
  let singleServer;
  try {
    await q.goto(file + '#/intelligence');
  } catch (err) {
    if (!String(err).includes('ERR_BLOCKED_BY_ADMINISTRATOR')) throw err;
    // Managed Chromium blocks file URLs. Serve only the one local HTML file, then disconnect.
    standaloneMode =
      'Managed Chromium blocked file URLs. Single HTML served on loopback, offline before interaction.';
    const standaloneFile = await readFile('release/CYPHR-GRATICULE.html');
    singleServer = createServer((req, res) => {
      if (req.url !== '/') {
        res.writeHead(404);
        res.end();
        return;
      }
      res.writeHead(200, {
        'content-type': 'text/html;charset=utf-8',
        'content-security-policy':
          "default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'",
      });
      res.end(standaloneFile);
    });
    await new Promise((r) => singleServer.listen(0, '127.0.0.1', r));
    try {
      await local.setOffline(false);
      await q.goto('http://127.0.0.1:' + singleServer.address().port + '/#/intelligence');
      await local.setOffline(true);
    } finally {
      await new Promise((r) => singleServer.close(r));
    }
  }
  await waitText(q, '#asof-status', 'Bar 64 of 64');
  await q.locator('.bench-strip [data-method="volume-range"]').click();
  await waitText(q, 'main h1', 'Volume and range');
  await q.locator('input[name="lookback"]').fill('3');
  await q.locator('#method-form button[type="submit"]').click();
  await q.waitForFunction(
    () => document.querySelectorAll('.result-ledger table tbody tr').length === 5,
  );
  await nav(q, 'evidence');
  await waitText(q, '.ev-value', '−4.2 pp');
  await nav(q, 'workspace');
  await q.locator('[data-method="rotation"]').first().click();
  await waitText(q, '#reading', '23,603.38');
  await nav(q, 'plate');
  const output = JSON.parse(
    await download(
      q,
      () => q.locator('[data-action="json"]').click(),
      'proof/standalone-study.json',
    ),
  );
  assert.equal(output.record.display, '23603.38');
  await q.locator('.settings').click();
  const prompt = await download(
    q,
    () => q.locator('[data-action="master-prompt"]').click(),
    'proof/exported-master-prompt.md',
  );
  assert.equal(prompt, await readFile('CYPHR-Atlas-Master-Prompt-v2.md', 'utf8'));
  assert.deepEqual(errors, []);
  assert.deepEqual(remote, []);
  add('Standalone HTML with offline controls', {
    initialNavigation: standaloneMode,
    schema: output.schema,
    barWorker: true,
    evidenceReplay: true,
    networkRequests: remote.length,
  });
  await q.keyboard.press('Escape');
  await nav(q, 'intelligence');
  await q.locator('.front-actions [data-action="import"]').click();
  const day = Date.UTC(2024, 0, 2, 12);
  const rows = ['timestamp,open,high,low,close,volume'];
  for (let i = 0; i < 10000; i++) {
    const low = 100 + (i % 7),
      close = low + 1;
    rows.push(
      [new Date(day + i * 60000).toISOString(), low + 1, low + 2, low, close, 100 + (i % 11)].join(
        ',',
      ),
    );
  }
  const frameWorkers = [];
  q.on('worker', (child) => frameWorkers.push(child.url().split(':')[0]));
  await q
    .locator('#import-file')
    .setInputFiles({
      name: 'local-10000.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(rows.join('\n')),
    });
  await q.locator('#import-form button.primary-btn').click();
  await q.locator('[data-action="confirm-csv"]').click();
  await waitText(q, '#asof-status', 'Bar 10000 of 10000');
  assert.ok(frameWorkers.includes('blob'), 'Standalone analysis must run in its local worker');
  const heartbeat = await q.evaluate(async () => {
    const input = document.querySelector('#asof-slider');
    const tick = () => new Promise((r) => requestAnimationFrame(r));
    for (const target of [9990, 8000, 1400, 4000, 3999]) {
      input.value = String(target);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      // Reproduce an older worker response writing the prior value between
      // selection and paint. The last user input must win this race.
      if (target === 3999) input.value = '4000';
      await tick();
    }
    return document.querySelector('#atlas-drawing').getAttribute('aria-busy');
  });
  await waitText(q, '#asof-status', 'Bar 3999 of 10000');
  const expected = String(100 + (3998 % 7) + 1) + '.00';
  assert.equal(await q.locator('#atlas-close').textContent(), expected);
  assert.equal(await q.locator('#atlas-drawing').getAttribute('aria-busy'), 'false');
  await nav(q, 'methods');
  await q.locator('#dir-search').waitFor();
  assert.deepEqual(errors, []);
  assert.deepEqual(remote, []);
  add('Ten-thousand-bar standalone replay', {
    bars: 10000,
    localWorker: true,
    coalescedCursor: 3999,
    observedClose: expected,
    busyAtLastInput: heartbeat,
  });
  await local.close();
} finally {
  await writeFile(
    'proof/atlas-verification.json',
    JSON.stringify(
      { date: new Date().toISOString(), browser: browser.version(), results, errors, remote },
      null,
      2,
    ) + '\n',
  );
  await browser.close();
  await new Promise((r) => server.httpServer.close(r));
}
