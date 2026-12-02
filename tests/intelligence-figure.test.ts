import test from 'node:test';
import assert from 'node:assert/strict';
import { syntheticBars, type Bar, type Dataset } from '../src/data';
import { intelligenceFigure } from '../src/intelligence-figure';

function tape(bars: Bar[], timezone = 'UTC'): Dataset {
  return {
    id: 'fixture', name: 'Measured tape', source: 'local', symbol: 'TEST', timeframe: '1m',
    unit: 'points', timezone, adjustment: 'unadjusted', checksum: '', bars,
  };
}

const prefix = [
  { timestamp:'2026-10-02T09:00:00.000Z', open:'10', high:'12', low:'9', close:'11' },
  { timestamp:'2026-10-02T09:01:00.000Z', open:'11', high:'13', low:'10', close:'12' },
  { timestamp:'2026-10-02T09:02:00.000Z', open:'12', high:'14', low:'11', close:'13' },
];

test('selected drawing uses only observed OHLC, in the dataset timezone, with a calibrated range fan', () => {
  const svg = intelligenceFigure(tape(prefix, 'America/New_York'), 2);
  assert.match(svg, /role="img" aria-label="TEST price and time section, bars 1 through 3"/);
  assert.match(svg, /data-one-to-one="2.5"/);
  assert.match(svg, /data-layer="observed-half" data-value="11.5"/);
  assert.match(svg, /data-layer="selected-close" data-value="13"/);
  assert.match(svg, />05:00</);
  assert.match(svg, /02 Oct 2026 · America\/New_York/);
  assert.equal(svg.match(/data-ohlc="/g)?.length, 3);
  const withFuture = tape([...prefix, { ...prefix[2], timestamp:'2026-10-02T09:03:00.000Z', high:'42', low:'1' }], 'America/New_York');
  assert.equal(intelligenceFigure(withFuture, 2), svg);
});

test('64-bar display window retains the half level of the whole observed prefix', () => {
  const bars = syntheticBars('100', 67).map((b, i) => ({
    ...b, open:'4', high: i === 0 ? '12' : '10', low:'2', close:'7',
  }));
  const svg = intelligenceFigure(tape(bars), 65);
  assert.match(svg, /data-ohlc="3"/);
  assert.match(svg, /data-ohlc="66"/);
  assert.doesNotMatch(svg, /data-ohlc="(?:1|2|67)"/);
  assert.equal(svg.match(/data-ohlc="/g)?.length, 64);
  assert.match(svg, /data-layer="observed-half" data-value="7"/);
  assert.match(svg, /data-one-to-one="0\.126984126/);

  const offFrame = intelligenceFigure(tape([{ ...bars[0], high:'98' }, ...bars.slice(1)]), 65);
  assert.doesNotMatch(offFrame, /data-layer="observed-half"/);
  assert.match(offFrame, /½ observed 50 outside frame/);
});

test('flat ranges, a single range bar and invalid cursors remain visible without a fictitious fan', () => {
  const flat = prefix.map(b => ({ ...b, open:'0', high:'0', low:'0', close:'0' }));
  for (const [bars, index] of [[flat, 2], [prefix, 0]] as const) {
    const svg = intelligenceFigure(tape(bars), index);
    assert.doesNotMatch(svg, /data-layer="range-fan"|NaN|Infinity/);
    assert.match(svg, /data-layer="selected-close"/);
  }
  for (const n of [-1, NaN, 0.5, 3]) {
    const svg = intelligenceFigure(tape(prefix), n);
    assert.match(svg, /No observed bar at this cursor/);
    assert.doesNotMatch(svg, /data-ohlc|data-layer=/);
  }
  assert.match(intelligenceFigure(tape([]), 0), /No observed bar at this cursor/);
});

test('large precise inputs keep the genuine high-low span and escape imported quote units', () => {
  const append = (part:string) => '9999999999999999999999999999999999999.' + part;
  const bars = prefix.map((b, i) => ({
    ...b, open:append('0002'), high:append(i === 1 ? '0009' : '0007'),
    low:append('0001'), close:append('0003'),
  }));
  const dataset = { ...tape(bars), unit: '<s> & ' + String.fromCharCode(34, 39) };
  const svg = intelligenceFigure(dataset, 2);
  assert.match(svg, /data-one-to-one="0\.0004"/);
  assert.match(svg, /&lt;s&gt; &amp; &quot;&#39;/);
  assert.doesNotMatch(svg, /NaN|Infinity/);
  assert.doesNotMatch(svg, /<s\b|<script\b/i);
});
