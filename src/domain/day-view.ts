import { addDays, fromDateKey, toDateKey } from './dates';
import { endOf } from './stats';
import type { BreastSide, Entry, EntryType } from './types';

type OfType<T extends EntryType> = Extract<Entry, { type: T }>;

export function latestOf<T extends EntryType>(entries: readonly Entry[], type: T): OfType<T> | null {
  return entries
    .filter((entry): entry is OfType<T> => entry.type === type)
    .reduce<OfType<T> | null>((a, b) => (a && Date.parse(a.startAt) > Date.parse(b.startAt) ? a : b), null);
}

/** Feeds usually alternate, so the other side comes next, also after a bottle in between. */
export function nextBreastSide(entries: readonly Entry[]): BreastSide {
  const breastfeeds = entries.filter((entry) => entry.type === 'feeding' && entry.data.side !== undefined);
  const last = latestOf(breastfeeds, 'feeding')?.data.side;
  return last === 'left' ? 'right' : last === 'both' ? 'both' : 'left';
}

export interface SleepState {
  asleep: boolean;
  /** When the baby fell asleep or woke up. */
  since: Date;
}

export function sleepState(entries: readonly Entry[], now: Date): SleepState | null {
  const sleeps = entries.filter((entry) => entry.type === 'sleep');
  const running = sleeps.find((entry) => entry.data.running);
  if (running) return { asleep: true, since: new Date(running.startAt) };
  if (sleeps.length === 0) return null;
  return { asleep: false, since: new Date(Math.max(...sleeps.map((entry) => endOf(entry, now)))) };
}

/** Today as fractions from 0 (midnight) to 1 (the next midnight). */
export interface DayArc {
  now: number;
  sleeps: { from: number; to: number }[];
  feeds: number[];
}

export function dayArc(entries: readonly Entry[], now: Date): DayArc {
  const today = toDateKey(now);
  const start = fromDateKey(today).getTime();
  const end = fromDateKey(addDays(today, 1)).getTime();
  const fraction = (ms: number) => Math.min(1, Math.max(0, (ms - start) / (end - start)));
  return {
    now: fraction(now.getTime()),
    sleeps: entries
      .filter((entry) => entry.type === 'sleep')
      .map((entry) => ({ from: fraction(Date.parse(entry.startAt)), to: fraction(endOf(entry, now)) }))
      .filter((sleep) => sleep.to > sleep.from),
    feeds: entries
      .filter((entry) => entry.type === 'feeding' && toDateKey(new Date(entry.startAt)) === today)
      .map((entry) => fraction(Date.parse(entry.startAt))),
  };
}
