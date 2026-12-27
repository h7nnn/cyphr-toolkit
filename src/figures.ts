import type DecimalValue from 'decimal.js';
import { Decimal, ordinate, spiral } from './core';
import type { Bar } from './data';

export interface RotationFigureOptions {
  angle: string;
  projection: 'oblique' | 'plan';
  id?: string;
  level?: string;
  unitName?: string;
}

export interface FanFigureOptions {
  price: string;
  u: string;
  bars: string;
  data: readonly Bar[];
  id?: string;
  sign?: 1 | -1;
  unitName?: string;
  showOHLC?: boolean;
  /** Zoom and horizontal offset in elapsed bars affect the camera only. */
  zoom?: number;
  pan?: number;
}

type Point = [number, number];
const WIDTH = 720;
const HEIGHT = 368;
const PAPER = '#F1EDE1';
const INK = '#30382F';
const SECONDARY = '#50594F';
const RULE = '#9EA18E';
const ACCENT = '#A53B20';
const MONO = "'IBM Plex Mono', 'DejaVu Sans Mono', monospace";

function xml(value: unknown): string {
  return String(value).replace(
    /[&<>"']/g,
    (ch) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&apos;',
      })[ch]!,
  );
}

function prefix(value: string): string {
  return 'graticule-' + value.replace(/[^A-Za-z0-9_-]/g, '-');
}

function short(n: number): string {
  return Number(n.toFixed(3)).toString();
}

function pt(p: Point): string {
  return short(p[0]) + ',' + short(p[1]);
}

function seg(a: Point, b: Point): string {
  return 'M' + pt(a) + 'L' + pt(b);
}

function polygon(points: Point[], style: string): string {
  return '<polygon points="' + points.map(pt).join(' ') + '" ' + style + '/>';
}

function line(a: Point, b: Point, style: string): string {
  return '<path d="' + seg(a, b) + '" fill="none" ' + style + '/>';
}

function label(x: number, y: number, value: string, style: string): string {
  return '<text x="' + short(x) + '" y="' + short(y) + '" ' + style + '>' + xml(value) + '</text>';
}

function angleText(value: DecimalValue): string {
  const magnitude = value.abs();
  const digits =
    magnitude.toString().length > 12
      ? magnitude.toSignificantDigits(7).toString()
      : magnitude.toString();
  return (value.gt(0) ? '+' : value.lt(0) ? '−' : '') + digits + '°';
}

function page(id: string, title: string, description: string, layer: string, attr = ''): string {
  const corners: Point[] = [
    [18, 18],
    [WIDTH - 18, 18],
    [18, HEIGHT - 18],
    [WIDTH - 18, HEIGHT - 18],
  ];
  const crosses = corners
    .map(([x, y]) => seg([x - 5, y], [x + 5, y]) + seg([x, y - 5], [x, y + 5]))
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" class="instrument-figure" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-labelledby="${id}-title ${id}-description" ${attr}>
  <title id="${id}-title">${xml(title)}</title><desc id="${id}-description">${xml(description)}</desc>
  <defs><pattern id="${id}-paper" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r=".64" fill="#A4A591" fill-opacity=".65"/></pattern></defs>
  <rect width="720" height="368" fill="${PAPER}"/><rect x="1" y="1" width="718" height="366" fill="url(#${id}-paper)"/>
  <path d="${crosses}" fill="none" stroke="#818776" stroke-width=".85"/>
  <g font-family="${MONO}" fill="${INK}" stroke-linecap="round" stroke-linejoin="round">${layer}</g></svg>`;
}

interface DialCamera {
  point(x: number, y: number, z?: number): Point;
  radial(radius: number, degrees: number): Point;
  cx: number;
  cy: number;
  radius: number;
  squeeze: number;
  pitch: number;
}

function dialCamera(plan: boolean): DialCamera {
  const cx = 354,
    cy = plan ? 183 : 187;
  const rotation = plan ? 0 : (-32 * Math.PI) / 180;
  const squeeze = plan ? 1 : 0.535;
  const radius = plan ? 145 : 249;
  const pitch = plan ? 19.3 : 32.6;
  const c = Math.cos(rotation),
    s = Math.sin(rotation);
  function point(x: number, y: number, z = 0): Point {
    return [cx + x * c - y * s, cy - (x * s + y * c) * squeeze - z];
  }
  return {
    cx,
    cy,
    radius,
    squeeze,
    pitch,
    point,
    radial(r, deg) {
      const angle = (deg * Math.PI) / 180;
      return point(r * Math.cos(angle), r * Math.sin(angle));
    },
  };
}

function ellipse(camera: DialCamera, r: number, dy: number, style: string): string {
  return `<ellipse cx="${camera.cx}" cy="${short(camera.cy + dy)}" rx="${short(r)}" ry="${short(r * camera.squeeze)}" ${style}/>`;
}

function instrumentRuler(cam: DialCamera, plan: boolean): string {
  const r = cam.radius;
  const inset = plan ? 12 : 17;
  const out: string[] = [];
  if (!plan) {
    out.push(ellipse(cam, r, 4.6, 'fill="#D3CDBB" stroke="#838675" stroke-width=".9"'));
    out.push(ellipse(cam, r - 0.7, 3.1, 'fill="none" stroke="#AAA794" stroke-width=".7"'));
  }
  out.push(ellipse(cam, r, 0, 'fill="#E7E3D3" stroke="#676F60" stroke-width="1.1"'));
  out.push(ellipse(cam, r - 2, 0, 'fill="none" stroke="#FFFDF2" stroke-width=".7"'));
  out.push(ellipse(cam, r - inset, 0, 'fill="#EFEBDC" stroke="#919580" stroke-width=".8"'));
  out.push(ellipse(cam, r - inset - 3.2, 0, 'fill="none" stroke="#BABAA6" stroke-width=".65"'));
  const ticks = ['', '', ''];
  for (let d = 0; d < 360; d++) {
    const rank = d % 15 === 0 ? 2 : d % 5 === 0 ? 1 : 0;
    const length = (plan ? [0.026, 0.044, 0.065] : [0.026, 0.041, 0.059])[rank] * r;
    ticks[rank] += seg(cam.radial(r - 1, d), cam.radial(r - 1 - length, d));
  }
  for (let rank = 0; rank < ticks.length; rank++) {
    out.push(
      `<path d="${ticks[rank]}" fill="none" stroke="${['#828777', '#626B5E', '#444D42'][rank]}" stroke-width="${[0.55, 0.74, 1.04][rank]}"/>`,
    );
  }
  // Half-degrees in the detent set sit between engraved whole-degree tick marks.
  for (let d = 0; d < 360; d += 22.5) {
    const [x, y] = cam.radial(r - inset + 2, d);
    out.push(
      `<circle cx="${short(x)}" cy="${short(y)}" r="${d % 90 === 0 ? 1.65 : 1.16}" fill="#65705F"/>`,
    );
  }
  for (let deg = 0; deg < 360; deg += 45) {
    const v = cam.radial(r + (plan ? 12 : 17), deg);
    const anchor = v[0] < cam.cx - r * 0.4 ? 'end' : v[0] > cam.cx + r * 0.4 ? 'start' : 'middle';
    const y =
      v[1] +
      (v[1] < cam.cy - r * cam.squeeze * 0.75
        ? -3
        : v[1] > cam.cy + r * cam.squeeze * 0.75
          ? 8
          : 3);
    out.push(
      label(
        v[0],
        y,
        deg + '°',
        `font-size="${plan ? 8.6 : 10}" fill="${SECONDARY}" text-anchor="${anchor}"`,
      ),
    );
  }
  return out.join('');
}

type Cell = { x: number; y: number; n: number; ring: number };

function drawSpiral(
  cam: DialCamera,
  plan: boolean,
): { plates: string; numerals: string; origin: Point } {
  const pitch = cam.pitch;
  const matrix = spiral(9);
  const cells: Cell[] = matrix.flatMap((row, r) =>
    row.map((n, c) => ({
      x: c - 4,
      y: 4 - r,
      n,
      ring: Math.max(Math.abs(c - 4), Math.abs(r - 4)),
    })),
  );
  const z = (k: number) => (plan ? 0 : 4.5 + (4 - k) * 3.35);
  const outer: string[] = [],
    numerals: string[] = [];
  const tops = ['#3F4A3F', '#F5F0DF', '#E9E5D3', '#F3EDDB', '#E8E4D1'];
  const faceEdge = '#707666';
  function at(x: number, y: number, h: number): Point {
    return cam.point(x * pitch, y * pitch, h);
  }
  for (let k = 4; k >= 0; k--) {
    const L = k + 0.5,
      h = z(k);
    const a = at(-L, L, h),
      b = at(L, L, h),
      c = at(L, -L, h),
      d = at(-L, -L, h);
    const sideDepth = k === 4 ? 6.2 : 3.35;
    const lower = ([x, y]: Point): Point => [x, y + sideDepth];
    if (!plan) {
      outer.push(
        polygon(
          [b, c, lower(c), lower(b)],
          `fill="#A8AC95" stroke="${faceEdge}" stroke-width=".78"`,
        ),
      );
      outer.push(
        polygon(
          [c, d, lower(d), lower(c)],
          `fill="#C7C8AE" stroke="${faceEdge}" stroke-width=".8"`,
        ),
      );
    }
    outer.push(
      polygon(
        [a, b, c, d],
        `fill="${tops[k]}" stroke="${faceEdge}" stroke-width="${k === 0 ? 1 : 0.9}"`,
      ),
    );
    if (k > 0) {
      // Each plate covers the inner plate's future footprint. Draw only exposed cell partitions.
      let grid = '';
      for (let i = -k; i < k; i++) {
        const boundary = i + 0.5;
        grid +=
          seg(at(boundary, L, h), at(boundary, L - 1, h)) +
          seg(at(boundary, -L, h), at(boundary, 1 - L, h));
        grid +=
          seg(at(-L, boundary, h), at(1 - L, boundary, h)) +
          seg(at(L, boundary, h), at(L - 1, boundary, h));
      }
      outer.push(
        `<path d="${grid}" fill="none" stroke="#8A8F7A" stroke-width="${plan ? '.62' : '.68'}"/>`,
      );
      if (!plan)
        outer.push(
          line([a[0], a[1] + 0.7], [b[0], b[1] + 0.7], 'stroke="#FFFFF1" stroke-width=".9"'),
        );
    }
  }
  const route = [...cells]
    .sort((a, b) => a.n - b.n)
    .map((cell) => at(cell.x - 0.27, cell.y + 0.28, z(cell.ring)));
  outer.push(
    `<path d="M${route.map(pt).join('L')}" fill="none" stroke="#7B826C" stroke-opacity=".40" stroke-width="${plan ? 0.65 : 0.85}"/>`,
  );
  for (const cell of cells) {
    const [x, y] = at(cell.x, cell.y, z(cell.ring));
    const paint = cell.n === 1 ? '#FCFAEB' : '#303A2F';
    const transform = plan
      ? `translate(${short(x)} ${short(y)})`
      : `translate(${short(x)} ${short(y)}) rotate(11) scale(1 .93)`;
    const size = plan ? 8.8 : 10.6;
    numerals.push(
      `<text data-cell="${cell.n}" data-x="${cell.x}" data-y="${cell.y}" transform="${transform}" x="0" y="${short(size * 0.33)}" text-anchor="middle" font-size="${size}" font-weight="${cell.n === 1 ? 'bold' : 'normal'}" fill="${paint}" stroke="${tops[cell.ring]}" stroke-width="1.6" paint-order="stroke fill">${cell.n}</text>`,
    );
  }
  return { plates: outer.join(''), numerals: numerals.join(''), origin: at(0, 0, z(0)) };
}

function rulerArc(cam: DialCamera, radius: number, degrees: number): string {
  const steps = Math.max(1, Math.ceil(Math.abs(degrees) / 2));
  const vertices = Array.from({ length: steps + 1 }, (_, i) =>
    pt(cam.radial(radius, (degrees * i) / steps)),
  );
  return 'M' + vertices.join('L');
}

function rotationIndex(
  cam: DialCamera,
  plan: boolean,
  angle: DecimalValue,
  origin: Point,
): { guide: string; marker: string } {
  const deg = angle.mod(360).toNumber();
  const r = cam.radius;
  const endpoint = cam.radial(r + 2, deg);
  const radial = cam.radial(r - (plan ? 16 : 23), deg);
  const hasTurn = angle.abs().gte(360);
  const sweep = hasTurn && deg === 0 ? (angle.lt(0) ? -360 : 360) : deg;
  const arcRadius = r - (plan ? 14.2 : 20.8);
  const guide = line(
    origin,
    radial,
    `stroke="${ACCENT}" stroke-opacity=".76" stroke-width="1.15" stroke-dasharray="4 4"`,
  );
  const side = endpoint[0] >= cam.cx ? 1 : -1;
  // The annotation sits outside the fixed enumeration, including a full turn.
  const vertical = (endpoint[1] - cam.cy) / Math.max(1, r * cam.squeeze);
  const labelY = Math.min(HEIGHT - 24, Math.max(31, endpoint[1] + (vertical > 0.18 ? 21 : -21)));
  const beyond = cam.radial(r + (plan ? 13 : 19), deg);
  const reading = angleText(angle);
  const textWidth = reading.length * 8.35;
  const desired = endpoint[0] + side * (plan ? 53 : 60);
  const textX =
    side > 0 ? Math.min(WIDTH - 12 - textWidth, desired) : Math.max(12 + textWidth, desired);
  const elbowX = textX - side * 5;
  const marker = [
    hasTurn && deg !== 0
      ? ellipse(
          cam,
          arcRadius + 2.5,
          0,
          `data-role="completed-turn" fill="none" stroke="${ACCENT}" stroke-opacity=".55" stroke-width=".9"/>`,
        )
      : '',
    `<path data-role="rotation-arc" data-sweep="${short(sweep)}" d="${rulerArc(cam, arcRadius, sweep)}" fill="none" stroke="${ACCENT}" stroke-width="2.15"/>`,
    polygon(
      [cam.radial(r + 4, deg), cam.radial(r - 10, deg - 1.7), cam.radial(r - 10, deg + 1.7)],
      `data-role="degree-index" fill="${ACCENT}" stroke="${ACCENT}" stroke-width="1"`,
    ),
    line(radial, endpoint, `stroke="${ACCENT}" stroke-width="1.8"`),
    `<path d="M${pt(endpoint)}L${pt(beyond)}L${pt([elbowX - side * 9, labelY])}h${side * 9}" fill="none" stroke="${ACCENT}" stroke-width="1"/>`,
    label(
      textX,
      labelY + 4.2,
      reading,
      `data-role="active-angle" text-anchor="${side > 0 ? 'start' : 'end'}" font-size="13.1" font-weight="bold" fill="${ACCENT}" stroke="${PAPER}" stroke-width="2.8" paint-order="stroke fill"`,
    ),
  ].join('');
  return { guide, marker };
}

// Only two projections exist. Everything except the guide and the degree
// index belongs to the stationary dial and can be shared by screen and plate.
function buildDial(plan: boolean) {
  const cam = dialCamera(plan);
  return { cam, cells: drawSpiral(cam, plan), ruler: instrumentRuler(cam, plan) };
}
const dials = new Map<boolean, ReturnType<typeof buildDial>>();
export function rotationLayers(options: RotationFigureOptions) {
  const plan = options.projection === 'plan';
  let dial = dials.get(plan);
  if (!dial) {
    dial = buildDial(plan);
    dials.set(plan, dial);
  }
  const angle = new Decimal(options.angle);
  if (!angle.isFinite()) throw new Error('Rotation angle must be finite.');
  const { guide, marker } = rotationIndex(dial.cam, plan, angle, dial.cells.origin);
  const value = angleText(angle);
  const title = 'Square of Nine, ' + value;
  const description = `A 9 by 9 integer spiral in ${options.projection} projection. Centre 1, 2 east, 3 northeast, 9 southeast. The outer index measures ${value} counterclockwise from east for positive rotation.${options.level ? ' Constructed level ' + options.level + ' ' + (options.unitName ?? 'points') + '.' : ''}`;
  return { dial, title, description, guide, marker };
}

export function rotationFigure(options: RotationFigureOptions): string {
  const { dial, title, description, guide, marker } = rotationLayers(options);
  return page(
    prefix(options.id ?? 'rotation'),
    title,
    description,
    dial.ruler +
      dial.cells.plates +
      `<g data-layer="guide">${guide}</g>` +
      dial.cells.numerals +
      `<g data-layer="marker">${marker}</g>`,
    `data-projection="${options.projection === 'plan' ? 'plan' : 'oblique'}" data-angle="${xml(options.angle)}"`,
  );
}

interface Candle {
  first: number;
  last: number;
  open: DecimalValue;
  high: DecimalValue;
  low: DecimalValue;
  close: DecimalValue;
}

function visibleCandles(bars: readonly Bar[], lo: DecimalValue, hi: DecimalValue): Candle[] {
  const first = Math.max(0, Math.min(bars.length, lo.ceil().toNumber()));
  const last = Math.min(bars.length - 1, hi.floor().toNumber());
  const stride = Math.max(1, Math.ceil((last - first + 1) / 92));
  const result: Candle[] = [];
  for (let i = first; i <= last; i += stride) {
    const end = Math.min(i + stride - 1, last);
    let high = new Decimal(bars[i].high),
      low = new Decimal(bars[i].low);
    for (let j = i + 1; j <= end; j++) {
      high = Decimal.max(high, bars[j].high);
      low = Decimal.min(low, bars[j].low);
    }
    result.push({
      first: i,
      last: end,
      open: new Decimal(bars[i].open),
      high,
      low,
      close: new Decimal(bars[end].close),
    });
  }
  return result;
}

function tickStep(approx: DecimalValue, integral: boolean): DecimalValue {
  const magnitude = new Decimal(10).pow(approx.e);
  const relative = approx.div(magnitude);
  const coefficient = [1, 2, 2.5, 5, 10].find((v) => relative.lte(v)) ?? 10;
  const step = magnitude.mul(coefficient);
  return integral ? Decimal.max(1, step.ceil()) : step;
}

function ticks(lo: DecimalValue, hi: DecimalValue, step: DecimalValue): DecimalValue[] {
  const out: DecimalValue[] = [];
  for (
    let tick = lo.div(step).ceil().mul(step);
    tick.lte(hi) && out.length < 20;
    tick = tick.plus(step)
  )
    out.push(tick);
  return out;
}

function printDecimal(n: DecimalValue, places: number): string {
  if (n.e > 9 || (n.e < -6 && !n.isZero())) return n.toExponential(3).replace('-', '−');
  const [int, fraction] = n.toFixed(Math.min(12, Math.max(0, places))).split('.');
  return (
    int.replace(/\B(?=(\d{3})+(?!\d))/g, ',').replace('-', '−') + (fraction ? '.' + fraction : '')
  );
}

const FAN_LEFT = 78,
  FAN_RIGHT = 559,
  FAN_TOP = 42,
  FAN_BOTTOM = 298;
const FAN_RATIOS = [
  { a: '1', t: '2', name: '1×2' },
  { a: '1', t: '1', name: '1×1' },
  { a: '2', t: '1', name: '2×1' },
];

export function fanFigure(options: FanFigureOptions): string {
  const id = prefix(options.id ?? 'fan');
  const price = new Decimal(options.price),
    unit = new Decimal(options.u),
    pin = new Decimal(options.bars);
  if (!price.isFinite() || !unit.isFinite() || unit.lte(0) || !pin.isFinite() || pin.lt(0))
    throw new Error('Enter a finite anchor, positive scale and non-negative elapsed bars.');
  const z =
    options.zoom !== undefined && Number.isFinite(options.zoom) && options.zoom > 0
      ? options.zoom
      : 1;
  const offset =
    options.pan !== undefined && Number.isFinite(options.pan) ? Math.max(0, options.pan) : 0;
  const sign = options.sign ?? 1;
  const quoteUnit = options.unitName ?? 'points';
  const begin = new Decimal(offset).floor();
  const visibleBarCount = Decimal.max(1, Decimal.max(32, pin.mul('1.4')).ceil().div(z).ceil());
  const end = begin.plus(visibleBarCount);
  const candles = visibleCandles(options.data, begin, end);
  const trend = FAN_RATIOS.map((r) => ({
    ...r,
    slope: unit.mul(r.a).div(r.t).mul(sign),
    from: new Decimal(ordinate(options.price, options.u, begin.toString(), r.a, r.t, sign)),
    to: new Decimal(ordinate(options.price, options.u, end.toString(), r.a, r.t, sign)),
  }));
  const all = [...trend.flatMap((s) => [s.from, s.to]), ...candles.flatMap((c) => [c.low, c.high])];
  const min = Decimal.min(...all),
    max = Decimal.max(...all);
  const span = max.minus(min).isZero() ? unit : max.minus(min);
  const yLo = min.minus(span.mul('.08')),
    yHi = max.plus(span.mul('.10'));
  const x = (v: DecimalValue) =>
    FAN_LEFT + v.minus(begin).div(end.minus(begin)).toNumber() * (FAN_RIGHT - FAN_LEFT);
  const y = (v: DecimalValue) =>
    FAN_BOTTOM - v.minus(yLo).div(yHi.minus(yLo)).toNumber() * (FAN_BOTTOM - FAN_TOP);
  const tickY = tickStep(yHi.minus(yLo).div(5), false),
    tickX = tickStep(end.minus(begin).div(5), true);
  const out: string[] = [];
  const clip = id + '-plot';
  out.push(
    `<defs><clipPath id="${clip}"><rect x="${FAN_LEFT}" y="${FAN_TOP}" width="${FAN_RIGHT - FAN_LEFT}" height="${FAN_BOTTOM - FAN_TOP}"/></clipPath></defs>`,
  );
  out.push(label(FAN_LEFT, 28, 'Price · ' + quoteUnit, `font-size="10" fill="${SECONDARY}"`));
  for (const value of ticks(yLo, yHi, tickY)) {
    const yy = y(value);
    out.push(line([FAN_LEFT, yy], [FAN_RIGHT, yy], 'stroke="#B7BAAA" stroke-width=".7"'));
    out.push(line([FAN_LEFT - 3, yy], [FAN_LEFT, yy], 'stroke="#6E7767" stroke-width=".8"'));
    out.push(
      label(
        FAN_LEFT - 8,
        yy + 3.3,
        printDecimal(value, tickY.dp()),
        `font-size="10" text-anchor="end" fill="${SECONDARY}"`,
      ),
    );
  }
  for (const value of ticks(begin, end, tickX)) {
    const xx = x(value);
    out.push(
      line(
        [xx, FAN_TOP],
        [xx, FAN_BOTTOM],
        'stroke="#B7BAAA" stroke-width=".65" stroke-dasharray="3 4"',
      ),
    );
    out.push(
      label(
        xx,
        FAN_BOTTOM + 14,
        printDecimal(value, 0),
        `font-size="9.8" text-anchor="middle" fill="${SECONDARY}"`,
      ),
    );
  }
  out.push(
    line([FAN_LEFT, FAN_TOP], [FAN_LEFT, FAN_BOTTOM], 'stroke="#717A6A" stroke-width="1"'),
    line([FAN_LEFT, FAN_BOTTOM], [FAN_RIGHT, FAN_BOTTOM], 'stroke="#717A6A" stroke-width="1"'),
  );
  out.push(
    label(
      FAN_RIGHT,
      FAN_BOTTOM + 34,
      'Elapsed bars',
      `font-size="10" text-anchor="end" fill="${SECONDARY}"`,
    ),
  );
  const windowWidth = end.minus(begin);
  const candleLayer: string[] = [];
  for (const candle of options.showOHLC === false ? [] : candles) {
    const center = x(new Decimal(candle.first).plus(candle.last).div(2));
    const w = Math.max(
      0.75,
      Math.min(
        7.5,
        new Decimal(candle.last - candle.first + 1).div(windowWidth).toNumber() *
          (FAN_RIGHT - FAN_LEFT) *
          0.56,
      ),
    );
    const yyTop = Math.min(y(candle.open), y(candle.close)),
      bodyH = Math.max(0.95, Math.abs(y(candle.open) - y(candle.close)));
    candleLayer.push(
      line([center, y(candle.high)], [center, y(candle.low)], 'stroke="#505B4D" stroke-width=".9"'),
      `<rect x="${short(center - w / 2)}" y="${short(yyTop)}" width="${short(w)}" height="${short(bodyH)}" fill="${candle.close.gte(candle.open) ? '#EFEBDB' : '#56634F'}" stroke="#495546" stroke-width=".85"/>`,
    );
  }
  out.push(`<g clip-path="url(#${clip})">${candleLayer.join('')}</g>`);
  const labels = trend
    .map((s) => ({ ...s, yPoint: y(s.to), labelY: y(s.to) }))
    .sort((a, b) => a.yPoint - b.yPoint);
  for (let i = 0; i < labels.length; i++)
    labels[i].labelY = Math.max(
      FAN_TOP + 2,
      labels[i].yPoint,
      i ? labels[i - 1].labelY + 31 : FAN_TOP + 2,
    );
  for (let i = labels.length - 1; i >= 0; i--)
    labels[i].labelY = Math.min(
      FAN_BOTTOM - 12,
      labels[i].labelY,
      i < labels.length - 1 ? labels[i + 1].labelY - 31 : FAN_BOTTOM - 12,
    );
  for (const ray of labels) {
    const primary = ray.a === ray.t,
      color = primary ? ACCENT : '#4E5D4B';
    out.push(
      line(
        [FAN_LEFT, y(ray.from)],
        [FAN_RIGHT, ray.yPoint],
        `stroke="${color}" stroke-width="${primary ? '1.85' : '1.25'}" ${ray.a === '1' && ray.t === '2' ? 'stroke-dasharray="5 3"' : ''}`,
      ),
      `<path d="M${pt([FAN_RIGHT, ray.yPoint])}l6,0 L${pt([FAN_RIGHT + 16, ray.labelY])}h5" fill="none" stroke="${color}" stroke-width=".85"/>`,
      label(
        FAN_RIGHT + 25,
        ray.labelY + 3,
        ray.name,
        `font-size="12" font-weight="bold" fill="${color}"`,
      ),
      label(
        FAN_RIGHT + 25,
        ray.labelY + 16,
        printDecimal(ray.slope, Math.min(5, ray.slope.dp())) +
          ' ' +
          (quoteUnit === 'points' ? 'pt' : quoteUnit) +
          '/bar',
        `font-size="9.6" fill="${SECONDARY}"`,
      ),
    );
  }
  const selected = new Decimal(ordinate(options.price, options.u, options.bars, '1', '1', sign));
  if (begin.lte(0))
    out.push(
      `<circle cx="${FAN_LEFT}" cy="${short(y(price))}" r="3.4" fill="${INK}" stroke="${PAPER}" stroke-width="1.1"/>`,
    );
  if (pin.gte(begin) && pin.lte(end)) {
    const xx = x(pin),
      yy = y(selected);
    out.push(
      line(
        [xx, FAN_TOP],
        [xx, FAN_BOTTOM],
        `stroke="${ACCENT}" stroke-width=".9" stroke-dasharray="3 4"`,
      ),
      `<circle data-role="pinned-ordinate" data-bar="${xml(pin.toString())}" data-value="${xml(selected.toString())}" cx="${short(xx)}" cy="${short(yy)}" r="3.6" fill="${PAPER}" stroke="${ACCENT}" stroke-width="1.8"/>`,
      label(
        xx,
        FAN_TOP - 8,
        'Bar ' + printDecimal(pin, Math.min(3, pin.dp())),
        `font-size="10.5" text-anchor="middle" font-weight="bold" fill="${ACCENT}"`,
      ),
    );
    const side = xx > FAN_RIGHT - 86 ? -1 : 1;
    out.push(
      label(
        xx + side * 8,
        yy - 7,
        printDecimal(selected, Math.max(2, Math.min(8, tickY.dp()))),
        `text-anchor="${side > 0 ? 'start' : 'end'}" font-size="11.5" font-weight="bold" fill="${ACCENT}" stroke="${PAPER}" stroke-width="3.2" paint-order="stroke fill"`,
      ),
    );
  }
  const description = `Linear calibrated fan anchored at ${options.price} ${quoteUnit}. Each x increment is one bar. At bar ${options.bars} the 1×1 ordinate is ${selected.toString()} ${quoteUnit} at ${options.u} ${quoteUnit} per bar. ${options.showOHLC === false ? 'The OHLC layer is hidden.' : 'Candles show open, high, low, and close. Outlined candles close at or above the open.'} Chart coordinates also appear in the data table.`;
  const attributes = `data-domain-start="${xml(begin.toString())}" data-domain-end="${xml(end.toString())}" data-plot-left="${FAN_LEFT}" data-plot-right="${FAN_RIGHT}"`;
  return page(id, 'Angle fan, bar ' + options.bars, description, out.join(''), attributes);
}
