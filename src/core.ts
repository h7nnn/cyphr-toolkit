import DecimalJS from 'decimal.js';

export type Decimal = DecimalJS;
export const Decimal = DecimalJS.clone({
  precision: 50,
  rounding: DecimalJS.ROUND_HALF_EVEN,
  toExpNeg: -30,
  toExpPos: 70,
});
const Guard = Decimal.clone({ precision: 220 });
export const ENGINE_VERSION = 'graticule-decimal/1.0';
export const ORIENTATION = 'Centre 1 · east 2 · positive counterclockwise';

export class FieldError extends Error {
  constructor(
    public readonly field: string,
    message: string,
  ) {
    super(message);
    this.name = 'FieldError';
  }
}

const decimalPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

export function decimal(value: DecimalJS.Value, field = 'value'): Decimal {
  const input = String(value).trim();
  if (!decimalPattern.test(input)) throw new FieldError(field, 'Enter a finite decimal number.');
  const parsed = new Decimal(input);
  if (!parsed.isFinite()) throw new FieldError(field, 'Enter a finite decimal number.');
  return parsed;
}

export function positive(value: DecimalJS.Value, field = 'value'): Decimal {
  const number = decimal(value, field);
  if (!number.gt(0)) throw new FieldError(field, 'Enter a value greater than zero.');
  return number;
}

function checkPlaces(places: number) {
  if (!Number.isInteger(places) || places < 0 || places > 50) {
    throw new FieldError('places', 'Choose a display precision from 0 to 50 decimal places.');
  }
}

function finite(value: Decimal, field: string) {
  if (!value.isFinite()) throw new FieldError(field, 'The calculated value exceeds decimal range.');
  return value;
}

function asRaw(value: Decimal): string {
  return finite(value, 'value').toSignificantDigits(50, Decimal.ROUND_HALF_EVEN).toString();
}

function fixed(value: Decimal, places: number): string {
  const rounded = value.toDecimalPlaces(places, Decimal.ROUND_HALF_EVEN);
  if (rounded.isZero()) return new Decimal(0).toFixed(places);
  return rounded.e > 1000 ? rounded.toExponential() : rounded.toFixed(places);
}

export function format(value: DecimalJS.Value, places = 2): string {
  checkPlaces(places);
  return fixed(decimal(value), places);
}

export function signed(value: DecimalJS.Value): string {
  const num = decimal(value);
  return num.lt(0) ? '−' + num.abs().toString() : (num.gt(0) ? '+' : '') + num.toString();
}

export interface NumberFields {
  raw: string;
  display: string;
  tickSnapped: string;
}

export function numberFields(value: DecimalJS.Value, tick = '0.05', places = 2): NumberFields {
  checkPlaces(places);
  const step = positive(tick, 'tick');
  const amount = new Guard(decimal(value, 'value'));
  const snapped = finite(
    amount.div(step).toDecimalPlaces(0, Guard.ROUND_HALF_EVEN).times(step),
    'tick',
  );
  return {
    raw: asRaw(amount),
    display: fixed(amount, places),
    tickSnapped:
      step.decimalPlaces() > 1000
        ? asRaw(snapped)
        : fixed(snapped, Math.max(places, step.decimalPlaces())),
  };
}

interface RootTrace {
  root: string;
  shift: string;
  baseRoot: string;
}
export type RotationResult =
  | (RootTrace & NumberFields & { status: 'ok' })
  | (RootTrace & { status: 'outside-domain'; raw: null; display: null; tickSnapped: null });

export function rotation(
  price: string,
  angle: string,
  q = '1',
  m = '1',
  tick = '0.05',
  places = 2,
): RotationResult {
  const p = new Guard(positive(price, 'price'));
  const scale = new Guard(positive(q, 'q'));
  const multiplier = new Guard(positive(m, 'm'));
  const theta = new Guard(decimal(angle, 'angle'));
  positive(tick, 'tick');
  checkPlaces(places);
  const { trace, level } = rotationWork(p, scale, multiplier, theta);
  if (!level)
    return { status: 'outside-domain', ...trace, raw: null, display: null, tickSnapped: null };
  return { status: 'ok', ...trace, ...numberFields(level, tick, places) };
}

function rotationWork(
  p: Decimal,
  scale: Decimal,
  multiplier: Decimal,
  theta: Decimal,
  priceRoot = finite(p.times(scale).sqrt(), 'q'),
) {
  // Keep the numerator of (180√(Pq) + q mθ) / (180q) through the square.
  // Premature division can move an exact half-tick tie when √(P/q) recurs.
  const base = finite(priceRoot.div(scale), 'q');
  const displacement = multiplier.times(theta);
  const shift = finite(displacement.div(180), 'angle');
  const start = priceRoot.times(180);
  const change = scale.times(displacement);
  // Rationalizing a subtraction preserves the sign near a lower-root boundary.
  const numerator = change.isNegative()
    ? p.times(32400).minus(change.times(displacement)).times(scale).div(start.minus(change))
    : start.plus(change);
  const root = numerator.div(scale.times(180));
  const trace = { baseRoot: asRaw(base), root: asRaw(root), shift: asRaw(shift) };
  const level = root.lt(0) ? null : theta.isZero() ? p : numerator.pow(2).div(scale.times(32400));
  return { trace, level };
}

// One positive quarter-step k is 45°. Clearing the common decimal scale
// leaves (16P + k²q + 8k√(Pq)) / 16. For D-digit integer inputs the
// separation of a non-integral radical from an integer is bounded below
// by 1 / (2 × 24 × 10^D + 1), by difference of squares. Allow > 2D
// significant digits before selecting tick indices, including half-ties.
const gridGuards = [Guard, ...[360, 560, 1100, 2200].map((precision) => Decimal.clone({ precision }))];
export function upperRotationGrid(price: string, q: string, tick: string) {
  const values = [positive(price, 'price'), positive(q, 'q'), positive(tick, 'tick')];
  const digits = Math.max(0, ...values.map((x) => x.e + 1)) +
    Math.max(...values.map((x) => x.decimalPlaces()));
  if (digits > 1024) throw new FieldError('tick', 'Grid exceeds the fixed-point range.');
  const Precision = gridGuards.find((c) => c.precision >= 2 * digits + 40)!;
  const [p, scale, step] = values.map((x) => new Precision(x));
  const priceRoot = p.times(scale).sqrt();
  const turn = (angle: number) =>
    rotationWork(p, scale, new Precision(1), new Precision(angle), priceRoot).level!;
  const index = (level: Decimal, rounding: DecimalJS.Rounding) =>
    BigInt(level.div(step).toDecimalPlaces(0, rounding).toFixed(0));
  const level = turn(90);
  return {
    raw: asRaw(level),
    method: index(level, Decimal.ROUND_HALF_EVEN),
    first: index(turn(45), Decimal.ROUND_CEIL),
    last: index(turn(135), Decimal.ROUND_FLOOR),
  };
}

export function ordinate(
  price: DecimalJS.Value,
  unit: DecimalJS.Value,
  bars: DecimalJS.Value,
  a: DecimalJS.Value = '1',
  t: DecimalJS.Value = '1',
  sign: 1 | -1 = 1,
): string {
  const anchor = decimal(price, 'price');
  const u = positive(unit, 'u');
  const b = decimal(bars, 'bars');
  if (!b.isInteger() || b.lt(0))
    throw new FieldError('bars', 'Enter a nonnegative whole bar index.');
  if (sign !== 1 && sign !== -1)
    throw new FieldError('sign', 'Choose an ascending or descending line.');
  const numerator = positive(a, 'ratio');
  const denominator = positive(t, 'ratio');
  return asRaw(new Guard(u).times(numerator).times(b).times(sign).div(denominator).plus(anchor));
}

/** Rows run north to south. Columns run west to east. */
export function spiral(size = 9): number[][] {
  if (!Number.isInteger(size) || size < 1 || size > 501 || size % 2 === 0) {
    throw new FieldError('size', 'Choose a positive odd grid size up to 501.');
  }
  const matrix = Array.from({ length: size }, () => Array<number>(size).fill(0));
  let row = Math.floor(size / 2),
    col = row,
    value = 1,
    direction = 0;
  matrix[row][col] = value;
  const offsets = [
    [0, 1],
    [-1, 0],
    [0, -1],
    [1, 0],
  ];
  for (let length = 1; value < size * size; length++) {
    for (let leg = 0; leg < 2; leg++) {
      const [dy, dx] = offsets[direction++ % 4];
      for (let step = 0; step < length && value < size * size; step++) {
        row += dy;
        col += dx;
        matrix[row][col] = ++value;
      }
    }
  }
  return matrix;
}

const houseFactors: Record<string, string> = {
  '1H': '0.4',
  '4H': '0.65',
  '1D': '1',
  '1W': '2.2',
  '1M': '4',
};
const houseTiers = [
  ['L3', '-0.04'],
  ['L2', '-0.02'],
  ['L1', '-0.012'],
  ['Open', '0'],
  ['U1', '0.012'],
  ['U2', '0.02'],
  ['U3', '0.04'],
] as const;

export function houseLadder(price: DecimalJS.Value, timeframe = '1D', spacing = '1') {
  const p = positive(price, 'price');
  const multiplier = positive(spacing, 'offset');
  const factor = houseFactors[timeframe];
  if (!factor) throw new FieldError('timeframe', 'Choose a supported house ladder timeframe.');
  return houseTiers.map(([label, offset]) => ({
    label,
    offset,
    factor,
    raw: asRaw(new Guard(offset).times(factor).times(multiplier).plus(1).times(p)),
  }));
}

export function rootSteps(price: DecimalJS.Value) {
  const root = new Guard(positive(price, 'price')).sqrt();
  return Array.from({ length: 7 }, (_, i) => ({
    step: i + 1,
    raw: asRaw(root.plus(i + 1).pow(2)),
  }));
}

export type DivisorResult = { status: 'ok'; raw: string } | { status: 'outside-domain'; raw: null };
export function divisorLevel(
  price: DecimalJS.Value,
  divisor: number,
  step: number,
  side: 1 | -1 = 1,
  legacy = false,
): DivisorResult {
  const p = new Guard(positive(price, 'price'));
  const d = new Guard(positive(divisor, 'divisor'));
  if (!Number.isSafeInteger(step) || step < 0)
    throw new FieldError('step', 'Enter a nonnegative whole step.');
  if (side !== 1 && side !== -1) throw new FieldError('side', 'Choose upper or lower.');
  const order = p.times(d).cmp(new Guard(step).pow(2));
  if (side === -1 && order < 0 && !legacy) return { status: 'outside-domain', raw: null };
  const shift = new Guard(step).div(d.sqrt());
  const root =
    side === 1 ? p.sqrt().plus(shift) : order === 0 ? new Guard(0) : p.sqrt().minus(shift);
  let level = root.pow(2);
  if (legacy && side === -1 && (divisor === 6 || divisor === 12))
    level = Guard.max('0.0001', Guard.max(0, root).pow(2));
  return { status: 'ok', raw: asRaw(level) };
}

export interface Pivot {
  kind: 'high' | 'low';
  pivotAt: number;
  knownAt: number;
  firstEligible: number;
  price: string;
}
export function pivots(closes: readonly DecimalJS.Value[], n = 2): Pivot[] {
  if (!Number.isSafeInteger(n) || n < 1)
    throw new FieldError('n', 'Enter a positive whole confirmation width.');
  const prices = closes.map((v) => decimal(v, 'closes'));
  const result: Pivot[] = [];
  for (let i = n; i < prices.length - n; i++) {
    let high = true,
      low = true;
    for (let j = i - n; j <= i + n && (high || low); j++) {
      if (i === j) continue;
      const order = prices[i].cmp(prices[j]);
      high = high && order > 0;
      low = low && order < 0;
    }
    if (high || low)
      result.push({
        kind: high ? 'high' : 'low',
        pivotAt: i,
        knownAt: i + n,
        firstEligible: i + n + 1,
        price: prices[i].toString(),
      });
  }
  return result;
}

export function overbalance(
  amplitudes: readonly DecimalJS.Value[],
  durations: readonly DecimalJS.Value[],
  currentAmplitude: DecimalJS.Value,
  currentDuration: DecimalJS.Value,
) {
  if (!amplitudes.length || amplitudes.length !== durations.length)
    throw new FieldError('reactions', 'Enter paired completed reactions.');
  const nonnegative = (v: DecimalJS.Value, key: string) => {
    const x = decimal(v, key);
    if (x.lt(0)) throw new FieldError(key, 'Enter a nonnegative measure.');
    return x;
  };
  const largest = (items: readonly DecimalJS.Value[], key: string) =>
    items.reduce<Decimal>((m, v) => Decimal.max(m, nonnegative(v, key)), new Decimal(0));
  const a = largest(amplitudes, 'amplitudes'),
    b = largest(durations, 'durations');
  const currentA = nonnegative(currentAmplitude, 'currentAmplitude'),
    currentB = nonnegative(currentDuration, 'currentDuration');
  return {
    priorAmplitude: a.toString(),
    priorDuration: b.toString(),
    amplitudeRatio: a.isZero() ? null : asRaw(currentA.div(a)),
    durationRatio: b.isZero() ? null : asRaw(currentB.div(b)),
  };
}
