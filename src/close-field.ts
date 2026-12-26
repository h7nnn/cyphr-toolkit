import { Decimal } from './core';
import type { Reading } from './seven';

export const model = 'cyphr/close-field/1';
export const columns = 300,
  rows = 160;
export const defaultView = { skew: -0.235, pitch: 0.36 };
export type Camera = typeof defaultView & { lift?: number };
const timeSpan = (skew: number) => Math.min(0.82, 0.95 - Math.abs(skew));

// Fit even the tallest visible ridge, including those near the far corner.
// One shared lift keeps the price section and mesh registered at every tilt.
export function fitCamera(mesh: Float32Array, view: Camera) {
  let lift = 0.55;
  const { skew, pitch } = view;
  for (let j = 0; j <= rows; j++) {
    const base = 0.706 + pitch * (j / rows - 0.5);
    for (let i = 0; i <= columns; i++) {
      const h = mesh[j * (columns + 1) + i];
      if (h > 0)
        lift = Math.min(lift, (base - pitch * skew * (i / columns - 0.5) * 1.2 - 0.078) / h);
    }
  }
  return { skew, pitch, lift };
}

// Oblique projection. Price runs from high at the back to low in front.
// No camera parameter participates in the statistic or the candle chart.
export function project(
  u: number,
  z: number,
  height: number,
  { skew, pitch, lift = 0.55 }: Camera,
) {
  const x = u - 0.5,
    depth = z - 0.5;
  return [
    0.5 + timeSpan(skew) * x + skew * depth,
    0.706 + pitch * (depth - skew * x * 1.2) - lift * height,
  ] as const;
}
export const timeAt = (x: number, z: number, skew: number) =>
  (x - 0.5 - skew * (z - 0.5)) / timeSpan(skew) + 0.5;

const gaussian = (x: number) => Math.exp(-0.5 * x * x);

// A descriptive surface at the current replay cutoff. A point in the middle
// of the window uses both neighbours, so it must not be used as an entry signal.
export function closeField(r: Reading, window: number) {
  if (!Number.isInteger(window) || window < 1 || window > 230 || !r.b.length)
    throw RangeError('Choose between 1 and 230 observed candles.');
  const bars = r.b.slice(-window);
  const n = bars.length;
  const sigma = Math.max(1.2, n * 0.032);
  const high = Decimal.max(...bars.map((b) => b.high));
  const low = Decimal.min(...bars.map((b) => b.low));
  const band = Decimal.max(high.minus(low).div(10), r.source.market.tick);
  const top = high.plus(band.times(2));
  const base = Decimal.max(0, low.minus(band.times(2)));
  const span = top.minus(base);
  const depth = (p: Decimal) => top.minus(p).div(span).toNumber();
  const contains = (p: Decimal) => p.gte(base) && p.lte(top);
  const price = (i: number) => new Decimal(bars[i].close);
  const scale = span.div(band).toNumber();
  const centres = bars.map((_, i) => depth(price(i)));
  const score = (t: number, p: Decimal) => {
    const z = depth(p);
    return centres.reduce(
      (s, c, i) => s + gaussian((t - i) / sigma) * gaussian((z - c) * scale),
      0,
    );
  };
  // Separable kernel. Only normalized differences enter binary floating point.
  const stride = columns + 1;
  const weights = new Float64Array(stride * n);
  // In the visual mesh only, omit time tails beyond 10 widths. At 230 bars
  // the absolute error per vertex is bounded by 230 exp(-50) < 4.5e-20.
  // Direct scores, the selected section and all exports use the entire sum.
  const starts = new Uint16Array(n),
    ends = new Uint16Array(n);
  for (let i = 0; i < n; i++) {
    const left = (starts[i] =
      n === 1 ? 0 : Math.max(0, Math.floor(((i - 10 * sigma) * columns) / (n - 1))));
    const right = (ends[i] =
      n === 1 ? columns : Math.min(columns, Math.ceil(((i + 10 * sigma) * columns) / (n - 1))));
    for (let x = left; x <= right; x++)
      weights[i * stride + x] = gaussian(((x / columns) * (n - 1) - i) / sigma);
  }
  const samples = new Float64Array(stride * (rows + 1));
  let peak = 0;
  for (let j = 0; j <= rows; j++) {
    const row = j * stride;
    for (let i = 0; i < n; i++) {
      const a = gaussian((j / rows - centres[i]) * scale);
      const offset = i * stride,
        end = ends[i];
      for (let x = starts[i]; x <= end; x++) samples[row + x] += a * weights[offset + x];
    }
    for (let x = 0; x <= columns; x++) peak = Math.max(peak, samples[row + x]);
  }
  const relief = (v: number) => (v / peak) ** 1.3;
  const mesh = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) mesh[i] = relief(samples[i]);
  return {
    bars,
    start: r.b.length - n,
    sigma,
    low,
    high,
    base,
    top,
    band,
    mesh,
    depth,
    price,
    score,
    contains,
    peak,
    relief,
  };
}

export type Field = ReturnType<typeof closeField>;
