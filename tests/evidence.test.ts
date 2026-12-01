import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createFixture,
  createWalkForward,
  runFromRecord,
  observeLevel,
  holmAdjust,
  type EvidenceBar,
  type EvidenceRecord,
} from '../src/evidence';

const stamp = (i: number) => new Date(Date.UTC(2026, 5, 1) + i * 60000).toISOString();
const bar = (i: number, o: number, h: number, l: number, c: number): EvidenceBar => ({
  timestamp: stamp(i),
  open: o,
  high: h,
  low: l,
  close: c,
});
function uniformBars(n: number): EvidenceBar[] {
  return Array.from({ length: n }, (_, i) => {
    const c = 100 + (i % 12 <= 6 ? i % 12 : 12 - (i % 12));
    return bar(i, c, c + 4, c - 2, c);
  });
}
const fixture = createFixture('reversed');
test('independent four-bar observations reproduce the control-higher and tied fixtures', async () => {
  const a = await fixture,
    b = await createFixture('tie');
  for (const [rec, method, twin, checksum] of [
    [a, 8, 9, '8f714e27e9c1f87ea799c93d6f7c9145da60ac4f33db9a8b61bc5e001acce856'],
    [b, 8, 8, '45ff405d74df251811f49fc1474106c0c2fa397dae56b92fa7f36596d4910b88'],
  ] as const) {
    assert.equal(rec.result.eligible, 24);
    assert.equal(rec.result.excluded, 0);
    assert.equal(rec.result.methodTouches, method);
    assert.equal(rec.result.twinTouches, twin);
    assert.equal(rec.result.status, 'Insufficient data');
    assert.equal(rec.dataset.checksum, checksum);
    assert.equal(rec.result.events.filter((e) => e.method!.firstTouch !== null).length, method);
    assert.equal(rec.result.events.filter((e) => e.twin!.firstTouch !== null).length, twin);
    assert.equal(rec.dataset.bars.length, 24 * 5);
    assert.equal(rec.result.ensemble.length, 16);
    assert.ok(
      rec.result.events.every((e) => +e.twinLevel! >= +e.bandLow! && +e.twinLevel! <= +e.bandHigh!),
    );
  }
  assert.equal(a.result.differencePP!.toFixed(1), '-4.2');
  assert.equal(b.result.differencePP, 0);
  assert.notEqual(a.dataset.checksum, b.dataset.checksum);
});
test('record reruns from exported OHLC, settings and seeds. Data, manifest and event changes are detected', async () => {
  const original = await fixture;
  const copy = JSON.parse(JSON.stringify(original)) as EvidenceRecord;
  assert.deepEqual(await runFromRecord(copy), original);
  copy.dataset.bars[4].volume = '1';
  await assert.rejects(runFromRecord(copy), /Dataset checksum/);
  const m = structuredClone(original);
  m.manifest.settings.seed++;
  await assert.rejects(runFromRecord(m), /manifest or window/);
  const event = structuredClone(original);
  event.result.twinTouches = 0;
  await assert.rejects(runFromRecord(event), /event ledger/);
});
test('inclusive endpoints, one first touch, gap crossings and missing rows are distinguishable', () => {
  const touches = observeLevel(
    '100',
    '1',
    [bar(1, 96, 99, 95, 98), bar(2, 102, 104, 101, 102)],
    '95',
  );
  assert.equal(touches.firstTouch, 1);
  assert.deepEqual(touches.touchBars, [1, 2]);
  assert.equal(touches.minDistance, '1');
  assert.deepEqual(touches.gapBars, []);
  const gap = observeLevel(
    '100',
    '0',
    [bar(1, 102, 104, 101, 103), bar(2, 103, 104, 102, 103)],
    '99',
  );
  assert.equal(gap.firstTouch, null);
  assert.deepEqual(gap.gapBars, [1]);
  assert.equal(gap.minDistance, '1');
  assert.throws(
    () => observeLevel('100', '0', [{ ...bar(1, 99, 102, 98, 100), low: null }], '98'),
    /Missing/,
  );
});
test('walk-forward freezes expanding train, purge, embargo and nonoverlapping held-out windows', async () => {
  const rec = await createWalkForward(
    { bars: uniformBars(480), symbol: 'TEST', timeframe: '1 min' },
    { horizon: 4, tolerancePct: '0', expectedStepMinutes: '1' },
  );
  const m = rec.manifest,
    s = m.settings;
  assert.equal(m.folds.length, 3);
  assert.equal(rec.dataset.synthetic, false);
  for (const f of m.folds) {
    assert.ok(f.train![1] + s.horizon < f.validation![0]);
    assert.ok(f.validation![1] + s.horizon < f.test[0]);
    const w = rec.windows.filter((w) => w.fold === f.id && !w.exclusion);
    assert.ok(
      w.every(
        (x) => x.knownIndex >= f.test[0] && x.lastIndex <= f.test[1] && x.firstIndex > x.knownIndex,
      ),
    );
    assert.ok(w.every((v, i) => !i || v.firstIndex > w[i - 1].lastIndex));
  }
  assert.ok(m.folds.every((f) => f.train![1] < m.folds.at(-1)!.test[0]));
  assert.deepEqual((await runFromRecord(rec)).result, rec.result);
  assert.equal(
    rec.result.foldResults.reduce((x, f) => x + f.eligible, 0),
    rec.result.eligible,
  );
});
test('confirmed close pivots enter only after confirmation', async () => {
  const r = await createWalkForward(
    { bars: uniformBars(360) },
    { anchorRule: 'confirmed-high', horizon: 4 },
  );
  assert.ok(r.result.eligible > 0);
  for (const w of r.windows) {
    assert.equal(w.knownIndex, w.anchorIndex + 2);
    assert.equal(w.firstIndex, w.knownIndex + 1);
    const prices = r.dataset.bars
      .slice(w.anchorIndex - 2, w.anchorIndex + 3)
      .map((b) => Number(b.close));
    assert.ok(prices.every((v, i) => i === 2 || v < prices[2]));
  }
});
test('declared cadence excludes missing bars, ambiguous timestamps and duplicates fail with a field reason', async () => {
  const data = uniformBars(210),
    reference = await createWalkForward({ bars: data }, { horizon: 4 });
  const first = reference.windows[0].firstIndex;
  const incomplete = data.map((b, i) => (i === first ? { ...b, low: null } : b));
  const changed = await createWalkForward({ bars: incomplete }, { horizon: 4 });
  assert.equal(changed.result.events[0].exclusion, 'Missing forward OHLC');
  assert.equal(changed.result.eligible, reference.result.eligible - 1);
  const gap = data.map((b, i) => (i >= first ? { ...b, timestamp: stamp(i + 1) } : b));
  assert.equal(
    (await createWalkForward({ bars: gap }, { expectedStepMinutes: '1' })).result.events[0]
      .exclusion,
    'Missing bar on declared cadence',
  );
  await assert.rejects(createWalkForward({ bars: [data[0], data[0]] }), /unique/);
  await assert.rejects(
    createWalkForward({ bars: [{ ...data[0], timestamp: '2026-01-01T12:30' }] }),
    /Timezone offset/,
  );
  await assert.rejects(createWalkForward({ bars: data }, { horizon: 0 }), /Horizon/);
});
test('tiny datasets retain an unavailable denominator and Holm preserves ordering', async () => {
  const r = await createWalkForward({ bars: uniformBars(4) });
  assert.equal(r.result.methodTouches, 0);
  assert.equal(r.result.eligible, 0);
  assert.equal(r.result.differencePP, null);
  assert.equal(r.result.interval95, null);
  assert.equal(r.result.status, 'Insufficient data');
  const q = holmAdjust([0.04, 0.002, 0.015]);
  assert.deepEqual(q, [0.04, 0.006, 0.03]);
});
test('coarse comparator grid excludes a paired window without choosing a favorable replacement', async () => {
  const data = uniformBars(170);
  const r = await createWalkForward({ bars: data }, { tick: '1000000' });
  assert.equal(r.result.eligible, 0);
  assert.ok(r.result.events.some((e) => e.exclusion === 'No admissible comparator tick'));
});

test('the research worker scores both fixtures, reopens a 10,000-bar forward manifest, and can be cancelled', async () => {
  const { Worker } = await import('node:worker_threads');
  const registerURL = import.meta.resolve('tsx/esm/api');
  const workerURL = new URL('../src/evidence.worker.ts', import.meta.url).href;
  const source = `import {parentPort} from 'node:worker_threads';
    import {register} from ${JSON.stringify(registerURL)}; register();
    globalThis.self=globalThis; globalThis.postMessage=value=>parentPort.postMessage(value);
    await import(${JSON.stringify(workerURL)});
    parentPort.on('message',data=>self.onmessage({data}));`;
  const newWorker = () => new Worker(new URL('data:text/javascript,' + encodeURIComponent(source)));
  const runner = newWorker();
  async function message(payload: unknown): Promise<EvidenceRecord> {
    return new Promise((resolve, reject) => {
      runner.once('message', (reply: { record?: EvidenceRecord; error?: string }) =>
        reply.record ? resolve(reply.record) : reject(new Error(reply.error)),
      );
      runner.postMessage(payload);
    });
  }
  try {
    const reversed = await message({ type: 'fixture', mode: 'reversed' }),
      tie = await message({ type: 'fixture', mode: 'tie' });
    assert.equal(reversed.result.twinTouches - reversed.result.methodTouches, 1);
    assert.equal(tie.result.differencePP, 0);
    const job = {
      type: 'walk',
      dataset: { bars: uniformBars(10000), id: 'ten-thousand-rows' },
      settings: { horizon: 4 },
    };
    const actual = await message(job);
    assert.ok(actual.result.eligible >= 990);
    const rerun = await message({ type: 'rerun', record: actual });
    assert.equal(rerun.manifestChecksum, actual.manifestChecksum);
    assert.deepEqual(rerun.result, actual.result);
    const old = newWorker();
    let published = false;
    old.on('message', () => {
      published = true;
    });
    old.postMessage(job);
    await old.terminate();
    assert.equal(published, false);
  } finally {
    await runner.terminate();
  }
});
