import test from 'node:test';
import assert from 'node:assert/strict';
import { example, defaults, readSeven } from '../src/seven';
import { closeField, project, timeAt } from '../src/close-field';
import { Decimal } from '../src/core';

const tape = example();
const reading = readSeven(tape, 74, defaults());
test('A single close contributes one at its centre and exp(−1/2) one price width away', () => {
  const f = closeField(readSeven(tape, 0, defaults()), 75);
  assert.equal(f.score(0, f.price(0)), 1);
  assert.ok(Math.abs(f.score(0, f.price(0).plus(f.band)) - 0.6065306597126334) < 1e-14);
  assert.ok(f.mesh.every(Number.isFinite));
});
test('The section measures only observed closes inside the selected trailing window', () => {
  const f = closeField(reading, 24);
  const p = new Decimal('69169');
  assert.equal(f.start, 51);
  const expected = reading.b
    .slice(51)
    .reduce(
      (s, b, i) =>
        s +
        Math.exp(
          -(((i - 15) / f.sigma) ** 2 + ((Number(b.close) - 69169) / Number(f.band)) ** 2) / 2,
        ),
      0,
    );
  assert.ok(Math.abs(f.score(15, p) - expected) < 1e-12);
  const altered = structuredClone(tape);
  altered.bars[75].close = '1';
  assert.deepEqual(closeField(readSeven(altered, 74, defaults()), 24).mesh, f.mesh);
  assert.equal(f.contains(p), true);
  assert.equal(f.contains(new Decimal(0)), false);
});
test('Tiny quote differences on large absolute prices survive field normalization', () => {
  const b = structuredClone(reading);
  b.source.market.tick = '0.000000000001';
  b.b = b.b.slice(-2).map((v, i) => {
    const close = '99999999999999.00000000000' + (i + 1);
    return { ...v, close, high: close, low: close, open: close };
  });
  const f = closeField(b, 75);
  assert.ok(f.depth(f.price(0)) > f.depth(f.price(1)));
  assert.ok(f.score(0, f.price(0)) > f.score(0, f.price(1)));
});
test('A projected constant-price section always maps back to the selected time', () => {
  for (const skew of [-0.28, 0, 0.24])
    for (const pitch of [0.17, 0.36, 0.5])
      for (const u of [0, 0.11, 0.5, 0.6, 1])
        for (const z of [0, 0.5, 1]) {
          const [x, y] = project(u, z, 0.58, { skew, pitch });
          assert.ok(Number.isFinite(y));
          assert.ok(Math.abs(timeAt(x, z, skew) - u) < 1e-14);
        }
});
test('Near-edge clusters stay inside the field at full tilt', async () => {
  const { fitCamera } = await import('../src/close-field');
  const t = example();
  const close = [100, 100, 100, 100, 100, ...Array.from({ length: 13 }, (_, i) => 93 - i)];
  t.bars = close.map((v, i) => ({
    ...t.bars[i],
    open: '81',
    close: String(v),
    high: String(v),
    low: '81',
  }));
  const f = closeField(readSeven(t, 17, defaults()), 75);
  for (const skew of [-0.3, -0.235, 0, 0.3]) {
    const c = fitCamera(f.mesh, { skew, pitch: 0.42 });
    const [x, y] = project(
      2 / 17,
      f.depth(new Decimal(100)),
      f.relief(f.score(2, new Decimal(100))),
      c,
    );
    assert.ok(y > 0.04 && y < 1 && x > 0 && x < 1);
    for (const u of [0, 1])
      for (const z of [0, 1]) {
        const [edge] = project(u, z, 0, c);
        assert.ok(edge > 0 && edge < 1);
      }
  }
});

test('Motion tessellation leaves sampled relief consistent with the full 230-bar sum', async () => {
  const { columns, rows } = await import('../src/close-field');
  const t = example();
  t.bars = Array.from({ length: 230 }, (_, i) => ({
    ...t.bars[i % 96],
    timestamp: new Date(Date.UTC(2026, 0, 1, 4 * i)).toISOString(),
  }));
  const f = closeField(readSeven(t, 229, defaults()), 230);
  for (let j = 0; j <= rows; j += 8)
    for (let i = 0; i <= columns; i += 6) {
      const p = f.top.minus(f.top.minus(f.base).times(j).div(rows));
      const exact = f.relief(f.score((i * 229) / columns, p));
      assert.ok(Math.abs(exact - f.mesh[j * (columns + 1) + i]) < 6e-8);
    }
});
