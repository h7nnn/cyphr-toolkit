import { byPair, fetchTape, fresh, intervalLabel, intervals, type Market } from './live-feed';
import { esc } from './html';
import { D, type Tape } from './seven';

type Rule = { pair: string; minutes: number; value: string; checked: number; message: string };
const key = 'cyphr.watches.v3';
function load() {
  try {
    const rules = JSON.parse(localStorage.getItem(key) || '[]');
    return rules
      .filter(
        (r: Rule) =>
          r &&
          byPair(r.pair)?.venue === 'Kraken' &&
          intervals.some((m) => m === r.minutes) &&
          /^\d{1,16}(\.\d{1,16})?$/.test(r.value) &&
          Number.isFinite(r.checked) &&
          r.checked >= 0 &&
          r.checked <= 8640000000000000 &&
          typeof r.message === 'string',
      )
      .slice(0, 12) as Rule[];
  } catch {
    return [];
  }
}
export function hits(t: Tape, level: string, since: number) {
  return t.bars.filter(
    (b) => Date.parse(b.timestamp) > since && D(level).gte(b.low) && D(level).lte(b.high),
  );
}
export function monitor(notice: (s: string) => void, enabled: () => boolean) {
  let rules = load(),
    i = 0,
    controller: AbortController | undefined;
  const save = () => localStorage.setItem(key, JSON.stringify(rules));
  const check = async () => {
    if (!rules.length || controller || !enabled() || !navigator.onLine) return;
    const rule = rules[i++ % rules.length];
    const m = byPair(rule.pair) as Market;
    controller = new AbortController();
    const signal = controller.signal;
    const timeout = setTimeout(() => controller?.abort(), 12000);
    try {
      const tape = await fetchTape(m, rule.minutes, signal);
      if (signal.aborted || !enabled() || !fresh(tape, Date.now())) return;
      const latest = Date.parse(tape.bars.at(-1)!.timestamp);
      for (const item of rules.filter(
        (v) => rule.pair === v.pair && rule.minutes === v.minutes && v.checked < latest,
      )) {
        const caught = hits({ ...tape, market: m }, item.value, item.checked);
        let previous = item.checked,
          gap = false;
        for (const bar of tape.bars) {
          const at = Date.parse(bar.timestamp);
          if (at <= item.checked) continue;
          if (at - previous > 60000 * rule.minutes) gap = true;
          previous = at;
        }
        const brief = caught.length
          ? m.symbol + ' spanned ' + item.value + ' in ' + caught.length + ' closed candle(s).'
          : 'Checked, no overlap.';
        item.message = brief + (gap ? ' Partial history.' : '');
        item.checked = latest;
        if (caught.length) notice(brief);
      }
      save();
    } catch {
      rule.message = 'Waiting for a fresh feed.';
    } finally {
      clearTimeout(timeout);
      controller = undefined;
    }
  };
  const timer = setInterval(check, 15000);
  document.addEventListener('visibilitychange', check);
  window.addEventListener('online', check);
  return {
    dispose() {
      controller?.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('online', check);
    },
    remove(i: number) {
      rules.splice(i, 1);
      save();
    },
    add(t: Tape, form: FormData) {
      const value = String(form.get('level')).trim();
      if (
        t.demo ||
        t.market.venue !== 'Kraken' ||
        t.historical ||
        !/^\d{1,16}(\.\d{1,16})?$/.test(value) ||
        !D(value).gt(0)
      )
        throw Error('Use an active Kraken market and a positive price.');
      if (rules.length >= 12) throw Error('Remove one of the twelve watched levels first.');
      if (rules.some((v) => v.pair === t.market.pair && v.minutes === t.minutes && D(v.value).eq(value)))
        throw Error('This level is already on your list.');
      rules.push({
        pair: t.market.pair,
        minutes: t.minutes,
        value,
        checked: Date.parse(t.bars.at(-1)!.timestamp),
        message: 'Watching from the next close.',
      });
      save();
    },
    list(t?: Tape, level?: string | null) {
      return `<p>Watch a fixed price for a candle overlap on Kraken. Checks run in rotation while Live is visible, unpaused and outside replay. Returning checks available closed bars since the last visit. Gaps can hide touches.</p>
      ${t && !t.demo && !t.historical && t.market.venue === 'Kraken' ? `<form id="sv-watch"><label>${t.market.symbol} · ${intervalLabel(t.minutes)}<input name="level" inputmode="decimal" value="${level ? D(level).toDecimalPlaces(D(t.market.tick).dp()).toFixed() : ''}" required></label><button class="sv-strong" type="submit">Watch level</button></form>` : '<p>New watches are available on live Kraken pairs.</p>'}
      ${rules.map((w, i) => `<div class="sv-saved"><div><a href="#/live?pair=${esc(w.pair)}&tf=${w.minutes}">${byPair(w.pair)!.symbol} · ${intervalLabel(w.minutes)} · ${esc(w.value)}</a><p>${esc(w.message)} ${new Date(w.checked).toISOString().slice(0, 16)} UTC</p></div><button type="button" data-sv-act="unwatch-${i}">Remove</button></div>`).join('')}`;
    },
  };
}
