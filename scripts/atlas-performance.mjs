import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { preview } from 'vite';
import { chromium } from 'playwright-core';

const server = await preview({
  configFile: false,
  preview: { host: '127.0.0.1', port: 0 },
  logLevel: 'error',
});
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const url = 'http://127.0.0.1:' + server.httpServer.address().port + '/';
const runs = [];
try {
  for (let i = 0; i < 3; i++) {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    try {
      const p = await ctx.newPage(),
        cdp = await ctx.newCDPSession(p);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 150,
        downloadThroughput: 200000,
        uploadThroughput: 93750,
      });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await p.addInitScript(() => {
        window.atlasLab = { lcp: 0, shifts: [], events: [] };
        for (const type of ['largest-contentful-paint', 'layout-shift', 'event']) {
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if (type === 'largest-contentful-paint') window.atlasLab.lcp = entry.startTime;
              if (type === 'layout-shift' && !entry.hadRecentInput)
                window.atlasLab.shifts.push([entry.startTime, entry.value]);
              if (type === 'event' && entry.interactionId)
                window.atlasLab.events.push(entry.duration);
            }
          }).observe({
            type,
            buffered: true,
            ...(type === 'event' ? { durationThreshold: 16 } : {}),
          });
        }
      });
      await p.goto(url + '#/intelligence');
      await p.locator('#atlas-close').waitFor();
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(450);
      const chunks = await p.evaluate(() => [
        ...new Set(
          performance
            .getEntriesByType('resource')
            .filter(
              (r) =>
                ['script', 'link'].includes(r.initiatorType) &&
                new URL(r.name).pathname.endsWith('.js'),
            )
            .map((r) => new URL(r.name).pathname.split('/').at(-1)),
        ),
      ]);
      await p.locator('[data-cursor-step="-1"]').click();
      await p.waitForFunction(
        () => document.querySelector('#asof-status')?.textContent === 'Bar 63 of 64',
      );
      await p.locator('#observation-participation summary').click();
      await p.locator('#observation-participation[open]').waitFor();
      await p.waitForTimeout(250);
      const lab = await p.evaluate(() => window.atlasLab);
      let cls = 0,
        score = 0,
        start = 0,
        last = 0;
      for (const [t, v] of lab.shifts) {
        if (t - last > 1000 || t - start > 5000) {
          score = 0;
          start = t;
        }
        score += v;
        cls = Math.max(cls, score);
        last = t;
      }
      const gzipBytes = (
        await Promise.all(
          chunks.map(
            async (a) => gzipSync(await readFile('dist/assets/' + a), { level: 9 }).length,
          ),
        )
      ).reduce((a, b) => a + b, 0);
      runs.push({
        lcpMs: Math.round(lab.lcp),
        cls: Number(cls.toFixed(4)),
        maxSampledInteractionMs: lab.events.length ? Math.max(...lab.events) : null,
        initialJsGzipBytes: gzipBytes,
        chunks,
      });
    } finally {
      await ctx.close();
    }
  }
} finally {
  await browser.close();
  await new Promise((r) => server.httpServer.close(r));
}
await mkdir('proof', { recursive: true });
const report = {
  profile:
    'Three fresh Chromium profiles, 390 × 844, DPR 2, fourfold CPU slowdown, 150 ms RTT, 1.6 Mbit/s down and 0.75 Mbit/s up. Sixty-four synthetic daily bars. Interaction is the longest reported Event Timing event in each short run.',
  runs,
};
await writeFile('proof/atlas-performance.json', JSON.stringify(report, null, 2) + '\n');
console.log(
  JSON.stringify(
    runs.map(({ lcpMs, cls, maxSampledInteractionMs, initialJsGzipBytes }) => ({
      lcpMs,
      cls,
      maxSampledInteractionMs,
      initialJsGzipBytes,
    })),
  ),
);
