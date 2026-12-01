import { resolveLegacy } from './catalog';
import {
  normalizeLegacyBackup,
  type ArchiveHistory,
  type LegacyBackup,
  type LegacyPreferences,
} from './legacy-backup';
export {
  captureLegacy,
  hasLegacyData,
  type LegacyBackup,
  type LegacyPreferences,
} from './legacy-backup';

export interface LegacyHistory {
  id: string;
  methodId: string | null;
  alias: string;
  input: string;
  summary: string;
  timestamp: number | null;
  values: Record<string, string>;
  replayable: boolean;
  note: string;
}
export interface LegacyWatch {
  id: string;
  symbol: string;
  manualPrice: string | null;
  lastPrice: string | null;
  updatedAt: number | null;
  feedStatus: 'stale' | 'unavailable' | 'manual';
}
export interface LegacyImport {
  history: LegacyHistory[];
  watchlist: LegacyWatch[];
  preferences: LegacyPreferences;
  warnings: string[];
  counts: { history: number; watchlist: number; skipped: number };
  backup: LegacyBackup;
}

const dec = '[+-]?(?:(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d*)?|\\.\\d+)(?:[Ee][+-]?\\d+)?';
const wholePrice = new RegExp('^' + dec + '$');
const dates = /\b\d{4}-\d{2}-\d{2}\b/g;
const civilBasis = 'The record omits the historical count basis or roll policy.';
const partial = 'The archive saved a display summary with incomplete calculation inputs.';
const complete = 'Archived numerical inputs recovered.';
function numberAt(src: string, key: string): string | undefined {
  const m = new RegExp('(?:^|[\\s·])' + key + '\\s*=\\s*(' + dec + ')(?=$|[\\s·d])', 'i').exec(src);
  return m?.[1].replaceAll(',', '');
}
function validDate(s: string) {
  const d = new Date(s + 'T00:00:00Z');
  return Number.isFinite(+d) && d.toISOString().startsWith(s + 'T');
}
// Deterministic content-and-occurrence identifiers distinguish records even when
// multiple archive actions share the same millisecond. No prices appear in IDs.
function hash(s: string): string {
  let a = 14695981039346656037n,
    b = 7809847782465536322n;
  for (const ch of s) {
    const x = BigInt(ch.codePointAt(0)!);
    a = BigInt.asUintN(64, (a ^ x) * 1099511628211n);
    b = BigInt.asUintN(64, (b ^ (x + 7n)) * 14029467366897019727n);
  }
  return a.toString(36) + '-' + b.toString(36);
}
function historyInputs(h: ArchiveHistory, id: string | null) {
  const values: Record<string, string> = {};
  let note = partial;
  const set = (key: string, v: string | undefined) => {
    if (v !== undefined) values[key] = v;
  };
  const parse = (key: string, original: string) => set(key, numberAt(h.inp, original));
  const ds = [...h.inp.matchAll(dates)].map((m) => m[0]).filter(validDate);
  const first = ds[0],
    second = ds[1];
  const getRange = () => {
    parse('low', 'L');
    parse('high', 'H');
  };
  const getDate = () => set('date', first);
  function isComplete(...required: string[]) {
    if (required.every((k) => Object.hasOwn(values, k))) note = complete;
  }
  switch (id) {
    case 'golden': {
      parse('price', 'price');
      set('timeframe', /\b(1H|4H|1D|1W|1M)\b/.exec(h.inp)?.[1]);
      isComplete('price', 'timeframe');
      break;
    }
    case 'sq9':
    case 'angles':
    case 'hex':
    case 'grid':
      parse('price', 'price');
      if (id === 'hex' || id === 'grid') values.policy = 'v18.2 replay';
      isComplete('price');
      break;
    case 'sq5':
    case 'oct':
    case 'sqr':
      if (wholePrice.test(h.inp)) values.price = h.inp.replaceAll(',', '');
      if (id === 'sq5') values.policy = 'v18.2 replay';
      isComplete('price');
      break;
    case 'range':
      getRange();
      values.policy = 'v18.2 replay';
      isComplete('low', 'high');
      break;
    case 'fanbox':
      getRange();
      set('divisions', /÷\s*(\d+)/.exec(h.inp)?.[1]);
      isComplete('low', 'high', 'divisions');
      break;
    case 'wheel':
      getRange();
      parse('current', 'C');
      if (!values.current) values.current = '';
      isComplete('low', 'high');
      break;
    case 'vibration':
      parse('price', 'P');
      set('m', new RegExp('×\\s*(' + dec + ')').exec(h.inp)?.[1]);
      note = 'The archive rounded the anchor for its history display. The multiplier is retained.';
      break;
    case 'swing': {
      const list = h.inp.split(/[\s;,]+/).filter(Boolean);
      if (list.length >= 5 && list.every((x) => wholePrice.test(x) && Number.isFinite(Number(x)))) {
        values.closes = list.join(', ');
        isComplete('closes');
      }
      break;
    }
    case 'sq12':
      parse('price', 'price');
      getDate();
      values.policy = 'v18.2 replay';
      note = civilBasis;
      break;
    case 'half':
      getRange();
      note = 'The archived midpoint record omits its optional dates.';
      break;
    case 'backtest':
      parse('price', 'O');
      getRange();
      note =
        'The archive omitted the timeframe factor and tolerance from this six-level touch audit.';
      break;
    case 'bt':
    case 'pts':
      getRange();
      getDate();
      note = civilBasis;
      break;
    case 'pst':
    case 'tpe':
    case 'sq144':
      parse('price', 'A');
      parse('u', 'U');
      getDate();
      note = civilBasis;
      if (id === 'sq144' && !first) {
        values.date = '';
        isComplete('price', 'u');
      }
      break;
    case 'conf':
      parse('price', 'open');
      parse('target', 'target');
      note = 'The record omits optional range inputs and tolerance.';
      break;
    case 'heat':
      parse('price', 'anchor');
      set('timeframe', /\b(1H|4H|1D|1W|1M)\b/.exec(h.inp)?.[1]);
      values.clustering = 'v18.2 replay';
      note = 'The record omits multiplier and tolerance.';
      break;
    case 'qt':
      getDate();
      parse('length', 'L');
      note = civilBasis;
      break;
    case 'sync':
      getDate();
      set('date2', second);
      note = civilBasis;
      break;
    case 'fibtime':
      getDate();
      parse('base', 'unit');
      note = civilBasis;
      break;
    case 'reversal': {
      getDate();
      const preset = h.inp.match(/·\s*(all|gann|fib|week|anniv|master|zones)\s*$/)?.[1];
      const presets: Record<string, string> = {
        all: 'combined',
        gann: 'archival',
        fib: 'fibonacci',
        week: 'weekly',
        anniv: 'anniversaries',
        master: 'master years',
        zones: 'range zones',
      };
      if (preset) values.set = presets[preset];
      note = civilBasis;
      break;
    }
    case 'perm':
    case 'mass':
    case 'cyc':
    case 'dz':
    case 'em':
      getDate();
      note = civilBasis;
      break;
    case 'lm':
      parse('target', 'T');
      note = 'The original sample pairs are absent from this summary.';
      break;
    case 'numerology':
      note = 'Retired method. Price and time constructions are available in the workspace.';
      break;
    case null:
      note =
        h.mod === 'backtest'
          ? 'The record cannot distinguish projection from a single-window audit.'
          : 'Preserved as an archival summary.';
      break;
  }
  if (note === complete) {
    const numeric = ['price', 'u', 'low', 'high', 'divisions'];
    if (
      numeric.some(
        (k) =>
          values[k] !== undefined &&
          (!Number.isFinite(Number(values[k])) || Number(values[k]) <= 0),
      ) ||
      ('low' in values && 'high' in values && Number(values.low) >= Number(values.high))
    )
      note = partial;
  }
  return { values, note, replayable: note === complete };
}
export function parseLegacyBackup(input: unknown): LegacyImport {
  const backup = normalizeLegacyBackup(input),
    occurrences = new Map<string, number>();
  const history = backup.history.map((h) => {
    const methodId = resolveLegacy(h.mod, 'history', h.inp + ' ' + h.res);
    const signature = JSON.stringify([h.t, h.mod, h.inp, h.res]),
      seen = occurrences.get(signature) ?? 0;
    occurrences.set(signature, seen + 1);
    return {
      id: 'atelier-h-' + hash(signature) + '-' + seen,
      methodId,
      alias: h.mod,
      input: h.inp,
      summary: h.res || 'Archived calculation',
      timestamp: h.t,
      ...historyInputs(h, methodId),
    };
  });
  const watchlist = backup.watchlist.map((w) => ({
    id: 'atelier-w-' + encodeURIComponent(w.s),
    symbol: w.s,
    manualPrice: w.p,
    lastPrice: w.lv,
    updatedAt: w.t > 0 ? w.t : null,
    feedStatus:
      w.t === -1 ? ('unavailable' as const) : w.lv ? ('stale' as const) : ('manual' as const),
  }));
  const warnings = backup.issues.map(
    (i) =>
      i.count +
      ' ' +
      i.area +
      ' ' +
      i.reason +
      (i.reason === 'unreadable' ? ' collection or field.' : ' record(s).'),
  );
  return {
    history,
    watchlist,
    preferences: backup.preferences,
    warnings,
    counts: {
      history: history.length,
      watchlist: watchlist.length,
      skipped: backup.issues.reduce((sum, i) => sum + i.count, 0),
    },
    backup,
  };
}
