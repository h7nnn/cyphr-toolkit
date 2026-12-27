import { Decimal } from './core';
import { timeframeMinutes, type Dataset } from './data';
import { ending, intervals, uninterrupted } from './live-feed';
import type { Tape } from './seven';

export const chartLimit = 720;

// Adapt a normalized and checksum-verified study only. Raw files always enter
// through the regular CSV importer. The full dataset remains in Studies.
export function chartTape(d: Dataset, q: string, tick: string, now = Date.now()): Tape {
  if (d.source !== 'local') throw Error('Choose an imported CSV study.');
  if (![q, tick].every((v) => /^\d{1,16}(?:\.\d{1,16})?$/.test(v) && new Decimal(v).gt(0)))
    throw Error('Use a positive quote scale and tick size with at most 16 decimal places.');
  const interval = timeframeMinutes(d.timeframe) ?? 0;
  if (!intervals.some((n) => n === interval))
    throw Error('Use a 1m, 5m, 15m, 1H, 4H or 1D interval for Chart.');
  const bars = d.bars.slice(-chartLimit);
  if (bars.length < 2 || ending(bars[bars.length - 1], interval) > now)
    throw Error('Chart needs at least two closed candles. Remove forming or future rows.');
  const { gaps } = uninterrupted(bars, interval);
  for (const b of bars) {
    if (
      new Decimal(b.low).lte(0) ||
      new Decimal(b.high).gte('1e16') ||
      [b.open, b.low, b.high, b.close].some((v) => new Decimal(v).dp() > 16)
    )
      throw Error('Chart requires positive prices below 10¹⁶ with at most 16 decimal places.');
  }
  return {
    bars,
    minutes: interval,
    historical: true,
    market: {
      pair: d.symbol,
      symbol: d.symbol,
      venue: 'Local CSV',
      q,
      tick,
      unit: d.unit,
      adjustment: d.adjustment,
      gaps,
      total: d.bars.length,
    },
  };
}
