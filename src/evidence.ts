import { Decimal, rotation, upperRotationGrid, ENGINE_VERSION } from './core';
import type { Decimal as DecimalInstance } from 'decimal.js';

export type EvidenceBar = {
  timestamp?: string | number;
  time?: string | number;
  open: string | number | null;
  high: string | number | null;
  low: string | number | null;
  close: string | number | null;
  volume?: string | number;
};
export type EvidenceDatasetInput = {
  bars: EvidenceBar[];
  id?: string;
  name?: string;
  symbol?: string;
  unit?: string;
  checksum?: string;
  timeframe?: string;
  timezone?: string;
  adjustment?: string;
  synthetic?: boolean;
  source?: string;
};
type StoredBar = {
  timestamp: string;
  open: string | null;
  high: string | null;
  low: string | null;
  close: string | null;
  volume?: string;
};
export type EvidenceDataset = {
  id: string;
  name: string;
  symbol: string;
  unit: string;
  timeframe: string;
  timezone: string;
  adjustment: string;
  synthetic: boolean;
  kind: 'control-higher' | 'tie' | 'walk-forward';
  originalChecksum: string | null;
  checksum: string;
  bars: StoredBar[];
};
export type AnchorRule = 'bar-close' | 'confirmed-high' | 'confirmed-low';
export type ReplaySettings = {
  horizon?: number;
  tolerancePct?: string;
  seed?: number;
  q?: string;
  u?: string;
  tick?: string;
  anchorRule?: AnchorRule;
  expectedStepMinutes?: string;
};
type FrozenSettings = Required<ReplaySettings>;
export type Fold = {
  id: number;
  train: [number, number] | null;
  validation: [number, number] | null;
  test: [number, number];
};
export type EvidenceWindow = {
  id: number;
  fold: number;
  anchorIndex: number;
  knownIndex: number;
  firstIndex: number;
  lastIndex: number;
  exclusion: string | null;
};
export type ExperimentManifest = {
  schema: 'cyphr.experiment/1';
  version: 'paired-rotation-1.0.0' | 'paired-rotation-1.1.0';
  method: 'continuous-root-rotation';
  methodVersion: string;
  engineVersion: string;
  question: string;
  origin: string;
  evidenceKind: EvidenceDataset['kind'];
  dataset: {
    id: string;
    checksum: string;
    originalChecksum: string | null;
    symbol: string;
    unit: string;
    timezone: string;
    timeframe: string;
    adjustment: string;
    firstTimestamp: string | null;
    lastTimestamp: string | null;
  };
  settings: FrozenSettings;
  orientation: string;
  methodAngle: string;
  quoteMultiplier: string;
  pricePerBarUse: string;
  outcome: string;
  metric: string;
  countBasis: string;
  calendar: string;
  toleranceMode: 'percent';
  comparator: {
    angles: [string, string];
    sides: { upper: number; lower: number };
    spacing: string;
    grid: string;
    prng: string;
    seedPolicy: string;
    fixedSeed: number;
    ensembleSeeds: number[];
  };
  folds: Fold[];
  eligibility: string;
  purgeBars: number;
  embargoBars: number;
  fit: string;
  uncertainty: {
    version: string;
    replicates: number;
    seed: number;
    blockRule: string;
    family: string[];
    correction: string;
    adequacy: {
      minimumWindows: number;
      minimumBlocks: number;
      minimumFolds: number;
      minimumDiscordant: number;
    };
    decision: string;
  };
};
export type Observation = {
  firstTouch: number | null;
  touchBars: number[];
  gapBars: number[];
  minDistance: string;
};
export type EventRow = {
  id: number;
  fold: number;
  exclusion: string | null;
  anchor: string | null;
  timestamp: string;
  methodLevel: string | null;
  methodRaw: string | null;
  twinLevel: string | null;
  bandLow: string | null;
  bandHigh: string | null;
  method: Observation | null;
  twin: Observation | null;
  unresolvedOrder: boolean;
  ensembleTouches: number;
};
export type ReplayResult = {
  status:
    | 'Insufficient data'
    | 'Inconclusive within this study'
    | 'Difference observed within this study';
  statusReason: string;
  eligible: number;
  excluded: number;
  gaps: number;
  methodTouches: number;
  twinTouches: number;
  differencePP: number | null;
  interval95: [number, number] | null;
  ensembleDifferencePP: number | null;
  ensembleInterval95: [number, number] | null;
  methodMeanLatency: number | null;
  twinMeanLatency: number | null;
  methodMeanDistance: string | null;
  twinMeanDistance: string | null;
  discordant: number;
  effectiveN: number;
  expectedBlockLength: number;
  estimatedBlocks: number;
  holmAdjustedP: number | null;
  ensemble: { seed: number; touches: number; differencePP: number | null }[];
  foldResults: {
    id: number;
    eligible: number;
    excluded: number;
    methodTouches: number;
    twinTouches: number;
  }[];
  events: EventRow[];
};
export type EvidenceRecord = {
  schema: 'cyphr.evidence/1';
  notice: 'Decision support only.';
  buildHash: string;
  dataset: EvidenceDataset;
  manifest: ExperimentManifest;
  manifestChecksum: string;
  windows: EvidenceWindow[];
  result: ReplayResult;
};
export const pairedVersion = 'paired-rotation-1.1.0';
// A price and a percentage can each span 512 integer and 512 fractional
// places. Use fixed-point products until the paired counts are decided.
const GridPrice = Decimal.clone({ precision: 2200 });
const METHOD_VERSION = 'root-rotation/1';
const FIXED_SEED = 1729;
const ENSEMBLE_SEEDS = [
  13, 97, 211, 431, 719, 1019, 1301, 1699, 2017, 2371, 2713, 3167, 3541, 3989, 4409, 4861,
];
const BOOTSTRAP_SEED = 73129;
const RUNS = 2000;
const D = (s: string | number | DecimalInstance) => new Decimal(s);
const formatGrid = (n: DecimalInstance, tick: DecimalInstance) => n.toFixed(tick.decimalPlaces());
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

// Replay materializes fixed-point text and integer tick values before scoring.
function replayDecimal(value: string | number) {
  if (String(value).length > 512) throw new Error('Replay numbers support up to 512 digits.');
  const n = D(value);
  if (!n.isFinite() || Math.abs(n.e) > 511 || n.decimalPlaces() > 512)
    throw new Error('Replay number exceeds the supported fixed-point range.');
  return n;
}

function normalizedDecimal(value: unknown, label: string, zero = false): string {
  if (typeof value !== 'string' && typeof value !== 'number')
    throw new Error(label + ' needs a finite number.');
  let n: DecimalInstance;
  try {
    n = replayDecimal(value);
  } catch {
    throw new Error(label + ' needs a finite number.');
  }
  if (!n.isFinite() || (zero ? n.lt(0) : n.lte(0)))
    throw new Error(label + ' must be ' + (zero ? 'zero or greater.' : 'positive.'));
  return n.toFixed();
}
function freezeSettings(input: ReplaySettings = {}): FrozenSettings {
  const horizon = input.horizon ?? 4,
    seed = input.seed ?? FIXED_SEED;
  if (!Number.isSafeInteger(horizon) || horizon < 1 || horizon > 365)
    throw new Error('Horizon must be a whole number from 1 to 365 bars.');
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw new Error('Seed must be a whole number from 0 to 4294967295.');
  const anchorRule = input.anchorRule ?? 'bar-close';
  if (!['bar-close', 'confirmed-high', 'confirmed-low'].includes(anchorRule))
    throw new Error('Choose a defined anchor-selection rule.');
  return {
    horizon,
    seed,
    anchorRule,
    tolerancePct: normalizedDecimal(input.tolerancePct ?? '0.05', 'Tolerance', true),
    q: normalizedDecimal(input.q ?? '1', 'Quote scale'),
    u: normalizedDecimal(input.u ?? '2.5', 'Price per bar'),
    tick: normalizedDecimal(input.tick ?? '0.01', 'Tick'),
    expectedStepMinutes: input.expectedStepMinutes
      ? normalizedDecimal(input.expectedStepMinutes, 'Expected spacing')
      : '',
  };
}
function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    return (
      '{' +
      Object.keys(o)
        .sort()
        .map((k) => JSON.stringify(k) + ':' + canonical(o[k]))
        .join(',') +
      '}'
    );
  }
  return JSON.stringify(value);
}
async function digest(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(canonical(value));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}
function mulberry32(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = Math.imul(value ^ (value >>> 15), value | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
}
function perAnchorSeed(seed: number, timestamp: string): number {
  let value = 2166136261;
  for (const c of seed + '/' + timestamp) value = Math.imul(value ^ c.charCodeAt(0), 16777619);
  return value >>> 0;
}
function sampleIndex(count: bigint, random: () => number): bigint {
  if (count <= 1n) return 0n;
  const bits = (count - 1n).toString(2).length;
  const mask = (1n << BigInt(bits)) - 1n,
    words = Math.ceil(bits / 32);
  for (;;) {
    let value = 0n;
    for (let i = 0; i < words; i++) value = (value << 32n) | BigInt(random());
    value &= mask;
    if (value < count) return value;
  }
}
function normalizedBar(bar: EvidenceBar): StoredBar {
  if (!bar || typeof bar !== 'object') throw new Error('Every OHLC row must be an object.');
  const original = bar.timestamp ?? bar.time;
  if (original === undefined || original === null || original === '')
    throw new Error('Every bar needs a timestamp.');
  if (
    typeof original === 'string' &&
    !/^\d{4}-\d{2}-\d{2}$/.test(original) &&
    !/(Z|[+-]\d{2}:?\d{2})$/i.test(original)
  )
    throw new Error('Timezone offset required at ' + original + '.');
  const time = typeof original === 'number' ? new Date(original) : new Date(String(original));
  if (!Number.isFinite(time.getTime())) throw new Error('A bar contains an invalid timestamp.');
  const out: StoredBar = {
    timestamp: time.toISOString(),
    open: null,
    high: null,
    low: null,
    close: null,
  };
  for (const field of ['open', 'high', 'low', 'close'] as const) {
    if (bar[field] === null || bar[field] === undefined || String(bar[field]).trim() === '')
      continue;
    try {
      const n = replayDecimal(bar[field] as string | number);
      out[field] = n.toFixed();
    } catch {
      throw new Error('Invalid ' + field + ' at ' + out.timestamp + '.');
    }
  }
  if (out.high !== null && out.low !== null) {
    const hi = D(out.high),
      lo = D(out.low);
    if (hi.lt(lo) || [out.open, out.close].some((x) => x !== null && (D(x).lt(lo) || D(x).gt(hi))))
      throw new Error('Unordered OHLC at ' + out.timestamp + '.');
  }
  if (bar.volume !== undefined) out.volume = normalizedDecimal(bar.volume, 'Volume', true);
  return out;
}
async function datasetFrom(
  input: EvidenceDatasetInput,
  kind: EvidenceDataset['kind'],
): Promise<EvidenceDataset> {
  if (!input || !Array.isArray(input.bars))
    throw new Error('A dataset with time-ordered OHLC bars is required.');
  const bars = input.bars.map(normalizedBar);
  for (let i = 1; i < bars.length; i++)
    if (bars[i].timestamp <= bars[i - 1].timestamp)
      throw new Error('OHLC timestamps must be unique and chronological.');
  const checksum = await digest(bars);
  return {
    id: input.id || 'local-' + checksum.slice(0, 12),
    name: input.name || input.symbol || 'Local dataset',
    symbol: input.symbol || 'Manual instrument',
    unit: input.unit || 'points',
    timeframe: input.timeframe || 'Observed bars',
    timezone: input.timezone || 'UTC',
    adjustment: input.adjustment || 'Unspecified',
    synthetic: kind !== 'walk-forward' || input.synthetic === true || input.source === 'synthetic',
    kind,
    originalChecksum: input.checksum || null,
    checksum,
    bars,
  };
}
function fixtureBars(seed: number): EvidenceBar[] {
  const data: EvidenceBar[] = [];
  for (let i = 0; i < 24; i++) {
    // Each window has a distinct stream. OHLC generation never reads comparator levels.
    const rand = mulberry32(perAnchorSeed(seed, 'fixture-window-' + i));
    const unit = () => rand() / 4294967296;
    const anchor = 23450,
      range = 49 + unit() * 142;
    let prev = anchor;
    for (let j = 0; j <= 4; j++) {
      const open = j === 0 ? anchor : prev;
      const close =
        j === 0 ? anchor : anchor + range * [0.26, 0.57, 1, 0.74][j - 1] + (unit() - 0.5) * 5;
      const high = Math.max(open, close) + 1 + unit() * 4,
        low = Math.min(open, close) - 1 - unit() * 4;
      data.push({
        timestamp: new Date(Date.UTC(2026, 8, i + 1, 10, j)).toISOString(),
        open: open.toFixed(2),
        high: high.toFixed(2),
        low: low.toFixed(2),
        close: close.toFixed(2),
      });
      prev = close;
    }
  }
  return data;
}
function buildFolds(dataset: EvidenceDataset, s: FrozenSettings): Fold[] {
  const n = dataset.bars.length;
  if (!n) return [];
  if (dataset.kind !== 'walk-forward')
    return [{ id: 1, train: null, validation: null, test: [0, n - 1] }];
  const validation = Math.max(s.horizon + 1, Math.floor(n * 0.12));
  const start = Math.max(Math.floor(n * 0.5), 2 * s.horizon + validation + 1);
  if (start >= n) return [];
  const count = Math.min(3, Math.max(1, Math.floor((n - start) / (s.horizon + 1))));
  return Array.from({ length: count }, (_, i) => {
    const first = start + Math.floor(((n - start) * i) / count),
      last = start + Math.floor(((n - start) * (i + 1)) / count) - 1;
    const validLast = first - s.horizon - 1,
      validFirst = validLast - validation + 1;
    return {
      id: i + 1,
      train: [0, validFirst - s.horizon - 1],
      validation: [validFirst, validLast],
      test: [first, last],
    } as Fold;
  });
}
const WALK_ELIGIBILITY =
  'Chronological expanding train and validation. Disjoint forward windows follow confirmation. Incomplete or missing windows are excluded for both arms.';
const PIVOT_ELIGIBILITY =
  WALK_ELIGIBILITY +
  ' All five pivot bars must have complete OHLC. Any declared cadence applies from the first pivot bar through the final forward bar.';

// Eligibility is part of the checksummed manifest. Earlier pivot records checked
// the declared spacing only from confirmation onward.
export function usesLegacyPivotEligibility(m: ExperimentManifest): boolean {
  return (
    m.evidenceKind === 'walk-forward' &&
    m.settings?.anchorRule !== 'bar-close' &&
    m.eligibility === WALK_ELIGIBILITY
  );
}
function manifestFor(
  d: EvidenceDataset,
  s: FrozenSettings,
  legacyPivot: boolean,
  version: ExperimentManifest['version'],
): ExperimentManifest {
  const demo = d.kind !== 'walk-forward';
  return {
    schema: 'cyphr.experiment/1',
    version,
    method: 'continuous-root-rotation',
    methodVersion: METHOD_VERSION,
    engineVersion: ENGINE_VERSION,
    question:
      'How often does at least one forward bar touch the upper +90° level, compared with one matched upper level?',
    origin: 'Gann-derived (modern)',
    evidenceKind: d.kind,
    dataset: {
      id: d.id,
      checksum: d.checksum,
      originalChecksum: d.originalChecksum,
      symbol: d.symbol,
      unit: d.unit,
      timezone: d.timezone,
      timeframe: d.timeframe,
      adjustment: d.adjustment,
      firstTimestamp: d.bars[0]?.timestamp ?? null,
      lastTimestamp: d.bars.at(-1)?.timestamp ?? null,
    },
    settings: s,
    orientation: 'Positive counterclockwise from east',
    methodAngle: '90',
    quoteMultiplier: '1',
    pricePerBarUse: 'Recorded for the study. The price-only construction uses q and m.',
    outcome:
      'Inclusive high–low intersection with a level-specific tolerance band. First touch once per forward window.',
    metric: 'Anchor windows with a touch / eligible paired anchor windows',
    countBasis: 'Observed bars after knownAt, first bar numbered 1',
    calendar: demo
      ? 'Synthetic four-bar windows / 1'
      : s.expectedStepMinutes
        ? 'Continuous cadence, ' + s.expectedStepMinutes + ' minutes'
        : 'Imported observations in timestamp order',
    toleranceMode: 'percent',
    comparator: {
      angles: ['45', '135'],
      sides: { upper: 1, lower: 0 },
      spacing: 'One upper level per anchor. No interlevel spacing.',
      grid: s.tick,
      prng: 'Mulberry32 / 1 + FNV-1a seed derivation / 1',
      seedPolicy:
        'Hash seed and anchor timestamp. Sample a uniform integer tick by rejection over the closed +45° to +135° band. Both constructions use half-even tick rounding.',
      fixedSeed: s.seed,
      ensembleSeeds: [...ENSEMBLE_SEEDS],
    },
    folds: buildFolds(d, s),
    eligibility: demo
      ? '24 independently generated four-bar windows, each with its own known anchor.'
      : s.anchorRule === 'bar-close' || legacyPivot
        ? WALK_ELIGIBILITY
        : PIVOT_ELIGIBILITY,
    purgeBars: demo ? 0 : s.horizon,
    embargoBars: demo ? 0 : s.horizon,
    fit: 'The rotation, comparator and tolerance are fixed before evaluation. Training and validation partitions use the same fixed conventions.',
    uncertainty: {
      version: version === pairedVersion ? 'paired-stationary-block/2' : 'paired-stationary-block/1',
      replicates: RUNS,
      seed: BOOTSTRAP_SEED,
      blockRule: demo
        ? 'Independent generated windows, mean block length 1.'
        : 'Within each fold, circular stationary blocks with mean length ceil(cuberoot(eligible windows)), minimum 2.',
      family: ['upper +90° against the prespecified comparator ensemble'],
      correction:
        'Holm, two-sided centered paired block bootstrap. One registered construction per experiment.',
      adequacy: { minimumWindows: 80, minimumBlocks: 12, minimumFolds: 3, minimumDiscordant: 8 },
      decision:
        (version === pairedVersion
          ? 'Intervals require variation in the corresponding paired differences within a fold. Without ensemble variation, withhold the p-value and report Insufficient data. '
          : '') +
        'Synthetic data or inadequate held-out coverage returns Insufficient data. Otherwise the paired ensemble interval must exclude zero and the Holm-adjusted p must be below 0.05 for Difference observed within this study.',
    },
  };
}
function complete(
  bar: StoredBar | undefined,
): bar is StoredBar & { open: string; high: string; low: string; close: string } {
  return !!bar && bar.open !== null && bar.high !== null && bar.low !== null && bar.close !== null;
}
function isPivot(bars: StoredBar[], known: number, dir: AnchorRule): boolean {
  if (known < 4) return false;
  const values = bars.slice(known - 4, known + 1).map((b) => b.close);
  if (values.some((x) => x === null)) return false;
  const centre = D(values[2]!);
  return values.every(
    (v, i) => i === 2 || (dir === 'confirmed-high' ? centre.gt(v!) : centre.lt(v!)),
  );
}
function windowsFor(d: EvidenceDataset, m: ExperimentManifest): EvidenceWindow[] {
  const windows: EvidenceWindow[] = [];
  const s = m.settings,
    pivot = s.anchorRule !== 'bar-close',
    checkPivotBars = pivot && !usesLegacyPivotEligibility(m),
    stepMs = s.expectedStepMinutes ? D(s.expectedStepMinutes).mul(60000).toNumber() : null;
  for (const fold of m.folds) {
    const [start, end] = fold.test;
    let known = start;
    while (known <= end) {
      if (pivot && !isPivot(d.bars, known, s.anchorRule)) {
        known++;
        continue;
      }
      const anchorIndex = pivot ? known - 2 : known,
        firstIndex = known + 1,
        lastIndex = known + s.horizon;
      let exclusion: string | null = null;
      if (!complete(d.bars[anchorIndex]) || !complete(d.bars[known]))
        exclusion = 'Missing anchor observation';
      else if (D(d.bars[anchorIndex].close!).lte(0)) exclusion = 'Anchor outside price domain';
      else if (lastIndex > end) exclusion = 'Incomplete forward horizon at fold end';
      else {
        // Keep the same scheduled window if a pivot spans a gap. Exclude both
        // arms without searching for a replacement pivot inside that horizon.
        const firstRequired = checkPivotBars ? known - 4 : known;
        for (let i = firstRequired; i <= lastIndex; i++) {
          if (!complete(d.bars[i])) {
            exclusion = i < firstIndex ? 'Missing pivot OHLC' : 'Missing forward OHLC';
            break;
          }
          if (
            i > firstRequired &&
            stepMs !== null &&
            Date.parse(d.bars[i].timestamp) - Date.parse(d.bars[i - 1].timestamp) !== stepMs
          ) {
            exclusion = 'Missing bar on declared cadence';
            break;
          }
        }
      }
      windows.push({
        id: windows.length + 1,
        fold: fold.id,
        anchorIndex,
        knownIndex: known,
        firstIndex,
        lastIndex,
        exclusion,
      });
      known = lastIndex + 1;
    }
  }
  return windows;
}
type Candle = {
  open: DecimalInstance;
  high: DecimalInstance;
  low: DecimalInstance;
  close: DecimalInstance;
};
function candles(bars: StoredBar[]): Candle[] {
  return bars.map((b) => ({
    open: D(b.open!),
    high: D(b.high!),
    low: D(b.low!),
    close: D(b.close!),
  }));
}
function observe(
  level: DecimalInstance,
  pct: DecimalInstance,
  forward: Candle[],
  previous: DecimalInstance,
): Observation {
  const tolerance = level.abs().mul(pct).times('0.01'),
    bottom = level.minus(tolerance),
    top = level.plus(tolerance);
  let prior = previous,
    min: DecimalInstance | null = null;
  const touchBars: number[] = [],
    gapBars: number[] = [];
  forward.forEach((b, i) => {
    const touches = b.low.lte(top) && b.high.gte(bottom);
    if (touches) touchBars.push(i + 1);
    else if ((prior.lt(bottom) && b.open.gt(top)) || (prior.gt(top) && b.open.lt(bottom)))
      gapBars.push(i + 1);
    const distance = b.high.lt(level)
      ? level.minus(b.high)
      : b.low.gt(level)
        ? level.minus(b.low).abs()
        : D(0);
    if (min === null || distance.lt(min)) min = distance;
    prior = b.close;
  });
  return {
    firstTouch: touchBars[0] ?? null,
    touchBars,
    gapBars,
    minDistance: (min ?? D(0)).toFixed(),
  };
}
export function observeLevel(
  level: string,
  pct: string,
  forward: EvidenceBar[],
  priorClose: string,
): Observation {
  if (!forward.length) throw new Error('A forward window needs at least one bar.');
  const stored = forward.map(normalizedBar);
  if (!stored.every(complete)) throw new Error('Missing forward OHLC');
  return observe(
    D(level),
    D(normalizedDecimal(pct, 'Tolerance', true)),
    candles(stored),
    D(priorClose),
  );
}
// Version 1.0 snapped a 50-significant-digit trace. Keep that path
// exclusively to verify an archived ledger without revising its results.
function rawRotation(p: string, angle: string, q: string, tick: string): string {
  const r = rotation(p, angle, q, '1', tick);
  if (r.status !== 'ok' || r.raw === null) throw new Error('Outside root domain');
  return r.raw;
}
function legacyGrid(price: string, s: FrozenSettings) {
  const tick = D(s.tick),
    raw = rawRotation(price, '90', s.q, s.tick);
  const method = D(raw).div(tick).toDecimalPlaces(0, Decimal.ROUND_HALF_EVEN).mul(tick);
  const first = BigInt(
    D(rawRotation(price, '45', s.q, s.tick))
      .div(tick)
      .ceil()
      .toFixed(0),
  );
  const last = BigInt(
    D(rawRotation(price, '135', s.q, s.tick))
      .div(tick)
      .floor()
      .toFixed(0),
  );
  return { raw, method, first, last };
}
function makeGrid(price: string, s: FrozenSettings, version: ExperimentManifest['version']) {
  const legacy = version !== pairedVersion;
  const tick = legacy ? D(s.tick) : new GridPrice(s.tick);
  const { raw, first, last, method } = legacy
    ? legacyGrid(price, s)
    : upperRotationGrid(price, s.q, s.tick);
  if (last < first) return null;
  const at = (idx: bigint) => tick.mul(idx.toString());
  return {
    raw,
    method: typeof method === 'bigint' ? at(method) : method,
    low: formatGrid(at(first), tick),
    high: formatGrid(at(last), tick),
    draw: (seed: number, time: string) =>
      at(first + sampleIndex(last - first + 1n, mulberry32(perAnchorSeed(seed, time)))),
  };
}
export function holmAdjust(pValues: number[]): number[] {
  if (pValues.some((p) => !Number.isFinite(p) || p < 0 || p > 1))
    throw new Error('Holm inputs must be probabilities from 0 to 1.');
  const sorted = pValues.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p);
  const out = Array<number>(sorted.length);
  let last = 0;
  sorted.forEach(({ p, i }, rank) => {
    last = Math.max(last, Math.min(1, p * (sorted.length - rank)));
    out[i] = last;
  });
  return out;
}
function quantile(sorted: number[], p: number): number {
  const pos = (sorted.length - 1) * p,
    i = Math.floor(pos);
  return sorted[i] + (sorted[Math.min(i + 1, sorted.length - 1)] - sorted[i]) * (pos - i);
}
function bootstrap(
  groups: { fixed: number[]; ensemble: number[] }[],
  blockLength: number,
  runs: number,
  seed: number,
) {
  const count = groups.reduce((n, g) => n + g.fixed.length, 0);
  if (!count) return { fixed: null, ensemble: null, p: null };
  const rand = mulberry32(seed),
    uniform = () => rand() / 4294967296;
  const fixed: number[] = [],
    ensemble: number[] = [];
  const original =
    groups.reduce((total, g) => total + g.ensemble.reduce((a, b) => a + b, 0), 0) / count;
  let extreme = 0;
  for (let k = 0; k < runs; k++) {
    let f = 0,
      e = 0;
    for (const g of groups) {
      const n = g.fixed.length;
      if (!n) continue;
      let pos = Math.floor(uniform() * n);
      for (let i = 0; i < n; i++) {
        if (i) pos = uniform() < 1 / blockLength ? Math.floor(uniform() * n) : (pos + 1) % n;
        f += g.fixed[pos];
        e += g.ensemble[pos];
      }
    }
    fixed.push((100 * f) / count);
    ensemble.push((100 * e) / count);
    if (Math.abs(e / count - original) >= Math.abs(original) - 1e-12) extreme++;
  }
  const interval = (x: number[]): [number, number] => {
    x.sort((a, b) => a - b);
    return [quantile(x, 0.025), quantile(x, 0.975)];
  };
  return { fixed: interval(fixed), ensemble: interval(ensemble), p: (extreme + 1) / (runs + 1) };
}
function effectiveN(groups: number[][]): number {
  let total = 0;
  for (const group of groups) {
    const n = group.length;
    if (!n) continue;
    const mean = group.reduce((a, b) => a + b, 0) / n;
    const variance = group.reduce((a, v) => a + (v - mean) ** 2, 0);
    if (variance === 0) {
      total += n;
      continue;
    }
    let serial = 0;
    for (let lag = 1; lag <= Math.min(Math.floor(n / 3), Math.ceil(Math.sqrt(n))); lag++) {
      let cov = 0;
      for (let i = lag; i < n; i++) cov += (group[i] - mean) * (group[i - lag] - mean);
      if (cov <= 0) break;
      serial += cov / variance;
    }
    total += clamp(n / (1 + 2 * serial), 1, n);
  }
  return total;
}
function score(d: EvidenceDataset, m: ExperimentManifest, windows: EvidenceWindow[]): ReplayResult {
  const events: EventRow[] = [],
    s = m.settings,
    pct = D(s.tolerancePct),
    tick = D(s.tick);
  const groups = m.folds.map(() => ({ fixed: [] as number[], ensemble: [] as number[] }));
  const foldResults = m.folds.map((f) => ({
    id: f.id,
    eligible: 0,
    excluded: 0,
    methodTouches: 0,
    twinTouches: 0,
  }));
  const seedCounts = m.comparator.ensembleSeeds.map(() => 0);
  let methodTouches = 0,
    twinTouches = 0,
    discordant = 0,
    gaps = 0,
    methodTime = 0,
    twinTime = 0,
    methodDistance = D(0),
    twinDistance = D(0);
  for (const w of windows) {
    const anchor = d.bars[w.anchorIndex],
      fold = foldResults[w.fold - 1];
    const row: EventRow = {
      id: w.id,
      fold: w.fold,
      exclusion: w.exclusion,
      anchor: anchor?.close ?? null,
      timestamp: anchor?.timestamp ?? '',
      methodLevel: null,
      methodRaw: null,
      twinLevel: null,
      bandLow: null,
      bandHigh: null,
      method: null,
      twin: null,
      unresolvedOrder: false,
      ensembleTouches: 0,
    };
    const grid = !row.exclusion && row.anchor ? makeGrid(row.anchor, s, m.version) : null;
    if (!grid) {
      row.exclusion ??= 'No admissible comparator tick';
      fold.excluded++;
      events.push(row);
      continue;
    }
    const forward = candles(d.bars.slice(w.firstIndex, w.lastIndex + 1)),
      previous = D(d.bars[w.knownIndex].close!);
    const twin = grid.draw(s.seed, row.timestamp);
    row.methodRaw = grid.raw;
    row.methodLevel = formatGrid(grid.method, tick);
    row.twinLevel = formatGrid(twin, tick);
    row.bandLow = grid.low;
    row.bandHigh = grid.high;
    row.method = observe(grid.method, pct, forward, previous);
    row.twin = observe(twin, pct, forward, previous);
    row.unresolvedOrder =
      row.method.firstTouch !== null && row.method.firstTouch === row.twin.firstTouch;
    const a = +(row.method.firstTouch !== null),
      b = +(row.twin.firstTouch !== null);
    methodTouches += a;
    twinTouches += b;
    discordant += +(a !== b);
    gaps += row.method.gapBars.length + row.twin.gapBars.length;
    methodTime += row.method.firstTouch ?? 0;
    twinTime += row.twin.firstTouch ?? 0;
    methodDistance = methodDistance.plus(row.method.minDistance);
    twinDistance = twinDistance.plus(row.twin.minDistance);
    m.comparator.ensembleSeeds.forEach((seed, j) => {
      const level = grid.draw(seed, row.timestamp);
      const margin = level.abs().mul(pct).times('0.01'),
        lo = level.minus(margin),
        hi = level.plus(margin);
      if (forward.some((bar) => bar.low.lte(hi) && bar.high.gte(lo))) {
        seedCounts[j]++;
        row.ensembleTouches++;
      }
    });
    fold.eligible++;
    fold.methodTouches += a;
    fold.twinTouches += b;
    groups[w.fold - 1].fixed.push(a - b);
    groups[w.fold - 1].ensemble.push(a - row.ensembleTouches / seedCounts.length);
    events.push(row);
  }
  const eligible = foldResults.reduce((sum, f) => sum + f.eligible, 0);
  const block = d.kind === 'walk-forward' ? Math.max(2, Math.ceil(Math.cbrt(eligible))) : 1;
  // A bootstrap that cannot move its estimate cannot assess uncertainty.
  // Distinct fold means alone do not help, since draws never cross folds.
  const estimable = (arm: 'fixed' | 'ensemble') =>
    m.version !== pairedVersion || groups.some((g) => g[arm].some((x) => x !== g[arm][0]));
  const fixedVaries = estimable('fixed');
  const ensembleVaries = estimable('ensemble');
  const unc = fixedVaries || ensembleVaries
    ? bootstrap(groups, block, m.uncertainty.replicates, m.uncertainty.seed)
    : { fixed: null, ensemble: null, p: null };
  const p = !ensembleVaries || unc.p === null ? null : holmAdjust([unc.p])[0];
  const adequate = m.uncertainty.adequacy;
  const sufficient =
    !d.synthetic &&
    ensembleVaries &&
    eligible >= adequate.minimumWindows &&
    eligible / block >= adequate.minimumBlocks &&
    foldResults.filter((f) => f.eligible > 0).length >= adequate.minimumFolds &&
    discordant >= adequate.minimumDiscordant;
  const different = !!(
    unc.ensemble &&
    (unc.ensemble[0] > 0 || unc.ensemble[1] < 0) &&
    p !== null &&
    p < 0.05
  );
  const status = !sufficient
    ? 'Insufficient data'
    : different
      ? 'Difference observed within this study'
      : 'Inconclusive within this study';
  const statusReason = d.synthetic
    ? 'Synthetic observations illustrate the scoring rule.'
    : !sufficient
      ? eligible > 0 && !ensembleVaries
        ? 'No within-fold variation in the paired ensemble differences. Resampling cannot estimate uncertainty.'
        : 'The held-out windows do not meet the registered adequacy rule.'
      : different
        ? 'The paired ensemble interval excludes zero and the adjusted test meets its registered threshold.'
        : 'The paired ensemble interval or adjusted test includes an inconclusive outcome.';
  const tTotal = seedCounts.reduce((a, b) => a + b, 0);
  return {
    status,
    statusReason,
    eligible,
    excluded: events.length - eligible,
    gaps,
    methodTouches,
    twinTouches,
    differencePP: eligible ? (100 * (methodTouches - twinTouches)) / eligible : null,
    interval95: fixedVaries ? unc.fixed : null,
    ensembleDifferencePP: eligible
      ? (100 * (methodTouches - tTotal / seedCounts.length)) / eligible
      : null,
    ensembleInterval95: ensembleVaries ? unc.ensemble : null,
    discordant,
    effectiveN: d.kind === 'walk-forward' ? effectiveN(groups.map((g) => g.ensemble)) : eligible,
    expectedBlockLength: block,
    estimatedBlocks: eligible / block,
    holmAdjustedP: p,
    methodMeanLatency: methodTouches ? methodTime / methodTouches : null,
    twinMeanLatency: twinTouches ? twinTime / twinTouches : null,
    methodMeanDistance: eligible ? methodDistance.div(eligible).toFixed() : null,
    twinMeanDistance: eligible ? twinDistance.div(eligible).toFixed() : null,
    ensemble: m.comparator.ensembleSeeds.map((seed, j) => ({
      seed,
      touches: seedCounts[j],
      differencePP: eligible ? (100 * (methodTouches - seedCounts[j])) / eligible : null,
    })),
    foldResults,
    events,
  };
}
async function execute(
  d: EvidenceDataset,
  s: FrozenSettings,
  legacyPivot = false,
  version: ExperimentManifest['version'] = pairedVersion,
): Promise<EvidenceRecord> {
  const manifest = manifestFor(d, s, legacyPivot, version),
    windows = windowsFor(d, manifest);
  const manifestChecksum = await digest({ manifest, windows });
  const result = score(d, manifest, windows);
  return {
    schema: 'cyphr.evidence/1',
    notice: 'Decision support only.',
    buildHash: typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'source',
    dataset: d,
    manifest,
    manifestChecksum,
    windows,
    result,
  };
}
// Independent generator seeds identify the two authored interface fixtures.
export const FIXTURE_DATA_SEEDS = { reversed: 3, tie: 57 };
export async function createFixture(
  mode: 'reversed' | 'tie' = 'reversed',
): Promise<EvidenceRecord> {
  const kind = mode === 'tie' ? 'tie' : 'control-higher';
  const d = await datasetFrom(
    {
      id: 'synthetic-four-bars-' + kind + '-v1',
      name: mode === 'tie' ? 'Tied replay' : 'Matched replay',
      symbol: 'Synthetic study',
      unit: 'points',
      timeframe: '1 minute',
      timezone: 'UTC',
      adjustment: 'Artificial OHLC, unadjusted',
      synthetic: true,
      bars: fixtureBars(FIXTURE_DATA_SEEDS[mode]),
    },
    kind,
  );
  return execute(d, freezeSettings());
}
export async function createWalkForward(
  dataset: EvidenceDatasetInput,
  settings: ReplaySettings = {},
): Promise<EvidenceRecord> {
  const s = freezeSettings(settings);
  return execute(await datasetFrom(dataset, 'walk-forward'), s);
}
export async function runFromRecord(input: unknown): Promise<EvidenceRecord> {
  if (!input || typeof input !== 'object')
    throw new Error('Choose a GRATICULE Evidence JSON file.');
  const original = input as EvidenceRecord;
  if (
    original.schema !== 'cyphr.evidence/1' ||
    ![pairedVersion, 'paired-rotation-1.0.0'].includes(original.manifest?.version) ||
    !Array.isArray(original.dataset?.bars) ||
    !Array.isArray(original.windows) ||
    !original.result
  )
    throw new Error('Unsupported or incomplete Evidence record.');
  const kind = original.dataset.kind;
  if (!['walk-forward', 'control-higher', 'tie'].includes(kind))
    throw new Error('Unknown dataset kind.');
  const d = await datasetFrom(
    { ...original.dataset, checksum: original.dataset.originalChecksum ?? undefined },
    kind,
  );
  if (d.checksum !== original.dataset.checksum)
    throw new Error('Dataset checksum mismatch. Check the OHLC rows.');
  const savedHash = await digest({ manifest: original.manifest, windows: original.windows });
  if (savedHash !== original.manifestChecksum)
    throw new Error('The saved experiment manifest or window boundaries have changed.');
  const replay = await execute(
    d,
    freezeSettings(original.manifest.settings),
    original.manifest.version !== pairedVersion && usesLegacyPivotEligibility(original.manifest),
    original.manifest.version,
  );
  if (replay.manifestChecksum !== original.manifestChecksum)
    throw new Error('The saved conventions or eligible windows differ from this engine version.');
  if (canonical(replay.result) !== canonical(original.result))
    throw new Error('The event ledger differs from the recorded result.');
  return {
    ...replay,
    buildHash: typeof original.buildHash === 'string' ? original.buildHash : replay.buildHash,
  };
}

// Both records come from the worker. A changed exclusion is meaningful, but
// a different observation period would not be a paired comparison.
export function changedWindows(saved: EvidenceRecord, current: EvidenceRecord): number[] {
  if (
    saved.dataset.checksum !== current.dataset.checksum ||
    saved.dataset.kind !== current.dataset.kind ||
    canonical(saved.manifest.settings) !== canonical(current.manifest.settings)
  ) throw Error('This comparison needs the same inputs and observations.');
  const mismatch = 'The windows do not cover the same observations.';
  if (saved.windows.length !== current.windows.length) throw Error(mismatch);
  const changed: number[] = [];
  for (const [i, w] of saved.windows.entries()) {
    const other = current.windows[i];
    if (w.id !== other.id || w.fold !== other.fold || w.anchorIndex !== other.anchorIndex ||
        w.knownIndex !== other.knownIndex || w.firstIndex !== other.firstIndex ||
        w.lastIndex !== other.lastIndex) throw Error(mismatch);
    if (canonical(saved.result.events[i]) !== canonical(current.result.events[i]))
      changed.push(w.id);
  }
  return changed;
}
