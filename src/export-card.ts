import { brandImage } from './brand';
import { download, esc, icon } from './html';
import type { Bar } from './data';

type Field = [string, string];
export type CardShape = 'landscape' | 'square';
export interface Card {
  filename: string;
  title: string;
  series: string;
  subtitle: string;
  reading: string;
  readingLabel: string;
  unit: string;
  chartTitle: string;
  plot?: string;
  diagram?: 'pivot-rule';
  rows?: string[][];
  columns?: string[];
  candles?: {
    bars: Bar[];
    anchor: number;
    known: number | null;
    price: number;
    scale: number | null;
    sign: number;
    digits: number;
  };
  facts: Field[];
  source: string;
  fingerprint: string;
  detail: Field;
}
const paper = '#050708',
  ink = '#f2f6f5',
  muted = '#acb7b4',
  rule = '#46504e',
  signal = '#62ffd4';
const mono = '"IBM Plex Mono",monospace',
  display = '"Tomorrow",sans-serif';
const P = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};
function text(
  ctx: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  font: string,
  color: string,
  width: number,
) {
  ctx.font = font;
  ctx.fillStyle = color;
  let value = label.replace(/\s+/g, ' ').trim();
  if (!value) return;
  if (ctx.measureText(value).width > width) {
    let left = 0,
      right = value.length;
    while (left < right) {
      const mid = Math.ceil((left + right) / 2);
      if (ctx.measureText(value.slice(0, mid) + '…').width <= width) left = mid;
      else right = mid - 1;
    }
    value = value.slice(0, left) + '…';
  }
  ctx.fillText(value, x, y);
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
      body = yc > yo ? '#929b99' : ink;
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
function pivotDiagram(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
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
function drawTable(g: CanvasRenderingContext2D, c: Card, x: number, y: number, w: number, h: number) {
  const cols = Math.min(4, c.columns?.length ?? 0);
  if (!cols || !c.rows?.length) {
    text(g, 'No eligible results at this cutoff', x, y + 40, '300 26px ' + display, muted, w);
    return;
  }
  const proportions = [[], [1], [0.5, 0.5], [0.43, 0.3, 0.27], [0.34, 0.19, 0.27, 0.2]][cols];
  const n = Math.min(h < 380 ? 4 : 6, c.rows.length);
  const rh = Math.min(156, (h - 60) / n);
  const top = y + (h - n * rh - 50) / 2;
  const size = Math.min(49, Math.round(rh * 0.46));
  const excerpt = [];
  if (n < c.rows.length) excerpt.push(`${n} of ${c.rows.length} rows`);
  if (cols < c.columns!.length) excerpt.push(`${cols} of ${c.columns!.length} columns`);
  if (excerpt.length) {
    g.textAlign = 'right';
    text(g, excerpt.join('  /  '), x + w, y - 11, '500 19px ' + mono, muted, w * 0.58);
    g.textAlign = 'left';
  }
  let xx = x;
  for (let i = 0; i < cols; i++) {
    const width = w * proportions[i];
    fit(g, c.columns![i], xx, top + 24, 20, 16, mono, muted, width - 14, 500);
    xx += width;
  }
  for (let j = 0; j < n; j++) {
    const yy = top + 41 + j * rh;
    P(g, x, yy, w, 1, rule);
    xx = x;
    for (let i = 0; i < cols; i++) {
      const width = w * proportions[i];
      fit(
        g,
        String(c.rows[j][i] ?? ''),
        xx,
        yy + rh * 0.5 + size * 0.36,
        size,
        16,
        display,
        ink,
        width - 14,
        size > 32 ? 300 : 500,
      );
      xx += width;
    }
  }
}

// The instrument SVGs also ship as light-paper documents. Re-ink only their
// paint attributes here, retaining the original geometry, labels and scale.
function plateDrawing(svg: string) {
  const fullSize = svg.replace(/<svg [^>]*viewBox=[^>]*>/, (root) =>
    root.replace(/(width|height)="(\d+)"/g, (_, attr, px) => `${attr}="${Number(px) * 4}"`),
  );
  if (!/<rect [^>]*fill="#(?:f1ede1|f5f2e9)"/i.test(svg)) return fullSize;
  return fullSize.replace(/\b(fill|stroke)="(#[0-9a-f]{6})"/gi, (_, attr, hex) => {
    const n = parseInt(hex.slice(1), 16);
    const r = n >> 16,
      g = (n >> 8) & 255,
      b = n & 255;
    const gray = Math.max(0, Math.min(1, (235 - (0.24 * r + 0.66 * g + 0.1 * b)) / 191));
    const shade = (dark: number, range: number) => Math.round(dark + range * gray);
    const color = r - g > 55 ? signal : `rgb(${shade(5, 237)},${shade(7, 239)},${shade(8, 237)})`;
    return `${attr}="${color}"`;
  });
}

export async function renderCard(card: Card, shape: CardShape) {
  await Promise.allSettled([
    document.fonts.load('300 88px ' + display),
    document.fonts.load('500 32px ' + display),
    document.fonts.load('500 20px ' + mono),
    document.fonts.load('400 17px ' + mono),
  ]);
  const sq = shape === 'square',
    W = sq ? 1080 : 1920,
    H = 1080,
    M = sq ? 48 : 64;
  const canvas = document.createElement('canvas');
  canvas.width = W * 2;
  canvas.height = H * 2;
  const g = canvas.getContext('2d');
  if (!g) throw Error('Image export requires canvas support.');
  g.scale(2, 2);
  P(g, 0, 0, W, H, paper);
  const emblem = await img(brandImage).catch(() => null);
  if (emblem) g.drawImage(emblem, M, 20, 105, 60);
  text(g, 'CYPHR', M + (emblem ? 117 : 0), 65, '500 40px ' + display, ink, 185);
  g.textAlign = 'right';
  text(g, card.series, W - M, 61, '500 23px ' + mono, ink, W * 0.54);
  g.textAlign = 'left';
  P(g, M, 96, W - 2 * M, 1, rule);
  fit(g, card.subtitle, M, 142, 22, 18, mono, muted, W - 2 * M, 500);
  fit(g, card.title, M - 3, sq ? 232 : 253, sq ? 81 : 102, 40, display, ink, W - 2 * M);
  const upper = sq ? 269 : 295,
    plotW = sq ? W - 2 * M : 1168,
    plotH = sq ? 348 : 503,
    plotX = M,
    plotY = upper;
  P(g, M, upper, W - 2 * M, 1, rule);
  text(g, card.chartTitle, plotX, plotY + 39, '500 21px ' + mono, muted, plotW);
  if (card.candles) candles(g, card.candles, plotX + 4, plotY + 60, plotW - 5, plotH - 61);
  else if (card.diagram === 'pivot-rule') pivotDiagram(g, plotX, plotY + 50, plotW, plotH - 58);
  else if (card.plot) {
    const url = URL.createObjectURL(
      new Blob([plateDrawing(card.plot)], { type: 'image/svg+xml;charset=utf-8' }),
    );
    try {
      const im = await img(url),
        availH = plotH - 55,
        scale = Math.min(plotW / im.naturalWidth, availH / im.naturalHeight);
      const dw = im.naturalWidth * scale,
        dh = im.naturalHeight * scale;
      g.drawImage(im, plotX + (plotW - dw) / 2, plotY + 47 + (availH - dh) / 2, dw, dh);
    } catch {
      drawTable(g, card, plotX, plotY + 50, plotW, plotH - 58);
    } finally {
      URL.revokeObjectURL(url);
    }
  } else drawTable(g, card, plotX, plotY + 50, plotW, plotH - 58);
  const bx = sq ? M : M + plotW + 71,
    by = sq ? 640 : upper,
    bw = W - M - bx,
    detailX = sq ? M + bw * 0.58 : bx,
    detailY = by + (sq ? 39 : 366);
  if (sq) P(g, M, by, bw, 1, rule);
  else {
    P(g, bx - 36, by + 24, 1, plotH - 32, rule);
    P(g, bx, detailY - 40, bw, 1, rule);
  }
  text(g, card.readingLabel, bx, by + 39, '500 21px ' + mono, muted, sq ? bw * 0.56 : bw);
  fit(
    g,
    card.reading,
    bx - 3,
    by + (sq ? 124 : 207),
    sq ? 85 : 116,
    40,
    display,
    signal,
    sq ? bw * 0.54 : bw,
  );
  fit(g, card.unit, bx, by + (sq ? 168 : 262), 23, 18, mono, ink, sq ? bw * 0.54 : bw, 500);
  text(g, card.detail[0], detailX, detailY, '500 21px ' + mono, muted, W - M - detailX);
  fit(
    g,
    card.detail[1],
    detailX,
    detailY + (sq ? 75 : 69),
    sq ? 30 : 36,
    21,
    display,
    ink,
    W - M - detailX,
  );
  const fy = 846,
    facts = card.facts.slice(0, 3),
    fw = (W - 2 * M) / Math.max(1, facts.length);
  P(g, M, fy, W - 2 * M, 1, rule);
  facts.forEach(([k, v], i) => {
    const cell = M + fw * i,
      left = cell + (i ? 20 : 0);
    if (i) P(g, cell, fy + 19, 1, 90, rule);
    fit(g, k, left, fy + 41, 20, 17, mono, muted, fw - 36, 500);
    fit(g, v, left, fy + 99, sq ? 37 : 45, 21, display, ink, fw - 36);
  });
  P(g, M, 982, W - 2 * M, 1, rule);
  fit(g, card.source, M, 1032, 20, 17, mono, ink, W * 0.61 - M, 500);
  g.textAlign = 'right';
  fit(g, card.fingerprint, W - M, 1032, 19, 17, mono, muted, W * 0.36, 500);
  g.textAlign = 'left';
  const blob = await new Promise<Blob>((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(Error('Image export failed.'))), 'image/png'),
  );
  return blob;
}
export async function saveCard(card: Card, shape: CardShape = 'landscape') {
  const blob = await renderCard(card, shape);
  download(card.filename + (shape === 'square' ? '-2160' : '-3840') + '.png', blob);
}
export function previewCard(card: Card, initial: CardShape, onClose?: () => void) {
  const dialog = document.createElement('dialog');
  dialog.className = 'export-dialog';
  dialog.setAttribute('aria-labelledby', 'export-card-title');
  const previous = document.activeElement;
  dialog.innerHTML = `<header class="dialog-head"><h2 id="export-card-title">Export card</h2><button class="icon-btn" data-x-close aria-label="Close export preview">${icon('close')}</button></header><div class="export-controls"><label>Format <select data-x-shape><option value="square">Square · 2160 × 2160</option><option value="landscape">Landscape · 3840 × 2160</option></select></label><button class="btn" data-x-print disabled>Print / PDF</button><button class="primary-btn" data-x-save disabled>Save PNG ${icon('download', 16)}</button></div><p class="export-state" role="status"></p><div class="export-proof"><img alt="${esc(card.title + ' export card. ' + card.readingLabel + ' ' + card.reading + ' ' + card.unit)}"></div>`;
  document.body.append(dialog);
  const field = dialog.querySelector<HTMLSelectElement>('[data-x-shape]')!,
    save = dialog.querySelector<HTMLButtonElement>('[data-x-save]')!,
    im = dialog.querySelector('img')!,
    state = dialog.querySelector<HTMLElement>('[role=status]')!;
  let blob: Blob | undefined,
    url = '',
    ticket = 0;
  const refresh = async () => {
    const own = ++ticket;
    blob = undefined;
    document.body.dataset.cardPrint = field.value;
    printButton.disabled = true;
    save.disabled = true;
    im.removeAttribute('src');
    state.textContent = 'Preparing image…';
    try {
      const result = await renderCard(card, field.value === 'square' ? 'square' : 'landscape');
      if (own !== ticket || !dialog.open) return;
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(result);
      im.src = url;
      await im.decode();
      if (own !== ticket || !dialog.open) return;
      blob = result;
      printButton.disabled = false;
      save.disabled = false;
      state.textContent = '';
    } catch (e) {
      if (own === ticket && dialog.open)
        state.textContent = e instanceof Error ? e.message : 'The image could not be prepared.';
    }
  };
  const printButton = dialog.querySelector<HTMLButtonElement>('[data-x-print]')!;
  printButton.addEventListener('click', () => {
    if (blob) window.print();
  });
  field.value = initial;
  field.addEventListener('change', () => void refresh());
  dialog.querySelector('[data-x-close]')!.addEventListener('click', () => dialog.close());
  save.addEventListener('click', () => {
    if (blob) download(card.filename + (field.value === 'square' ? '-2160' : '-3840') + '.png', blob);
  });
  dialog.addEventListener(
    'close',
    () => {
      ticket++;
      if (url) URL.revokeObjectURL(url);
      dialog.remove();
      delete document.body.dataset.cardPrint;
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
      onClose?.();
    },
    { once: true },
  );
  dialog.showModal();
  void refresh();
  return dialog;
}
