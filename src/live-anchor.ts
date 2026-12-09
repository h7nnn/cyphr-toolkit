import { Decimal, pivots, type Pivot } from './core';
import { ending, observedWindow, type Market, type MarketTape } from './live-feed';
import type { Bar } from './data';
import { choiceState, type AnchorChoice } from './anchor-choice';
const D = (v: string | number) => new Decimal(v);
const iso = (n: number) => new Date(n).toISOString();

export interface Anchor {
  kind: 'high' | 'low' | 'opening';
  at: number;
  known: number;
  scaleKnown: number | null;
  price: string;
  scale: string | null;
  calibration: string;
  sign: 1 | -1;
}
export interface WalkCheck {
  hits: number;
  baseline: number;
  ruleOnly: number;
  baselineOnly: number;
  eligible: number;
  omitted: number;
  first: string;
  last: string;
}
export function atrAt(b: Bar[], index: number): string | null {
  if (index < 13) return null;
  let total = D(0);
  for (let i = index - 13; i <= index; i++) {
    const prev = i ? b[i - 1].close : b[i].open;
    total = total.plus(
      Decimal.max(
        D(b[i].high).minus(b[i].low),
        D(b[i].high).minus(prev).abs(),
        D(b[i].low).minus(prev).abs(),
      ),
    );
  }
  return total.gt(0) ? total.div(14).toSignificantDigits(18).toString() : null;
}

/** Events are assigned to the close of the confirmation bar; the pivot price never moves retroactively. */
export function confirmedSwings(b: Bar[], minutes?: number): Pivot[] {
  const events: Pivot[] = [],
    closes = b.map((row) => D(row.close));
  let first = 0;
  while (first < b.length) {
    let last = first;
    while (last + 1 < b.length && closes[last + 1].eq(closes[first])) last++;
    if (
      first >= 2 &&
      last + 2 < b.length &&
      (!minutes ||
        Date.parse(b[last + 2].timestamp) - Date.parse(b[first - 2].timestamp) ===
          (last - first + 4) * minutes * 60000)
    ) {
      const sides = [first - 2, first - 1, last + 1, last + 2].map((i) =>
        closes[first].cmp(closes[i]),
      );
      const kind = sides.every((s) => s > 0)
        ? 'high'
        : sides.every((s) => s < 0)
          ? 'low'
          : undefined;
      if (kind)
        events.push({
          kind,
          pivotAt: last,
          knownAt: last + 2,
          firstEligible: last + 3,
          price: closes[last].toString(),
        });
    }
    first = last + 1;
  }
  return events;
}
export function anchorTimeline(b: Bar[], minutes?: number, legacy = false) {
  if (!b.length) throw Error('Auto analysis needs a completed candle.');
  const events = legacy
    ? pivots(
        b.map((x) => x.close),
        2,
      )
    : confirmedSwings(b, minutes);
  const track: Anchor[] = [];
  let current: Anchor = {
    kind: 'opening',
    at: 0,
    known: 0,
    scaleKnown: null,
    price: b[0].open,
    scale: null,
    calibration: 'Awaiting a measured scale',
    sign: 1,
  };
  let lastHigh: Pivot | undefined,
    lastLow: Pivot | undefined,
    next = 0;
  for (let i = 0; i < b.length; i++) {
    const pivot = events[next];
    if (pivot?.knownAt === i) {
      next++;
      const opposite = pivot.kind === 'high' ? lastLow : lastHigh;
      const measured = opposite
        ? D(pivot.price)
            .minus(opposite.price)
            .abs()
            .div(pivot.pivotAt - opposite.pivotAt)
        : null;
      const fromLeg = !!measured?.gt(0);
      const scale = fromLeg ? measured!.toSignificantDigits(18).toString() : atrAt(b, i);
      current = {
        kind: pivot.kind,
        price: pivot.price,
        at: pivot.pivotAt,
        known: i,
        sign: pivot.kind === 'low' ? 1 : -1,
        scale,
        scaleKnown: scale ? i : null,
        calibration: fromLeg ? 'Opposite confirmed swings' : '14-bar mean true range',
      };
      if (pivot.kind === 'high') lastHigh = pivot;
      else lastLow = pivot;
    } else if (!current.scale && i >= 13) {
      const scale = atrAt(b, i);
      if (scale)
        current = { ...current, scale, scaleKnown: i, calibration: '14-bar mean true range' };
    }
    track.push(current);
  }
  return { track, events };
}
export function selectedAnchor(
  b: Bar[],
  minutes: number,
  events: Pivot[],
  auto: Anchor,
  manual?: AnchorChoice,
) {
  const at = manual ? b.findIndex((row) => Date.parse(row.timestamp) === manual.time * 1000) : -1;
  const state = choiceState(manual, ending(b[b.length - 1], minutes) / 1000, at >= 0);
  if (!manual || state !== 'manual') return { anchor: auto, state };
  const price = b[at][manual.field];
  const opposite = events
    .filter(
      (e) => e.knownAt <= at && e.pivotAt < at && e.kind === (manual.sign === 1 ? 'high' : 'low'),
    )
    .at(-1);
  const measured =
    opposite &&
    D(price)
      .minus(opposite.price)
      .abs()
      .div(at - opposite.pivotAt);
  let scale = measured?.gt(0) ? measured.toSignificantDigits(18).toString() : null;
  let scaleKnown: number | null = scale ? at : null;
  const calibration = scale ? 'Earlier opposite confirmed swing' : '14-bar mean true range';
  if (!scale)
    for (let i = Math.max(13, at); i < b.length; i++) {
      scale = atrAt(b, i);
      if (scale) {
        scaleKnown = i;
        break;
      }
    }
  const anchor: Anchor = {
    kind: manual.sign === 1 ? 'low' : 'high',
    at,
    known: at,
    price,
    sign: manual.sign,
    scale,
    scaleKnown,
    calibration,
  };
  return { anchor, state };
}
export function closeChange(b: Bar[], track: Anchor[], minutes: number) {
  const i = b.length - 1,
    anchor = track[i],
    prev = track[i - 1];
  const at = Date.parse(b[anchor.at].timestamp),
    cutoff = ending(b[i], minutes);
  const side = (n: number) => {
    const ray = fanAt(track[n], n);
    return ray ? D(b[n].close).cmp(ray) : null;
  };
  return {
    cutoff,
    previous: i ? ending(b[i - 1], minutes) : null,
    at,
    kind: anchor.kind,
    changed: !!prev && (prev.at !== anchor.at || prev.kind !== anchor.kind),
    side: side(i),
    previousSide:
      i && prev.at === anchor.at && ending(b[i - 1], minutes) === Date.parse(b[i].timestamp)
        ? side(i - 1)
        : null,
    gap: !!i && ending(b[i - 1], minutes) !== Date.parse(b[i].timestamp),
  };
}
export function fanAt(a: Anchor, i: number) {
  return a.scale
    ? D(a.price).plus(
        D(a.scale)
          .times(a.sign)
          .times(i - a.at),
      )
    : null;
}
export function walkForward(b: Bar[], track: Anchor[], minutes: number): WalkCheck {
  const out: WalkCheck = {
    hits: 0,
    baseline: 0,
    ruleOnly: 0,
    baselineOnly: 0,
    eligible: 0,
    omitted: 0,
    first: '',
    last: '',
  };
  // Fixed last 240 forecast origins. Prior-bar continuation is scored on precisely the same trials.
  for (let i = Math.max(1, b.length - 241); i < b.length - 1; i++) {
    const a = track[i],
      ray = fanAt(a, i);
    const direction = ray ? D(b[i].close).cmp(ray) : 0;
    const realized = D(b[i + 1].close).cmp(b[i].close),
      prior = D(b[i].close).cmp(b[i - 1].close);
    if (
      a.kind === 'opening' ||
      !direction ||
      !realized ||
      !prior ||
      ending(b[i - 1], minutes) !== Date.parse(b[i].timestamp) ||
      ending(b[i], minutes) !== Date.parse(b[i + 1].timestamp)
    ) {
      out.omitted++;
      continue;
    }
    out.eligible++;
    if (direction === realized) out.hits++;
    if (prior === realized) out.baseline++;
    if (direction !== prior) {
      if (direction === realized) out.ruleOnly++;
      else out.baselineOnly++;
    }
    if (!out.first) out.first = iso(ending(b[i], minutes));
    out.last = iso(ending(b[i + 1], minutes));
  }
  return out;
}

export function frameReading(tape: MarketTape, market: Market, asOf: number, legacy = false) {
  if (market.pair !== tape.pair) throw Error('Unexpected instrument for this interval.');
  const { bars, gaps } = observedWindow(
    tape.bars.filter((b) => ending(b, tape.minutes) <= asOf * 1000),
    tape.minutes,
    market,
  );
  if (!bars.length) throw Error('Awaiting a completed candle.');
  const { track } = anchorTimeline(bars, tape.minutes, legacy),
    i = bars.length - 1,
    anchor = track[i];
  const ray = fanAt(anchor, i),
    side = ray === null ? null : D(bars[i].close).cmp(ray);
  return {
    cutoff: ending(bars[i], tape.minutes),
    anchorAt: bars[anchor.at].timestamp,
    knownAt:
      anchor.kind === 'opening'
        ? Date.parse(bars[0].timestamp)
        : ending(bars[anchor.known], tape.minutes),
    kind: anchor.kind,
    price: anchor.price,
    fan: ray?.toString() ?? null,
    side,
    check: walkForward(bars, track, tape.minutes),
    change: closeChange(bars, track, tape.minutes),
    gaps,
  };
}
export type FrameReading = ReturnType<typeof frameReading>;
