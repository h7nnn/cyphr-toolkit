import { Decimal } from './core';
import type { Reading } from './seven';

export interface ChartFrame {
  width: number;
  height: number;
  size: number;
  tool: number;
  fit: boolean;
}

/** The selected close stays at the right edge of the observed bars at every zoom. */
export function chartZoom(width: number, available: number, zoom: number) {
  const limit = Math.min(230, available);
  const base = Math.min(limit, width / (width < 570 ? 8 : 10));
  const count = (step: number) => Math.min(limit, Math.max(12, Math.floor(base * 1.45 ** step)));
  const size = count(zoom);
  // A resize or replay step can leave several zoom settings showing all available bars.
  function next(direction: 1 | -1) {
    for (let z = zoom + direction; z >= -4 && z <= 3; z += direction)
      if (count(z) !== size) return z;
    return zoom;
  }
  return { size, closer: next(-1), wider: next(1) };
}

/** Map observed-bar indices and raw prices to SVG user units. Only the final
 * normalized price ratio becomes a floating-point number, keeping small ticks
 * distinct even when the absolute prices exceed binary64 precision. */
export function chartCoordinates(r: Reading, frame: ChartFrame) {
  const { width, height, size, tool, fit } = frame;
  const mobile = width < 570;
  const x0 = mobile ? 8 : 18,
    x1 = width - (mobile ? 78 : 100),
    y0 = 24,
    y1 = height - 35;
  const count = Math.min(r.b.length, size);
  if (!Number.isInteger(count) || count < 1)
    throw new RangeError('The chart needs at least one candle.');
  const start = r.b.length - count;
  const list = r.b.slice(start);
  const volume = list.some((bar) => bar.volume !== undefined);
  const bottom = y1 - (volume ? Math.round(height * 0.15) : 0);
  if (![width, height].every(Number.isFinite) || x1 <= x0 || bottom <= y0)
    throw new RangeError('The chart needs a usable plot area.');

  const future = mobile ? 3 : 8;
  const space = (x1 - x0) / (count + future);
  const x = (index: number) => x0 + (index - start + 0.5) * space;
  const indexAt = (px: number) => start + (px - x0) / space - 0.5;
  function barAt(px: number, py: number) {
    if (!(px >= x0 && px < x(start + count - 0.5) && py >= 0 && py <= y1)) return;
    // Half-open cells include their left edge, even at a fractional pixel boundary.
    const i = Math.floor(indexAt(px) + 0.5);
    return px < x(i - 0.5) ? i - 1 : px >= x(i + 0.5) ? i + 1 : i;
  }

  const level = fit ? r.levels[tool] : null;
  const extra = level == null ? [] : [level];
  const high = Decimal.max(...list.map((b) => b.high), ...extra);
  const low = Decimal.min(...list.map((b) => b.low), ...extra);
  const pad = Decimal.max(
    high.minus(low).times('0.105'),
    new Decimal(r.source.market.tick).times(3),
  );
  const min = low.minus(pad),
    max = high.plus(pad),
    span = max.minus(min);
  const y = (price: string | Decimal | number) =>
    bottom - (bottom - y0) * new Decimal(price).minus(min).div(span).toNumber();
  const priceAt = (py: number) => min.plus(span.times(bottom - py).div(bottom - y0));
  const visible = (price: string) => min.lte(price) && max.gte(price);

  return {
    mobile,
    x0,
    x1,
    y0,
    y1,
    bottom,
    count,
    start,
    list,
    future,
    space,
    x,
    indexAt,
    barAt,
    y,
    priceAt,
    visible,
  };
}
