import test from 'node:test';
import assert from 'node:assert/strict';
import { bearing } from '../src/meridian-face';
import { plot, instrument } from '../src/seven-art';
import { example, defaults, readSeven } from '../src/seven';

test('A step is half a turn, positive angles turn counterclockwise and a descending fan reflects the ray', () => {
  const view = { tool: 3, sign: 1, setup: { ...defaults(), angle: 22.5, ring: -2, ratio: 3 } };
  assert.equal(bearing(view), -360);
  assert.equal(bearing({ ...view, tool: 1 }), 22.5);
  assert.equal(bearing({ ...view, tool: 4, sign: -1 }), -45);
});
test('Fan Box follows the boundary from low through halfway to high', () => {
  for (const [fraction, degrees] of [
    [0, -90],
    [2, 0],
    [4, 90],
  ]) {
    const setup = { ...defaults(), fraction, divisions: 4 };
    assert.equal(bearing({ tool: 5, sign: 1, setup }), degrees);
  }
});
test('Master values remain visible on the numbered path', () => {
  for (const [name, root] of [
    ['BI', 11],
    ['IIDD', 8],
    ['IID', 22],
    ['IIIF', 33],
  ] as const) {
    const setup = { ...defaults(), name };
    const r = readSeven(example(), 74, setup);
    assert.equal(r.chars.py.root, root);
    assert.ok(instrument(r, setup, 6).includes('>' + root + '</text>'));
    assert.equal(bearing({ tool: 6, sign: 1, setup, letters: r.chars }), 90 - root * 40);
  }
});
test('Contours retain volume and gaps, draw only full windows and do not depend on future closes', () => {
  const tape = example(),
    o = defaults();
  const draw = (n: number) =>
    plot(readSeven(tape, n, o), o, {
      width: 1120,
      height: 490,
      size: 96,
      tool: 3,
      fit: false,
      focus: false,
      compare: false,
      extra: [],
      contours: true,
    });
  assert.equal((draw(4).match(/data-window=/g) ?? []).length, 5);
  tape.bars.splice(15, 1);
  const before = draw(60);
  assert.equal((before.match(/data-window=/g) ?? []).length, 48);
  assert.match(before, /class="break"/);
  assert.match(before, / volume"/);
  assert.doesNotMatch(before, /NaN|undefined|Infinity/);
  tape.bars[62] = { ...tape.bars[62], high: '200000', close: '200000' };
  assert.equal(draw(60), before);
});

import { buildSurface } from '../src/relief-surface';
test('Relief geometry stays finite across a single close, a flat range and a spiky tape', () => {
  for (const heights of [[0.4], [0.33, 0.33, 0.33], [0.41, 0.7, 0.33, 0.41, 0.56]]) {
    for (const small of [true, false]) {
      const { points, indices, nx, nz } = buildSurface(
        heights,
        small ? 360 : 1380,
        680,
        small,
        0.81,
        0.15,
      );
      assert.ok(points.every(Number.isFinite));
      assert.equal(points.length, 4 * (nx + 1) * (nz + 1));
      assert.ok(indices.every((i) => i < (nx + 1) * (nz + 1)));
      assert.equal(indices.length, 2 * ((nx + 1) * nz + nz - 1));
      const zero = ((nx + 1) * nz) / 2;
      for (let i = 0; i <= nx; i++) {
        const j = (zero + i) * 4;
        assert.equal(points[j + 2], 0);
        if (heights.length < 4) assert.ok(Math.abs(points[j + 1] - heights[0]) < 1e-6);
      }
    }
  }
});
test('The relief price plane stays aligned with a linear price change at any viewport margin', () => {
  const { points, nx, nz } = buildSurface([0.4, 0.5, 0.6, 0.7], 1296, 611, false, 0.91, 0.14);
  for (let i = 0; i <= nx; i++) {
    const j = (((nx + 1) * nz) / 2 + i) * 4;
    const u = (points[j] * 1.14 - 0.14 - 0.012) / (0.91 - 0.012);
    if (u > 1 / 3 && u < 2 / 3) assert.ok(Math.abs(points[j + 1] - (0.4 + u * 0.3)) < 1e-5);
  }
});
