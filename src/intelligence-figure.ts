import { Decimal } from './core';
import type { Bar, Dataset } from './data';
import { esc, grouped } from './html';

const WINDOW = 64;
const WIDTH = 1000;
const HEIGHT = 320;
const LEFT = 9;
const RIGHT = WIDTH - LEFT;
const TOP = 9;
const BOTTOM = HEIGHT - TOP;
const PAPER = '#f1f5f4';
const FIELD = '#030505';
const RULE = '#4a5753';
const CONSTRUCTION = '#adbab6';
const HALF = '#62ffd4';

const coord = (n: number) => Number(n.toFixed(3));
const pct = (n: number, total: number) => `${coord((100 * n) / total)}%`;
const path = (d: string, stroke: string, width: number, extra = '') =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" vector-effect="non-scaling-stroke" ${extra}/>`;

function exactAmount(value: Decimal) {
  const printed = value.toString();
  return printed.length <= 16 ? grouped(printed) : printed;
}

function shortAmount(value: Decimal, significant = 7) {
  const rounded = value.toSignificantDigits(significant);
  if (!rounded.isZero() && (rounded.e < -4 || rounded.e > 8))
    return rounded.toExponential().replace('e+', 'e');
  return grouped(rounded.toFixed());
}

function shortened(text: string, length: number) {
  const letters = Array.from(text);
  return letters.length <= length ? text : letters.slice(0, length - 1).join('') + '…';
}

function extent(bars: readonly Bar[], first: number, last: number) {
  let high = new Decimal(bars[first].high);
  let low = new Decimal(bars[first].low);
  for (let i = first + 1; i <= last; i++) {
    const bar = bars[i];
    if (high.lt(bar.high)) high = new Decimal(bar.high);
    if (low.gt(bar.low)) low = new Decimal(bar.low);
  }
  return { high, low };
}

function timeAxis(bars: readonly Bar[], zone: string) {
  const dates = bars.map((b) => new Date(b.timestamp));
  const dateFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
  const labels = dates.map((d) => dateFormat.format(d));
  const oneDay = labels[0] === labels[labels.length - 1];
  const sameYear = labels[0].slice(-4) === labels[labels.length - 1].slice(-4);
  const clockFormat = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    ...(dates.some((d) => d.getUTCSeconds() || d.getUTCMilliseconds())
      ? { second: '2-digit' as const }
      : {}),
    ...(dates.some((d) => d.getUTCMilliseconds()) ? { fractionalSecondDigits: 3 as const } : {}),
  });
  const positions = Array.from(new Set([0, Math.floor((bars.length - 1) / 2), bars.length - 1]));
  return {
    caption: oneDay ? labels[0] + ' · ' + zone : 'Bar time · ' + zone,
    ticks: positions.map((index) => {
      let label = oneDay
        ? clockFormat.format(dates[index])
        : sameYear
          ? labels[index].slice(0, -5)
          : labels[index];
      if (!oneDay && positions.some((i) => i !== index && labels[i] === labels[index]))
        label += ' ' + clockFormat.format(dates[index]);
      return {
        index,
        label,
        full:
          labels[index] +
          ' ' +
          clockFormat.format(dates[index]) +
          ' ' +
          zone +
          ' · ' +
          bars[index].timestamp,
      };
    }),
  };
}

function shell(title: string, description: string, contents: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" class="intelligence-figure" width="960" height="440" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title><desc>${esc(description)}</desc>
<rect width="100%" height="100%" fill="${FIELD}"/>
<g fill="${PAPER}" font-family="'IBM Plex Mono', monospace" font-size="11.3">
${contents}
</g></svg>`;
}

/** The cursor identifies the last knowable bar. Price is vertical and observation order is horizontal. */
export function intelligenceFigure(dataset: Dataset, endIndex: number): string {
  if (!Number.isSafeInteger(endIndex) || endIndex < 0 || endIndex >= dataset.bars.length) {
    return shell(
      'Price and time section unavailable',
      'The drawing requires an observed bar at the selected index.',
      '<text x="4%" y="48%" font-size="18">No observed bar at this cursor</text>',
    );
  }

  const start = Math.max(0, endIndex + 1 - WINDOW);
  const shown = dataset.bars.slice(start, endIndex + 1);
  const count = shown.length;
  const full = extent(dataset.bars, 0, endIndex);
  const local = start ? extent(shown, 0, count - 1) : full;
  const span = local.high.minus(local.low);
  const midpoint = full.high.plus(full.low).div(2);
  const flat = span.isZero();
  const hasFan = count > 1 && !flat;
  const unit = dataset.unit || 'price units';
  const selectedClose = new Decimal(shown[count - 1].close);
  const midpointVisible = midpoint.gte(local.low) && midpoint.lte(local.high);
  const axis = timeAxis(shown, dataset.timezone);
  // A large quote with a very narrow spread can round both axis endpoints to the same label.
  const offsetAxis = !flat && shortAmount(local.high, 9) === shortAmount(local.low, 9);
  const axisAmount = (value: Decimal) =>
    shortAmount(offsetAxis ? value.minus(local.low) : value, 9);
  const y = (value: Decimal | string) =>
    flat
      ? HEIGHT / 2
      : BOTTOM - (BOTTOM - TOP) * new Decimal(value).minus(local.low).div(span).toNumber();
  const x = (i: number) => (count === 1 ? WIDTH / 2 : LEFT + ((RIGHT - LEFT) * i) / (count - 1));
  const title = `${dataset.symbol} price and time section, bars ${start + 1} through ${endIndex + 1}`;
  const fanScale = hasFan ? span.div(count - 1) : null;

  const drawEighths = hasFan && count >= 8;
  const description = [
    `${count} ${count === 1 ? 'observed bar' : 'observed bars'} from ${shown[0].timestamp} through ${shown[count - 1].timestamp}.`,
    `The visible high is ${local.high}, the visible low is ${local.low}, and the selected close is ${selectedClose} ${unit}.`,
    'Each white stem spans the high and low. The left tick is open and the right tick is close. A square marks the selected close.',
    `The half-range over all ${endIndex + 1} observed bars is ${midpoint} ${unit}.`,
    fanScale
      ? `The three fan lines start at the visible range low on the first displayed bar. The 1×1 construction rises ${fanScale} ${unit} per observed bar. Horizontal spacing uses observation order.`
      : 'A fan requires a nonzero price range and at least two bars.',
    drawEighths ? 'Fine lines join corresponding eighths of adjacent high-low ranges.' : '',
    midpointVisible ? '' : 'The all-observed half lies outside the displayed price range.',
    offsetAxis ? 'Axis labels show the difference above the visible low.' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const chart: string[] = [];
  if (!flat) {
    for (let step = 0; step <= 4; step++) {
      const cy = TOP + ((BOTTOM - TOP) * step) / 4;
      chart.push(
        path(
          `M${LEFT} ${cy}H${RIGHT}`,
          RULE,
          step % 4 === 0 ? 0.85 : 0.6,
          step % 4 ? 'stroke-dasharray="2 4"' : '',
        ),
      );
    }
  }
  if (count > 1) {
    const verticals = Array.from(
      new Set(Array.from({ length: 5 }, (_, i) => Math.round(((count - 1) * i) / 4))),
    );
    for (const i of verticals)
      chart.push(
        path(
          `M${coord(x(i))} ${TOP}V${BOTTOM}`,
          RULE,
          i === 0 || i === count - 1 ? 0.85 : 0.6,
          i === 0 || i === count - 1 ? '' : 'stroke-dasharray="2 4"',
        ),
      );
  }

  // Frame the OHLC marks with equal subdivisions of each bar's observed range.
  // Straight segments leave every sample at its measured time and price.
  if (drawEighths) {
    const bounds = shown.map((bar, i) => ({
      left: coord(x(i)),
      top: y(bar.high),
      bottom: y(bar.low),
    }));
    chart.push('<g data-layer="bar-eighths"><title>Eighths of each high–low range</title>');
    for (let k = 0; k <= 8; k++) {
      const points = bounds.map(({ left, top, bottom }) =>
        `${left} ${coord(top + ((bottom - top) * k) / 8)}`,
      );
      const opacity = k % 8 === 0 ? 0.4 : 0.18;
      chart.push(path('M' + points.join('L'), PAPER, 0.75, `opacity="${opacity}"`));
    }
    chart.push('</g>');
  }

  if (hasFan) {
    const halfX = (LEFT + RIGHT) / 2;
    const halfY = (TOP + BOTTOM) / 2;
    chart.push(
      `<g data-layer="range-fan" data-one-to-one="${esc(fanScale!.toString())}">`,
      path(`M${LEFT} ${BOTTOM}L${halfX} ${TOP}`, CONSTRUCTION, 1),
      path(`M${LEFT} ${BOTTOM}L${RIGHT} ${TOP}`, CONSTRUCTION, 1.3),
      path(`M${LEFT} ${BOTTOM}L${RIGHT} ${halfY}`, CONSTRUCTION, 1),
      '</g>',
    );
  }
  if (midpointVisible)
    chart.push(
      path(
        `M${LEFT} ${coord(y(midpoint))}H${RIGHT}`,
        HALF,
        1.4,
        `stroke-dasharray="6 4" data-layer="observed-half" data-value="${esc(midpoint.toString())}"`,
      ),
    );

  const tick = Math.min(14, (0.32 * (RIGHT - LEFT)) / Math.max(1, count - 1));
  for (let i = 0; i < count; i++) {
    const b = shown[i],
      cx = x(i);
    const mark = `M${coord(cx)} ${coord(y(b.high))}V${coord(y(b.low))}M${coord(cx - tick)} ${coord(y(b.open))}H${coord(cx)}M${coord(cx)} ${coord(y(b.close))}H${coord(cx + tick)}`;
    chart.push(path(mark, PAPER, 1.45, `data-ohlc="${start + i + 1}"`));
  }

  const endX = pct(x(count - 1), WIDTH),
    endY = pct(y(selectedClose), HEIGHT);
  const endMark = `<rect x="${endX}" y="${endY}" width="6.5" height="6.5" transform="translate(-3.25 -3.25)" fill="${PAPER}" stroke="${FIELD}" stroke-width="1.3" data-layer="selected-close" data-value="${esc(selectedClose.toString())}"><title>Selected close ${esc(exactAmount(selectedClose))} ${esc(unit)}</title></rect>`;
  const ratioLabel = (px: number, py: number, ratio: string, dy: number, anchor: string) =>
    `<text x="${pct(px, WIDTH)}" y="${pct(py, HEIGHT)}" dy="${dy}" text-anchor="${anchor}" class="range-ratio" fill="${CONSTRUCTION}" stroke="${FIELD}" stroke-width="3" paint-order="stroke">${ratio}</text>`;
  const ratios = hasFan
    ? [
        ratioLabel(WIDTH / 2, TOP, '2×1', -5, 'middle'),
        ratioLabel(RIGHT, TOP, '1×1', -5, 'end'),
        ratioLabel(RIGHT - 5, HEIGHT / 2, '1×2', 13, 'end'),
      ].join('')
    : '';

  const xTicks = axis.ticks
    .map(({ index, label, full }) => {
      const anchor =
        count === 1 ? 'middle' : index === 0 ? 'start' : index === count - 1 ? 'end' : 'middle';
      const className = index && index !== count - 1 ? 'minor-time' : '';
      return `<text class="axis-time ${className}" x="${pct(x(index), WIDTH)}" y="100%" dy="17" text-anchor="${anchor}"><title>${esc(full)}</title>${esc(label)}</text>`;
    })
    .join('');

  const rightLabel = (name: string, value: Decimal, py: number, dy: number, ink = PAPER) =>
    `<g fill="${ink}" class="price-axis"><title>${esc(name)} ${esc(exactAmount(value))} ${esc(unit)}</title><text class="axis-key" x="100%" y="${pct(py, HEIGHT)}" dy="${dy}" text-anchor="end">${esc(name)}</text><text x="100%" y="${pct(py, HEIGHT)}" dy="${dy + 15}" text-anchor="end">${esc(axisAmount(value))}</text></g>`;
  const notes: string[] = offsetAxis ? ['Axis values measured from visible low'] : [];
  let axisLabels: string;
  if (flat) {
    axisLabels = rightLabel(
      midpoint.eq(local.low) ? 'LOW / HIGH / ½' : 'LOW / HIGH',
      local.low,
      HEIGHT / 2,
      -6,
    );
  } else {
    const midY = y(midpoint);
    const closeToHigh = midpointVisible && midY - TOP < HEIGHT * 0.19;
    const closeToLow = midpointVisible && BOTTOM - midY < HEIGHT * 0.19;
    axisLabels =
      rightLabel(midpoint.eq(local.high) ? 'HIGH / ½' : 'HIGH', local.high, TOP, -3) +
      rightLabel(midpoint.eq(local.low) ? 'LOW / ½' : 'LOW', local.low, BOTTOM, -11);
    if (midpointVisible && !closeToHigh && !closeToLow)
      axisLabels += rightLabel('½ OBSERVED', midpoint, midY, -6, HALF);
    else if (midpointVisible && !midpoint.eq(local.low) && !midpoint.eq(local.high))
      notes.push('½ observed ' + shortAmount(midpoint, 9));
  }
  if (!midpointVisible) notes.push('½ observed ' + shortAmount(midpoint, 9) + ' outside frame');
  const scaleText = fanScale
    ? `1×1 ${fanScale.eq(fanScale.toSignificantDigits(5)) ? '=' : '≈'} ${shortAmount(fanScale, 5)} ${shortened(unit, 12)}/bar`
    : count === 1
      ? 'One observation'
      : 'Flat visible range';
  const timeCaption = shortened(axis.caption, 36);
  const barCaption =
    start === endIndex ? `Bar ${endIndex + 1}` : `Bars ${start + 1}–${endIndex + 1}`;
  const annotations = notes.length
    ? `<text class="range-note" x="4%" y="16%" fill="${HALF}" font-size="10"><title>${esc(notes.join(' · '))}</title>${esc(shortened(notes.join(' · '), 54))}</text>`
    : '';

  return shell(
    title,
    description,
    `
<text class="price-section-heading" x="4%" y="10%" font-size="20" font-family="'Tomorrow', sans-serif" font-weight="500" letter-spacing="-.55">Price / time section</text>
<text class="price-section-span" x="96%" y="10%" text-anchor="end">${esc(barCaption)}</text>
<svg x="4%" y="19%" width="92%" height="57.5%" overflow="visible">
  <svg class="range-window" width="calc(100% - 82px)" height="100%" overflow="visible">
    <svg width="100%" height="100%" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="none" overflow="visible">${chart.join('')}</svg>
    ${ratios}${endMark}${xTicks}
  </svg>
  ${axisLabels}
</svg>
<line x1="4%" x2="96%" y1="86%" y2="86%" stroke="${RULE}" stroke-width=".8"/>
<text class="range-scale" x="4%" y="93.5%"><title>${esc(unit)} per observed bar. The fan starts at the lower-left corner of the visible range.</title>${esc(scaleText)}</text>
<text class="range-date" x="96%" y="93.5%" text-anchor="end"><title>${esc(axis.caption)}</title>${esc(timeCaption)}</text>
${annotations}`,
  );
}
