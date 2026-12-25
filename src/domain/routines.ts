import { addDays, atTime, MINUTE } from './dates';
import type { Entry, EntryType, Routine } from './types';

export interface RoutineOccurrence {
  key: string;
  routine: Routine;
  at: Date;
  /** The entry that ticked it off, when done. */
  doneBy: Entry | null;
}

/**
 * Types where any entry around the planned time counts, so a feed logged the
 * quick way needs no second tap. Medicines are left out: another medicine
 * must never tick off the planned one.
 */
const MATCHED_BY_TIME: readonly (EntryType | null)[] = ['feeding', 'diaper', 'growth', 'temperature', 'pumping'];
const MATCH_WINDOW = 60 * MINUTE;

export const routineKey = (routineId: string, dateKey: string, time: string) => `${routineId}@${dateKey}T${time}`;

export function isActiveOn(routine: Routine, dateKey: string): boolean {
  return dateKey >= routine.startDate && (routine.endDate === null || dateKey <= routine.endDate);
}

const plannedOn = (routines: readonly Routine[], dateKey: string): RoutineOccurrence[] =>
  routines
    .filter((routine) => isActiveOn(routine, dateKey))
    .flatMap((routine) =>
      routine.times.map((time) => ({
        key: routineKey(routine.id, dateKey, time),
        routine,
        at: atTime(dateKey, time),
        doneBy: null,
      })),
    )
    .sort((a, b) => a.at.getTime() - b.at.getTime());

/** Everything the routines ask for on one day, in time order. */
export function occurrencesOn(
  routines: readonly Routine[],
  entries: readonly Entry[],
  dateKey: string,
): RoutineOccurrence[] {
  const day = plannedOn(routines, dateKey);
  // The neighbouring days take part, so that a feed near midnight counts for one of them only.
  const planned = [...plannedOn(routines, addDays(dateKey, -1)), ...day, ...plannedOn(routines, addDays(dateKey, 1))];
  const byKey = new Map(planned.map((occurrence) => [occurrence.key, occurrence]));
  for (const entry of entries) {
    const occurrence = entry.data.routineKey && byKey.get(entry.data.routineKey);
    if (occurrence) occurrence.doneBy = entry;
  }
  matchByTime(planned, entries);
  return day;
}

/** Pairs open occurrences with entries that were logged without ticking: closest first, each entry once. */
function matchByTime(planned: readonly RoutineOccurrence[], entries: readonly Entry[]) {
  const open = planned.filter((o) => !o.doneBy && MATCHED_BY_TIME.includes(o.routine.entryType));
  if (open.length === 0) return;
  const from = open[0].at.getTime() - MATCH_WINDOW;
  const to = open[open.length - 1].at.getTime() + MATCH_WINDOW;

  const pairs: { occurrence: RoutineOccurrence; entry: Entry; gap: number }[] = [];
  for (const entry of entries) {
    if (entry.data.routineKey || !MATCHED_BY_TIME.includes(entry.type)) continue;
    const start = Date.parse(entry.startAt);
    if (start < from || start > to) continue;
    for (const occurrence of open) {
      const gap = Math.abs(start - occurrence.at.getTime());
      if (occurrence.routine.entryType === entry.type && gap <= MATCH_WINDOW) pairs.push({ occurrence, entry, gap });
    }
  }
  const used = new Set<string>();
  for (const { occurrence, entry } of pairs.sort((a, b) => a.gap - b.gap)) {
    if (occurrence.doneBy || used.has(entry.id)) continue;
    occurrence.doneBy = entry;
    used.add(entry.id);
  }
}

/** Times of day for "every N hours starting at HH:mm", sorted from midnight. */
export function timesEvery(hours: number, first: string): string[] {
  const [h, m] = first.split(':').map(Number);
  const count = Math.floor(24 / hours);
  return Array.from({ length: count }, (_, i) => {
    const hour = (h + i * hours) % 24;
    return `${String(hour).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }).sort();
}
