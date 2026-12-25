import { isApgarScore, isApgarSigns } from './apgar';
import type { Entry, EntryType } from './types';

type Data = Record<string, unknown>;
const isNumber = (value: unknown) => typeof value === 'number' && Number.isFinite(value);
const isOptionalNumber = (value: unknown) => value == null || isNumber(value);
const isText = (value: unknown) => typeof value === 'string';

const CHECKS: Record<EntryType, (data: Data) => boolean> = {
  feeding: (d) => isText(d.method) && isOptionalNumber(d.amountMl),
  sleep: () => true,
  diaper: () => true,
  growth: (d) => [d.weightG, d.lengthMm, d.headMm].every(isOptionalNumber),
  temperature: (d) => isNumber(d.celsius),
  medication: (d) => isText(d.name),
  vaccination: (d) => isText(d.name),
  symptom: (d) => Array.isArray(d.symptoms) && d.symptoms.every(isText),
  pumping: (d) => isNumber(d.amountMl),
  activity: (d) => isText(d.name),
  milestone: (d) => isText(d.name),
  care: (d) => isText(d.name),
  custom: (d) => isText(d.metricId) && ['number', 'boolean', 'string'].includes(typeof d.value),
  apgar: (d) => ('check' in d ? isApgarSigns(d.check) : Array.isArray(d.scores) && d.scores.every(isApgarScore)),
};

/** Looks up a kind that may come from a newer version of the app, which has more of them. */
export const known = <K extends string, V>(map: Record<K, V>, key: K, fallback: K): V =>
  Object.hasOwn(map, key) ? map[key] : map[fallback];

/**
 * Whether this version of the app can show an entry. Another phone may run a
 * newer version with new kinds of entries; those are kept but not shown,
 * instead of taking the whole screen down.
 */
export function isReadable(entry: Entry): boolean {
  if (!Object.hasOwn(CHECKS, entry.type) || typeof entry.data !== 'object' || entry.data === null) return false;
  const isTime = (value: string | null) => value === null || Number.isFinite(Date.parse(value));
  return entry.startAt !== null && isTime(entry.startAt) && isTime(entry.endAt) && CHECKS[entry.type](entry.data as Data);
}
