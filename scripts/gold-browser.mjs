import assert from 'node:assert/strict';
import {anchorJourney} from './anchor-journey.mjs';
import { chromium } from 'playwright-core';
import { mkdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { releaseServer } from './serve.mjs';

const actual = process.env.CYPHR_LIVE_NETWORK === '1';
const root = resolve(process.env.CYPHR_QA_ROOT || 'dist');
const proof = resolve(process.env.CYPHR_QA_PROOF || 'proof');
await mkdir(proof, { recursive: true });
const server = await releaseServer(root);
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const ctx = await browser.newContext({
  viewport: { width: 1420, height: 950 },
  acceptDownloads: true,
  serviceWorkers: 'block',
});
const faults = new Set();
const sockets = new Set();
const errors = [];
function fixture(q) {
  const wave = (i) => 2500 + Math.round(13 * Math.sin(i * 0.63)) + q.granularity / 3600;
  const bars = Array.from({ length: 80 }, (_, i) => ({
    epoch: q.end + 1 - (80 - i + (i < 30 ? 4 : 0)) * q.granularity,
    open: wave(Math.max(0, i - 1)),
    high: Math.max(wave(Math.max(0, i - 1)), wave(i)) + 2,
    low: Math.min(wave(Math.max(0, i - 1)), wave(i)) - 2,
    close: wave(i),
  }));
  return { msg_type: 'candles', req_id: q.req_id, echo_req: q, candles: bars };
}
try {
  if (!actual)
    await ctx.routeWebSocket('wss://api.derivws.com/trading/v1/options/ws/public', (ws) => {
      sockets.add(ws.url());
      ws.onMessage((raw) => {
        const q = JSON.parse(raw);
        if (q.ticks_history) {
          if (faults.has(q.granularity))
            ws.send(JSON.stringify({ req_id: q.req_id, error: { code: 'Unavailable' } }));
          else ws.send(JSON.stringify(fixture(q)));
        } else if (q.ticks)
          ws.send(
            JSON.stringify({
              msg_type: 'tick',
              req_id: q.req_id,
              tick: { symbol: q.ticks, epoch: Math.floor(Date.now() / 1000), quote: 2567.89 },
            }),
          );
        else ws.send(JSON.stringify({ msg_type: 'ping' }));
      });
    });
  const page = await ctx.newPage();
  page.setDefaultTimeout(45000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('websocket', (s) => sockets.add(s.url()));
  await page.addInitScript(() => {
    window.policyErrors = [];
    addEventListener('securitypolicyviolation', (e) =>
      window.policyErrors.push(e.effectiveDirective),
    );
  });
  const allFrames = () =>
    page.waitForFunction(
      () => document.querySelectorAll('#lt-frames tbody tr td:nth-child(3) time').length === 6,
      null,
      { timeout: 100000 },
    );
  const ready = () => page.locator('#lt-results .lt-ledger').waitFor();
  const score = () => page.locator('.lt-anchor-price').innerText();
  await page.goto(origin + '#/live?pair=XAUUSD&tf=15');
  await ready();
  await allFrames();
  assert.equal(await page.locator('#lt-symbol').textContent(), 'XAU/USD');
  assert.equal(await page.locator('#lt-results .lt-list>details').count(), 53);
  assert.match(
    await page.locator('[data-detail="method-volume-range"] summary b').textContent(),
    /Waiting/,
  );
  await page.waitForFunction(
    () =>
      document.querySelector('[data-detail="method-relative-strength"] summary b')?.textContent ===
      'Computed',
  );
  await page.waitForFunction(
    () => document.querySelector('#lt-price-label')?.textContent === 'Last broker quote',
    null,
    { timeout: 60000 },
  );
  const font = await page.evaluate(async () => {
    await document.fonts.ready;
    return [
      getComputedStyle(document.querySelector('#lt-instrument')).fontFamily,
      document.fonts.check('760 24px "Bricolage Grotesque"'),
      document.fonts.check('500 18px Inter'),
    ];
  });
  assert.match(font[0], /Bricolage/);
  assert.deepEqual(font.slice(1), [true, true]);
  console.log(
    'PASS gold quote, six independent native candle windows, same-source silver, 53 method records, local fonts',
  );
  if (!actual) {
    const tool = name => page.locator('[data-sv-act="'+name+'"]:visible').first();
    await tool('surface').click();
    await page.locator('.field-stage canvas').waitFor();
    await tool('density').click();
    assert.match(await page.locator('#sv-dialog-body').innerText(), /Deriv XAU\/USD/);
    assert.equal(await page.locator('[data-sv-act=section]').count(), 0);
    await page.locator('.sv-dialog [data-sv-act=candlesview]').click();
    await page.locator('.sv-plot').waitFor();
    console.log('PASS in-memory gold surface with no raw section export');
  }
  await anchorJourney(page,true,actual);
  await page.locator('.lt-inspect summary').click();
  const candle = page.locator('#lt-candle');
  await candle.focus(); await candle.press('Home');
  const firstDate = await page.locator('#lt-candle-date').textContent();
  await candle.press('ArrowRight');
  assert.notEqual(await page.locator('#lt-candle-date').textContent(),firstDate);
  assert.equal(await page.locator('#lt-candle-values dd').count(),4);
  await page.locator('.lt-inspect summary').click();
  await page.locator('.lt-shortcuts [data-live-study="rotation"]').click();
  assert.ok(page.url().includes('view=workspace&method=rotation'));
  assert.ok(await page.locator('#lt-method-dialog[open] tbody tr').count());
  if (!actual) {
    await page.reload(); await page.locator('#lt-method-dialog[open] tbody tr').first().waitFor();
    assert.equal(await page.locator('nav a[aria-current="page"]').textContent(),'Workspace');
  }
  await page.locator('#lt-method-close').click();
  await page.waitForFunction(()=>!document.querySelector('#lt-method-dialog')?.open);
  await page.locator('#lt-method-filter').fill('relative');
  assert.equal(await page.locator('.lt-list>details:visible').count(), 1);
  await page.locator('#lt-method-filter').fill('');
  await page.locator('#lt-evidence').click();
  await page.locator('#lt-method-dialog[open] tbody tr').first().waitFor();
  assert.match(await page.locator('#lt-method-content').textContent(), /Eligible paired windows/);
  await page.locator('#lt-method-close').click();
  await page.locator('#lt-card').click();
  const modal = page.locator('dialog.export-dialog');
  await page.waitForFunction(
    () => document.querySelector('.export-proof img')?.naturalWidth === 2160,
  );
  const png = page.waitForEvent('download');
  await modal.locator('[data-x-save]').click();
  const pngFile = join(proof, 'gold-setup-card.png');
  await (await png).saveAs(pngFile);
  assert.equal((await readFile(pngFile)).readUInt32BE(16), 2160);
  if (!actual) {
    // Reproduce a second choice between the preview close and its asynchronous popstate.
    await modal.evaluate((d) => {
      document.addEventListener('atlas-live-location', () => { window.goldBackReceived = true; }, { once: true });
      d.addEventListener('close', () => document.querySelector('#lt-replay').click(), { once: true });
    });
  }
  await modal.locator('[data-x-close]').click();
  if (!actual) {
    await page.waitForFunction(() => window.goldBackReceived);
    assert.equal(await page.locator('#lt-previous').isVisible(), true);
    assert.match(page.url(), /view=intelligence/);
    await page.locator('#lt-hide-replay').click();
    await page.locator('#lt-history').waitFor({ state: 'hidden' });
    console.log('PASS replay selection during asynchronous gold preview dismissal');
  }
  const file = page.waitForEvent('download');
  await page.locator('#lt-export').click();
  const payload = await readFile(await (await file).path());
  const recipe = JSON.parse(payload);
  assert.deepEqual(
    Object.keys(recipe).sort(),
    ['schema', 'engine', 'pair', 'minutes', 'cutoff'].sort(),
  );
  assert.equal(recipe.pair, 'XAUUSD');
  await page.locator('#lt-replay').click();
  await page.locator('#lt-previous').click();
  await ready();
  await page.waitForFunction(
    () => document.querySelector('#lt-status')?.textContent === 'Historical replay',
  );
  assert.ok(Number(new URLSearchParams(page.url().split('?')[1]).get('at')) < recipe.cutoff);
  await page.locator('.lt-feed-details summary').click();
  assert.equal(await page.locator('#lt-stream').innerText(), 'Quotes off during replay');
  await page.locator('.lt-feed-details summary').click();
  const earlier = Number(new URLSearchParams(page.url().split('?')[1]).get('at'));
  await allFrames();
  const times = await page
    .locator('#lt-frames tbody tr td:nth-child(5) time')
    .evaluateAll((nodes) => nodes.map((x) => Date.parse(x.dateTime)));
  assert.ok(times.every((t) => t <= earlier * 1000));
  if (!actual) {
    await page.locator('[data-frame="60"]').click();
    await ready();
    await allFrames();
    assert.equal(await page.locator('#lt-interval').inputValue(), '60');
    assert.equal(
      await page.locator('#lt-frames [aria-pressed="true"]').getAttribute('data-frame'),
      '60',
    );
    assert.ok(
      (await score()).includes(
        await page.locator('#lt-frames tr:has([data-frame="60"]) .lt-frame-anchor b').innerText(),
      ),
    );
    await page.locator('[data-action="settings"]').click();
    await page.locator('#overlay [data-action="import"]').click();
    await page
      .locator('#import-file')
      .setInputFiles({ name: 'setup.json', mimeType: 'application/json', buffer: payload });
    await page
      .locator('#import-form button[type="submit"], #import-form button.primary-btn')
      .click();
    await page.waitForURL(url => new URLSearchParams(url.hash.split('?')[1]).get('at') === String(recipe.cutoff) && new URLSearchParams(url.hash.split('?')[1]).get('tf') === '15');
    await ready();
    await allFrames();
    assert.equal(await page.locator('#lt-interval').inputValue(), '15');
    assert.ok(page.url().endsWith('at=' + recipe.cutoff));
    for (const width of [320, 375, 620, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'horizontal overflow ' + width,
      );
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('#nav-toggle').click();
    assert.ok(await page.locator('nav a[data-screen="sourcebook"]').isVisible());
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#nav-toggle').getAttribute('aria-expanded'),'false');
    await page.locator('#lt-map-expand').click();
    assert.ok(await page.locator('#lt-frames tbody tr').first().locator('td').nth(1).isVisible());
    await page.locator('#lt-map-expand').click();
    assert.equal(await page.locator('#lt-frames tbody tr').first().locator('td').nth(1).isVisible(),false);
    await page.evaluate(()=>window.scrollTo(0,0));
    const chart = await page.locator('#lt-chart').boundingBox();
    assert.ok(chart && chart.y < 450, 'Mobile chart should start in the first viewport');
    console.log('Mobile chart starts at ' + Math.round(chart.y) + ' CSS px on a 390 px screen');
    await page.screenshot({ path: join(proof, 'gold-mobile-fixture.png') });
    await page.locator('.lt-matrix').screenshot({path: join(proof, 'map-mobile-fixture.png')});
    await page.setViewportSize({ width: 1440, height: 980 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: join(proof, 'gold-desktop-fixture.png') });
    await page.locator('.lt-matrix').screenshot({path: join(proof, 'map-desktop-fixture.png')});
    // Evaluate the accessibility engine inside the test runner's existing evaluation context.
    const axe = await readFile('node_modules/axe-core/axe.min.js', 'utf8');
    await page.evaluate(axe);
    const violations = await page.evaluate(async () =>
      (
        await window.axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] },
        })
      ).violations.map((v) => v.id),
    );
    assert.deepEqual(violations, []);
    faults.add(900);
    await page.locator('#lt-now').click();
    await page.waitForFunction(
      () => document.querySelector('#lt-status')?.textContent === 'Feed unavailable',
    );
    assert.equal(await page.locator('#lt-card').isDisabled(), true);
    faults.clear();
    await page.locator('#lt-retry').click();
    await ready();
    console.log(
      'PASS setup file import, frame switching, responsive layouts, accessibility, feed failure and retry',
    );
  }
  if (actual) {
    const noon = new Date();
    noon.setUTCHours(12,0,0,0);
    noon.setUTCDate(noon.getUTCDate() - noon.getUTCDay());
    if (noon.getTime() >= Date.now()) noon.setUTCDate(noon.getUTCDate()-7);
    const cutoff = noon.getTime()/1000;
    await page.goto(origin + '#/live?pair=XAUUSD&tf=1&at=' + cutoff);
    await page.waitForFunction(() => document.querySelector('#lt-interval')?.value === '1' && document.querySelector('#lt-status')?.textContent === 'Historical replay');
    await ready(); await allFrames();
    const lastClosed = await page.locator('#lt-frames tr:has([data-frame="1"]) td:nth-child(5) time').getAttribute('datetime');
    const lag = noon.getTime() - Date.parse(lastClosed);
    assert.ok(lag >= 12*3600000 && lag <= 7*86400000);
    console.log('PASS actual Sunday gold replay uses earlier closed native candles');
  }
  const persistent = await page.evaluate(async () => {
    const dbs = await indexedDB.databases(),
      items = [];
    for (const info of dbs) {
      const db = await new Promise((resolve, reject) => {
        const q = indexedDB.open(info.name);
        q.onsuccess = () => resolve(q.result);
        q.onerror = reject;
      });
      for (const name of db.objectStoreNames) {
        const result = await new Promise((resolve, reject) => {
          const q = db.transaction(name).objectStore(name).getAll();
          q.onsuccess = () => resolve(q.result);
          q.onerror = reject;
        });
        items.push(JSON.stringify(result));
      }
      db.close();
    }
    return items.some((text) => /Deriv OTC|frxXAUUSD|frxXAGUSD|Deriv XAU|Deriv XAG/.test(text));
  });
  assert.equal(persistent, false);
  assert.deepEqual(errors, []);
  assert.deepEqual(await page.evaluate(() => window.policyErrors), []);
  assert.deepEqual([...sockets], ['wss://api.derivws.com/trading/v1/options/ws/public']);
  console.log(
    'PASS historical replay cutoffs in every frame, full calculations, PNG card, source-free JSON and memory-only broker data',
  );
} finally {
  await browser.close();
  await new Promise((r) => server.close(r));
}
