import { afterEach, describe, expect, it } from 'vitest';

import { foldLine, toIcs } from '@/calendar/ics';
import { planEvents } from '@/calendar/plan';
import { readRows } from '@/data/database.types';
import { checkInChanges } from '@/domain/check-ins';
import { addDays, atTime, daysBetween, formatAge, fromDateKey, MINUTE, monthsAndDays, toDateKey, toTimeKey } from '@/domain/dates';
import { dayArc, nextBreastSide, sleepState } from '@/domain/day-view';
import { dialable } from '@/domain/emergency';
import { isReadable, known } from '@/domain/entry-check';
import { percentile, referenceCurve } from '@/domain/growth';
import { insights } from '@/domain/insights';
import { checkupReport } from '@/domain/report';
import { occurrencesOn, timesEvery } from '@/domain/routines';
import { dailyStats } from '@/domain/stats';
import type { Entry } from '@/domain/types';
import { formatQuantity, parseNumber, parseQuantity, toInput, type Quantity } from '@/domain/units';
import { count, setLanguage, tKnown, type Language } from '@/i18n';
import { linear, niceTicks } from '@/ui/charts/scale';

import { makeAppointment, makeChild, makeEntry, makeRoutine } from './helpers/records';

/** Random but repeatable, so that a failure can be looked into. */
function randomizer(seed: number) {
  let state = seed;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  return { next, int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)) };
}

afterEach(() => setLanguage('en'));

describe('every day from 2020 to 2032', () => {
  const days = Array.from({ length: 4500 }, (_, i) => addDays('2020-01-01', i));

  it('steps without skipping or repeating, also when clocks change', () => {
    expect(new Set(days).size).toBe(days.length);
    for (let i = 1; i < days.length; i++) {
      expect(daysBetween(days[i - 1], days[i])).toBe(1);
      expect(toDateKey(fromDateKey(days[i]))).toBe(days[i]);
    }
  });

  it('gives a sensible age for every pair of birthday and day', () => {
    const random = randomizer(1);
    for (let i = 0; i < 4000; i++) {
      const birth = days[random.int(0, 3000)];
      const on = addDays(birth, random.int(0, 1400));
      const { months, days: rest } = monthsAndDays(birth, on);
      expect(rest, `${birth} ${on}`).toBeGreaterThanOrEqual(0);
      expect(rest, `${birth} ${on}`).toBeLessThanOrEqual(30);
      expect(months).toBeGreaterThanOrEqual(0);
      expect(formatAge(birth, on)).not.toMatch(/-|NaN|undefined|\b0 (weeks|months|years)/);
    }
  });

  it('never adds up to more than a full day of sleep', () => {
    const random = randomizer(2);
    for (let round = 0; round < 60; round++) {
      const start = days[random.int(0, days.length - 5)];
      // Overlapping on purpose: both parents log the same nap, or a timer was forgotten.
      const sleeps = Array.from({ length: 12 }, () => {
        const from = atTime(start, '00:00').getTime() + random.int(0, 3 * 1440) * MINUTE;
        const sleep = makeEntry('sleep', new Date(from).toISOString(), {});
        sleep.endAt = new Date(from + random.int(0, 900) * MINUTE).toISOString();
        return sleep;
      });
      const now = atTime(addDays(start, 4), '12:00');
      for (const day of dailyStats(sleeps, [start, addDays(start, 1), addDays(start, 2)], now)) {
        const length = (fromDateKey(addDays(day.date, 1)).getTime() - fromDateKey(day.date).getTime()) / MINUTE;
        expect(day.sleepMinutes, start).toBeLessThanOrEqual(length);
      }
    }
  });
});

describe('numbers typed by tired people', () => {
  it('survives every kind of nonsense', () => {
    for (const text of ['', ' ', '.', ',', '-', '--3', '3..4', '3,4,5', '1e9', 'NaN', 'Infinity', '٣', '½', '0x1F', '3 4', '9'.repeat(400)]) {
      const parsed = parseNumber(text);
      expect(parsed === null || Number.isFinite(parsed), text).toBe(true);
      for (const quantity of ['weight', 'length', 'volume', 'temperature'] as Quantity[]) {
        const result = parseQuantity(quantity, text, 'metric');
        if (result.ok) expect(result.value).toBeUndefined();
      }
    }
  });

  it('opens and saves any measurement without drifting, in every unit and language', () => {
    const random = randomizer(3);
    const ranges: Record<Quantity, [number, number, number]> = {
      weight: [500, 20_000, 3], length: [300, 1000, 1], volume: [5, 400, 2], temperature: [34, 42, 0.06],
    };
    for (const language of ['en', 'cs', 'sk'] as Language[]) {
      setLanguage(language);
      for (const system of ['metric', 'imperial'] as const) {
        for (const [quantity, [min, max, slack]] of Object.entries(ranges) as [Quantity, [number, number, number]][]) {
          for (let i = 0; i < 60; i++) {
            const stored = quantity === 'temperature' ? random.int(min * 10, max * 10) / 10 : random.int(min, max);
            const once = parseQuantity(quantity, toInput(quantity, stored, system), system);
            expect(once.ok && Math.abs(once.value! - stored), `${quantity} ${stored} ${system}`).toBeLessThanOrEqual(slack);
            if (!once.ok) continue;
            expect(parseQuantity(quantity, toInput(quantity, once.value, system), system)).toEqual(once);
            expect(formatQuantity(quantity, stored, system)).not.toMatch(/NaN|undefined/);
          }
        }
      }
    }
  });
});

describe('charts', () => {
  it('finds axis steps for any data without hanging', () => {
    for (const [min, max] of [[0, 0], [0, 1e-9], [-5, 5], [3, 3], [1e9, 1e12], [-1e12, 1e12], [0.1, 0.10001]]) {
      const ticks = niceTicks(min, max);
      expect(ticks.length).toBeGreaterThan(1);
      expect(ticks.length).toBeLessThan(20);
      expect(ticks[0]).toBeLessThanOrEqual(min);
      expect(ticks.at(-1)).toBeGreaterThanOrEqual(max);
      expect(Number.isFinite(linear([ticks[0], ticks.at(-1)!], [0, 100])(min))).toBe(true);
    }
  });

  it('draws growth curves for any age and any early birth', () => {
    for (const gestationWeeks of [null, 22, 30, 36, 42]) {
      const child = makeChild({ gestationWeeks });
      for (const last of [28, 200, 731, 3000]) {
        for (const { value } of referenceCurve(child, 'weight', 1.88, 0, last)) expect(value).toBeGreaterThan(0);
      }
      for (const age of [0, 14, 100, 730, 740, 4000]) {
        const p = percentile(child, 'weight', 5000, addDays(child.birthDate, age));
        if (p !== null) expect(p >= 0 && p <= 100).toBe(true);
      }
    }
  });
});

describe('a messy log', () => {
  const now = new Date('2026-03-29T12:00');
  const odd: Entry[] = [
    { ...makeEntry('sleep', '2026-03-29T10:00', {}), endAt: new Date('2026-03-29T09:00').toISOString() },
    makeEntry('feeding', '2027-01-01T00:00', { method: 'bottle' }),
    makeEntry('feeding', '2026-03-28T10:00', { method: 'breast' }),
    makeEntry('growth', '2026-03-28T10:00', {}),
    makeEntry('custom', '2026-03-28T10:00', { metricId: 'gone', value: 'x' }),
    makeEntry('diaper', '1999-03-28T10:00', { wet: false, dirty: false }),
  ];

  it('is read without a crash in every language', () => {
    for (const language of ['en', 'cs', 'sk'] as Language[]) {
      setLanguage(language);
      for (const birthDate of ['2026-03-01', '2026-03-29', '2026-12-01', '1990-01-01']) {
        const child = makeChild({ birthDate, sex: null, birthWeightG: null });
        expect(() => insights(child, odd, now)).not.toThrow();
        expect(checkupReport(child, odd, 'imperial', now, 30)).not.toMatch(/undefined|null|NaN|Invalid/);
      }
    }
  });

  it('keeps the arc of the day inside the day', () => {
    const arc = dayArc(odd, now);
    for (const value of [arc.now, ...arc.feeds, ...arc.sleeps.flatMap((s) => [s.from, s.to])]) {
      expect(value >= 0 && value <= 1).toBe(true);
    }
    expect(sleepState(odd, now)?.since.getTime()).not.toBeNaN();
  });
});

describe('entries from a newer version of the app', () => {
  const entry = makeEntry('feeding', '2026-03-28T10:00', { method: 'breast' });
  const like = (patch: object) => ({ ...entry, ...patch }) as unknown as Entry;

  it('shows what it understands', () => {
    expect(isReadable(entry)).toBe(true);
    expect(isReadable(like({ type: 'custom', data: { metricId: 'gone', value: 5 } }))).toBe(true);
    expect(isReadable(like({ data: { method: 'tube' } }))).toBe(true);
    expect(known({ doctor: 1, other: 2 }, 'robot' as 'doctor', 'other')).toBe(2);
  });

  it('leaves out what would break a screen', () => {
    for (const patch of [
      { type: 'hologram' }, { type: 'constructor' }, { data: null }, { startAt: 'soon' }, { startAt: null }, { endAt: 'x' },
      { type: 'temperature', data: {} }, { type: 'symptom', data: { symptoms: 'Cough' } }, { type: 'growth', data: { weightG: 'heavy' } },
    ]) {
      expect(isReadable(like(patch)), JSON.stringify(patch)).toBe(false);
    }
  });

  it('reads all other rows when one is damaged', () => {
    expect(readRows(['1', '{', '3'], (text) => JSON.parse(text))).toEqual({ good: [1, 3], damaged: 1 });
  });

  it('points out a timer that was forgotten', () => {
    const now = new Date('2026-03-28T14:00');
    const running = { ...entry, data: { ...entry.data, running: true } };
    expect(insights(makeChild(), [running], now).map((i) => i.level)).toEqual(['watch']);
    expect(insights(makeChild(), [running], new Date('2026-03-28T10:40'))).toEqual([]);
  });
});

describe('one feed, one tick', () => {
  const fed = (time: string) => makeEntry('feeding', time, { method: 'breast' });
  const done = (routines: ReturnType<typeof makeRoutine>[], entries: Entry[], day = '2026-03-02') =>
    occurrencesOn(routines, entries, day).filter((o) => o.doneBy).length;

  it('does not tick off two routines', () => {
    const routines = [
      makeRoutine('child', { title: 'Breast', times: ['08:00'] }),
      makeRoutine('child', { title: 'Bottle', times: ['08:30'] }),
    ];
    expect(done(routines, [fed('2026-03-02T08:10')])).toBe(1);
    expect(done(routines, [fed('2026-03-02T08:10'), fed('2026-03-02T08:40')])).toBe(2);
  });

  it('does not count for two days around midnight', () => {
    const routine = makeRoutine('child', { times: ['00:00', '23:00'] });
    const entry = fed('2026-03-02T23:25');
    expect(done([routine], [entry], '2026-03-02') + done([routine], [entry], '2026-03-03')).toBe(1);
  });

  it('leaves the second automatic feed alone when only one was logged by hand', () => {
    const auto = { autoFrom: new Date('2026-03-01T00:00').toISOString(), autoWithin: 5, startDate: '2026-03-02' };
    const routines = [
      makeRoutine('child', { ...auto, times: ['08:00'] }),
      makeRoutine('child', { ...auto, times: ['08:30'] }),
    ];
    expect(checkInChanges(routines, [fed('2026-03-02T08:02')], new Date('2026-03-02T12:00')).add).toHaveLength(1);
  });

  it('repeats evenly for every choice', () => {
    for (const hours of [2, 3, 4, 6, 8, 12, 24]) {
      const times = timesEvery(hours, '23:45');
      expect(new Set(times).size).toBe(24 / hours);
      expect(times).toEqual([...times].sort());
    }
  });
});

describe('small things that hurt', () => {
  it('remembers the breast across a bottle in between', () => {
    const entries = [
      makeEntry('feeding', '2026-03-02T08:00', { method: 'breast', side: 'left' }),
      makeEntry('feeding', '2026-03-02T11:00', { method: 'bottle', amountMl: 60 }),
    ];
    expect(nextBreastSide(entries)).toBe('right');
    expect(nextBreastSide([])).toBe('left');
  });

  it('dials the first of two numbers, not both in one', () => {
    expect(dialable('601 000 111, 602 000 222')).toBe('601000111');
    expect(dialable('+421 901 000 111 / +421 902 000 222')).toBe('+421901000111');
    expect(dialable('112 / 155')).toBe('112');
    expect(dialable('02 / 5477-4166')).toBe('0254774166');
    expect(dialable('601000111 ext. 5')).toBe('601000111');
    expect(dialable('ask grandma')).toBe('');
  });

  it('treats words of the language itself as plain text', () => {
    setLanguage('cs');
    for (const text of ['constructor', 'toString', '__proto__', '{name}', '']) expect(tKnown(text)).toBe(text);
    expect(count('days', 0)).toBe('0 dní');
  });

  it('writes calendar files for any text', () => {
    const child = makeChild({ name: '👨‍👩‍👧 "Mia", \\ ; \n BEGIN:VEVENT' });
    const appointment = makeAppointment(child.id, { title: 'x\r\nEND:VCALENDAR', notes: 'č'.repeat(4000), location: '\u2028' });
    const file = toIcs(
      planEvents({
        children: [child], appointments: [appointment], routines: [], entries: [], unitSystem: 'metric',
        include: { appointments: true, routines: true, dailySummary: true }, now: new Date(),
      }),
      new Date(),
    );
    expect(file.match(/^BEGIN:VEVENT\r$/gm)).toHaveLength(1);
    expect(file.match(/^END:VCALENDAR\r$/gm)).toHaveLength(1);
    expect(foldLine('👶'.repeat(100)).split('\r\n').every((l) => Buffer.byteLength(l) <= 75)).toBe(true);
  });

  it('stays quick with two years of entries', () => {
    const entries = Array.from({ length: 20_000 }, (_, i) =>
      makeEntry('feeding', new Date(Date.UTC(2026, 0, 1) - i * 50 * MINUTE).toISOString(), { method: 'breast' }),
    );
    const now = new Date(Date.UTC(2026, 0, 1));
    const routines = [makeRoutine('child', { times: timesEvery(2, '00:00'), startDate: '2024-01-01' })];
    const start = performance.now();
    for (let i = 0; i < 10; i++) occurrencesOn(routines, entries, toDateKey(now));
    checkInChanges([{ ...routines[0], autoFrom: '2024-01-01T00:00:00Z' }], entries, now);
    expect(performance.now() - start).toBeLessThan(1500);
    expect(toTimeKey(now)).toMatch(/^\d\d:\d\d$/);
  });
});
