import type { MarketSheet } from './live-job';
import type { Market } from './live-feed';
import { newStudy } from './store';
import { autoRule, strictRule, describeChoice } from './anchor-choice';
/** Freeze the cutoffs and each method's actual inputs, including any comparison ledger. */
export function freezeMarketStudy(sheet: MarketSheet, market: Market, minutes: number, id: string) {
  if (market.venue !== 'Kraken')
    throw Error('Broker history stays in the Live desk. Save its setup to reopen it.');
  const { data, report } = sheet,
    a = report.anchor;
  const rec = report.methods.find((x) => x.id === id && x.status === 'computed');
  if (!rec)
    throw Error(
      report.methods.find((x) => x.id === id)?.reason ||
        'This method is waiting for more observations.',
    );
  const st = newStudy(data.symbol + ' · ' + data.timeframe + ' · ' + rec.name, 'market');
  st.method = id;
  st.datasetId = data.id;
  st.fanSign = a.sign;
  Object.assign(st.fields, {
    price: a.price,
    q: market.q,
    tick: market.tick,
    places: String(market.tick.split('.')[1]?.length ?? 0),
    low: report.range.low,
    high: report.range.high,
    date: report.anchorStart.slice(0, 10),
    bars: String(data.bars.length - 1 - a.at),
    u: a.scale ?? '',
  });
  st.marketRecord = {
    venue: 'Kraken',
    symbol: data.symbol,
    minutes,
    anchorStart: report.anchorStart,
    anchorKnownThrough: report.knownThrough,
    cutoff: report.cutoff,
    anchorPrice: a.price,
    rule:
      report.anchorState === 'manual'
        ? describeChoice(report.options.manual!)
        : a.kind === 'opening'
          ? 'Opening fallback'
          : report.options.legacy
            ? strictRule
            : autoRule,
    anchorOptions: {
      ...(report.options.legacy ? { legacy: true } : {}),
      ...(report.anchorState === 'manual' ? { manual: report.options.manual } : {}),
    },
  };
  st.marketWaiting = {};
  for (const rec of report.methods) {
    if (rec.status === 'waiting') st.marketWaiting[rec.id] = rec.reason;
    st.forms[rec.id] = Object.fromEntries(
      Object.entries(rec.inputs).filter(
        ([key, val]) => !(key in st.fields) || st.fields[key] !== val,
      ),
    );
  }
  return st;
}
