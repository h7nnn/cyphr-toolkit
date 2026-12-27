import { methodMark } from './method-mark';
import { Decimal, ordinate, spiral, rotation } from './core';
import { chartCoordinates, type ChartFrame } from './seven-coordinates';
import { esc } from './html';
import { ids, compactPrice, pretty, ratios, type Reading, type Setup } from './seven';

const paths: Record<string, string> = {
  upload: 'M12 15V3M7 8L12 3L17 8M4 14V20H20V14',
  surface:
    'M2 13Q6 12 9 4Q12 12 15 10L18 7L22 12M2 16Q6 15 9 9Q13 17 18 12L22 15M2 19Q6 18 9 14Q14 20 18 16L22 18',
  info: 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 11V16M12 7.5v.5',
  orbit: 'M18 8C23 9 23 14 13 15C3 16 -1 10 6 8M6 5L7 9L3 10M12 4V20',
  play: 'M7 4L20 12L7 20Z',
  pause: 'M8 5V19M16 5V19',
  back: 'M18 5L8 12L18 19ZM5 5V19',
  next: 'M6 5L16 12L6 19ZM19 5V19',
  reset: 'M4 11A8 8 0 1 1 6 18M4 5V11H10',
  close: 'M5 5L19 19M5 19L19 5',
  minus: 'M5 12H19',
  plus: 'M5 12H19M12 5V19',
  compare: 'M12 2V22M9 6H4V18H9M15 6H20V18H15',
  down: 'M5 9L12 16L19 9',
  layers: 'M2 8L12 3L22 8L12 13ZM3 12L12 17L21 12M3 16L12 21L21 16',
  expand: 'M3 9V3H9M15 3H21V9M3 15V21H9M15 21H21V15',
  save: 'M5 3H19V21L12 16L5 21Z',
  capture: 'M3 8H7L9 5H15L17 8H21V20H3ZM16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13',
  ask: 'M3 10V14M7.5 6V18M12 2V22M16.5 7V17M21 10V14',
  target: 'M3 8V3H8M16 3H21V8M3 16V21H8M16 21H21V16M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12',
  send: 'M5 12H20M13 5L20 12L13 19',
  up: 'M5 12L12 5L19 12M12 5V20',
  watch: 'M3 17L5 14V10A7 7 0 0 1 19 10V14L21 17ZM10 20Q12 22 14 20',
  chart: 'M5 4V20M3 8H7V14H3ZM12 2V16M10 5H14V12H10ZM19 9V22M17 12H21V18H17Z',
  pin: 'M12 22V17M8 3H16V9L19 13V15H5V13L8 9Z',
  image: 'M3 4H21V20H3ZM3 17L9 11L13 15L16 12L21 17M15 8H17',
  setup: 'M3 6H8M12 6H21M3 17H14M18 17H21M8 4H12V8H8ZM14 15H18V19H14Z',
  clock: 'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 6V12L16 14',
  edit: 'M4 16L16 4L20 8L8 20H4ZM13 7L17 11',
  left: 'M14 5L7 12L14 19',
  right: 'M10 5L17 12L10 19',
};
export function glyph(name: string, w = 17) {
  return `<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.65"><path d="${paths[name]}"/></svg>`;
}
const seq = (n: number, f: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => f(i)).join('');
const fix = (n: number) => +n.toFixed(2);
function pt(a: number, r: number) {
  return [fix(Math.cos((a * Math.PI) / 180) * r), fix(-Math.sin((a * Math.PI) / 180) * r)];
}
const circ = (r: number, cl = '') => `<circle r="${r}" class="${cl}"/>`;
const line = (a: number[], b: number[], cl = '') =>
  `<path d="M${a.join(' ')}L${b.join(' ')}" class="${cl}"/>`;
const txt = (x: number, y: number, text: string | number, cl = '') =>
  `<text x="${x}" y="${y}" class="${cl}">${esc(text)}</text>`;
const at = (pos: number[], text: string | number, cl = '') => txt(pos[0], pos[1], text, cl);

export const emblem = (i: number) => methodMark(ids[i]);
const grid = spiral(9);
export function instrument(r: Reading, o: Setup, tool: number) {
  const turn = [
    (o.tier - 3) * 30,
    o.angle,
    90 - ranged(o.days),
    o.ring * 180,
    ((Math.atan(2 ** (o.ratio - 3)) * 180) / Math.PI) * r.sign,
    -90 + (180 * o.fraction) / o.divisions,
    90 - r.chars.py.root * 40,
  ][tool];
  const pos = pt(turn, 105);
  let body = '';
  const marks =
    seq(180, (k) =>
      line(
        pt(k * 2, k % 15 === 0 ? 95 : k % 5 === 0 ? 100 : 103),
        pt(k * 2, 108),
        k % 5 ? 'faint' : 'mid',
      ),
    ) +
    circ(111, 'mid') +
    circ(93, 'faint');
  const sectors = seq(
    8,
    (k) =>
      line(pt(45 * k, 86), pt(45 * k, 94), 'mid') +
      at(pt(45 * k, 124), k * 45 + '°', k * 45 === ((turn % 360) + 360) % 360 ? 'lit' : ''),
  );
  if (tool === 3) {
    const size = 14.2;
    body = seq(10, (k) => {
      const p = fix((k - 4.5) * size);
      return line([-63.9, p], [63.9, p]) + line([p, -63.9], [p, 63.9]);
    });
    const path: number[][] = [];
    for (const [row, a] of grid.entries())
      for (const [col, n] of a.entries()) {
        const x = fix((col - 4) * size),
          y = fix((row - 4) * size);
        path[n - 1] = [x, y];
        const selected =
          (x === 0 && y === 0) ||
          (Math.abs(pt(turn, 1)[0] * y - pt(turn, 1)[1] * x) < 0.5 &&
            pt(turn, 1)[0] * x + pt(turn, 1)[1] * y > 0);
        body += selected
          ? `<rect x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}" class="tint"/>`
          : '';
        body += txt(x, y + 0.5, n, selected ? 'lit number' : 'number');
      }
    body = `<path d="M${path.join('L')}" class="thread"/>` + body;
  } else if (tool === 1) {
    body = seq(8, (k) => circ(10 * k + 6, 'faint') + line(pt(45 * k, 4), pt(45 * k, 88), 'faint'));
    body += `<path d="M${Array.from({ length: 361 }, (_, k) => pt(k * 3, k / 4)).join('L')}" class="lit"/>`;
  } else if (tool === 0) {
    body = seq(7, (k) => {
      const y = (3 - k) * 21,
        w = fix(Math.sqrt(78 * 78 - y * y));
      return (
        line([-w, y], [w, y], k === o.tier ? 'lit' : 'mid') +
        txt(
          -w + 8,
          y - 6,
          ['L3', 'L2', 'L1', 'O', 'U1', 'U2', 'U3'][k],
          k === o.tier ? 'lit' : '',
        ) +
        `<circle r="3" cx="${w * 0.4}" cy="${y}" class="${k === o.tier ? 'solid' : 'tint'}"/>`
      );
    });
  } else if (tool === 2) {
    body = seq(12, (k) => line([0, 0], pt(30 * k, 86))) + seq(4, (k) => circ(22 + k * 21));
    body += seq(10, (k) => {
      const v = [7, 14, 21, 30, 45, 60, 90, 144, 180, 270][k],
        p = pt(90 - v, 28 + (k % 3) * 22);
      return `<circle cx="${p[0]}" cy="${p[1]}" r="2.5" class="solid"/>` + at([p[0], p[1] - 7], v);
    });
  } else if (tool === 4 || tool === 5) {
    const n = tool === 5 ? o.divisions : 8;
    body = seq(n + 1, (k) => {
      const p = -61 + (k * 122) / n;
      return (
        line([-61, p], [61, p], tool === 5 && k === n - o.fraction ? 'lit' : '') +
        line([p, -61], [p, 61])
      );
    });
    if (tool === 4)
      body += seq(7, (k) => {
        const rate = 2 ** (k - 3),
          s = r.sign;
        return line(
          [-61, 61 * s],
          [-61 + 122 * Math.min(1, 1 / rate), 61 * s - 122 * s * Math.min(1, rate)],
          o.ratio === k ? 'lit' : 'mid',
        );
      });
    else body += line([-61, -61], [61, 61], 'mid') + line([-61, 61], [61, -61], 'mid');
  } else {
    body =
      circ(72) +
      seq(
        9,
        (k) =>
          '<g transform="translate(' +
          pt(90 - 40 * (k + 1), 72).join(' ') +
          ')">' +
          txt(
            0,
            0,
            r.chars.py.root > 9 && r.chars.py.root % 9 === k + 1 ? r.chars.py.root : k + 1,
            'lit',
          ) +
          '</g>',
      );
    for (const [cipher, cl] of [
      [r.chars.py, 'lit'],
      [r.chars.ch, 'mid'],
    ] as const)
      body += `<path d="M${cipher.values.map((n) => pt(90 - n * 40, 58)).join('L')}" class="${cl}"/>`;
  }
  function ranged(n: number) {
    return n % 360;
  }
  const path =
    tool === 3
      ? line(pt(turn, 66), pos, 'lit')
      : tool === 1 || tool === 2
        ? line([0, 0], pos, 'lit')
        : '';
  return `<svg class="sv-dial" viewBox="-143 -136 286 272" role="img" aria-label="${['Opening ladder', 'Square-root spiral', 'Day count markers', 'Square spiral centred on one', 'Calibrated fan ratios', 'Range divided into equal bands', 'Letter value paths'][tool]}"><g>${marks}${sectors}${body}${path}<g transform="translate(${pos.join(' ')})">${circ(7, 'ring')}${circ(3.4, 'solid')}</g></g></svg>`;
}

export interface ChartOptions extends ChartFrame {
  contours?: boolean;
  focus: boolean;
  compare: boolean;
  extra: number[];
}
export function plot(r: Reading, o: Setup, c: ChartOptions, coords = chartCoordinates(r, c)) {
  const { width: w, height: h, tool } = c;
  const {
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
    y,
    priceAt,
    visible,
  } = coords;
  const now = r.index,
    a = r.a,
    value = r.levels[tool];
  const fmt = (p: string | Decimal) => compactPrice(r, p.toString(), mobile ? 9 : 12);
  // Show offsets when the prices have more leading digits in common than
  // fit on an axis. Only the labels switch to relative values.
  const span = priceAt(y0).minus(priceAt(bottom));
  const relative =
    new Decimal(r.last.close).abs().gt(span.times(10000)) &&
    [priceAt(y0), priceAt(bottom)].some((p) => fmt(p).includes('≈'));
  const scaleLabel = (p: string | Decimal) =>
    relative ? fmt(new Decimal(p).minus(r.last.close)) : fmt(p);
  const maxVol = Math.max(...list.map((v) => Number(v.volume || 0))) || 1;
  let grid = '',
    rays = '',
    bars = '',
    hints = '',
    labels = '',
    targets = '';
  const targetY = value !== null && visible(value) ? y(value) : null;
  const closing = y(r.last.close);
  let mark = targetY,
    quote = closing;
  if (value !== null && targetY !== null && Math.abs(targetY - closing) < 25) {
    // Only displace tags, never the lines crossing the candles.
    const above = new Decimal(value).gte(r.last.close);
    const gap = 26;
    quote = above ? Math.max(11 + gap, closing) : Math.min(y1 - gap, closing);
    mark = quote + (above ? -gap : gap);
  }
  if (relative) {
    labels += txt(x1 + 10, 9, 'Δ close', 'axis');
    labels += txt(w - 2, y1 + 27, 'Close ' + pretty(r.last.close, r.dp), 'end');
  }
  const ny = mobile ? 4 : 6;
  for (let k = 0; k <= ny; k++) {
    const yy = bottom - ((bottom - y0) * k) / ny;
    grid += line([x0, yy], [x1, yy], 'grid');
    if (Math.abs(yy - quote) > 20 && (mark === null || Math.abs(mark - yy) > 21))
      labels += txt(x1 + 10, yy, scaleLabel(priceAt(yy)), 'axis');
  }
  const timeExtent = x(now) - x(start);
  const n = Math.min(count, Math.max(1, Math.floor(timeExtent / (mobile ? 76 : 158)) + 1));
  const labelTime = (ts: string) =>
    ts.slice(5, 10).replace('-', '/') + (r.source.minutes === 1440 ? '' : ' ' + ts.slice(11, 16));
  for (let i = 0; i < n; i++) {
    const k = Math.round(start + ((count - 1) * i) / Math.max(1, n - 1));
    const xx = x(k);
    grid += line([xx, y0], [xx, y1], 'grid');
    labels += txt(
      xx,
      y1 + (relative ? 10 : 19),
      mobile
        ? r.source.minutes >= 60 &&
          r.b[start].timestamp.slice(0, 10) !== r.last.timestamp.slice(0, 10)
          ? r.b[k].timestamp.slice(5, 10).replace('-', '/')
          : r.b[k].timestamp.slice(11, 16)
        : labelTime(r.b[k].timestamp),
      i === 0 ? 'axis' : i === n - 1 ? 'end' : 'middle',
    );
  }
  const selected = tool === 4 || c.extra.includes(4) ? o.ratio : 3;
  if (
    r.scale &&
    a.at <= now &&
    !o.bars &&
    (tool === 4 || (!c.focus && (tool === 3 || c.extra.includes(4)))) &&
    !o.base
  ) {
    const initial = Math.max(start, a.at);
    const known = Math.max(
      initial,
      r.manual
        ? r.b.findIndex((row) => Date.parse(row.timestamp) + r.source.minutes * 60000 >= r.chosenAt)
        : a.known,
      o.scale ? a.known : (a.scaleKnown ?? a.known),
    );
    const end = now + future;
    const scale = r.scale;
    for (const [k, ratio] of ratios.entries()) {
      if (c.focus && k !== selected) continue;
      const [rise, run] = ratio.split('×');
      const ordinateY = (j: number) =>
        y(ordinate(r.price, scale, j - a.at, rise, run, r.sign as 1 | -1));
      const firstY = ordinateY(initial),
        knownY = ordinateY(known),
        endY = ordinateY(end);
      if (!c.focus && k === selected)
        rays += `<path d="M${x(initial)} ${firstY}L${x(end)} ${endY}L${x(end)} ${firstY}Z" class="wash"/>`;
      rays +=
        line([x(initial), firstY], [x(known), knownY], 'before') +
        line([x(known), knownY], [x(end), endY], k === selected ? 'main-ray' : 'ray');
      if (
        !mobile &&
        endY > y0 + 12 &&
        endY < bottom - 18 &&
        Math.abs(endY - closing) > 20 &&
        [2, 3, 4].includes(k) &&
        Math.abs(endY - firstY) > 42
      )
        rays += txt(x1 - 8, endY - 9, ratio, 'end raytag');
    }
  }
  for (const [i, b] of list.entries()) {
    const j = start + i,
      xx = x(j),
      open = y(b.open),
      close = y(b.close),
      z = Math.min(11, space * 0.64);
    const cl = new Decimal(b.close).gte(b.open) ? 'rise' : 'fall';
    if (
      i &&
      Date.parse(b.timestamp) - Date.parse(list[i - 1].timestamp) !== r.source.minutes * 60000
    )
      bars += line([x(j - 0.5), y0], [x(j - 0.5), y1], 'break');
    if (!c.contours) {
      bars += line([xx, y(b.high)], [xx, y(b.low)], cl);
      bars +=
        open === close
          ? line([xx - z / 2, open], [xx + z / 2, open], cl)
          : `<rect class="${cl}" x="${xx - z / 2}" y="${Math.min(open, close)}" width="${z}" height="${Math.abs(open - close)}"/>`;
    }
    if (b.volume) {
      const size = ((y1 - bottom - 6) * Number(b.volume)) / maxVol;
      bars += `<rect class="${cl} volume" x="${xx - z / 2}" y="${y1 - size}" width="${z}" height="${size}"/>`;
    }
    hints += `<rect x="${x(j - 0.5)}" y="0" width="${space}" height="${y1}" data-sv-bar="${j}" fill="transparent"/>`;
  }
  if (c.contours) {
    // A ribbon of trailing means, each drawn only after a full window.
    // Price marks and overlap decisions continue to use the decimal engine.
    let lines = '';
    const sums = [new Decimal(0)];
    const gaps = new Set<number>();
    r.b.forEach((bar, j) => {
      sums.push(sums.at(-1)!.plus(bar.close));
      if (j && Date.parse(bar.timestamp) - Date.parse(r.b[j - 1].timestamp) !== r.source.minutes * 60000)
        gaps.add(j);
    });
    for (let n = Math.min(48, r.b.length); n >= 1; n--) {
      const first = Math.max(n - 1, start);
      let path = '';
      for (let j = first; j <= now; j++) {
        const avg = sums[j + 1].minus(sums[j + 1 - n]).div(n);
        path += (j === first || gaps.has(j) ? 'M' : 'L') + x(j) + ' ' + y(avg);
      }
      lines +=
        '<path data-window="' +
        n +
        '" d="' +
        path +
        '" opacity="' +
        (n === 1 ? 1 : 0.17 + (48 - n) * 0.007) +
        '" stroke="' +
        (n === 1 ? '#ffffff' : 'var(--metal)') +
        '" stroke-width="' +
        (n === 1 ? 2 : 0.84) +
        '"/>';
    }
    bars += '<g clip-path="url(#sv-clip)">' + lines + '</g>';
  }
  const guides = tool === 5 && !r.badRange ? r.box : tool === 0 ? r.ladder.map((x) => x.raw) : [];
  for (const v of guides)
    if (!c.focus && visible(v) && v !== value) rays += line([x0, y(v)], [x1, y(v)], 'before');
  if (!c.focus)
    for (const i of c.extra) {
      const v = r.levels[i];
      if (v && v !== value && visible(v)) rays += line([x0, y(v)], [x1, y(v)], 'ghost');
    }
  if (!c.focus && (tool === 1 || tool === 0 || tool === 5)) {
    const labels =
      tool === 1
        ? [-360, -270, -180, -90, 0, 90, 180, 270, 360].map((n) => ({
            name: (n > 0 ? '+' : '') + n + '°',
            price: rotation(r.price, String(n), r.unit, o.multiplier, r.source.market.tick).raw,
          }))
        : guides.map((p, i) => ({
            price: p,
            name: tool === 0 ? r.ladder[i].label : i + '/' + o.divisions,
          }));
    let lastLabel = -100;
    for (const item of labels) {
      if (item.price === null) continue;
      const yy = y(item.price);
      if (yy < y0 + 9 || yy > bottom || Math.abs(lastLabel - yy) < 20) continue;
      if (tool === 1 && item.price !== value) rays += line([x0, yy], [x1, yy], 'before');
      if (!mobile) rays += txt(x0 + 4, yy - 7, item.name, 'axis raytag');
      lastLabel = yy;
    }
    if (tool === 5 && !r.badRange) {
      const left = x(start),
        right = x(now),
        top = y(r.high),
        base = y(r.low);
      for (let i = 0; i <= o.divisions; i++)
        rays += line(
          [left + ((right - left) * i) / o.divisions, base],
          [left + ((right - left) * i) / o.divisions, top],
          'before',
        );
      rays += line([left, top], [right, base], 'ray') + line([left, base], [right, top], 'ray');
    }
  }
  if (c.compare) {
    const alt = r.events.filter((e) => e.pivotAt !== a.at).at(-1);
    if (alt && visible(alt.price)) {
      rays +=
        line([x0, y(alt.price)], [x1, y(alt.price)], 'ghost') +
        txt(x0 + 4, y(alt.price) - 10, 'Prior pivot ' + fmt(alt.price), 'axis');
    }
  }
  if (a.at >= start && !o.base && tool !== 6 && tool !== 5 && tool !== 0) {
    const yy = y(a.price),
      xx = x(a.at),
      dir = yy > (bottom + y0) / 2 ? -1 : 1;
    const labelX = Math.max(x0 + 6, xx - 19);
    targets += `<circle cx="${xx}" cy="${yy}" r="6.5" class="pivot"/><circle cx="${xx}" cy="${yy}" r="2.5" class="solid"/>`;
    if (!mobile && xx > x0 + 128 && a.at < now - 5)
      targets +=
        line([xx, yy], [labelX, yy + dir * 29], 'main-ray') +
        txt(labelX - 4, yy + dir * 31, 'A · ' + fmt(a.price), 'end raytag');
  }
  if (tool === 2 || c.extra.includes(2)) {
    const i = r.b.findIndex((v) => v.timestamp.slice(0, 10) >= r.when);
    if (!c.focus)
      for (const d of [7, 14, 21, 30, 45, 60, 90, 144, 180, 270]) {
        const index = r.b.findIndex(
          (bar) => Date.parse(bar.timestamp) >= Date.parse(r.date) + d * 86400000,
        );
        if (index < start || index === i) continue;
        rays +=
          line([x(index), y0], [x(index), bottom], 'before') +
          txt(x(index) + 3, y0 + 10, '+' + d + 'd', 'axis');
      }
    if (i >= start)
      targets +=
        line([x(i), y0], [x(i), y1], 'level') +
        txt(x(i) + 4, y0 + 10, '+' + o.days + 'd', 'axis raytag');
  }
  function tag(yy: number, v: string, cl: string) {
    return `<g class="${cl}" ${cl === 'target' ? 'data-sv-act="why"' : ''}><rect x="${x1 + 2}" y="${yy - 11}" width="${w - x1 - 4}" height="22" rx="2"/>${txt((w + x1) / 2, yy + 0.2, v, 'middle')}</g>`;
  }
  const lead = Math.max(x1 - 12, x(now + 0.5));
  if (value !== null && mark !== null && targetY !== null) {
    const yy = targetY;
    targets +=
      line([x0, yy], [lead, yy], 'level') +
      line([lead, yy], [x1, mark], 'main-ray') +
      tag(mark, scaleLabel(value), 'target');
  }
  targets += line([x0, closing], [quote === closing ? x1 : lead, closing], 'current');
  if (quote !== closing) targets += line([lead, closing], [x1, quote], 'current');
  targets += tag(quote, relative ? 'Close' : fmt(r.last.close), 'quote');
  return `<svg xmlns="http://www.w3.org/2000/svg" class="sv-plot" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(r.source.market.symbol)} through ${esc(r.last.timestamp)}. ${count} completed bars. Select a candle to replay."><defs><clipPath id="sv-clip"><rect x="${x0}" y="0" width="${x1 - x0}" height="${bottom + 2}"/></clipPath></defs>${grid}<g clip-path="url(#sv-clip)">${rays}</g><g class="series">${bars}</g>${labels}${targets}${hints}<g id="sv-hair" visibility="hidden"><path stroke="var(--ink)" stroke-dasharray="3 4" d="M0 8V${y1}"/></g></svg>`;
}
