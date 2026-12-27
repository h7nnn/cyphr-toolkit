import type { Card } from './export-card';
import { describeChoice, type AnchorOptions } from './anchor-choice';
import type { MarketSheet } from './live-job';
import { intervalLabel, type Market } from './live-feed';
import { quote, utc } from './live-chart';

export function liveCard(sheet: MarketSheet, m: Market, minutes: number): Card {
  if (m.venue !== 'Kraken') throw Error('Choose a setup card for broker data.');
  const { data, report } = sheet,
    a = report.anchor,
    last = data.bars.at(-1)!;
  const fixed = report.cutoff.slice(0, 16).replaceAll(':', '');
  return {
    filename: 'CYPHR-' + m.pair + '-' + intervalLabel(minutes) + '-' + fixed,
    title: m.symbol,
    series: 'Market study',
    subtitle:
      intervalLabel(minutes) + ' CANDLES  /  ' + utc(report.cutoff).replace(':00 UTC', ' UTC'),
    reading: quote(last.close, m),
    readingLabel: 'Last closed price',
    unit: data.unit + ' per ' + m.symbol.split('/')[0],
    chartTitle: 'Closed candles  /  anchor and Gann 1×1',
    candles: {
      bars: data.bars,
      anchor: a.at,
      known: a.scaleKnown === null ? null : Math.max(a.scaleKnown, a.known),
      price: Number(a.price),
      scale: a.scale === null ? null : Number(a.scale),
      sign: a.sign,
      digits: m.tick.split('.')[1]?.length ?? 0,
    },
    facts: [
      [
        report.anchorState === 'manual'
          ? describeChoice(report.options.manual!)
          : a.kind === 'opening'
            ? 'Opening anchor'
            : 'Confirmed ' + a.kind,
        quote(a.price, m),
      ],
      ['Gann 1×1 level', report.fan === null ? 'Waiting for scale' : quote(report.fan, m)],
      [
        'Auto direction check',
        report.check.eligible
          ? report.check.hits + ' / ' + report.check.eligible + ' correct'
          : 'No eligible trials',
      ],
    ],
    source:
      'Kraken spot · ' +
      data.bars.length +
      ' bars' +
      (report.check.eligible
        ? ' · Prior move ' + report.check.baseline + '/' + report.check.eligible
        : ''),
    detail: [
      report.anchorState === 'manual'
        ? 'Candle closed'
        : a.kind === 'opening'
          ? 'Opening known at'
          : 'Anchor confirmed',
      utc(report.knownThrough).slice(0, 16) + ' UTC',
    ],
    fingerprint: 'SHA-256  ' + data.checksum.slice(0, 14),
  };
}

export function goldSetupCard(minutes: number, cutoff: number, options: AnchorOptions = {}): Card {
  const c = options.manual && options.manual.chosenAt <= cutoff ? options.manual : undefined;
  const when = utc(cutoff * 1000).slice(0, 16) + ' UTC';
  return {
    filename: 'CYPHR-XAUUSD-' + intervalLabel(minutes) + '-setup-' + cutoff,
    title: 'Gold / US dollar',
    series: 'Study settings',
    subtitle: 'XAU/USD  /  DERIV OTC METALS',
    reading: intervalLabel(minutes),
    readingLabel: 'Selected timeframe',
    unit: 'UTC candle boundaries',
    chartTitle: c ? 'Manual candle settings' : 'Pivot rule / schematic',
    diagram: c ? undefined : 'pivot-rule',
    rows: c
      ? [
          ['Candle · UTC', utc(c.time * 1000).slice(0, 16)],
          ['Anchor', describeChoice(c)],
          ['Selection cutoff', utc(c.chosenAt * 1000).slice(0, 16)],
        ]
      : [
          ['Pivot', 'Two closes on each side'],
          ['Scale', 'Previous opposite swing'],
          ['Window', 'Through ' + when],
        ],
    columns: ['Rule', 'Convention'],
    facts: [
      [c ? 'Selected field' : 'Confirmation', c ? c.field : '2 left / 2 right'],
      ['Grid', '1m to 1D'],
      ['Precision', 'USD 0.01'],
    ],
    detail: ['Observation cutoff', when],
    source: 'Replay cutoff  ·  ' + when,
    fingerprint: 'CYPHR  /  RULE ' + (options.legacy ? '2.2' : '2.4'),
  };
}
