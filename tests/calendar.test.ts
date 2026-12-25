import { describe, expect, it } from 'vitest';

import { foldLine, toIcs } from '@/calendar/ics';
import { planEvents, type PlannedEvent, type PlanInput } from '@/calendar/plan';
import { reconcile, type CalendarLinks, type EventWriter } from '@/calendar/reconcile';

import { makeAppointment, makeChild, makeEntry, makeRoutine } from './helpers/records';

const child = makeChild();
const now = new Date('2026-03-06T12:00');

function input(patch: Partial<PlanInput> = {}): PlanInput {
  return {
    children: [child],
    appointments: [makeAppointment(child.id)],
    routines: [makeRoutine(child.id, { endDate: '2026-03-20' })],
    entries: [makeEntry('feeding', '2026-03-05T08:00', { method: 'bottle', amountMl: 60 }, null, child.id)],
    include: { appointments: true, routines: true, dailySummary: true },
    unitSystem: 'metric',
    now,
    ...patch,
  };
}

describe('planned events', () => {
  it('covers appointments, each routine time and finished days', () => {
    const keys = planEvents(input()).map((e) => e.key.replace(/[0-9a-f-]{36}/, 'ID'));
    expect(keys).toEqual(['appointment:ID', 'routine:ID:08:00', 'routine:ID:20:00', 'day:ID:2026-03-05']);
  });

  it('respects what the user switched off', () => {
    const include = { appointments: true, routines: false, dailySummary: false };
    expect(planEvents(input({ include }))).toHaveLength(1);
  });
});

/** Behaves like a phone calendar: ids are its own, events may vanish. */
function fakeCalendar() {
  const events = new Map<string, PlannedEvent>();
  let nextId = 1;
  let failAfter = Infinity;
  const writer: EventWriter = {
    async create(event) {
      if (failAfter-- <= 0) throw new Error('calendar went away');
      const id = `event-${nextId++}`;
      events.set(id, event);
      return id;
    },
    async remove(id) {
      events.delete(id);
    },
  };
  return { events, writer, failAfter: (n: number) => (failAfter = n) };
}

describe('reconciling with a calendar', () => {
  it('creates once, then only touches what changed, then cleans up', async () => {
    const calendar = fakeCalendar();
    let links: CalendarLinks = {};
    const save = (next: CalendarLinks) => (links = next);
    const start = input();

    expect(await reconcile(planEvents(start), links, calendar.writer, save)).toEqual({ created: 4, removed: 0 });
    expect(await reconcile(planEvents(start), links, calendar.writer, save)).toEqual({ created: 0, removed: 0 });

    const moved = { ...start.appointments[0], startAt: '2026-03-11T09:00:00.000Z', endAt: '2026-03-11T09:30:00.000Z' };
    const result = await reconcile(planEvents({ ...start, appointments: [moved] }), links, calendar.writer, save);
    expect(result).toEqual({ created: 1, removed: 1 });
    expect(calendar.events.size).toBe(4);

    await reconcile([], links, calendar.writer, save);
    expect(calendar.events.size).toBe(0);
    expect(links).toEqual({});
  });

  it('does not create duplicates after an interruption', async () => {
    const calendar = fakeCalendar();
    let links: CalendarLinks = {};
    const save = (next: CalendarLinks) => (links = next);
    const plan = planEvents(input());
    calendar.failAfter(2);
    await expect(reconcile(plan, links, calendar.writer, save)).rejects.toThrow('went away');
    calendar.failAfter(Infinity);
    await reconcile(plan, links, calendar.writer, save);
    expect([...calendar.events.values()].map((e) => e.key).sort()).toEqual(plan.map((e) => e.key).sort());
  });
});

describe('calendar file', () => {
  const file = toIcs(planEvents(input()), now);
  const unfolded = file.replace(/\r\n /g, '');

  it('writes appointments in UTC and routines in local time', () => {
    expect(unfolded).toContain('DTSTART:20260310T090000Z');
    expect(unfolded).toContain('DTSTART:20260301T080000\r\n');
    expect(unfolded).toContain('RRULE:FREQ=DAILY;UNTIL=20260320T235959');
    expect(unfolded).toContain('DTSTART;VALUE=DATE:20260305\r\nDTEND;VALUE=DATE:20260306');
    expect(unfolded).toContain('TRIGGER:-PT120M');
  });

  it('escapes special characters', () => {
    expect(unfolded).toContain('LOCATION:Main Street 1\\, 2nd floor');
    expect(unfolded).toContain('Doctor or nurse: Dr. Novak\\nAsk about vitamin D\\; sleep');
  });

  it('is well formed', () => {
    expect(file.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(file.match(/BEGIN:VEVENT/g)).toHaveLength(4);
    expect(file.match(/END:VEVENT/g)).toHaveLength(4);
    expect(new Set(file.match(/UID:.*/g)).size).toBe(4);
    for (const line of file.split('\r\n')) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
  });

  it('folds long lines without breaking letters', () => {
    const line = `SUMMARY:${'Kontrola u pediatričky 👶 '.repeat(8)}`;
    const folded = foldLine(line);
    expect(folded.split('\r\n').every((l) => Buffer.byteLength(l) <= 75)).toBe(true);
    expect(folded.replace(/\r\n /g, '')).toBe(line);
  });
});
