// Run after building, without concurrent test jobs. Browser timings end at
// animation callbacks and do not attempt to measure compositor presentation.
import { performance } from 'node:perf_hooks';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { example, readSeven, defaults } from '../src/seven.ts';
import { closeField } from '../src/close-field.ts';
import { releaseServer } from './serve.mjs';

function stats(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const at = (q) => Number(sorted[Math.ceil(samples.length * q) - 1].toFixed(2));
  return { n: samples.length, medianMs: at(0.5), p95Ms: at(0.95) };
}

const results = { node: process.version, engine: [], browser: [] };
for (const n of [75, 230, 720]) {
  const source = example();
  const first = Date.parse(source.bars[0].timestamp);
  const tape = {
    ...source,
    bars: Array.from({ length: n }, (_, i) => ({
      ...source.bars[i % source.bars.length],
      timestamp: new Date(first + 14400000 * i).toISOString(),
    })),
  };
  const readings = [],
    fields = [];
  for (let i = -6; i < 40; i++) {
    const start = performance.now();
    const reading = readSeven(tape, n - 1, defaults());
    const mid = performance.now();
    closeField(reading, Math.min(n, 230));
    const end = performance.now();
    if (i >= 0) {
      readings.push(mid - start);
      fields.push(end - mid);
    }
  }
  results.engine.push({
    bars: n,
    window: Math.min(n, 230),
    reading: stats(readings),
    field: stats(fields),
  });
}
const server = await releaseServer(resolve('dist'));
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const root = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-precise-memory-info'],
});
results.chromium = browser.version();
try {
  for (const [width, height, dpr] of [
    [1440, 900, 1],
    [390, 844, 2],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: dpr,
      serviceWorkers: 'block',
    });
    await p.addInitScript(() => {
      const observer = new MutationObserver(() => {
        if (!document.querySelector('.field-trace[d]')) return;
        observer.disconnect();
        requestAnimationFrame(() =>
          requestAnimationFrame(() => (window.fieldReady = performance.now())),
        );
      });
      observer.observe(document, { childList: true, subtree: true, attributes: true });
    });
    await p.goto(root);
    await p.waitForFunction(() => window.fieldReady);
    const measures = await p.evaluate(async () => {
      const stage = document.querySelector('.field-stage');
      const canvas = stage.querySelector('canvas');
      const gl = canvas.getContext('webgl2');
      const info = gl?.getExtension('WEBGL_debug_renderer_info');
      const frame = () => new Promise((r) => requestAnimationFrame(() => r(performance.now())));
      const buffer = [canvas.width, canvas.height];
      const count = 24;
      const times = async (action) => {
        let start = await frame();
        const durations = [];
        for (let i = 0; i < count; i++) {
          action(i);
          const end = await frame();
          durations.push(end - start);
          start = end;
        }
        return durations;
      };
      const key = (key, shiftKey = false) =>
        stage.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true }));
      const inspect = await times(() => key('ArrowLeft'));
      const orbit = await times((i) => key(i < count / 2 ? 'ArrowRight' : 'ArrowLeft', true));
      const replay = await times((i) =>
        document.querySelector(i % 2 ? '[data-sv-act=next]' : '[data-sv-act=prev]').click(),
      );
      return {
        readyMs: Math.round(window.fieldReady),
        renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : canvas.dataset.renderer,
        buffer,
        movingBuffer: [canvas.width, canvas.height],
        heapMiB: performance.memory
          ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1)
          : undefined,
        inspect,
        orbit,
        replay,
      };
    });
    const { inspect, orbit, replay, ...overview } = measures;
    results.browser.push({
      width,
      height,
      dpr,
      ...overview,
      inspect: stats(inspect),
      orbit: stats(orbit),
      replay: stats(replay),
    });
    await p.close();
  }
} finally {
  await browser.close();
  server.close();
}
const output = JSON.stringify(results, null, 2);
await mkdir('proof/surface', { recursive: true });
await writeFile('proof/surface/timings.json', output + '\n');
console.log(output);
