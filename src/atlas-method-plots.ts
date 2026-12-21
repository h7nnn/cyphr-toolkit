import { Decimal } from './core';
import { esc, grouped } from './html';
import type { Snapshot } from './model';

const PAPER = 'var(--plot-base, #fafffc)',
  INK = 'var(--plot-ink, #101513)',
  PRIMARY = 'var(--plot-signal, #006951)',
  REFERENCE = 'var(--plot-reference, #293c38)';
const SOFT = 'var(--plot-muted, #495653)',
  RULE = 'var(--plot-rule, #9cacaa)';
const W = 760,
  H = 370,
  L = 90,
  R = 727,
  T = 85,
  B = 246,
  LIMIT = 64;
const MONO = "'IBM Plex Mono', monospace";
const num = (n: number) => Number(n.toFixed(3));
type XTick = { x: number; label: string; extra?: string };

function decimalCell(s: unknown): Decimal | null {
  if (typeof s !== 'string' || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s))
    return null;
  const d = new Decimal(s);
  return d.isFinite() ? d : null;
}

function short(value: Decimal) {
  const d = value.toSignificantDigits(7);
  if (!d.isZero() && (d.e < -3 || d.e > 8)) return d.toExponential().replace('e+', 'e');
  return grouped(d.toFixed());
}
function trim(s: string, n: number) {
  const chars = Array.from(s);
  return chars.length > n ? chars.slice(0, n - 1).join('') + '…' : s;
}
function label(
  x: number,
  y: number,
  text: string,
  opts: { anchor?: string; size?: number; ink?: string; type?: boolean; title?: string } = {},
) {
  return `<text x="${num(x)}" y="${num(y)}" text-anchor="${opts.anchor || 'start'}" font-size="${opts.size || 13}" fill="${opts.ink || INK}"${opts.type ? ' font-family="Arial, sans-serif" font-weight="600"' : ''}>${opts.title ? '<title>' + esc(opts.title) + '</title>' : ''}${esc(text)}</text>`;
}
function line(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color = RULE,
  dashed = '',
  width = 1,
) {
  return `<path d="M${num(x1)} ${num(y1)}L${num(x2)} ${num(y2)}" fill="none" stroke="${color}" stroke-width="${width}"${dashed ? ' stroke-dasharray="' + dashed + '"' : ''}/>`;
}
function dot(x: number, y: number, kind: 'square' | 'ring' | 'diamond', color: string, size = 4) {
  if (kind === 'square')
    return `<rect x="${num(x - size)}" y="${num(y - size)}" width="${2 * size}" height="${2 * size}" fill="${color}"/>`;
  if (kind === 'ring')
    return `<circle cx="${num(x)}" cy="${num(y)}" r="${size}" fill="none" stroke="${color}" stroke-width="2"/>`;
  return `<path d="M${num(x)} ${num(y - size)}l${size} ${size} -${size} ${size} -${size} -${size}z" fill="${PAPER}" stroke="${color}" stroke-width="1.8"/>`;
}
function group(mark: string, title: string, children: string) {
  return `<g data-mark="${mark}"><title>${esc(title)}</title>${children}</g>`;
}

function sheet(
  s: Snapshot,
  heading: string,
  unit: string,
  summary: string,
  desc: string,
  body: string,
  notes: string[],
) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" class="instrument-figure atlas-method-sheet" data-plot="${esc(s.methodId)}" role="img" aria-label="${esc(heading)}">
<title>${esc(heading)}</title><desc>${esc(desc)}</desc><rect width="${W}" height="${H}" fill="${PAPER}"/>
<g font-family="${MONO}" fill="${INK}">${label(26, 31, heading, { size: 22, type: true })}${label(R, 30, trim(summary, 38), { anchor: 'end', size: 12, ink: SOFT, title: summary })}
${line(26, 45, R, 45)}${label(26, 69, trim(unit, 78), { size: 12, ink: SOFT, title: unit })}${body}
${line(26, 311, R, 311)}${notes
    .slice(0, 2)
    .map((v, i) =>
      label(26, 335 + i * 20, trim(v, 91), { size: 12.5, ink: i ? SOFT : INK, title: v }),
    )
    .join('')}</g></svg>`;
}
function empty(s: Snapshot, heading: string, reason: string) {
  return sheet(
    s,
    heading,
    '',
    '',
    reason,
    label(W / 2, 172, reason, { anchor: 'middle', size: 18, type: true }),
    [],
  );
}

function domain(values: Decimal[]) {
  let lo = values[0],
    hi = lo;
  for (const v of values) {
    if (v.lt(lo)) lo = v;
    if (v.gt(hi)) hi = v;
  }
  const size = hi.minus(lo);
  const shifted = !size.isZero() && short(lo) === short(hi);
  const y = (v: Decimal) =>
    size.isZero() ? (T + B) / 2 : B - v.minus(lo).div(size).toNumber() * (B - T);
  const ticks = size.isZero() ? [lo] : [lo, lo.plus(size.div(2)), hi];
  const grid = ticks
    .map(
      (t) =>
        line(L, y(t), R, y(t), RULE, '2 4') +
        label(L - 9, y(t) + 4, short(shifted ? t.minus(lo) : t), {
          anchor: 'end',
          size: 12,
          ink: SOFT,
          title: t.toString(),
        }),
    )
    .join('');
  return { y, grid, axis: shifted ? ' · Δ above ' + lo.toString() : '' };
}
function axisX(ticks: XTick[]) {
  return ticks
    .map((t, i) => {
      const anchor =
        ticks.length === 1
          ? 'middle'
          : i === 0
            ? 'start'
            : i === ticks.length - 1
              ? 'end'
              : 'middle';
      return (
        line(t.x, B + 6, t.x, B + 12, INK) +
        label(t.x, B + 31, t.label, { anchor, size: 12.5 }) +
        (t.extra ? label(t.x, B + 48, t.extra, { anchor, size: 11.5, ink: SOFT }) : '')
      );
    })
    .join('');
}
function ends<T>(items: T[]) {
  return items.length > 1 ? [items[0], items[items.length - 1]] : items;
}
function boundedPart(n: number, total: number, noun: string) {
  return (
    (n < total ? 'Latest ' + n + ' of ' + total : String(n)) + ' ' + noun + (total === 1 ? '' : 's')
  );
}
function dateTick(iso: string, shortTime = false) {
  if (shortTime && iso.includes('T'))
    return { label: iso.slice(11, 19) + 'Z', extra: iso.slice(0, 10) };
  return {
    label: iso.slice(0, 10),
    ...(iso.includes('T') ? { extra: iso.slice(11, 19) + 'Z' } : {}),
  };
}

function periodPlot(s: Snapshot) {
  const rows = s.rawRows.slice(-LIMIT);
  const periods = rows.map((r) => ({
    start: r[0],
    end: r[1],
    lo: decimalCell(r[2]),
    hi: decimalCell(r[3]),
    mid: decimalCell(r[4]),
    count: r[5],
    coverage: r[8],
  }));
  const values: Decimal[] = [];
  for (const v of periods) if (v.lo && v.hi && v.mid) values.push(v.lo, v.hi);
  const title =
    s.metadata?.period === 'month'
      ? 'Monthly range chart'
      : s.metadata?.period === 'half-week'
        ? 'Half-week range chart'
        : 'Weekly range chart';
  if (!values.length) return empty(s, title, 'No observed ranges in the displayed periods.');
  const scale = domain(values);
  const x = (i: number) =>
    periods.length === 1 ? (L + R) / 2 : L + ((R - L) * i) / (periods.length - 1);
  const glyph: string[] = [];
  let gaps = 0,
    incomplete = 0,
    unverified = 0;
  const cap = Math.min(13, (0.33 * (R - L)) / periods.length);
  periods.forEach((p, i) => {
    const cx = x(i);
    if (!p.lo || !p.hi || !p.mid) {
      gaps++;
      glyph.push(
        group(
          'empty-period',
          `${p.start} through ${p.end} · ${p.coverage}`,
          line(cx - 3, B + 4, cx + 3, B - 4, SOFT, '', 1.4),
        ),
      );
      return;
    }
    const partial = ['Partial', 'Cadence mismatch', 'Calendar outside coverage'].includes(
      p.coverage,
    );
    if (partial) incomplete++;
    if (p.coverage === 'Unverified') unverified++;
    const mark =
      line(cx, scale.y(p.hi), cx, scale.y(p.lo), INK, partial ? '4 3' : '', 2) +
      line(cx - cap, scale.y(p.hi), cx + cap, scale.y(p.hi), INK, '', 1.6) +
      line(cx - cap, scale.y(p.lo), cx + cap, scale.y(p.lo), INK, '', 1.6) +
      dot(cx, scale.y(p.mid), 'square', PRIMARY, Math.min(cap, 4.2));
    glyph.push(
      group(
        'period-range',
        `${p.start} to ${p.end}. Low ${p.lo}, high ${p.hi}, midpoint ${p.mid} ${s.units}. ${p.count} bars. ${p.coverage}.`,
        mark,
      ),
    );
  });
  const ticks =
    periods.length === 1
      ? [{ x: x(0), label: periods[0].start, extra: 'through ' + periods[0].end }]
      : [
          { x: x(0), label: periods[0].start },
          { x: x(periods.length - 1), label: periods[periods.length - 1].start },
        ];
  const obs = [
    incomplete ? incomplete + ' dashed for coverage exceptions' : '',
    gaps ? gaps + ' empty periods marked at the axis' : '',
    unverified ? unverified + ' with unverified completeness' : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return sheet(
    s,
    title,
    'Price · ' + s.units + scale.axis,
    boundedPart(periods.length, s.rawRows.length, 'period'),
    'Each dated stem spans the observed high and low. The square records the arithmetic midpoint. Positions follow period order. ' +
      obs,
    scale.grid + glyph.join('') + axisX(ticks),
    [
      'Stem = observed high to low     Square = midpoint     Horizontal axis = period start',
      obs || 'Coverage follows the schedule chosen in this instrument.',
    ],
  );
}

function reversalPlot(s: Snapshot) {
  const rows = s.rawRows.slice(-LIMIT);
  const turns = rows.flatMap((r, ordinal) => {
    const price = decimalCell(r[4]),
      bar = Number(r[2]);
    if (
      !price ||
      !Number.isSafeInteger(bar) ||
      bar < 0 ||
      !['Confirmed', 'Provisional', 'Undecided'].includes(r[0])
    )
      return [];
    return [
      {
        state: r[0],
        kind: r[1],
        bar,
        stamp: r[3],
        price,
        known: r[5],
        confirmation: r[6],
        ordinal,
      },
    ];
  });
  const title = 'Close reversal path';
  if (!turns.length) return empty(s, title, 'No turning extremes to plot.');
  const scale = domain(turns.map((turn) => turn.price));
  const ordered = [...turns].sort((a, b) => a.bar - b.bar);
  const first = ordered[0],
    last = ordered[ordered.length - 1];
  const x = (bar: number) =>
    first.bar === last.bar
      ? (L + R) / 2
      : L + ((R - L) * (bar - first.bar)) / (last.bar - first.bar);
  const marks: string[] = [];
  for (let i = 0; i < turns.length; i++) {
    const t = turns[i],
      prev = turns[i - 1];
    // Undecided rows record limits of an opening box. They do not establish a leg.
    if (prev?.state === 'Confirmed' && t.ordinal === prev.ordinal + 1 && t.state !== 'Undecided') {
      const confirmed = t.state === 'Confirmed';
      marks.push(
        group(
          confirmed ? 'confirmed-leg' : 'provisional-leg',
          `${t.state} leg from pivot bar ${prev.bar} to ${t.bar}.`,
          line(
            x(prev.bar),
            scale.y(prev.price),
            x(t.bar),
            scale.y(t.price),
            confirmed ? PRIMARY : REFERENCE,
            confirmed ? '' : '7 5',
            2.4,
          ),
        ),
      );
    }
  }
  for (const t of turns) {
    const full =
      `${t.state} ${t.kind}, bar ${t.bar} on ${t.stamp}, close ${t.price} ${s.units}.` +
      (t.state === 'Confirmed'
        ? ` Known at bar ${t.known} on ${t.confirmation}.`
        : ' Confirmation outstanding.');
    const confirmed = t.state === 'Confirmed';
    marks.push(
      group(
        t.state.toLowerCase() + '-turn',
        full,
        dot(
          x(t.bar),
          scale.y(t.price),
          confirmed ? 'square' : 'diamond',
          confirmed ? PRIMARY : REFERENCE,
          confirmed ? 4 : 5,
        ),
      ),
    );
  }
  const times = first.bar === last.bar ? [first] : [first, last];
  const sameDay = first.stamp.slice(0, 10) === last.stamp.slice(0, 10);
  const axes = times.map((t) => ({
    x: x(t.bar),
    label: 'Bar ' + t.bar,
    extra: sameDay
      ? t.stamp.slice(0, 10) + ' ' + t.stamp.slice(11, 19) + 'Z'
      : t.stamp.slice(0, 10),
  }));
  const undecided = turns.every((t) => t.state === 'Undecided');
  return sheet(
    s,
    title,
    'Close · ' + s.units + scale.axis,
    boundedPart(turns.length, s.rawRows.length, 'extreme'),
    'Horizontal position uses the zero-based extreme bar. A solid leg ends at a confirmed pivot. A dashed leg ends at a provisional extreme. Confirmation times are recorded separately.',
    scale.grid + marks.join('') + axisX(axes),
    [
      undecided
        ? 'Open diamonds = unconfirmed opening extremes. No leg has reached the threshold.'
        : 'Solid line and square = confirmed     Dashed line and open diamond = provisional',
      'Horizontal axis = zero-based extreme bar. The ledger records when each turn became known.',
    ],
  );
}

function comparisonPlot(s: Snapshot) {
  const title = 'Relative strength';
  const rows = s.rawRows.slice(-LIMIT);
  const pairs = rows.flatMap((r, ordinal) => {
    const a = decimalCell(r[3]),
      b = decimalCell(r[4]),
      epoch = Date.parse(r[0]);
    return a && b && Number.isFinite(epoch) ? [{ key: r[0], epoch, a, b, ordinal }] : [];
  });
  if (!pairs.length) return empty(s, title, 'No paired closing observations.');
  const base = new Decimal(100);
  const scale = domain([base, ...pairs.flatMap((p) => [p.a, p.b])]);
  const first = pairs[0],
    last = pairs[pairs.length - 1];
  const x = (t: number) =>
    first.epoch === last.epoch
      ? (L + R) / 2
      : L + ((R - L) * (t - first.epoch)) / (last.epoch - first.epoch);
  const metadata = s.metadata;
  const exactBreaks = Array.isArray(metadata?.breakBefore) ? new Set(metadata.breakBefore) : null;
  const missing = Number(metadata?.unmatchedA || 0) + Number(metadata?.unmatchedB || 0);
  const linework: string[] = [],
    points: string[] = [];
  for (let i = 0; i < pairs.length; i++) {
    const p = pairs[i],
      prev = pairs[i - 1],
      px = x(p.epoch);
    const continuous = exactBreaks ? !exactBreaks.has(p.key) : !missing;
    if (prev && continuous && p.ordinal === prev.ordinal + 1) {
      const previousX = x(prev.epoch);
      linework.push(
        group(
          'paired-segment',
          prev.key + ' to ' + p.key,
          line(previousX, scale.y(prev.a), px, scale.y(p.a), PRIMARY, '', 2.3) +
            line(previousX, scale.y(prev.b), px, scale.y(p.b), REFERENCE, '6 4', 2.2),
        ),
      );
    }
    points.push(
      group(
        'paired-observation',
        p.key + '. A = ' + p.a + '. B = ' + p.b + '.',
        dot(px, scale.y(p.a), 'square', PRIMARY, 3.4) + dot(px, scale.y(p.b), 'ring', REFERENCE, 5.2),
      ),
    );
  }
  const nameA = String(metadata?.primary ?? 'Series A'),
    nameB = String(metadata?.reference ?? 'Series B');
  const baseDate = String(metadata?.baseAt || 'first common observation');
  const unit = 'Indexed closes · common base 100 on ' + baseDate;
  const ticks = ends(pairs).map((p) => ({
    x: x(p.epoch),
    ...dateTick(p.key, first.key.slice(0, 10) === last.key.slice(0, 10)),
  }));
  const guide = group(
    'common-base',
    'Common base of 100',
    line(L, scale.y(base), R, scale.y(base), SOFT, '8 5', 1.2),
  );
  return sheet(
    s,
    title,
    unit,
    boundedPart(pairs.length, Number(metadata?.common ?? rows.length), 'pair'),
    'Both closing series are indexed to their first common observation. Horizontal distance is elapsed time. Lines join adjacent common observations. Unpaired inputs interrupt the line.',
    scale.grid + guide + linework.join('') + points.join('') + axisX(ticks),
    [
      'Solid square · A · ' + trim(nameA, 27) + '     Dashed ring · B · ' + trim(nameB, 27),
      missing
        ? 'Axis = elapsed time. Unpaired input observations interrupt both lines.'
        : 'Axis = elapsed time. Each marker is a pair of reported closing observations.',
    ],
  );
}

function volumePlot(s: Snapshot) {
  const title = 'Range and volume ratios';
  const current = s.rawRows[0];
  if (!current) return empty(s, title, 'No current observation.');
  const meta = s.metadata;
  const range = decimalCell(current[3]),
    volume = decimalCell(current[4]);
  const raw = [
    {
      name: 'Price range',
      ratio: range,
      reason: current[3],
      value: current[1],
      mean: s.rawRows[1]?.[1],
      unit: s.units,
      color: PRIMARY,
    },
    {
      name: 'Volume',
      ratio: volume,
      reason: current[4],
      value: current[2],
      mean: s.rawRows[1]?.[2],
      unit: String(meta?.volumeUnit ?? 'quantity'),
      color: REFERENCE,
    },
  ];
  const ceiling = Decimal.max(2, range ?? 0, volume ?? 0);
  const left = 178,
    right = 659,
    startX = (v: Decimal) => left + v.div(ceiling).toNumber() * (right - left);
  const meanX = startX(new Decimal(1));
  const marks: string[] = [
    group(
      'ratio-baseline',
      '1× is the preceding mean for each measure.',
      line(meanX, T, meanX, B - 5, SOFT, '3 4', 1.4),
    ),
    label(Math.max(left + 23, Math.min(right - 23, meanX)), T - 8, '1× mean', {
      anchor: 'middle',
      size: 12,
      ink: SOFT,
    }),
    label(left, B + 21, '0×', { size: 12, ink: SOFT }),
    label(right, B + 21, short(ceiling) + '×', { anchor: 'end', size: 12, ink: SOFT }),
  ];
  raw.forEach((series, i) => {
    const y = T + 40 + i * 82;
    marks.push(
      label(27, y + 4, series.name, { size: 16, type: true }),
      line(left, y, right, y, RULE),
    );
    if (series.ratio === null) {
      marks.push(
        group(
          'ratio-unavailable',
          String(series.reason ?? 'Unavailable'),
          label(
            left,
            y + 23,
            'Unavailable · ' + trim(String(series.reason || 'missing inputs'), 45),
            { size: 12, ink: SOFT },
          ),
        ),
      );
      return;
    }
    const end = startX(series.ratio);
    const full = `${series.name} observed ${series.value} ${series.unit}. Prior mean ${series.mean}. Ratio ${series.ratio}.`;
    marks.push(
      group(
        'observed-ratio',
        full,
        line(left, y, end, y, series.color, i ? '6 3' : '', 2.6) +
          dot(end, y, i ? 'ring' : 'square', series.color, 4.8) +
          label(R, y + 5, short(series.ratio) + '×', {
            anchor: 'end',
            ink: series.color,
            size: 15,
          }),
      ),
    );
    marks.push(
      label(
        left,
        y + 22,
        'Current ' +
          trim(series.value, 15) +
          ' · mean ' +
          trim(String(series.mean), 15) +
          ' ' +
          trim(series.unit, 20),
        { ink: SOFT, size: 12, title: full },
      ),
    );
  });
  const observedAt = String(meta?.observedAt ?? current[0]);
  return sheet(
    s,
    title,
    'Current value divided by its preceding mean',
    trim(observedAt, 26),
    'Each row uses its own preceding mean as 1×. Both horizontal axes use the same linear ratio scale. Unavailable ratios have no plotted mark.',
    marks.join(''),
    [
      'Square = price range     Open ring = volume     Vertical rule = 1× mean',
      'Baseline window · ' +
        String(meta?.lookback ?? s.inputs.lookback ?? 'unspecified') +
        ' preceding observations.',
    ],
  );
}

/** Plots share the exact output ledger used for portable studies and construction plates. */
export function atlasMethodFigure(s: Snapshot): string {
  switch (s.methodId) {
    case 'period-range-chart':
      return periodPlot(s);
    case 'three-point-chart':
      return reversalPlot(s);
    case 'relative-strength':
      return comparisonPlot(s);
    case 'volume-range':
      return volumePlot(s);
    default:
      return '';
  }
}
