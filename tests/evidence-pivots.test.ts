import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  createWalkForward,
  runFromRecord,
  usesLegacyPivotEligibility,
  type EvidenceBar,
  type EvidenceRecord,
  changedWindows,
} from '../src/evidence';

// Each forward fold has one strict pivot, confirmed two observations after its centre.
function pivotBars(direction: 'confirmed-high' | 'confirmed-low', gapAt = Infinity): EvidenceBar[] {
  return Array.from({ length: 72 }, (_, i) => {
    const close = i % 12 === 4 ? (direction === 'confirmed-high' ? 105 : 95) : 100;
    return {
      timestamp: new Date(Date.UTC(2026, 0, 1, 0, i + Number(i >= gapAt))).toISOString(),
      open: close,
      high: close + 1,
      low: close - 1,
      close,
    };
  });
}

for (const anchorRule of ['confirmed-high', 'confirmed-low'] as const) {
  const settings = { anchorRule, expectedStepMinutes: '1' };
  test(`${anchorRule} checks spacing across all five pivot bars`, async () => {
    const clean = await createWalkForward({ bars: pivotBars(anchorRule) }, settings);
    assert.equal(usesLegacyPivotEligibility(clean.manifest), false);
    assert.equal(clean.result.eligible, 3);
    const { anchorIndex, knownIndex } = clean.windows[0];
    assert.equal(anchorIndex, 40);
    assert.equal(knownIndex, 42);
    // A gap immediately before the five-bar selection does not affect the pivot.
    const before = await createWalkForward(
      { bars: pivotBars(anchorRule, anchorIndex - 2) },
      settings,
    );
    assert.equal(before.result.eligible, 3);
    for (let i = anchorIndex - 1; i <= knownIndex; i++) {
      const bars = pivotBars(anchorRule, i);
      const rec = await createWalkForward({ bars }, settings);
      assert.equal(rec.windows[0].exclusion, 'Missing bar on declared cadence');
      assert.equal(rec.result.events[0].exclusion, rec.windows[0].exclusion);
      assert.equal(rec.result.events[0].method, null);
      assert.equal(rec.result.events[0].twin, null);
      assert.equal(rec.result.foldResults[0].eligible, 0);
      assert.equal(rec.result.eligible, 2);
      assert.equal(rec.result.excluded, 1);
      assert.deepEqual(rec.windows.slice(1), clean.windows.slice(1));
      assert.deepEqual(await runFromRecord(JSON.parse(JSON.stringify(rec))), rec);
      const observed = await createWalkForward({ bars }, { anchorRule });
      assert.equal(observed.result.eligible, 3);
    }
  });

  test(`${anchorRule} excludes incomplete OHLC even when closes establish a pivot`, async () => {
    for (const i of [38, 39, 41]) {
      const bars = pivotBars(anchorRule);
      bars[i].low = null;
      const rec = await createWalkForward({ bars }, { anchorRule });
      assert.equal(rec.windows[0].exclusion, 'Missing pivot OHLC');
      assert.equal(rec.result.eligible, 2);
      assert.equal(rec.result.excluded, 1);
    }
  });
}

test('an earlier pivot experiment reproduces its saved eligibility and verifies the ledger', async () => {
  // Both archived fixtures were generated with the original ca77c2c engine.
  const old: EvidenceRecord = JSON.parse(
    readFileSync(new URL('./fixtures/paired-pivot-v1.json', import.meta.url), 'utf8'),
  );
  assert.equal(old.manifestChecksum, '1a03114d892fc7707ff6f381977ad919efc6d4ef11095681daf5e6d6f3a922c8');
  const current = await createWalkForward(old.dataset, old.manifest.settings);
  assert.deepEqual(changedWindows(old, current), [1]);
  assert.equal(current.result.events[0].exclusion, 'Missing bar on declared cadence');
  assert.equal(usesLegacyPivotEligibility(old.manifest), true);
  assert.deepEqual(await runFromRecord(old), old);
  old.result.eligible = 2;
  await assert.rejects(runFromRecord(old), /event ledger/);
});
