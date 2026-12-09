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
const paper = '#f7f5ea',
  ink = '#172324',
  muted = '#495955',
  rule = '#a8b1a8',
  blue = '#183e91',
  pale = '#e5ebf8',
  yellow = '#f0cf69';
const mono = '"IBM Plex Mono",monospace',
  sans = '"Inter",sans-serif',
  heavy = '"Bricolage Grotesque",sans-serif',
  condensed = '"Inter",sans-serif';
const P = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
) => {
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
  weight = family === heavy ? 760 : 500,
) {
  let size = max;
  ctx.font = `${weight} ${size}px ${family}`;
  const measured = ctx.measureText(str).width;
  if (measured > width) size = Math.max(min, Math.floor((size * width) / measured));
  text(ctx, str, x, y, `${weight} ${size}px ${family}`, color, width);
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
    text(
      g,
      (top - ((top - bottom) * i) / 3).toFixed(set.digits),
      right + 9,
      yy + 5,
      '17px ' + mono,
      muted,
      118,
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
      width = Math.max(2, step * 0.58);
    P(
      g,
      xx - 1,
      cy(Number(row.high)),
      2,
      Math.max(2, cy(Number(row.low)) - cy(Number(row.high))),
      ink,
    );
    g.fillStyle = yc > yo ? ink : paper;
    g.strokeStyle = ink;
    g.lineWidth = 1.8;
    const upper = Math.min(yo, yc),
      bh = Math.max(2, Math.abs(yo - yc));
    g.fillRect(xx - width / 2, upper, width, bh);
    g.strokeRect(xx - width / 2, upper, width, bh);
  });
  if (set.scale !== null && set.known !== null) {
    const start = Math.max(0, set.known - from);
    const ordinate = (i: number) => set.price + (from + i - set.anchor) * set.sign * set.scale!;
    g.beginPath();
    g.moveTo(cx(start), cy(ordinate(start)));
    g.lineTo(cx(last), cy(ordinate(last)));
    g.lineWidth = 3.5;
    g.strokeStyle = blue;
    g.stroke();
  }
  if (set.anchor >= from) {
    g.beginPath();
    g.arc(cx(set.anchor - from), cy(set.price), 6.5, 0, Math.PI * 2);
    g.fillStyle = yellow;
    g.fill();
    g.lineWidth = 2.3;
    g.strokeStyle = ink;
    g.stroke();
  }
  g.restore();
  const time = (s: string) => s.slice(5, 10) + ' ' + s.slice(11, 16);
  text(g, time(shown[0].timestamp), x, floor + 26, '18px ' + mono, muted, 200);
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
  g.strokeStyle = blue;
  g.lineWidth = 4;
  g.beginPath();
  levels.forEach((_, i) => {
    if (i) g.lineTo(xx(i), yy(i));
    else g.moveTo(xx(i), yy(i));
  });
  g.stroke();
  g.textAlign = 'center';
  labels.forEach((label, i) => {
    P(g, xx(i) - 6, yy(i) - 6, 12, 12, i === 2 || i === 4 ? ink : blue);
    if (i === 2 || i === 4) P(g, xx(i) - 4, yy(i) - 4, 8, 8, yellow);
    text(g, label, xx(i), floor + 30, '500 20px ' + mono, muted, 140);
  });
  g.textAlign = 'left';
}
function drawTable(
  g: CanvasRenderingContext2D,
  c: Card,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const cols = Math.min(3, c.columns?.length ?? 0);
  if (!cols || !c.rows?.length) {
    text(g, 'No eligible results at this cutoff', x, y + 40, '26px ' + sans, muted, w);
    return;
  }
  const proportions = cols === 3 ? [0.43, 0.3, 0.27] : cols === 2 ? [0.55, 0.45] : [1];
  const n = Math.min(h < 380 ? 4 : 6, c.rows.length);
  const rh = Math.min(64, (h - 50) / (n + 0.15));
  let xx = x;
  for (let i = 0; i < cols; i++) {
    const width = w * proportions[i];
    text(g, c.columns![i], xx, y + 24, '500 19px ' + mono, muted, width - 14);
    xx += width;
  }
  for (let j = 0; j < n; j++) {
    const yy = y + 39 + j * rh;
    P(g, x, yy, w, 1, rule);
    xx = x;
    for (let i = 0; i < cols; i++) {
      const width = w * proportions[i];
      text(g, String(c.rows[j][i] ?? ''), xx, yy + rh * 0.67, '500 26px ' + sans, ink, width - 14);
      xx += width;
    }
  }
}

export async function renderCard(card: Card, shape: CardShape) {
  await Promise.allSettled([
    document.fonts.load('760 36px ' + heavy),
    document.fonts.load('700 60px ' + condensed),
    document.fonts.load('500 20px ' + mono),
    document.fonts.load('500 24px ' + sans),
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
  P(g, 0, 0, W, 86, ink);
  const emblem = await img(brandImage).catch(() => null);
  if (emblem) g.drawImage(emblem, M, 12, 100, 60);
  text(g, 'CYPHR', M + 116, 54, '760 32px ' + heavy, paper, 165);
  text(g, 'GRATICULE', M + 284, 53, '500 21px ' + mono, '#d2d8cd', 180);
  g.textAlign = 'right';
  text(g, card.series.toUpperCase(), W - M, 51, '500 19px ' + mono, yellow, W * 0.43);
  g.textAlign = 'left';
  text(g, card.subtitle, M, 135, '500 23px ' + mono, blue, W - 2 * M);
  fit(g, card.title, M, sq ? 229 : 252, sq ? 84 : 112, 40, heavy, ink, W - 2 * M);
  const upper = sq ? 258 : 285,
    plotW = sq ? W - 2 * M : 1168,
    plotH = sq ? 348 : 503,
    plotX = M,
    plotY = upper;
  P(g, plotX, plotY, plotW, 2, ink);
  text(g, card.chartTitle, plotX, plotY + 34, '600 23px ' + sans, ink, plotW);
  if (card.candles) candles(g, card.candles, plotX + 4, plotY + 60, plotW - 5, plotH - 61);
  else if (card.diagram === 'pivot-rule') pivotDiagram(g, plotX, plotY + 50, plotW, plotH - 58);
  else if (card.plot) {
    const url = URL.createObjectURL(new Blob([card.plot], { type: 'image/svg+xml;charset=utf-8' }));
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
  const bx = sq ? M : M + plotW + 34,
    by = sq ? 638 : upper,
    bw = W - M - bx,
    bh = sq ? 172 : plotH;
  P(g, bx, by, bw, bh, blue);
  P(g, bx, by, 10, bh, yellow);
  const inside = bx + (sq ? 29 : 38);
  text(
    g,
    card.readingLabel.toUpperCase(),
    inside,
    by + (sq ? 37 : 59),
    '500 21px ' + mono,
    yellow,
    bw - 68,
  );
  fit(
    g,
    card.reading,
    inside,
    by + (sq ? 118 : 225),
    sq ? 85 : 116,
    40,
    condensed,
    '#fffbee',
    bw - 70,
    700,
  );
  text(g, card.unit, inside, by + (sq ? 150 : 276), '500 23px ' + sans, pale, bw - 70);
  if (!sq) {
    P(g, inside, by + 336, bw - 78, 1, '#7992b9');
    text(g, card.detail[0].toUpperCase(), inside, by + 379, '500 18px ' + mono, yellow, bw - 78);
    fit(g, card.detail[1], inside, by + 431, 32, 23, sans, paper, bw - 78, 500);
  }
  const fy = sq ? 850 : 844,
    facts = card.facts.slice(0, 3),
    fw = (W - 2 * M) / Math.max(1, facts.length);
  P(g, M, fy, W - 2 * M, 2, ink);
  facts.forEach(([k, v], i) => {
    const cell = M + fw * i,
      left = cell + (i ? 16 : 0);
    if (i) P(g, cell, fy, 1, 102, rule);
    text(g, k.toUpperCase(), left, fy + 32, '500 18px ' + mono, muted, fw - 30);
    fit(g, v, left, fy + 82, sq ? 37 : 45, 21, condensed, ink, fw - 26, 700);
  });
  P(g, M, 982, W - 2 * M, 1, rule);
  text(g, card.source, M, 1022, '500 20px ' + sans, ink, W * 0.61 - M);
  g.textAlign = 'right';
  text(g, card.fingerprint, W - M, 1022, '500 17px ' + mono, muted, W * 0.38);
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
    if (blob)
      download(card.filename + (field.value === 'square' ? '-2160' : '-3840') + '.png', blob);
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
