import { describe, expect, it } from 'vitest';

import { animalAvatar, parseAvatar, PHOTO } from '@/domain/avatar';
import { canLogItself, checkInChanges, checkInId } from '@/domain/check-ins';
import { addDays, toDateKey } from '@/domain/dates';
import { countryOf, dialable, EMERGENCY } from '@/domain/emergency';
import { routineKey } from '@/domain/routines';
import { completeDays, dailyStats } from '@/domain/stats';
import type { Entry } from '@/domain/types';

import { makeEntry, makeRoutine } from './helpers/records';

const at = (time: string) => new Date(`2026-03-${time}`);

describe('automatic check-ins', () => {
  const midnight = makeRoutine('child', {
    times: ['00:00'],
    startDate: '2026-03-01',
    autoFrom: at('09T18:00').toISOString(),
    autoWithin: 5,
    autoData: { method: 'bottle', milk: 'formula', amountMl: 90 },
  });
  const id = (day: string) => checkInId(routineKey(midnight.id, `2026-03-${day}`, '00:00'));

  it('logs the midnight feed once its minutes are over', () => {
    expect(checkInChanges([midnight], [], at('10T00:04')).add).toEqual([]);
    const [entry] = checkInChanges([midnight], [], at('10T00:05')).add;
    expect(entry).toMatchObject({
      id: id('10'),
      type: 'feeding',
      startAt: at('10T00:00').toISOString(),
      data: { method: 'bottle', amountMl: 90, autoWithin: 5 },
    });
    expect(checkInChanges([midnight], [entry], at('10T09:00'))).toEqual({ add: [], remove: [] });
  });

  it('fills in what it missed, but nothing from before it was switched on or older than a week', () => {
    const days = (now: Date) => checkInChanges([midnight], [], now).add.map((e) => toDateKey(new Date(e.startAt)));
    expect(days(at('12T09:00'))).toEqual(['2026-03-10', '2026-03-11', '2026-03-12']);
    expect(days(at('30T09:00'))).toHaveLength(8);
    expect(days(at('30T09:00'))[0]).toBe(addDays('2026-03-30', -7));
  });

  it('leaves it to people when they logged the feed', () => {
    const real = makeEntry('feeding', '2026-03-09T23:40', { method: 'breast' });
    expect(checkInChanges([midnight], [real], at('10T09:00')).add).toEqual([]);
  });

  it('takes its entry back when the real one arrives from another phone', () => {
    const [automatic] = checkInChanges([midnight], [], at('10T00:10')).add;
    const real = makeEntry('feeding', '2026-03-10T00:20', { method: 'breast' });
    expect(checkInChanges([midnight], [automatic, real], at('10T09:00'))).toEqual({ add: [], remove: [automatic.id] });
  });

  it('never brings back what somebody deleted, and never touches what somebody confirmed', () => {
    const [automatic] = checkInChanges([midnight], [], at('10T00:10')).add;
    const deleted = { ...automatic, deletedAt: at('10T07:00').toISOString() };
    expect(checkInChanges([midnight], [deleted], at('10T09:00'))).toEqual({ add: [], remove: [] });
    const { autoWithin: _auto, ...data } = automatic.data;
    const confirmed = { ...automatic, data } as Entry;
    expect(checkInChanges([midnight], [confirmed], at('10T09:00'))).toEqual({ add: [], remove: [] });
  });

  it('gives two phones the same id and different feeds different ones', () => {
    expect(id('10')).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
    const ids = Array.from({ length: 2000 }, (_, i) => checkInId(routineKey(midnight.id, addDays('2026-01-01', i), '00:00')));
    expect(new Set(ids).size).toBe(2000);
  });

  it('refuses medicines and measurements', () => {
    expect(['medication', 'temperature', 'growth', 'vaccination'].some((type) => canLogItself(type as never))).toBe(false);
    const vitamin = makeRoutine('child', { ...midnight, entryType: 'medication' });
    expect(checkInChanges([vitamin], [], at('10T09:00')).add).toEqual([]);
  });

  it('does not count as a day somebody tracked', () => {
    const [automatic] = checkInChanges([midnight], [], at('10T09:00')).add;
    const stats = dailyStats([automatic], ['2026-03-10'], at('11T09:00'));
    expect(stats[0].feeds).toBe(1);
    expect(completeDays(stats, '2026-03-11')).toEqual([]);
  });
});

describe('avatars', () => {
  it('shows only drawings and photos stored in the record', () => {
    expect(parseAvatar(animalAvatar('fox'))).toEqual({ animal: 'fox' });
    expect(parseAvatar(`${PHOTO}abc`)).toEqual({ photo: `${PHOTO}abc` });
    for (const other of ['', 'animal:dragon', 'https://example.com/track.png', 'data:image/svg+xml,<svg/>']) {
      expect(parseAvatar(other)).toEqual({ animal: 'chick' });
    }
  });
});

describe('emergency numbers', () => {
  it('follows where the phone is', () => {
    expect(['Europe/Prague', 'Europe/Bratislava', 'Europe/London', 'America/Indiana/Knox'].map(countryOf)).toEqual(['cz', 'sk', 'gb', 'us']);
    // 112 for the rest, also where the American line would be wrong.
    expect(['Europe/Vienna', 'America/Mexico_City', null].map(countryOf)).toEqual(['other', 'other', 'other']);
  });

  it('dials what is written', () => {
    expect(dialable('+420 224 919 293')).toBe('+420224919293');
    expect(dialable('02 / 5477-4166')).toBe('0254774166');
    for (const line of Object.values(EMERGENCY).flat()) {
      const digits = dialable(line.number).replace('+', '');
      expect(line.dial.endsWith(digits), line.number).toBe(true);
    }
  });
});
