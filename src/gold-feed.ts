import { Decimal } from './core';
import { intervals, price, validReceipt, type Market, type MarketTape, type Trade } from './live-feed';
import type { Bar } from './data';

export const publicSocket = 'wss://api.derivws.com/trading/v1/options/ws/public';
type Window = { symbol: string; start: number; end: number; step: number };
export function quoteWindow(m: Market, minutes: number, asOf: number): Window {
  if (
    m.venue !== 'Deriv' ||
    !['XAUUSD', 'XAGUSD'].includes(m.pair) ||
    !intervals.some((n) => n === minutes) ||
    !Number.isSafeInteger(asOf) ||
    asOf < 946684800
  )
    throw Error('Unsupported metal or candle window.');
  const step = minutes * 60,
    cutoff = Math.floor(asOf / step) * step;
  return {
    symbol: 'frx' + m.pair,
    step,
    end: cutoff - 1,
    start: cutoff - Math.min(step * 720, 360 * 86400),
  };
}
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
function matchesHistory(
  input: unknown,
  w: Window,
  previousSession: boolean,
): input is Record<string, unknown> {
  if (!record(input) || input.msg_type !== 'candles' || !record(input.echo_req)) return false;
  const echo = input.echo_req;
  return (
    echo.ticks_history === w.symbol &&
    echo.granularity === w.step &&
    echo.end === w.end &&
    echo.style === 'candles' &&
    (previousSession
      ? echo.start === undefined && echo.count === 721 && echo.adjust_start_time === 1
      : echo.start === w.start)
  );
}
export function readGold(
  input: unknown,
  m: Market,
  minutes: number,
  asOf: number,
  receipt: number,
  previousSession = false,
): MarketTape {
  const w = quoteWindow(m, minutes, asOf);
  if (!validReceipt(receipt)) throw Error('Invalid broker receipt time.');
  if (!matchesHistory(input, w, previousSession))
    throw Error('The broker returned a different instrument or candle window.');
  const earliest = w.start - (previousSession ? 14 * 86400 : 0);
  if (!Array.isArray(input.candles) || !input.candles.length || input.candles.length > 721)
    throw Error('Broker history is unavailable for this cutoff.');
  const bars: Bar[] = [];
  let previous = -1;
  for (const [i, row] of input.candles.entries()) {
    if (
      !record(row) ||
      typeof row.epoch !== 'number' ||
      !Number.isSafeInteger(row.epoch) ||
      row.epoch < earliest ||
      row.epoch <= previous ||
      row.epoch > w.end
    )
      throw Error('Invalid broker candle time.');
    const t = row.epoch;
    previous = t;
    // A venue retention boundary can truncate its first bucket.
    if (i === 0 && t % w.step) continue;
    if (t % w.step || t + w.step > Math.min(w.end + 1, Math.floor(receipt / 1000)))
      throw Error('Broker candle is incomplete or off the UTC grid.');
    const open = price(row.open),
      high = price(row.high),
      low = price(row.low),
      close = price(row.close);
    if (
      new Decimal(high).lt(Decimal.max(open, close, low)) ||
      new Decimal(low).gt(Decimal.min(open, close))
    )
      throw Error('Broker candle failed its OHLC bounds.');
    bars.push({ timestamp: new Date(t * 1000).toISOString(), open, high, low, close });
  }
  if (!bars.length) throw Error('No completed broker candles in this window.');
  return {
    pair: m.pair,
    minutes,
    receivedAt: receipt,
    bars: bars.slice(-720),
    ...(previousSession ? { previousSession: true } : {}),
  };
}
export function brokerQuote(input: unknown, m: Market, receipt: number): Trade | undefined {
  if (m.venue !== 'Deriv' || !record(input) || input.msg_type !== 'tick' || !record(input.tick))
    return;
  const t = input.tick;
  if (
    t.symbol !== 'frx' + m.pair ||
    typeof t.epoch !== 'number' ||
    !Number.isSafeInteger(t.epoch) ||
    t.epoch < 946684800 ||
    !validReceipt(receipt) ||
    t.epoch * 1000 > receipt
  )
    return;
  try {
    return { price: price(t.quote), at: t.epoch * 1000 };
  } catch {
    return;
  }
}
export function fetchGold(
  m: Market,
  minutes: number,
  signal: AbortSignal,
  asOf: number,
): Promise<MarketTape> {
  const w = quoteWindow(m, minutes, asOf);
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Cancelled', 'AbortError'));
      return;
    }
    const ws = new WebSocket(publicSocket);
    let settled = false,
      previousSession = false;
    function finish(result?: MarketTape, error?: unknown) {
      if (settled) return;
      settled = true;
      signal.removeEventListener('abort', abort);
      ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null;
      ws.close();
      if (result) resolve(result);
      else reject(error ?? Error('Deriv history is unavailable. Reconnect to retry.'));
    }
    const abort = () => finish(undefined, new DOMException('Cancelled', 'AbortError'));
    signal.addEventListener('abort', abort, { once: true });
    ws.onopen = () =>
      ws.send(
        JSON.stringify({
          ticks_history: w.symbol,
          granularity: w.step,
          style: 'candles',
          start: w.start,
          end: w.end,
          req_id: 1,
        }),
      );
    ws.onmessage = (e) => {
      if (typeof e.data !== 'string' || e.data.length > 600000) {
        finish(undefined, Error('Broker response exceeded its limit.'));
        return;
      }
      try {
        const v: unknown = JSON.parse(e.data);
        if (!record(v) || v.req_id !== (previousSession ? 2 : 1)) return;
        if (
          !previousSession &&
          matchesHistory(v, w, false) &&
          Array.isArray(v.candles) &&
          v.candles.length === 0
        ) {
          previousSession = true;
          ws.send(
            JSON.stringify({
              ticks_history: w.symbol,
              granularity: w.step,
              style: 'candles',
              end: w.end,
              count: 721,
              adjust_start_time: 1,
              req_id: 2,
            }),
          );
          return;
        }
        if (v.error) throw Error('Deriv could not supply this history for the selected cutoff.');
        finish(readGold(v, m, minutes, asOf, Date.now(), previousSession));
      } catch (error) {
        finish(undefined, error);
      }
    };
    ws.onerror = ws.onclose = () => finish();
  });
}
