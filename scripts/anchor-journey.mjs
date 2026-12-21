import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
export async function anchorJourney(page, metal, actual = false) {
  const waitKind = (manual) =>
    page.waitForFunction(
      (want) =>
        document.querySelector('#lt-summary-kind')?.textContent?.startsWith('Manual') === want &&
        document.querySelector('.lt-desk')?.getAttribute('aria-busy') === 'false',
      manual,
    );
  const file = async (selector) => {
    const download = page.waitForEvent('download');
    await page.locator(selector).click();
    return JSON.parse(await readFile(await (await download).path(), 'utf8'));
  };
  const ready = () => page.locator('#lt-results .lt-ledger').waitFor();
  await ready();
  assert.ok((await page.locator('#lt-brief').textContent()).includes('Since the last close'));
  await page.locator('#lt-choose-anchor').click();
  const picker = page.locator('#lt-pick-candle');
  const options = await picker.locator('option').evaluateAll((xs) => xs.map((x) => x.value));
  assert.ok(options.length > 36);
  const time = options[Math.min(options.length - 2, 74)];
  await picker.selectOption(time);
  await page.locator('#lt-pick-field').selectOption('high');
  assert.equal(await page.locator('#lt-pick-sign').inputValue(), '-1');
  await page.locator('#lt-manual-apply').click();
  await waitKind(true);
  if (actual && !metal && process.env.CYPHR_QA_PROOF) {
    await page.locator('#lt-choose-anchor').click();
    await page.evaluate(async () => {
      await document.fonts.ready;
      window.scrollTo(0, 0);
    });
    await page.screenshot({
      path: join(process.env.CYPHR_QA_PROOF, 'verified-manual-anchor.png'),
      animations: 'disabled',
    });
    await page.locator('#lt-editor-close').click();
  }
  const manual = await file('#lt-export');
  const chosen = metal ? manual.manual : manual.report.options.manual;
  assert.equal(chosen.time, Date.parse(time) / 1000);
  assert.equal(chosen.field, 'high');
  assert.equal(await page.locator('#lt-known-label').textContent(), 'Candle closed');
  if (!actual) {
    const first = await page.locator('#lt-interval').inputValue(),
      other = first === '60' ? '5' : '60';
    await page.locator('#lt-interval').selectOption(other);
    await ready();
    await waitKind(false);
    await page.locator('#lt-interval').selectOption(first);
    await ready();
    await waitKind(true);
    await page.reload();
    await ready();
    await waitKind(true);
    await page.locator('#lt-choose-anchor').click();
    assert.equal(await picker.inputValue(), time);
    await page.locator('#lt-editor-close').click();
    await page.locator('#lt-anchor-history summary').click();
    await page.locator('[data-history-candle]').first().click();
    assert.equal(await page.locator('#lt-inspect').getAttribute('open'), '');
    await page.locator('#lt-anchor-history summary').click();
    for (const key of ['calendar', 'scales', 'zones']) {
      const panel = page.locator('[data-market-tool="' + key + '"]');
      await panel.locator('summary').first().click();
      if (key === 'calendar') {
        await page.locator('#lt-calendar-basis').selectOption('days');
        assert.equal(await panel.locator('tbody tr').count(), 6);
      }
      if (key === 'scales') {
        await page.locator('#lt-custom-scale').fill('0.007');
        assert.equal(
          await panel.locator('tbody tr').last().locator('td').first().textContent(),
          '0.007',
        );
      }
      if (key === 'zones') {
        await panel.locator('.lt-zone summary').first().click();
        await panel.locator('.lt-zone li').first().waitFor();
      }
      await panel.locator('summary').first().click();
    }
    await page.locator('#lt-blind-start').click();
    const d = page.locator('dialog.lt-blind[open]');
    await d.waitFor();
    assert.equal(await d.locator('.lt-blind-review').count(), 0);
    await d.locator('#lt-blind-horizon').fill('2');
    await d.locator('[data-blind="lock"]').click();
    const at = await d.locator('.lt-blind-asof b').textContent();
    await d.locator('[data-blind="next"]').click();
    assert.notEqual(await d.locator('.lt-blind-asof b').textContent(), at);
    await d.locator('[data-blind="finish"]').click();
    const review = await file('dialog.lt-blind[open] [data-blind="save"]');
    if (metal) {
      assert.equal(review.schema, 'cyphr.blind-replay/1');
      assert.deepEqual(Object.keys(review).sort(), ['decision', 'outcome', 'schema']);
    } else {
      assert.equal(review.schema, 'cyphr.market-review/1');
      assert.equal(review.horizon, 2);
    }
    await d.locator('[data-blind="close"]').click();
    await page.locator('[data-action="settings"]').click();
    await page.locator('#overlay [data-action="import"]').click();
    await page.locator('#import-file').setInputFiles({
      name: 'review.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(review)),
    });
    await page.locator('#import-form .primary-btn').click();
    await d.waitFor();
    if (metal) {
      assert.equal(await d.locator('.lt-blind-review').count(), 0);
    } else {
      assert.ok(await d.locator('[data-blind="save"]').isVisible());
    }
    await d.locator('[data-blind="close"]').click();
    if (metal) {
      await page.locator('#lt-now').click();
      await ready();
      await waitKind(true);
    }
  }
  await page.locator('#lt-auto-anchor').click();
  await waitKind(false);
  assert.equal(await page.locator('#lt-auto-anchor').isVisible(), false);
  if (!actual && !metal) {
    await page.evaluate(() => {
      const Original = window.Worker;
      window.atlasTestOriginalWorker = Original;
      window.Worker = class extends Original {
        constructor(url, options) {
          if (String(url).includes('live.worker')) throw Error('Worker unavailable in this test');
          super(url, options);
        }
      };
    });
    await page.locator('#lt-choose-anchor').click();
    await page.locator('#lt-manual-apply').click();
    await waitKind(true);
    await page.locator('#lt-auto-anchor').click();
    await waitKind(false);
    await page.evaluate(() => {
      window.Worker = window.atlasTestOriginalWorker;
      delete window.atlasTestOriginalWorker;
    });
    console.log('PASS automatic and manual analysis recover when the market worker cannot start');
  }
  if ((await page.locator('#lt-inspect').getAttribute('open')) !== null)
    await page.locator('#lt-inspect summary').click();
  await page.evaluate(() => scrollTo(0, 0));
  console.log(
    'PASS manual candle selection, timestamp provenance, automatic restoration' +
      (actual
        ? ' on venue history'
        : ' across reload, intervals, three research tools, blind review and reimport'),
  );
}
