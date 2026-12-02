// This module is also bundled into the portable exporter for the old origin.
const listKeys = ['cy_h', 'cy_wl'] as const;
const preferenceKeys = ['cy_adv', 'cy_theme', 'cy_tdays', 'cyExTheme', 'cyExHandle'] as const;
const keys = [...listKeys, ...preferenceKeys];
type Issue = {
  area: 'history' | 'watchlist' | 'preferences';
  reason: 'unreadable' | 'malformed' | 'duplicate';
  count: number;
};
type CaptureSource = Pick<Storage, 'getItem'>;
export type ArchiveHistory = { mod: string; inp: string; res: string; t: number | null };
export type ArchiveWatch = { s: string; p: string | null; lv: string | null; t: number };
export interface LegacyPreferences {
  theme?: 'dark' | 'light';
  advanced?: boolean;
  countBasis?: 'civil' | 'weekdays';
  exportTheme?: 'dark' | 'light';
  exportHandle?: string;
}
export interface LegacyBackup {
  schema: 'cyphr.atelier-backup';
  version: 1;
  history: ArchiveHistory[];
  watchlist: ArchiveWatch[];
  preferences: LegacyPreferences;
  issues: Issue[];
}

const object = (x: unknown): x is Record<string, unknown> =>
  x !== null && typeof x === 'object' && !Array.isArray(x);
const fresh = (): LegacyBackup => ({
  schema: 'cyphr.atelier-backup',
  version: 1,
  history: [],
  watchlist: [],
  preferences: {},
  issues: [],
});
const decimalPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?$/;
const labelSecret =
  /\bauthorization\s*[:=]\s*(?:basic|bearer)\s+\S+|\b(?:bearer|basic)\s+\S+|\b(?:authorization|credentials?|provider[\s_-]*key|api[\s_-]*key|access[\s_-]*token|refresh[\s_-]*token|token|secret|password|passwd|webhook)\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi;
const longSecret =
  /\b(?:sk[_-]|pk[_-](?:live|test)[_-]|gh[pousr]_|xox[baprs]-|AKIA)[A-Za-z0-9_./+=-]+|\b[A-Fa-f0-9]{24,}\b|\b(?=[A-Za-z\d/_+=-]{28,}\b)(?=[A-Za-z\d/_+=-]*[A-Za-z])(?=[A-Za-z\d/_+=-]*[0-9])[A-Za-z\d/_+=-]+|\b(?:\d[ -]?){13,19}\b/g;
const numericList = /^[\d.,+\-eE;\s]+$/;
function stripTags(value: string): string {
  let prev: string;
  let cur = value;
  do {
    prev = cur;
    cur = cur.replace(/<[^>]*>/g, '');
  } while (cur !== prev);
  return cur.replace(/[<>]/g, '');
}
function safeText(value: unknown, allowList = false): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  const original = String(value)
    .trim()
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, ' ');
  if (
    allowList &&
    numericList.test(original) &&
    original
      .split(/[\s,;]+/)
      .filter(Boolean)
      .every(
        (x) => decimalPattern.test(x) && Number.isFinite(Number(x)) && Math.abs(Number(x)) < 1e14,
      )
  )
    return original;
  return stripTags(
    original
      .replace(/https?:\/\/[^\s)]+/gi, '[link removed]')
      .replace(labelSecret, '[redacted]')
      .replace(longSecret, '[redacted]'),
  ).slice(0, 3000);
}
function epoch(value: unknown): number | null {
  if (typeof value !== 'number' && !(typeof value === 'string' && /^\d+$/.test(value))) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= 0 && n <= 8.64e15 ? n : null;
}
function price(value: unknown): string | null {
  if (
    (typeof value !== 'number' && typeof value !== 'string') ||
    !decimalPattern.test(String(value).trim())
  )
    return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? String(value).trim() : null;
}
function issue(out: LegacyBackup, area: Issue['area'], reason: Issue['reason'], count = 1) {
  const previous = out.issues.find((i) => i.area === area && i.reason === reason);
  if (previous) previous.count += count;
  else out.issues.push({ area, reason, count });
}
function consumeRows(out: LegacyBackup, area: 'history' | 'watchlist', rows: unknown) {
  if (rows === null || rows === undefined) return;
  let list = rows;
  if (typeof list === 'string') {
    try {
      list = JSON.parse(list);
    } catch {
      issue(out, area, 'unreadable');
      return;
    }
  }
  if (!Array.isArray(list)) {
    issue(out, area, 'unreadable');
    return;
  }
  const seen = new Set<string>();
  for (const row of list) {
    if (!object(row)) {
      issue(out, area, 'malformed');
      continue;
    }
    if (area === 'history') {
      if (
        ![row.mod, row.inp, row.res].some((x) => typeof x === 'string' || typeof x === 'number')
      ) {
        issue(out, area, 'malformed');
        continue;
      }
      const candidate = safeText(row.mod).toLowerCase();
      const mod = /^[a-z][\w -]{0,44}$/.test(candidate) ? candidate : 'unknown';
      const retired = mod === 'numerology';
      out.history.push({
        mod,
        inp: retired ? '' : safeText(row.inp, mod === 'swing'),
        res: retired ? 'Retired archival method' : safeText(row.res),
        t: epoch(row.t),
      });
    } else {
      if (typeof row.s !== 'string') {
        issue(out, area, 'malformed');
        continue;
      }
      const symbol = safeText(row.s).toUpperCase();
      if (
        !symbol ||
        !/^[\p{L}\p{N}^.$][\p{L}\p{N} &.^$:/_-]{0,47}$/u.test(symbol) ||
        symbol.includes('://') ||
        seen.has(symbol)
      ) {
        issue(out, area, seen.has(symbol) ? 'duplicate' : 'malformed');
        continue;
      }
      seen.add(symbol);
      out.watchlist.push({
        s: symbol,
        p: price(row.p),
        lv: price(row.lv),
        t: row.t === -1 ? -1 : (epoch(row.t) ?? 0),
      });
    }
  }
}
function theme(x: unknown): 'light' | 'dark' | undefined {
  if (x === 'noir' || x === 'dark') return 'dark';
  if (x === 'atelier' || x === 'light') return 'light';
}
function handle(x: unknown): string | undefined {
  if (typeof x !== 'string') return;
  if (x === '') return '';
  const value = safeText(x);
  if (value === x.trim() && /^@?[\p{L}\p{N}_. -]{1,40}$/u.test(value)) return value;
}
function readPreferences(out: LegacyBackup, source: Record<string, unknown>, normalized: boolean) {
  const idx = (oldKey: string, key: string) => source[normalized ? key : oldKey];
  const t = theme(idx('cy_theme', 'theme')),
    exportTheme = theme(idx('cyExTheme', 'exportTheme'));
  const a = idx('cy_adv', 'advanced'),
    b = idx('cy_tdays', 'countBasis'),
    h = handle(idx('cyExHandle', 'exportHandle'));
  if (t) out.preferences.theme = t;
  if (exportTheme) out.preferences.exportTheme = exportTheme;
  if (a === '1' || a === true) out.preferences.advanced = true;
  if (a === '0' || a === false) out.preferences.advanced = false;
  if (b === '1' || b === 'weekdays') out.preferences.countBasis = 'weekdays';
  if (b === '0' || b === 'civil') out.preferences.countBasis = 'civil';
  if (h !== undefined) out.preferences.exportHandle = h;
}
export function hasLegacyData(storage: CaptureSource): boolean {
  return keys.some((k) => {
    try {
      return storage.getItem(k) !== null;
    } catch {
      return false;
    }
  });
}
export function captureLegacy(storage: CaptureSource): LegacyBackup {
  const out = fresh(),
    values: Record<string, unknown> = {};
  for (const k of keys) {
    try {
      values[k] = storage.getItem(k);
    } catch {
      issue(
        out,
        k === 'cy_h' ? 'history' : k === 'cy_wl' ? 'watchlist' : 'preferences',
        'unreadable',
      );
    }
  }
  consumeRows(out, 'history', values.cy_h);
  consumeRows(out, 'watchlist', values.cy_wl);
  readPreferences(out, values, false);
  return out;
}
export function normalizeLegacyBackup(input: unknown): LegacyBackup {
  let value = input;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      throw new Error('This file contains invalid JSON.');
    }
  }
  if (!object(value)) throw new Error('Expected a local Atelier backup.');
  if (!('schema' in value) && keys.some((k) => Object.hasOwn(value, k))) {
    const items = value;
    return captureLegacy({
      getItem(k) {
        const v = items[k];
        return v == null ? null : typeof v === 'string' ? v : JSON.stringify(v);
      },
    });
  }
  if (value.schema !== 'cyphr.atelier-backup' || value.version !== 1)
    throw new Error('Unrecognized Atelier backup schema or version.');
  const out = fresh();
  if (
    !Array.isArray(value.history) ||
    !Array.isArray(value.watchlist) ||
    !object(value.preferences)
  )
    throw new Error('The backup needs history, watchlist and preferences.');
  consumeRows(out, 'history', value.history);
  consumeRows(out, 'watchlist', value.watchlist);
  readPreferences(out, value.preferences, true);
  if (Array.isArray(value.issues))
    for (const i of value.issues) {
      if (
        object(i) &&
        (i.area === 'history' || i.area === 'watchlist' || i.area === 'preferences') &&
        (i.reason === 'unreadable' || i.reason === 'malformed' || i.reason === 'duplicate') &&
        typeof i.count === 'number' &&
        Number.isSafeInteger(i.count) &&
        i.count > 0
      )
        issue(out, i.area, i.reason, i.count);
    }
  return out;
}
