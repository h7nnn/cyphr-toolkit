import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate, getMethod, type CatalogContext, type Values } from '../src/catalog';
import { CatalogError, type CatalogBar } from '../src/catalog-types';
import { Decimal } from '../src/core';

const study = { inputSource: 'attached study only' };
function closes(
  values: (number | string)[],
  volumes?: (number | null)[],
  spans?: number[],
): CatalogBar[] {
  return values.map((value, i) => ({
    timestamp: new Date(Date.UTC(2024, 0, i + 1, 16)).toISOString(),
    open: String(value),
    high: new Decimal(value).plus(spans?.[i] ?? 1).toString(),
    low: String(value),
    close: String(value),
    ...(volumes?.[i] != null ? { volume: String(volumes[i]) } : {}),
  }));
}
function context(bars: CatalogBar[]): CatalogContext {
  return {
    bars,
    datasetId: 'test-tape',
    symbol: 'TEST',
    source: 'local',
    unit: 'USD',
    zone: 'UTC',
  };
}
function checkField(fn: () => unknown, key: string) {
  assert.throws(fn, (err) => err instanceof CatalogError && err.field === key);
}

test('all four research methods have public aliases, evidence origin and an offline worked ledger', () => {
  for (const [id, alias] of [
    ['volume-range', 'volume of sales'],
    ['close-balance', 'how to balance a stock'],
    ['campaign-comparison', 'reaction duration'],
    ['relative-strength', 'comparative strength'],
  ] as const) {
    assert.equal(getMethod(alias)?.id, id);
    const result = calculate(id);
    assert.match(String(result.metadata?.dataOrigin), /synthetic/i);
    assert.match(String(result.metadata?.source), /Stock Selector/);
    assert.ok(result.rawRows.length > 0);
    assert.ok(result.rawRows.every((row) => row.length === result.columns.length));
  }
});

test('volume and range use only the previous complete window, expose units, sample and denominator', () => {
  const bars = closes([100, 100, 100, 100, 100], [10, 20, 30, 100, 9999], [2, 4, 6, 10, 1000]);
  const fields = { ...study, asOfBar: '4', lookback: '3', volumeUnit: 'contracts' };
  const full = calculate('volume-range', fields, context(bars));
  const prefix = calculate('volume-range', fields, context(bars.slice(0, 4)));
  assert.deepEqual(full, prefix);
  assert.equal(full.metadata?.rangeRatio, '2.5');
  assert.equal(full.metadata?.volumeRatio, '5');
  assert.equal(full.metadata?.volumeMean, '20');
  assert.equal(full.metadata?.rangeMean, '4');
  assert.equal(full.metadata?.dataOrigin, 'Local study · TEST');
  assert.equal(full.rawRows.length, 5);
  assert.match(full.columns[1], /USD/);
  assert.match(full.columns[2], /contracts/);
  assert.deepEqual(full.rawRows[0].slice(1), ['10', '100', '2.5', '5']);
});

test('volume treats missing, short prior history, actual zero and a zero baseline separately', () => {
  const fields = { ...study, lookback: '2' };
  const run = (volumes: (number | null)[]) =>
    calculate(
      'volume-range',
      fields,
      context(
        closes(
          volumes.map(() => 100),
          volumes,
        ),
      ),
    );
  const missingPrior = run([10, null, 40]);
  assert.equal(missingPrior.metadata?.volumeMean, null);
  assert.equal(missingPrior.metadata?.priorVolumeCoverage, '1/2');
  assert.equal(missingPrior.metadata?.rangeRatio, '1');
  const missingCurrent = run([0, 10, null]);
  assert.equal(missingCurrent.metadata?.volumeMean, '5');
  assert.equal(missingCurrent.metadata?.volumeRatio, null);
  assert.equal(missingCurrent.rawRows[0][4], 'Current value missing');
  assert.equal(run([0, 0, 20]).rawRows[0][4], 'Zero prior mean');
  assert.equal(run([0, 10, 0]).metadata?.volumeRatio, '0');
  assert.equal(run([30]).metadata?.priorRangeCoverage, '0/2');
  checkField(() => run([5, -10, 3]), 'inputSource');
  checkField(() => calculate('volume-range', study), 'inputSource');
});

test('each run of closing credits or debits reaches its threshold once; an equal close resets it', () => {
  const closesList = [100, 99, 98, 97, 96, 96, 97, 98, 99];
  const bars = closes(closesList);
  const full = calculate('close-balance', study, context(bars));
  assert.equal(full.metadata?.thresholdEvents, 2);
  assert.equal(full.metadata?.lastDirection, 1);
  assert.deepEqual(
    full.rawRows.map((row) => row[5]),
    ['0', '1', '2', '3', '4', '0', '1', '2', '3'],
  );
  assert.equal(full.rawRows[3][6], 'Threshold reached');
  assert.equal(full.rawRows[4][6], 'Continuing run');
  assert.deepEqual(full.rawRows[5].slice(2, 6), ['0', '0', 'Unchanged', '0']);
  const late = calculate('close-balance', { ...study, showRows: '2', asOfBar: '5' }, context(bars));
  assert.deepEqual(late.rawRows, full.rawRows.slice(3, 5));
  assert.equal(late.metadata?.thresholdEvents, 1);
  const one = calculate('close-balance', { ...study, threshold: '1', asOfBar: '2' }, context(bars));
  assert.equal(one.metadata?.thresholdEvents, 1);
});

test('two campaigns use observed closes, elapsed bar intervals, clock time and disjoint volume attribution', () => {
  const bars = closes([100, 104, 110, 107, 99, 95, 10000], [900, 10, 20, 30, 40, 50, 800]);
  const fields = { ...study, startA: '1', endA: '3', startB: '3', endB: '6' };
  const full = calculate('campaign-comparison', fields, context(bars));
  assert.deepEqual(full, calculate('campaign-comparison', fields, context(bars.slice(0, 6))));
  const metric = (row: string) => full.rawRows.find((r) => r[0] === row)?.slice(1);
  assert.deepEqual(metric('Elapsed · bar intervals'), ['2', '3', '1']);
  assert.deepEqual(metric('Elapsed · clock hours'), ['48', '72', '24']);
  assert.deepEqual(metric('Signed move · USD'), ['10', '-15', '-25']);
  assert.deepEqual(metric('Signed rate · USD/bar'), ['5', '-5', '-10']);
  assert.deepEqual(metric('Absolute move · USD'), ['10', '15', '5']);
  assert.equal(full.metadata?.volumeA, '30');
  assert.equal(full.metadata?.volumeB, '120');
  assert.equal(full.metadata?.observedThrough, 6);
  assert.equal(full.metadata?.priceBasis, 'observed closes');
});

test('campaigns report partial volume, small samples, zero totals and invalid overlaps', () => {
  const bars = closes([8, 7, 8, 9, 10], [20, 0, 0, null, 10]);
  const auto = calculate('campaign-comparison', study, context(bars));
  assert.equal(auto.metadata?.volumeA, '0');
  assert.equal(auto.metadata?.volumeB, null);
  assert.equal(auto.metadata?.startA, 1);
  assert.equal(auto.metadata?.startB, 3);
  assert.equal(auto.metadata?.endB, 5);
  assert.equal(auto.rawRows.find((r) => r[0].includes('Volume coverage'))?.[2], '1/2');
  const short = calculate('campaign-comparison', study, context(bars.slice(0, 2)));
  assert.equal(short.metadata?.status, 'insufficient history');
  checkField(
    () =>
      calculate(
        'campaign-comparison',
        { ...study, startA: '1', endA: '3', startB: '2', endB: '4' },
        context(bars),
      ),
    'startB',
  );
  checkField(
    () => calculate('campaign-comparison', { ...study, startA: '1' }, context(bars)),
    'endA',
  );
});

test('relative strength anchors on the first common observation even when the displayed table is short', () => {
  const result = calculate('relative-strength', { showRows: '1' });
  assert.equal(result.metadata?.baseAt, '2024-01-02');
  assert.equal(result.metadata?.common, 4);
  assert.equal(result.metadata?.unmatchedA, 1);
  assert.equal(result.metadata?.unmatchedB, 0);
  assert.deepEqual(result.rawRows[0], ['2024-01-08', '108', '200', '108', '100', '8']);
  const cutoff = calculate('relative-strength', { through: '2024-01-05' });
  assert.equal(cutoff.metadata?.common, 3);
  assert.equal(cutoff.metadata?.observedAt, '2024-01-05');
  assert.equal(cutoff.metadata?.gap, '4');
});

test('explicit UTC offsets join at the same instant, while distinct date conventions stay separate', () => {
  const bars = closes([100, 120]);
  const inputs = {
    primarySource: 'attached study',
    labelB: 'Independent series',
    seriesB: '2024-01-01T11:00:00-05:00,50\n2024-01-02T21:30:00+05:30,60',
  };
  const result = calculate('relative-strength', inputs, context(bars));
  assert.deepEqual(result.rawRows[1], ['2024-01-02T16:00:00.000Z', '120', '60', '120', '120', '0']);
  assert.equal(result.metadata?.datasetId, 'test-tape');
  assert.equal(result.metadata?.priceAOrigin, 'local study');
  assert.equal(result.metadata?.priceBOrigin, 'entered ledger');
  checkField(
    () => calculate('relative-strength', { ...inputs, seriesB: '2024-01-01,50' }, context(bars)),
    'seriesB',
  );
  checkField(
    () => calculate('relative-strength', { ...inputs, through: '2024-01-02' }, context(bars)),
    'through',
  );
  checkField(
    () =>
      calculate(
        'relative-strength',
        { ...inputs, seriesB: '2024-01-01T16:00:00,50' },
        context(bars),
      ),
    'seriesB',
  );
});

test('unmatched records, duplicate dates, impossible dates, and nonpositive common bases have distinct outcomes', () => {
  const run = (inputs: Values) => calculate('relative-strength', inputs);
  const unmatched = run({ seriesA: '2024-03-01,10', seriesB: '2024-03-02,20' });
  assert.equal(unmatched.metadata?.common, 0);
  assert.equal(unmatched.metadata?.gap, null);
  checkField(() => run({ seriesA: '2024-02-30,10' }), 'seriesA');
  checkField(() => run({ seriesB: '2024-01-02,10\n2024-01-02,12' }), 'seriesB');
  checkField(() => run({ seriesA: '2024-01-02,0' }), 'seriesA');
  checkField(() => run({ seriesA: '2024-01-02,NaN' }), 'seriesA');
  checkField(() => run({ primarySource: 'attached study' }), 'primarySource');
  const negative = run({ seriesA: '2024-01-02,10\n2024-01-03,-1' });
  assert.equal(negative.rawRows[1][3], '-10');
});

test('volume retains high precision and independent scale units for small quoted price changes', () => {
  const bars = [
    {
      open: '0.00000100',
      close: '0.00000100',
      low: '0.00000090',
      high: '0.00000110',
      volume: '10',
    },
    {
      open: '0.00000100',
      close: '0.00000100',
      low: '0.00000095',
      high: '0.00000105',
      volume: '15',
    },
  ];
  const result = calculate('volume-range', { ...study, lookback: '1' }, context(bars));
  assert.equal(result.metadata?.rangeRatio, '0.5');
  assert.equal(result.metadata?.volumeRatio, '1.5');
  assert.equal(result.rawRows[0][1], '0.0000001');
});

test('paired price diagrams break after unmatched input in either ledger and leave joint calendar gaps untouched', () => {
  const seriesA = '2024-01-01,100\n2024-01-02,102\n2024-01-03,103\n2024-01-05,105\n2024-01-09,109';
  const seriesB = '2024-01-01,200\n2024-01-03,203\n2024-01-04,204\n2024-01-05,205\n2024-01-09,209';
  const all = calculate('relative-strength', { seriesA, seriesB });
  assert.deepEqual(all.metadata?.breakBefore, ['2024-01-03', '2024-01-05']);
  const end = calculate('relative-strength', { seriesA, seriesB, showRows: '2' });
  assert.deepEqual(end.metadata?.breakBefore, ['2024-01-05']);
  const prefix = calculate('relative-strength', { seriesA, seriesB, through: '2024-01-01' });
  assert.deepEqual(prefix.metadata?.breakBefore, []);
});
