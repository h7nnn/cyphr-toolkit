export const anchorFields = ['low', 'high', 'close', 'open'] as const;
export type AnchorField = (typeof anchorFields)[number];
export interface AnchorChoice {
  time: number;
  field: AnchorField;
  sign: 1 | -1;
  chosenAt: number;
}
export interface AnchorOptions {
  legacy?: true;
  manual?: AnchorChoice;
}
export const autoRule = 'Confirmed closing swing · equal closes grouped';
export const strictRule = 'Strict 2-left / 2-right closing pivot';

export function readChoice(
  value: unknown,
  minutes: number,
  now = Date.now() / 1000,
): AnchorChoice | undefined {
  if (!value || typeof value !== 'object') return;
  const v = value as Partial<AnchorChoice>,
    span = minutes * 60;
  if (
    !v.field ||
    !anchorFields.includes(v.field) ||
    (v.sign !== 1 && v.sign !== -1) ||
    typeof v.time !== 'number' ||
    !Number.isSafeInteger(v.time) ||
    v.time < 946684800 ||
    v.time % span ||
    typeof v.chosenAt !== 'number' ||
    !Number.isSafeInteger(v.chosenAt) ||
    v.chosenAt % span ||
    v.chosenAt < v.time + span ||
    v.chosenAt > now
  )
    return;
  return { time: v.time, field: v.field, sign: v.sign, chosenAt: v.chosenAt };
}
export function describeChoice(c: AnchorChoice) {
  return 'Manual ' + c.field + ' · ' + (c.sign === 1 ? 'rising' : 'falling');
}
export function choiceState(c: AnchorChoice | undefined, at: number, hasCandle: boolean) {
  if (!c) return 'auto';
  if (c.chosenAt > at) return 'before-selection';
  return hasCandle ? 'manual' : 'outside-history';
}
export function preferenceKey(pair: string, minutes: number) {
  return 'cyphr.anchor.2.4.' + pair + '.' + minutes;
}
export function recallChoice(pair: string, minutes: number) {
  try {
    return readChoice(
      JSON.parse(localStorage.getItem(preferenceKey(pair, minutes)) ?? 'null'),
      minutes,
    );
  } catch {
    return undefined;
  }
}
export function saveChoice(pair: string, minutes: number, choice?: AnchorChoice) {
  try {
    if (choice) localStorage.setItem(preferenceKey(pair, minutes), JSON.stringify(choice));
    else localStorage.removeItem(preferenceKey(pair, minutes));
  } catch {
    /* The current session still owns the selected setting. */
  }
}
