import DecimalJS from 'decimal.js';
import { Decimal } from './core';

export type Values = Record<string, string>;
export type Group =
  | 'Desk'
  | 'Price'
  | 'Time'
  | 'Price × Time'
  | 'Structure'
  | 'Confluence'
  | 'Evidence'
  | 'Archive';
export type Cell = string | number | DecimalJS;
export interface Field {
  key: string;
  label: string;
  default: string;
  type?: 'text' | 'number' | 'date' | 'textarea';
  options?: string[];
  optional?: boolean;
}
export interface CatalogBar {
  time?: string;
  timestamp?: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume?: string;
}
export interface CatalogContext {
  bars?: CatalogBar[];
  datasetId?: string;
  zone?: string;
  symbol?: string;
  unit?: string;
  timeframe?: string;
  source?: string;
}
export interface CatalogResult {
  columns: string[];
  rows: string[][];
  rawRows: string[][];
  steps: string[];
  details?: Record<string, string[][]>;
  metadata?: Record<string, string | number | string[] | null>;
}
export interface Method {
  id: string;
  name: string;
  group: Group;
  description: string;
  fields: Field[];
  origin: string;
  formula: string;
  version: string;
  aliases: string[];
  source: string;
  author: string;
  evidence: string;
}
export interface Entry extends Method {
  run: (v: Values, context: CatalogContext) => CatalogResult;
}
export class CatalogError extends Error {
  constructor(
    public field: string,
    message: string,
  ) {
    super(message);
    this.name = 'CatalogError';
  }
}
export const house = 'CYPHR house';
export const modern = 'Gann-derived (modern)';
export const math = 'Mathematical construction';
export const author = 'CYPHR Labs · GRATICULE';
export function numberField(key: string, label: string, initial: string): Field {
  return { key, label, default: initial, type: 'number' };
}
export function choice(key: string, label: string, options: string[], initial = options[0]): Field {
  return { key, label, default: initial, options };
}
export function textField(
  key: string,
  label: string,
  initial: string,
  type: Field['type'] = 'text',
  optional = false,
): Field {
  return { key, label, default: initial, type, optional };
}
export const price = numberField('price', 'Anchor price · points', '23450');
export const low = numberField('low', 'Low · points', '23000');
export const high = numberField('high', 'High · points', '25000');
export const unit = numberField('u', 'Scale · points/bar', '2.5');
export const multiplier = numberField('m', 'Root multiplier', '1');
export const quote = numberField('q', 'Quote scale · points', '1');
export const tick = numberField('tick', 'Tick · points', '0.05');
export const angle = numberField('angle', 'Signed angle · degrees', '90');
export const bars = numberField('bars', 'Elapsed bars', '24');
export const timeframe = choice(
  'timeframe',
  'Ladder timeframe',
  ['1H', '4H', '1D', '1W', '1M'],
  '1D',
);
export const tol = (value: string) => numberField('tolerance', 'Tolerance · %', value);
export const date = textField('date', 'Anchor date', '2026-10-02', 'date');
export const date2 = textField('date2', 'Second date', '2026-11-01', 'date');
export const policy = choice('policy', 'Root domain policy', ['declared domain', 'v18.2 replay']);
export function strNumber(raw: string, key: string): DecimalJS {
  if (typeof raw !== 'string' || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw.trim()))
    throw new CatalogError(key, 'Enter a finite decimal number.');
  const d = new Decimal(raw.trim());
  if (!d.isFinite()) throw new CatalogError(key, 'Enter a finite decimal number.');
  return d;
}
export function num(
  v: Values,
  key: string,
  domain: 'any' | 'positive' | 'nonnegative' = 'any',
): DecimalJS {
  const d = strNumber(v[key], key);
  if (domain === 'positive' && !d.gt(0))
    throw new CatalogError(key, 'Enter a value greater than zero.');
  if (domain === 'nonnegative' && d.lt(0))
    throw new CatalogError(key, 'Enter zero or a positive value.');
  return d;
}
export function integer(v: Values, key: string, min: number, max: number): number {
  const n = num(v, key);
  if (!n.isInteger() || n.lt(min) || n.gt(max))
    throw new CatalogError(key, 'Enter a whole number from ' + min + ' to ' + max + '.');
  return n.toNumber();
}
export function bounds(v: Values) {
  const lo = num(v, 'low'),
    hi = num(v, 'high');
  if (!hi.gt(lo)) throw new CatalogError('high', 'High must be greater than low.');
  return { lo, hi, range: hi.minus(lo) };
}
export function display(value: DecimalJS): string {
  if (value.e > 1000 || value.e < -38) return value.toExponential();
  const places = value.isZero() || value.abs().gte('0.01') ? 2 : Math.max(2, -value.e + 2);
  return value.toFixed(places, Decimal.ROUND_HALF_EVEN);
}
/** In a market study two-decimal presentation can hide distinct FX quotes. Keep eight significant digits. */
export function marketRows(result:CatalogResult) {
  return result.rows.map((row,i)=>row.map((shown,j)=>{
    const raw=result.rawRows[i]?.[j];
    if(!raw || raw===shown || !/^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(raw) ||
       !/^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(shown))return shown;
    const value=new Decimal(raw);
    return value.eq(shown)?shown:value.toSignificantDigits(8).toString();
  }));
}
export function table(
  columns: string[],
  rows: Cell[][],
  steps: string[],
  extra: Partial<CatalogResult> = {},
): CatalogResult {
  return {
    columns,
    rows: rows.map((row) => row.map((x) => (Decimal.isDecimal(x) ? display(x) : String(x)))),
    rawRows: rows.map((row) => row.map((x) => (Decimal.isDecimal(x) ? x.toString() : String(x)))),
    steps,
    ...extra,
  };
}
export function define(
  id: string,
  name: string,
  group: Group,
  origin: string,
  description: string,
  formula: string,
  fields: Field[],
  run: Entry['run'],
  aliases: string[] = [],
  source = 'GRATICULE v1 · declared convention',
): Entry {
  return {
    id,
    name,
    group,
    description,
    formula,
    fields,
    aliases,
    origin,
    source,
    version: '1.0.0',
    author,
    evidence: 'Unassessed',
    run,
  };
}
export const here = (f: string) => 'ATELIER v18.2 · index.html · ' + f;
export function seq(start: number, end: number): number[] {
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}
export function series(v: Values, key: string, minLength: number): DecimalJS[] {
  const tokens = v[key]
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean);
  if (tokens.length < minLength)
    throw new CatalogError(key, 'Enter at least ' + minLength + ' values.');
  return tokens.map((token) => strNumber(token, key));
}
