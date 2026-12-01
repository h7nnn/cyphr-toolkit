import test from 'node:test';
import assert from 'node:assert/strict';
import { fanFigure, rotationFigure } from '../src/figures';
import { syntheticBars, type Bar } from '../src/data';

function cells(svg: string) {
  return Array.from(
    svg.matchAll(/data-cell="(\d+)" data-x="(-?\d+)" data-y="(-?\d+)"/g),
    ([, number, x, y]) => [Number(number), Number(x), Number(y)],
  );
}

function pinned(svg: string) {
  const match = svg.match(
    /data-role="pinned-ordinate" data-bar="([^"]+)" data-value="([^"]+)" cx="([^"]+)" cy="([^"]+)"/,
  );
  assert.ok(match, 'The pin is in the visible calibrated window');
  return { bar: match[1], value: match[2], cx: Number(match[3]), cy: Number(match[4]) };
}

test('the oblique and plan drawings share all 81 integer coordinates', () => {
  const oblique = rotationFigure({ angle: '90', projection: 'oblique', level: '23,603.38' });
  const plan = rotationFigure({ angle: '112.5', projection: 'plan' });
  const first = cells(oblique);
  assert.equal(first.length, 81);
  assert.equal(new Set(first.map(([n]) => n)).size, 81);
  assert.deepEqual(first, cells(plan));
  for (const [n, x, y] of [
    [1, 0, 0],
    [2, 1, 0],
    [3, 1, 1],
    [9, 1, -1],
    [81, 4, -4],
  ]) {
    assert.deepEqual(
      first.find(([value]) => value === n),
      [n, x, y],
    );
  }
  assert.match(oblique, /role="img" aria-labelledby=/);
  assert.match(oblique, /Constructed level 23,603.38 points/);
  assert.match(oblique, /data-role="active-angle"[^>]*>\+90°</);
  assert.match(plan, /data-role="active-angle"[^>]*>\+112.5°</);
});

test('negative, wrapped and full turns retain the signed reading and angular sweep', () => {
  function dial(angle: string) {
    return rotationFigure({ angle, projection: 'plan' });
  }
  const triangle = (svg: string) =>
    svg.match(/<polygon points="([^"]+)" data-role="degree-index"/)?.[1];
  const p90 = dial('90'),
    p450 = dial('450'),
    neg270 = dial('-270');
  assert.ok(triangle(p90));
  assert.equal(triangle(p90), triangle(p450));
  assert.equal(triangle(p90), triangle(neg270));
  assert.match(p450, /data-role="completed-turn"/);
  assert.match(p450, /data-sweep="90"/);
  assert.match(neg270, /data-sweep="-270"/);
  assert.match(neg270, /data-role="active-angle"[^>]*>−270°</);
  assert.match(dial('360'), /data-sweep="360"/);
  assert.match(dial('-360'), /data-sweep="-360"/);
  assert.match(dial('0'), /data-sweep="0"/);
});

test('camera changes preserve a pinned data point while its screen position moves', () => {
  const data = syntheticBars();
  const options = { price: '23450', u: '2.5', bars: '24', data };
  const initial = fanFigure(options);
  const first = pinned(initial);
  const zoomed = pinned(fanFigure({ ...options, zoom: 1.25, pan: 2 }));
  assert.equal(first.bar, '24');
  assert.equal(first.value, '23510');
  assert.equal(zoomed.value, first.value);
  assert.notEqual(zoomed.cx, first.cx);
  assert.equal(pinned(fanFigure({ ...options, u: '5' })).value, '23570');
  assert.equal(pinned(fanFigure({ ...options, sign: -1 })).value, '23390');
  assert.match(initial, />1×2</);
  assert.match(initial, />1×1</);
  assert.match(initial, />2×1</);
  assert.match(initial, />1.25 pt\/bar</);
  assert.match(initial, />23,510.00</);
  assert.match(initial, /viewBox="0 0 720 368"/);
});

test('detached figures contain local references only and quote tiny coordinates exactly', () => {
  const rotation = rotationFigure({
    id: 'plate / 1',
    angle: '90',
    projection: 'oblique',
    level: '<value> & "units"',
  });
  assert.match(rotation, /id="graticule-plate---1-title"/);
  assert.match(rotation, /&lt;value&gt; &amp; &quot;units&quot;/);
  const tiny = fanFigure({
    id: 'plate-fan',
    price: '0.000000012',
    u: '0.00000000001',
    bars: '24',
    data: [],
  });
  assert.equal(pinned(tiny).value, '0.00000001224');
  for (const svg of [rotation, tiny]) {
    assert.doesNotMatch(svg, /(?:href|src)="(?:https?:|\/)|foreignObject|<script|NaN/);
    const ids = new Set(Array.from(svg.matchAll(/ id="([^"]+)"/g), (m) => m[1]));
    for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.has(id));
  }
});

test('a 10,000-bar window groups drawable candles and retains the exact selected bar', () => {
  const seed = syntheticBars('100', 1)[0];
  const data: Bar[] = Array.from({ length: 10000 }, (_, i) => ({
    ...seed,
    timestamp: new Date(Date.UTC(2025, 0, 1, 0, i)).toISOString(),
  }));
  const svg = fanFigure({ price: '100', u: '.01', bars: '9999', data });
  assert.equal(pinned(svg).value, '199.99');
  assert.ok((svg.match(/stroke="#495546"/g) ?? []).length <= 92);
  assert.doesNotMatch(svg, /NaN|Infinity/);
});
