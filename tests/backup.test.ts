import { describe, expect, it } from 'vitest';

import { googleCalendarUrl } from '@/calendar/google-link';
import { planEvents } from '@/calendar/plan';
import { createBackup, fromBase64, readBackup, toBase64 } from '@/data/backup';
import { emptyTables } from '@/data/records';

import { makeAppointment, makeChild, makeEntry } from './helpers/records';

describe('backup', () => {
  const tables = emptyTables();
  const child = makeChild({ name: 'Žofia 👶' });
  const entry = makeEntry('feeding', '2026-03-05T08:00', { method: 'bottle', amountMl: 60 }, null, child.id);
  tables.children[child.id] = child;
  tables.entries[entry.id] = entry;
  const text = JSON.stringify(createBackup(tables, [{ id: 'x', base64: 'AAEC' }], new Date('2026-03-06T12:00:00Z')));

  it('gives everything back', () => {
    const backup = readBackup(text)!;
    expect(backup.records.children).toEqual([child]);
    expect(backup.records.entries).toEqual([entry]);
    expect(backup.files).toEqual([{ id: 'x', base64: 'AAEC' }]);
  });

  it('refuses other files and leaves out broken records', () => {
    for (const other of ['', 'null', '[]', '{}', '{"app":"lucina"}', '{"app":"other","records":{}}', 'BEGIN:VCALENDAR']) {
      expect(readBackup(other), other).toBeNull();
    }
    const damaged = readBackup('{"app":"lucina","records":{"entries":[null,{},{"id":"a"},{"id":"b","updatedAt":"x"}],"holograms":[{"id":"c"}]},"files":[7]}')!;
    expect(damaged.records.entries).toEqual([]);
    expect(damaged.records).not.toHaveProperty('holograms');
    expect(damaged.files).toEqual([]);
  });

  it('keeps files byte for byte, also large ones', () => {
    const bytes = Uint8Array.from({ length: 200_000 }, (_, i) => (i * 7919) % 256);
    expect(Buffer.compare(fromBase64(toBase64(bytes)), bytes)).toBe(0);
  });
});

it('fills in an appointment for Google Calendar', () => {
  const child = makeChild();
  const [event] = planEvents({
    children: [child], appointments: [makeAppointment(child.id)], routines: [], entries: [], unitSystem: 'metric',
    include: { appointments: true, routines: false, dailySummary: false }, now: new Date(),
  });
  const url = new URL(googleCalendarUrl(event));
  expect(url.origin).toBe('https://calendar.google.com');
  expect(url.searchParams.get('dates')).toBe('20260310T090000Z/20260310T093000Z');
  expect(url.searchParams.get('text')).toBe('First checkup (Mia)');
});
