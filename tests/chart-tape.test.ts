import test from 'node:test';
import assert from 'node:assert/strict';
import { parseOHLC } from '../src/data';
import { chartTape } from '../src/chart-tape';
import { readSeven, defaults } from '../src/seven';

const file =
  'timestamp,open,high,low,close\n2024-04-08T08:00Z,100,105,100,101\n2024-04-08T09:00Z,101,104,99,102';
const local = async () =>
  (await parseOHLC(file, { symbol: 'NG', unit: 'USD', timeframe: '1H' })).dataset!;
test('Chart reads local UTC candle opens, preserves scale and cannot acquire a venue identity', async () => {
  const data = await local();
  const t = chartTape(data, '0.01', '0.25');
  const r = readSeven(t, 1, defaults());
  assert.equal(r.source.market.venue, 'Local CSV');
  assert.equal(r.source.historical, true);
  assert.equal(r.unit, '0.01');
  assert.equal(r.cutoff, Date.parse('2024-04-08T10:00Z'));
  assert.equal(r.levels[3], '102.01');
  assert.equal(t.market.tick, '0.25');
  assert.throws(() => chartTape({ ...data, source: 'market' }, '1', '1'));
  assert.throws(() => chartTape(data, '0', '1'));
  assert.throws(() => chartTape(data, '1', '-1'));
});
test('Chart rejects incomplete, misaligned and nonpositive observations', async () => {
  const d = await local();
  assert.throws(() => chartTape(d, '1', '1', Date.parse('2024-04-08T09:59Z')), /closed/);
  assert.throws(() => chartTape({ ...d, timeframe: '4H' }, '1', '1'), /UTC/);
  assert.throws(() => chartTape({ ...d, timeframe: '1W' }, '1', '1'), /interval/);
  d.bars[1].low = '0';
  assert.throws(() => chartTape(d, '1', '1'), /positive/);
});
test('Chart bounds the active slice without mutating the attached archive', async () => {
  const d = await local();
  d.bars = Array.from({ length: 100000 }, (_, i) => ({
    ...d.bars[0],
    timestamp: new Date(Date.UTC(2000, 0, 1, i)).toISOString(),
  }));
  const t = chartTape(d, '1', '1');
  assert.equal(t.bars.length, 720);
  assert.equal(t.bars[0].timestamp, d.bars.at(-720)!.timestamp);
  assert.equal(d.bars.length, 100000);
});
test('Month notation cannot silently turn into a one-minute close', async () => {
  const d = await local();
  assert.throws(() => chartTape({ ...d, timeframe: '1M' }, '1', '1'), /interval/);
  const { warnings } = await parseOHLC(file, { timeframe: '1M' });
  assert.ok(!warnings.some((s) => s.includes('longer than')));
});
test('Local calibration never truncates observed price digits or reports future gaps', async () => {
  const d = await local();
  d.bars[0].close = '100.00123';
  d.bars[1].timestamp = '2024-04-08T11:00:00.000Z';
  const t = chartTape(d, '1', '0.01');
  const r = readSeven(t, 0, defaults());
  assert.equal(r.dp, 5);
  assert.equal(r.source.market.venue === 'Local CSV' && r.source.market.gaps, 0);
  const full = readSeven(t, 1, defaults());
  assert.equal(full.source.market.venue === 'Local CSV' && full.source.market.gaps, 1);
});
