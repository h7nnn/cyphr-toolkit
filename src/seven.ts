import { symbols } from './symbols';
export { symbols } from './symbols';
import {
  Decimal,
  FieldError,
  decimal,
  format,
  houseLadder,
  ordinate,
  positive,
  rotation,
} from './core';
import { anchorTimeline, selectedAnchor } from './live-anchor';
import type { AnchorOptions } from './anchor-choice';
import type { Bar } from './data';
import { ending, uninterrupted, type Market } from './live-feed';

export const names = [
  'Golden Node',
  'Vibration',
  'Reversal',
  'Square of 9',
  'Gann Angles',
  'Fan Box',
  'Numerology',
] as const;
export const ids = ['golden', 'vibration', 'reversal', 'sq9', 'angles', 'fanbox', 'numerology'];
export const kinds = [
  'Opening ladder',
  'Root rotation',
  'Time cycles',
  'Root steps',
  'Price per bar',
  'Range divisions',
  'Symbol study',
];
export const ratios = ['1×8', '1×4', '1×2', '1×1', '2×1', '4×1', '8×1'];
export const frames = ['1H', '4H', '1D', '1W', '1M'];
export const dayCounts = [
  7, 14, 21, 28, 30, 45, 49, 60, 72, 90, 120, 135, 144, 180, 216, 270, 288, 315, 360, 540, 720,
];
export const fib = [5, 8, 13, 21, 34, 55, 89, 144, 233, 377];
export const D = (v: string | number) => new Decimal(v);
export const pretty = (s: string | number, dp = 2) => {
  const [a, b] = format(s, dp).split('.');
  return a.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (b ? '.' + b : '');
};
export function price(r: Reading, p: string | null | undefined) {
  if (p == null) return '—';
  const x = D(p);
  // A non-zero residual can be smaller than half of one displayed unit.
  return !x.isZero() && x.toDecimalPlaces(r.dp).isZero() ? x.toExponential(3) : pretty(p, r.dp);
}

// Bounded labels only. Keep precise values in the inspector and OHLC table.
// Preserve an exact shorter notation when available and flag discarded digits.
export function compactPrice(r: Reading, p: string | null, limit = 11) {
  if (p == null) return '—';
  const x = D(p);
  const rounded = x.toDecimalPlaces(r.dp);
  const display = pretty(p, r.dp);
  if (display.length <= limit && (!rounded.isZero() || x.isZero())) return display;
  if (x.toFixed().length <= limit) return x.toFixed();
  const exact = x.toExponential();
  if (exact.length <= limit) return exact;
  for (let places = limit - 3; places >= 0; places--) {
    const result = '≈' + x.toExponential(places);
    if (result.length <= limit) return result;
  }
  return '≈' + x.toExponential(0);
}

export type Tape = {
  bars: Bar[];
  market:
    | Market
    | {
        venue: 'Local CSV';
        pair: string;
        symbol: string;
        unit: string;
        adjustment: string;
        gaps: number;
        total: number;
        q: string;
        tick: string;
      };
  minutes: number;
  options?: AnchorOptions;
  demo?: boolean;
  auto?: boolean;
  historical?: boolean;
};
export interface Setup {
  angle: number;
  ring: number;
  tier: number;
  divisions: number;
  fraction: number;
  ratio: number;
  days: number;
  multiplier: string;
  unit: string;
  scale: string;
  offset: string;
  low: string;
  high: string;
  frame: string;
  open: string;
  name: string;
  direction: number;
  base: string;
  date: string;
  bars: string;
}
export function defaults(): Setup {
  return {
    angle: 180,
    ring: 1,
    tier: 4,
    divisions: 4,
    fraction: 2,
    ratio: 3,
    days: 7,
    multiplier: '1',
    unit: '',
    scale: '',
    offset: '1',
    low: '',
    high: '',
    frame: '',
    open: '',
    name: '',
    direction: 0,
    base: '',
    date: '',
    bars: '',
  };
}
export function validSetup(input: unknown): input is Setup {
  if (!input || typeof input !== 'object') return false;
  const v = input as Setup;
  if (Object.keys(v).some((k) => !Object.hasOwn(defaults(), k))) return false;
  const int = (x: number, l: number, h: number) => Number.isInteger(x) && x >= l && x <= h;
  const ok = (x: string) =>
    typeof x === 'string' && (x === '' || (/^\d{1,16}(\.\d{1,16})?$/.test(x) && Number(x) > 0));
  return (
    [v.scale, v.open, v.unit, v.low, v.high, v.base, v.multiplier, v.offset].every(ok) &&
    !!v.multiplier &&
    !!v.offset &&
    (!v.low || !v.high || D(v.high).gt(v.low)) &&
    D(v.offset).lte(4) &&
    typeof v.bars === 'string' &&
    (!v.bars || /^\d{1,6}$/.test(v.bars)) &&
    typeof v.date === 'string' &&
    (!v.date ||
      (/^(19|20|21)\d\d-\d\d-\d\d$/.test(v.date) &&
        Number.isFinite(Date.parse(v.date)) &&
        new Date(v.date).toISOString().slice(0, 10) === v.date)) &&
    int(v.ratio, 0, 6) &&
    int(v.tier, 0, 6) &&
    int(v.divisions, 2, 64) &&
    int(v.fraction, 0, v.divisions) &&
    int(v.direction, -1, 1) &&
    int(v.days, 1, 50000) &&
    int(v.ring, -100000, 100000) &&
    Number.isFinite(v.angle) &&
    Math.abs(v.angle) <= 360000 &&
    (v.frame === '' || frames.includes(v.frame)) &&
    typeof v.name === 'string' &&
    v.name.length < 65 &&
    (!v.name || /[a-z]/i.test(v.name))
  );
}
export function inverseAngle(base: string, target: string, unit: string, mult: string) {
  const p = positive(base, 'price');
  const level = decimal(target, 'target');
  if (level.lt(0)) throw new FieldError('target', 'Enter a nonnegative destination price.');
  const q = positive(unit, 'q');
  const m = positive(mult, 'm');
  // Rationalize the difference of roots. Keep small rotations until the numeric control boundary.
  const sum = level.times(q).sqrt().plus(p.times(q).sqrt());
  const angle = level.minus(p).times(180).div(sum).div(m).toNumber();
  if (!Number.isFinite(angle)) throw new FieldError('angle', 'The angle exceeds numeric range.');
  if (angle < 0 && D(angle).times(m).pow(2).times(q).gt(p.times(32400))) {
    // Conversion to binary64 crossed the lower boundary. Take the adjacent value toward zero.
    const value = Float64Array.of(angle);
    const bits = new BigUint64Array(value.buffer);
    bits[0] -= 1n;
    return value[0];
  }
  return angle;
}
export function bucketStart(ms: number, f: string) {
  const d = new Date(ms);
  if (f === '1M') return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  if (f === '1W')
    return Math.floor(ms / 86400000) * 86400000 - ((d.getUTCDay() + 6) % 7) * 86400000;
  const span = (f === '1D' ? 24 : f === '4H' ? 4 : 1) * 3600000;
  return Math.floor(ms / span) * span;
}
export const plusDays = (date: string, count: number) =>
  new Date(Date.parse(date) + 86400000 * count).toISOString().slice(0, 10);
export const sets = [
  'Gann',
  'Fibonacci',
  'Weeks',
  'Anniversaries',
  'Master years',
  'Zones',
] as const;
export function calendar(date: string, price: string, sign: number, group: number) {
  const records: { date: string; label: string; count: number; price?: string }[] = [];
  const months = (m: number) => {
    const d = new Date(date),
      day = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() + m);
    const end = new Date(d.getTime());
    end.setUTCMonth(end.getUTCMonth() + 1);
    end.setUTCDate(0);
    d.setUTCDate(Math.min(day, end.getUTCDate()));
    return {
      date: d.toISOString().slice(0, 10),
      label: m % 12 ? m + ' mo' : m / 12 + ' yr',
      count: (+d - Date.parse(date)) / 86400000,
    };
  };
  if (group === 3)
    return [1, 3, 6, 9, 12, 24, 36, 48, 60, 84, 120, 144, 252].map(months) as typeof records;
  if (group === 4)
    return [
      1, 2, 3, 5, 7, 10, 12, 15, 20, 21, 25, 30, 42, 45, 49, 50, 60, 72, 75, 84, 90, 100, 120,
    ].map((x) => months(x * 12)) as typeof records;
  const counts = [
    dayCounts,
    fib,
    dayCounts.filter((x) => x % 7 === 0),
    [],
    [],
    [30, 45, 60, 90, 120, 144, 180, 240, 270, 360],
  ][group];
  for (const n of counts)
    records.push({
      date: plusDays(date, n),
      count: n,
      label: group === 5 ? n + '°' : n + ' days',
      price:
        group === 5
          ? D(price)
              .times(360 + sign * n)
              .div(360)
              .toString()
          : undefined,
    });
  return records;
}
export function readSeven(t: Tape, index: number, o: Setup) {
  if (!validSetup(o) || !Number.isInteger(index) || index < 0 || index >= t.bars.length)
    throw Error('Check the study inputs and cursor.');
  const { minutes, market: m } = t;
  const b = t.bars.slice(0, index + 1),
    last = b[index];
  const { track, events } = anchorTimeline(b, minutes, t.options?.legacy);
  const selected = selectedAnchor(b, minutes, events, track[index], t.options?.manual);
  // Downstream readers of the source must see the same cutoff as the calculations.
  const source: Tape = { ...t, bars: b };
  if (selected.state === 'before-selection')
    source.options = t.options?.legacy ? { legacy: true } : undefined;
  const fixture = !!t.demo && !t.auto && index >= 32 && selected.state !== 'manual';
  const a = fixture
    ? {
        ...selected.anchor,
        price: '68644',
        at: 32,
        known: 32,
        sign: 1 as const,
        scale: '12.5',
        scaleKnown: 32,
        kind: 'low' as const,
        calibration: 'Example · fixed 12.50 per bar',
      }
    : selected.anchor;
  const price = o.base || a.price,
    unit = o.unit || m.q,
    sign = o.direction || a.sign;
  const date = o.date || b[a.at].timestamp.slice(0, 10);
  const scale = o.scale || a.scale;
  const chosenAt =
    selected.state === 'manual' ? t.options!.manual!.chosenAt * 1000 : ending(b[a.known], minutes);
  const bars = o.bars ? Number(o.bars) : index - a.at;
  const frame = o.frame || (minutes === 1440 ? '1D' : minutes === 240 ? '4H' : '1H');
  const start = bucketStart(Date.parse(last.timestamp), frame);
  const open =
    o.open ||
    (!o.frame || minutes <= [60, 240, 1440, 10080, 40320][frames.indexOf(frame)]
      ? b.find((x) => Date.parse(x.timestamp) === start)?.open
      : undefined);
  const ladder = open ? houseLadder(open, frame, o.offset) : [];
  let low =
    o.low || (fixture ? '68644' : b.reduce((v, x) => (D(x.low).lt(v) ? x.low : v), b[0].low));
  let high =
    o.high || (fixture ? '69694' : b.reduce((v, x) => (D(x.high).gt(v) ? x.high : v), b[0].high));
  const badRange = o.low || o.high ? D(low).gte(high) : D(low).gt(high);
  if (badRange) {
    if (o.low) high = low;
    else low = high;
  }
  // Weight the endpoints before dividing so a recurring fraction is rounded only once.
  const box = Array.from({ length: o.divisions + 1 }, (_, i) =>
    D(high)
      .times(i)
      .plus(D(low).times(o.divisions - i))
      .div(o.divisions)
      .toString(),
  );
  const fans = ratios.map((r) => {
    const [p, f] = r.split('×');
    return scale ? ordinate(price, scale, bars, p, f, sign as 1 | -1) : null;
  });
  const v = rotation(price, String(o.angle), unit, o.multiplier, m.tick);
  const square = rotation(price, String(o.ring * 180), unit, '1', m.tick);
  const when = plusDays(date, o.days),
    cutoff = ending(last, minutes);
  const chars = symbols(o.name || m.symbol.split('/')[0]);
  const levels = [
    ladder[o.tier]?.raw ?? null,
    v.raw,
    null,
    square.raw,
    fans[o.ratio],
    badRange ? null : box[o.fraction],
    null,
  ];
  const families = [
    'ladder',
    'root:' + D(o.multiplier).times(o.angle),
    'time',
    'root:' + o.ring * 180,
    'fan',
    'range',
    'symbol',
  ];
  let dp = Math.max(2, D(m.tick).dp());
  if (m.venue === 'Local CSV') {
    source.market = { ...m, total: b.length, gaps: uninterrupted(b, minutes).gaps };
    for (const v of b)
      dp = Math.max(dp, D(v.low).dp(), D(v.high).dp(), D(v.open).dp(), D(v.close).dp());
  }
  return {
    chosenAt,
    badRange,
    b,
    index,
    a,
    price,
    unit,
    scale,
    bars,
    sign,
    frame,
    open,
    ladder,
    low,
    high,
    box,
    fans,
    v,
    square,
    when,
    cutoff,
    chars,
    levels,
    families,
    dp,
    date,
    last,
    events,
    fixture,
    source,
    manual: selected.state === 'manual',
  };
}
export type Reading = ReturnType<typeof readSeven>;
export function compareLevel(r: Reading, tool: number, band = '0', tools = ids.map((_, i) => i)) {
  const value = r.levels[tool];
  if (value === null) return;
  const dist = D(value).gt(r.last.high)
    ? D(value).minus(r.last.high)
    : D(value).lt(r.last.low)
      ? D(r.last.low).minus(value)
      : D(0);
  const indices = tools.filter(
    (i) => r.levels[i] != null && D(r.levels[i]!).minus(value).abs().lte(band),
  );
  const distinct = new Set(indices.map((i) => r.families[i])).size;
  return { indices, distinct, dist: dist.toString(), above: D(value).gt(r.last.high) };
}

// A deliberately constructed lesson. All inputs for the pin are known at bar 32.
export function example(): Tape {
  let seed = 1711;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const nodes = [
    [0, 69225],
    [5, 69386],
    [9, 69314],
    [15, 69624],
    [18, 69556],
    [21, 69298],
    [24, 69353],
    [27, 69097],
    [31, 68752],
    [32, 68672],
    [35, 68858],
    [39, 68714],
    [43, 68988],
    [46, 68866],
    [49, 68923],
    [54, 69230],
    [58, 69058],
    [61, 69099],
    [65, 68956],
    [68, 69105],
    [71, 69046],
    [74, 69120],
    [77, 69282],
    [81, 69203],
    [87, 69456],
    [90, 69345],
    [95, 69498],
  ];
  let prior = 69258;
  const bars = Array.from({ length: 96 }, (_, i) => {
    const j = nodes.findIndex((n) => n[0] >= i),
      [e, y] = nodes[j],
      [s, x] = nodes[Math.max(0, j - 1)];
    const close =
      i === 74
        ? 69120
        : Math.round((x + ((y - x) * (i - s)) / Math.max(1, e - s) + (rand() - 0.5) * 55) * 10) /
          10;
    const open = prior;
    prior = close;
    const high =
      i === 74
        ? 69162.5
        : i === 15
          ? 69694
          : Math.min(69692, Math.max(open, close) + 8 + rand() * 50);
    const low = i === 32 ? 68644 : Math.max(68646, Math.min(open, close) - 8 - rand() * 56);
    return {
      timestamp: new Date(Date.UTC(2026, 0, 5) + (i - 32) * 14400000).toISOString(),
      open: String(open),
      high: high.toFixed(1),
      low: low.toFixed(1),
      close: String(close),
      volume: String(Math.round(10 + rand() * 60 + Math.abs(close - open) * 0.42)),
    };
  });
  return {
    bars,
    market: {
      pair: 'XBTUSD',
      symbol: 'BTC/USD',
      group: 'Crypto',
      venue: 'Kraken',
      tick: '0.1',
      q: '1',
    },
    minutes: 240,
    demo: true,
  };
}
