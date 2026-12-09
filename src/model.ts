import {
  Decimal,
  ENGINE_VERSION,
  FieldError,
  ORIENTATION,
  format,
  numberFields,
  ordinate,
  positive,
  rotation,
} from './core';
import { calculate, defaultsFor, getMethod } from './catalog';
import { marketRows, type CatalogResult } from './catalog-types';
import type { Dataset } from './data';
import type { Study } from './store';
import { angleText } from './html';
export const disclaimer = 'Decision support only.';
export const build = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'source';
export type Params = Record<string, string>;
export interface Snapshot {
  methodId: string;
  name: string;
  version: string;
  origin: string;
  formula: string;
  units: string;
  inputs: Params;
  status: 'ok' | 'outside-domain';
  reading: string;
  raw: string | null;
  tickSnapped: string | null;
  columns: string[];
  rows: string[][];
  rawRows: string[][];
  steps: string[];
  neighbors: { value: string; angle: string }[];
  details?: Record<string, string[][]>;
  metadata?: CatalogResult['metadata'];
}
export function values(study: Study, id = study.method): Params {
  const base = defaultsFor(id);
  for (const f of getMethod(id)?.fields ?? [])
    if (f.key in study.fields) base[f.key] = study.fields[f.key];
  const result = { ...base, ...study.forms[id] };
  if (id === 'rotation' || id === 'fan') {
    result.tick = study.fields.tick;
    result.places = study.fields.places;
  }
  if (id === 'fan') result.direction = study.fanSign === 1 ? 'up' : 'down';
  return result;
}
export function snapshot(study: Study, dataset?: Dataset, calculated?: CatalogResult): Snapshot {
  const id = study.method,
    spec = getMethod(id);
  if (!spec) throw new FieldError('method', 'Choose a registered method.');
  const v = values(study);
  const places = Number(study.fields.places || 2);
  const base = {
    methodId: id,
    name: spec.name,
    version: spec.version,
    origin: spec.origin,
    formula: spec.formula,
    inputs: v,
    units: dataset?.unit || 'points',
    neighbors: [] as Snapshot['neighbors'],
  };
  if (id === 'rotation') {
    const calc = (a: string) => rotation(v.price, a, v.q, v.m, v.tick, places);
    const levels = [-45, -22.5, 0, 22.5, 45].map((delta) => {
      const angle = new Decimal(v.angle).plus(delta).toString();
      return { angle, output: calc(angle) };
    });
    const r = levels[2].output;
    const neighbors = levels.map(({ angle, output }) => ({
      angle,
      value: output.display ?? 'Outside root domain',
    }));
    return {
      ...base,
      status: r.status,
      reading: r.display ?? 'Outside root domain',
      raw: r.raw,
      tickSnapped: r.tickSnapped,
      neighbors,
      columns: ['Rotation', 'Constructed level', 'Raw level', 'Nearest tick'],
      rows: levels.map(({ angle, output }) => [
        angleText(angle),
        output.display ?? 'Outside root domain',
        output.raw ?? 'N/A',
        output.tickSnapped ?? 'N/A',
      ]),
      rawRows: levels.map(({ angle, output }) => [angle, output.raw ?? 'outside-domain']),
      steps: [
        `Divide the anchor ${v.price} by quote scale ${v.q}. Take its square root: ${r.baseRoot}.`,
        `Multiply ${v.m} by ${v.angle}° / 180° to get the signed root displacement ${r.shift}.`,
        `Add the displacement to the base root: ${r.root}.`,
        r.status === 'ok'
          ? `Square the displaced root and multiply by ${v.q}. The raw level is ${r.raw}.`
          : 'The displaced root is negative. This angle lies outside the declared root domain.',
        r.status === 'ok'
          ? `Half-even rounding to ${places} decimal places gives ${r.display}. The nearest ${v.tick} tick is ${r.tickSnapped}.`
          : 'The zero root is included in this convention.',
      ],
    };
  }
  if (id === 'fan') {
    positive(v.price, 'price');
    const ratios = [
      ['1', '2'],
      ['1', '1'],
      ['2', '1'],
    ];
    const out = ratios.map(([a, t]) =>
      numberFields(ordinate(v.price, v.u, v.bars, a, t, study.fanSign), v.tick, places),
    );
    return {
      ...base,
      status: 'ok',
      reading: out[1].display,
      raw: out[1].raw,
      tickSnapped: out[1].tickSnapped,
      columns: [
        'Price × time',
        'Elapsed bars',
        'Scale (' + base.units + '/bar)',
        'Ordinate',
        'Raw ordinate',
      ],
      rows: ratios.map(([a, t], i) => [a + '×' + t, v.bars, v.u, out[i].display, out[i].raw]),
      rawRows: ratios.map(([a, t], i) => [a, t, v.bars, out[i].raw]),
      steps: [
        `Use anchor ${v.price} at bar zero and a linear price scale.`,
        `At bar ${v.bars}, multiply ${v.u} ${base.units}/bar by the elapsed bars and the price:time ratio.`,
        `For the 1×1 line, ${v.price} ${study.fanSign === 1 ? '+' : '−'} ${v.u} × ${v.bars} × (1/1) = ${out[1].raw} ${base.units}.`,
        `The displayed ordinate is ${out[1].display}. The camera changes only the drawing coordinates.`,
      ],
    };
  }
  const result =
    calculated ??
    calculate(id, v, {
      bars: dataset?.bars,
      datasetId: dataset?.id,
      symbol: dataset?.symbol,
      zone: dataset?.timezone,
      unit: dataset?.unit,
      source: dataset?.source,
      timeframe: dataset?.timeframe,
    });
  return {
    ...base,
    status: 'ok',
    reading: result.rows.length + ' rows',
    raw: null,
    tickSnapped: null,
    ...result,
    rows: dataset?.source==='market' ? marketRows(result) : result.rows,
    units:
      id === 'relative-strength'
        ? 'indexed price and percentage points'
        : String(result.metadata?.priceUnit ?? result.metadata?.unit ?? base.units),
    columns: result.metadata?.dataOrigin
      ? result.columns
      : result.columns.map((label) => label.replace(/\bpoints\b/gi, () => base.units)),
  };
}
function hasCalendar(s: Snapshot) {
  return 'calendar' in s.inputs || 'basis' in s.inputs || 'date' in s.inputs;
}
export function reproduction(study: Study, s: Snapshot, dataset?: Dataset) {
  const v = s.inputs;
  const scoped = s.metadata?.dataOrigin !== undefined;
  const used = !scoped || s.metadata?.datasetId === dataset?.id ? dataset : undefined;
  const timing = s.methodId === 'fan' || hasCalendar(s) || scoped;
  const priceOnly = !timing;
  return {
    methodId: s.methodId,
    methodVersion: s.version,
    origin: s.origin,
    implementation: 'CYPHR Labs · GRATICULE',
    engineVersion: ENGINE_VERSION,
    buildHash: build,
    instrument: study.name,
    ...(study.marketRecord ? { originalMarketSelection: study.marketRecord } : {}),
    symbol: used?.symbol ?? (scoped ? (s.metadata?.primary ?? s.metadata?.dataOrigin) : study.name),
    dataOrigin: s.metadata?.dataOrigin ?? study.source,
    attribute: used?.source ?? (scoped ? s.metadata?.dataOrigin : 'manual'),
    datasetId: scoped ? (s.metadata?.datasetId ?? null) : (used?.id ?? null),
    checksum: used?.checksum ?? null,
    ...(dataset && !used ? { contextDatasetId: dataset.id } : {}),
    adjustment: used?.adjustment ?? (scoped ? 'See method input record' : 'manual input'),
    timeframe: timing ? (used?.timeframe ?? null) : null,
    anchorPrice: v.price ?? null,
    anchorTimestamp:
      priceOnly || (scoped && !v.price) ? null : (v.date ?? used?.bars[0]?.timestamp ?? null),
    zone: priceOnly ? null : (s.metadata?.zone ?? used?.timezone ?? (scoped ? null : 'UTC')),
    pivotConfirmation: s.metadata?.knownAt ?? null,
    quoteScale: v.q ?? null,
    pricePerBar: v.u ?? null,
    angle: s.methodId === 'rotation' ? v.angle : null,
    orientation: s.methodId === 'rotation' ? ORIENTATION : null,
    calendarId: hasCalendar(s) ? (v.calendar ?? v.basis ?? 'civil') : null,
    calendarVersion: hasCalendar(s) ? (v.calendarVersion ?? '1') : null,
    tolerance: v.tolerance ?? null,
    units: s.units,
    rounding: 'half-even',
    displayPlaces: study.fields.places,
    tick: v.tick ?? null,
    ...(s.metadata?.dataOrigin ? { methodRecord: s.metadata } : {}),
    domain: s.status,
    raw: s.raw,
    display: s.reading,
    tickSnapped: s.tickSnapped,
    disclaimer,
  };
}
export function valuePairs(study: Study, s: Snapshot, dataset?: Dataset): string[][] {
  const r = reproduction(study, s, dataset);
  return Object.entries(r).map(([k, v]) => [
    k,
    v == null ? 'N/A' : typeof v === 'object' ? JSON.stringify(v) : String(v),
  ]);
}
export function scaleOptions(price: string, u: string, bars: string, sign: 1 | -1) {
  return ['0.5', '1', '2'].map((k) => {
    const scale = new Decimal(u).times(k).toString();
    return [k + '×', scale, format(ordinate(price, scale, bars, '1', '1', sign))];
  });
}
