import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';

import { chromium } from 'playwright-core';
import { releaseServer } from './serve.mjs';
const host = await releaseServer(resolve('dist'));
await new Promise((r) => host.listen(0, '127.0.0.1', r));
const url = 'http://127.0.0.1:' + host.address().port + '/';
const proof = resolve(process.env.CYPHR_QA_PROOF || 'proof/core-seven');
await mkdir(proof, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--disable-dev-shm-usage'],
});
const viewport = { width: 1600, height: 1000 };
const ctx = await browser.newContext({
  viewport,
  deviceScaleFactor: 2,
  acceptDownloads: true,
  serviceWorkers: 'block',
});
const page = await ctx.newPage();
const errors = [],
  remote = [];
ctx.on('request', (r) => {
  if (/^https?:/.test(r.url()) && !r.url().startsWith(url)) remote.push(r.url());
});
ctx.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)));
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 180));
});
page.setDefaultTimeout(15000);
const $ = (s) => page.locator(s);
const click = (act) =>
  $('button[data-sv-act="' + act + '"]:visible')
    .first()
    .click();
const close = async () => {
  await page.keyboard.press('Escape');
  await $('dialog.sv-dialog').waitFor({ state: 'hidden' });
};
const snap = async (name) => {
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.fonts.ready);
  if (/^(?:0[1-7]|11)-/.test(name)) {
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.waitForTimeout(1250);
  } else {
    await page.waitForTimeout(270);
  }
  await page.screenshot({ path: join(proof, name + '.png'), animations: 'disabled' });
};
const value = () => $('.sv-result button').innerText();
const fits = async (label) => {
  const report = await page.evaluate(() => {
    const a = document.documentElement,
      b = document.querySelector('.sv-dialog[open] #sv-dialog-body');
    return [a.scrollWidth - a.clientWidth, b ? b.scrollWidth - b.clientWidth : 0];
  });
  assert.ok(Math.max(...report) < 2, label + ' overflow ' + report);
};
const submit = async (id) => $('#sv-' + id + ' [type=submit]').click();
const openDemo = async () => {
  await page.goto(url + '#/demo');
  await $('.sv-plot').waitFor();
  await page.evaluate(() => document.fonts.ready);
};
try {
  await openDemo();
  assert.equal(await value(), '69,169.00');
  const tools = [
    'Golden Node',
    'Vibration',
    'Reversal',
    'Square of 9',
    'Gann Angles',
    'Fan Box',
    'Numerology',
  ];
  for (const [i, label] of tools.entries()) {
    await click('tool-' + i);
    assert.equal(await $('.sv-guide-name h2').textContent(), label);
    await fits(label);
    await snap('0' + (i + 1) + '-' + label.replaceAll(' ', '-'));
    await $('.sv-guide-actions [data-sv-act=table]').click();
    assert.ok(await $('#sv-dialog-body tbody tr').count());
    if (i === 2)
      for (let set = 0; set < 6; set++) {
        await click('set-' + set);
        assert.ok(await $('#sv-dialog-body tbody tr').count());
      }
    if (i === 6) {
      await click('names');
      await $('#sv-names-input').fill('BTC,ETH\nCYPHR');
      await submit('names');
      assert.equal(await $('#sv-name-results tbody tr').count(), 3);
      const file = page.waitForEvent('download');
      await click('namescsv');
      assert.match(await readFile(await (await file).path(), 'utf8'), /BTC.*7.*9/);
    }
    await close();
    await click('edit');
    await fits('inputs ' + i);
    await submit('edit');
    assert.equal(await $('.sv-dialog[open]').count(), 0, label);
    if (i !== 6) {
      await click('more');
      await click('less');
    }
  }
  console.log('PASS all seven study panels, 6 calendar sets, name comparison and CSV');
  await click('latest');
  await click('tool-3');
  await $('.sv-guide-actions [data-sv-act=why]').click();
  assert.equal(await $('.sv-proof').count(), 4);
  await snap('08-Calculation-trace');
  await close();
  const download = page.waitForEvent('download');
  await click('capture');
  const path = join(proof, '12-Study-plate.png');
  await (await download).saveAs(path);
  const png = await readFile(path);
  assert.equal(png.readUInt32BE(16), 3840);
  assert.equal(png.readUInt32BE(20), 2160);
  await click('next');
  await click('tool-4');
  assert.equal(await value(), '69,181.50');
  await click('prev');
  assert.equal(await value(), '69,169.00');
  await click('play');
  await page.waitForFunction(() => document.querySelector('#sv-range').value > 74);
  await click('play');
  await click('latest');
  await click('tool-3');
  await $('.sv-picture').focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await value(), '69,696.00');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await value(), '69,169.00');
  await $('.md-assembly').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  const dial = await $('.sv-picture').boundingBox();
  await page.mouse.move(dial.x + dial.width/2, dial.y + dial.height/2);
  await page.mouse.down();
  await page.mouse.move(dial.x + dial.width/2 + 30, dial.y + dial.height/2);
  await page.mouse.up();
  assert.equal(await value(), '69,696.00');
  await click('latest');
  await click('compare');
  await $('.sv-record').first().click();
  assert.match(await $('#sv-basis').innerText(), /Manual/);
  await click('prev');
  assert.doesNotMatch(await $('#sv-basis').innerText(), /Manual/);
  await click('latest');
  await click('focus');
  await page.keyboard.press('Escape');
  assert.ok(await $('.sv-guide').isVisible());
  await click('zoomin');
  await click('zoomout');
  await click('fit');
  await click('fit');
  await click('tour');
  await close();
  await click('candles');
  assert.equal(await $('#sv-dialog-body tbody tr').count(), 75);
  await close();
  console.log('PASS 4K export, replay, manual selection cutoff, dial drag and keyboard');
  await page.keyboard.press('/');
  await $('#sv-prompt').fill('Show +90°');
  await snap('09-Ask-CYPHR');
  await submit('question');
  await $('.sv-dialog').waitFor({ state: 'hidden' });
  assert.equal(await value(), '68,906.25');
  await click('edit');
  await $('#sv-edit [name=base]').fill('100');
  await $('#sv-edit [name=inverse]').fill('110.25');
  await submit('edit');
  assert.equal(await value(), '110.25');
  await click('latest');
  await click('tool-3');
  await click('ask');
  await click('prompt-2');
  assert.match(await $('#sv-reply').innerText(), /close moved/);
  await close();
  await click('compose');
  await $('#sv-compose [value="1"]').check();
  await $('#sv-compose [name=label]').fill('Root & range');
  await submit('compose');
  assert.match(await $('.sv-saved').innerText(), /Root & range/);
  await snap('10-Combine-studies');
  await close();
  await page.reload();
  await click('compose');
  await click('stack-0');
  assert.match(await $('#sv-basis').innerText(), /5 tools/);
  await click('compose');
  await click('remove-0');
  assert.equal(await $('.sv-saved').count(), 0);
  await close();
  await page.reload();
  await $('.sv-plot').waitFor();
  console.log('PASS chart requests, manual inverse, study storage and restore');
  for (const width of [320, 360, 390, 430, 600, 700, 768, 881, 1024, 1280, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: width < 430 ? 880 : 1000 });
    await fits('chart at ' + width);
    assert.ok((await $('#sv-drawing').boundingBox()).width >= 280);
    if (width === 390) {
      await page.setViewportSize({ width, height: 844 });
      await snap('11-Phone');
    }
    if (width < 430) {
      for (const key of ['edit', 'ask', 'compose', 'compare']) {
        await click(key);
        await fits(key + ' ' + width);
        await close();
      }
    }
  }
  assert.deepEqual(remote, []);
  await ctx.setOffline(true);
  // This browser profile blocks file URLs. Fulfil the sole navigation from disk,
  // without a network connection, preserving the document's own CSP.
  const single = url + 'CYPHR-Preview.html';
  await page.route(single, (route) =>
    route.fulfill({
      path: resolve('release/CYPHR-Preview.html'),
      contentType: 'text/html; charset=utf-8',
    }),
  );
  await page.goto(single);
  await $('.sv-plot').waitFor();
  assert.equal(await value(), '69,169.00');
  await click('tool-6');
  assert.match(await value(), /7.*9/);
  await click('tool-4');
  await click('next');
  assert.equal(await value(), '69,181.50');
  await click('ask');
  await click('prompt-0');
  await $('.sv-dialog').waitFor({ state: 'hidden' });
  assert.deepEqual(remote, []);
  assert.deepEqual(errors, []);
  console.log('PASS 13 viewport widths, offline interactive file, no remote requests on example');
} finally {
  await browser.close();
  host.close();
}
