import test from 'node:test';
import assert from 'node:assert/strict';
import type { CatalogResult, Values } from '../src/catalog';
import {
  methods,
  calculate,
  defaultsFor,
  getMethod,
  legacyIds,
  resolveLegacy,
  workspaceGroups,
  cluster,
} from '../src/catalog';
import { Decimal } from '../src/core';

const has = (r: CatalogResult, ...cells: string[]) =>
  r.rows.some((row) => cells.every((c) => row.includes(c)));
type Case = [string, Values, (r: CatalogResult) => boolean];
const cases: Case[] = [
  ['rotation', { price: '100', angle: '90' }, (r) => has(r, '110.25')],
  ['fan', { price: '100', u: '2', bars: '3' }, (r) => has(r, '1×1', '106.00')],
  ['golden', { price: '23450', timeframe: '1H' }, (r) => has(r, 'U2', '23637.60')],
  ['vibration', { price: '0.25' }, (r) => has(r, '-180', '0.00')],
  ['sq9', { price: '100' }, (r) => has(r, '1', '180', '121.00') && r.rows.length === 7],
  ['hex', {}, (r) => has(r, '1', '23575.20')],
  ['sq12', { date: '2024-01-31' }, (r) => has(r, '1', '23538.50', '2024-02-29')],
  ['sq5', {}, (r) => has(r, '1', '23587.17')],
  [
    'angles',
    { price: '100' },
    (r) => has(r, '1×8', 'Direct', '8/1', '800.00') && has(r, '1×8', 'Reciprocal', '12.50'),
  ],
  ['oct', { price: '100' }, (r) => has(r, '4', '16', '1600.00') && has(r, '-4', '6.25')],
  ['sqr', { price: '100' }, (r) => has(r, '×√4', '200.00') && has(r, '÷√4', '50.00')],
  [
    'range',
    { low: '10', high: '20' },
    (r) => has(r, '1', 'Above high', '30.00') && has(r, '2', 'Below low', '-10.00'),
  ],
  [
    'half',
    { date: '2024-02-28', date2: '2024-03-01' },
    (r) => has(r, 'Midpoint', '24000.00') && has(r, 'Civil date midpoint', '2024-02-29'),
  ],
  ['fanbox', { divisions: '3' }, (r) => has(r, '1/3', '23666.67')],
  [
    'wheel',
    { low: '10', high: '20', current: '12.5' },
    (r) => has(r, '180', '15.00') && has(r, 'Observed', '90.00', '12.50'),
  ],
  ['scale-lens', { u: '10' }, (r) => has(r, 'Range', '1×', '200.00')],
  ['compare', { price: '100', price2: '121' }, (r) => has(r, '180', '121.00', '144.00', '23.00')],
  [
    'extremes',
    { low: '10', high: '20', divisions: '4', reference: 'high' },
    (r) => has(r, '1/4', '5.00'),
  ],
  [
    'square-grid',
    { price: '100', u: '2', bars: '12', divisions: '3' },
    (r) => has(r, '3', '12.00', '124.00') && r.rows.length === 16,
  ],
  ['doctrine', {}, (r) => has(r, '121.00') && has(r, '144.00')],
  ['count', { date: '2026-10-02', count: '144', basis: 'civil' }, (r) => has(r, '2027-02-23')],
  ['reversal', { date: '2026-10-02' }, (r) => has(r, 'Archival + Fibonacci', '144', '2027-02-23')],
  [
    'perm',
    { date: '2026-10-02' },
    (r) => has(r, 'Long count', '144', '2027-02-23') && has(r, 'years', '21', '2047-10-02'),
  ],
  [
    'mass',
    { date: '2026-01-01', asOf: '2026-01-01' },
    (r) => has(r, '2026-05-25', '2', 'Archival 144 civil · Fibonacci 144 civil'),
  ],
  ['qt', { date: '2026-01-01', length: '100' }, (r) => has(r, 'Quarter 1', '25', '2026-01-26')],
  ['cyc', { date: '2024-01-31' }, (r) => has(r, '7', '2031-01-31')],
  ['dz', { date: '2024-01-01' }, (r) => has(r, '49', '2024-02-19', '2024-02-16', '2024-02-22')],
  [
    'sync',
    { date: '2024-01-01', date2: '2024-01-31' },
    (r) => has(r, '60', '30', '2024-03-01', '0'),
  ],
  ['em', { date: '2024-01-01' }, (r) => has(r, 'Thirds', '120', '2024-04-30')],
  [
    'fibtime',
    { date: '2024-01-01', base: '3' },
    (r) => has(r, 'Fibonacci 1 × 3', '3', '2024-01-04'),
  ],
  [
    'year-fractions',
    { date: '2024-01-01', divisions: '2' },
    (r) => has(r, '1/2', '183.00', '2024-07-02'),
  ],
  ['pts', {}, (r) => has(r, '180', '24000.00') && r.rows.length === 11],
  ['bt', {}, (r) => has(r, 'Elapsed time', '144', '2027-02-23', 'N/A') && r.rows.length === 13],
  ['pst', { price: '100', u: '2' }, (r) => has(r, '45', '190.00', '10.00')],
  ['tpe', { price: '100', u: '2' }, (r) => has(r, '7', '114.00', '86.00')],
  [
    'sq144',
    { price: '1000', u: '2' },
    (r) =>
      has(r, '48', '1096.00') &&
      has(r, 'Time set · civil', '288') &&
      !has(r, 'Time set · civil', '48'),
  ],
  [
    'backtest',
    { price: '100', low: '102', high: '102', tolerance: '0' },
    (r) => has(r, 'U2', 'Touched') && r.metadata?.touched === 1 && r.metadata.eligible === 6,
  ],
  [
    'conf',
    { price: '100', target: '121', tolerance: '0' },
    (r) => has(r, 'Rotation 180°', '121.00') && has(r, 'Root step +1', '121.00'),
  ],
  [
    'grid',
    { price: '100' },
    (r) =>
      has(r, 'Rotation 180°', '121.00') && has(r, 'Root step +1', '121.00') && r.rows.length === 17,
  ],
  [
    'heat',
    { price: '100', tolerance: '0' },
    (r) => has(r, '121.00', '0.00', '1', '2', 'Root displacement'),
  ],
  [
    'alert',
    { price: '100', observed: '100' },
    (r) => has(r, 'Open', 'Near') && r.metadata?.band === 'At Open',
  ],
  [
    'swing',
    {},
    (r) =>
      has(r, 'Confirmed high', '2', '4', '5', '14.00') &&
      has(r, 'Confirmed low', '4', '6', '7', '11.00'),
  ],
  ['ohlc-swing', {}, (r) => has(r, 'Confirmed high', '2', '4', '5', '14.00')],
  [
    'overbalance',
    {},
    (r) =>
      has(r, 'Amplitude · points', '8.00', '7.00', '1.14', 'Exceeds') &&
      has(r, 'Duration · bars', '4.00', '5.00', '0.80', 'Within'),
  ],
  [
    'lm',
    { pairs: '100,104\n110,117' },
    (r) => has(r, 'Median', '5.50') && has(r, 'Maximum', '7.00') && r.metadata?.sampleSize === 2,
  ],
];
test('every executable method has a registered golden fixture here or in its Atlas test suite', () => {
  assert.deepEqual(
    [
      ...cases.map((c) => c[0]),
      'period-range-chart',
      'three-point-chart',
      'prior-extreme-retests',
      'volume-range',
      'relative-strength',
      'campaign-comparison',
      'close-balance',
      'seasonal-extremes',
    ].sort(),
    methods
      .filter((m) => m.group !== 'Desk' && m.group !== 'Archive')
      .map((m) => m.id)
      .sort(),
  );
});
for (const [id, inputs, ok] of cases) {
  test(id + ' · golden and invalid input', () => {
    const r = calculate(id, inputs);
    assert.ok(ok(r), id + ' results: ' + JSON.stringify(r.rows));
    assert.equal(r.rawRows.length, r.rows.length);
    assert.ok(r.rows.every((row) => row.length === r.columns.length));
    assert.equal(r.metadata?.methodId, id);
    const field = getMethod(id)!.fields[0];
    assert.throws(
      () => calculate(id, { ...inputs, [field.key]: 'invalid' }),
      (e) => e instanceof Error && 'field' in e,
      id + ' should identify a field error',
    );
  });
}
test('legacy and directory routes resolve without origin collisions', () => {
  assert.equal(legacyIds.length, 37);
  for (const k of legacyIds) assert.equal(resolveLegacy('#pg-' + k), k);
  const aliases = {
    pricetimesquare: 'pts',
    hexagon: 'hex',
    confluence: 'conf',
    permanent: 'perm',
    masspressure: 'mass',
    quartertheory: 'qt',
    pricesquarestime: 'pst',
    'lost-motion': 'lm',
    'confluence-heat': 'heat',
    'node-backtest': 'backtest',
  };
  for (const [legacy, id] of Object.entries(aliases))
    assert.equal(resolveLegacy(legacy, 'history'), id);
  assert.equal(
    resolveLegacy('backtest', 'history', 'H=25000 L=23000 anchor=2026-10-02 13 replay points'),
    'bt',
  );
  assert.equal(resolveLegacy('backtest', 'history', 'O=23000 H=23500 L=22800 2/6'), 'backtest');
  assert.equal(resolveLegacy('backtest', 'history', 'Only summary available'), null);
  assert.equal(resolveLegacy('backtest', 'history', 'anchor=2026-10-02 2/6'), null);
  assert.equal(resolveLegacy('unknown'), null);
  assert.equal(getMethod('box')?.id, 'fanbox');
  assert.equal(new Set(methods.map((x) => x.id)).size, methods.length);
  assert.equal(workspaceGroups.length, 6);
  assert.deepEqual(calculate('numerology').rows.map(row=>[row[0],row[3]]), [['Pythagorean','7'], ['Chaldean','9']]);
  assert.equal(defaultsFor('fan').price, '23450');
  assert.throws(() => calculate('unknown'), /Unknown study/);
});
test('legacy divisor policies are visible, recoverable and distinct', () => {
  for (const [id, floor] of [
    ['hex', '0.0001'],
    ['sq12', '0.0001'],
  ] as const) {
    const legacy = calculate(id, { price: '0.01', policy: 'v18.2 replay' });
    assert.equal(legacy.rawRows.find((x) => x[0] === '-1')?.[1], floor);
    assert.ok(has(calculate(id, { price: '0.01' }), '-1', 'Outside root domain'));
  }
  assert.ok(has(calculate('sq5', { price: '0.01' }), '-1', 'Outside root domain'));
  assert.ok(
    new Decimal(
      calculate('sq5', { price: '0.01', policy: 'v18.2 replay' }).rawRows.find(
        (x) => x[0] === '-1',
      )![1],
    ).gt(0),
  );
  assert.ok(
    has(
      calculate('range', { low: '10', high: '20', policy: 'v18.2 replay' }),
      '2',
      'Below low',
      '0.00',
    ),
  );
});
test('calendar closures, half sessions, explicit fallback and custom coverage', () => {
  const custom = {
    calendar: 'custom',
    basis: 'sessions',
    date: '2025-04-17',
    count: '1',
    sessions: '2025-04-17,full\n2025-04-18,closed\n2025-04-21,half',
  };
  assert.ok(has(calculate('count', custom), '2025-04-21'));
  const outside = calculate('count', { ...custom, count: '2', fallback: 'weekday' });
  assert.ok(has(outside, 'Unavailable session'));
  assert.ok(has(outside, 'Explicit weekday fallback', '2025-04-21'));
  assert.throws(
    () => calculate('count', { ...custom, sessions: '2025-04-21,full\n2025-04-21,half' }),
    /duplicate/,
  );
  assert.throws(() => calculate('count', { ...custom, zone: 'Invalid/Place' }), /IANA/);
  assert.ok(
    has(
      calculate('count', { date: '2024-02-29', count: '1', basis: 'years', monthEnd: 'clamp' }),
      '2025-02-28',
    ),
  );
});
test('nonchaining Terrain preserves every contributor and deduplicates formula families', () => {
  const member = (name: string, value: string, family = 'Root') => ({
    name,
    value,
    family,
    source: name,
  });
  const grouped = cluster(
    [member('B', '1.9'), member('D', '3.8'), member('A', '0'), member('C', '1.9')],
    '1',
  );
  assert.equal(grouped.length, 2);
  assert.deepEqual(grouped[0].families, ['Root']);
  assert.equal(grouped[0].items.length, 3);
  assert.equal(grouped[0].center, '0.95');
  const terrain = calculate('heat', { price: '100', tolerance: '0' }),
    scaled = calculate('heat', { price: '10000', q: '100', tolerance: '0' });
  const band = terrain.rows.find((r) => r[1] === '121.00')!;
  assert.ok(terrain.details?.[band[0]].some((r) => r.includes('Root step +1')));
  assert.ok(terrain.details?.[band[0]].some((r) => r.includes('Rotation 180°')));
  assert.ok(has(scaled, '12100.00', '0.00', '1', '2'));
});
test('structure suppresses unconfirmed or ambiguous observations and preserves sample denominators', () => {
  assert.equal(
    calculate('swing', { closes: '10 11 14 14 11 13 12' }).rows.some(
      (r) => r[0] === 'Confirmed high',
    ),
    false,
  );
  assert.ok(
    has(
      calculate('ohlc-swing', { width: '1', ohlc: '10,11,9,10\n10,12,8,11\n11,13,10,12' }),
      'Outside bar · order unresolved',
      '1',
    ),
  );
  assert.throws(() => calculate('ohlc-swing', { ohlc: '10,9,8,10\n12,13,11,12' }), /contain/);
  const over = calculate('overbalance', {
    amplitudes: '0,0',
    durations: '1,2',
    currentAmplitude: '1',
    currentDuration: '4',
  });
  assert.ok(has(over, 'Unavailable', 'Undefined · zero denominator'));
  assert.throws(() => calculate('overbalance', { amplitudes: '4,7,9' }), /paired/);
  assert.throws(() => calculate('lm', { pairs: '100,104\nbad,row' }), /finite/);
});
test('anchor comparison uses exchange-local civil dates and respects confirmation availability', () => {
  const closes = ['10', '11', '14', '12', '11', '13', '12'];
  const bars = closes.map((cl, i) => ({
    timestamp: '2025-01-0' + (i + 1) + 'T15:00:00Z',
    open: cl,
    high: cl,
    low: cl,
    close: cl,
  }));
  const confirmed = calculate(
    'compare',
    { anchorTypeB: 'confirmed swing', indexB: '4' },
    { bars, datasetId: 'fixture', zone: 'UTC' },
  );
  assert.ok(confirmed.metadata?.sourceB?.toString().includes('known at 4'));
  assert.throws(
    () => calculate('compare', { anchorTypeB: 'confirmed swing', indexB: '3' }, { bars }),
    /No confirmed/,
  );
  const nearMidnight = [
    { ...bars[0], timestamp: '2026-01-02T23:30:00Z', open: '99' },
    { ...bars[1], timestamp: '2026-01-03T00:30:00Z', open: '100' },
  ];
  const session = calculate(
    'compare',
    { anchorTypeA: 'session open', indexA: '1' },
    { bars: nearMidnight, zone: 'America/New_York' },
  );
  assert.equal(session.metadata?.knownA, nearMidnight[0].timestamp);
});

test('paired migration landmarks reproduce the measured v18.2 fixture values', () => {
  const price = '23450',
    date = '2026-10-02',
    low = '23000',
    high = '25000';
  const rowFixture: [string, Values, number, string][] = [
    ['golden', { price }, 7, '22512.00'],
    ['vibration', { price }, 17, '22841.46'],
    ['reversal', { date }, 29, '2026-10-07'],
    ['sq9', { price }, 7, '23757.27'],
    ['angles', { price }, 14, '187600.00'],
    ['fanbox', { low, high }, 5, '25000.00'],
    ['pts', { low, high, date }, 11, '23250.00'],
    ['hex', { price }, 13, '24206.20'],
    ['conf', { price, target: price, tolerance: '0.5' }, 5, '23450.00'],
    ['sq12', { price, date }, 25, '24522.94'],
    ['perm', { date }, 12, '2027-02-23'],
    ['bt', { low, high, date }, 13, '23250.00'],
    ['grid', { price }, 17, '24377.80'],
    ['range', { low, high }, 17, '26236.00'],
    ['pst', { price: '100', u: '2.5', date }, 11, '212.50'],
    ['mass', { date, asOf: '2026-11-28' }, 15, '1'],
    ['qt', { date }, 8, '2026-10-25'],
    ['tpe', { price: '100', u: '2.5', date }, 12, '117.50'],
    ['half', { low, high, date, date2: '2026-10-12' }, 10, '23000.00'],
    ['sq5', { price }, 15, '23450.00'],
    ['oct', { price }, 9, '375200.00'],
    ['cyc', { date }, 12, '2033-10-02'],
    ['dz', { date }, 7, '49'],
    ['sync', { date, date2: '2026-10-17' }, 2, '30'],
    ['em', { date }, 8, 'Thirds'],
    ['sqr', { price: '100' }, 31, '100.00'],
    ['lm', { pairs: '100,102\n110,113\n120,121', target: '100', k: '1.25' }, 11, '2.00'],
    ['heat', { price, clustering: 'v18.2 replay' }, 14, '23731.55'],
    ['alert', { price, observed: '23500' }, 7, '22512.00'],
    ['backtest', { price, low, high, tolerance: '0.15' }, 7, '22512.00'],
    ['sq144', { price: '1000', u: '1', date }, 24, '1144.00'],
    ['fibtime', { date }, 13, '2026-10-03'],
  ];
  for (const [id, inputs, count, first] of rowFixture) {
    const r = calculate(id, inputs);
    assert.equal(r.rows.length, count, id + ' row count');
    assert.ok(r.rows[0].includes(first), id + ' first row ' + JSON.stringify(r.rows[0]));
  }
  const wheel = calculate('wheel', { low, high, current: price });
  assert.equal(wheel.rows.filter((row) => row[2] === 'Constructed').length, 17);
  assert.ok(has(wheel, '0', '23000.00'));
  const swing = calculate('swing', { closes: '10 11 14 12 11 13 12' });
  assert.equal(swing.rows.filter((row) => row[0].startsWith('Confirmed')).length, 2);
  assert.equal(calculate('backtest', { price, low, high, tolerance: '0.15' }).metadata?.touched, 5);
  assert.equal(rowFixture.length + 2 + 3, legacyIds.length);
});
