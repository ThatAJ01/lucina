import { count, currentLocale, t } from '@/i18n';

/**
 * Date helpers. A "date key" is a local calendar day written as YYYY-MM-DD.
 * Days are always stepped through the Date constructor, never by adding
 * 24 hours, so the two days a year with 23 or 25 hours stay correct.
 */
export const MINUTE = 60_000;
export const DAY = 24 * 60 * MINUTE;

const pad = (n: number) => String(n).padStart(2, '0');

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Midnight at the start of the day, local time. */
export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return toDateKey(new Date(y, m - 1, d + days));
}

/** Whole calendar days from one key to another. */
export function daysBetween(from: string, to: string): number {
  const utc = (key: string) => {
    const [y, m, d] = key.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(to) - utc(from)) / DAY);
}

/** The last `count` days in order, ending with `lastKey`. */
export function lastDays(lastKey: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(lastKey, i - count + 1));
}

export function atTime(key: string, time: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  return new Date(y, m - 1, d, h, min);
}

export function toTimeKey(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatTime(value: Date | string): string {
  return new Date(value).toLocaleTimeString(currentLocale(), { hour: 'numeric', minute: '2-digit' });
}

export function formatDate(
  value: Date | string,
  options: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' },
): string {
  const date = typeof value === 'string' && value.length === 10 ? fromDateKey(value) : new Date(value);
  return date.toLocaleDateString(currentLocale(), options);
}

export function relativeDay(key: string, todayKey: string): string {
  const diff = daysBetween(todayKey, key);
  if (diff === 0) return t('Today');
  if (diff === 1) return t('Tomorrow');
  if (diff === -1) return t('Yesterday');
  return formatDate(key);
}

export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export function timeAgo(from: string, now: Date): string {
  const minutes = Math.floor((now.getTime() - new Date(from).getTime()) / MINUTE);
  if (minutes < 1) return t('just now');
  if (minutes < 24 * 60) return t('{time} ago', { time: formatDuration(minutes) });
  return count('daysAgo', Math.floor(minutes / (24 * 60)));
}

/** Completed calendar months and the days left over. */
export function monthsAndDays(birth: string, on: string): { months: number; days: number } {
  const [by, bm, bd] = birth.split('-').map(Number);
  const [y, m, d] = on.split('-').map(Number);
  let months = (y - by) * 12 + (m - bm);
  if (d < bd) months -= 1;
  // The day the current month of life began; short months clamp to their last day.
  const lastOfMonth = new Date(by, bm - 1 + months + 1, 0).getDate();
  const anchor = toDateKey(new Date(by, bm - 1 + months, Math.min(bd, lastOfMonth)));
  return { months, days: daysBetween(anchor, on) };
}

/**
 * Days for the first two weeks, then weeks, then months: the way nurses count.
 * From the first birthday in years, months, weeks and days, without the ones that are zero.
 */
export function formatAge(birth: string, on: string): string {
  const days = daysBetween(birth, on);
  if (days < 0) return t('Due in {time}', { time: count('days', -days) });
  const old = (...parts: string[]) => t('{age} old', { age: parts.join(', ') });
  if (days < 14) return old(count('days', days));
  const { months, days: rest } = monthsAndDays(birth, on);
  if (months < 3) {
    const extra = days % 7;
    const weeks = count('weeks', Math.floor(days / 7));
    return extra ? old(weeks, count('days', extra)) : old(weeks);
  }
  if (months < 12) return rest ? old(count('months', months), count('days', rest)) : old(count('months', months));
  const parts = [
    ['years', Math.floor(months / 12)], ['months', months % 12], ['weeks', Math.floor(rest / 7)], ['days', rest % 7],
  ] as const;
  return old(...parts.filter(([, n]) => n > 0).map(([unit, n]) => count(unit, n)));
}
