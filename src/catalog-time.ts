import { Decimal } from './core';
import {
  alwaysOpenCalendar,
  weekdayCalendar,
  syntheticCalendar,
  validateCalendar,
  countDate,
  civilEpoch,
} from './data';
import type { Calendar } from './data';
import {
  type Cell,
  type Entry,
  type Field,
  type Values,
  CatalogError,
  choice,
  textField,
  numberField,
  date,
  date2,
  price,
  define,
  here,
  integer,
  num,
  seq,
  table,
  house,
  math,
} from './catalog-types';

const day = 86400000;
export const basis = choice('basis', 'Count basis', ['civil', 'sessions']);
export const calendars = choice('calendar', 'Session calendar', [
  'weekday',
  '24×7',
  'synthetic',
  'custom',
]);
export const calendarRoll = choice('roll', 'Roll policy', ['none', 'following', 'preceding']);
const endPolicy = choice('monthEnd', 'End-of-month policy', ['clamp', 'preserve-end', 'reject']);
const sessionList = textField(
  'sessions',
  'Custom sessions · date, full/half/closed',
  '2025-04-17,full\n2025-04-18,closed\n2025-04-21,half',
  'textarea',
);
const zone = textField('zone', 'Custom calendar · IANA zone', 'UTC');
const source = textField('source', 'Custom calendar · source', 'Local session ledger');
const version = textField('calendarVersion', 'Custom calendar · version', '1');
export const calendarFields: Field[] = [basis, calendars, calendarRoll];
const customCalendarFields = [sessionList, zone, source, version];
export const timeFields = [date, ...calendarFields];
export const cycleCounts = [45, 90, 135, 180, 225, 270, 315, 360, 450, 540, 720];
const fib = [5, 8, 13, 21, 34, 55, 89, 144, 233, 377];
const reversal = [
  7, 14, 21, 28, 30, 45, 49, 60, 72, 90, 120, 135, 144, 180, 216, 270, 288, 315, 360, 540, 720,
];
const masterYears = [
  1, 2, 3, 5, 7, 10, 12, 15, 20, 21, 25, 30, 42, 45, 49, 50, 60, 72, 75, 84, 90, 100, 120,
];
const anniversaries = [1, 2, 3, 4, 5, 7, 10, 12, 21];
const quarterTurns = [45, 90, 135, 180, 225, 270, 315, 360];

const customCache = new WeakMap<Values, Calendar>();
export function calendarFor(v: Values): Calendar {
  switch (v.calendar || 'weekday') {
    case 'weekday':
      return weekdayCalendar;
    case '24×7':
      return alwaysOpenCalendar;
    case 'synthetic':
      return syntheticCalendar;
    case 'custom': {
      const existing = customCache.get(v);
      if (existing) return existing;
      const entries = (v.sessions ?? sessionList.default)
        .trim()
        .split(/\n/)
        .map((x, i) => {
          const [d, state = 'full', ...rest] = x.trim().split(/\s*,\s*/);
          try {
            civilEpoch(d);
          } catch {
            throw new CatalogError('sessions', 'Invalid date on session row ' + (i + 1) + '.');
          }
          if (rest.length || !['full', 'half', 'closed'].includes(state))
            throw new CatalogError(
              'sessions',
              'Choose full, half or closed on row ' + (i + 1) + '.',
            );
          return { d, state };
        })
        .sort((a, b) => a.d.localeCompare(b.d));
      if (new Set(entries.map((r) => r.d)).size !== entries.length)
        throw new CatalogError('sessions', 'Remove duplicate session dates.');
      if (!v.zone?.trim() || !v.source?.trim() || !v.calendarVersion?.trim())
        throw new CatalogError('source', 'Supply the zone, source and version for this coverage.');
      try {
        const calendar = validateCalendar({
          id: 'user-sessions',
          source: v.source,
          version: v.calendarVersion,
          zone: v.zone,
          start: entries[0].d,
          end: entries[entries.length - 1].d,
          weekdays: [],
          sessions: entries.filter((x) => x.state !== 'closed').map((x) => x.d),
          closed: entries.filter((x) => x.state === 'closed').map((x) => x.d),
          halfDays: entries.filter((x) => x.state === 'half').map((x) => x.d),
        });
        customCache.set(v, calendar);
        return calendar;
      } catch (e) {
        throw new CatalogError('sessions', e instanceof Error ? e.message : 'Invalid calendar.');
      }
    }
    default:
      throw new CatalogError('calendar', 'Select a listed calendar.');
  }
}
type CountBasis = 'civil' | 'sessions' | 'months' | 'years';
const countBasis = (v: Values) => (v.basis ?? 'civil') as CountBasis;
export function project(
  v: Values,
  count: number,
  b = countBasis(v),
  anchor = v.date,
  cal = calendarFor(v),
) {
  try {
    return countDate(
      anchor,
      count,
      b,
      cal,
      (v.roll || 'none') as 'none' | 'following' | 'preceding',
      (v.monthEnd || 'clamp') as 'clamp' | 'preserve-end' | 'reject',
    );
  } catch (e) {
    const key = e && typeof e === 'object' && 'field' in e ? String(e.field) : 'date';
    throw new CatalogError(
      key === 'eom' ? 'monthEnd' : key,
      e instanceof Error ? e.message : 'Enter a valid civil date.',
    );
  }
}
export const timeColumns = [
  'Count set',
  'Anchor',
  'Elapsed count',
  'Basis',
  'Unadjusted date',
  'Roll',
  'Resulting date',
];
export function timeRow(
  v: Values,
  count: number,
  tag: string,
  b = countBasis(v),
  cal = calendarFor(v),
): Cell[] {
  const r = project(v, count, b, v.date, cal);
  return [
    tag,
    v.date,
    count,
    b,
    r.unadjusted ?? 'Unavailable',
    v.roll || 'none',
    r.date ?? 'Unavailable session',
  ];
}
function timeTable(v: Values, rows: Cell[][], steps: string[]) {
  const c = calendarFor(v);
  return table(timeColumns, rows, steps, {
    metadata: {
      calendarId: c.id,
      calendarVersion: c.version,
      zone: c.zone,
      coverage: c.start + ' to ' + c.end,
      source: c.source,
    },
  });
}
function dated(v: Values, counts: number[], tag: string, b = countBasis(v)) {
  return counts.map((n) => timeRow(v, n, tag, b));
}
function timeMethod(
  id: string,
  name: string,
  description: string,
  formula: string,
  fields: Field[],
  run: Entry['run'],
  fn: string,
  aliases: string[] = [],
): Entry {
  return define(id, name, 'Time', math, description, formula, fields, run, aliases, here(fn));
}
export const timeMethods: Entry[] = [
  define(
    'count',
    'Session counter',
    'Time',
    math,
    'Which session or civil date does this count reach?',
    'Anchor = 0. Advance in the chosen basis, then apply the roll policy.',
    [
      date,
      numberField('count', 'Elapsed count', '144'),
      choice('basis', 'Count basis', ['civil', 'sessions', 'months', 'years']),
      calendars,
      calendarRoll,
      endPolicy,
      choice('fallback', 'Outside coverage', ['unavailable', 'civil', 'weekday']),
      ...customCalendarFields,
    ],
    (v) => {
      const n = integer(v, 'count', -100000, 100000),
        c = calendarFor(v),
        r = project(v, n);
      const rows = [timeRow(v, n, 'Selected count')];
      if (r.status === 'unavailable' && v.fallback !== 'unavailable') {
        const f = {
          ...v,
          calendar: 'weekday',
          roll: 'none',
          basis: v.fallback === 'civil' ? 'civil' : 'sessions',
        };
        rows.push(timeRow(f, n, 'Explicit ' + v.fallback + ' fallback'));
      }
      return timeTable(v, rows, [
        'Count the anchor as zero. ' + c.source + ' covers ' + c.start + ' through ' + c.end + '.',
        'A listed half session counts as one session. Civil dates use ' +
          c.zone +
          ' as the calendar label.',
      ]);
    },
    ['calendar', 'session counter'],
  ),
  timeMethod(
    'reversal',
    'Count sets',
    'Which intervals share a date?',
    'Advance archival interval sets from one anchor.',
    [
      date,
      choice('set', 'Interval preset', [
        'combined',
        'archival',
        'fibonacci',
        'weekly',
        'anniversaries',
        'master years',
        'range zones',
      ]),
      ...calendarFields,
      price,
      choice('direction', 'Range-zone direction', ['up', 'down']),
    ],
    (v) => {
      let rows: Cell[][] = [];
      if (v.set === 'anniversaries')
        rows = [
          ...dated(v, anniversaries, 'Anniversary', 'years'),
          ...dated(v, [1, 3, 6, 9], 'Anniversary', 'months'),
        ];
      else if (v.set === 'master years') rows = dated(v, masterYears, 'Long year set', 'years');
      else if (v.set === 'range zones') {
        const p = num(v, 'price', 'positive');
        const intervals = [30, 45, 60, 90, 120, 144, 180, 240, 270, 360];
        return table(
          [...timeColumns, 'Level · points'],
          intervals.map((n) => [
            ...timeRow(v, n, 'Range zone'),
            Decimal.max(
              0,
              p.plus(
                p
                  .mul(n)
                  .div(360)
                  .mul(v.direction === 'down' ? -1 : 1),
              ),
            ),
          ]),
          [
            'Map each elapsed count to the same fraction of the anchor price, using a 360-count cycle.',
          ],
        );
      } else {
        const a =
          v.set === 'fibonacci' ? [] : reversal.filter((n) => v.set !== 'weekly' || n % 7 === 0);
        const f = ['combined', 'fibonacci'].includes(v.set) ? fib : [];
        rows = [...new Set([...a, ...f])]
          .sort((x, y) => x - y)
          .map((n) =>
            timeRow(
              v,
              n,
              [a.includes(n) ? 'Archival' : '', f.includes(n) ? 'Fibonacci' : '']
                .filter(Boolean)
                .join(' + '),
            ),
          );
      }
      return timeTable(v, rows, [
        'Retain the identity of every interval set contributing to a date.',
      ]);
    },
    'calcRev',
    ['day cycles'],
  ),
  timeMethod(
    'perm',
    'Permanent chart',
    'Where do long day counts and calendar anniversaries fall?',
    'Combine three elapsed-day counts with nine exact year offsets.',
    timeFields,
    (v) =>
      timeTable(
        v,
        [
          ...dated(v, [144, 360, 720], 'Long count'),
          ...dated(v, [7, 10, 21, 30, 49, 60, 84, 90, 120], 'Permanent chart', 'years'),
        ],
        ['Use the original numeric offsets and the selected session roll.'],
      ),
    'calcPerm',
    ['permanent'],
  ),
  timeMethod(
    'mass',
    'Count density',
    'How many archived sets contribute to the same date?',
    'Group projected counts and exact anniversaries by resulting date.',
    [...timeFields, textField('asOf', 'Observation date', '2026-10-02', 'date')],
    (v) => {
      const sets: [number[], string, CountBasis][] = [
        [[30, 45, 49, 60, 72, 90, 120, 144, 180, 216, 270, 360], 'Archival', countBasis(v)],
        [fib, 'Fibonacci', countBasis(v)],
        [quarterTurns, 'Range degrees', countBasis(v)],
        [[1, 3, 6, 9], 'Month anniversary', 'months'],
        [[1], 'Year anniversary', 'years'],
      ];
      const events = new Map<string, { tags: Set<string>; terms: string[] }>(),
        asOf = civilEpoch(v.asOf);
      for (const [ns, tag, b] of sets)
        for (const n of ns) {
          const d = project(v, n, b).date;
          if (!d) continue;
          const offset = (civilEpoch(d) - asOf) / day;
          if (offset < -30 || offset > 365) continue;
          const e = events.get(d) || { tags: new Set<string>(), terms: [] };
          e.tags.add(tag);
          e.terms.push(tag + ' ' + n + ' ' + b);
          events.set(d, e);
        }
      const ranked = [...events]
        .sort((a, b) => b[1].tags.size - a[1].tags.size || a[0].localeCompare(b[0]))
        .slice(0, 15)
        .sort((a, b) => a[0].localeCompare(b[0]));
      return table(
        ['Date', 'Set count', 'Contributing counts'],
        ranked.map(([d, e]) => [d, e.tags.size, e.terms.join(' · ')]),
        [
          'Rank dates from 30 civil days before through 365 days after the observation date. Keep up to 15 dates.',
          'Exact anniversaries contribute their calendar date once.',
        ],
      );
    },
    'calcMass',
    ['masspressure'],
  ),
  timeMethod(
    'qt',
    'Quarter timetable',
    'Where do eight successive quarter-cycle offsets fall?',
    'Round each L × i / 4 to the nearest whole count, with positive ties up.',
    [...timeFields, numberField('length', 'Cycle length · counts', '90')],
    (v) => {
      const l = num(v, 'length', 'positive');
      return timeTable(
        v,
        seq(1, 8).map((i) =>
          timeRow(
            v,
            l.mul(i).div(4).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber(),
            'Quarter ' + i,
          ),
        ),
        ['Multiply the cycle length by quarter increments from ¼ to 2.'],
      );
    },
    'calcQT',
    ['quartertheory'],
  ),
  timeMethod(
    'cyc',
    'Numeric anniversaries',
    'Which civil dates repeat at archival year offsets?',
    'Add exact calendar years and apply a recorded month-end policy.',
    [date, calendars, calendarRoll, endPolicy],
    (v) =>
      timeTable(
        v,
        dated(v, [7, 10, 14, 20, 21, 30, 49, 60, 84, 90, 100, 120], 'Year set', 'years'),
        ['Add each offset to the original anchor independently.'],
      ),
    'calcCyc',
    ['long-wave dates'],
  ),
  timeMethod(
    'dz',
    'Count windows',
    'Which dates lie within three counts of an archival centre?',
    'Project n − 3, n and n + 3 in the declared basis.',
    timeFields,
    (v) =>
      table(
        [...timeColumns, 'Window start', 'Window end'],
        [49, 90, 144, 180, 216, 270, 360].map((n) => [
          ...timeRow(v, n, 'Window set'),
          project(v, n - 3).date ?? 'Unavailable session',
          project(v, n + 3).date ?? 'Unavailable session',
        ]),
        ['The historical window has a fixed half-width of three counts.'],
      ),
    'calcDZ',
    ['death zones'],
  ),
  timeMethod(
    'sync',
    'Two-anchor overlap',
    'Which projected dates fall within three civil days?',
    'Match every pair of projected dates and calculate their civil midpoint.',
    [...timeFields, date2],
    (v) => {
      const ns = [30, 45, 60, 90, 120, 144, 180, 270, 360],
        rows: Cell[][] = [];
      for (const x of ns)
        for (const y of ns) {
          const a = project(v, x).date,
            b = project(v, y, countBasis(v), v.date2).date;
          if (!a || !b) continue;
          const at = civilEpoch(a),
            bt = civilEpoch(b),
            gap = Math.abs(at - bt) / day;
          if (gap <= 3)
            rows.push([x, a, y, b, new Date((at + bt) / 2).toISOString().slice(0, 10), gap]);
        }
      rows.sort((a, b) => String(a[4]).localeCompare(String(b[4])));
      return table(
        ['A count', 'A date', 'B count', 'B date', 'Midpoint', 'Civil gap · days'],
        rows,
        ['Report every qualifying pair. Anchor A and B use the same nine-count set.'],
      );
    },
    'calcSync',
    ['synchronization'],
  ),
  timeMethod(
    'em',
    'Geometric fractions',
    'Where do thirds, quarters and full cycles fall?',
    'Take subdivisions and multiples of a 360-count cycle.',
    timeFields,
    (v) =>
      timeTable(
        v,
        [
          ...dated(v, [120, 240], 'Thirds'),
          ...dated(v, [90, 180, 270, 360], 'Quarters'),
          ...dated(v, [360, 720], 'Full cycles'),
        ],
        ['A shared date retains each source set.'],
      ),
    'calcEmb',
    ['emblem'],
  ),
  timeMethod(
    'fibtime',
    'Fibonacci time',
    'Where do the first thirteen Fibonacci counts fall?',
    'Count Fibonacci multiples of a positive whole base unit.',
    [...timeFields, numberField('base', 'Counts per base unit', '1')],
    (v) => {
      const u = integer(v, 'base', 1, 10000);
      return timeTable(
        v,
        [1, 2, 3, ...fib].map((n) => timeRow(v, n * u, 'Fibonacci ' + n + ' × ' + u)),
        ['Use one label for every Fibonacci count, retaining its original term.'],
      );
    },
    'calcFibT',
    ['fib-time-zones'],
  ),
  define(
    'year-fractions',
    'Year fractions',
    'Time',
    math,
    'Which dates divide this interval into equal parts?',
    'Divide the actual civil-day span from one anniversary to the next.',
    [date, numberField('divisions', 'Equal divisions', '4')],
    (v) => {
      const n = integer(v, 'divisions', 1, 96),
        b = project(v, 1, 'years').date;
      if (!b) throw new CatalogError('date', 'Anniversary is unavailable.');
      const length = (civilEpoch(b) - civilEpoch(v.date)) / day;
      return table(
        ['Fraction', 'Elapsed civil days', 'Date · nearest day'],
        seq(0, n).map((i) => {
          const t = new Decimal(length).mul(i).div(n);
          return [
            i + '/' + n,
            t,
            project(v, t.toDecimalPlaces(0, Decimal.ROUND_HALF_EVEN).toNumber(), 'civil').date ??
              'Unavailable',
          ];
        }),
        [
          'Determine the exact anniversary span in civil days. Round half-even only for the displayed civil date.',
        ],
      );
    },
    ['year grid'],
  ),
];
// Make a user-supplied calendar editable wherever a selectable calendar is present.
export function supplyCustomFields(fields: Field[]): Field[] {
  return fields.some((f) => f.key === 'calendar') && !fields.some((f) => f.key === 'sessions')
    ? [...fields, ...customCalendarFields]
    : fields;
}
