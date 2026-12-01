import { Decimal, rotation, ordinate, rootSteps, divisorLevel, houseLadder, pivots } from './core';
import { civilEpoch, sessionStatus } from './data';
import {
  type Cell,
  type Entry,
  type Values,
  type CatalogContext,
  CatalogError,
  define,
  here,
  price,
  high,
  low,
  unit,
  quote,
  multiplier,
  angle,
  tick,
  bars,
  policy,
  timeframe,
  num,
  integer,
  bounds,
  table,
  seq,
  textField,
  numberField,
  choice,
  house,
  modern,
  math,
  date,
  date2,
  tol,
  display,
} from './catalog-types';
import { project, calendarFor, calendars, calendarRoll } from './catalog-time';

const missing = 'Outside root domain';
const dateOptional = { ...date, default: '', optional: true };
const date2Optional = { ...date2, default: '', optional: true };
const modes = choice('policy', 'Extension convention', ['linear', 'v18.2 replay']);
export const ratios: [number, number][] = [
  [8, 1],
  [4, 1],
  [2, 1],
  [1, 1],
  [1, 2],
  [1, 4],
  [1, 8],
];
const subdivisions = numberField('divisions', 'Price divisions', '8');

function divisorEntry(
  d: number,
  id: string,
  name: string,
  steps: number,
  fn: string,
  alias: string[],
): Entry {
  return define(
    id,
    name,
    'Price',
    modern,
    'How far does one root step divided by √' + d + ' move the level?',
    '(√P ± n/√' + d + ')², with a versioned lower-root rule.',
    d === 12 ? [price, policy, dateOptional, calendars, calendarRoll] : [price, policy],
    (v) => {
      const p = num(v, 'price', 'positive').toString(),
        legacy = v.policy === 'v18.2 replay';
      const row = (n: number, side: 1 | -1): Cell[] => {
        const r = divisorLevel(p, d, n, side, legacy);
        const out: Cell[] = [side * n, r.raw === null ? missing : new Decimal(r.raw)];
        if (d === 12)
          out.push(v.date ? (project(v, n, 'months').date ?? 'Unavailable session') : 'N/A');
        return out;
      };
      const anchor: Cell[] = [0, new Decimal(p)];
      if (d === 12) anchor.push(v.date || 'N/A');
      const rows =
        d === 5
          ? [anchor, ...seq(1, steps).flatMap((n) => [row(n, 1), row(n, -1)])]
          : [
              ...seq(1, steps)
                .reverse()
                .map((n) => row(n, 1)),
              anchor,
              ...seq(1, steps).map((n) => row(n, -1)),
            ];
      const rule = legacy
        ? d === 5
          ? 'Replay v18.2 by squaring a signed intermediate root.'
          : 'Replay v18.2 by flooring negative roots at zero and lower prices at 0.0001.'
        : 'Accept a zero root. Label a negative intermediate root outside domain.';
      return table(
        d === 12
          ? ['Signed step', 'Level · points', 'Paired month']
          : ['Signed step', 'Level · points'],
        rows,
        ['Take the square root of the normalized anchor.', rule],
      );
    },
    alias,
    here(fn),
  );
}
export function resolvedAnchor(v: Values, c: CatalogContext, side: 'A' | 'B') {
  const mode = v['anchorType' + side],
    key = side === 'A' ? 'price' : 'price2';
  if (mode === 'manual')
    return {
      p: num(v, key, 'positive').toString(),
      origin: 'Manual extreme · hindsight selection',
      time: null,
    };
  const data = c.bars ?? [];
  if (!data.length)
    throw new CatalogError('anchorType' + side, 'Attach a local dataset to select this anchor.');
  const index = integer(v, 'index' + side, 0, data.length - 1),
    selected = data[index];
  if (mode === 'session open') {
    const calendar = calendarFor(v);
    const zone =
      v.calendar === 'custom' || v.calendar === 'synthetic'
        ? calendar.zone
        : c.zone || calendar.zone;
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const civilDate = (b: typeof selected) => {
      const instant = b.timestamp ?? b.time;
      if (!instant || !Number.isFinite(Date.parse(instant)))
        throw new CatalogError('index' + side, 'Session anchors require dated OHLC bars.');
      return formatter.format(new Date(instant));
    };
    const selectedDate = civilDate(selected);
    const status = sessionStatus(selectedDate, calendar);
    if (status === 'unavailable' || status === 'closed')
      throw new CatalogError(
        'index' + side,
        'The selected date is ' + status + ' on the declared calendar.',
      );
    const byDate = data.find((b) => civilDate(b) === selectedDate) ?? selected;
    return {
      p: byDate.open,
      origin: 'Session open · first available bar on ' + selectedDate + ' in ' + zone,
      time: byDate.timestamp ?? byDate.time ?? null,
    };
  }
  const confirmed = pivots(data.map((b) => b.close))
    .filter((p) => p.knownAt <= index)
    .at(-1);
  if (!confirmed)
    throw new CatalogError('index' + side, 'No confirmed close pivot was available by this bar.');
  const bar = data[confirmed.knownAt];
  return {
    p: confirmed.price,
    origin:
      'Confirmed ' +
      confirmed.kind +
      ' at ' +
      confirmed.pivotAt +
      ' · known at ' +
      confirmed.knownAt,
    time: bar.timestamp ?? bar.time ?? null,
  };
}
export const priceMethods: Entry[] = [
  define(
    'rotation',
    'Square of Nine',
    'Price',
    modern,
    'What price corresponds to a signed rotation from this anchor?',
    'r = √(P/q) + mθ/180. L = qr² for r ≥ 0.',
    [price, angle, quote, multiplier, tick],
    (v) => {
      const r = rotation(v.price, v.angle, v.q, v.m, v.tick);
      return table(
        ['Signed angle · °', 'Level · points', 'Tick-snapped · points'],
        [[v.angle, r.raw === null ? missing : new Decimal(r.raw), r.tickSnapped ?? 'N/A']],
        [
          'Normalize the anchor by its quote scale.',
          'Base root ' + r.baseRoot + ' plus displacement ' + r.shift + ' gives ' + r.root + '.',
          'Square the result and restore quote units.',
        ],
      );
    },
    ['square of nine', 'rotation desk'],
  ),
  define(
    'fan',
    'Angle fan',
    'Price × Time',
    modern,
    'How does the calibration change the ordinate at a pinned bar?',
    'P₀ + s × u × (a/t) × b.',
    [price, unit, bars, choice('direction', 'Direction', ['up', 'down'])],
    (v) => {
      num(v, 'price', 'positive');
      num(v, 'u', 'positive');
      const b = integer(v, 'bars', 0, 1000000),
        s = v.direction === 'down' ? -1 : 1;
      return table(
        ['Price : time', 'Elapsed bars', 'Scale · points/bar', 'Ordinate · points'],
        [
          [1, 2],
          [1, 1],
          [2, 1],
        ].map(([a, t]) => [
          a + '×' + t,
          b,
          v.u,
          new Decimal(ordinate(v.price, v.u, String(b), String(a), String(t), s)),
        ]),
        [
          'Pin the bar in data coordinates.',
          'The price change equals the unit, multiplied by the price/time ratio and elapsed bars.',
        ],
      );
    },
    ['calibrated fan'],
  ),
  define(
    'golden',
    'House ladder',
    'Price',
    house,
    'Which levels surround the opening price at this timeframe?',
    'O × (1 ± f × o), where o = 0.012, 0.020, 0.040.',
    [price, timeframe],
    (v) =>
      table(
        ['Tier', 'Level · points'],
        houseLadder(num(v, 'price', 'positive').toString(), v.timeframe).map((x) => [
          x.label,
          new Decimal(x.raw),
        ]),
        ['Select the archival timeframe factor. Apply each signed percentage to the same open.'],
      ),
    ['Golden Node'],
    here('gnLevels'),
  ),
  define(
    'vibration',
    'Legacy root rotation',
    'Price',
    modern,
    'Which levels did the archived root rotation produce?',
    '(max(0, √P + mθ/180))² for negative θ.',
    [price, multiplier],
    (v) => {
      num(v, 'price', 'positive');
      num(v, 'm', 'positive');
      return table(
        ['Signed angle · °', 'Level · points'],
        seq(-8, 8).map((i) => [
          i * 45,
          new Decimal(rotation(v.price, String(i * 45), '1', v.m).raw ?? '0'),
        ]),
        ['Use the sixteen 45° increments and their anchor. Replay the v18.2 lower-root clamp.'],
      );
    },
    ['vibration grid'],
    here('vbCalc'),
  ),
  define(
    'sq9',
    'Legacy root steps',
    'Price',
    modern,
    'Where do seven full root increments fall?',
    '(√P + k)², k = 1…7.',
    [price],
    (v) =>
      table(
        ['Root step', 'Equivalent rotation · °', 'Level · points'],
        rootSteps(num(v, 'price', 'positive').toString()).map((r) => [
          r.step,
          r.step * 180,
          new Decimal(r.raw),
        ]),
        ['Add each positive integer to the anchor root. A +1 step equals 180° at unit multiplier.'],
      ),
    ['square of 9 rings'],
    here('calcSq9'),
  ),
  divisorEntry(6, 'hex', 'Hexagon grid', 6, 'calcHex', ['hexagon']),
  divisorEntry(12, 'sq12', 'Square of 12', 12, 'calcSq12', ['square of twelve']),
  divisorEntry(5, 'sq5', 'Square of 5', 7, 'calcSq5', ['square of five']),
  define(
    'angles',
    'Legacy ratio table',
    'Price × Time',
    modern,
    'Which multiples does the archived angle table assign to the base price?',
    'Apply the archived direct and reciprocal price ratios.',
    [price],
    (v) => {
      const p = num(v, 'price', 'positive');
      const rows: Cell[][] = [];
      for (const dir of ['Direct', 'Reciprocal'])
        for (const [a, t] of ratios)
          rows.push([
            t + '×' + a,
            dir,
            dir === 'Direct' ? a + '/' + t : t + '/' + a,
            dir === 'Direct' ? p.mul(a).div(t) : p.mul(t).div(a),
          ]);
      return table(['Archive label', 'Operation', 'Price factor', 'Level · points'], rows, [
        'Retain the archival ratio labels. Each row multiplies the base price once.',
      ]);
    },
    ['gann angles'],
    here('calcAng'),
  ),
  define(
    'oct',
    'Octave ladder',
    'Price',
    math,
    'Which doubled and halved prices surround the anchor?',
    'P × 2ᵏ, k = −4…4.',
    [price],
    (v) => {
      const p = num(v, 'price', 'positive');
      return table(
        ['Exponent', 'Multiple', 'Level · points'],
        seq(-4, 4)
          .reverse()
          .map((k) => [k, new Decimal(2).pow(k).toString(), p.mul(new Decimal(2).pow(k))]),
        ['Multiply the anchor by each power of two.'],
      );
    },
    ['octaves'],
    here('calcOct'),
  ),
  define(
    'sqr',
    'Root multiples',
    'Price',
    math,
    'Where are direct and reciprocal square-root multiples?',
    'P√n and P/√n, n = 2…16.',
    [price],
    (v) => {
      const p = num(v, 'price', 'positive');
      return table(
        ['Operation', 'Level · points'],
        [
          ['Anchor', p],
          ...seq(2, 16).flatMap((n) => {
            const r = new Decimal(n).sqrt();
            return [
              ['×√' + n, p.mul(r)],
              ['÷√' + n, p.div(r)],
            ];
          }),
        ],
        ['Multiply or divide the original price by the square root of each whole number.'],
      );
    },
    ['square-root multiples'],
    here('calcSqr'),
  ),
  define(
    'range',
    'Range extensions',
    'Price',
    math,
    'Where does a measured range extend beyond its endpoints?',
    'H + a(H−L) and L − a(H−L).',
    [low, high, modes],
    (v) => {
      const { lo, hi, range } = bounds(v),
        a = ['0.618', '1', '1.272', '1.382', '1.5', '1.618', '2', '2.618'];
      const rows: Cell[][] = a.map((f) => [f, 'Above high', hi.plus(range.mul(f))]);
      rows.push(
        ...a.map((f) => {
          const x = lo.minus(range.mul(f));
          return [f, 'Below low', v.policy === 'v18.2 replay' ? Decimal.max(0, x) : x];
        }),
        ['1', 'Range size', range],
      );
      return table(['Multiple', 'Construction', 'Points'], rows, [
        'Use the full high–low difference for every extension. ' +
          (v.policy === 'linear'
            ? 'Allow signed coordinates below zero.'
            : 'Clamp negative lower extensions to zero in v18.2 replay.'),
      ]);
    },
    ['extensions'],
    here('calcRange'),
  ),
  define(
    'half',
    'Midpoint and eighths',
    'Price',
    math,
    'Which levels divide the range into eighths, including its midpoint?',
    'L + (H−L)i/8.',
    [low, high, dateOptional, date2Optional],
    (v) => {
      const { lo, range } = bounds(v);
      const rows: Cell[][] = seq(0, 8).map((i) => [
        i + '/8',
        i === 4 ? 'Midpoint' : 'Range division',
        lo.plus(range.mul(i).div(8)),
      ]);
      if (v.date && v.date2)
        rows.push([
          '1/2',
          'Civil date midpoint',
          new Date((civilEpoch(v.date) + civilEpoch(v.date2)) / 2).toISOString().slice(0, 10),
        ]);
      return table(['Fraction', 'Construction', 'Value'], rows, [
        'Use both prices as inclusive endpoints. When both dates are supplied, average their UTC civil-day coordinates.',
      ]);
    },
    ['half rule'],
    here('calcHalf'),
  ),
  define(
    'fanbox',
    'Range box',
    'Price × Time',
    math,
    'Which coordinates divide the same price and bar span?',
    '(i × b/n, L + i(H−L)/n), i = 0…n.',
    [low, high, choice('divisions', 'Price divisions', ['3', '4', '5', '6', '8'], '4'), bars],
    (v) => {
      const { lo, range } = bounds(v),
        n = integer(v, 'divisions', 1, 144),
        b = num(v, 'bars', 'positive');
      return table(
        ['Division', 'Range · %', 'Bar coordinate', 'Level · points'],
        seq(0, n)
          .reverse()
          .map((i) => [
            i + '/' + n,
            new Decimal(i).mul(100).div(n),
            b.mul(i).div(n),
            lo.plus(range.mul(i).div(n)),
          ]),
        ['Split the measured price and time spans into the same number of equal divisions.'],
      );
    },
    ['box', 'fan box', 'range divisions'],
    here('calcFB'),
  ),
  define(
    'wheel',
    'Range wheel',
    'Price × Time',
    math,
    'Which range price corresponds to a linear angle?',
    'L + (H−L)θ/360.',
    [low, high, { ...numberField('current', 'Observed price · points', ''), optional: true }],
    (v) => {
      const { lo, hi, range } = bounds(v);
      const rows: Cell[][] = seq(0, 16).map((i) => [
        i * 22.5,
        lo.plus(range.mul(i).div(16)),
        'Constructed',
      ]);
      if (v.current) {
        const p = num(v, 'current');
        rows.push([
          p.minus(lo).mul(360).div(range),
          p,
          p.lt(lo) || p.gt(hi) ? 'Observed · outside range' : 'Observed',
        ]);
      }
      return table(['Angle · degrees', 'Level · points', 'Origin'], rows, [
        'Map 0° to the low and 360° to the high.',
      ]);
    },
    ['range wheel'],
    here('calcWheel'),
  ),
  define(
    'scale-lens',
    'Scale Lens',
    'Price × Time',
    math,
    'How many bars square the range, high or low at three scales?',
    'b = (H−L)/u or (P−origin)/u.',
    [
      low,
      high,
      unit,
      numberField('origin', 'Price origin · points', '0'),
      choice('rounding', 'Bar rounding', ['fractional', 'floor', 'nearest half-even', 'ceiling']),
    ],
    (v) => {
      const { lo, hi, range } = bounds(v),
        u = num(v, 'u', 'positive'),
        o = num(v, 'origin');
      const rows: Cell[][] = [];
      for (const [label, delta] of [
        ['Range', range],
        ['High', hi.minus(o)],
        ['Low', lo.minus(o)],
      ] as const)
        for (const k of ['0.5', '1', '2']) {
          const units = u.mul(k),
            b = delta.div(units);
          const rounded =
            v.rounding === 'fractional'
              ? b
              : b.toDecimalPlaces(
                  0,
                  v.rounding === 'floor'
                    ? Decimal.ROUND_FLOOR
                    : v.rounding === 'ceiling'
                      ? Decimal.ROUND_CEIL
                      : Decimal.ROUND_HALF_EVEN,
                );
          rows.push([label, k + '×', units, delta, b, rounded]);
        }
      return table(
        [
          'Construction',
          'Scale factor',
          'Points/bar',
          'Distance · points',
          'Exact bars',
          'Selected bars',
        ],
        rows,
        [
          'Subtract the stated origin for absolute prices.',
          'Divide each distance by its calibrated price-per-bar unit.',
        ],
        { metadata: { priceOrigin: o.toString(), rounding: v.rounding } },
      );
    },
    ['squaring ledger', 'scale lens'],
  ),
  define(
    'compare',
    'Anchor comparison',
    'Price',
    modern,
    'Which levels move when the anchor changes on the same dataset?',
    'Apply the same root rotation convention to A and B, then subtract A from B.',
    [
      price,
      numberField('price2', 'Second price · points', '23500'),
      quote,
      multiplier,
      unit,
      tol('0.05'),
      calendars,
      choice('anchorTypeA', 'First anchor source', ['manual', 'session open', 'confirmed swing']),
      choice('anchorTypeB', 'Second anchor source', ['manual', 'session open', 'confirmed swing']),
      numberField('indexA', 'First as-of bar', '0'),
      numberField('indexB', 'Second as-of bar', '24'),
    ],
    (v, c) => {
      num(v, 'q', 'positive');
      num(v, 'm', 'positive');
      num(v, 'u', 'positive');
      num(v, 'tolerance', 'nonnegative');
      const a = resolvedAnchor(v, c, 'A'),
        b = resolvedAnchor(v, c, 'B'),
        calendar = calendarFor(v);
      const rows: Cell[][] = [-180, -90, 0, 45, 90, 180, 360].map((deg) => {
        const x = rotation(a.p, String(deg), v.q, v.m),
          y = rotation(b.p, String(deg), v.q, v.m);
        return [
          deg,
          x.raw === null ? missing : new Decimal(x.raw),
          y.raw === null ? missing : new Decimal(y.raw),
          x.raw !== null && y.raw !== null ? new Decimal(y.raw).minus(x.raw) : 'N/A',
        ];
      });
      return table(
        ['Rotation · °', 'Anchor A level', 'Anchor B level', 'B − A · points'],
        rows,
        [
          'A: ' + a.origin + '. B: ' + b.origin + '.',
          'The anchor changes the base root. Both series share the quote scale, multiplier, price-per-bar scale, calendar and tolerance.',
        ],
        {
          metadata: {
            calendarId: calendar.id,
            calendarVersion: calendar.version,
            datasetId: c.datasetId ?? null,
            zone: c.zone ?? null,
            sourceA: a.origin,
            sourceB: b.origin,
            knownA: a.time,
            knownB: b.time,
          },
        },
      );
    },
    ['anchor comparison'],
  ),
  define(
    'extremes',
    'Historical extreme divisions',
    'Price',
    math,
    'Which percentage coordinates belong to this measured interval?',
    'Use L + f(H−L), fH, or fL with a declared reference.',
    [
      low,
      high,
      subdivisions,
      choice('reference', 'Percentage reference', ['range', 'high', 'low']),
    ],
    (v) => {
      const { lo, hi, range } = bounds(v),
        n = integer(v, 'divisions', 1, 144);
      return table(
        ['Fraction', 'Reference', 'Level · points'],
        seq(0, n).map((i) => [
          i + '/' + n,
          v.reference,
          v.reference === 'range'
            ? lo.plus(range.mul(i).div(n))
            : (v.reference === 'high' ? hi : lo).mul(i).div(n),
        ]),
        ['Keep the original measured extremes and reference in the reproduction record.'],
      );
    },
  ),
  define(
    'square-grid',
    'Configurable square grid',
    'Price × Time',
    math,
    'What are the coordinates of this calibrated square lattice?',
    'x = j × b/N. y = P + i × u × b/N.',
    [price, unit, bars, numberField('divisions', 'Divisions per axis', '4')],
    (v) => {
      const p = num(v, 'price'),
        u = num(v, 'u', 'positive'),
        b = num(v, 'bars', 'positive'),
        n = integer(v, 'divisions', 1, 64);
      return table(
        ['Column', 'Row', 'Bar coordinate', 'Level · points'],
        seq(0, n).flatMap((j) =>
          seq(0, n).map((i) => [j, i, b.mul(j).div(n), p.plus(u.mul(b).mul(i).div(n))]),
        ),
        ['Generate every intersection of the price and time divisions.'],
      );
    },
  ),
  define(
    'doctrine',
    'Doctrine Diff',
    'Price',
    modern,
    'Why do a full root step and a full rotation disagree?',
    'Compare (√P + 1)² with (√P + 360/180)².',
    [{ ...price, default: '100' }],
    (v) => {
      const p = num(v, 'price', 'positive').toString(),
        step = rootSteps(p)[0].raw,
        turn = rotation(p, '360').raw!;
      return table(
        ['Versioned convention', 'Source locator', 'Root displacement', 'Level · points'],
        [
          ['Integer root step', 'ATELIER v18.2 · calcSq9', '+1', new Decimal(step)],
          ['Full turn', 'GRATICULE v1 · continuous rotation', '+2', new Decimal(turn)],
        ],
        [
          'The legacy root-step label counts additive root units.',
          'With one root unit per 180°, a full rotation advances two units. Difference ' +
            display(new Decimal(turn).minus(step)) +
            ' points.',
        ],
      );
    },
    ['doctrine diff'],
  ),
];
