import { randomUUID } from 'node:crypto';

import type { Appointment, Child, EntryDataMap, EntryOf, EntryType, Routine } from '@/domain/types';

const STAMP = '2026-01-01T00:00:00.000Z';

export function makeChild(patch: Partial<Child> = {}): Child {
  return {
    id: randomUUID(),
    name: 'Mia',
    birthDate: '2026-03-01',
    sex: 'female',
    gestationWeeks: 40,
    birthWeightG: 3400,
    birthLengthMm: 500,
    birthHeadMm: 345,
    notes: '',
    avatar: '',
    bloodType: '',
    allergies: '',
    conditions: '',
    insurance: '',
    updatedAt: STAMP,
    createdBy: null,
    ...patch,
  };
}

const envelope = (childId: string) => ({
  id: randomUUID() as string,
  childId,
  updatedAt: STAMP,
  deletedAt: null,
  createdBy: null,
});

/** `start` and `end` are local times, for example "2026-03-05T08:00". */
export function makeEntry<T extends EntryType>(
  type: T,
  start: string,
  data: EntryDataMap[T],
  end: string | null = null,
  childId = 'child',
): EntryOf<T> {
  return {
    ...envelope(childId),
    type,
    startAt: new Date(start).toISOString(),
    endAt: end && new Date(end).toISOString(),
    data,
    note: '',
  };
}

export function makeRoutine(childId: string, patch: Partial<Routine> = {}): Routine {
  return {
    ...envelope(childId),
    title: 'Feed',
    instructions: 'Alternate sides',
    entryType: 'feeding',
    times: ['08:00', '20:00'],
    startDate: '2026-03-01',
    endDate: null,
    autoFrom: null,
    autoWithin: 5,
    autoData: null,
    ...patch,
  };
}

export function makeAppointment(childId: string, patch: Partial<Appointment> = {}): Appointment {
  return {
    ...envelope(childId),
    title: 'First checkup',
    kind: 'checkup',
    startAt: '2026-03-10T09:00:00.000Z',
    endAt: '2026-03-10T09:30:00.000Z',
    location: 'Main Street 1, 2nd floor',
    doctor: 'Dr. Novak',
    notes: 'Ask about vitamin D; sleep',
    reminderMinutes: 120,
    ...patch,
  };
}
