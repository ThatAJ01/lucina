import { addDays, fromDateKey, MINUTE, toDateKey } from './dates';
import { occurrencesOn } from './routines';
import type { Entry, EntryType, Routine } from './types';

/**
 * Automatic check-ins: the app logs a routine by itself at its planned time.
 * The phone cannot run the app at a fixed minute, so this works backwards:
 * whenever the app is open, it fills in what became due since.
 */

/** Null stands for a plain check mark. */
export type AutoType = 'feeding' | 'diaper' | 'pumping' | 'activity' | null;
const AUTO_TYPES: readonly (EntryType | null)[] = ['feeding', 'diaper', 'pumping', 'activity', null];

/**
 * Measurements are never made up, and a medicine must never look given when
 * nobody confirmed it: the next person might skip or repeat a dose.
 */
export const canLogItself = (type: EntryType | null): type is AutoType => AUTO_TYPES.includes(type);

/** After a longer break the family probably stopped tracking, so older days stay empty. */
const DAYS_BACK = 7;

const isAlive = (entry: Entry) => entry.deletedAt === null;
export const isAutomatic = (entry: Entry) => entry.data.autoWithin !== undefined;

/** Four 32-bit hashes of the text (cyrb128, public domain). */
function hash128(text: string): number[] {
  let [h1, h2, h3, h4] = [1779033703, 3144134277, 1013904242, 2773480762];
  for (let i = 0; i < text.length; i++) {
    const k = text.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  return [h1, h2 ^ h1, h3 ^ h1, h4 ^ h1].map((h) => h >>> 0);
}

/** The same id on every phone, so that two phones filling in the same feed create one entry. */
export function checkInId(routineKey: string): string {
  const hex = hash128(routineKey).map((h) => h.toString(16).padStart(8, '0')).join('');
  // Version 8 marks a uuid with its own way of being made.
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20)}`;
}

function entryFor(routine: Routine, routineKey: string, at: Date, due: Date): Entry {
  const type = routine.entryType ?? 'care';
  const named = type === 'care' || type === 'activity' ? { name: routine.title } : {};
  return {
    id: checkInId(routineKey),
    childId: routine.childId,
    type,
    startAt: at.toISOString(),
    endAt: null,
    data: { ...named, ...routine.autoData, routineKey, autoWithin: routine.autoWithin },
    note: '',
    // Dated when it became due, so a correction made by a person always counts as newer.
    updatedAt: due.toISOString(),
    deletedAt: null,
    createdBy: null,
  } as Entry;
}

export interface CheckInChanges {
  add: Entry[];
  /** Check-ins that turned out to be doubles: somebody logged the real thing. */
  remove: string[];
}

/** `entries` must include deleted ones: a check-in that was deleted never comes back. */
export function checkInChanges(routines: readonly Routine[], entries: readonly Entry[], now: Date): CheckInChanges {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const today = toDateKey(now);
  const oldest = fromDateKey(addDays(today, -DAYS_BACK - 2)).getTime();
  const byPeople = entries.filter((e) => isAlive(e) && !isAutomatic(e) && Date.parse(e.startAt) >= oldest);
  const changes: CheckInChanges = { add: [], remove: [] };

  for (const childId of new Set(routines.map((routine) => routine.childId))) {
    // All routines of the child together: one feed logged by hand stands for one planned feed.
    const plan = routines.filter((routine) => routine.childId === childId && !routine.deletedAt);
    const own = byPeople.filter((entry) => entry.childId === childId);
    for (let back = DAYS_BACK; back >= 0; back--) {
      for (const { key, at, doneBy, routine } of occurrencesOn(plan, own, addDays(today, -back))) {
        if (!routine.autoFrom || !canLogItself(routine.entryType)) continue;
        const since = Date.parse(routine.autoFrom);
        const due = new Date(at.getTime() + routine.autoWithin * MINUTE);
        const existing = byId.get(checkInId(key));
        if (doneBy) {
          if (existing && isAlive(existing) && isAutomatic(existing)) changes.remove.push(existing.id);
        } else if (!existing && at.getTime() >= since && due <= now) {
          changes.add.push(entryFor(routine, key, at, due));
        }
      }
    }
  }
  return changes;
}
