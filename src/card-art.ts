import { grouped } from './html';
import { brandImage } from './brand';
import {
  pageSize,
  pageIndex,
  tableView,
  tableColumns,
  type Card,
  type CardShape,
  type CardOptions,
} from './card-model';

const palettes = {
  atelier: {
    paper: '#f6f1e7',
    ink: '#201e19',
    muted: '#6c6458',
    rule: '#c6bbab',
    signal: '#ae411f',
    tint: '#eee0cd',
    line: '#b46038',
    down: '#887867',
  },
  noir: {
    paper: '#0a0b0d',
    ink: '#f6f5ee',
    muted: '#b2b3ad',
    rule: '#393b3b',
    signal: '#c5ff51',
    tint: '#252d1b',
    line: '#c5ff51',
    down: '#969992',
  },
};
type Palette = typeof palettes.noir;
const serif = '"Instrument Serif", Georgia, serif';
const mono = '"IBM Plex Mono",monospace',
  display = '"Bricolage Grotesque",sans-serif';
const P = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};
function text(
  g: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  font: string,
  color: string,
  w: number,
) {
  g.font = font;
  g.fillStyle = color;
  g.fillText(s, x, y, w);
}
function fit(
  ctx: CanvasRenderingContext2D,
  str: string,
  x: number,
  y: number,
  max: number,
  min: number,
  family: string,
  color: string,
  width: number,
  weight = 300,
) {
  let size = max;
  ctx.font = `${weight} ${size}px ${family}`;
  const measured = ctx.measureText(str).width;
  if (measured > width) size = Math.max(min, Math.floor((size * width) / measured));
  // Never shorten a quote, precision setting, or timestamp to an ellipsis.
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y, width);
}
async function img(src: string) {
  const im = new Image();
  im.src = src;
  await im.decode();
  return im;
}
function candles(
  { rule, muted, ink, signal, down }: Palette,
  g: CanvasRenderingContext2D,
  set: NonNullable<Card['candles']>,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const from = Math.max(0, set.bars.length - 50),
    shown = set.bars.slice(from);
  const last = shown.length - 1;
  const hi = Math.max(...shown.map((b) => Number(b.high))),
    lo = Math.min(...shown.map((b) => Number(b.low)));
  const margin = Math.max((hi - lo) * 0.1, Math.pow(10, -set.digits) * 2);
  const top = hi + margin,
    bottom = lo - margin,
    right = x + w - 127,
    floor = y + h - 38,
    step = (right - x - 14) / shown.length;
  const cy = (p: number) => y + ((top - p) / (top - bottom)) * (floor - y);
  const cx = (i: number) => x + 7 + (i + 0.5) * step;
  for (let i = 0; i < 4; i++) {
    const yy = y + ((floor - y) * i) / 3;
    P(g, x, yy, right - x, 1, rule);
    fit(
      g,
      (top - ((top - bottom) * i) / 3).toFixed(set.digits),
      right + 9,
      yy + 5,
      17,
      14,
      mono,
      muted,
      118,
      500,
    );
  }
  g.save();
  g.beginPath();
  g.rect(x, y - 2, right - x, floor - y + 4);
  g.clip();
  shown.forEach((row, i) => {
    const xx = cx(i),
      yo = cy(Number(row.open)),
      yc = cy(Number(row.close)),
      width = Math.max(2, step * 0.58),
      body = yc > yo ? down : ink;
    P(g, xx - 1, cy(Number(row.high)), 2, Math.max(2, cy(Number(row.low)) - cy(Number(row.high))), body);
    P(g, xx - width / 2, Math.min(yo, yc), width, Math.max(2, Math.abs(yo - yc)), body);
  });
  if (set.scale !== null && set.known !== null) {
    const start = Math.max(0, set.known - from);
    const ordinate = (i: number) => set.price + (from + i - set.anchor) * set.sign * set.scale!;
    g.beginPath();
    g.moveTo(cx(start), cy(ordinate(start)));
    g.lineTo(cx(last), cy(ordinate(last)));
    g.lineWidth = 3.5;
    g.strokeStyle = signal;
    g.stroke();
  }
  if (set.anchor >= from) {
    g.beginPath();
    g.arc(cx(set.anchor - from), cy(set.price), 6.5, 0, Math.PI * 2);
    g.fillStyle = signal;
    g.fill();
    g.lineWidth = 2.3;
    g.strokeStyle = ink;
    g.stroke();
  }
  g.restore();
  const time = (s: string) => s.slice(5, 10) + ' ' + s.slice(11, 16);
  text(g, time(shown[0].timestamp), x, floor + 26, '18px ' + mono, muted, 200);
  g.textAlign = 'center';
  text(g, 'Bar open in UTC', (x + right) / 2, floor + 26, '18px ' + mono, muted, 220);
  g.textAlign = 'right';
  text(g, time(shown[last].timestamp), right, floor + 26, '18px ' + mono, muted, 200);
  g.textAlign = 'left';
}
function pivotDiagram(
  { rule, muted, ink, signal, paper }: Palette,
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const left = x + 34,
    right = x + w - 38,
    top = y + 18,
    floor = y + h - 43;
  const labels = ['Left 2', 'Left 1', 'Pivot', 'Right 1', 'Confirm'];
  const levels = [0.27, 0.54, 0.91, 0.59, 0.35];
  for (let i = 0; i < 4; i++) P(g, left, top + ((floor - top) * i) / 3, right - left, 1, rule);
  const xx = (i: number) => left + 47 + (i * (right - left - 94)) / 4;
  const yy = (i: number) => floor - (floor - top) * levels[i];
  g.strokeStyle = muted;
  g.lineWidth = 4;
  g.beginPath();
  levels.forEach((_, i) => {
    if (i) g.lineTo(xx(i), yy(i));
    else g.moveTo(xx(i), yy(i));
  });
  g.stroke();
  g.textAlign = 'center';
  labels.forEach((label, i) => {
    P(g, xx(i) - 6, yy(i) - 6, 12, 12, i === 2 || i === 4 ? paper : ink);
    if (i === 2 || i === 4) P(g, xx(i) - 4, yy(i) - 4, 8, 8, signal);
    text(g, label, xx(i), floor + 30, '500 20px ' + mono, muted, 140);
  });
  g.textAlign = 'left';
}

// Printer's device. Its geometry is fixed by the method name and has no price or time axis.
function engraving(
  g: CanvasRenderingContext2D,
  p: Palette,
  c: Card,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const device: Record<string, number> = {
    golden: 1,
    sq9: 7,
    rotation: 7,
    vibration: 6,
    angles: 0,
    fan: 0,
    reversal: 3,
    numerology: 2,
    fanbox: 5,
  };
  const k = device[c.method ?? ''] ?? 4;
  const folds = k < 3 ? k + 3 : k < 6 ? k - 1 : k - 3;
  const tau = 2 * Math.PI,
    paths: [number, number][][] = [];
  let l = Infinity,
    r = -Infinity,
    t = Infinity,
    b = -Infinity;
  for (let j = 0; j < 63; j++) {
    const v = (tau * j) / 63,
      row: [number, number][] = [];
    for (let i = 0; i <= 360; i++) {
      const u = (tau * i) / 360,
        z = folds * u + v;
      const rad =
        k >= 6
          ? 1 + 0.24 * Math.cos(z) + 0.19 * Math.cos(folds * u) + 0.04 * Math.cos(v)
          : 1 + 0.2 * Math.cos(z) + 0.1 * Math.cos(v);
      const xx = rad * Math.cos(u);
      const yy =
        k < 3
          ? rad * Math.sin(u) * 0.7 + 0.38 * Math.sin(folds * u + 0.55) + 0.12 * Math.sin(v) - xx * 0.14
          : k < 6
            ? rad * Math.sin(u) * 0.65 +
              0.31 * Math.sin(folds * u + 0.2) * (0.85 + 0.45 * Math.cos(v)) +
              0.18 * Math.sin(v) -
              xx * 0.16
            : rad * Math.sin(u) * 0.85 + 0.23 * Math.sin(z) - xx * 0.15;
      row.push([xx, yy]);
      l = Math.min(xx, l);
      r = Math.max(xx, r);
      t = Math.min(yy, t);
      b = Math.max(yy, b);
    }
    paths.push(row);
  }
  g.save();
  paths.forEach((row, j) => {
    g.beginPath();
    for (const [xx, yy] of row) g.lineTo(x + (w * (xx - l)) / (r - l), y + (h * (yy - t)) / (b - t));
    g.closePath();
    g.lineWidth = j === 0 ? 1.8 : 0.87;
    g.strokeStyle = j === 0 ? p.line : p.ink;
    g.globalAlpha = j === 0 ? 1 : 0.27 + (0.41 * (1 + Math.sin((tau * j) / paths.length))) / 2;
    g.stroke();
  });
  g.restore();
}

function plateDrawing(svg: string, p: Palette) {
  const { ink, signal, rule, muted, paper, down } = p;
  const sized = svg.replace(/<svg [^>]*viewBox="[^"]+"[^>]*>/, (root) => {
    const [, , w, h] = root
      .match(/viewBox="([^"]+)"/)![1]
      .split(/\s+/)
      .map(Number);
    return root
      .replace(/\s(width|height)="[^"]*"/g, '')
      .replace('<svg ', `<svg width="${3 * w}" height="${3 * h}" `);
  });
  if (svg.includes('class="sv-plot"')) {
    const css = `svg{fill:none;stroke:${rule};--ink:${ink};--metal:${muted}}text{stroke:none;fill:${muted};font:12px monospace;dominant-baseline:middle}
      .middle{text-anchor:middle}.end{text-anchor:end}.series rect,[data-sv-bar]{stroke:none}.rise,.quote rect{fill:${ink};stroke:${ink}}.fall{fill:${down};stroke:${down}}
      .quote text,.target text{fill:${paper}}.level,.before,.current,.break,.ghost{stroke-dasharray:4 5}.volume,.faint{opacity:.38}
      .tint,.wash{fill:${signal};fill-opacity:.08}.mid,.ray,.current{stroke:${muted}}.main-ray,.lit,.level{stroke:${signal};stroke-width:1.5}
      .solid,.target rect{fill:${signal}}text.lit,.raytag{fill:${signal};stroke:none}text.raytag{paint-order:stroke;stroke:${paper};stroke-width:3px}
      [data-window="1"]{stroke:${ink}}.grid{stroke:${rule};stroke-width:.65}`;
    return sized.replace(/<svg [^>]*>/, (s) => s + '<style>' + css + '</style>');
  }
  // Atlas figures use light inks. Preserve the original viewBox and data coordinates.
  if (!/<rect [^>]*fill="#(?:f1ede1|f5f2e9)"/i.test(svg)) return sized;
  return sized.replace(/\b(fill|stroke)="(#[0-9a-f]{6})"/gi, (_, attr, hex) => {
    const n = parseInt(hex.slice(1), 16),
      r = n >> 16,
      g = (n >> 8) & 255,
      b = n & 255;
    const a = Math.max(0, Math.min(1, (235 - (0.24 * r + 0.66 * g + 0.1 * b)) / 191));
    const rgb = [1, 3, 5].map((i) =>
      Math.round(parseInt(paper.slice(i, i + 2), 16) * (1 - a) + parseInt(ink.slice(i, i + 2), 16) * a),
    );
    const color = r - g > 55 ? signal : 'rgb(' + rgb.join(',') + ')';
    return attr + '="' + color + '"';
  });
}

async function figure(
  g: CanvasRenderingContext2D,
  p: Palette,
  c: Card,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  if (c.candles) return candles(p, g, c.candles, x, y + 6, w, h - 6);
  if (c.diagram) return pivotDiagram(p, g, x, y, w, h);
  const markup = c.chart?.(Math.round(w * 0.75), Math.round(h * 0.75)) ?? c.plot;
  if (!markup) throw Error('No chart available for this study.');
  const url = URL.createObjectURL(
    new Blob([plateDrawing(markup, p)], { type: 'image/svg+xml;charset=utf-8' }),
  );
  try {
    const im = await img(url);
    const scale = Math.min(w / im.naturalWidth, h / im.naturalHeight);
    const dw = im.naturalWidth * scale,
      dh = im.naturalHeight * scale;
    g.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  } catch {
    throw Error('The figure could not be drawn. Try the table view.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

function table(
  g: CanvasRenderingContext2D,
  p: Palette,
  c: Card,
  x: number,
  y: number,
  w: number,
  h: number,
  shape: CardShape,
  options: CardOptions,
) {
  const rows = c.rows ?? [],
    columns = tableColumns(c),
    cols = columns.length;
  if (!rows.length || !cols) {
    fit(g, 'No eligible results at this cutoff', x, y + h / 2, 32, 20, display, p.muted, w, 500);
    return;
  }
  const capacity = pageSize(c, shape),
    start = pageIndex(c, shape, options) * capacity,
    shown = rows.slice(start, start + capacity);
  const wide = shape === 'landscape',
    inset = wide ? 30 : 22,
    gutter = wide ? 90 : 74;
  const usable = w - inset - gutter;
  const widths = [[], [1], [0.35, 0.65], [0.29, 0.33, 0.38], [0.24, 0.23, 0.265, 0.265]][cols];
  const offset = widths.map(
    (_, i) => x + gutter + (i ? usable * widths.slice(0, i + 1).reduce((a, b) => a + b) : 0),
  );
  const header = wide ? 58 : 48;
  const pitch = Math.min((h - header) / shown.length, wide ? 144 : 102);
  const top = y + Math.max(0, (h - (pitch * shown.length + header)) * 0.42);
  const size = Math.min(wide ? 47 : 41, pitch * 0.53);
  const label = wide ? 20 : 18;
  fit(g, '№', x + inset, top + header * 0.58, label, 16, mono, p.muted, 42, 500);
  for (let i = 0; i < cols; i++) {
    g.textAlign = i ? 'right' : 'left';
    fit(
      g,
      columns[i].label.toUpperCase(),
      offset[i],
      top + header * 0.58,
      label,
      15,
      mono,
      p.muted,
      widths[i] * usable - 12,
      500,
    );
  }
  shown.forEach((row, j) => {
    const index = start + j,
      active = index === c.highlight;
    const yy = top + header + j * pitch;
    if (active) {
      P(g, x, yy, w, pitch, p.tint);
      P(g, x, yy, 5, pitch, p.signal);
    }
    P(g, x, yy, w, 1, p.rule);
    g.textAlign = 'left';
    const mid = yy + pitch / 2;
    fit(
      g,
      String(index + 1).padStart(2, '0'),
      x + inset,
      mid + 7,
      label,
      13,
      mono,
      active ? p.signal : p.muted,
      gutter - inset - 14,
      500,
    );
    for (let i = 0; i < cols; i++) {
      const raw = String(row[columns[i].i] ?? '—');
      const value = c.method === 'rotation' || c.method === 'fan' ? grouped(raw) : raw;
      g.textAlign = i ? 'right' : 'left';
      const fs = i === cols - 1 ? size : size * 0.85;
      const num = /^[+\-−\d,.°%×/ ]+$/.test(value);
      const color = active ? p.signal : i !== 0 && i !== cols - 1 ? p.muted : p.ink;
      g.save();
      g.textBaseline = 'middle';
      fit(
        g,
        value,
        offset[i],
        mid + 1,
        fs,
        15,
        num ? mono : display,
        color,
        usable * widths[i] - 18,
        active || i === cols - 1 ? (num ? 500 : 650) : num ? 400 : 500,
      );
      g.restore();
    }
  });
  g.textAlign = 'left';
}

export async function cardCanvas(card: Card, shape: CardShape, options: CardOptions = {}) {
  const p = palettes[options.theme ?? 'atelier'];
  const { paper, ink, muted, rule, signal } = p;
  const wide = shape === 'landscape',
    portrait = shape === 'portrait';
  const W = wide ? 1920 : 1080,
    H = portrait ? 1350 : 1080,
    M = wide ? 74 : 54,
    right = W - M,
    width = W - M * 2;
  const canvas = document.createElement('canvas');
  canvas.width = W * 2;
  canvas.height = H * 2;
  const g = canvas.getContext('2d');
  if (!g) throw Error('Image export requires canvas support.');
  const [bat] = await Promise.all([
    img(brandImage),
    ...[
      'italic 400 88px ' + serif,
      '500 20px ' + mono,
      '400 20px ' + mono,
      '500 42px ' + display,
      '700 42px ' + display,
    ].map((s) => document.fonts.load(s)),
  ]);
  g.scale(2, 2);
  P(g, 0, 0, W, H, paper);
  P(g, 0, 0, W, 7, signal);
  const line = (x: number, y: number, w: number) => P(g, x, y, w, 1.35, rule);
  const label = (s: string, x: number, y: number, w: number, col = muted, size = wide ? 21 : 18) => {
    fit(g, s, x, y, size, 14, mono, col, w, 500);
  };
  const alignRight = (s: string, y: number, w: number, col = ink, size = wide ? 22 : 18) => {
    g.textAlign = 'right';
    label(s, right, y, w, col, size);
    g.textAlign = 'left';
  };
  const cap = wide ? 112 : 96;
  const logo = wide ? 99 : 86;
  g.save();
  if (p === palettes.atelier) {
    g.filter = 'contrast(1.25) invert(1)';
    g.globalCompositeOperation = 'multiply';
  } else {
    g.filter = 'contrast(1.25)';
    g.globalCompositeOperation = 'screen';
  }
  g.drawImage(bat, M - 4, cap * 0.53 - logo * 0.285, logo, logo * 0.57);
  g.restore();
  fit(
    g,
    'CYPHR',
    M + logo + 10,
    cap * 0.53 + (wide ? 13 : 11),
    wide ? 39 : 34,
    28,
    display,
    ink,
    170,
    750,
  );
  label(
    '/  ' + card.series.toUpperCase(),
    M + logo + (wide ? 165 : 144),
    cap * 0.53 + 7,
    wide ? 400 : 232,
    muted,
    wide ? 20 : 17,
  );
  alignRight(card.subtitle, cap * 0.53 + 7, wide ? 930 : 480, ink);
  line(M, cap, width);
  const left = wide ? 626 : portrait ? 620 : 645;
  const bottom = H - (wide ? 229 : portrait ? 226 : 211);
  const titleY = wide ? 258 : portrait ? 237 : 208;
  text(
    g,
    card.title,
    M - 3,
    titleY,
    'italic 400 ' + (wide ? 126 : portrait ? 114 : 96) + 'px ' + serif,
    ink,
    left - 24,
  );
  const ky = wide ? 332 : portrait ? 306 : 263;
  label(card.readingLabel.toUpperCase() + (card.unit ? '  /  ' + card.unit : ''), M, ky, left - 12);
  const v = wide ? 426 : portrait ? 400 : 341;
  fit(g, card.reading, M - 4, v, wide ? 100 : portrait ? 96 : 82, 38, display, signal, left - 26, 550);
  if (wide) engraving(g, p, card, M + 12, 475, left - 65, 319);
  else
    engraving(
      g,
      p,
      card,
      right - (portrait ? 354 : 321),
      portrait ? 142 : 132,
      portrait ? 354 : 321,
      portrait ? 250 : 207,
    );
  const x = wide ? M + left + 66 : M,
    y = wide ? cap + 36 : portrait ? 449 : 375,
    w = right - x;
  if (wide) P(g, x - 45, cap + 39, 1.25, bottom - cap - 78, rule);
  const isTable = tableView(card, options);
  const rows = card.rows?.length ?? 0,
    columns = card.columns?.length ?? 0;
  const first = pageIndex(card, shape, options) * pageSize(card, shape);
  const intro = wide ? 41 : 36;
  const chartTitle = isTable ? (card.tableTitle ?? 'Study results') : card.chartTitle;
  label(chartTitle.toUpperCase(), x, y + intro * 0.56, isTable ? w * 0.55 : w, ink);
  if (isTable)
    alignRight(
      [
        rows > pageSize(card, shape)
          ? first + 1 + '–' + Math.min(first + pageSize(card, shape), rows) + ' of ' + rows
          : rows + ' rows',
        columns > tableColumns(card).length
          ? tableColumns(card).length + ' of ' + columns + ' columns'
          : '',
      ]
        .filter(Boolean)
        .join('  /  '),
      y + intro * 0.56,
      w * 0.45,
      muted,
    );
  line(x, y + intro, w);
  if (isTable) table(g, p, card, x, y + intro, w, bottom - y - intro, shape, options);
  else await figure(g, p, card, x, y + intro + 20, w, bottom - y - intro - 35);
  line(M, bottom, width);
  const fy = bottom + (wide ? 40 : portrait ? 36 : 32),
    fw = width / card.facts.length;
  card.facts.forEach(([name, value], i) => {
    const start = M + fw * i + (i ? 22 : 0);
    if (i) P(g, start - 22, bottom + 19, 1.3, wide ? 78 : 65, rule);
    label(name.toUpperCase(), start, fy, fw - 35);
    fit(g, value, start, fy + (wide ? 53 : 44), wide ? 46 : 38, 19, display, ink, fw - 35, 550);
  });
  const detail = H - (wide ? 91 : 84);
  label(card.detail[0] + '  /  ' + card.detail[1], M, detail, width, ink, wide ? 23 : 19);
  line(M, H - (wide ? 65 : 60), width);
  const base = H - (wide ? 26 : 22);
  const sig = options.signature;
  label(card.source, M, base, width * (sig ? 0.43 : 0.6), muted);
  if (sig) {
    g.textAlign = 'center';
    label(sig, M + width * 0.555, base, width * 0.22, signal);
    g.textAlign = 'left';
  }
  alignRight(card.fingerprint, base, width * (sig?.length ? 0.31 : 0.38), muted, wide ? 20 : 17);
  return canvas;
}
