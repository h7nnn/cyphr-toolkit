import assert from 'node:assert/strict';
import test from 'node:test';
import { defaults, example, readSeven } from '../src/seven';
import { chartCoordinates, chartZoom } from '../src/seven-coordinates';
import { plot } from '../src/seven-art';

const demo = example();
const setup = defaults();
const now = readSeven(demo, 74, setup);
const options = {
  width: 1150,
  height: 475,
  size: 96,
  tool: 4,
  fit: false,
  focus: true,
  compare: false,
  extra: [],
};
const screens = [
  [289, 201],
  [390, 270],
  [569, 330],
  [570, 330],
  [1150, 475],
  [2560, 800],
];
function near(actual: number, expected: number, tolerance = 1e-10) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} differs from ${expected}`);
}
function segment(svg: string, name: string) {
  const match = svg.match(
    new RegExp(`<path d="M([^ ]+) ([^L"]+)L([^ ]+) ([^"]+)" class="${name}"`),
  );
  assert.ok(match, 'Missing segment ' + name);
  return match.slice(1).map(Number);
}

test('The exported chart places the lesson anchor, wick, close and level on one linear scale', () => {
  const svg = plot(now, setup, options);
  // Independent 1150 × 475 reference: 75 bars, 8 projection slots and 71 volume pixels.
  const x = (i: number) => 18 + ((i + 0.5) * (1050 - 18)) / 83;
  // Lesson extrema 68,644 and 69,694, with 10.5% padding on each side.
  const y = (price: number) => 369 - ((price - 68533.75) * (369 - 24)) / 1270.5;
  const pivot = svg.match(/<circle cx="([^"]+)" cy="([^"]+)" r="6.5" class="pivot"/);
  assert.ok(pivot);
  near(Number(pivot[1]), x(32));
  near(Number(pivot[2]), y(68644));
  const wick = [
    ...svg.matchAll(/<path d="M([^ ]+) ([^L"]+)L([^ ]+) ([^"]+)" class="(?:rise|fall)"/g),
  ].at(-1);
  assert.ok(wick);
  near(Number(wick[1]), x(74));
  near(Number(wick[2]), y(69162.5));
  near(Number(wick[3]), x(74));
  near(Number(wick[4]), y(69038.7));
  near(segment(svg, 'current')[1], y(69120));
  near(segment(svg, 'level')[1], y(69169));
});

test('Candle and price transforms invert at every zoom, including fractional cell boundaries', () => {
  for (const [width, height] of screens)
    for (let zoom = -4; zoom <= 3; zoom++) {
      const { size } = chartZoom(width, now.b.length, zoom);
      const c = chartCoordinates(now, { ...options, width, height, size });
      assert.equal(c.start + c.count - 1, now.index);
      assert.equal(c.barAt(c.x0 - 0.01, c.y0), undefined);
      assert.equal(c.barAt(c.x(now.index + 0.5), c.y0), undefined);
      assert.equal(c.barAt(c.x(now.index), c.y1 + 1), undefined);
      for (let i = c.start; i <= now.index; i++) {
        near(c.indexAt(c.x(i)), i);
        near(c.indexAt(c.x(i + 0.3)), i + 0.3);
        assert.equal(c.barAt(c.x(i), c.y0), i);
        assert.equal(c.barAt(c.x(i - 0.5), c.y1), i);
        assert.equal(c.barAt(c.x(i + 0.5) - 0.00001, c.bottom), i);
        const bar = now.b[i];
        for (const price of [bar.low, bar.high, bar.open, bar.close]) {
          near(c.priceAt(c.y(price)).toNumber(), Number(price));
          assert.ok(c.y(price) >= c.y0 && c.y(price) <= c.bottom);
        }
      }
    }
});

test('Zoom buttons skip duplicate windows at history, replay and viewport limits', () => {
  const full = chartZoom(2560, 75, 0);
  assert.equal(full.size, 75);
  assert.equal(full.wider, 0);
  const closer = chartZoom(2560, 75, full.closer);
  assert.ok(closer.size < full.size);
  assert.equal(chartZoom(2560, 75, closer.wider).size, full.size);
  assert.deepEqual(chartZoom(390, 1, 0), { size: 1, closer: 0, wider: 0 });
  for (const [width] of screens)
    for (const available of [1, 12, 13, 28, 75, 720])
      for (let z = -4; z <= 3; z++) {
        const { size, wider, closer } = chartZoom(width, available, z);
        assert.ok(size >= 1 && size <= Math.min(230, available));
        if (wider !== z) assert.ok(chartZoom(width, available, wider).size > size);
        if (closer !== z) assert.ok(chartZoom(width, available, closer).size < size);
      }
});

test('Sub-cent ticks remain distinct atop a large price and dojis sit at their exact ordinate', () => {
  const open = '999999999999999.00002',
    close = '999999999999999.00001';
  assert.equal(Number(open), Number(close));
  const tape = {
    ...demo,
    market: { ...demo.market, tick: '0.00001' },
    bars: [{ timestamp: demo.bars[0].timestamp, open, close, high: open, low: close }],
  };
  const r = readSeven(tape, 0, setup);
  const c = chartCoordinates(r, options);
  assert.ok(c.y(close) > c.y(open));
  assert.equal(c.priceAt(c.y(close)).toFixed(5), close);
  assert.equal(c.priceAt(c.y(open)).toFixed(5), open);
  assert.equal(c.bottom, c.y1);
  const svg = plot(r, setup, options);
  assert.match(svg, /<rect class="fall"/);
  assert.match(svg, /999,999,999,999,999\.00001/);
  assert.doesNotMatch(svg, /NaN|Infinity/);
  tape.bars[0].open = tape.bars[0].high = close;
  const flat = readSeven(tape, 0, setup);
  const scale = chartCoordinates(flat, options);
  near(scale.y(close), (scale.y0 + scale.bottom) / 2);
  assert.doesNotMatch(plot(flat, setup, options), /NaN|Infinity|<rect class="rise"/);
});

test('Projected fans intersect the exact cursor price for every ratio and direction after zoom', () => {
  for (const direction of [-1, 1])
    for (let ratio = 0; ratio < 7; ratio++) {
      const o = { ...setup, direction, ratio };
      const r = readSeven(demo, 74, o);
      for (const [width, height, size] of [
        [289, 201, 12],
        [1150, 475, 96],
        [2560, 800, 60],
      ]) {
        const opts = { ...options, width, height, size, fit: true };
        const c = chartCoordinates(r, opts);
        const svg = plot(r, o, opts);
        const [x0, y0, x1, y1] = segment(svg, 'main-ray');
        const at = y0 + (y1 - y0) * ((c.x(74) - x0) / (x1 - x0));
        near(c.priceAt(at).toNumber(), 68644 + direction * 42 * 12.5 * 2 ** (ratio - 3));
        near(segment(svg, 'level')[1], at);
        if (c.start <= 32) {
          near(x0, c.x(32));
          near(c.priceAt(y0).toNumber(), 68644);
        } else assert.doesNotMatch(svg, /class="pivot"/);
      }
    }
});

test('A manual fan remains dashed until its selection close, even over a gap', () => {
  const tape = {
    ...demo,
    bars: demo.bars.filter((_, i) => i !== 55),
    options: {
      manual: {
        time: Date.parse(demo.bars[32].timestamp) / 1000,
        field: 'low' as const,
        sign: 1 as const,
        chosenAt: now.cutoff / 1000,
      },
    },
  };
  const o = { ...setup, scale: '12.5' };
  const r = readSeven(tape, 73, o);
  const c = chartCoordinates(r, options);
  const svg = plot(r, o, options);
  near(segment(svg, 'break')[0], c.x(54.5));
  near(segment(svg, 'before')[0], c.x(32));
  near(segment(svg, 'before')[2], c.x(73));
  near(segment(svg, 'main-ray')[0], c.x(73));
  near(c.priceAt(segment(svg, 'main-ray')[1]).toNumber(), 68644 + 41 * 12.5);
});

test('Fit includes a true zero and displaced labels preserve exact level and close lines', () => {
  const o = { ...setup, base: '1', ring: -1 };
  const r = readSeven(demo, 74, o);
  const opts = { ...options, tool: 3, fit: true };
  const c = chartCoordinates(r, opts);
  assert.equal(c.visible('0'), true);
  assert.equal(chartCoordinates(r, { ...opts, fit: false }).visible('0'), false);
  near(segment(plot(r, o, opts), 'level')[1], c.y('0'));
  const mobile = { ...options, width: 289, height: 201 };
  const svg = plot(now, setup, mobile);
  const scale = chartCoordinates(now, mobile);
  const [, level, end] = segment(svg, 'level');
  near(level, scale.y('69169'));
  near(segment(svg, 'current')[1], scale.y('69120'));
  assert.ok(end >= scale.x(74.5));
});

test('Bounded labels preserve tiny observations and disclose any scientific rounding', async () => {
  const { compactPrice, price } = await import('../src/seven');
  const small = { ...now, dp: 16 };
  assert.equal(compactPrice(small, '0.0000000000000013', 9), '1.3e-15');
  assert.equal(compactPrice(small, '0', 9), '0');
  assert.equal(compactPrice(now, '69169', 9), '69,169.00');
  assert.notEqual(price(now, '0.0000000000000001'), '0.00');
  for (const raw of ['999999999999999.00123', '0.000000012345678912', '-0.0001234567897654']) {
    const label = compactPrice(small, raw, 9);
    assert.ok(label.startsWith('≈') && label.length <= 9, label);
  }
});

test('Extreme quotes use a close-relative axis and two bars cannot print overlapping UTC labels', () => {
  const t = example();
  t.market.tick = '0.000000000001';
  t.bars = t.bars.slice(0, 2).map((b, i) => {
    const close = '99999999999999.00000000000' + (i + 1);
    return { ...b, open: close, close, low: close, high: close };
  });
  const r = readSeven(t, 1, setup);
  const svg = plot(r, setup, options);
  assert.ok(svg.includes('Δ close'));
  assert.ok(svg.includes('>Close</text>'));
  assert.equal(svg.match(/\d\d\/\d\d \d\d:\d\d<\/text>/g)?.length, 1);
});
