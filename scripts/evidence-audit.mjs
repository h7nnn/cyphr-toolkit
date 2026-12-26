// Exercise the independent auditor on production records, including exclusions
// and deliberate changes to reported outcomes. No external data or services.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createFixture, createWalkForward } from '../src/evidence.ts';

const checker = fileURLToPath(new URL('verify-evidence.py', import.meta.url));
function audit(record, rejection) {
  const { status, stderr, stdout } = spawnSync('python3', [checker, '-'], {
    input: JSON.stringify(record),
    encoding: 'utf8',
  });
  if (rejection) {
    assert.equal(status, 1, 'accepted a modified record');
    assert.match(stderr, rejection);
  } else {
    assert.equal(status, 0, stderr);
    console.log(stdout.trim());
  }
}

const matched = await createFixture();
audit(matched);
audit(await createFixture('tie'));
for (const [change, failure] of [
  [(x) => x.windows[0].knownIndex++, /window 1/i],
  [(x) => x.result.events[0].twin.touchBars.pop(), /touchBars/],
  [(x) => (x.result.events[0].methodRaw = '23603.38'), /methodRaw/],
  [(x) => (x.result.events[0].methodLevel = '23603.39'), /methodLevel/],
  [(x) => x.result.events[0].ensembleTouches++, /ensembleTouches/],
  [(x) => x.result.eligible--, /eligible/],
  [(x) => x.result.foldResults[0].methodTouches++, /foldResults/],
  [(x) => x.result.ensemble[4].touches++, /seed/],
  [(x) => (x.result.differencePP = 0), /differencePP/],
]) {
  const altered = structuredClone(matched);
  change(altered);
  audit(altered, failure);
}

// In three 20-bar folds, both a high and a low are confirmed. The gap
// preceding row 65 affects the high. Missing row 91 affects the low.
const bars = Array.from({ length: 120 }, (_, i) => {
  const close = i % 20 === 4 ? 105 : i % 20 === 12 ? 95 : 100;
  return {
    timestamp: new Date(Date.UTC(2026, 0, 1, 0, i + Number(i >= 65))).toISOString(),
    open: close,
    high: i === 91 ? null : close + 1,
    low: close - 1,
    close,
  };
});
for (const anchorRule of ['confirmed-high', 'confirmed-low', 'bar-close']) {
  const record = await createWalkForward(
    { bars, synthetic: true }, { anchorRule, expectedStepMinutes: '1', tolerancePct: '0' },
  );
  if (anchorRule !== 'bar-close') assert.equal(record.result.excluded, 1);
  audit(record);
}
for (const tick of ['0.5', '3.5', '200', '0.00000000001']) {
  // 100 + 10 + 0.25 = 110.25 is exactly halfway between two half-unit ticks.
  // 3.5 tests a fractional tick, 200 an empty grid, and 10^-11 multiword draws.
  const record = await createWalkForward(
    { bars, synthetic: true }, { tick, horizon: 3, seed: 0xffffffff },
  );
  if (tick === '0.5') assert.equal(record.result.events[0].methodLevel, '110.0');
  if (tick === '200') assert.equal(record.result.eligible, 0);
  audit(record);
}
// The old app can reproduce this record, but exact prices refute its first hit.
const old = JSON.parse(readFileSync(new URL('../tests/fixtures/paired-rotation-v1.json', import.meta.url)));
audit(old, /methodLevel/);
const recalculated = await createWalkForward(old.dataset, old.manifest.settings);
audit(recalculated);
recalculated.result.holmAdjustedP = 0.001;
audit(recalculated, /No ensemble variation/);
for (const close of ['100.' + '0'.repeat(239) + '1', '99.' + '9'.repeat(240)]) {
  const bars = old.dataset.bars.map((bar) => ({ ...bar, close }));
  audit(await createWalkForward({ bars, synthetic: true }, { horizon: 1, tick: '0.0625' }));
}
console.log('PASS 12 paired experiments, 10 rejected alterations and a detected legacy false touch');
