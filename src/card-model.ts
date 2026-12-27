import type { Bar } from './data';

type Field = [string, string];
export type CardShape = 'landscape' | 'square' | 'portrait';
export interface Card {
  method?: string;
  highlight?: number;
  filename: string;
  title: string;
  series: string;
  subtitle: string;
  reading: string;
  readingLabel: string;
  unit: string;
  chartTitle: string;
  tableTitle?: string;
  plot?: string;
  chart?: (width: number, height: number) => string;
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

export type CardOptions = {
  theme?: 'atelier' | 'noir';
  view?: 'table' | 'chart';
  page?: number;
  signature?: string;
};
export const hasFigure = (c: Card) => Boolean(c.chart || c.plot || c.diagram || c.candles);
export const hasRows = (c: Card) => Boolean(c.columns?.length && c.rows?.length);
// Balance pages so the last one is not a single, isolated row.
export function pageSize(c: Card, shape: CardShape) {
  const max = shape === 'square' ? 7 : 9;
  const rows = c.rows?.length || 1;
  return Math.ceil(rows / Math.ceil(rows / max));
}

// The underlying ledger stays intact for CSV and the reproduction report.
// Omit the raw duplicate instead of squeezing a 50-digit trace into one cell.
export function tableColumns(c: Card) {
  return (c.columns ?? [])
    .map((label, i) => ({ label, i }))
    .filter(
      ({ label }) =>
        !(c.method === 'rotation' && label === 'Raw level') &&
        !(c.method === 'fan' && label === 'Raw ordinate'),
    )
    .slice(0, 4);
}
export function pageIndex(c: Card, shape: CardShape, options: CardOptions) {
  const n = pageSize(c, shape);
  const page = options.page ?? Math.floor((c.highlight ?? 0) / n);
  return Math.max(0, Math.min(page, Math.ceil((c.rows?.length ?? 0) / n) - 1));
}
export function tableView(card: Card, options: CardOptions) {
  return (
    !hasFigure(card) ||
    (hasRows(card) && (options.view ?? (card.diagram ? 'chart' : 'table')) === 'table')
  );
}
