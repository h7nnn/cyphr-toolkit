import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { chromium } from 'playwright-core';
import { releaseServer } from './serve.mjs';

const server = await releaseServer(resolve('dist'));
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const base = 'http://127.0.0.1:' + server.address().port + '/#/meridian';
const out = resolve(process.env.MERIDIAN_PROOF || 'proof/meridian');
await mkdir(out, { recursive: true });
const chromiumPath = process.env.CHROMIUM_PATH || '/usr/bin/chromium';
const browser = await chromium.launch({ executablePath: chromiumPath, args: ['--disable-dev-shm-usage'] });
const problems = [];
const option = (flag) => `button[data-sv-act="${flag}"]`;
const sizes = [
  [1920, 1080],
  [1440, 900],
  [1024, 768],
  [390, 844],
  [360, 740],
];
async function visit(width, height, fallback = false) {
  const mobile = width < 600;
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: mobile ? 2 : 1,
    hasTouch: mobile,
    serviceWorkers: 'block',
    reducedMotion: width === 1024 || fallback ? 'reduce' : 'no-preference',
  });
  const $ = (s) => page.locator(s);
  page.on('pageerror', (e) => problems.push(e.message));
  if (fallback)
    await page.addInitScript(() => {
      const context = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === 'webgl2' ? null : context.call(this, type, ...args);
      };
    });
  await page.goto(base);
  await $(fallback ? '#field[data-mode=plan] #rf-flat' : '#field[data-mode=relief] #rf-gl').waitFor({
    state: 'visible',
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(660);
  const snap = (name) => page.screenshot({ path: join(out, name + '.png'), animations: 'disabled' });
  const current = () => $('.sv-result button').textContent();
  const click = (key) => $(option(key)).first().click();
  assert.equal(await current(), '69,169.00');
  const checks = await page.evaluate(() => {
    const rect = (s) => document.querySelector(s).getBoundingClientRect();
    const title = rect('.rf-study-name'),
      action = rect('.md-chart-link'),
      amount = rect('.rf-level'),
      quote = rect('#sv-last strong'),
      tools = rect('#field .sv-strip button:last-child');
    return {
      fits:
        document.documentElement.scrollWidth <= innerWidth + 1 &&
        title.right <= innerWidth &&
        action.right <= innerWidth &&
        quote.right <= innerWidth &&
        tools.right <= innerWidth &&
        tools.bottom <= innerHeight + 1,
      chartAccess: action.bottom <= innerHeight + 1,
      noOverlap: amount.right <= action.left + 1 || amount.bottom <= action.top + 1,
      strip: document.querySelectorAll('.sv-strip button').length,
    };
  });
  assert.deepEqual(
    checks,
    { fits: true, chartAccess: true, noOverlap: true, strip: 7 },
    width + ' px / ' + JSON.stringify(checks),
  );
  assert.equal(await $('.rf-level').textContent(), '69,169.00');
  await snap(fallback ? 'Plan-relief' : 'Meridian-' + width);
  if (!fallback) {
    assert.equal(await $('#rf-gl').evaluate((c) => c.getContext('webgl2').getError()), 0);
    const candle = await $('#rf-range').inputValue();
    if (width === 390) {
      const { x, y, width: w, height: h } = await $('#rf-scene').boundingBox();
      const finger = await page.context().newCDPSession(page);
      for (const [type, fraction] of [
        ['touchStart', 0.27],
        ['touchMove', 0.43],
        ['touchMove', 0.55],
      ]) {
        await finger.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: [{ x: x + w * fraction, y: y + h * 0.6 }],
        });
      }
      await $('.rf-spot').waitFor({ state: 'visible' });
      await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await $('.rf-spot').waitFor({ state: 'hidden' });
      assert.equal(await $('#rf-range').inputValue(), candle);
      await page.touchscreen.tap(x + w * 0.35, y + h * 0.66);
      // Chromium can dispatch the compatibility click after the touch command resolves.
      // Require the rewind to reach both controls before testing the reset.
      await page.waitForFunction(
        (before) => {
          const value = document.querySelector('#rf-range').value;
          return +value < +before && value === document.querySelector('#sv-range').value;
        }, candle, { timeout: 5000 },
      );
      assert.ok(+(await $('#rf-range').inputValue()) < +candle);
      await $('[data-rf=latest]').click();
      assert.equal(await $('#rf-range').inputValue(), candle);
      await click('tool-2');
      assert.match(await $('.rf-measured').getAttribute('d'), /V/);
      await click('tool-6');
      assert.equal(await $('.rf-measured').count(), 0);
      await click('tool-3');
    }
    await $('#rf-range').focus();
    await page.keyboard.press('ArrowLeft');
    await page.waitForFunction(
      (n) => document.querySelector('#sv-range').value === String(+n - 1),
      candle,
    );
    await $('[data-rf=next]').click();
    assert.equal(await $('#rf-range').inputValue(), candle);
    await $('.rf-level').click();
    await $('#sv-dialog-body .sv-proof').first().waitFor();
    await page.keyboard.press('Escape');
  }
  await $('.rf-switch [data-rf=dial]').click();
  await page.waitForFunction(
    () => Math.abs(document.querySelector('#md-home').getBoundingClientRect().top) < 2,
  );
  if (fallback) {
    assert.equal(await $('.md-explode').isVisible(), false);
    await snap('Plan-view');
    await click('more');
    assert.equal(await current(), '69,696.00');
    await click('less');
    await click('tool-2');
    await click('edit');
    await $('#sv-edit [name=days]').fill('15');
    await $('#sv-edit button[type=submit]').click();
    await click('more');
    assert.match(await $('.sv-adjust b').textContent(), /21d/);
    await page.close();
    console.log('PASS no WebGL, reduced motion, custom day intervals');
    return;
  }
  await $('.md-assembly.is-three').waitFor({ state: 'visible' });
  await $('#md-metal[data-phase="assembled"]').waitFor();
  await page.waitForTimeout(450);
  await snap('Instrument-' + width);
  if ([1440, 390, 1024].includes(width)) {
    await click('explode');
    await $('#md-metal[data-phase="expanded"]').waitFor();
    assert.equal(await $('.md-explode').getAttribute('aria-pressed'), 'true');
    await snap('Cutaway-' + width);
    await click('explode');
    await $('#md-metal[data-phase="assembled"]').waitFor();
    assert.equal(await current(), '69,169.00');
  }
  if (width === 390) {
    const rect = await $('.sv-picture').boundingBox();
    const cdp = await page.context().newCDPSession(page);
    for (const [type, dx] of [
      ['touchStart', 0],
      ['touchMove', 36],
      ['touchEnd', 0],
    ]) {
      await cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints:
          type === 'touchEnd' ? [] : [{ x: rect.x + rect.width / 2 + dx, y: rect.y + rect.height / 2 }],
      });
    }
    await page.waitForFunction(
      () => document.querySelector('.sv-result button').textContent === '69,696.00',
    );
    await click('less');
    assert.equal(await current(), '69,169.00');
  }
  await click('chart');
  await page.waitForFunction(
    () =>
      document.activeElement?.id === 'md-market' &&
      document.querySelector('#lt-chart').getBoundingClientRect().top < 450,
  );
  await page.waitForTimeout(420);
  await snap('Candles-' + width);
  await click('contours');
  assert.ok((await $('.sv-plot [data-window]').count()) === 48);
  assert.ok((await $('.sv-plot .volume').count()) > 0);
  await snap('Contours-' + width);
  const next = $('.md-ledger-adjust ' + option('more'));
  await next.focus();
  await page.keyboard.press('Enter');
  assert.equal(await current(), '69,696.00');
  assert.ok(await next.evaluate((n) => n === document.activeElement));
  await click('home');
  await page.waitForFunction(() => scrollY < 2);
  assert.equal(await current(), '69,696.00');
  console.log(
    'PASS',
    width,
    '×',
    height,
    'WebGL 2 relief, replay, dial, chart, contours, volume, keyboard return',
    width === 390 ? 'and touch swipe' : '',
  );
  await page.close();
}
try {
  for (const [w, h] of sizes) await visit(w, h);
  await visit(390, 844, true);
  assert.deepEqual(problems, []);
} finally {
  await browser.close();
  server.close();
}
