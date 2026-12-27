import { MAX_IMPORT_BARS } from './import-file';
import { Decimal, FieldError, decimal, positive } from './core';

const DAY = 86_400_000;
const isoDay = (epoch: number) => new Date(epoch).toISOString().slice(0, 10);
function daysInMonth(year: number, month: number): number {
  if (month === 2) return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function civilEpoch(iso: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso))
    throw new FieldError('date', 'Enter a civil date as YYYY-MM-DD.');
  const [year, month, day] = iso.split('-').map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw new FieldError('date', 'Enter a valid Gregorian civil date.');
  }
  const d = new Date(0);
  d.setUTCFullYear(year, month - 1, day);
  return d.getTime();
}

export interface Calendar {
  id: string;
  version: string;
  source: string;
  zone: string;
  start: string;
  end: string;
  weekdays: number[];
  closed: string[];
  halfDays: string[];
  sessions?: string[];
}
export type CountBasis = 'civil' | 'sessions' | 'months' | 'years';
export type Roll = 'none' | 'following' | 'preceding';
export type EndOfMonth = 'clamp' | 'preserve-end' | 'reject';
type SessionStatus = 'full' | 'half' | 'closed' | 'unavailable';

function isZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

const checkedCalendars = new WeakSet<object>();
export function validateCalendar(raw: unknown): Calendar {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw new FieldError('calendar', 'Enter a calendar object.');
  if (checkedCalendars.has(raw)) return raw as Calendar;
  const o = raw as Record<string, unknown>;
  const text = (key: string) => {
    const v = o[key];
    if (typeof v !== 'string' || !v.trim())
      throw new FieldError('calendar', 'Calendar requires ' + key + '.');
    return v.trim();
  };
  const id = text('id'),
    version = text('version'),
    source = text('source'),
    zone = text('zone');
  if (!isZone(zone)) throw new FieldError('calendar', 'Choose a valid IANA calendar zone.');
  const start = text('start'),
    end = text('end');
  if (civilEpoch(start) > civilEpoch(end))
    throw new FieldError('calendar', 'Calendar coverage must be ordered.');
  const weekdays = o.weekdays ?? (o.sessions ? [] : undefined);
  if (
    !Array.isArray(weekdays) ||
    weekdays.some((n) => !Number.isInteger(n) || n < 0 || n > 6) ||
    new Set(weekdays).size !== weekdays.length
  ) {
    throw new FieldError('calendar', 'Use distinct weekday numbers from Sunday 0 to Saturday 6.');
  }
  const dates = (key: string): string[] => {
    const values = o[key] ?? [];
    if (!Array.isArray(values) || values.some((v) => typeof v !== 'string'))
      throw new FieldError('calendar', 'Use dated lists for ' + key + '.');
    const list = [...values] as string[];
    for (const date of list) {
      civilEpoch(date);
      if (date < start || date > end)
        throw new FieldError('calendar', 'A calendar entry falls outside coverage.');
    }
    if (new Set(list).size !== list.length)
      throw new FieldError('calendar', 'Duplicate date in ' + key + '.');
    return list.sort();
  };
  const closed = dates('closed'),
    halfDays = dates('halfDays'),
    sessions = o.sessions === undefined ? undefined : dates('sessions');
  if (!sessions && !weekdays.length)
    throw new FieldError('calendar', 'Declare sessions or regular weekdays.');
  const closedSet = new Set(closed),
    allowed = sessions && new Set(sessions);
  for (const d of halfDays) {
    if (
      closedSet.has(d) ||
      !(allowed ? allowed.has(d) : weekdays.includes(new Date(civilEpoch(d)).getUTCDay()))
    ) {
      throw new FieldError('calendar', 'Each half session must be an open session.');
    }
  }
  const result: Calendar = {
    id,
    version,
    source,
    zone,
    start,
    end,
    weekdays: [...weekdays].sort(),
    closed,
    halfDays,
    ...(sessions ? { sessions } : {}),
  };
  for (const list of [result.weekdays, closed, halfDays, sessions]) if (list) Object.freeze(list);
  Object.freeze(result);
  checkedCalendars.add(result);
  return result;
}

export const alwaysOpenCalendar = validateCalendar({
  id: '24x7',
  version: '1',
  source: 'Gregorian daily convention',
  zone: 'UTC',
  start: '0001-01-01',
  end: '9999-12-31',
  weekdays: [0, 1, 2, 3, 4, 5, 6],
});
export const weekdayCalendar = validateCalendar({
  id: 'weekdays',
  version: '1',
  source: 'Mon–Fri convention · holidays unmodeled',
  zone: 'UTC',
  start: '0001-01-01',
  end: '9999-12-31',
  weekdays: [1, 2, 3, 4, 5],
});
export const syntheticCalendar = validateCalendar({
  id: 'synthetic-sessions',
  version: '1',
  source: 'Synthetic calendar fixture',
  zone: 'America/New_York',
  start: '2025-01-01',
  end: '2027-12-31',
  weekdays: [1, 2, 3, 4, 5],
  closed: ['2025-04-18'],
  halfDays: ['2025-11-28'],
});

function upperBound(values: number[], target: number): number {
  let l = 0,
    r = values.length;
  while (l < r) {
    const m = Math.floor((l + r) / 2);
    if (values[m] <= target) l = m + 1;
    else r = m;
  }
  return l;
}
function indexCalendar(calendar: Calendar) {
  const first = civilEpoch(calendar.start) / DAY,
    last = civilEpoch(calendar.end) / DAY;
  const weekday = (d: number) => (((d + 4) % 7) + 7) % 7;
  const closed = new Set(calendar.closed);
  const breaks = calendar.closed
    .map((d) => civilEpoch(d) / DAY)
    .filter((d) => calendar.weekdays.includes(weekday(d)));
  const explicit = calendar.sessions?.filter((d) => !closed.has(d)).map((d) => civilEpoch(d) / DAY);
  const half = new Set(calendar.halfDays);
  const prefix = (day: number): number => {
    if (day < first) return 0;
    day = Math.min(day, last);
    if (explicit) return upperBound(explicit, day);
    const span = day - first + 1;
    let total = Math.floor(span / 7) * calendar.weekdays.length;
    for (let j = 0; j < span % 7; j++) if (calendar.weekdays.includes(weekday(first + j))) total++;
    return total - upperBound(breaks, day);
  };
  const at = (ordinal: number): number | null => {
    if (ordinal <= 0 || ordinal > prefix(last)) return null;
    let l = first,
      r = last;
    while (l < r) {
      const m = Math.floor((l + r) / 2);
      if (prefix(m) < ordinal) l = m + 1;
      else r = m;
    }
    return l;
  };
  const status = (day: number): SessionStatus => {
    if (day < first || day > last) return 'unavailable';
    if (prefix(day) === prefix(day - 1)) return 'closed';
    return half.has(isoDay(day * DAY)) ? 'half' : 'full';
  };
  return { first, last, prefix, at, status };
}
const calendarIndexes = new WeakMap<Calendar, ReturnType<typeof indexCalendar>>();
function indexFor(calendar: Calendar) {
  const checked = validateCalendar(calendar);
  let index = calendarIndexes.get(checked);
  if (!index) {
    index = indexCalendar(checked);
    calendarIndexes.set(checked, index);
  }
  return index;
}
export function sessionStatus(date: string, calendar: Calendar): SessionStatus {
  return indexFor(calendar).status(civilEpoch(date) / DAY);
}

export function countDate(
  anchor: string,
  count: number | string,
  basis: CountBasis = 'civil',
  calendar: Calendar = weekdayCalendar,
  roll: Roll = 'none',
  eom: EndOfMonth = 'clamp',
) {
  const value = decimal(count, 'count');
  if (!value.isInteger() || !Number.isSafeInteger(value.toNumber()))
    throw new FieldError('count', 'Enter a whole calendar count.');
  const n = value.toNumber(),
    start = civilEpoch(anchor) / DAY,
    index = indexFor(calendar);
  if (!['civil', 'sessions', 'months', 'years'].includes(basis))
    throw new FieldError('basis', 'Choose a count basis.');
  if (!['none', 'following', 'preceding'].includes(roll))
    throw new FieldError('roll', 'Choose a roll policy.');
  if (!['clamp', 'preserve-end', 'reject'].includes(eom))
    throw new FieldError('eom', 'Choose an end-of-month policy.');
  let target: number | null = start;
  if (basis === 'sessions') {
    if (start < index.first || start > index.last) target = null;
    else if (n > 0) target = index.at(index.prefix(start) + n);
    else if (n < 0) target = index.at(index.prefix(start - 1) + n + 1);
  } else if (basis === 'civil') target += n;
  else {
    const [year, month, day] = anchor.split('-').map(Number);
    const indexMonth = year * 12 + month - 1 + n * (basis === 'years' ? 12 : 1);
    const y = Math.floor(indexMonth / 12),
      m = indexMonth - y * 12 + 1;
    if (y < 1 || y > 9999)
      throw new FieldError('count', 'The resulting civil date is outside years 0001–9999.');
    const last = daysInMonth(y, m);
    if (day > last && eom === 'reject')
      throw new FieldError('eom', 'The target month has no such day.');
    const d =
      eom === 'preserve-end' && day === daysInMonth(year, month) ? last : Math.min(day, last);
    target =
      civilEpoch(
        [String(y).padStart(4, '0'), String(m).padStart(2, '0'), String(d).padStart(2, '0')].join(
          '-',
        ),
      ) / DAY;
  }
  if (target !== null && (target < -719162 || target > 2932896))
    throw new FieldError('count', 'The resulting civil date is outside years 0001–9999.');
  const unadjusted = target === null ? null : isoDay(target * DAY);
  if (target !== null && roll !== 'none') {
    const s = index.status(target);
    if (s === 'unavailable') target = null;
    else if (s === 'closed')
      target =
        roll === 'following' ? index.at(index.prefix(target) + 1) : index.at(index.prefix(target));
  }
  return {
    anchor,
    count: n,
    basis,
    unadjusted,
    date: target === null ? null : isoDay(target * DAY),
    status: (target === null ? 'unavailable' : 'ok') as 'unavailable' | 'ok',
    session: target === null ? ('unavailable' as const) : index.status(target),
    calendarId: calendar.id,
    calendarVersion: calendar.version,
    zone: calendar.zone,
    roll,
    eom,
  };
}

export interface Bar {
  timestamp: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume?: string;
}
export interface Dataset {
  id: string;
  name: string;
  source: 'synthetic' | 'local' | 'market';
  symbol: string;
  timeframe: string;
  unit: string;
  timezone: string;
  adjustment: string;
  checksum: string;
  bars: Bar[];
}
export interface ImportOptions {
  name?: string;
  symbol?: string;
  timeframe?: string;
  unit?: string;
  timezone?: string;
  adjustment?: string;
}
export interface ImportReport {
  dataset: Dataset | null;
  errors: string[];
  warnings: string[];
  sourceRows: number;
  validRows: number;
}

const zoneFormats = new Map<string, Intl.DateTimeFormat>();
function localParts(utc: number, zone: string): string {
  let format = zoneFormats.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    zoneFormats.set(zone, format);
  }
  const parts = Object.fromEntries(format.formatToParts(utc).map((p) => [p.type, p.value]));
  return (
    parts.year.padStart(4, '0') +
    '-' +
    parts.month +
    '-' +
    parts.day +
    'T' +
    parts.hour +
    ':' +
    parts.minute +
    ':' +
    parts.second
  );
}
function wallInstant(wall: number, prefix: string, zone: string) {
  if (zone === 'UTC' || zone === 'Etc/UTC') return wall;
  const exactSecond = Math.floor(wall / 1000) * 1000;
  const candidates = new Set<number>();
  for (const sample of [exactSecond - 2 * DAY, exactSecond, exactSecond + 2 * DAY]) {
    const rendered = localParts(sample, zone);
    const localAsUTC = Date.parse(rendered + 'Z');
    const candidate = wall - (localAsUTC - sample);
    if (Number.isFinite(candidate) && localParts(candidate, zone) === prefix)
      candidates.add(candidate);
  }
  if (!candidates.size)
    throw new FieldError('timestamp', 'This local time is missing at the time-zone transition.');
  if (candidates.size > 1)
    throw new FieldError('timestamp', 'This local time is ambiguous. Supply its UTC offset.');
  return [...candidates][0];
}

export function normalizeTimestamp(input: string, zone = 'UTC'): string {
  const raw = input.trim();
  if (/^-?(?:\d{10}|\d{13})$/.test(raw)) {
    const epoch = Number(raw) * (raw.replace('-', '').length === 10 ? 1000 : 1);
    return new Date(epoch).toISOString();
  }
  const m =
    /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:?\d{2})?)?$/i.exec(
      raw,
    );
  if (!m)
    throw new FieldError(
      'timestamp',
      'Enter an ISO date/time, optionally with an explicit offset.',
    );
  const [h, min, sec] = [m[2] ?? '00', m[3] ?? '00', m[4] ?? '00'];
  if (Number(h) > 23 || Number(min) > 59 || Number(sec) > 59)
    throw new FieldError('timestamp', 'Invalid clock time.');
  const wall =
    civilEpoch(m[1]) +
    Number(h) * 3_600_000 +
    Number(min) * 60_000 +
    Number(sec) * 1000 +
    Number((m[5] ?? '').padEnd(3, '0'));
  let utc = wall;
  if (m[6] && m[6].toUpperCase() !== 'Z') {
    const offset = m[6].replace(':', ''),
      hours = Number(offset.slice(1, 3)),
      mins = Number(offset.slice(3));
    if (hours > 23 || mins > 59) throw new FieldError('timestamp', 'Invalid UTC offset.');
    utc -= (offset[0] === '+' ? 1 : -1) * (hours * 60 + mins) * 60_000;
  } else if (!m[6]) utc = wallInstant(wall, m[1] + 'T' + h + ':' + min + ':' + sec, zone);
  return new Date(utc).toISOString();
}

function checkedBar(bar: Bar, timezone: string): Bar {
  const timestamp = normalizeTimestamp(bar.timestamp, timezone);
  const open = decimal(bar.open, 'open'),
    high = decimal(bar.high, 'high'),
    low = decimal(bar.low, 'low'),
    close = decimal(bar.close, 'close');
  if (high.lt(low) || high.lt(open) || high.lt(close) || low.gt(open) || low.gt(close))
    throw new FieldError('OHLC', 'High and low must contain open and close.');
  const v = bar.volume === undefined || bar.volume === '' ? null : decimal(bar.volume, 'volume');
  if (v?.lt(0)) throw new FieldError('volume', 'Volume must be nonnegative.');
  return {
    timestamp,
    open: open.toString(),
    high: high.toString(),
    low: low.toString(),
    close: close.toString(),
    ...(v ? { volume: v.toString() } : {}),
  };
}

export async function hashBars(bars: readonly Bar[]): Promise<string> {
  const bytes = new TextEncoder().encode(
    JSON.stringify(
      bars.map((b) => [b.timestamp, b.open, b.high, b.low, b.close, b.volume ?? null]),
    ),
  );
  const sha = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(sha), (n) => n.toString(16).padStart(2, '0')).join('');
}

// The same bars can describe distinct instruments, units, or adjustment conventions.
async function identifyDataset(dataset: Dataset): Promise<Dataset> {
  const { source, name, symbol, timeframe, unit, timezone, adjustment, checksum } = dataset;
  const identity = JSON.stringify([
    source,
    name,
    symbol,
    timeframe,
    unit,
    timezone,
    adjustment,
    checksum,
  ]);
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity));
  const hex = Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('');
  return { ...dataset, id: source + '-' + hex };
}

function csvRows(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, '');
  const delimiter = text.split(/\r?\n/, 1)[0].includes('\t') ? '\t' : ',';
  const rows: string[][] = [];
  let row: string[] = [],
    cell = '',
    quoted = false,
    endedQuote = false;
  const finishCell = () => {
    if (row.length >= 128) throw new FieldError('csv', 'A CSV supports up to 128 columns.');
    if (cell.length > 16384) throw new FieldError('csv', 'A CSV field exceeds 16 KiB of text.');
    row.push(cell.trim());
    cell = '';
    endedQuote = false;
  };
  const finishRow = () => {
    finishCell();
    if (row.some((v) => v !== '')) {
      if (rows.length > MAX_IMPORT_BARS)
        throw new FieldError('csv', 'A local import supports up to 100,000 bars.');
      rows.push(row);
    }
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
        endedQuote = true;
      } else cell += c;
    } else if (c === delimiter) finishCell();
    else if (c === '\r' || c === '\n') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      finishRow();
    } else if (c === '"' && !cell.trim() && !endedQuote) {
      quoted = true;
      cell = '';
    } else if (c === '"' || (endedQuote && c.trim()))
      throw new FieldError('csv', 'Malformed quoted field.');
    else cell += c;
  }
  if (quoted) throw new FieldError('csv', 'A quoted field is unterminated.');
  finishRow();
  return rows;
}

// Uppercase M means a calendar month in Core Seven. It has no fixed minute count.
export function timeframeMinutes(timeframe:string){
  if (/M$/.test(timeframe)) return;
  const tf = /^(\d+)\s*(m|min|h|d)$/i.exec(timeframe);
  if (tf) return Number(tf[1]) * ({m:1,min:1,h:60,d:1440}[tf[2].toLowerCase()] ?? 0);
}

export async function parseOHLC(csv: string, options: ImportOptions = {}): Promise<ImportReport> {
  const report: ImportReport = {
    dataset: null,
    errors: [],
    warnings: [],
    sourceRows: 0,
    validRows: 0,
  };
  const zone = options.timezone?.trim() || 'UTC';
  if (!isZone(zone)) {
    report.errors.push('Timezone: choose a valid IANA zone.');
    return report;
  }
  const unit = options.unit === undefined ? 'points' : options.unit.trim();
  if (!unit) {
    report.errors.push('Units: enter the price quote unit.');
    return report;
  }
  let rows: string[][];
  try {
    rows = csvRows(csv);
  } catch (e) {
    report.errors.push((e as Error).message);
    return report;
  }
  const header = (rows.shift() ?? []).map((h) => h.toLowerCase());
  report.sourceRows = rows.length;
  const splitTime = header.includes('date') && header.includes('time');
  const [timeKey, ...otherTimes] = ['timestamp', 'datetime', 'date', 'time'].filter(
    (key) => header.includes(key) && !(splitTime && key === 'time'),
  );
  if (new Set(header).size !== header.length)
    report.errors.push('Header contains duplicate column names.');
  if (!timeKey) report.errors.push('Missing timestamp or date column.');
  for (const key of ['open', 'high', 'low', 'close'])
    if (!header.includes(key)) report.errors.push('Missing ' + key + ' column.');
  if (!rows.length) report.errors.push('The CSV contains no OHLC rows.');
  if (report.errors.length) return report;
  const bars: Bar[] = [],
    seen = new Set<string>();
  let sorted = true;
  let omittedErrors = 0;
  rows.forEach((values, i) => {
    try {
      if (values.length !== header.length) throw new Error('Column count differs from the header.');
      const cell = (name: string) => values[header.indexOf(name)];
      if (splitTime && (!cell('date') || !cell('time')))
        throw new FieldError('timestamp', 'Supply both date and time for this row.');
      const stamp = (key: string) =>
        splitTime && key === 'date' ? cell('date') + 'T' + cell('time') : cell(key);
      const b = checkedBar(
        {
          timestamp: stamp(timeKey),
          open: cell('open'),
          high: cell('high'),
          low: cell('low'),
          close: cell('close'),
          volume: cell('volume'),
        },
        zone,
      );
      for (const other of otherTimes)
        if (normalizeTimestamp(stamp(other), zone) !== b.timestamp)
          throw new FieldError('timestamp', 'The timestamp columns disagree after UTC conversion.');
      if (seen.has(b.timestamp)) throw new Error('Duplicate UTC timestamp ' + b.timestamp + '.');
      seen.add(b.timestamp);
      if (bars.length && bars[bars.length - 1].timestamp > b.timestamp) sorted = false;
      bars.push(b);
    } catch (e) {
      if (report.errors.length >= 30) {
        omittedErrors++;
        return;
      }
      const err = e as Error;
      report.errors.push(
        'Row ' +
          (i + 2) +
          ' · ' +
          (err instanceof FieldError ? err.field + ' · ' : '') +
          err.message,
      );
    }
  });
  report.validRows = bars.length;
  if (omittedErrors) report.errors.push(omittedErrors + ' additional rows failed validation.');
  if (!sorted) {
    bars.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    report.warnings.push('Rows were sorted by UTC timestamp.');
  }
  const adjustment = options.adjustment?.trim() || 'unspecified';
  if (['unknown', 'unspecified'].includes(adjustment.toLowerCase()))
    report.warnings.push('Price adjustment status is unspecified.');
  const timeframe = options.timeframe?.trim() || 'unspecified';
  const minutes = timeframeMinutes(timeframe);
  if (minutes !== undefined) {
    const step = minutes * 60000;
    if (step <= 0 || !Number.isFinite(step)) report.errors.push('Timeframe must be positive.');
    else {
      let gaps = 0,
        shorter = 0;
      for (let i = 1; i < bars.length; i++) {
        const elapsed = Date.parse(bars[i].timestamp) - Date.parse(bars[i - 1].timestamp);
        if (elapsed > step) gaps++;
        else if (elapsed < step) shorter++;
      }
      if (shorter)
        report.warnings.push(
          shorter + ' interval(s) shorter than the declared timeframe. Check the timeframe and time zone.',
        );
      if (gaps)
        report.warnings.push(
          gaps +
            ' interval(s) longer than the declared timeframe. Session closures and missing bars require review.',
        );
    }
  }
  if (report.errors.length) return report;
  const checksum = await hashBars(bars);
  report.dataset = await identifyDataset({
    id: '',
    name: options.name?.trim() || 'Local OHLC',
    source: 'local',
    symbol: options.symbol?.trim() || 'Manual instrument',
    timeframe,
    unit,
    timezone: zone,
    adjustment,
    checksum,
    bars,
  });
  return report;
}

export async function validateDataset(input: unknown): Promise<Dataset> {
  if (!input || typeof input !== 'object')
    throw new FieldError('dataset', 'Enter a dataset record.');
  const x = input as Partial<Dataset>;
  for (const k of [
    'id',
    'name',
    'symbol',
    'timeframe',
    'unit',
    'timezone',
    'adjustment',
    'checksum',
  ] as const) {
    if (typeof x[k] !== 'string' || !x[k]!.trim())
      throw new FieldError('dataset', 'Dataset lacks ' + k + '.');
  }
  if (x.source !== 'synthetic' && x.source !== 'local' && x.source !== 'market')
    throw new FieldError('dataset', 'Unknown data origin.');
  if (!isZone(x.timezone!)) throw new FieldError('dataset', 'Invalid data zone.');
  if (!Array.isArray(x.bars) || !x.bars.length)
    throw new FieldError('dataset', 'The dataset has no bars.');
  const bars = x.bars.map((b) => {
    if (!b || typeof b !== 'object' || typeof b.timestamp !== 'string')
      throw new FieldError('dataset', 'Invalid bar record.');
    return checkedBar(b, x.timezone!);
  });
  if (bars.some((b, i) => i > 0 && bars[i - 1].timestamp >= b.timestamp))
    throw new FieldError('dataset', 'Timestamps must be unique and ordered.');
  if ((await hashBars(bars)) !== x.checksum)
    throw new FieldError('dataset', 'Dataset checksum differs from its bars.');
  return identifyDataset({
    id: '',
    name: x.name!,
    source: x.source,
    symbol: x.symbol!,
    timeframe: x.timeframe!,
    unit: x.unit!,
    timezone: x.timezone!,
    adjustment: x.adjustment!,
    checksum: x.checksum!,
    bars,
  });
}

/** Deterministic minute bars. The first opening value is exactly the requested anchor. */
export function syntheticBars(anchor = '23450', length = 64): Bar[] {
  const p = positive(anchor, 'price');
  if (!Number.isSafeInteger(length) || length < 1 || length > 1_000_000)
    throw new FieldError('length', 'Choose 1 to 1,000,000 synthetic bars.');
  let state = 0x67ac3ef1;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state;
  };
  const scaled = (cents: number) =>
    p.times(new Decimal(2345000).plus(cents)).div(2345000).toSignificantDigits(50).toString();
  const wave = [120, 145, -54, 88, -120, 170, 105, -95, -45, 130, -90, 85, 125, -65, 115, -35];
  const start = Date.UTC(2026, 9, 2, 9, 0);
  let prior = 0;
  return Array.from({ length }, (_, i) => {
    const open = prior,
      close = open + 130 + wave[i % wave.length] + (next() % 491) - 245;
    const high = Math.max(open, close) + 30 + (next() % 210),
      low = Math.min(open, close) - 30 - (next() % 190);
    prior = close;
    return {
      timestamp: new Date(start + i * 60000).toISOString(),
      open: scaled(open),
      high: scaled(high),
      low: scaled(low),
      close: scaled(close),
      volume: String(800 + (next() % 1400)),
    };
  });
}

export async function syntheticDataset(anchor = '23450', length = 64): Promise<Dataset> {
  const bars = syntheticBars(anchor, length),
    checksum = await hashBars(bars);
  return identifyDataset({
    id: '',
    name: 'Synthetic minute bars',
    source: 'synthetic',
    symbol: 'SYNTH',
    timeframe: '1m',
    unit: 'points',
    timezone: 'UTC',
    adjustment: 'unadjusted synthetic',
    checksum,
    bars,
  });
}
