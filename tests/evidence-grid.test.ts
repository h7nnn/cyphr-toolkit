import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { changedWindows, createWalkForward, runFromRecord, type EvidenceRecord } from '../src/evidence';

// Captured from paired-rotation-1.0.0 before the grid correction. The
// anchor lies just above 100, the wick ends at 110.20, tick is 0.50.
const saved: EvidenceRecord = JSON.parse(
  readFileSync(new URL('./fixtures/paired-rotation-v1.json', import.meta.url), 'utf8'),
);

test('legacy Evidence imports reproduce the original ledger without rewriting its version', async () => {
  assert.equal(saved.manifest.version, 'paired-rotation-1.0.0');
  assert.equal(saved.result.methodTouches, 1);
  assert.deepEqual(await runFromRecord(saved), saved);
});

test('the working root determines the tick before the 50-digit trace can create a false tie', async () => {
  const current = await createWalkForward(saved.dataset, saved.manifest.settings);
  const row = current.result.events[0];
  assert.equal(row.methodRaw, '110.25');
  assert.equal(row.methodLevel, '110.5');
  assert.equal(current.result.methodTouches, 0);
  assert.equal(row.method?.minDistance, '0.3');
  assert.equal(current.manifest.version, 'paired-rotation-1.1.0');
  assert.deepEqual(await runFromRecord(current), current);
});

test('directed rounding at the two ends keeps only ticks inside the closed comparator band', async () => {
  // At exactly 100 the edges are 105.0625 and 115.5625. Moving the
  // anchor by one last decimal excludes the corresponding endpoint.
  for (const places of [50, 240]) {
    for (const [close, low, high, method] of [
      ['100', '105.0625', '115.5625', '110.2500'],
      ['100.' + '0'.repeat(places - 1) + '1', '105.1250', '115.5625', '110.2500'],
      ['99.' + '9'.repeat(places), '105.0625', '115.5000', '110.2500'],
    ]) {
      const bars = saved.dataset.bars.map((b) => ({ ...b, close }));
      const record = await createWalkForward(
        { bars, synthetic: true },
        { ...saved.manifest.settings, tick: '0.0625' },
      );
      const event = record.result.events[0];
      assert.equal(event.bandLow, low);
      assert.equal(event.bandHigh, high);
      assert.equal(event.methodLevel, method);
    }
  }
});

test('the comparison aligns windows, isolates the changed touch and refuses a different study', async () => {
  const current = await createWalkForward(saved.dataset, saved.manifest.settings);
  assert.deepEqual(changedWindows(saved, current), [1]);
  assert.deepEqual(changedWindows(current, structuredClone(current)), []);
  const other = structuredClone(current);
  other.manifest.settings.seed++;
  assert.throws(() => changedWindows(saved, other), /same inputs/);
  const misaligned = structuredClone(current);
  misaligned.windows[0].knownIndex--;
  assert.throws(() => changedWindows(saved, misaligned), /same observations/);
  const unrelated = structuredClone(current);
  unrelated.dataset.checksum = 'other';
  assert.throws(() => changedWindows(saved, unrelated), /same inputs/);
});

// Deliberately repetitive artificial input enters the local-data path to
// exercise its decision rule. Within a fold every resample gives the same mean.
for (const uniform of [true, false]) {
  test('withhold inference without within-fold variation, identical folds = ' + uniform, async () => {
    const bars = Array.from({ length: 1200 }, (_, i) => {
      const hitFold = uniform || i < 800 || i >= 1000;
      const value = i % 2 && hitFold ? '110.25' : '100';
      return {
        open: value, high: value, low: value, close: value,
        timestamp: new Date(Date.UTC(2024, 5, 4, 0, i)).toISOString(),
      };
    });
    const { result } = await createWalkForward({ bars }, {
      tick: '0.000000001', tolerancePct: '0', horizon: 1,
    });
    assert.equal(result.eligible, 300);
    assert.equal(result.methodTouches, uniform ? 300 : 200);
    assert.equal(result.twinTouches, 0);
    assert.equal(result.ensemble.every((e) => e.touches === 0), true);
    assert.equal(result.interval95, null);
    assert.equal(result.ensembleInterval95, null);
    assert.equal(result.holmAdjustedP, null);
    assert.equal(result.status, 'Insufficient data');
    assert.match(result.statusReason, /variation/);
  });
}
