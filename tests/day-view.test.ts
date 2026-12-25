import { describe, expect, it } from 'vitest';

import { schemeFor } from '@/domain/appearance';
import { dayArc, latestOf, sleepState } from '@/domain/day-view';
import type { Entry } from '@/domain/types';

/** Local time, so the tests hold in every time zone. */
const at = (day: number, hour: number, minute = 0) => new Date(2026, 2, day, hour, minute);

let count = 0;
function entry(type: Entry['type'], start: Date, end: Date | null, data: object = {}): Entry {
  return {
    id: `entry-${++count}`, childId: 'child', type, startAt: start.toISOString(), endAt: end?.toISOString() ?? null,
    data, note: '', updatedAt: start.toISOString(), createdBy: null,
  } as unknown as Entry;
}

describe('the arc of the day', () => {
  it('cuts a sleep from last night at midnight and leaves out yesterday', () => {
    const arc = dayArc(
      [
        entry('sleep', at(9, 22), at(10, 6)),
        entry('sleep', at(9, 13), at(9, 15)),
        entry('feeding', at(9, 21), null),
        entry('feeding', at(10, 6), null),
      ],
      at(10, 12),
    );
    expect(arc).toEqual({ now: 0.5, sleeps: [{ from: 0, to: 0.25 }], feeds: [0.25] });
  });

  it('draws a running sleep up to now', () => {
    const arc = dayArc([entry('sleep', at(10, 12), null, { running: true })], at(10, 18));
    expect(arc.sleeps).toEqual([{ from: 0.5, to: 0.75 }]);
  });
});

describe('awake or asleep', () => {
  it('knows nothing without a sleep entry', () => {
    expect(sleepState([entry('feeding', at(10, 6), null)], at(10, 12))).toBeNull();
  });

  it('counts from the running sleep', () => {
    const sleeps = [entry('sleep', at(10, 11), null, { running: true }), entry('sleep', at(10, 2), at(10, 6))];
    expect(sleepState(sleeps, at(10, 12))).toEqual({ asleep: true, since: at(10, 11) });
  });

  it('counts from the last time the baby woke up, in any order of entries', () => {
    const sleeps = [entry('sleep', at(10, 9), at(10, 10)), entry('sleep', at(10, 2), at(10, 6))];
    expect(sleepState(sleeps, at(10, 12))).toEqual({ asleep: false, since: at(10, 10) });
  });
});

it('finds the latest entry of a type', () => {
  const newest = entry('diaper', at(10, 9), null);
  const entries = [entry('diaper', at(10, 3), null), newest, entry('feeding', at(10, 11), null)];
  expect(latestOf(entries, 'diaper')).toBe(newest);
  expect(latestOf(entries, 'sleep')).toBeNull();
});

it('turns dark in the evening unless a look was chosen', () => {
  expect(schemeFor('auto', 'light', at(10, 12))).toBe('light');
  expect(schemeFor('auto', 'light', at(10, 20))).toBe('dark');
  expect(schemeFor('auto', 'light', at(10, 5, 59))).toBe('dark');
  expect(schemeFor('auto', 'dark', at(10, 12))).toBe('dark');
  expect(schemeFor('day', 'dark', at(10, 23))).toBe('light');
  expect(schemeFor('night', 'light', at(10, 12))).toBe('dark');
});
