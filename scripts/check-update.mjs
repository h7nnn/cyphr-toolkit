import { cp, readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { preview } from 'vite';
export async function checkWorkerUpdate(ctx) {
  const root = await mkdtemp(join(tmpdir(), 'graticule-update-'));
  await cp(new URL('../dist', import.meta.url), join(root, 'dist'), { recursive: true });
  const server = await preview({
    configFile: false,
    root,
    preview: { host: '127.0.0.1', port: 0 },
    logLevel: 'error',
  });
  const url = 'http://127.0.0.1:' + server.httpServer.address().port;
  try {
    const p = await ctx.newPage();
    await p.goto(url + '#/intelligence');
    await p.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    const old = await p.evaluate(async () => {
      await caches.open('unrelated-check');
      return (await caches.keys()).find((k) => k.startsWith('cyphr-graticule:'));
    });
    const sw = join(root, 'dist', 'sw.js');
    const original = await readFile(sw, 'utf8');
    const changed = original.replace(
      /const CACHE=PREFIX\+"[^"]+";/,
      'const CACHE=PREFIX+"update-check";',
    );
    assert.notEqual(changed, original);
    await writeFile(sw, changed);
    await p.evaluate(async () => {
      const r = await navigator.serviceWorker.ready;
      await r.update();
    });
    await p.waitForFunction(async () => !!(await navigator.serviceWorker.ready).waiting);
    assert.ok(await p.evaluate((k) => caches.has(k), old));
    await ctx.setOffline(true);
    await p.locator('.nav-main [data-screen=evidence]').click();
    await p.waitForFunction(() => document.querySelector('.ev-value')?.textContent === '−4.2 pp');
    await p.close();
    const reopened = await ctx.newPage();
    await reopened.goto(url + '#/intelligence');
    await reopened.waitForFunction(
      () => document.querySelector('#asof-status')?.textContent === 'Bar 64 of 64',
    );
    await reopened.waitForFunction(async (k) => !(await caches.has(k)), old);
    const keys = await reopened.evaluate(() => caches.keys());
    assert.ok(keys.includes('unrelated-check'));
    assert.ok(keys.some((k) => k.endsWith(':update-check')));
    return {
      oldTabCompletedUnvisitedRouteOffline: true,
      reopenedOnUpdatedCache: true,
      unrelatedCachePreserved: true,
    };
  } finally {
    await ctx.setOffline(false);
    await new Promise((done) => server.httpServer.close(done));
    await rm(root, { recursive: true, force: true });
  }
}
