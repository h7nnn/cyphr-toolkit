import test from 'node:test';
import assert from 'node:assert/strict';
import { seasonalExtremes } from '../src/seasonal-extremes';
import {
  type CatalogBar,
  type CatalogContext,
  type Values,
  CatalogError,
} from '../src/catalog-types';

const defaults = Object.fromEntries(seasonalExtremes.fields.map((f) => [f.key, f.default]));
function run(inputs: Values = {}, bars?: CatalogBar[], zone = 'UTC') {
  const c: CatalogContext = bars
    ? {
        bars,
        zone,
        datasetId: 'season-sample',
        unit: 'cents/bushel',
        symbol: 'TEST',
        source: 'local',
      }
    : {};
  return seasonalExtremes.run({ ...defaults, ...inputs }, c);
}
function bar(timestamp: string, high: string, low: string): CatalogBar {
  return { timestamp, open: low, high, low, close: high };
}
const tableByMonth = { seasonView: 'month counts' };

test('synthetic annual ledger labels its observed years, quote units and partial coverage', () => {
  const r = run();
  assert.equal(r.metadata?.dataOrigin, 'Synthetic multi-year example');
  assert.equal(r.metadata?.sourceRecord, 'commodities-season');
  assert.equal(r.metadata?.selectedBars, 28);
  assert.equal(r.metadata?.observedYears, 3);
  assert.equal(r.metadata?.partialYears, 1);
  assert.ok(r.rows.every((row) => row.length === r.columns.length));
  assert.deepEqual(
    r.rawRows.map((row) => [row[0], row[2], row[4], row[6]]),
    [
      ['2022', '12', '122', '100'],
      ['2023', '12', '122', '94'],
      ['2024', '4', '116', '108'],
    ],
  );
  assert.match(r.rawRows[2][8], /Partial/);
  assert.match(r.rawRows[0][8], /sessions unverified/);
});

test('the same instants can lie in different civil years and preserve actual UTC observation provenance', () => {
  const bars = [
    bar('2023-12-31T23:30:00Z', '10.00000000001', '7'),
    bar('2024-01-01T00:30:00Z', '12.00000000001', '6'),
    bar('2024-01-01T09:00:00Z', '8', '7'),
  ];
  const local = run({}, bars, 'America/Los_Angeles');
  const utc = run({}, bars);
  assert.equal(local.rawRows[0][2], '2');
  assert.equal(utc.rawRows[0][2], '1');
  assert.equal(local.rawRows[0][4], '12.00000000001');
  assert.equal(local.rawRows[0][5], '2023-12-31 / 2024-01-01T00:30:00.000Z');
  assert.equal(local.rawRows[0][7], '2023-12-31 / 2024-01-01T00:30:00.000Z');
  assert.equal(local.metadata?.dataOrigin, 'Local study · TEST');
  assert.match(local.columns[4], /cents\/bushel/);
});

test('repeated extrema keep the earliest instant and partial years immediately yield a valid row', () => {
  const bars = [
    bar('2024-02-01T10:00:00Z', '4.5', '1.25'),
    bar('2024-02-01T11:00:00Z', '4.5', '1.25'),
    bar('2024-12-31T23:00:00Z', '9', '0'),
  ];
  const prefix = run({ asOfBar: '2' }, bars);
  assert.deepEqual(prefix, run({}, bars.slice(0, 2)));
  assert.equal(prefix.rawRows[0][3], '1/12 · 02');
  assert.equal(prefix.rawRows[0][5], '2024-02-01 / 2024-02-01T10:00:00.000Z');
  assert.equal(prefix.rawRows[0][7], prefix.rawRows[0][5]);
  const one = run({}, bars.slice(0, 1));
  assert.equal(one.metadata?.observedYears, 1);
  assert.equal(one.metadata?.partialYears, 1);
});

test('month counts expose their observed-year denominator and how many years actually sample each month', () => {
  const all = run(tableByMonth);
  const two = run({ ...tableByMonth, yearPool: 'years with all 12 months sampled' });
  assert.deepEqual(all.rawRows[2], ['March', '3', '3', '1', '0', '1/3', '0/3']);
  assert.deepEqual(all.rawRows[5], ['June', '2', '3', '1', '0', '1/3', '0/3']);
  assert.deepEqual(two.rawRows[2], ['March', '2', '2', '0', '0', '0/2', '0/2']);
  assert.equal(
    all.rawRows.reduce((n, row) => n + Number(row[3]), 0),
    3,
  );
  assert.equal(
    all.rawRows.reduce((n, row) => n + Number(row[4]), 0),
    3,
  );
  const none = run({
    ...tableByMonth,
    yearFrom: '2024',
    yearPool: 'years with all 12 months sampled',
  });
  assert.equal(none.metadata?.denominatorYears, 0);
  assert.equal(none.rawRows[2][5], 'No eligible years');
});

test('year filters disclose calendar gaps, skip wholly absent years, and reject reversed bounds', () => {
  const bars = [bar('2020-02-01', '3', '1'), bar('2023-07-01', '6', '2')];
  const period = run({ yearFrom: '2020', yearTo: '2024' }, bars);
  assert.equal(period.metadata?.unsampledYears, 3);
  assert.deepEqual(
    period.rawRows.map((r) => r[0]),
    ['2020', '2023'],
  );
  const absent = run({ yearFrom: '2021', yearTo: '2022' }, bars);
  assert.equal(absent.metadata?.observedYears, 0);
  assert.equal(absent.metadata?.unsampledYears, 2);
  assert.equal(absent.rawRows[0][0], 'No observed year');
  assert.throws(
    () => run({ yearFrom: '2022', yearTo: '2021' }, bars),
    (e) => e instanceof CatalogError && e.field === 'yearTo',
  );
});

test('invalid source data fails beside its input and data after the cutoff stays unobserved', () => {
  const first = bar('2025-01-01', '3', '1');
  const invalidTime = bar('2025-02-31', '50', '40');
  const badRange = bar('2025-05-31', '4', '5');
  const onSource = (e: unknown) => e instanceof CatalogError && e.field === 'inputSource';
  assert.doesNotThrow(() => run({ asOfBar: '1' }, [first, invalidTime]));
  assert.throws(() => run({}, [first, first]), onSource);
  assert.throws(() => run({}, [first, invalidTime]), onSource);
  assert.throws(() => run({}, [badRange]), onSource);
  assert.throws(() => run({}, [first], 'Missing/Place'), onSource);
  assert.throws(() => run({ inputSource: 'attached study only' }), onSource);
});
