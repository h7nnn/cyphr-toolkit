import { byPair, intervals, type Market } from './live-feed';
import { readChoice, type AnchorOptions } from './anchor-choice';
export const setupSchema = 'cyphr.market-setup/1';
export const ruleVersion = 'confirmed-close/2.4',
  previousRule = 'confirmed-close/2.2';
export function makeSetup(minutes: number, cutoff: number, options: AnchorOptions = {}) {
  const manual = options.manual && options.manual.chosenAt <= cutoff ? options.manual : undefined;
  return {
    schema: setupSchema,
    engine: options.legacy ? previousRule : ruleVersion,
    pair: 'XAUUSD',
    minutes,
    cutoff,
    ...(manual ? { manual } : {}),
  };
}
export function checkedSetup(v: Record<string, unknown>, now = Date.now()) {
  if (
    v.schema !== setupSchema ||
    (v.engine !== ruleVersion && v.engine !== previousRule) ||
    v.pair !== 'XAUUSD' ||
    typeof v.minutes !== 'number' ||
    !intervals.some((n) => n === v.minutes) ||
    typeof v.cutoff !== 'number' ||
    !Number.isSafeInteger(v.cutoff) ||
    v.cutoff < 946684800 ||
    v.cutoff > Math.floor(now / 1000) ||
    v.cutoff % 60 !== 0
  )
    throw Error('This market setup has an unsupported instrument, rule or UTC cutoff.');
  const manual = readChoice(v.manual, v.minutes, v.cutoff);
  if (v.manual !== undefined && !manual)
    throw Error('This anchor has an invalid candle or selection cutoff.');
  return makeSetup(v.minutes, v.cutoff, {
    legacy: v.engine === previousRule ? true : undefined,
    manual,
  });
}
export const goldViews = ['intelligence', 'methods', 'workspace', 'evidence', 'plate'] as const;
export type GoldView = (typeof goldViews)[number];
export const isGoldView = (v: string | null): v is GoldView => goldViews.some((item) => item === v);
export function setupHash(
  minutes: number,
  cutoff?: number,
  pair = 'XAUUSD',
  view?: GoldView,
  method?: string,
  options: AnchorOptions = {},
) {
  const c = options.manual;
  return (
    '#/live?pair=' +
    encodeURIComponent(pair) +
    '&tf=' +
    minutes +
    (options.legacy ? '&rule=2.2' : cutoff === undefined ? '' : '&rule=2.4') +
    (c && (cutoff === undefined || c.chosenAt <= cutoff)
      ? '&anchor=' + [c.time, c.field, c.sign, c.chosenAt].join('.')
      : '') +
    (cutoff === undefined ? '' : '&at=' + cutoff) +
    (view ? '&view=' + view : '') +
    (view === 'workspace' && method ? '&method=' + encodeURIComponent(method) : '')
  );
}
export function parseSelection(
  hash: string,
):
  | ({
      m: Market;
      minutes: number;
      cutoff?: number;
      view?: GoldView;
      method?: string;
      blind?: number;
    } & AnchorOptions)
  | undefined {
  const [path, query] = hash.split('?');
  if (path !== '#/live' || !query) return;
  const params = new URLSearchParams(query),
    m = byPair(params.get('pair') ?? ''),
    minutes = Number(params.get('tf') ?? '15');
  if (!m || !intervals.some((n) => n === minutes))
    throw Error('This market link has an unknown pair or interval.');
  const raw = params.get('view'),
    method = params.get('method'),
    rule = params.get('rule');
  if (
    (raw !== null && (m.venue !== 'Deriv' || !isGoldView(raw))) ||
    (method !== null && (raw !== 'workspace' || !/^[a-z0-9-]{1,64}$/.test(method)))
  )
    throw Error('Unknown market view.');
  if (rule !== null && !['2.2', '2.4'].includes(rule)) throw Error('Unknown market anchor rule.');
  let cutoff: number | undefined;
  if (params.has('at')) {
    if (m.venue !== 'Deriv' || !/^\d{9,10}$/.test(params.get('at') ?? ''))
      throw Error('Invalid replay link.');
    cutoff = checkedSetup(makeSetup(minutes, Number(params.get('at')))).cutoff;
  }
  const blind = params.has('blind') ? Number(params.get('blind')) : undefined;
  if (
    blind !== undefined &&
    (!cutoff ||
      !Number.isSafeInteger(blind) ||
      blind < 946684800 ||
      blind % (minutes * 60) ||
      blind >= cutoff)
  )
    throw Error('Invalid blind replay window.');
  const parts = params.get('anchor')?.split('.');
  const manual =
    parts?.length === 4
      ? readChoice(
          {
            time: Number(parts[0]),
            field: parts[1],
            sign: Number(parts[2]),
            chosenAt: Number(parts[3]),
          },
          minutes,
          cutoff,
        )
      : undefined;
  if (parts && !manual) throw Error('Invalid manual candle selection.');
  return {
    m,
    minutes,
    cutoff,
    ...(blind !== undefined ? { blind } : {}),
    ...(isGoldView(raw) ? { view: raw, ...(method ? { method } : {}) } : {}),
    ...(manual ? { manual } : {}),
    ...(rule === '2.2' || (rule === null && cutoff !== undefined) ? { legacy: true as const } : {}),
  };
}
