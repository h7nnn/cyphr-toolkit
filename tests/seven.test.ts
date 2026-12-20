import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bucketStart,
  calendar,
  compareLevel,
  defaults,
  example,
  ids,
  inverseAngle,
  names,
  readSeven,
  symbols,
  validSetup,
} from '../src/seven';
import { parseRequest, changeText, simple } from '../src/seven-ask';
import { hits } from '../src/seven-watch';
import { instrument, plot } from '../src/seven-art';

const demo = example(),
  o = defaults(),
  now = readSeven(demo, 74, o);
const auto = { ...demo, demo: false };
test('Core Seven retains all original instruments in order', () => {
  assert.deepEqual(names, [
    'Golden Node',
    'Vibration',
    'Reversal',
    'Square of 9',
    'Gann Angles',
    'Fan Box',
    'Numerology',
  ]);
  assert.deepEqual(ids, ['golden', 'vibration', 'reversal', 'sq9', 'angles', 'fanbox', 'numerology']);
  assert.equal(new Set(names.map((_, i) => instrument(now, o, i))).size, 7);
});
test('Each lesson candle is internally consistent and reproducible', () => {
  assert.deepEqual(demo, example());
  for (const v of demo.bars) {
    assert.ok(Math.max(+v.open, +v.close) <= +v.high);
    assert.ok(Math.min(+v.open, +v.close) >= +v.low);
  }
  assert.equal(now.cutoff, Date.parse('2026-01-12T04:00Z'));
  assert.equal(now.when, '2026-01-12');
  assert.equal(now.bars, 42);
  assert.equal(now.fixture, true);
  assert.equal(readSeven(demo, 31, o).fixture, false);
  assert.equal(readSeven({ ...demo, auto: true }, 74, o).fixture, false);
});
test('An exact match across four tools is three families and a miss by 6.50', () => {
  assert.deepEqual(now.levels, ['69624.06456', '69169', null, '69169', '69169', '69169', null]);
  assert.deepEqual(compareLevel(now, 3), {
    indices: [1, 3, 4, 5],
    distinct: 3,
    dist: '6.5',
    above: true,
  });
  const next = readSeven(demo, 75, o);
  assert.equal(next.fans[3], '69181.5');
  assert.equal(next.levels[3], '69169');
  assert.equal(compareLevel(next, 3)?.indices.length, 3);
  assert.equal(compareLevel(next, 3, '12.5')?.indices.length, 4);
  assert.equal(compareLevel(next, 3, '12.4999')?.indices.length, 3);
  assert.equal(compareLevel(now, 2), undefined);
  assert.equal(compareLevel(now, 6), undefined);
});
test('A common multiplier-adjusted displacement counts once', () => {
  const r = readSeven(demo, 74, { ...o, angle: 90, multiplier: '2' });
  assert.equal(compareLevel(r, 1, '0', [1, 3])?.distinct, 1);
});
test('Moving future bars and their timestamps cannot change the visible calculations', () => {
  const altered = structuredClone(auto);
  for (const v of altered.bars.slice(49)) {
    v.open = 'invalid';
    v.high = 'invalid';
    v.low = 'invalid';
    v.close = 'invalid';
    v.timestamp = 'invalid';
  }
  const { source: _, ...a } = readSeven(auto, 48, o);
  const { source: __, ...b } = readSeven(altered, 48, o);
  assert.deepEqual(a, b);
  assert.equal(a.b.length, 49);
  for (const pivot of a.events) {
    assert.equal(pivot.knownAt, pivot.pivotAt + 2);
    assert.ok(pivot.knownAt <= 48);
  }
});
test('Pin selection has its own known time and cannot leak before its selection', () => {
  const choice = {
    time: Date.parse(demo.bars[32].timestamp) / 1000,
    field: 'low' as const,
    sign: 1 as const,
    chosenAt: now.cutoff / 1000,
  };
  const pinned = { ...auto, options: { manual: choice } };
  const earlier = readSeven(pinned, 73, o);
  assert.equal(earlier.manual, false);
  assert.deepEqual(earlier.a, readSeven(auto, 73, o).a);
  const r = readSeven(pinned, 74, o);
  assert.equal(r.chosenAt, now.cutoff);
  assert.equal(r.price, demo.bars[32].low);
  assert.equal(r.manual, true);
});
test('Opening ladder uses real UTC boundaries and refuses missing opens', () => {
  assert.equal(bucketStart(Date.parse('2024-03-03T18:00:00Z'), '1W'), Date.parse('2024-02-26'));
  assert.equal(bucketStart(Date.parse('2024-03-03T18:00:00Z'), '1M'), Date.parse('2024-03-01'));
  const r = readSeven(demo, 74, { ...o, open: '100', frame: '1D' });
  assert.deepEqual(
    r.ladder.map((v) => v.raw),
    ['96', '98', '98.8', '100', '101.2', '102', '104'],
  );
  assert.equal(readSeven(demo, 0, { ...o, frame: '1M' }).levels[0], null);
  assert.equal(readSeven(demo, 74, { ...o, frame: '1H' }).levels[0], null);
});
test('Signed turns, inverse, calibrated quote units, zero and outside-domain cases', () => {
  assert.equal(readSeven(demo, 74, { ...o, base: '100', angle: 90 }).levels[1], '110.25');
  assert.equal(inverseAngle('100', '110.25', '1', '1'), 90);
  assert.equal(inverseAngle('1', '0.81', '0.01', '1'), -180);
  assert.equal(readSeven(demo, 74, { ...o, base: '1', unit: '0.01', ring: 1 }).levels[3], '1.21');
  assert.equal(readSeven(demo, 74, { ...o, base: '1', ring: -1 }).levels[3], '0');
  assert.equal(readSeven(demo, 74, { ...o, base: '0.25', ring: -1, angle: -180 }).levels[3], null);
});
test('A fan ordinate changes with elapsed bars, scale and direction', () => {
  const r = readSeven(demo, 74, { ...o, base: '100', bars: '3', scale: '2' });
  assert.deepEqual(r.fans, ['100.75', '101.5', '103', '106', '112', '124', '148']);
  assert.equal(
    readSeven(demo, 74, { ...o, base: '100', bars: '3', scale: '2', direction: -1 }).fans[3],
    '94',
  );
  assert.equal(readSeven(auto, 0, o).fans[3], null);
});
test('Calendar increments clamp leap days and distinguish fixed days from months', () => {
  assert.equal(calendar('2024-01-31', '100', 1, 3)[0].date, '2024-02-29');
  assert.equal(calendar('2024-02-29', '100', 1, 4)[0].date, '2025-02-28');
  assert.equal(calendar('2024-01-31', '100', 1, 0)[0].date, '2024-02-07');
  assert.equal(calendar('2024-01-31', '100', -1, 5).at(-1)?.price, '0');
});
test('Fan Box works with decimal ranges and does not manufacture an inverted result', () => {
  assert.equal(
    readSeven(auto, 17, { ...o, low: '0.1', high: '0.7', fraction: 3, divisions: 8 }).levels[5],
    '0.325',
  );
  assert.equal(readSeven(auto, 17, { ...o, low: '100000' }).levels[5], null);
  assert.equal(readSeven(demo, 74, { ...o, divisions: 64 }).box.length, 65);
});
test('Two letter maps reproduce Atelier and keep 11, 22, 33', () => {
  const v = symbols('abcdefghijklmnopqrstuvwxyz');
  assert.equal(v.py.values.join(''), '12345678912345678912345678');
  assert.equal(v.ch.values.join(''), '12345835112345781234666517');
  assert.deepEqual([symbols('B-T.C 2').py.root, symbols('btc').ch.root], [7, 9]);
  for (const n of [1, 2, 3]) assert.equal(symbols('IB'.repeat(n)).py.root, 11 * n);
  assert.deepEqual(readSeven(demo, 74, { ...o, name: 'CYPHR' }).levels, now.levels);
});
test('Watch overlap is inclusive of wicks and excludes earlier checks and gaps', () => {
  const since = Date.parse(now.last.timestamp);
  assert.equal(hits(demo, '69162.5', since - 1)[0].timestamp, now.last.timestamp);
  assert.equal(hits(demo, '69169', since)[0].timestamp, demo.bars[75].timestamp);
  assert.equal(hits({ ...demo, bars: [demo.bars[74], demo.bars[87]] }, '69169', since - 1).length, 0);
});
test('Local questions dispatch only known chart actions', () => {
  assert.deepEqual(parseRequest('Show +90°'), { action: 'show', tools: [1], angle: 90 });
  assert.deepEqual(parseRequest('Combine Fan Box, Square of Nine and Golden Node').tools, [0, 3, 5]);
  assert.equal(parseRequest('what changed?').action, 'change');
  assert.equal(parseRequest('compare the last 3 swings').action, 'swings');
  assert.equal(parseRequest('I need a beginner explanation').action, 'simple');
  assert.equal(parseRequest('execute an order').action, 'unknown');
  assert.match(simple(now, 3), /69,169/);
  assert.match(changeText(now, 'last close'), /2026-01-11/);
});
test('Inputs reject invalid calendar dates, unknown properties, and unbounded controls', () => {
  for (const patch of [
    { offset: '0' },
    { unit: '0' },
    { fraction: 8 },
    { scale: '-7' },
    { name: '$' },
    { low: '3', high: '2' },
    { angle: NaN },
    { date: '2025-02-29' },
    { extra: 4 },
    { bars: '1.5' },
    { days: 0 },
  ])
    assert.equal(validSetup({ ...o, ...patch }), false);
  assert.ok(validSetup({ ...o, date: '2024-02-29' }));
  assert.throws(() => readSeven(demo, 96, o));
});
test('All drawings have finite geometry at the first bar and at the lesson cutoff', () => {
  for (const index of [0, 1, 31, 74]) {
    const r = readSeven(demo, index, o);
    for (let tool = 0; tool < 7; tool++) {
      const svg = plot(r, o, {
        width: 289,
        height: 201,
        tool,
        focus: false,
        size: 40,
        fit: true,
        extra: [2, 3, 4],
        compare: true,
      });
      assert.doesNotMatch(svg, /undefined|NaN|Infinity/);
    }
  }
});
