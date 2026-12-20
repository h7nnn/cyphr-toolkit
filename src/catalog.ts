import { symbols } from './symbols';
import {
  type CatalogContext,
  type CatalogResult,
  type Entry,
  type Method,
  type Values,
  CatalogError,
  define,
  house,
  table,
} from './catalog-types';
import { priceMethods } from './catalog-prices';
import { timeMethods, supplyCustomFields } from './catalog-time';
import { combinedMethods } from './catalog-combined';
import { seasonalExtremes } from './seasonal-extremes';
import { atlasPriceMethods } from './atlas-price-methods';
import { atlasTapeMethods } from './atlas-tape-methods';
import { structureMethods } from './catalog-structure';

export type { CatalogContext, CatalogResult, Field, Group, Method, Values } from './catalog-types';
export { CatalogError } from './catalog-types';
export { cluster } from './catalog-combined';
export const workspaceGroups = [
  'Price',
  'Time',
  'Price × Time',
  'Structure',
  'Confluence',
  'Evidence',
] as const;
const desk: Entry[] = [
  define(
    'home',
    'Overview',
    'Desk',
    house,
    'Open a saved study or choose an instrument.',
    'Study and watchlist navigation.',
    [],
    () =>
      table(
        ['Desk', 'Destination'],
        [
          ['Workspace', 'Square of Nine'],
          ['Research', 'Evidence'],
          ['Print', 'Plate'],
        ],
        ['Open a study to inspect its inputs and provenance.'],
      ),
    ['overview'],
  ),
  define(
    'instructions',
    'Sourcebook',
    'Desk',
    house,
    'Inspect a convention, its lineage and a worked case.',
    'Search registered method records.',
    [],
    () =>
      table(
        ['Record', 'Available material'],
        [
          ['Construction', 'Formula, inputs and convention'],
          ['Attribution', 'Edition or artifact locator'],
          ['Evidence', 'Study-specific event ledger'],
        ],
        ['Open a method to inspect its source locator.'],
      ),
    ['sourcebook', 'manual'],
  ),
  define(
    'numerology',
    'Numerology',
    'Archive',
    house,
    'Explore two traditional A–Z letter maps with Core Seven 07.',
    'Add the mapped values, then sum digits until one digit, 11, 22 or 33.',
    [{ key: 'name', label: 'Name or ticker', type: 'text', default: 'BTC' }],
    (v) => {
      if (v.name.length>64 || !/[A-Za-z]/.test(v.name))
        throw new CatalogError('name', 'Enter a name with letters A–Z, up to 64 characters.');
      const { py, ch } = symbols(v.name);
      return table(
        ['System', 'Total', 'Reduction', 'Root'],
        [
          ['Pythagorean', py.chain[0], py.chain.join(' → '), py.root],
          ['Chaldean', ch.chain[0], ch.chain.join(' → '), ch.root],
        ],
        ['Symbolic only. Excluded from market tests, confluence and price alerts.'],
      );
    },
    [],
  ),
];
// Readers can find a construction by its current label, its archive title, or its stable ID.
const displayNames: Record<string,string> = {
  golden:'Opening price levels', vibration:'Root rotation table', sq9:'Square-root steps', angles:'Price ratio table',
  'scale-lens':'Price scale comparison', extremes:'High and low divisions', 'square-grid':'Price and time grid',
  doctrine:'Root-step comparison', reversal:'Cycle date overlaps', mass:'Cycle count density', qt:'Quarter-cycle dates',
  cyc:'Cycle anniversaries', dz:'Cycle date windows', em:'Cycle fractions', bt:'Price and date projections',
  backtest:'Level touch check', conf:'Levels near price', heat:'Price clusters', overbalance:'Swing overbalance',
  lm:'Level deviation', 'ohlc-swing':'High and low swings', 'prior-extreme-retests':'High and low retests',
  'campaign-comparison':'Price move comparison', 'close-balance':'Closing streaks', 'seasonal-extremes':'Seasonal highs and lows',
};
const entries = [
  ...priceMethods,
  ...timeMethods,
  ...combinedMethods,
  ...structureMethods,
  ...atlasPriceMethods,
  ...atlasTapeMethods,
  seasonalExtremes,
  ...desk,
].map((method) => ({
  ...method,
  name: displayNames[method.id] ?? method.name,
  aliases: displayNames[method.id] ? [...new Set([method.name, ...method.aliases])] : method.aliases,
  fields: supplyCustomFields(method.fields),
}));
const byId = new Map(entries.map((m) => [m.id, m]));
const aliases = new Map<string, string>();
for (const m of entries)
  for (const label of [m.id, m.name, ...m.aliases]) aliases.set(label.trim().toLowerCase(), m.id);
export const methods: Method[] = entries.map(({ run: _run, ...m }) => m);
const publicById = new Map(methods.map((m) => [m.id, m]));
export function getMethod(id: string): Method | undefined {
  return publicById.get(id) ?? publicById.get(aliases.get(id.toLowerCase()) ?? '');
}
export const legacyIds = [
  'home',
  'golden',
  'vibration',
  'reversal',
  'sq9',
  'angles',
  'fanbox',
  'numerology',
  'pts',
  'hex',
  'wheel',
  'conf',
  'sq12',
  'perm',
  'bt',
  'grid',
  'range',
  'pst',
  'mass',
  'qt',
  'swing',
  'tpe',
  'half',
  'sq5',
  'oct',
  'cyc',
  'dz',
  'sync',
  'em',
  'sqr',
  'lm',
  'heat',
  'alert',
  'backtest',
  'sq144',
  'fibtime',
  'instructions',
] as const;
export function resolveLegacy(
  id: string,
  origin: 'panel' | 'history' = 'panel',
  hint = '',
): string | null {
  const norm = id
    .trim()
    .toLowerCase()
    .replace(/^#?\/?(?:pg-)?/, '');
  if (norm === 'backtest' && origin === 'history') {
    const projection = /\b(?:anchor\s*=|replay points?\b|projection ledger\b)/i.test(hint);
    const touch = /\bO\s*=|\b(?:\d+\s*\/\s*6|node results|touch(?:ed| audit))\b/i.test(hint);
    if (projection === touch) return null;
    return projection ? 'bt' : 'backtest';
  }
  return aliases.get(norm) ?? null;
}
export function defaultsFor(id: string): Values {
  const m = getMethod(id);
  if (!m) throw new CatalogError('method', 'Unknown study method.');
  return Object.fromEntries(m.fields.map((f) => [f.key, f.default]));
}
export function calculate(
  id: string,
  values: Values = {},
  context: CatalogContext = {},
): CatalogResult {
  const known = getMethod(id),
    m = known && byId.get(known.id);
  if (!m) throw new CatalogError('method', 'Unknown study method.');
  const v = { ...defaultsFor(m.id), ...values };
  for (const f of m.fields) {
    if (f.options && !f.options.includes(v[f.key]))
      throw new CatalogError(f.key, 'Select a listed ' + f.label.toLowerCase() + '.');
    if (typeof v[f.key] !== 'string')
      throw new CatalogError(f.key, 'Enter a text or decimal value.');
  }
  const r = m.run(v, context);
  return {
    ...r,
    metadata: {
      methodId: m.id,
      version: m.version,
      origin: m.origin,
      source: m.source,
      ...r.metadata,
    },
  };
}
