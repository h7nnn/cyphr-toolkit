import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { releaseServer } from './serve.mjs';

const proof = resolve(process.env.CYPHR_QA_PROOF || 'proof/surface');
await mkdir(proof, { recursive: true });
const server = await releaseServer(resolve('dist'));
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const root = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const errors = [];
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  serviceWorkers: 'block',
  reducedMotion: 'reduce',
});
const p = await context.newPage();
p.setDefaultTimeout(10000);
context.on('request', (r) => {
  if (/^https?:/.test(r.url()) && !r.url().startsWith(root)) errors.push(r.url());
});
p.on('pageerror', (e) => errors.push(e.message));
const $ = (s) => p.locator(s);
const act = (key) =>
  $('[data-sv-act="' + key + '"]:visible')
    .first()
    .click();
const snapshot = async (name) => {
  await p.mouse.move(0, 0);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForFunction(() => !document.querySelector('canvas[data-detail=moving]'));
  await p.screenshot({ path: join(proof, name + '.png') });
};
const value = () => $('.sv-result button').textContent();
const stages = $('.field-stage');
const section = async () => {
  await act('density');
  const download = p.waitForEvent('download');
  await act('section');
  const json = JSON.parse(await readFile(await (await download).path(), 'utf8'));
  await p.keyboard.press('Escape');
  return json;
};
function checkSection(record, expectedFailure) {
  const check = spawnSync('python3', ['scripts/verify-section.py', '-'], {
    encoding: 'utf8',
    input: JSON.stringify(record),
  });
  if (expectedFailure) {
    assert.equal(check.status, 1, check.stderr);
    assert.match(check.stderr, expectedFailure);
  } else {
    assert.equal(check.status, 0, check.stderr);
    console.log(check.stdout.trim());
  }
}
async function fits(width) {
  const dimensions = await p.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    const box = (s) => document.querySelector(s).getBoundingClientRect();
    const figure = box('.field-stage'),
      tools = box('.sv-tools'),
      icons = box('.sv-icons'),
      rail = box('.sv-top'),
      utility = box('.sv-utility');
    return {
      overflow: scrollWidth - clientWidth,
      plot: figure.width,
      overlap: Math.max(icons.bottom - tools.bottom, utility.bottom - rail.bottom),
      height: figure.height,
    };
  });
  assert.ok(
    dimensions.overflow <= 1 &&
      dimensions.overlap < 2 &&
      dimensions.plot >= 280 &&
      dimensions.height >= 125,
    width + ' ' + JSON.stringify(dimensions),
  );
}
try {
  await p.goto(root);
  await $('.field-stage canvas').waitFor();
  assert.equal(await value(), '69,169.00');
  assert.match(await $('.sv-source').textContent(), /Synthetic example/);
  await snapshot('chart');
  const original = await section();
  await writeFile(join(proof, 'CYPHR-section.json'), JSON.stringify(original, null, 2) + '\n');
  checkSection(original);
  const modified = structuredClone(original);
  modified.observations[5].score += 0.00001;
  checkSection(modified, /Score mismatch at observation 6/);
  checkSection({ ...original, cutoff: original.observations.at(-1).timestamp }, /Incorrect cutoff/);
  checkSection({ ...original, priceWidth: '0' }, /Price width mismatch/);
  checkSection({ ...original, section: '69120' }, /Wrong price selected/);
  assert.equal(original.observations.length, 75);
  assert.equal(original.section, '69169');
  assert.equal(original.observations.at(-1).close, '69120');
  for (const [i, row] of original.observations.entries()) {
    let score = 0;
    for (const [j, b] of original.observations.entries()) {
      score += Math.exp(-0.5 * Math.hypot((i - j) / 2.4, (+b.close - 69169) / 105) ** 2);
    }
    assert.ok(Math.abs(row.score - score) < 1e-11, 'independent density at ' + i);
  }
  console.log('PASS cutoff export and 75 independently calculated section values');
  const trace = $('.field-trace');
  const shape = await trace.getAttribute('d');
  await stages.focus();
  await p.keyboard.press('Home');
  await p.keyboard.press('ArrowRight');
  assert.equal(await stages.getAttribute('aria-valuenow'), '2');
  await act('density');
  assert.match(await $('#sv-dialog-body').innerText(), /Selected bar opened/);
  assert.ok((await $('#sv-dialog-body').innerText()).includes(original.observations[1].timestamp));
  await p.keyboard.press('Escape');
  await stages.focus();
  const pinned = await section();
  assert.equal(pinned.pinnedOpen, original.observations[1].timestamp);
  await stages.focus();
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelector('#sv-range').value === '1');
  const past = await section();
  checkSection(past);
  assert.deepEqual(
    past.observations.map((o) => o.timestamp),
    original.observations.slice(0, 2).map((o) => o.timestamp),
  );
  assert.equal(
    Date.parse(past.cutoff),
    Date.parse(original.observations[1].timestamp) + 4 * 3600000,
  );
  assert.ok(!('pinnedOpen' in past));
  assert.notEqual(past.section, original.section);
  await act('latest');
  await stages.focus();
  await p.keyboard.press('Shift+ArrowRight');
  await p.waitForFunction(
    (s) => document.querySelector('.field-trace').getAttribute('d') !== s,
    shape,
  );
  await act('orbit');
  await p.waitForFunction(
    (s) => document.querySelector('.field-trace').getAttribute('d') === s,
    shape,
  );
  const box = await stages.boundingBox();
  await p.mouse.move(box.x + 200, box.y + 150);
  await p.mouse.down();
  await p.mouse.move(box.x + 470, box.y + 120, { steps: 4 });
  await p.mouse.up();
  await p.waitForFunction(
    (s) => document.querySelector('.field-trace').getAttribute('d') !== s,
    shape,
  );
  await snapshot('rotated');
  assert.deepEqual(await section(), original);
  await act('tool-4');
  await act('next');
  assert.equal(await value(), '69,181.50');
  await act('candlesview');
  await $('.sv-plot').waitFor();
  assert.equal(await value(), '69,181.50');
  await snapshot('fan');
  await act('surface');
  await act('prev');
  assert.equal(await value(), '69,169.00');
  await act('tool-3');
  await act('zoomin');
  assert.equal((await section()).observations.length, 36);
  await act('zoomout');
  await act('latest');
  assert.deepEqual(await section(), original);
  console.log(
    'PASS rotation, pointer, keyboard, pinned inspection, replay, mode and zoom invariants',
  );
  await act('why');
  await $('.sv-precision summary').click();
  assert.deepEqual(await $('.sv-precision b').allTextContents(), [
    '1',
    '262',
    '1',
    '263',
    '69169',
    '0.1',
    '69169.00',
    '69038.7',
    '69162.5',
    '6.5',
  ]);
  await snapshot('inspector');
  await p.keyboard.press('Escape');
  await act('compose');
  await $('#sv-compose [type=submit]').click();
  await p.keyboard.press('Escape');
  await $('.sv-plot').waitFor();
  assert.equal(await $('[data-sv-act=candlesview]').getAttribute('aria-pressed'), 'true');
  assert.match(await $('#sv-basis').textContent(), /4 tools/);
  await act('tool-3');
  await act('surface');
  assert.deepEqual(await section(), original);
  await act('tool-1');
  await act('edit');
  await $('#sv-edit [name=base]').fill('1');
  await $('#sv-edit [name=unit]').fill('9');
  await $('#sv-edit [name=inverse]').fill('0');
  await $('#sv-edit [type=submit]').click();
  assert.equal(await value(), '0.00');
  await act('more');
  await act('latest');
  await act('tool-3');
  await p.mouse.move(0, 0);
  await p.evaluate(() => document.activeElement.blur());
  console.log('PASS working precision, combined candle overlays and inverse at the root boundary');
  for (const width of [
    320, 360, 390, 412, 430, 700, 768, 851, 881, 980, 1024, 1101, 1161, 1280, 1440, 1920, 2560,
  ]) {
    await p.setViewportSize({ width, height: width < 700 ? 844 : 900 });
    await p.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    );
    await fits(width);
    if ([320, 390, 768, 1280, 2560].includes(width)) await snapshot('chart-' + width);
  }
  console.log('PASS 17 viewport widths including phone, tablet and ultrawide');
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.evaluate(await readFile('node_modules/axe-core/axe.min.js', 'utf8'));
  const violations = await p.evaluate(async () =>
    (await window.axe.run()).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  );
  assert.deepEqual(violations, []);
  console.log('PASS automated accessibility checks on Chart');
  const canvas = $('.field-stage canvas');
  if ((await canvas.getAttribute('data-renderer')) === 'webgl2') {
    await canvas.evaluate((c) =>
      c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(),
    );
    await $('canvas[data-renderer=canvas]').waitFor();
    console.log('PASS WebGL2 loss recovery');
  }
  assert.ok(
    await canvas.evaluate((c) =>
      c
        .getContext('2d')
        .getImageData(0, 0, c.width, c.height)
        .data.some((v, i) => i % 4 === 0 && v > 100),
    ),
  );
  await snapshot('fallback');
  assert.deepEqual(await section(), original);
  await $('.sv-import').click();
  const csv =
    'timestamp,open,high,low,close\n2024-04-08T08:00Z,100,105,100,101\n2024-04-08T09:00Z,101,104,99,102';
  await $('#import-file').setInputFiles({
    name: 'test.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csv),
  });
  await $('#import-form input[name=symbol]').fill('TEST');
  await $('#import-form input[name=timeframe]').fill('1H');
  await $('#import-form button.primary-btn').click();
  await $('#chart-tick').fill('0.25');
  await $('#chart-unit').fill('0.01');
  await $('[data-action=confirm-csv]').click();
  await p.waitForFunction(() => document.querySelector('#sv-pair')?.textContent === 'TEST');
  assert.equal(await value(), '102.01');
  await snapshot('import');
  await act('why');
  await $('.sv-precision summary').click();
  assert.equal(await $('.sv-precision b').nth(4).textContent(), '102.01');
  assert.equal(await $('.sv-precision b').nth(6).textContent(), '102.00');
  await p.keyboard.press('Escape');
  await p.reload();
  await stages.waitFor();
  assert.equal(await value(), '102.01');
  const imported = await section();
  assert.equal(imported.source, 'Local CSV');
  checkSection(imported);
  await act('prev');
  await $('.sv-plot').waitFor();
  await act('next');
  await stages.waitFor();
  await $('.sv-foot a').click();
  await p.waitForFunction(() => document.querySelector('#sv-pair')?.textContent === 'BTC/USD');
  await $('nav [data-screen=methods]').click();
  assert.equal(await $('.dir-row-name .sv-symbol').count(), 53);
  await snapshot('method-marks');
  console.log(
    'PASS CSV normalization, tick, scale, reload, one-bar fallback and 53 icon renderings',
  );
  const mobile = await browser.newPage({
    viewport: { width: 320, height: 720 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: 'block',
  });
  mobile.on('pageerror', (e) => errors.push(e.message));
  await mobile.goto(root);
  const touch = mobile.locator('.field-stage');
  await touch.waitFor();
  const bounds = await touch.boundingBox();
  await mobile.touchscreen.tap(bounds.x + bounds.width * 0.5, bounds.y + bounds.height * 0.5);
  const position = Number(await touch.getAttribute('aria-valuenow'));
  assert.ok(position > 1 && position < 75);
  await mobile.screenshot({ path: join(proof, 'touch.png') });
  await mobile.locator('.field-rewind').tap();
  assert.equal(await mobile.locator('#sv-range').inputValue(), String(position - 1));
  await touch.tap();
  const sample = await touch.getAttribute('aria-valuenow');
  await mobile.setViewportSize({ width: 844, height: 390 });
  await mobile.locator('[data-sv-act=focus]').tap();
  await mobile.waitForFunction(() => document.querySelector('canvas[data-detail=full]'));
  assert.equal(await mobile.locator('#sv-range').inputValue(), String(position - 1));
  assert.equal(await touch.getAttribute('aria-valuenow'), sample);
  assert.equal(await mobile.locator('.field-rewind').isVisible(), true);
  assert.ok((await touch.boundingBox()).height > 215, 'Give the landscape plot room to breathe');
  await mobile.screenshot({ path: join(proof, 'landscape.png') });
  await mobile.setViewportSize({ width: 568, height: 320 });
  await mobile.waitForFunction(() => document.querySelector('canvas[data-detail=full]'));
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= 568));
  await mobile.screenshot({ path: join(proof, 'landscape-small.png') });
  await mobile.close();
  console.log('PASS touch pin and replay, landscape orientation and focus mode');
  await context.setOffline(true);
  const offline = root + 'CYPHR-GRATICULE.html';
  await p.route(offline, (route) =>
    route.fulfill({
      path: resolve('release/CYPHR-GRATICULE.html'),
      contentType: 'text/html; charset=utf-8',
    }),
  );
  await p.goto(offline + '#/studio/example');
  await stages.waitFor();
  assert.equal(await value(), '69,169.00');
  assert.deepEqual(errors, []);
  console.log('PASS offline standalone surface, no external requests or page errors');
} catch (err) {
  await snapshot('failed');
  console.error(errors);
  throw err;
} finally {
  await browser.close();
  server.close();
}
