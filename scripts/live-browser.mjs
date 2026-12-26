import assert from 'node:assert/strict';
import {anchorJourney} from './anchor-journey.mjs';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { chromium } from 'playwright-core';
import { releaseServer } from './serve.mjs';

const proof = resolve(process.env.CYPHR_QA_PROOF || 'proof');
await mkdir(proof, { recursive: true });
const host = await releaseServer(resolve(process.env.CYPHR_QA_ROOT || 'dist'));
await new Promise((r) => host.listen(0, '127.0.0.1', r));
const origin = 'http://127.0.0.1:' + host.address().port + '/';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const actual = process.env.CYPHR_LIVE_NETWORK === '1';
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 980 },
  acceptDownloads: true,
  serviceWorkers: actual ? 'allow' : 'block',
});
const errs = [],
  violations = [],
  external = new Set(),
  checks = [];
const pass = (s) => {
  checks.push(s);
  console.log('PASS ' + s);
};
const faults = new Map();
const freshBars = (pair, interval) => {
  const step = interval * 60,
    end = Math.floor(Date.now() / 1000 / step) * step - (faults.get(pair) === 'old' ? step * 5 : 0);
  const fx = !['XBTUSD', 'ETHUSD', 'SOLUSD'].includes(pair),
    JPY = pair === 'USDJPY';
  const price = (i) =>
    (fx ? (JPY ? 157 : 1.12) : 57000) +
    (Math.sin(i * 0.52) + i / 1000) * (fx ? (JPY ? 0.9 : 0.002) : 500);
  const round = (v) => v.toFixed(fx ? (JPY ? 3 : 5) : 1),
    rows = [];
  for (let i = 0; i <= 192; i++) {
    const o = price(Math.max(0, i - 1)),
      c = price(i),
      pad = fx ? (JPY ? 0.01 : 0.00005) : 1;
    rows.push([
      end - (192 - i) * step,
      round(o),
      round(Math.max(o, c) + pad),
      round(Math.min(o, c) - pad),
      round(c),
      round(c),
      '5.2',
      6,
    ]);
  }
  return { error: [], result: { [pair]: rows, last: end } };
};
try {
  await ctx.addInitScript(() => {
    window.liveViolations = [];
    addEventListener('securitypolicyviolation', (e) =>
      window.liveViolations.push(e.effectiveDirective),
    );
  });
  if (!actual) {
    await ctx.route('https://api.kraken.com/0/public/OHLC?*', async (route) => {
      const u = new URL(route.request().url()),
        pair = u.searchParams.get('pair');
      if (faults.get(pair) === 'down') return route.abort();
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify(freshBars(pair, Number(u.searchParams.get('interval')))),
      });
    });
    await ctx.routeWebSocket('wss://ws.kraken.com/v2', (ws) => {
      ws.onMessage((raw) => {
        const { params } = JSON.parse(raw);
        assert.equal(params.channel, 'trade');
        assert.equal(params.symbol.length, 1);
        const symbol = params.symbol[0];
        ws.send(JSON.stringify({ method: 'subscribe', success: true }));
        ws.send(
          JSON.stringify({
            channel: 'trade',
            type: 'update',
            data: [
              {
                symbol,
                price: symbol === 'BTC/USD' ? 57432.1 : 1.13145,
                timestamp: new Date().toISOString(),
              },
            ],
          }),
        );
      });
    });
  }
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol === 'https:') external.add(u.hostname);
  });
  p.setDefaultTimeout(20000);
  await p.goto(origin + '#/live');
  const ready = () => p.locator('#lt-results .lt-ledger').waitFor({ timeout: 30000 });
  const full = () =>
    p.waitForFunction(
      () =>
        document.querySelector('#lt-results [data-detail="method-relative-strength"]>summary>b')
          ?.textContent === 'Computed',
      undefined,
      { timeout: 30000 },
    );
  const state = (s) =>
    p.waitForFunction((s) => document.querySelector('#lt-status')?.textContent === s, s);
  const change = (id, value) => p.locator('#' + id).selectOption(value);
  const selection = async (pair) => {
    await change('lt-market', pair);
    await ready();
    await full();
  };
  await ready();
  await full();
  assert.equal(await p.locator('.lt-list>details').count(), 53);
  assert.match(await p.locator('#lt-chart figcaption').innerText(), /closed candles/);
  assert.ok(await p.locator('.lt-anchor-price').textContent());
  pass('Live route opens the live desk and computes 53 method records with its benchmark');
  if (!actual) {
    const sevenButton = (action) => p.locator('button[data-sv-act="' + action + '"]').first();
    await sevenButton('surface').click();
    await p.locator('.field-stage canvas').waitFor();
    await sevenButton('density').click();
    assert.match(await p.locator('#sv-dialog-body').innerText(), /Kraken BTC\/USD/);
    assert.equal(await p.locator('[data-sv-act=section]').count(), 1);
    await sevenButton('dismiss').click();
    await sevenButton('prev').click();
    assert.equal(await p.locator('#sv-status').textContent(), 'Replay');
    await sevenButton('watch').click();
    assert.equal(await p.locator('#sv-watch').count(), 0);
    await sevenButton('dismiss').click();
    await sevenButton('latest').click();
    await sevenButton('watch').click();
    await p.locator('#sv-watch input').fill('57000');
    await p.locator('#sv-watch button').click();
    assert.match(await p.locator('.sv-saved').innerText(), /57000/);
    await sevenButton('unwatch-0').click();
    assert.equal(await p.locator('.sv-saved').count(), 0);
    await sevenButton('dismiss').click();
    await change('sv-market','ETHUSD');
    await ready(); await full();
    assert.equal(await p.locator('#sv-pair').textContent(),'ETH/USD');
    await sevenButton('tf-60').click();
    await ready(); await full();
    assert.equal(await p.locator('#lt-interval').inputValue(),'60');
    await sevenButton('tf-15').click();
    await ready(); await full();
    await change('sv-market','XBTUSD');
    await ready(); await full();
    await p.locator('.field-stage canvas').waitFor();
    await sevenButton('candlesview').click();
    await p.locator('.sv-plot').waitFor();
    pass('Linked chart market and interval controls, replay status and Kraken watches');
  }
  await anchorJourney(p,false,actual);
  if (actual) {
    for (const pair of ['XBTUSD', 'EURUSD']) {
      if (pair !== 'XBTUSD') await selection(pair);
      await p.waitForFunction(() => document.querySelectorAll('#lt-frames tbody td:nth-child(3) time').length === 6, null, {timeout: 90000});
      await p.waitForFunction(
        () => document.querySelector('#lt-stream')?.textContent?.includes('Subscribed'),
        undefined,
        { timeout: 20000 },
      );
      await p.waitForFunction(
        () => document.querySelector('#lt-price-label')?.textContent === 'Last venue trade',
        undefined,
        { timeout: 20000 },
      );
      console.log(
        pair,
        await p.locator('#lt-quote-utc').innerText(),
        await p.locator('.lt-section-head p').first().innerText(),
        await p.locator('#lt-status').innerText(),
      );
    }
    pass('Browser received six native Kraken timeframes and WebSocket trades for BTC/USD and EUR/USD');
    await p.locator('#lt-card').click();
    await p.waitForFunction(()=>document.querySelector('.export-proof img')?.naturalWidth===2160 && !document.querySelector('[data-x-save]').disabled);
    const capture=p.waitForEvent('download');await p.locator('dialog.export-dialog [data-x-save]').click();
    const venueCard=await capture;await venueCard.saveAs(join(proof,'verified-EURUSD-card.png'));
    await p.locator('dialog.export-dialog [data-x-close]').click();
    await p.evaluate(async () => {await document.fonts.ready; window.scrollTo(0,0);});
    await p.screenshot({path:join(proof,'verified-market-desk.png'),animations:'disabled'});
    await p.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    await ctx.setOffline(true);
    await p.reload();
    await state('Offline');
    await ready();
    await full();
    assert.equal(await p.locator('#lt-symbol').innerText(), 'EUR/USD');
    pass('Installed app shell and verified venue data reopen together offline');
  } else {
    await state('Candles current');
    await p.waitForFunction(() => document.querySelector('#lt-quote')?.textContent === '57,432.1');
    await p.locator('.lt-guide summary').click();
    assert.equal(await p.locator('.lt-guide li').count(), 3);
    await p.locator('.lt-guide summary').click();
    assert.equal(await p.locator('.lt-shortcuts [data-live-study]').count(), 3);
    await p.locator('#lt-card').click();
    const card = p.locator('dialog.export-dialog');
    const pixelWidth = (width) =>
      p.waitForFunction((w) => {
        const im = document.querySelector('.export-proof img');
        return (
          im?.complete &&
          im.naturalWidth === w &&
          !document.querySelector('[data-x-save]')?.disabled
        );
      }, width);
    await pixelWidth(2160);
    const sqDownload = p.waitForEvent('download');
    await card.locator('[data-x-save]').click();
    const sq = await sqDownload;
    await sq.saveAs(join(proof, 'live-card-square.png'));
    const png = await readFile(await sq.path());
    assert.equal(png.readUInt32BE(16), 2160);
    assert.equal(png.readUInt32BE(20), 2160);
    await p.pdf({
      path: join(proof, 'live-card-square.pdf'),
      preferCSSPageSize: true,
      printBackground: true,
    });
    await card.locator('select').selectOption('landscape');
    await pixelWidth(3840);
    await card.locator('[data-x-close]').click();
    assert.equal(await p.locator('#lt-card').evaluate((el) => el === document.activeElement), true);
    pass(
      'Beginner guide and shortcuts are available; square PNG, print and landscape previews use the frozen report',
    );
    const getExport = async () => {
      const pending = p.waitForEvent('download');
      await p.locator('#lt-export').click();
      const d = await pending;
      return JSON.parse(await readFile(await d.path(), 'utf8'));
    };
    const r = await getExport();
    assert.equal(r.dataset.bars.length, 192);
    assert.equal(r.reference.symbol, 'ETH/USD');
    assert.equal(
      r.report.cutoff,
      new Date(Date.parse(r.dataset.bars.at(-1).timestamp) + 15 * 60000).toISOString(),
    );
    pass('Trade price stays separate from the closed-candle export and benchmark');
    await p.locator('#lt-pause').click();
    await state('Paused');
    await p.reload();
    await state('Paused');
    await ready();
    assert.equal((await getExport()).dataset.checksum, r.dataset.checksum);
    await p.locator('#lt-pause').click();
    await state('Candles current');
    pass('Paused state and the checked tape survive a reload');
    await selection('EURUSD');
    assert.equal((await getExport()).reference.symbol, 'GBP/USD');
    for (const width of [320, 390, 768, 851, 1024, 1440]) {
      await p.setViewportSize({ width, height: 900 });
      assert.ok(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'Overflow on ' + width,
      );
    }
    await p.screenshot({ path: join(proof, 'live-desktop.png') });
    await p.setViewportSize({ width: 390, height: 844 });
    await p.screenshot({ path: join(proof, 'live-mobile.png') });
    await p.setViewportSize({ width: 1440, height: 980 });
    const axe = await readFile('node_modules/axe-core/axe.min.js', 'utf8');
    await p.evaluate(axe);
    const ax = await p.evaluate(async () => {
      const x = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] });
      return x.violations.map((v) => [v.id, v.nodes[0]?.target]);
    });
    assert.deepEqual(ax, []);
    pass('Market selection, FX precision, six responsive widths and accessibility checks');
    const fx = await getExport();
    const nav = (id) => p.locator('nav [data-screen="' + id + '"]').click();
    await nav('methods');
    await p
      .locator(
        '.dir-row[data-method="relative-strength"],.dir-row [data-method="relative-strength"]',
      )
      .first()
      .click();
    await p.waitForFunction(
      () =>
        document.querySelector('main[data-page=workspace]') &&
        document.querySelector('.data-tag')?.textContent?.includes('Kraken'),
    );
    assert.match(await p.locator('.result-ledger').innerText(), /GBP[/]USD|EUR[/]USD|Common UTC/);
    await nav('live');
    await ready();
    await full();
    await p.locator('#lt-replay').click();
    await p.waitForFunction(
      () => document.querySelector('#asof-status')?.textContent === 'Bar 192 of 192',
    );
    assert.match(await p.locator('#figure-dataset').innerText(), /EUR[/]USD/);
    pass('Method directory and replay use the selected venue snapshot');
    await p.locator('#asof-slider').evaluate((el) => {
      el.value = '80';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.waitForFunction(
      () => document.querySelector('#asof-status')?.textContent === 'Bar 80 of 192',
    );
    await p.locator('#observation-participation summary').click();
    await p.locator('#observation-participation [data-save-finding]').click();
    await p.waitForFunction(
      () => document.querySelector('main h1')?.textContent === 'Volume and range',
    );
    await nav('plate');
    const frozenFile = p.waitForEvent('download');
    await p.locator('[data-action="json"]').click();
    const frozen = JSON.parse(await readFile(await (await frozenFile).path(), 'utf8'));
    assert.equal(frozen.dataset.bars.length, 80);
    assert.equal(frozen.study.marketRecord.symbol, 'EUR/USD');
    assert.equal(
      frozen.study.marketRecord.cutoff,
      new Date(Date.parse(frozen.dataset.bars[79].timestamp) + 15 * 60000).toISOString(),
    );
    await nav('evidence');
    await p.locator('.ev-value').waitFor();
    assert.equal(await p.locator('select[data-ev="mode"]').inputValue(), 'local');
    pass('Saving an earlier replay recomputes its anchor and opens evidence on those market bars');
    const experiment = async () => {
      const download = p.waitForEvent('download');
      await p.locator('[data-ev="save"]').click();
      return JSON.parse(await readFile(await (await download).path(), 'utf8'));
    };
    const localExperiment = await experiment();
    const modes = p.locator('[data-ev="mode"]');
    await modes.selectOption('tie');
    await p.locator('.ev-state').filter({hasText:'Tied synthetic replay ready'}).waitFor({state:'attached'});
    await modes.selectOption('local');
    await p.locator('.ev-state').filter({hasText:'Active dataset ready'}).waitFor({state:'attached'});
    assert.equal((await experiment()).manifestChecksum,localExperiment.manifestChecksum);
    await modes.selectOption('reversed');
    await p.locator('.ev-state').filter({hasText:'Synthetic matched replay ready'}).waitFor({state:'attached'});
    await nav('plate');
    const fileWithEvidence = p.waitForEvent('download');
    await p.locator('[data-action="json"]').click();
    const savedStudy = JSON.parse(await readFile(await (await fileWithEvidence).path(),'utf8'));
    assert.equal(savedStudy.evidence?.manifestChecksum,localExperiment.manifestChecksum);
    assert.equal(savedStudy.evidence?.dataset.id,savedStudy.dataset.id);
    pass('Switching between examples and active evidence preserves the study and its export');

    await nav('live');
    await ready();
    await full();
    await ctx.setOffline(true);
    await state('Offline');
    assert.equal((await getExport()).dataset.checksum, fx.dataset.checksum);
    await ctx.setOffline(false);
    await state('Candles current');
    faults.set('USDJPY', 'old');
    await selection('USDJPY');
    await state('Delayed candles');
    faults.set('USDCAD', 'down');
    await change('lt-market', 'USDCAD');
    await state('Feed unavailable');
    assert.equal(await p.locator('#lt-results .lt-ledger').count(), 0);
    assert.equal(await p.locator('#lt-export').isDisabled(), true);
    faults.delete('USDCAD');
    await p.locator('#lt-retry').click();
    await ready();
    await full();
    await state('Candles current');
    await change('lt-interval', '5');
    await ready();
    await full();
    assert.equal((await getExport()).intervalMinutes, 5);
    pass('Offline, stale, failed, retried and interval-switch states retain correct provenance');
    await selectRace();
    async function selectRace() {
      await change('lt-market', 'XBTUSD');
      await change('lt-market', 'AUDUSD');
      await ready();
      await full();
      assert.equal((await getExport()).dataset.symbol, 'AUD/USD');
    }
    pass('Fast changes cannot show a prior market under the new symbol');
  }
  violations.push(...(await p.evaluate(() => window.liveViolations)));
  assert.deepEqual(errs, []);
  assert.deepEqual(violations, []);
  assert.deepEqual([...external], ['api.kraken.com']);
  pass('Release policy permits the selected venue feed without browser errors');
} finally {
  await browser.close();
  await new Promise((r) => host.close(r));
}
