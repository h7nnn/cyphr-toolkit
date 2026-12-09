import { analyzeMarket, type LiveReport } from './live-analysis';
import { benchmarkFor, byPair, marketDataset, observedWindow, type MarketTape } from './live-feed';
import type { Dataset } from './data';
import type { AnchorOptions } from './anchor-choice';

export interface LiveJob {
  tape: MarketTape;
  benchmark?: MarketTape;
  options?: AnchorOptions;
}
export interface MarketSheet {
  data: Dataset;
  report: LiveReport;
  gaps: number;
  reference?: Dataset;
}
export async function runLive({ tape, benchmark, options }: LiveJob): Promise<MarketSheet> {
  const m = byPair(tape.pair);
  if (!m) throw Error('Unknown market.');
  const segment = observedWindow(tape.bars, tape.minutes, m);
  const data = await marketDataset(m, tape.minutes, segment.bars);
  const ref = benchmarkFor(m);
  let reference: Dataset | undefined;
  if (benchmark?.pair === ref.pair && benchmark.minutes === tape.minutes) {
    const cutoff = data.bars[data.bars.length - 1].timestamp;
    const bars = benchmark.bars.filter((row) => row.timestamp <= cutoff);
    if (bars.length && bars[bars.length - 1].timestamp === cutoff)
      reference = await marketDataset(
        ref,
        tape.minutes,
        observedWindow(bars, tape.minutes, ref).bars,
      );
  }
  return {
    data,
    report: analyzeMarket(data, m, tape.minutes, reference, options),
    gaps: segment.gaps,
    reference,
  };
}
