import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  Decimal,
  FieldError,
  decimal,
  positive,
  format,
  numberFields,
  rotation,
  ordinate,
  spiral,
  divisorLevel,
  rootSteps,
  houseLadder,
  pivots,
  overbalance,
} from '../src/core';
import {
  alwaysOpenCalendar,
  weekdayCalendar,
  syntheticCalendar,
  validateCalendar,
  civilEpoch,
  sessionStatus,
  countDate,
  normalizeTimestamp,
  parseOHLC,
  hashBars,
  syntheticBars,
  syntheticDataset,
  validateDataset,
} from '../src/data';

const golden = JSON.parse(
  readFileSync(new URL('./fixtures/engine-v1.json', import.meta.url), 'utf8'),
) as {
  rotation: {
    inputs: [string, string, string, string, string, number];
    status: 'ok' | 'outside-domain';
    raw?: string;
    display?: string;
    tickSnapped?: string;
  }[];
  divisor: { divisor: number; raw: string; display: string }[];
  house: string[];
  spiral: number[][];
  fan: string[];
  rootSteps: string[];
  civil: string;
  syntheticSession: string;
};
const hasField = (field: string) => (error: unknown) =>
  error instanceof FieldError && error.field === field;

test('continuous rotations match the independent Python decimal oracle before display and tick rounding', () => {
  for (const f of golden.rotation) {
    const r = rotation(...f.inputs);
    assert.equal(r.status, f.status, f.inputs.join(' '));
    assert.equal(r.raw, f.raw ?? null);
    assert.equal(r.display, f.display ?? null);
    assert.equal(r.tickSnapped, f.tickSnapped ?? null);
  }
  assert.equal(rotation('100', '-90').baseRoot, '10');
  assert.equal(rotation('100', '-90').shift, '-0.5');
  assert.equal(rotation('100', '-90').root, '9.5');
  assert.equal(rotation('1', '-180').root, '0');
});

test('unit conversion, inverse rotations, and independent tick ties preserve the numerical contract', () => {
  const x = rotation('23450', '90', '1', '1', '0.05');
  const units = rotation('2345000', '90', '100', '1', '5');
  assert.equal(new Decimal(x.raw!).times(100).eq(units.raw!), true);
  const angles = ['-135.5', '-45', '15', '112.5', '360', '780.25'];
  for (const p of ['319.2385', '109.005', '190000.386'])
    for (const theta of angles) {
      const forward = rotation(p, theta, '2.1', '0.87');
      const inverse = rotation(forward.raw!, new Decimal(theta).neg().toString(), '2.1', '0.87');
      assert.ok(new Decimal(inverse.raw!).minus(p).abs().lt('1e-40'), p + ' ' + theta);
    }
  assert.deepEqual(numberFields('100.025', '0.05'), {
    raw: '100.025',
    display: '100.02',
    tickSnapped: '100.00',
  });
  assert.deepEqual(numberFields('100.075', '0.05'), {
    raw: '100.075',
    display: '100.08',
    tickSnapped: '100.10',
  });
  assert.equal(numberFields('-0.025', '0.05').tickSnapped, '0.00');
  assert.equal(numberFields('0.000000015', '0.00000001', 10).tickSnapped, '0.0000000200');
});

test('field-specific errors and typed outside-domain outputs', () => {
  for (const x of ['NaN', 'Infinity', '-Infinity', '', '0xFF', '2e+', '2,400'])
    assert.throws(() => decimal(x, 'open'), hasField('open'));
  assert.throws(() => positive('0', 'q'), hasField('q'));
  assert.throws(() => rotation('-1', '90'), hasField('price'));
  assert.throws(() => rotation('5', '90', '1', '0'), hasField('m'));
  assert.throws(() => rotation('5', '3x'), hasField('angle'));
  assert.throws(() => rotation('0.25', '-180', '1', '1', '0'), hasField('tick'));
  assert.throws(() => format('5', 3.5), hasField('places'));
  assert.equal(rotation('0.000000000001', '-180').raw, null);
  assert.equal(rotation('1', '-179.99999999999999999999999999999999999999999999999').status, 'ok');
  assert.equal(
    rotation('1', '-180.00000000000000000000000000000000000000000000001').status,
    'outside-domain',
  );
});

test('oriented spiral agrees with a separate shell-index formula at all 81 coordinates', () => {
  const grid = spiral(9);
  assert.deepEqual(grid, golden.spiral);
  assert.deepEqual([grid[4][4], grid[4][5], grid[3][5], grid[5][5], grid[8][8]], [1, 2, 3, 9, 81]);
  for (const size of [1, 3, 5, 7, 11]) assert.equal(new Set(spiral(size).flat()).size, size * size);
  assert.throws(() => spiral(4), hasField('size'));
});

test('integer root steps, divisor grids, legacy lower branches, and house ladder', () => {
  assert.deepEqual(
    rootSteps('23450').map((v) => v.raw),
    golden.rootSteps,
  );
  assert.equal(rootSteps('100')[0].raw, '121');
  assert.equal(rotation('100', '360').raw, '144');
  assert.equal(rootSteps('23450')[0].raw, rotation('23450', '180').raw);
  for (const v of golden.divisor) {
    const result = divisorLevel('23450', v.divisor, 1);
    assert.equal(result.raw, v.raw);
    assert.equal(format(result.raw!), v.display);
    assert.equal(divisorLevel('0.01', v.divisor, 1, -1).status, 'outside-domain');
  }
  assert.equal(divisorLevel('0.01', 6, 1, -1, true).raw, '0.0001');
  assert.equal(divisorLevel('0.01', 12, 1, -1, true).raw, '0.0001');
  assert.ok(new Decimal(divisorLevel('0.01', 5, 1, -1, true).raw!).gt(0));
  assert.equal(divisorLevel('0.2', 5, 1, -1).raw, '0');
  assert.deepEqual(
    houseLadder('23450', '1H').map((v) => v.raw),
    golden.house,
  );
  assert.equal(houseLadder('23450', '1H')[5].label, 'U2');
  assert.throws(() => houseLadder('23450', 'custom'), hasField('timeframe'));
});

test('data-space fan uses declared points/bar and ratios', () => {
  assert.deepEqual(
    [
      [1, 2],
      [1, 1],
      [2, 1],
    ].map(([a, t]) => ordinate('23450', '2.5', 24, a, t)),
    golden.fan,
  );
  assert.equal(ordinate('23450', '5', 24), '23570');
  assert.equal(ordinate('23450', '2.5', 24, 1, 1, -1), '23390');
  assert.equal(ordinate('23450', '2.5', 0), '23450');
  assert.throws(() => ordinate('23450', '0', 24), hasField('u'));
  assert.throws(() => ordinate('23450', '2.5', -1), hasField('bars'));
  assert.throws(() => ordinate('23450', '2.5', 1, 0, 1), hasField('ratio'));
});

test('pivot timestamps, first eligible bar, strict ties, and two overbalance denominators', () => {
  const prices = [10, 11, 14, 12, 11, 13, 12];
  const found = pivots(prices);
  assert.deepEqual(found, [
    { kind: 'high', price: '14', pivotAt: 2, knownAt: 4, firstEligible: 5 },
    { kind: 'low', price: '11', pivotAt: 4, knownAt: 6, firstEligible: 7 },
  ]);
  assert.deepEqual(pivots([...prices, 13, 14, 15]).slice(0, 2), found);
  assert.equal(pivots([10, 11, 14, 14, 12]).length, 0);
  assert.deepEqual(pivots(prices.slice(0, 4)), []);
  const reaction = overbalance([4, 7], [3, 5], 8, 4);
  assert.equal(reaction.priorAmplitude, '7');
  assert.equal(reaction.priorDuration, '5');
  assert.ok(new Decimal(reaction.amplitudeRatio!).gt(1));
  assert.equal(reaction.durationRatio, '0.8');
  assert.throws(() => overbalance([4], [], 2, 2), hasField('reactions'));
  assert.equal(overbalance([0], [2], 4, 2).amplitudeRatio, null);
});

test('count-zero, distinct calendar bases, holiday closure, half sessions, and device-zone invariance', () => {
  const original = process.env.TZ;
  try {
    for (const tz of ['Pacific/Honolulu', 'UTC', 'Asia/Kolkata', 'America/New_York']) {
      process.env.TZ = tz;
      assert.equal(countDate('2026-10-02', 144, 'civil').date, golden.civil);
      assert.equal(
        countDate('2025-04-17', 1, 'sessions', syntheticCalendar).date,
        golden.syntheticSession,
      );
      assert.equal(countDate('2025-04-21', -1, 'sessions', syntheticCalendar).date, '2025-04-17');
      assert.equal(countDate('2025-04-20', -1, 'sessions', syntheticCalendar).date, '2025-04-17');
      assert.equal(countDate('2025-04-20', 1, 'sessions', syntheticCalendar).date, '2025-04-21');
    }
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
  assert.equal(countDate('2025-04-17', 0, 'sessions', syntheticCalendar).date, '2025-04-17');
  assert.equal(countDate('2025-04-17', 1, 'sessions', weekdayCalendar).date, '2025-04-18');
  assert.equal(countDate('2025-04-18', 1, 'sessions', alwaysOpenCalendar).date, '2025-04-19');
  const rolled = countDate('2025-04-17', 1, 'civil', syntheticCalendar, 'following');
  assert.equal(rolled.unadjusted, '2025-04-18');
  assert.equal(rolled.date, '2025-04-21');
  assert.equal(
    countDate('2025-04-17', 1, 'civil', syntheticCalendar, 'preceding').date,
    '2025-04-17',
  );
  assert.equal(countDate('2025-11-27', 1, 'sessions', syntheticCalendar).session, 'half');
  assert.equal(countDate('2027-12-31', 1, 'sessions', syntheticCalendar).status, 'unavailable');
  assert.equal(countDate('2024-01-01', 1, 'sessions', syntheticCalendar).date, null);
  assert.equal(sessionStatus('2025-04-18', syntheticCalendar), 'closed');
});

test('month/year anniversaries, leap dates and explicit-session custom calendars', () => {
  assert.equal(countDate('2024-02-29', 1, 'years').date, '2025-02-28');
  assert.equal(
    countDate('2024-02-29', 1, 'months', weekdayCalendar, 'none', 'preserve-end').date,
    '2024-03-31',
  );
  assert.equal(countDate('2024-02-29', 1, 'months').date, '2024-03-29');
  assert.throws(
    () => countDate('2024-02-29', 1, 'years', weekdayCalendar, 'none', 'reject'),
    hasField('eom'),
  );
  assert.throws(() => civilEpoch('2025-02-29'), hasField('date'));
  assert.equal(new Date(civilEpoch('0050-01-05')).toISOString(), '0050-01-05T00:00:00.000Z');
  assert.equal(countDate('9999-12-30', 1).date, '9999-12-31');
  assert.throws(() => countDate('9999-12-31', 1), hasField('count'));
  const cal = validateCalendar({
    id: 'lab',
    version: '1',
    source: 'user dates',
    zone: 'Asia/Kolkata',
    start: '2026-01-01',
    end: '2026-01-31',
    sessions: ['2026-01-04', '2026-01-19'],
    halfDays: ['2026-01-04'],
  });
  assert.equal(countDate('2026-01-01', 1, 'sessions', cal).session, 'half');
  assert.equal(countDate('2026-01-19', -1, 'sessions', cal).date, '2026-01-04');
  assert.equal(countDate('2026-01-19', 1, 'sessions', cal).status, 'unavailable');
  assert.throws(() => validateCalendar({ ...cal, halfDays: ['2026-01-05'] }), hasField('calendar'));
  assert.throws(() => validateCalendar({ ...cal, zone: 'Imaginary/Zone' }), hasField('calendar'));
});

test('time-zone normalization detects missing/repeated wall time and supports explicit offsets', () => {
  assert.equal(normalizeTimestamp('2025-04-17', 'Asia/Kolkata'), '2025-04-16T18:30:00.000Z');
  assert.equal(
    normalizeTimestamp('2025-01-01 10:05:02.321', 'Asia/Kathmandu'),
    '2025-01-01T04:20:02.321Z',
  );
  assert.equal(normalizeTimestamp('2025-11-02T01:30:00-04:00'), '2025-11-02T05:30:00.000Z');
  assert.equal(normalizeTimestamp('2025-11-02T01:30:00-0500'), '2025-11-02T06:30:00.000Z');
  assert.throws(
    () => normalizeTimestamp('2025-03-09 02:30', 'America/New_York'),
    hasField('timestamp'),
  );
  assert.throws(
    () => normalizeTimestamp('2025-11-02 01:30', 'America/New_York'),
    hasField('timestamp'),
  );
  assert.throws(() => normalizeTimestamp('2025-02-30T16:30Z'), hasField('date'));
});

test('local OHLC normalization preserves decimal strings, sorts UTC, and hashes canonical values', async () => {
  const header = 'Date,Time,Open,High,Low,Close,Volume';
  const csv = [
    header,
    '2025-01-03,12:00,1.02,2,1,1.3,12',
    '2025-01-01,12:00,1.000,1.03,0.9999,1.02,0',
  ].join('\r\n');
  const opts = {
    timezone: 'Asia/Kolkata',
    symbol: 'DEMO',
    timeframe: '1d',
    unit: 'points',
    adjustment: 'unadjusted',
  };
  const report = await parseOHLC('\uFEFF' + csv, opts);
  assert.deepEqual(report.errors, []);
  assert.equal(report.sourceRows, 2);
  assert.equal(report.validRows, 2);
  assert.ok(report.warnings.some((w) => w.includes('sorted')));
  assert.ok(report.warnings.some((w) => w.includes('longer')));
  const d = report.dataset!;
  assert.equal(d.bars[0].timestamp, '2025-01-01T06:30:00.000Z');
  assert.equal(d.bars[0].open, '1');
  assert.equal(d.bars[0].volume, '0');
  assert.deepEqual(await validateDataset(d), d);
  assert.equal(d.checksum, await hashBars(d.bars));
  const quote = await parseOHLC(
    'timestamp,open,low,high,close\n"2025-01-01T12:00:00Z","-3","-9","-1","-4"',
  );
  assert.equal(quote.dataset?.bars[0].close, '-4');
  const tab = await parseOHLC('date\topen\thigh\tlow\tclose\n2025-09-03\t2\t4\t1\t3');
  assert.equal(tab.dataset?.bars[0].close, '3');
});

test('invalid OHLC, missing timestamps, duplicate intervals and corrupt data produce actionable reports', async () => {
  const csv = [
    'timestamp,open,high,low,close',
    '2025-01-01,2,2.1,1.9,3',
    '2025-01-02,2,3,1,2',
    '2025-01-02T00:00:00Z,2,3,1,2',
    ',2,3,1,2',
  ].join('\n');
  const report = await parseOHLC(csv);
  assert.equal(report.dataset, null);
  assert.equal(report.validRows, 1);
  assert.equal(report.errors.length, 3);
  assert.match(report.errors[1], /Duplicate UTC timestamp/);
  assert.match(report.errors[2], /timestamp/);
  assert.equal((await parseOHLC(csv, { unit: ' ' })).dataset, null);
  assert.match((await parseOHLC(csv, { timezone: 'Nowhere/Invalid' })).errors[0], /Timezone/);
  assert.match((await parseOHLC('date,open,open,high,low,close')).errors[0], /duplicate/);
  assert.match((await parseOHLC('date,open,high,low,close\n"bad')).errors[0], /unterminated/);
  const d = await syntheticDataset('23450', 4);
  await assert.rejects(
    () => validateDataset({ ...d, checksum: 'irreproducible' }),
    hasField('dataset'),
  );
  await assert.rejects(
    () => validateDataset({ ...d, bars: [d.bars[1], d.bars[0]] }),
    hasField('dataset'),
  );
});

test('a missing split CSV time cannot turn an intraday observation into a midnight bar', async () => {
  const report = await parseOHLC([
    'Date,Time,Open,High,Low,Close',
    '2025-01-01,00:00,2,3,1,2',
    '2025-01-02,,2,3,1,2',
  ].join('\n'));
  assert.equal(report.dataset, null);
  assert.equal(report.validRows, 1);
  assert.match(report.errors[0], /Row 3.*time/i);
});

test('redundant CSV timestamps must describe the same UTC instant', async () => {
  const report = await parseOHLC([
    'timestamp,Date,Time,Open,High,Low,Close',
    '2025-11-02T05:30Z,2025-11-02,01:30-04:00,2,3,1,2',
    '2025-11-02T06:30Z,2025-11-02,01:30-04:00,2,3,1,2',
  ].join('\n'));
  assert.equal(report.dataset, null);
  assert.equal(report.validRows, 1);
  assert.match(report.errors[0], /Row 3.*timestamp/i);
});

test('CSV cadence review identifies intervals shorter than the declared bar length', async () => {
  const csv = [
    'timestamp,open,high,low,close',
    '2025-01-01T00:00Z,2,3,1,2',
    '2025-01-01T00:05Z,2,3,1,2',
    '2025-01-01T00:20Z,2,3,1,2',
    '2025-01-01T00:50Z,2,3,1,2',
  ].join('\n');
  const report = await parseOHLC(csv, { timeframe: '15m', adjustment: 'unadjusted' });
  assert.equal(report.dataset?.bars.length, 4);
  assert.ok(report.warnings.some((message) => /^1 .*shorter/.test(message)));
  assert.ok(report.warnings.some((message) => /^1 .*longer/.test(message)));
});

test('10,000 bars round-trip locally through CSV, UTC normalization, checksum and fresh-record validation', async () => {
  const d = await syntheticDataset('23450', 10_000);
  assert.equal(d.bars.length, 10_000);
  assert.equal(d.bars[0].open, '23450');
  assert.deepEqual(d.bars.slice(0, 64), syntheticBars('23450', 64));
  const lines = d.bars.map((b) =>
    [b.timestamp, b.open, b.high, b.low, b.close, b.volume].join(','),
  );
  const imported = await parseOHLC(['timestamp,open,high,low,close,volume', ...lines].join('\n'), {
    symbol: 'TEST',
    timeframe: '1m',
    unit: 'points',
    adjustment: 'unadjusted',
  });
  assert.deepEqual(imported.errors, []);
  assert.deepEqual(imported.warnings, []);
  assert.equal(imported.dataset?.checksum, d.checksum);
  assert.equal((await validateDataset(d)).checksum, d.checksum);
});
