// Same price path and observation count as the worker regression test.
// Measure scoring only. File I/O and the Python recount happen after timing.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createWalkForward } from '../src/evidence.ts';

const bars = Array.from({ length: 10000 }, (_, i) => {
  const close = 100 + (i % 12 <= 6 ? i % 12 : 12 - (i % 12));
  return {
    timestamp: new Date(Date.UTC(2026, 5, 1) + i * 60000).toISOString(),
    open: close,
    high: close + 4,
    low: close - 2,
    close,
  };
});
const dataset = { bars, id: 'ten-thousand-synthetic-rows', synthetic: true };
const settings = { horizon: 4 };
let record = await createWalkForward(dataset, settings);
const runsMs = [];
for (let i = 0; i < 5; i++) {
  const start = performance.now();
  const next = await createWalkForward(dataset, settings);
  runsMs.push(+(performance.now() - start).toFixed(2));
  assert.equal(next.manifestChecksum, record.manifestChecksum);
  assert.deepEqual(next.result, record.result);
  record = next;
}
assert.equal(record.result.eligible, 999);
assert.equal(record.result.excluded, 3);
const report = {
  node: process.version,
  protocol: record.manifest.version,
  source: dataset.id,
  method: 'Node createWalkForward after one warmup. Excludes worker transfer and file output.',
  runsMs,
  medianMs: runsMs.slice().sort((a, b) => a - b)[2],
  eligible: record.result.eligible,
  excluded: record.result.excluded,
  folds: record.result.foldResults,
};
await mkdir('proof/evidence', { recursive: true });
const output = 'proof/evidence/ten-thousand.json';
await writeFile(output, JSON.stringify(record));
const checker = fileURLToPath(new URL('verify-evidence.py', import.meta.url));
execFileSync('python3', [checker, output], { stdio: 'inherit' });
const summary = JSON.stringify(report, null, 2);
await writeFile('proof/evidence/timings.json', summary + '\n');
console.log(summary);
