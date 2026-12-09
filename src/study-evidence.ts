import { Decimal } from './core';
import type { Dataset } from './data';
import type { EvidenceRecord } from './evidence';

/** Older archives can contain the last example viewed alongside an unrelated study. */
export function studyEvidence(record: EvidenceRecord | undefined | null, data?: Dataset) {
  if (!data || !record || record.schema !== 'cyphr.evidence/1') return;
  const source = record.dataset;
  if (
    !source ||
    source.kind !== 'walk-forward' ||
    source.id !== data.id ||
    source.originalChecksum !== data.checksum ||
    source.symbol !== data.symbol ||
    source.timeframe !== data.timeframe ||
    !Array.isArray(source.bars) ||
    source.bars.length !== data.bars.length
  )
    return;
  try {
    for (const [i, b] of data.bars.entries()) {
      const observed = source.bars[i];
      if (!observed || observed.timestamp !== b.timestamp) return;
      for (const k of ['open', 'high', 'low', 'close', 'volume'] as const) {
        if (b[k] === observed[k]) continue;
        if (b[k] == null || observed[k] == null || !new Decimal(b[k]!).eq(observed[k]!)) return;
      }
    }
    return record;
  } catch {
    return;
  }
}
