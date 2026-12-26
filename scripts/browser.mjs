import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFile as execFileCallback } from 'node:child_process';
import { promisify } from 'node:util';
import { createRequire } from 'node:module';
import { basename, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdir, mkdtemp, readFile, writeFile, rm, access } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright-core';
import { tsImport } from 'tsx/esm/api';
import { checkWorkerUpdate } from './check-update.mjs';

const execFile = promisify(execFileCallback);
const require = createRequire(import.meta.url);
const root = new URL('../', import.meta.url);
const proof = new URL('proof/', root);
const outputPath = (name) => new URL(name, proof).pathname;
// Serve the built application on an ephemeral loopback origin for this test process.
let fixture;
let url = process.env.GRATICULE_URL;
if (!url) {
  const { preview } = await import('vite');
  fixture = await preview({
    configFile: false,
    root: root.pathname,
    preview: { host: '127.0.0.1', port: 0, open: false },
    build: { outDir: process.env.CYPHR_QA_ROOT || 'dist' },
    logLevel: 'error',
  });
  const port = fixture.httpServer.address().port;
  url = 'http://127.0.0.1:' + port + '/';
  fixture.httpServer.unref();
}
const base = new URL(url);
base.hash = '';
const chosen = new Set((process.env.GRATICULE_CASES ?? '').split(',').filter(Boolean));
const select = (id) => !chosen.size || chosen.has(id);
const executablePath = process.env.CHROMIUM_PATH || '/usr/bin/chromium';
const launch = {
  executablePath,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
};
const viewport = { width: 1440, height: 1000 };
const { getMethod, legacyIds, methods } = await tsImport('../src/catalog.ts', import.meta.url);
const opts = {
  viewport,
  locale: 'en-US',
  timezoneId: 'UTC',
  acceptDownloads: true,
  colorScheme: 'dark',
};
const browser = await chromium.launch(launch);
const temp = await mkdtemp(join(tmpdir(), 'graticule-check-'));
await mkdir(proof, { recursive: true });
const report = {
  date: new Date().toISOString(),
  browser: browser.version(),
  platform: process.platform + ' ' + process.arch,
  results: [],
  violations: [],
  limitations: [],
};
const route = (fragment) => {
  const u = new URL(base);
  u.hash = fragment;
  return u.href;
};
const time = () => performance.now();
const text = async (p, sel) =>
  (
    await p
      .locator(sel)
      .evaluate((node) => (node instanceof HTMLElement ? node.innerText : node.textContent))
  ).trim();
const act = (p, key) =>
  p
    .locator('[data-action="' + key + '"]:visible')
    .last()
    .click();
const screen = async (p, key) => {
  const link = p.locator('nav [data-screen="' + key + '"]').first();
  if (!(await link.isVisible())) await p.locator('#nav-toggle').click();
  await link.click();
};
const close = async (p) => {
  await p.keyboard.press('Escape');
  await p.waitForSelector('#overlay[open]', { state: 'hidden' });
};
const matchText = async (p, sel, value) =>
  p.waitForFunction(
    ([s, want]) => document.querySelector(s)?.textContent?.replace(/\s+/g, ' ').trim() === want,
    [sel, value],
  );
const reading = (p, value) => matchText(p, '#reading', value);
async function study(p) {
  await p.goto(route('/workspace/rotation'));
  await reading(p, '23,603.38');
  await p.evaluate(() => document.fonts.ready);
}
async function shot(p, name) {
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: outputPath(name), fullPage: true, animations: 'disabled' });
}
async function setField(p, id, value) {
  const field = p.locator('#field-' + id);
  await field.fill(value);
  await field.press('Enter');
}
async function useCommand(p, q) {
  await p.keyboard.press('Control+k');
  await p.locator('#palette-query').fill(q);
  await p.locator('#palette-query').press('Enter');
  await p.locator('dialog[open]').waitFor({ state: 'hidden' });
}
async function saveDownload(p, start, file) {
  const promise = p.waitForEvent('download');
  await start();
  const item = await promise;
  assert.equal(await item.failure(), null);
  await item.saveAs(outputPath(file));
}
async function openImport(p, file) {
  await screen(p, 'overview');
  await act(p, 'import');
  await p.locator('#import-file').setInputFiles(file);
  await p.locator('#import-form button[type=submit], #import-form button.primary-btn').click();
}
async function audit(p, label) {
  if (!(await p.evaluate(() => Boolean(window.axe))))
    await p.evaluate(await readFile(require.resolve('axe-core/axe.min.js'), 'utf8'));
  const data = await p.evaluate(async () => {
    const a = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
    });
    return {
      violations: a.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        nodes: v.nodes.map((n) => ({ target: n.target, reason: n.failureSummary })),
      })),
      incomplete: a.incomplete.map((x) => x.id),
    };
  });
  report.violations.push({ screen: label, ...data });
  return data.violations.length;
}
async function run(id, body, options = {}) {
  if (!select(id)) return;
  const t = time();
  const ctx = await browser.newContext({ ...opts, ...options });
  ctx.setDefaultTimeout(7000);
  ctx.setDefaultNavigationTimeout(20000);
  const page = await ctx.newPage();
  const errors = [];
  ctx.on('page', (other) => other.on('pageerror', (e) => errors.push(e.message)));
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    const detail = await body(page, ctx);
    assert.deepEqual(errors, [], 'Uncaught browser errors');
    report.results.push({ id, status: 'passed', durationMs: Math.round(time() - t), detail });
    console.log('PASS', id);
  } catch (e) {
    const message = (e instanceof Error ? e.message : String(e)).slice(0, 1800);
    report.results.push({
      id,
      status: 'failed',
      durationMs: Math.round(time() - t),
      error: message,
      errors,
    });
    console.error('FAIL', id, message);
    await page
      .screenshot({ path: join(temp, 'failed-' + id + '.png'), timeout: 2000 })
      .catch(() => {});
  } finally {
    await ctx.close();
  }
}
let exported;
try {
  await run('opening-journey', async (p) => {
    await study(p);
    await shot(p, 'workspace-desktop.png');
    assert.equal(await p.locator('.drawing [data-cell]').count(), 81);
    assert.equal(await p.locator('.selected[data-angle]').getAttribute('data-angle'), '90');
    const centre = await p.locator('.drawing [data-cell="1"]').elementHandle();
    await act(p, 'next');
    await reading(p, '23,641.81');
    assert.equal(await centre.evaluate((el) => el.isConnected), true, 'detents preserve the existing spiral');
    assert.match(await p.locator('.drawing title').textContent(), /112.5°/);
    assert.match(await p.locator('.drawing desc').textContent(), /23641\.81/);
    assert.equal(await p.locator('.drawing .instrument-figure').getAttribute('data-angle'), '112.5');
    assert.equal(await text(p, '[data-role="active-angle"]'), '+112.5°');
    assert.equal(await p.locator('.selected[data-angle]').getAttribute('data-angle'), '112.5');
    await act(p, 'inspect');
    assert.match(await text(p, '#overlay'), /23641\.80/);
    await shot(p, 'calculation-inspector.png');
    await close(p);
    assert.equal(await p.evaluate(() => document.activeElement.dataset.action), 'inspect');
    await act(p, 'view-plan');
    assert.equal(await p.locator('.instrument-figure').getAttribute('data-projection'), 'plan');
    await act(p, 'view-table');
    assert.equal(await p.locator('.drawing-table tbody tr').count(), 9);
    await act(p, 'view-oblique');
    await p.locator('button[data-method="fan"]').click();
    await reading(p, '23,510.00');
    const initial = await p.locator('[data-role="pinned-ordinate"]').getAttribute('data-value');
    await p.setViewportSize({ width: 1080, height: 750 });
    await reading(p, '23,510.00');
    assert.equal(
      await p.locator('[data-role="pinned-ordinate"]').getAttribute('data-value'),
      initial,
    );
    await act(p, 'zoom-in');
    await act(p, 'pan-right');
    await reading(p, '23,510.00');
    assert.equal(
      await p.locator('[data-role="pinned-ordinate"]').getAttribute('data-value'),
      initial,
    );
    await p.setViewportSize(viewport);
    await setField(p, 'u', '5.00');
    await reading(p, '23,570.00');
    assert.equal(
      await p.locator('[data-role="pinned-ordinate"]').getAttribute('data-value'),
      '23570',
    );
    await shot(p, 'fan-desktop.png');
    await act(p, 'view-table');
    assert.match(await text(p, '.drawing-table'), /Open|OHLC/);
    await act(p, 'view-plot');
    await screen(p, 'evidence');
    await matchText(p, '.ev-method strong', '8 / 24');
    await matchText(p, '.ev-twin strong', '9 / 24');
    await matchText(p, '.ev-value', '−4.2 pp');
    await matchText(p, '.ev-verdict b', 'Insufficient data');
    await shot(p, 'evidence-desktop.png');
    await audit(p, 'Evidence');
    await p.locator('[data-window="3"]').click();
    await p.keyboard.press('ArrowRight');
    await matchText(p, '.ev-window h2', 'Window 04');
    await p.locator('[data-detail="bars"] summary').click();
    assert.equal(await p.locator('[data-detail="bars"] tbody tr').count(), 4);
    await saveDownload(p, () => p.locator('[data-ev="save"]').click(), 'matched-replay.json');
    const { stdout } = await execFile('python3', [
      new URL('scripts/verify-evidence.py', root).pathname,
      outputPath('matched-replay.json'),
    ]);
    assert.match(stdout, /24 eligible, 0 excluded, 8 method and 9 fixed touches/);
    await p.locator('[data-detail="protocol"] summary').click();
    assert.match(await text(p, '[data-detail="protocol"]'), /paired-rotation-1.1.0/);
    await p.locator('[data-ev-file]').setInputFiles(
      new URL('tests/fixtures/paired-rotation-v1.json', root).pathname,
    );
    await matchText(p, '.ev-method strong', '1 / 1');
    assert.match(await text(p, '.ev-comparison'), /Earlier tick rule/);
    await p.locator('[data-ev="compare"]').click();
    await matchText(p, '.ev-method strong', '0 / 1');
    assert.match(await text(p, '.ev-comparison'), /1 window changed/);
    assert.match(await text(p, '.ev-window'), /110.5 · No touch/);
    assert.match(await text(p, '.ev-comparison'), /withhold the ensemble interval/);
    assert.match(await text(p, '.ev-dl'), /Insufficient data/);
    await p.locator('[data-detail="bars"] summary').click();
    await audit(p, 'Evidence rule comparison');
    await saveDownload(p, () => p.locator('[data-ev="save"]').click(), 'corrected-evidence.json');
    await execFile('python3', [
      new URL('scripts/verify-evidence.py', root).pathname,
      outputPath('corrected-evidence.json'),
    ]);
    await p.locator('[data-ev="saved-rule"]').click();
    await matchText(p, '.ev-method strong', '1 / 1');
    assert.match(await text(p, '.ev-window'), /110.0 · Bar 1/);
    await p.locator('[data-ev="current-rule"]').click();
    await matchText(p, '.ev-method strong', '0 / 1');
    await p.locator('[data-ev="mode"]').selectOption('tie');
    await matchText(p, '.ev-value', '0.0 pp');
    assert.equal(await p.locator('.ev-comparison').count(), 0);
    assert.equal(await text(p, '.ev-method strong'), await text(p, '.ev-twin strong'));
    await p.locator('[data-ev="mode"]').selectOption('reversed');
    await matchText(p, '.ev-value', '−4.2 pp');
    await screen(p, 'workspace');
    await reading(p, '23,570.00');
    await p.locator('button[data-method="rotation"]').click();
    await reading(p, '23,641.81');
    return {
      initial: '23603.38',
      next: '23641.81',
      fan: '23510.00 → 23570.00',
      matched: '8/24 : 9/24',
      tie: true,
      focusRestored: true,
    };
  });

  await run('plate-exports', async (p) => {
    await study(p);
    await act(p, 'next');
    await reading(p, '23,641.81');
    await screen(p, 'plate');
    await shot(p, 'plate-desktop.png');
    await audit(p, 'Plate');
    for (const [key, extension] of [
      ['json', 'json'],
      ['csv', 'csv'],
      ['png', 'png'],
    ])
      await saveDownload(p, () => act(p, key), 'plate-rotation.' + extension);
    exported = JSON.parse(await readFile(outputPath('plate-rotation.json'), 'utf8'));
    assert.equal(exported.record.angle, '112.5');
    assert.equal(exported.record.display, '23641.81');
    assert.equal(exported.record.rounding, 'half-even');
    assert.equal(exported.dataset.bars.length, 64);
    assert.equal(exported.dataset.checksum, exported.record.checksum);
    assert.equal(exported.record.dataOrigin, 'synthetic');
    const csv = await readFile(outputPath('plate-rotation.csv'), 'utf8');
    for (const token of [
      exported.record.raw,
      exported.record.display,
      '112.5',
      'synthetic',
      'Decision support only.',
    ])
      assert.ok(csv.includes(token), token + ' in CSV');
    const png = await readFile(outputPath('plate-rotation.png'));
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16), 3840);
    assert.equal(png.readUInt32BE(20), 2160);
    await p.evaluate(() => {
      window.__printInvoked = 0;
      window.print = () => {
        window.__printInvoked++;
      };
    });
    await act(p, 'print');
    assert.equal(await p.evaluate(() => window.__printInvoked), 1);
    await p.emulateMedia({ media: 'print' });
    await p.pdf({
      path: outputPath('plate-rotation.pdf'),
      format: 'A4',
      preferCSSPageSize: true,
      printBackground: true,
      tagged: true,
      outline: true,
    });
    const { stdout: pdf } = await execFile('pdftotext', [
      '-layout',
      outputPath('plate-rotation.pdf'),
      '-',
    ]);
    const { stdout: info } = await execFile('pdfinfo', [outputPath('plate-rotation.pdf')]);
    for (const token of [
      '23,641.81',
      '112.5°',
      'Decision support only.',
      exported.record.engineVersion,
      exported.record.buildHash,
    ])
      assert.ok(pdf.includes(token), token + ' in PDF');
    assert.match(info, /Tagged:\s+yes/);
    return {
      png: [3840, 2160],
      pdfPages: Number(info.match(/Pages:\s+(\d+)/)?.[1]),
      tagged: true,
      build: exported.record.buildHash,
      rows: exported.output.rows.length,
      checksum: exported.dataset.checksum,
      raw: exported.record.raw,
    };
  });

  await run('fresh-import', async (p) => {
    await study(p);
    const file = outputPath('plate-rotation.json');
    const original = exported ?? JSON.parse(await readFile(file, 'utf8'));
    await openImport(p, file);
    await p.locator('[data-action="confirm-study"]').click();
    await reading(p, '23,641.81');
    await screen(p, 'plate');
    await saveDownload(p, () => act(p, 'json'), 'reopened-study.json');
    const recovered = JSON.parse(await readFile(outputPath('reopened-study.json'), 'utf8'));
    assert.notEqual(recovered.study.id, original.study.id);
    assert.deepEqual(recovered.output, original.output);
    for (const key of [
      'raw',
      'display',
      'tickSnapped',
      'angle',
      'units',
      'origin',
      'rounding',
      'methodVersion',
      'checksum',
    ])
      assert.equal(recovered.record[key], original.record[key], key);
    const altered = structuredClone(original);
    altered.dataset.bars[0].volume = '9999';
    delete altered.integrity;
    function sorted(x) {
      if (Array.isArray(x)) return x.map(sorted);
      return x && typeof x === 'object'
        ? Object.fromEntries(
            Object.keys(x)
              .sort()
              .map((k) => [k, sorted(x[k])]),
          )
        : x;
    }
    altered.integrity = createHash('sha256')
      .update(JSON.stringify(sorted(altered)))
      .digest('hex');
    await openImport(p, {
      name: 'changed-dataset.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(altered)),
    });
    await p.waitForFunction(() =>
      /checksum/i.test(document.querySelector('#overlay .dialog-error')?.textContent ?? ''),
    );
    return {
      independentProfile: true,
      newStudyIdentity: true,
      identicalRows: recovered.output.rows.length,
      alteredBarsRejected: true,
    };
  });

  await run('offline-installation', async (p, ctx) => {
    await study(p);
    await p.waitForFunction(() => Boolean(navigator.serviceWorker?.controller), null, {
      timeout: 45000,
    });
    const cached = await p.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      const names = (await caches.keys()).filter((k) => k.startsWith('cyphr-graticule:'));
      const c = await caches.open(names[0]);
      return {
        scope: new URL(reg.scope).pathname,
        version: names[0].split(':').at(-1),
        count: (await c.keys()).length,
        worker: reg.active.state,
      };
    });
    const cdp = await ctx.newCDPSession(p);
    const manifest = await cdp.send('Page.getAppManifest');
    assert.match(manifest.data, /CYPHR GRATICULE/);
    assert.equal(manifest.errors.length, 0);
    const install = await cdp
      .send('Page.getInstallabilityErrors')
      .catch((e) => ({ installabilityErrors: [], limitation: e.message }));
    await ctx.setOffline(true);
    await p.reload();
    await reading(p, '23,603.38');
    // These documents are split out of the initial JS but must work after an offline reload.
    await act(p, 'settings');
    await p.locator('#overlay details summary').click();
    for (const [action, source] of [
      ['core-prompt', 'CYPHR-Master-Prompt-v7.md'],
      ['master-prompt', 'CYPHR-Atlas-Master-Prompt-v2.md'],
      ['export-bridge', 'public/atelier-bridge.js'],
    ]) {
      const download = p.waitForEvent('download');
      await act(p, action);
      const file = await download;
      assert.equal(file.suggestedFilename(), basename(source));
      assert.deepEqual(await readFile(await file.path()), await readFile(new URL(source, root)));
    }
    await close(p);
    await screen(p, 'evidence');
    await matchText(p, '.ev-value', '−4.2 pp');
    await screen(p, 'sourcebook');
    await matchText(p, 'h1', 'Sourcebook');
    await screen(p, 'overview');
    await matchText(p,'#main h1','Study archive');
    await screen(p, 'workspace');
    await act(p, 'next');
    await reading(p, '23,641.81');
    await screen(p, 'plate');
    await matchText(p, '.plate-reading strong', '23,641.81');
    assert.equal(await p.evaluate(() => navigator.onLine), false);
    assert.ok(cached.count > 10);
    return {
      cached,
      installability: install.installabilityErrors,
      workspaceReopened: true,
      firstOfflineVisits: ['Evidence worker', 'Sourcebook', 'Overview artwork', 'Plate'],
    };
  });

  await run('worker-update', async (_p, ctx) => checkWorkerUpdate(ctx));
  await run('installed-app', async () => {
    const isolated = await mkdtemp(join(temp, 'installed-'));
    for (const name of ['data', 'config', 'cache']) await mkdir(join(isolated, name));
    const persistent = await chromium.launchPersistentContext(join(isolated, 'profile'), {
      ...launch,
      ...opts,
      env: {
        ...process.env,
        XDG_DATA_HOME: join(isolated, 'data'),
        XDG_CACHE_HOME: join(isolated, 'cache'),
        XDG_CONFIG_HOME: join(isolated, 'config'),
      },
    });
    const p = await persistent.newPage();
    const cdp = await persistent.browser().newBrowserCDPSession();
    let installed = false;
    try {
      await study(p);
      await p.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
      const tabCDP = await persistent.newCDPSession(p);
      const { installabilityErrors } = await tabCDP.send('Page.getInstallabilityErrors');
      assert.deepEqual(installabilityErrors, []);
      await cdp.send('PWA.install', { manifestId: base.href, installUrlOrBundleUrl: base.href });
      installed = true;
      await cdp.send('PWA.getOsAppState', { manifestId: base.href });
      const opened = persistent.waitForEvent('page');
      await persistent.setOffline(true);
      await cdp.send('PWA.launch', { manifestId: base.href });
      const window = await opened;
      await window.locator('.field-stage canvas').waitFor();
      await matchText(window, '.sv-source', 'Synthetic example');
      await matchText(window, '.sv-result button', '69,169.00');
      await screen(window, 'live');
      await window.waitForFunction(() => document.querySelector('#lt-status')?.textContent === 'Offline');
      await screen(window, 'workspace');
      await reading(window, '23,603.38');
      await act(window, 'next');
      await reading(window, '23,641.81');
      assert.equal(await window.evaluate(() => navigator.onLine), false);
      return {
        installabilityErrors,
        installed: true,
        launchedInstalledAppOffline: true,
        levelAfterDetent: '23641.81',
        headlessDisplayMode: await window.evaluate(() =>
          matchMedia('(display-mode: standalone)').matches ? 'standalone' : 'browser',
        ),
      };
    } finally {
      if (installed) await cdp.send('PWA.uninstall', { manifestId: base.href });
      await persistent.close();
    }
  });
  await run('edit-and-click', async (p) => {
    await study(p);
    await p.locator('#field-price').fill('100');
    await act(p, 'next');
    await reading(p, '112.89');
    await p.locator('#field-price').fill('400');
    await act(p, 'inspect');
    await p.locator('#overlay[open]').waitFor();
    assert.match(await text(p, '#overlay'), /425.39/);
    await close(p);
    return { oneClickCommittedAnchorAndDetent: true, firstClickOpenedInspector: true };
  });

  await run('screen-and-keyboard', async (p) => {
    await study(p);
    await act(p,'settings');
    await p.locator('#pref-theme').selectOption('dark');
    await close(p);
    await audit(p, 'Workspace dark');
    await p.locator('[data-action="palette"]').focus();
    await p.keyboard.press('Enter');
    await p.locator('#palette-query').fill('unrecognized 7');
    await close(p);
    assert.equal(await p.evaluate(() => document.activeElement.dataset.action), 'palette');
    await useCommand(p, 'sq9 23450 +90');
    await reading(p, '23,603.38');
    await useCommand(p, 'fan 23450 u=2.5 bars=24');
    await reading(p, '23,510.00');
    await useCommand(p, 'box 23000 25000 /8');
    assert.match(await text(p, '.result-ledger'), /24000|24,000|25000|25,000/);
    await useCommand(p, 'count 2026-10-02 +144 calendar');
    assert.match(await text(p, '.result-ledger'), /2027-02-23/);
    await useCommand(p, 'sq9 23450 +90');
    await act(p, 'settings');
    await p.locator('#pref-theme').selectOption('light');
    await close(p);
    await shot(p, 'workspace-light.png');
    await audit(p, 'Workspace light');
    await act(p, 'settings');
    await p.locator('#pref-theme').selectOption('contrast');
    await close(p);
    await shot(p, 'workspace-high-contrast.png');
    await audit(p, 'Workspace high contrast');
    await act(p, 'settings');
    await p.locator('#pref-theme').selectOption('dark');
    await close(p);
    await screen(p, 'overview');
    await matchText(p,'#main h1','Study archive');
    await shot(p, 'overview-desktop.png');
    await screen(p, 'sourcebook');
    await matchText(p, 'h1', 'Sourcebook');
    await shot(p, 'sourcebook-desktop.png');
    return { commands: 4, themes: ['dark', 'light', 'contrast'], keyboardFocusRestored: true };
  });

  await run(
    'mobile-reflow',
    async (p) => {
      await study(p);
      const widths = [];
      for (const width of [390, 320]) {
        await p.setViewportSize({ width, height: 844 });
        await shot(p, 'workspace-' + width + '.png');
        const box = await p.evaluate(() => ({
          surface: document.documentElement.scrollWidth,
          viewport: innerWidth,
          readout: document.querySelector('.mobile-reading').getBoundingClientRect().top,
          figure: document.querySelector('.drawing').getBoundingClientRect().top,
          controls: document.querySelector('.input-block').getBoundingClientRect().top,
        }));
        assert.ok(box.surface <= width + 1, JSON.stringify(box));
        assert.ok(box.readout < box.figure && box.figure < box.controls, JSON.stringify(box));
        widths.push({ width, ...box });
        await act(p, 'next');
        await reading(p, '23,641.81');
        await act(p, 'prev');
        await reading(p, '23,603.38');
      }
      await audit(p, 'Workspace 320 px');
      await p.emulateMedia({ reducedMotion: 'reduce' });
      await act(p, 'next');
      await reading(p, '23,641.81');
      await shot(p, 'workspace-reduced-motion.png');
      const reduced = await p.evaluate(
        () => matchMedia('(prefers-reduced-motion: reduce)').matches,
      );
      assert.ok(reduced);
      await p.setViewportSize({ width: 640, height: 844 });
      await p.evaluate(() => (document.documentElement.style.zoom = '2'));
      const zoomWidth = await p.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(zoomWidth <= 641, '200% zoom document width ' + zoomWidth);
      return { widths, reducedMotion: reduced, doubleZoomSurface: zoomWidth };
    },
    { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  );

  await run('contrast-states', async (p) => {
    await study(p);
    const measured = [];
    async function measure(name, selector, part = 'color', threshold = 4.5) {
      const ratio = await p
        .locator(selector)
        .first()
        .evaluate((el, property) => {
          const rgb = (color) => {
            const n = color.match(/[0-9.]+/g)?.map(Number) ?? [0, 0, 0, 0];
            return [n[0], n[1], n[2], n[3] ?? 1];
          };
          const mix = (a, b, alpha = a[3]) =>
            a
              .slice(0, 3)
              .map((x, i) => x * alpha + b[i] * (1 - alpha))
              .concat(1);
          const inherited = (node) =>
            !node
              ? [255, 255, 255, 1]
              : mix(rgb(getComputedStyle(node).backgroundColor), inherited(node.parentElement));
          const style = getComputedStyle(el),
            parent = inherited(el.parentElement);
          let bg = mix(rgb(style.backgroundColor), parent),
            fg = rgb(style[property]);
          const brightness = Number(style.filter.match(/brightness[(]([0-9.]+)[)]/)?.[1] ?? 1);
          const filtered = (a) => a.map((v, i) => (i < 3 ? Math.min(255, v * brightness) : v));
          fg = filtered(fg);
          bg = filtered(bg);
          fg = mix(fg, bg);
          fg = mix(fg, parent, Number(style.opacity));
          bg = mix(bg, parent, Number(style.opacity));
          if (property === 'outlineColor') bg = parent;
          const lum = (a) =>
            a
              .slice(0, 3)
              .map((v) => v / 255)
              .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
              .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
          const a = lum(fg),
            b = lum(bg);
          return Number(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2));
        }, part);
      measured.push({ name, ratio, threshold });
      if (threshold) assert.ok(ratio >= threshold, name + ' ' + ratio);
    }
    await measure('Primary text on desk', '.page-head h1');
    await measure('Secondary readout label', '.readout .control-label');
    await p.locator('[data-action="inspect"]').hover();
    await p.waitForTimeout(170);
    await measure('Primary action hover', '[data-action="inspect"]');
    await p.keyboard.press('Tab');
    await p.locator('.view-switch button').first().focus();
    await measure('Focus on paper', '.view-switch button:focus', 'outlineColor', 3);
    await measure('Interactive input boundary', '.input-unit', 'borderTopColor', 3);
    await act(p, 'settings');
    await p.locator('#pref-theme').selectOption('contrast');
    await close(p);
    await measure('High contrast secondary text', '.readout .control-label');
    await act(p, 'settings');
    await p.locator('#pref-theme').selectOption('light');
    await close(p);
    await measure('Light theme action', '[data-action="inspect"]');
    await screen(p, 'overview');
    await act(p, 'new');
    await p.locator('#new-form button').click();
    await reading(p, '23,603.38');
    await screen(p, 'evidence');
    await p.locator('[data-ev="mode"]').selectOption('local');
    await p.locator('[data-ev-form] button:disabled').waitFor();
    await measure(
      'Disabled local replay with no dataset',
      '[data-ev-form] button:disabled',
      'color',
      null,
    );
    return { standard: 'WCAG relative luminance', samples: measured };
  });

  await run('archival-routes', async (p) => {
    await study(p);
    const reached = [];
    const alias = [
      'pricetimesquare',
      'hexagon',
      'confluence',
      'permanent',
      'masspressure',
      'quartertheory',
      'pricesquarestime',
      'lost-motion',
      'confluence-heat',
      'node-backtest',
    ];
    const extra = methods.filter((m) => !legacyIds.includes(m.id)).map((m) => m.id);
    for (const id of [...legacyIds, ...alias, ...extra]) {
      const spec = getMethod(id);
      const name =
        {
          home: 'Study archive',
          instructions: 'Sourcebook',
          numerology: 'Numerology',
          rotation: 'Square of Nine',
          fan: 'Angle fan',
        }[spec?.id] ?? spec?.name;
      assert.ok(name, id);
      await p.goto(route('/' + id));
      await matchText(p, '#main h1', name);
      const rows = (await p.locator('.result-ledger tbody').first().count())
        ? await p.locator('.result-ledger tbody').first().locator('tr').count()
        : null;
      reached.push({ requested: id, heading: name, rows });
    }
    return {
      legacy: legacyIds.length,
      aliases: alias.length,
      additional: extra.length,
      routes: reached,
    };
  });

  await run('research-drawings', async (p) => {
    await study(p);
    await useCommand(p, 'box 23000 25000 /8');
    assert.equal(await p.locator('svg[aria-label="Price and time range box"] circle').count(), 9);
    await shot(p, 'range-box.png');
    await p.goto(route('/heat'));
    await p.locator('svg [data-band]').first().waitFor();
    await p.locator('[data-band="Band 2"]').focus();
    await p.keyboard.press('Enter');
    await matchText(p, '#dialog-title', 'Band 2 constituents');
    assert.ok((await p.locator('dialog tbody tr').count()) > 1);
    await close(p);
    await shot(p, 'terrain-desktop.png');
    await screen(p, 'plate');
    assert.equal(
      await p.locator('.plate-figure svg[aria-label="Terrain band profile"]').count(),
      1,
    );
    await p.pdf({
      path: outputPath('terrain-ledger.pdf'),
      format: 'A4',
      preferCSSPageSize: true,
      printBackground: true,
      tagged: true,
    });
    const { stdout: paper } = await execFile('pdftotext', [
      '-layout',
      outputPath('terrain-ledger.pdf'),
      '-',
    ]);
    assert.ok(paper.includes('Price clusters'));
    assert.ok(paper.includes('Band 10'));
    assert.ok(paper.includes('Decision support only.'));
    return { rangeDivisions: 8, terrainSelection: 'Band 2', terrainPrint: true };
  });
  await run('legacy-and-storage', async (p, ctx) => {
    const archived = [
      {
        mod: 'backtest',
        inp: 'H=25000 L=23000 anchor=2026-10-02',
        res: '13 replay points',
        t: 1760700000000,
      },
      { mod: 'node-backtest', inp: 'O=23450 H=25000 L=23000', res: '67% (4/6)', t: 1760700001000 },
      { mod: 'backtest', inp: '', res: 'calculated', t: 1760700002000 },
      { mod: 'sq9', inp: 'price=100', res: '7 rings', t: 1760700003000 },
    ];
    await ctx.addInitScript((rows) => {
      if (!localStorage.getItem('cy_h')) {
        localStorage.setItem('cy_h', JSON.stringify(rows));
        localStorage.setItem('cy_wl', JSON.stringify([{ s: 'RESEARCH', p: 100, lv: 0, t: -1 }]));
      }
    }, archived);
    await study(p);
    await screen(p, 'overview');
    assert.match(await text(p, 'main'), /Imported history/);
    assert.match(await text(p, '.watch-row'), /unavailable/i);
    const rows = await p.evaluate(async () => {
      const db = await new Promise((ok, bad) => {
        const q = indexedDB.open('cyphr-graticule');
        q.onsuccess = () => ok(q.result);
        q.onerror = () => bad(q.error);
      });
      const h = await new Promise((ok, bad) => {
        const q = db.transaction('history').objectStore('history').getAll();
        q.onsuccess = () => ok(q.result);
        q.onerror = () => bad(q.error);
      });
      db.close();
      return h.map((x) => ({
        alias: x.alias,
        method: x.methodId,
        replayable: x.replayable,
        time: x.timestamp,
      }));
    });
    assert.deepEqual(
      rows
        .slice()
        .sort((a, b) => a.time - b.time)
        .map((x) => x.method),
      ['bt', 'backtest', null, 'sq9'],
    );
    await p
      .locator('.list-row')
      .filter({ has: p.getByText('sq9', { exact: true }) })
      .locator('[data-history]')
      .click();
    assert.match(await text(p, '.result-ledger'), /121(?:\.00)?/);
    await p.reload();
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('cy_h')).length), 4);
    await useCommand(p, 'sq9 23450 +90');
    await reading(p, '23,603.38');
    await p.evaluate(() => {
      const initial = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (names, mode, ...args) {
        if (mode === 'readwrite')
          throw new DOMException('QA quota exhausted', 'QuotaExceededError');
        return initial.call(this, names, mode, ...args);
      };
    });
    await act(p, 'next');
    await reading(p, '23,641.81');
    await matchText(p, '#local-status', 'Local save unavailable');
    await screen(p, 'plate');
    await saveDownload(p, () => act(p, 'json'), 'storage-recovery.json');
    const recovery = JSON.parse(await readFile(outputPath('storage-recovery.json'), 'utf8'));
    assert.equal(recovery.record.display, '23641.81');
    return {
      originDisambiguation: rows,
      injectedQuota: 'Displayed recovery state and exported the active calculation',
      unavailableFeed: 'Archived unavailable watchlist state visible',
    };
  });

  await run('import-and-workers', async (p) => {
    await study(p);
    const rows = ['timestamp,open,high,low,close,volume'];
    for (let i = 0; i < 10000; i++) {
      const min = 10000 + (i % 13);
      rows.push(
        [
          new Date(Date.UTC(2025, 3, 1, 0, i)).toISOString(),
          min + 2,
          min + 8,
          min,
          min + 4,
          100,
        ].join(','),
      );
    }
    await openImport(p, {
      name: 'research-10000.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(rows.join('\n')),
    });
    await p.locator('[data-action="confirm-csv"]').waitFor();
    assert.match(await text(p, '#overlay'), /10000 valid rows from 10000/);
    await act(p, 'confirm-csv');
    await matchText(p, 'h1', 'Angle fan');
    await setField(p, 'bars', '9999');
    await reading(p, '34,999.50');
    await setField(p, 'u', '3');
    await reading(p, '39,999.00');
    await setField(p, 'u', '5');
    await reading(p, '59,997.00');
    await setField(p, 'u', '0');
    await p.waitForFunction(() =>
      /last valid/i.test(document.querySelector('#field-error')?.textContent ?? ''),
    );
    await reading(p, '59,997.00');
    await setField(p, 'u', '5');
    await screen(p, 'evidence');
    await p.locator('[data-ev="mode"]').selectOption('local');
    await p.locator('[data-ev-form] button[type=submit]').click();
    await p.locator('[data-ev="mode"]').selectOption('tie');
    await matchText(p, '.ev-value', '0.0 pp');
    await p.waitForFunction(() =>
      document.querySelector('.ev-state')?.textContent?.includes('Tied synthetic replay ready.'),
    );
    await screen(p, 'workspace');
    await reading(p, '59,997.00');
    const malformed = 'timestamp,open,high,low,close\n2026-05-01T00:00:00Z,100,80,90,95';
    await openImport(p, {
      name: 'invalid.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(malformed),
    });
    await matchText(p, '#dialog-title', 'Normalization report');
    assert.equal(await p.locator('[data-action="confirm-csv"]').count(), 0);
    return {
      localBars: 10000,
      lastSelectedBar: 9999,
      latestScale: '5',
      cancelledEvidence: '10,000-bar worker superseded by tied fixture',
      invalidCsvRejected: true,
    };
  });

  await run(
    'mobile-performance',
    async (p, ctx) => {
      const cdp = await ctx.newCDPSession(p);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 150,
        downloadThroughput: 200000,
        uploadThroughput: 93750,
      });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await p.addInitScript(() => {
        window.__lab = { lcp: 0, events: [], shifts: [] };
        for (const [type, cb] of [
          [
            'largest-contentful-paint',
            (entries) => {
              for (const e of entries) window.__lab.lcp = Math.max(window.__lab.lcp, e.startTime);
            },
          ],
          [
            'event',
            (entries) => {
              for (const e of entries)
                if (e.interactionId)
                  window.__lab.events.push({ id: e.interactionId, event: e.name, ms: e.duration });
            },
          ],
          [
            'layout-shift',
            (entries) => {
              for (const e of entries)
                if (!e.hadRecentInput) window.__lab.shifts.push({ t: e.startTime, v: e.value });
            },
          ],
        ])
          if (PerformanceObserver.supportedEntryTypes.includes(type))
            new PerformanceObserver((list) => cb(list.getEntries())).observe({
              type,
              buffered: true,
              ...(type === 'event' ? { durationThreshold: 16 } : {}),
            });
      });
      await p.goto(route('/workspace/rotation'));
      await reading(p, '23,603.38');
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(400);
      const resources = await p.evaluate(() =>
        performance
          .getEntriesByType('resource')
          .filter(
            (x) =>
              /\.js($|\?)/.test(new URL(x.name).pathname) &&
              ['script', 'link'].includes(x.initiatorType),
          )
          .map((x) => ({
            asset: new URL(x.name).pathname.split('/').at(-1),
            encoded: x.encodedBodySize,
          })),
      );
      await act(p, 'next');
      await reading(p, '23,641.81');
      await act(p, 'view-plan');
      await act(p, 'view-oblique');
      await p.locator('[data-method="fan"]').click();
      await reading(p, '23,510.00');
      await p.waitForTimeout(450);
      const metrics = await p.evaluate(() => window.__lab);
      const chunks = Array.from(new Set(resources.map((r) => r.asset)));
      assert.ok(chunks.length > 0);
      const compressed = await Promise.all(
        chunks.map(async (asset) => ({
          asset,
          gzipBytes: gzipSync(await readFile(new URL('dist/assets/' + asset, root)), { level: 9 })
            .length,
        })),
      );
      let maxWindow = 0,
        score = 0,
        start = 0,
        last = 0;
      for (const s of metrics.shifts) {
        if (s.t - last > 1000 || s.t - start > 5000) {
          start = s.t;
          score = 0;
        }
        score += s.v;
        maxWindow = Math.max(maxWindow, score);
        last = s.t;
      }
      const gzipBytes = compressed.reduce((sum, c) => sum + c.gzipBytes, 0);
      const observed = metrics.events.map((x) => x.ms);
      return {
        profile:
          'Headless Chromium, cold 390 × 844 mobile viewport, DPR 2, 4× CPU slowdown, 150 ms RTT, 1.6 Mbit/s down, 0.75 Mbit/s up',
        dataset: '64 synthetic daily bars',
        lcpMs: Math.round(metrics.lcp),
        interactionProxyMs: observed.length ? Math.max(...observed) : null,
        interactionThresholdMs: 16,
        cls: Number(maxWindow.toFixed(4)),
        coreGzipBytes: gzipBytes,
        chunks: compressed,
        events: metrics.events,
        goals: {
          lcp: metrics.lcp > 0 && metrics.lcp <= 2500,
          interaction: !observed.length || Math.max(...observed) <= 200,
          layout: maxWindow <= 0.1,
          core: gzipBytes <= 170000,
        },
      };
    },
    { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  );
} finally {
  await browser.close();
  if (fixture) await new Promise((resolve) => fixture.httpServer.close(resolve));
}
const failed = report.results.filter((r) => r.status === 'failed');
if (report.violations.some((s) => s.violations.length))
  report.limitations.push(
    'Automated accessibility findings are listed by screen in the JSON report.',
  );
report.limitations.push(
  'Mobile performance is a controlled Chromium lab sample. Real-user INP and field percentiles require observed field traffic.',
);
report.limitations.push(
  'The persistent Chromium profile tested installation and an offline app launch. Desktop launcher presentation on other operating systems was not measured.',
);
const filtered = chosen.size > 0;
const filename = filtered
  ? 'qa-' + [...chosen].sort().join('-') + '.json'
  : 'browser-verification.json';
await writeFile(outputPath(filename), JSON.stringify(report, null, 2) + '\n');
if (!filtered) {
  const perf = report.results.find((x) => x.id === 'mobile-performance')?.detail;
  const plate = report.results.find((x) => x.id === 'plate-exports')?.detail;
  const off = report.results.find((x) => x.id === 'offline-installation')?.detail;
  const lines = [
    '# Browser verification',
    '',
    'Run `npm run build && npm run test:e2e` to test a built application. Set `GRATICULE_URL` to exercise an existing production preview. The script uses system Chromium and isolated profiles. It writes screenshots, exports, and machine-readable observations to `proof/`.',
    '',
    'Chromium ' + report.browser + '. Captured ' + report.date + '.',
    '',
    '| Scenario | Result |',
    '|---|---|',
    ...report.results.map((r) => '| ' + r.id + ' | ' + r.status + ' |'),
    '',
  ];
  if (perf)
    lines.push(
      '## Mobile lab sample',
      '',
      perf.profile + '. Dataset: ' + perf.dataset + '.',
      '',
      '| Measurement | Observed | Target |',
      '|---|---:|---:|',
      '| Initial-route JavaScript, gzip level 9 | ' +
        Math.round((perf.coreGzipBytes / 1024) * 10) / 10 +
        ' KiB | ≤170 KB |',
      '| Largest contentful paint | ' + perf.lcpMs + ' ms | ≤2,500 ms |',
      '| Longest observed Event Timing interaction | ' +
        (perf.interactionProxyMs ?? '<16') +
        ' ms | ≤200 ms |',
      '| Cumulative layout shift | ' + perf.cls + ' | ≤0.1 |',
      '',
      'The interaction measurement covers the sampled controls. Event Timing reports events lasting at least 16 ms. Field percentiles require real-user observations.',
      '',
    );
  if (plate)
    lines.push(
      '## Reproduction artifacts',
      '',
      'The normal Plate controls produced a 3840 × 2160 PNG, CSV, and versioned JSON. Chromium rendered ' +
        plate.pdfPages +
        ' tagged PDF pages through the print stylesheet. The document text includes the selected angle, level, engine version, build identifier, and notice.',
      '',
    );
  if (off)
    lines.push(
      'The application installed ' +
        off.cached.count +
        ' cached assets. A fresh workspace profile opened Evidence, Sourcebook, the study archive, and Plate with Chromium offline after the installation finished.',
      '',
    );
  lines.push(
    '## Accessibility',
    '',
    'Axe checked WCAG A and AA rules on ' +
      report.violations.length +
      ' screen and theme combinations. Browser checks also exercised keyboard focus, readable data tables, 320 px and 390 px reflow, and reduced-motion selection. Inspect unresolved and incomplete rules in the JSON evidence.',
    '',
  );
  for (const s of report.violations)
    lines.push('- ' + s.screen + ' / ' + s.violations.length + ' automated violations.');
  const colors = report.results.find((x) => x.id === 'contrast-states')?.detail?.samples;
  if (colors) {
    lines.push(
      '',
      'Computed sRGB contrast ratios include the active hover filter and disabled opacity.',
      '',
      '| Rendered pair | Ratio |',
      '|---|---:|',
    );
    for (const c of colors) lines.push('| ' + c.name + ' | ' + c.ratio + '∶1 |');
  }
  const appInstall = report.results.find((x) => x.id === 'installed-app')?.detail;
  if (appInstall)
    lines.push(
      '',
      'A separate regular Chromium profile returned zero installability errors. It installed the app, launched the installed app with networking disabled, and reproduced the next detent. Headless Chromium reported browser display mode for the launched window.',
    );
  if (failed.length) {
    lines.push('', '## Outstanding verification', '');
    for (const f of failed)
      lines.push('- ' + f.id + ' / ' + f.error.replaceAll('\n', ' ').slice(0, 220));
  }
  lines.push('', '[Full browser observations](../proof/browser-verification.json)', '');
  await writeFile(new URL('docs/verification.md', root), lines.join('\n'));
}
if (failed.length) {
  console.error('Diagnostics directory', temp);
  process.exitCode = 1;
} else await rm(temp, { recursive: true, force: true });
