import { Decimal } from './core';
import { hashBars, validateDataset, type Bar, type Dataset } from './data';

export type Market = {
  pair: string;
  symbol: string;
  group: 'Crypto' | 'FX' | 'Metals';
  venue: 'Kraken' | 'Deriv';
  tick: string;
  q: string;
};
const crypto = (pair: string, symbol: string, tick: string): Market => ({
  pair,
  symbol,
  tick,
  q: '1',
  group: 'Crypto',
  venue: 'Kraken',
});
const fx = (pair: string, symbol: string, tick = '0.00001'): Market => ({
  pair,
  symbol,
  tick,
  q: symbol.endsWith('/JPY') ? '0.01' : '0.0001',
  group: 'FX',
  venue: 'Kraken',
});
export const gold: Market = {
  pair: 'XAUUSD',
  symbol: 'XAU/USD',
  tick: '0.01',
  q: '1',
  group: 'Metals',
  venue: 'Deriv',
};
const silver: Market = {
  pair: 'XAGUSD',
  symbol: 'XAG/USD',
  tick: '0.001',
  q: '1',
  group: 'Metals',
  venue: 'Deriv',
};
export const markets: Market[] = [
  crypto('XBTUSD', 'BTC/USD', '0.1'),
  crypto('ETHUSD', 'ETH/USD', '0.01'),
  crypto('SOLUSD', 'SOL/USD', '0.01'),
  fx('EURUSD', 'EUR/USD'),
  fx('GBPUSD', 'GBP/USD'),
  fx('USDJPY', 'USD/JPY', '0.001'),
  fx('USDCAD', 'USD/CAD'),
  fx('USDCHF', 'USD/CHF'),
  fx('AUDUSD', 'AUD/USD'),
  fx('EURGBP', 'EUR/GBP'),
  gold,
];
export const intervals = [1, 5, 15, 60, 240, 1440] as const;
export const intervalLabel = (minutes: number) =>
  minutes === 1440 ? '1D' : minutes >= 60 ? minutes / 60 + 'H' : minutes + 'm';
export const byPair = (pair: string) => markets.find((m) => m.pair === pair);
export const benchmarkFor = (m: Market) =>
  m.group === 'Metals'
    ? silver
    : markets.find(
        (b) =>
          b.pair ===
          (m.group === 'Crypto'
            ? m.pair === 'XBTUSD'
              ? 'ETHUSD'
              : 'XBTUSD'
            : m.pair === 'EURUSD'
              ? 'GBPUSD'
              : 'EURUSD'),
      )!;
export interface MarketTape {
  pair: string;
  minutes: number;
  receivedAt: number;
  bars: Bar[];
  forming?: Bar;
  previousSession?: boolean;
}
export const ending = (b: Bar, minutes: number) => Date.parse(b.timestamp) + minutes * 60000;
export const validReceipt = (ms: number) =>
  Number.isSafeInteger(ms) && ms > 0 && ms <= 8_640_000_000_000_000;
export function fresh(t: MarketTape, now = Date.now()) {
  const last = t.bars.at(-1);
  if (!last || t.previousSession || !validReceipt(t.receivedAt) || !validReceipt(now)) return false;
  const step = t.minutes * 60000,
    close = ending(last, t.minutes);
  // A recent delivery can contain an older window. Check the actual UTC close as well.
  return (
    close === Math.floor(now / step) * step &&
    close <= t.receivedAt &&
    t.receivedAt <= now &&
    now - t.receivedAt < 100000
  );
}

export function price(value: unknown, zero = false) {
  if (
    (typeof value !== 'string' && typeof value !== 'number') ||
    !/^\d{1,15}(?:\.\d{1,16})?$/.test(String(value))
  )
    throw Error('Invalid venue price or volume.');
  const d = new Decimal(value);
  if (zero ? d.isNegative() : !d.gt(0)) throw Error('Venue price or volume is out of range.');
  return d.toString();
}
function bar(input: unknown, minutes: number) {
  if (
    !Array.isArray(input) ||
    input.length !== 8 ||
    !Number.isSafeInteger(input[0]) ||
    input[0] < 0 ||
    input[0] % (minutes * 60) !== 0
  )
    throw Error('Unexpected venue candle or clock.');
  const value: Bar = {
    timestamp: new Date(input[0] * 1000).toISOString(),
    open: price(input[1]),
    high: price(input[2]),
    low: price(input[3]),
    close: price(input[4]),
    volume: price(input[6], true),
  };
  if (
    new Decimal(value.high).lt(Decimal.max(value.open, value.close, value.low)) ||
    new Decimal(value.low).gt(Decimal.min(value.open, value.close))
  )
    throw Error('Venue candle failed its OHLC bounds.');
  return value;
}

export function readOHLC(
  input: unknown,
  market: Market,
  minutes: number,
  receivedAt: number,
): MarketTape {
  if (market.venue !== 'Kraken' || !byPair(market.pair) || !intervals.some((n) => n === minutes))
    throw Error('Unknown feed selection.');
  if (!validReceipt(receivedAt)) throw Error('Invalid venue receipt time.');
  if (!input || typeof input !== 'object') throw Error('Invalid venue response.');
  const { error, result } = input as { error?: unknown; result?: Record<string, unknown> };
  if (!Array.isArray(error) || error.length || !result || typeof result !== 'object')
    throw Error('Kraken could not return this market.');
  const keys = Object.keys(result).filter((k) => k !== 'last');
  // Kraken canonical legacy pairs may prepend X/Z to the base and quote separately.
  const canonical: Record<string, string> = {
    XBTUSD: 'XXBTZUSD',
    ETHUSD: 'XETHZUSD',
    EURUSD: 'ZEURZUSD',
    GBPUSD: 'ZGBPZUSD',
    USDJPY: 'ZUSDZJPY',
    USDCAD: 'ZUSDZCAD',
    USDCHF: 'ZUSDZCHF',
    EURGBP: 'ZEURZGBP',
  };
  if (keys.length !== 1 || ![market.pair, canonical[market.pair]].includes(keys[0]))
    throw Error('Venue response belongs to another market.');
  const rows = result[keys[0]];
  if (!Array.isArray(rows) || rows.length < 2 || rows.length > 721)
    throw Error('Insufficient venue history.');
  const all = rows.map((r) => bar(r, minutes));
  if (all.some((b, i) => i > 0 && b.timestamp <= all[i - 1].timestamp))
    throw Error('Venue candles overlap or are unordered.');
  const forming = all.pop()!;
  if (Date.parse(forming.timestamp) > receivedAt)
    throw Error('Venue clock is ahead of the device. Check the system clock.');
  return { pair: market.pair, minutes, receivedAt, bars: all, forming };
}

export async function fetchTape(
  market: Market,
  minutes: number,
  signal: AbortSignal,
): Promise<MarketTape> {
  if (market.venue !== 'Kraken' || !byPair(market.pair) || !intervals.some((n) => n === minutes))
    throw Error('Unsupported market.');
  const url = new URL('https://api.kraken.com/0/public/OHLC');
  const step = minutes * 60;
  url.search = new URLSearchParams({
    pair: market.pair,
    interval: String(minutes),
    since: String((Math.floor(Date.now() / 1000 / step) - 720) * step),
  }).toString();
  const response = await fetch(url, {
    signal,
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  });
  if (!response.ok)
    throw Error(
      response.status === 429
        ? 'Venue rate limit reached.'
        : 'Kraken is unavailable (' + response.status + ').',
    );
  if (Number(response.headers.get('Content-Length')) > 600000)
    throw Error('Venue response exceeded its limit.');
  const reader = response.body?.getReader();
  if (!reader) throw Error('The venue returned an empty response.');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let text = '',
    bytes = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > 600000) {
        await reader.cancel();
        throw Error('Venue response exceeded its limit.');
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    text += decoder.decode();
  } finally {
    reader.releaseLock();
  }
  return readOHLC(JSON.parse(text), market, minutes, Date.now());
}

export function cachePayload(t: MarketTape) {
  if (!t.forming || byPair(t.pair)?.venue !== 'Kraken') throw Error('This feed is memory only.');
  const rows = [...t.bars, t.forming].map((b) => [
    Date.parse(b.timestamp) / 1000,
    b.open,
    b.high,
    b.low,
    b.close,
    '0',
    b.volume,
    0,
  ]);
  return {
    minutes: t.minutes,
    receivedAt: t.receivedAt,
    response: { error: [], result: { [t.pair]: rows } },
  };
}
export function restoreTape(raw: unknown, market: Market, minutes: number): MarketTape | undefined {
  try {
    const v = raw as ReturnType<typeof cachePayload>;
    // Older snapshots stored the interval only in the cache key.
    if (
      !v ||
      (v.minutes !== undefined && v.minutes !== minutes) ||
      !validReceipt(v.receivedAt) ||
      v.receivedAt > Date.now()
    )
      return;
    return readOHLC(v.response, market, minutes, v.receivedAt);
  } catch {
    return;
  }
}
export function uninterrupted(bars: Bar[], minutes: number) {
  const step = minutes * 60000;
  let start = 0,
    gaps = 0,
    previous: number | undefined;
  for (let i = 0; i < bars.length; i++) {
    const at = Date.parse(bars[i].timestamp);
    if (at % step !== 0 || (previous !== undefined && at <= previous))
      throw Error('Market candles must be unique and ordered on the UTC interval grid.');
    if (previous !== undefined && at - previous !== step) {
      gaps++;
      start = i;
    }
    previous = at;
  }
  return { bars: bars.slice(start), gaps };
}
export function observedWindow(bars: Bar[], minutes: number, market: Market) {
  const segment = uninterrupted(bars, minutes);
  return market.venue === 'Deriv' ? { bars, gaps: segment.gaps } : segment;
}
export async function marketDataset(m: Market, minutes: number, bars: Bar[]): Promise<Dataset> {
  return validateDataset({
    id: 'venue',
    name: m.venue + ' ' + m.symbol + ' · ' + intervalLabel(minutes),
    source: 'market',
    symbol: m.symbol,
    unit: m.symbol.split('/')[1],
    timeframe: intervalLabel(minutes),
    timezone: 'UTC',
    adjustment:
      m.venue === 'Deriv'
        ? 'Deriv OTC metal quotes · observed bars · UTC bucket opens'
        : 'Kraken spot · unadjusted trades · UTC bucket opens',
    bars,
    checksum: await hashBars(bars),
  });
}

export interface Trade {
  price: string;
  at: number;
}
export function lastTrade(input: unknown, symbol: string, now: number): Trade | undefined {
  if (!validReceipt(now) || !input || typeof input !== 'object') return;
  const msg = input as { channel?: string; type?: string; data?: unknown[] };
  if (
    msg.channel !== 'trade' ||
    !['update', 'snapshot'].includes(msg.type ?? '') ||
    !Array.isArray(msg.data) ||
    msg.data.length > 500
  )
    return;
  let last: Trade | undefined;
  let lastSubmillis = 0;
  for (const item of msg.data) {
    if (!item || typeof item !== 'object') continue;
    const t = item as { symbol?: string; price?: number; timestamp?: string };
    if (t.symbol !== symbol || typeof t.timestamp !== 'string') continue;
    const match = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d{1,9}))?Z$/.exec(t.timestamp);
    if (!match) continue;
    // Date.parse rolls impossible days into the next month and loses sub-millisecond order.
    const fraction = (match[2] ?? '').padEnd(9, '0'),
      stamp = match[1] + '.' + fraction.slice(0, 3) + 'Z',
      at = Date.parse(stamp),
      submillis = Number(fraction.slice(3));
    if (
      !Number.isFinite(at) ||
      at > now ||
      (at === now && submillis > 0) ||
      new Date(at).toISOString() !== stamp ||
      (last && (at < last.at || (at === last.at && submillis < lastSubmillis)))
    )
      continue;
    try {
      last = { price: price(t.price), at };
      lastSubmillis = submillis;
    } catch {
      /* ignore malformed individual trade */
    }
  }
  return last;
}
