import { hashBars, validateDataset, type Bar, type Dataset } from './data';

/** An identified teaching tape. A fixed integer PRNG drives cent-valued daily observations. */
export async function atlasDataset(): Promise<Dataset> {
  let seed = 0x532ffe67;
  function draw(limit: number) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * limit);
  }
  const bars: Bar[] = [];
  const cents = (n: number) => (n / 100).toFixed(2);
  const regimes = [95, 120, -145, 65, -80, 105, -85, 135];
  let value = 2345000;
  const day = new Date('2026-07-06T16:00:00Z');
  while (bars.length < 64) {
    if (day.getUTCDay() !== 0 && day.getUTCDay() !== 6) {
      const i = bars.length,
        open = value,
        change = regimes[Math.floor(i / 8)] + draw(381) - 190;
      value += change;
      const high = Math.max(value, open) + draw(190) + 21,
        low = Math.min(value, open) - draw(150) - 22;
      bars.push({
        timestamp: day.toISOString(),
        open: cents(open),
        high: cents(high),
        low: cents(low),
        close: cents(value),
        volume: String(890 + draw(1040) + Math.abs(change) * 2),
      });
    }
    day.setUTCDate(day.getUTCDate() + 1);
  }
  // Normalize decimal spelling before hashing, matching imported and reopened datasets.
  for (const b of bars)
    for (const key of ['open', 'high', 'low', 'close'] as const) b[key] = String(Number(b[key]));
  return validateDataset({
    id: 'atlas-example',
    name: 'Synthetic daily tape',
    symbol: 'SYNTH',
    source: 'synthetic',
    timeframe: '1D',
    unit: 'points',
    timezone: 'UTC',
    adjustment: 'unadjusted synthetic',
    bars,
    checksum: await hashBars(bars),
  });
}
