import assert from 'node:assert/strict';
import test from 'node:test';
import { FieldError, rotation } from '../src/core';
import { calendar, defaults, example, inverseAngle, readSeven, validSetup } from '../src/seven';

test('recurring intermediate roots preserve exact display and exchange tick ties', () => {
  // 9 × (1/3 − 1/6)² = 1/4. Both 0.2 and the zero tick have even indices.
  const values = (angle: string) => {
    const r = rotation('1', angle, '9', '1', '0.5', 1);
    return [r.display, r.tickSnapped];
  };
  assert.deepEqual(values('-30'), ['0.2', '0.0']);
  assert.deepEqual(values('150'), ['12.2', '12.0']);
  assert.deepEqual(values('-30.000000000000001'), ['0.2', '0.0']);
  assert.deepEqual(values('-29.999999999999999'), ['0.3', '0.5']);
  assert.equal(rotation('1', '-60', '9').raw, '0');
  assert.equal(rotation('1', '-60.000000000000001', '9').raw, null);
});

test('inverse preserves a small signed angle and enforces the forward price domain', () => {
  const multiplier = '1000000000000';
  for (const [price, target, expected] of [
    ['1', '4', 1.8e-10],
    ['4', '1', -1.8e-10],
  ] as const) {
    const angle = inverseAngle(price, target, '1', multiplier);
    assert.equal(angle, expected);
    assert.equal(rotation(price, String(angle), '1', multiplier).raw, target);
  }
  assert.equal(inverseAngle('1', '0', '9', '1'), -60);
  const near = inverseAngle('9999999999999999', '0.0000000000000001', '1', '123456');
  assert.equal(rotation('9999999999999999', String(near), '1', '123456').status, 'ok');
  assert.equal(rotation('2', String(inverseAngle('2', '0', '1', '1'))).status, 'ok');
  assert.throws(() => inverseAngle('0', '1', '1', '1'), FieldError);
  assert.throws(() => inverseAngle('1', '-1', '1', '1'), FieldError);
  assert.throws(() => inverseAngle('1', '1', '0', '1'), FieldError);
  assert.throws(() => inverseAngle('1', '1', '1', '0'), FieldError);
});

test('spacing and range boundaries use decimal comparisons and a single division', () => {
  const setup = defaults();
  assert.ok(validSetup({ ...setup, offset: '4.0000000000000000' }));
  assert.equal(validSetup({ ...setup, offset: '4.0000000000000001' }), false);
  const t = example();
  for (const bound of [{ low: '69694' }, { high: '68644' }]) {
    const r = readSeven(t, 74, { ...setup, ...bound });
    assert.equal(r.badRange, true);
    assert.equal(r.levels[5], null);
  }
  const r = readSeven(t, 74, { ...setup, low: '1', high: '2', divisions: 23, fraction: 3 });
  // 26 / 23 at 50 significant digits.
  assert.equal(r.levels[5], '1.1304347826086956521739130434782608695652173913043');
});

test('configured ladder and linear zone round only the final level', () => {
  const r = readSeven(example(), 74, {
    ...defaults(),
    open: '9876543210123456.7890123456789012',
    frame: '4H',
    offset: '3.1234567890123461',
  });
  assert.equal(r.levels[0], '10117165066468201.220134484682919644421665618040421');
  // The lower 240° zone is two thirds when the price is 2.
  const zone = calendar('2024-02-29', '2', -1, 5).find((x) => x.count === 240);
  assert.equal(zone?.price, '0.66666666666666666666666666666666666666666666666667');
});

test('a replay reading, including its attached source, contains only observations through its close', () => {
  const t = { ...example(), auto: true };
  const manual = {
    time: Date.parse(t.bars[32].timestamp) / 1000,
    chosenAt: Date.parse(t.bars[75].timestamp) / 1000,
    field: 'low' as const,
    sign: 1 as const,
  };
  const pinned = { ...t, options: { manual } };
  for (const index of [0, 31, 32, 73, 74, 75]) {
    const r = readSeven(pinned, index, defaults());
    assert.deepEqual(
      r,
      readSeven({ ...pinned, bars: t.bars.slice(0, index + 1) }, index, defaults()),
    );
    assert.equal(r.source.bars.length, index + 1);
    assert.equal(r.source.options?.manual, index < 74 ? undefined : manual);
  }
});
