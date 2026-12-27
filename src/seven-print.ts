import { plot } from './seven-art';
import type { Reading, Setup } from './seven';
import { sevenCard } from './card-data';
import { previewCard, saveCard } from './export-card';

export async function capture(
  r: Reading,
  o: Setup,
  t: number,
  reading: string,
  extras: number[],
  preview = false,
  contours = false,
) {
  const setup = { ...o },
    extra = [...extras];
  const card = sevenCard(r, setup, t, reading);
  // Freeze replay and overlay inputs before the first asynchronous render.
  card.chart = (width, height) =>
    plot(r, setup, {
      width,
      height,
      tool: t,
      size: 96,
      focus: false,
      fit: false,
      compare: false,
      extra,
      contours,
    });
  card.tableTitle = card.chartTitle;
  card.chartTitle = (contours ? 'Trailing means' : 'Closed candles') + ' / ' + card.chartTitle;
  if (preview) previewCard(card, 'landscape');
  else await saveCard(card);
}
