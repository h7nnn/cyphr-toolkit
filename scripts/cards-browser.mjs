import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { chromium } from 'playwright-core';
import { releaseServer } from './serve.mjs';
const host = await releaseServer(resolve('dist'));
await new Promise((r) => host.listen(0, '127.0.0.1', r));
const url = 'http://127.0.0.1:' + host.address().port + '/';
const proof = resolve('proof/exports');
await mkdir(proof, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--disable-dev-shm-usage'],
});
const context = await browser.newContext({
  viewport: { width: 1520, height: 958 },
  acceptDownloads: true,
  serviceWorkers: 'block',
});
const page = await context.newPage(),
  errors = [],
  times = [];
page.on('pageerror', (e) => errors.push(e.message));
context.on('request', (r) => {
  if (/^https?:/.test(r.url()) && !r.url().startsWith(url)) errors.push(r.url());
});
page.setDefaultTimeout(15000);
const $ = (s) => page.locator(s);
const click = (key) => $('[data-x-' + key + ']').click();
const tool = (key) =>
  $('button[data-sv-act="' + key + '"]:visible')
    .first()
    .click();
const ready = () => $('.export-dialog [data-x-save]:enabled').waitFor();
const shot = (name) => page.screenshot({ path: join(proof, name + '.png'), animations: 'disabled' });
const open = async () => {
  const t = performance.now();
  await tool('capture');
  await ready();
  times.push(Math.round(performance.now() - t));
};
async function save(name, w, h) {
  await ready();
  const download = page.waitForEvent('download');
  await click('save');
  const file = await download,
    path = join(proof, name + '.png');
  await file.saveAs(path);
  const png = await readFile(path);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [w, h]);
  const preview = await $('.export-proof img').evaluate((im) => {
    const canvas = document.createElement('canvas');
    canvas.width = im.naturalWidth;
    canvas.height = im.naturalHeight;
    canvas.getContext('2d').drawImage(im, 0, 0);
    return canvas.toDataURL().split(',')[1];
  });
  assert.ok(png.equals(Buffer.from(preview, 'base64')), 'Preview pixels differ from download');
  console.log('PASS', name, file.suggestedFilename(), w, h);
}
try {
  await page.goto(url + '#/demo');
  await $('.sv-plot').waitFor();
  await tool('tool-0');
  await open();
  await save('golden-node', 3840, 2160);
  await shot('desktop');
  await page.pdf({ path: join(proof, 'landscape.pdf'), printBackground: true, preferCSSPageSize: true });
  await click('theme=noir');
  await $('[data-x-shape]').selectOption('portrait');
  await $('[data-x-signature]').fill('@cyphr');
  await save('golden-portrait', 2160, 2700);
  await page.pdf({ path: join(proof, 'portrait.pdf'), printBackground: true, preferCSSPageSize: true });
  await click('close');
  await tool('tool-3');
  await open();
  await save('square-of-9', 3840, 2160);
  await click('next');
  await ready();
  assert.match(await $('.x-pages span').innerText(), /2 \/ 2/);
  await click('back');
  await ready();
  await click('theme=noir');
  await click('view=chart');
  await save('chart-noir', 3840, 2160);
  await $('[data-x-shape]').selectOption('square');
  await save('chart-square', 2160, 2160);
  await click('view=table');
  await save('table-square', 2160, 2160);
  await page.pdf({ path: join(proof, 'square.pdf'), printBackground: true, preferCSSPageSize: true });
  for (const width of [320, 360, 390, 412, 430, 768, 880, 1024, 1920]) {
    await page.setViewportSize({ width, height: 844 });
    const overflow = await $('dialog.export-dialog').evaluate((d) => d.scrollWidth - d.clientWidth);
    assert.ok(overflow <= 1, 'Overflow at width ' + width + ': ' + overflow);
    if (width === 390) await shot('mobile');
  }
  await click('close');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(url + '#/plate');
  await $('.plate-cover img').waitFor();
  await shot('exports-page');
  await $('.plate-cover').click();
  await save('study-card', 3840, 2160);
  await click('view=chart');
  await click('theme=noir');
  await save('study-noir', 3840, 2160);
  await page.keyboard.press('Escape');
  await $('dialog.export-dialog').waitFor({ state: 'detached' });
  // A single-file study must be able to regenerate the same image without a network.
  const offline = url + 'CYPHR-Preview.html';
  await page.route(offline, (route) =>
    route.fulfill({
      path: resolve('release/CYPHR-Preview.html'),
      contentType: 'text/html; charset=utf-8',
    }),
  );
  await context.setOffline(true);
  await page.goto(offline + '#/demo');
  await tool('tool-0');
  await open();
  await save('offline-golden', 3840, 2160);
  assert.ok(
    (await readFile(join(proof, 'offline-golden.png'))).equals(
      await readFile(join(proof, 'golden-node.png')),
    ),
    'Offline output changed',
  );
  // Verify the clipboard payload without disturbing a user's system clipboard.
  await page.evaluate(() => {
    window.copied = null;
    Object.defineProperty(navigator.clipboard, 'write', {
      value: async ([item]) => {
        window.copied = (await item.getType('image/png')).size;
      },
      configurable: true,
    });
  });
  await click('copy');
  await page.waitForFunction(() => window.copied > 0);
  assert.equal(
    await page.evaluate(() => window.copied),
    (await readFile(join(proof, 'golden-node.png'))).length,
  );
  await page.evaluate(() =>
    Object.defineProperty(navigator.clipboard, 'write', {
      value: async () => {
        throw Error('denied');
      },
    }),
  );
  await click('copy');
  await $('.export-state').filter({ hasText: 'Use Save PNG' }).waitFor();
  await $('[data-x-signature]').fill('signature pending');
  await click('close');
  await $('dialog.export-dialog').waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => document.body.dataset.cardPrint), undefined);
  assert.deepEqual(errors, []);
  console.log('PASS preview opening times (ms)', times);
  await writeFile(join(proof, 'timing.json'), JSON.stringify({ openMs: times }));
} finally {
  await browser.close();
  host.close();
}
