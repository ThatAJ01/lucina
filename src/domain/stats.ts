import { addDays, daysBetween, fromDateKey, lastDays, MINUTE, toDateKey } from './dates';
import { growthSeries } from './growth';
import type { Child, Entry } from './types';

export interface DayStats {
  date: string;
  feeds: number;
  breastFeeds: number;
  breastMinutes: number;
  /** Everything drunk from a bottle, in ml. */
  milkMl: number;
  sleepMinutes: number;
  wet: number;
  dirty: number;
  maxCelsius: number | null;
  /** Number of entries of any kind, used to skip days nobody tracked. */
  logged: number;
}

/** End of an entry in ms. A running timer counts up to now. */
export function endOf(entry: Entry, now: Date): number {
  if (entry.endAt) return Date.parse(entry.endAt);
  return entry.data.running ? now.getTime() : Date.parse(entry.startAt);
}

/** `days` in order, oldest first. */
export function dailyStats(entries: readonly Entry[], days: readonly string[], now: Date): DayStats[] {
  const byDay = new Map<string, DayStats>(
    days.map((date) => [
      date,
      {
        date, feeds: 0, breastFeeds: 0, breastMinutes: 0, milkMl: 0,
        sleepMinutes: 0, wet: 0, dirty: 0, maxCelsius: null, logged: 0,
      },
    ]),
  );
  if (days.length === 0) return [];
  const first = fromDateKey(days[0]).getTime();
  const last = fromDateKey(addDays(days[days.length - 1], 1)).getTime();
  for (const entry of entries) {
    // Neither the birth record nor a check says that the day was tracked.
    if (entry.type === 'apgar') continue;
    const start = Date.parse(entry.startAt);
    if (start < first || start >= last) continue;
    const day = byDay.get(toDateKey(new Date(start)));
    if (!day) continue;
    // What the app filled in by itself does not mean that somebody tracked the day.
    if (entry.data.autoWithin === undefined) day.logged += 1;
    switch (entry.type) {
      case 'feeding':
        day.feeds += 1;
        if (entry.data.method === 'breast') {
          day.breastFeeds += 1;
          day.breastMinutes += (endOf(entry, now) - start) / MINUTE;
        }
        if (entry.data.method === 'bottle') day.milkMl += entry.data.amountMl ?? 0;
        break;
      case 'diaper':
        if (entry.data.wet) day.wet += 1;
        if (entry.data.dirty) day.dirty += 1;
        break;
      case 'temperature':
        day.maxCelsius = Math.max(day.maxCelsius ?? -Infinity, entry.data.celsius);
        break;
    }
  }
  const nights = mergedSleeps(entries, now);
  for (const day of byDay.values()) {
    const from = fromDateKey(day.date).getTime();
    const to = fromDateKey(addDays(day.date, 1)).getTime();
    // Sleep often crosses midnight, so each day takes its own part.
    for (const { start, end } of nights) {
      if (end > from && start < to) day.sleepMinutes += (Math.min(end, to) - Math.max(start, from)) / MINUTE;
    }
  }
  return [...byDay.values()];
}

/** Sleep without overlaps: when both parents log the same nap, it counts once. */
function mergedSleeps(entries: readonly Entry[], now: Date): { start: number; end: number }[] {
  const sleeps = entries
    .filter((entry) => entry.type === 'sleep')
    .map((entry) => ({ start: Date.parse(entry.startAt), end: endOf(entry, now) }))
    .filter((sleep) => sleep.end > sleep.start)
    .sort((a, b) => a.start - b.start);
  const merged: { start: number; end: number }[] = [];
  for (const sleep of sleeps) {
    const last = merged.at(-1);
    if (last && sleep.start <= last.end) last.end = Math.max(last.end, sleep.end);
    else merged.push(sleep);
  }
  return merged;
}

/** Finished days on which something was tracked. Today would drag every average down. */
export function completeDays(stats: readonly DayStats[], todayKey: string): DayStats[] {
  return stats.filter((day) => day.logged > 0 && day.date < todayKey);
}

export type NumericStat = 'feeds' | 'breastMinutes' | 'milkMl' | 'sleepMinutes' | 'wet' | 'dirty';

export function average(stats: readonly DayStats[], field: NumericStat): number | null {
  if (stats.length === 0) return null;
  return stats.reduce((sum, day) => sum + day[field], 0) / stats.length;
}

export interface WeightTrend {
  latestG: number;
  latestDate: string;
  /** Difference to birth weight in percent; negative while still below it. */
  changeFromBirth: number | null;
  /** Average gain since the previous measurement that is at least a day older. */
  gainPerDay: number | null;
}

export function weightTrend(child: Child, entries: readonly Entry[]): WeightTrend | null {
  const series = growthSeries(child, entries, 'weight');
  const latest = series.at(-1);
  if (!latest) return null;
  const latestKey = toDateKey(new Date(latest.date));
  const previous = series.findLast((p) => daysBetween(toDateKey(new Date(p.date)), latestKey) >= 1);
  return {
    latestG: latest.value,
    latestDate: latest.date,
    changeFromBirth: child.birthWeightG ? ((latest.value - child.birthWeightG) / child.birthWeightG) * 100 : null,
    gainPerDay: previous
      ? (latest.value - previous.value) / daysBetween(toDateKey(new Date(previous.date)), latestKey)
      : null,
  };
}

/** The averages a doctor asks about, over the finished days of the period. */
export function checkupSummary(child: Child, entries: readonly Entry[], now: Date, periodDays: number) {
  const today = toDateKey(now);
  // Today is excluded, so go one day further back.
  const days = completeDays(dailyStats(entries, lastDays(today, periodDays + 1), now), today);
  return {
    trackedDays: days.length,
    feeds: average(days, 'feeds'),
    breastMinutes: average(days, 'breastMinutes'),
    milkMl: average(days, 'milkMl'),
    sleepMinutes: average(days, 'sleepMinutes'),
    wet: average(days, 'wet'),
    dirty: average(days, 'dirty'),
    weight: weightTrend(child, entries),
    length: growthSeries(child, entries, 'length').at(-1) ?? null,
    head: growthSeries(child, entries, 'head').at(-1) ?? null,
  };
}
export type CheckupSummary = ReturnType<typeof checkupSummary>;
