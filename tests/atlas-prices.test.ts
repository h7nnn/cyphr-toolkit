import test from 'node:test';
import assert from 'node:assert/strict';
import { atlasPriceMethods, priorExtremeRetests } from '../src/atlas-price-methods';
import type { CatalogBar, CatalogContext, Values } from '../src/catalog-types';

function study(id: string, v: Values = {}, ctx: CatalogContext = {}) {
  const m = atlasPriceMethods.find((x) => x.id === id)!;
  return m.run({ ...Object.fromEntries(m.fields.map((f) => [f.key, f.default])), ...v }, ctx);
}
function bars(values: [number, number, number][]): CatalogBar[] {
  return values.map(([high, low, close], i) => ({
    timestamp: new Date(Date.UTC(2025, 0, 1 + i)).toISOString(),
    open: String(close),
    high: String(high),
    low: String(low),
    close: String(close),
  }));
}
const attached = { inputSource: 'Attached dataset' };
const manual = (ohlc: string) => ({ inputSource: 'Manual OHLC', ohlc });
const fromCloses = (closes: string[]) =>
  manual(
    closes
      .map(
        (d, i) => new Date(Date.UTC(2025, 0, 1 + i)).toISOString() + ',' + [d, d, d, d].join(','),
      )
      .join('\n'),
  );
const period = 'period-range-chart',
  moves = 'three-point-chart',
  retests = 'prior-extreme-retests';

test('worked weekly ranges preserve extrema, time of occurrence, and midpoint', () => {
  const r = study(period, { coverage: 'One bar per weekday' });
  assert.deepEqual(
    r.rows.map((x) => x.slice(0, 9)),
    [
      [
        '2025-03-03',
        '2025-03-09',
        '99.00',
        '109.00',
        '104.00',
        '5',
        '5',
        '5',
        'Complete for declared cadence',
      ],
      [
        '2025-03-10',
        '2025-03-16',
        '98.00',
        '109.00',
        '103.50',
        '5',
        '5',
        '5',
        'Complete for declared cadence',
      ],
    ],
  );
  assert.equal(r.metadata?.dataOrigin, 'Synthetic example');
  assert.equal(r.details!['2025-03-03'][1][1], '2025-03-05T00:00:00.000Z');
  assert.equal(study(period).rows[0][8], 'Unverified');
});
test('monthly grouping uses exchange-local civil dates and the actual quote unit', () => {
  const data = [
    { timestamp: '2024-02-29T23:30:00Z', open: '10', high: '12', low: '8', close: '10' },
    { timestamp: '2024-03-01T00:30:00Z', open: '10', high: '14', low: '9', close: '13' },
    { timestamp: '2024-03-01T06:30:00Z', open: '13', high: '15', low: '12', close: '14' },
  ];
  const ctx = {
    bars: data,
    zone: 'America/New_York',
    unit: 'USD/share',
    datasetId: 'local-example',
  };
  const r = study(period, { ...attached, period: 'Monthly' }, ctx);
  assert.deepEqual(
    r.rawRows.map((x) => x.slice(0, 7)),
    [
      ['2024-02-01', '2024-02-29', '8', '14', '11', '2', '1'],
      ['2024-03-01', '2024-03-31', '12', '15', '13.5', '1', '1'],
    ],
  );
  assert.equal(r.metadata?.zone, 'America/New_York');
  assert.equal(r.columns[2], 'Low · USD/share');
  const utc = study(period, { ...attached, period: 'Monthly', barZone: 'UTC' }, ctx);
  assert.deepEqual(
    utc.rows.map((x) => x[5]),
    ['1', '2'],
  );
});
test('declared listed sessions can account for a holiday and honest partial coverage', () => {
  const dates = ['2025-04-14', '2025-04-15', '2025-04-16', '2025-04-17'];
  const f = manual(dates.map((d) => d + ',10,11,9,10').join('\n'));
  const chosen = {
    ...f,
    coverage: 'One bar per listed session',
    sessionStart: '2025-04-14',
    sessionEnd: '2025-04-20',
    expectedSessions: dates.join(' '),
  };
  assert.equal(study(period, chosen).rows[0][8], 'Complete for declared cadence');
  assert.equal(study(period, { ...f, coverage: 'One bar per weekday' }).rows[0][8], 'Partial');
  assert.equal(
    study(period, { ...chosen, sessionEnd: '2025-04-17' }).rows[0][8],
    'Calendar outside coverage',
  );
  assert.throws(
    () => study(period, { ...chosen, expectedSessions: dates.concat(dates[0]).join(' ') }),
    /once/,
  );
  assert.throws(
    () => study(period, { ...chosen, expectedSessions: '2024-01-01' }),
    /coverage dates/,
  );
});
test('missing whole periods, duplicate daily samples, and unexpected sessions remain visible', () => {
  const f = manual(
    '2025-03-03T10:00Z,10,12,9,10\n2025-03-03T11:00Z,10,12,9,10\n2025-03-22,10,12,9,10',
  );
  const r = study(period, { ...f, coverage: 'One bar per weekday' });
  assert.deepEqual(
    r.rows.map((x) => x[8]),
    ['Cadence mismatch', 'No observations', 'Cadence mismatch'],
  );
  assert.equal(r.rows[1][2], '∅');
  assert.ok(r.details!['2025-03-03'].some((x) => x[0] === 'Multiple bars in a daily slot'));
  assert.ok(r.details!['2025-03-17'].some((x) => x[0] === 'Unexpected dates'));
});
test('tied extrema retain the earliest timestamp and decimal midpoint is preserved', () => {
  const f = manual('2025-04-14,0.003,0.005,0.002,0.003\n2025-04-15,0.003,0.005,0.002,0.004');
  const r = study(period, f);
  assert.equal(r.rawRows[0][4], '0.0035');
  assert.equal(r.details!['2025-04-14'][0][1], '2025-04-14T00:00:00.000Z');
  assert.equal(r.details!['2025-04-14'][1][1], '2025-04-14T00:00:00.000Z');
});
test('inclusive fixed threshold confirms an earlier extreme once and leaves one provisional tail', () => {
  const f = fromCloses(['100', '102', '103', '103', '99', '98', '101']);
  const r = study(moves, f);
  assert.deepEqual(
    r.rawRows.map((x) => [x[0], x[1], x[2], x[4], x[5], x[7]]),
    [
      ['Confirmed', 'low', '0', '100', '2', '3'],
      ['Confirmed', 'high', '2', '103', '4', '5'],
      ['Confirmed', 'low', '5', '98', '6', '7'],
      ['Provisional', 'high', '6', '101', '∅', '∅'],
    ],
  );
  const extended = study(
    moves,
    fromCloses(['100', '102', '103', '103', '99', '98', '101', '110', '104']),
  );
  assert.deepEqual(extended.rawRows.slice(0, 3), r.rawRows.slice(0, 3));
});
test('seed uses running extremes and one large close jump confirms at most one turn', () => {
  const r = study(moves, fromCloses(['100', '99', '102', '115', '90']));
  assert.deepEqual(
    r.rawRows.map((x) => [x[0], x[1], x[2], x[4], x[5]]),
    [
      ['Confirmed', 'low', '1', '99', '2'],
      ['Confirmed', 'high', '3', '115', '4'],
      ['Provisional', 'low', '4', '90', '∅'],
    ],
  );
  const flat = study(moves, manual('2025-01-01,100,130,70,100\n2025-01-02,100,150,60,100'));
  assert.equal(flat.metadata?.confirmed, 0);
  assert.ok(flat.rows.every((r) => r[0] === 'Undecided' && r[5] === '∅'));
  assert.throws(() => study(moves, { reversalPoints: '0' }), /greater than zero/);
});
test('worked prior extreme becomes usable after confirmation and yields a single first overlap', () => {
  const r = study(retests);
  assert.deepEqual(
    r.rawRows.map((x) => [x[0], x[1], x[2], x[3], x[5], x[9], x[11]]),
    [
      ['high', '2', '109', '4', '5', '6', 'First retest'],
      ['low', '4', '100', '6', '7', '8', 'First retest'],
      ['high', '6', '109', '8', '9', '∅', 'Open window'],
    ],
  );
  const recovered = study(
    retests,
    { ...attached },
    {
      bars: bars([
        [9, 8, 8.5],
        [12, 10, 11],
        [9, 8, 8.5],
        [11, 9, 10],
        [15, 13, 14],
        [14, 12, 12],
      ]),
    },
  );
  assert.equal(recovered.metadata?.sourceBars, 6);
});
test('a gap through the entire band is independent of a later inclusive overlap', () => {
  const data = bars([
    [9, 8, 8.5],
    [12, 10, 11],
    [9, 8, 8.5],
    [11, 9, 10],
    [15, 13, 14],
    [14, 12, 12],
    [17, 16, 16],
  ]);
  const pick = (xs: CatalogBar[], horizon = 4) =>
    priorExtremeRetests(xs, 1, '0', horizon).find((e) => e.kind === 'high' && e.pivotAt === 1)!;
  assert.deepEqual(pick(data.slice(0, 3)), {
    kind: 'high',
    level: '12',
    pivotAt: 1,
    knownAt: 2,
    firstEligible: 3,
    deadline: 6,
    departedAt: 2,
    gapAt: null,
    touchAt: null,
    status: 'open',
  });
  assert.equal(pick(data.slice(0, 5)).gapAt, 4);
  assert.equal(pick(data.slice(0, 5)).touchAt, null);
  assert.equal(pick(data, 2).status, 'no-touch');
  assert.deepEqual(pick(data), pick(data.slice(0, 6)));
  assert.equal(pick(data).touchAt, 5);
});
test('pre-eligibility overlap requires a fresh inward departure', () => {
  const data = bars([
    [11, 8, 9],
    [12, 9, 10],
    [15, 13, 14],
    [12, 10, 11],
    [14.5, 13, 14],
    [14.5, 13, 14],
    [13, 12, 13],
    [14, 13, 14],
  ]);
  const event = priorExtremeRetests(data, 2, '1', 4).find(
    (e) => e.kind === 'high' && e.pivotAt === 2,
  )!;
  assert.equal(event.firstEligible, 5);
  assert.equal(event.departedAt, 6);
  assert.equal(event.touchAt, 7);
  const short = priorExtremeRetests(data, 2, '1', 1).find(
    (e) => e.kind === 'high' && e.pivotAt === 2,
  )!;
  assert.equal(short.status, 'no-departure');
});
test('strict ties reject a pivot, and a dual OHLC extreme preserves both candidates', () => {
  const equal = bars([
    [11, 8, 9],
    [14, 9, 10],
    [14, 10, 11],
    [13, 9, 10],
  ]);
  assert.ok(priorExtremeRetests(equal, 1).every((x) => x.kind !== 'high'));
  const outside = bars([
    [11, 8, 9],
    [14, 5, 10],
    [10, 9, 10],
  ]);
  assert.deepEqual(
    priorExtremeRetests(outside, 1).map((x) => [x.kind, x.knownAt, x.status]),
    [
      ['high', 2, 'open'],
      ['low', 2, 'open'],
    ],
  );
});
test('bar and convention inputs identify invalid data before scoring', () => {
  for (const id of [period, moves, retests]) {
    assert.throws(() => study(id, attached), /Attach a dated/);
    assert.throws(() => study(id, { barZone: 'Invalid/Clock' }), /IANA/);
    assert.throws(() => study(id, manual('2025-01-02,10,11,13,10')), /contain/);
    assert.throws(
      () => study(id, manual('2025-01-02,10,11,9,10\n2025-01-01,10,11,9,10')),
      /increasing/,
    );
    assert.throws(() => study(id, manual('2025-01-02,10,11,9')), /timestamp, open/);
    assert.equal(study(id).metadata?.dataOrigin, 'Synthetic example');
  }
  assert.throws(() => study(retests, { retestTolerance: '-0.1' }), /zero or a positive/);
  assert.throws(() => study(retests, { width: '1.5' }), /whole/);
  assert.throws(() => priorExtremeRetests([], 0), /neighbours/);
});

test('all three methods resolve through the Atlas catalog and handle very short or empty samples', async () => {
  const { calculate, getMethod, resolveLegacy } = await import('../src/catalog');
  const x = bars([[11, 9, 10]]);
  for (const id of [period, moves, retests]) {
    assert.equal(getMethod(id)?.id, id);
    assert.equal(resolveLegacy(id, 'panel'), id);
    const through = calculate(id, attached, {
      bars: x,
      unit: 'points',
      zone: 'UTC',
      source: 'synthetic',
      datasetId: 'custom-id',
    });
    assert.equal(through.metadata?.dataOrigin, 'Synthetic attached dataset');
    assert.throws(() => calculate(id, attached, { bars: [] }), /Attach a dated/);
    assert.throws(() => calculate(id, manual('')), /at least one/);
  }
  const one = calculate(period, attached, { bars: x });
  assert.equal(one.rows.length, 1);
  assert.equal(one.rows[0][5], '1');
  assert.ok(calculate(moves, attached, { bars: x }).rows.every((row) => row[0] === 'Undecided'));
  const tooShort = calculate(retests, attached, { bars: x });
  assert.equal(tooShort.rows.length, 0);
  assert.equal(tooShort.metadata?.confirmedExtremes, 0);
  assert.ok(tooShort.steps[0].includes('5 completed bars'));
});

test('GA-2 half-weeks use fixed Monday–Wednesday and Thursday–Saturday groups across a holiday', () => {
  const data = manual(
    [
      '2025-04-14,10,11,9,10',
      '2025-04-15,11,12,10,11',
      '2025-04-16,12,15,11,12',
      '2025-04-17,12,14,11,12',
      '2025-04-19,14,18,13,14',
      '2025-04-20,50,99,1,50',
      '2025-04-21,13,14,12,13',
    ].join('\n'),
  );
  const settings = {
    ...data,
    period: 'Historical half-week',
    coverage: 'One bar per listed session',
    sessionStart: '2025-04-14',
    sessionEnd: '2025-04-23',
    expectedSessions: '2025-04-14 2025-04-15 2025-04-16 2025-04-17 2025-04-19 2025-04-21',
  };
  const r = study(period, settings);
  assert.deepEqual(
    r.rows.map((row) => [row[0], row[1], row[2], row[3], row[5], row[7], row[8], row[10]]),
    [
      [
        '2025-04-14',
        '2025-04-16',
        '9.00',
        '15.00',
        '3',
        '3',
        'Complete for declared cadence',
        'Mon–Wed',
      ],
      [
        '2025-04-17',
        '2025-04-19',
        '11.00',
        '18.00',
        '2',
        '2',
        'Complete for declared cadence',
        'Thu–Sat',
      ],
      [
        '2025-04-21',
        '2025-04-23',
        '12.00',
        '14.00',
        '1',
        '1',
        'Complete for declared cadence',
        'Mon–Wed',
      ],
    ],
  );
  assert.equal(r.metadata?.excludedSundayBars, 1);
  assert.equal(r.metadata?.sourceLocator?.toString().endsWith('#page=122'), true);
  const civil = study(period, { ...settings, coverage: 'One bar per civil day' });
  assert.equal(civil.rows[1][8], 'Partial');
  assert.ok(civil.details!['2025-04-17'].some((row) => row.includes('2025-04-18')));
});
test('Sunday-only half-week input has no invented group or level', () => {
  const r = study(period, { ...manual('2025-04-20,50,99,1,50'), period: 'Historical half-week' });
  assert.equal(r.rows.length, 0);
  assert.equal(r.metadata?.excludedSundayBars, 1);
  assert.ok(r.steps.some((s) => s.includes('No bars fall inside')));
});
