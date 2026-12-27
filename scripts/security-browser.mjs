import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { releaseServer } from './serve.mjs';

const root = resolve(process.env.CYPHR_QA_ROOT || 'dist');
const host = await releaseServer(root);
await new Promise((r) => host.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + host.address().port + '/';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  await ctx.addInitScript(() => {
    window.atlasPolicyViolations = [];
    addEventListener('securitypolicyviolation', (event) => window.atlasPolicyViolations.push(event.effectiveDirective));
  });
  const p = await ctx.newPage();
  const first = await p.goto(base + '#/intelligence');
  assert.equal(first.status(), 200);
  assert.match(first.headers()['content-security-policy'], /frame-ancestors 'none'/);
  await p.waitForFunction(() => document.querySelector('#asof-status')?.textContent === 'Bar 64 of 64');
  assert.ok(await p.locator('.brand img').evaluate((im) => im.complete && im.naturalWidth >= 196));
  await p.locator('.mast-inner').screenshot({path: 'proof/wireframe-masthead.png'});
  const widths = [320, 390, 768, 810, 851, 1024, 1440];
  for (const width of widths) {
    await p.setViewportSize({ width, height: 960 });
    const bounds = await p.locator('.mast-inner').evaluate((mast) =>
      [document.documentElement.scrollWidth, mast.getBoundingClientRect().width]);
    assert.ok(bounds.every((v) => v <= width + 1), 'Masthead overflow at ' + width);
  }

  await p.locator('nav [data-screen="overview"]').click();
  await p.locator('[data-action="import"]').click();
  await p.locator('#import-file').setInputFiles({ name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from('notes') });
  await p.locator('#import-form button.primary-btn').click();
  await p.getByRole('status').filter({hasText:'Choose a .csv or .json file.'}).waitFor();
  await p.locator('[data-action="close"]').click();
  await p.locator('nav [data-screen="evidence"]').click();
  await p.locator('.ev-value').waitFor();
  await p.locator('[data-ev-file]').setInputFiles({
    name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"schema":"cyphr.atelier-backup"}'),
  });
  await p.getByRole('status').filter({hasText:'Choose a GRATICULE Evidence JSON file.'}).waitFor();
  await p.locator('nav [data-screen="plate"]').click();
  await p.locator('.plate-cover img').waitFor();
  await p.waitForFunction(() => document.querySelector('.plate-cover img')?.naturalWidth === 3840);
  await p.emulateMedia({media:'print'});
  await p.locator('.plate-sheet .brandmark').waitFor();
  assert.equal(await p.locator('.plate-sheet .brandmark').getAttribute('src'),
    await p.locator('.brand .brandmark').getAttribute('src'));
  await p.emulateMedia({media:'screen'});
  await p.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  assert.deepEqual(await p.evaluate(() => window.atlasPolicyViolations), []);
  const checked = {};
  for (const relative of ['admin', 'debug', 'unpublished.txt', '.env', '.git/config', 'assets/absent.js.map', '_headers']) {
    const missing = await ctx.newPage();
    const response = await missing.goto(base + relative);
    checked[relative] = response.status();
    assert.equal(response.status(), 404);
    await missing.close();
  }
  const recovery = await ctx.newPage();
  await recovery.goto(base + '#/workspace/no-such-method');
  await recovery.waitForURL('**/#/methods');
  await recovery.locator('.dir-header h1').waitFor();
  await recovery.goto(base + '#/retired');
  await recovery.getByRole('heading',{name:'Retired method'}).waitFor();
  await recovery.goto(base + '#main');
  await recovery.reload();
  await recovery.locator('#lt-instrument').waitFor();
  await recovery.close();
  await ctx.setOffline(true);
  await p.reload();
  await p.locator('.plate-cover img').waitFor();
  await p.waitForFunction(() => document.querySelector('.plate-cover img')?.naturalWidth === 3840);
  await p.emulateMedia({media:'print'});
  await p.locator('.plate-sheet .brandmark').waitFor();
  assert.ok(await p.locator('.plate-sheet .brandmark').evaluate((im) => im.complete && im.naturalWidth > 0));
  await p.emulateMedia({media:'screen'});
  await p.locator('nav [data-screen="intelligence"]').click();
  await p.waitForFunction(() => document.querySelector('#asof-status')?.textContent === 'Bar 64 of 64');
  assert.deepEqual(await p.evaluate(() => window.atlasPolicyViolations), []);
  const report = {distribution:'production dist on included loopback server', chromium: browser.version(),
    viewports:widths, refusingPaths:checked, bothImportDialogsChecked:true, hostedPolicyViolations:0,
    offlineLogoAndResearch:true, releaseReceipt:JSON.parse(await readFile(process.env.CYPHR_SECURITY_RECEIPT || 'proof/security-release.json','utf8')).standaloneSHA256};
  await writeFile('proof/security-browser.json', JSON.stringify(report,null,2) + '\n');
  console.log('PASS production headers, seven masthead widths, both import boundaries, seven HTTP denials, offline logo and research');
} finally {
  await browser.close();
  await new Promise((r) => host.close(r));
}
