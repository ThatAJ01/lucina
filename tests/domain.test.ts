import { describe, expect, it } from 'vitest';

import { addDays, daysBetween, formatAge, lastDays, monthsAndDays } from '@/domain/dates';
import { formatPercentile, percentile } from '@/domain/growth';
import { insights } from '@/domain/insights';
import { checkupReport } from '@/domain/report';
import { occurrencesOn, routineKey, timesEvery } from '@/domain/routines';
import { average, checkupSummary, completeDays, dailyStats, weightTrend } from '@/domain/stats';
import type { Entry } from '@/domain/types';
import { formatQuantity, parseQuantity, toInput } from '@/domain/units';
import { niceTicks } from '@/ui/charts/scale';

import { makeChild, makeEntry, makeRoutine } from './helpers/records';

describe('dates', () => {
  it('steps over months, leap days and clock changes', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(lastDays('2026-03-02', 3)).toEqual(['2026-02-28', '2026-03-01', '2026-03-02']);
  });

  it('counts months for birthdays at the end of a month', () => {
    expect(monthsAndDays('2026-01-31', '2026-02-28')).toEqual({ months: 0, days: 28 });
    expect(monthsAndDays('2026-01-31', '2026-03-01')).toEqual({ months: 1, days: 1 });
  });

  it('describes age in days, then weeks, then months', () => {
    expect(formatAge('2026-03-01', '2026-03-02')).toBe('1 day old');
    expect(formatAge('2026-03-01', '2026-03-15')).toBe('2 weeks old');
    expect(formatAge('2026-03-01', '2026-03-23')).toBe('3 weeks, 1 day old');
    expect(formatAge('2026-03-01', '2026-06-05')).toBe('3 months, 4 days old');
    expect(formatAge('2026-03-05', '2026-03-01')).toBe('Due in 4 days');
  });

  it('counts in years from the first birthday', () => {
    expect(formatAge('2025-03-01', '2026-02-28')).toBe('11 months, 27 days old');
    expect(formatAge('2025-03-01', '2026-03-01')).toBe('1 year old');
    expect(formatAge('2025-03-01', '2026-06-19')).toBe('1 year, 3 months, 2 weeks, 4 days old');
    expect(formatAge('2025-03-01', '2026-03-09')).toBe('1 year, 1 week, 1 day old');
    expect(formatAge('2023-03-01', '2026-05-01')).toBe('3 years, 2 months old');
    // Born on a leap day.
    expect(formatAge('2024-02-29', '2025-02-28')).toBe('11 months, 30 days old');
    expect(formatAge('2024-02-29', '2025-03-01')).toBe('1 year, 1 day old');
  });
});

describe('units', () => {
  it('accepts a decimal comma and stores metric values', () => {
    expect(parseQuantity('weight', '3,45', 'metric')).toEqual({ ok: true, value: 3450 });
    expect(parseQuantity('temperature', '100.4', 'imperial')).toEqual({ ok: true, value: 38 });
  });

  it('keeps empty apart from wrong', () => {
    expect(parseQuantity('weight', ' ', 'metric')).toEqual({ ok: true, value: undefined });
    expect(parseQuantity('weight', '3.4.5', 'metric').ok).toBe(false);
    expect(parseQuantity('weight', '3450', 'metric').ok).toBe(false);
  });

  it('survives editing without changing the value', () => {
    for (const system of ['metric', 'imperial'] as const) {
      for (const grams of [2875, 3410, 4995]) {
        const again = parseQuantity('weight', toInput('weight', grams, system), system);
        expect(again.ok && Math.abs(again.value! - grams)).toBeLessThanOrEqual(system === 'metric' ? 0 : 3);
      }
    }
    expect(formatQuantity('weight', 3400, 'metric')).toBe('3.40 kg');
  });
});

describe('growth percentiles', () => {
  const boy = makeChild({ sex: 'male', birthDate: '2026-01-01' });

  // Published WHO table, boys, 6 months: 3rd 6.4 kg, 50th 7.9 kg, 97th 9.8 kg.
  it.each([
    [6400, 3],
    [7934, 50],
    [9800, 97],
  ])('puts a 6 month old boy of %i g near the %ith percentile', (grams, expected) => {
    expect(percentile(boy, 'weight', grams, '2026-07-02')).toBeGreaterThan(expected - 1.5);
    expect(percentile(boy, 'weight', grams, '2026-07-02')).toBeLessThan(expected + 1.5);
  });

  it('stays silent when a percentile would mislead', () => {
    expect(percentile(boy, 'weight', 3300, '2026-01-10')).toBeNull();
    expect(percentile({ ...boy, sex: null }, 'weight', 7900, '2026-07-02')).toBeNull();
    // Born at 30 weeks: at 5 weeks of age still before the due date.
    expect(percentile({ ...boy, gestationWeeks: 30 }, 'weight', 2500, '2026-02-05')).toBeNull();
  });

  it('corrects the age of babies born early', () => {
    const early = percentile({ ...boy, gestationWeeks: 32 }, 'weight', 5500, '2026-05-01')!;
    expect(early).toBeGreaterThan(percentile(boy, 'weight', 5500, '2026-05-01')!);
  });

  it('writes ordinals correctly', () => {
    expect([1, 2, 3, 11, 12, 21, 50].map((p) => formatPercentile(p).split(' ')[0])).toEqual([
      '1st', '2nd', '3rd', '11th', '12th', '21st', '50th',
    ]);
  });
});

describe('daily stats', () => {
  const now = new Date('2026-03-06T12:00');
  const entries: Entry[] = [
    makeEntry('feeding', '2026-03-05T08:00', { method: 'bottle', milk: 'formula', amountMl: 60 }),
    makeEntry('feeding', '2026-03-05T11:00', { method: 'breast', side: 'left' }, '2026-03-05T11:20'),
    makeEntry('diaper', '2026-03-05T11:30', { wet: true, dirty: true }),
    makeEntry('sleep', '2026-03-05T22:30', {}, '2026-03-06T01:00'),
    makeEntry('feeding', '2026-03-06T08:00', { method: 'bottle', amountMl: 90 }),
  ];

  it('splits a night between two days', () => {
    const [yesterday, today] = dailyStats(entries, ['2026-03-05', '2026-03-06'], now);
    expect(yesterday).toMatchObject({ feeds: 2, milkMl: 60, breastMinutes: 20, wet: 1, dirty: 1, sleepMinutes: 90 });
    expect(today).toMatchObject({ feeds: 1, milkMl: 90, sleepMinutes: 60 });
  });

  it('counts a night that began before the period', () => {
    expect(dailyStats(entries, ['2026-03-06'], now)[0].sleepMinutes).toBe(60);
  });

  it('counts a running timer up to now', () => {
    const nap = makeEntry('sleep', '2026-03-06T11:15', {});
    nap.data.running = true;
    expect(dailyStats([nap], ['2026-03-06'], now)[0].sleepMinutes).toBe(45);
  });

  it('leaves today and untracked days out of averages', () => {
    const days = completeDays(dailyStats(entries, lastDays('2026-03-06', 7), now), '2026-03-06');
    expect(days).toHaveLength(1);
    expect(average(days, 'feeds')).toBe(2);
    expect(checkupSummary(makeChild(), [], now, 7).feeds).toBeNull();
  });

  it('follows weight since birth', () => {
    const trend = weightTrend(makeChild({ birthWeightG: 3500 }), [
      makeEntry('growth', '2026-03-04T09:00', { weightG: 3290 }),
      makeEntry('growth', '2026-03-10T09:00', { weightG: 3470 }),
    ]);
    expect(trend).toMatchObject({ latestG: 3470, gainPerDay: 30 });
    expect(trend!.changeFromBirth).toBeCloseTo(-0.857, 2);
  });

  it('writes a report a doctor can read', () => {
    const report = checkupReport(
      makeChild(),
      [...entries, makeEntry('temperature', '2026-03-05T20:00', { celsius: 38.2 })],
      'metric',
      now,
      7,
    );
    expect(report).toContain('Mia, 5 days old');
    expect(report).toContain('Feeds: 2');
    expect(report).toContain('38.2 °C');
    expect(report).not.toMatch(/undefined|null|NaN/);
  });
});

describe('insights', () => {
  const child = makeChild({ birthDate: '2026-03-01', birthWeightG: 3500 });
  const at = (day: string) => new Date(`2026-03-${day}T12:00`);
  const ids = (entries: Entry[], now: Date, who = child) => insights(who, entries, now).map((i) => i.id);

  it('flags fever only from 38.0 on and only while recent', () => {
    expect(ids([makeEntry('temperature', '2026-03-10T10:00', { celsius: 38 })], at('10'))).toEqual(['fever']);
    expect(ids([makeEntry('temperature', '2026-03-10T10:00', { celsius: 37.9 })], at('10'))).toEqual([]);
    expect(ids([makeEntry('temperature', '2026-03-08T10:00', { celsius: 39 })], at('10'))).toEqual([]);
  });

  it('flags pale stool, and black stool only after the first days', () => {
    const stool = (day: string, stoolColor: 'pale' | 'black') =>
      makeEntry('diaper', `2026-03-${day}T10:00`, { wet: false, dirty: true, stoolColor });
    expect(ids([stool('10', 'pale')], at('10'))).toEqual(['pale-stool']);
    expect(ids([stool('02', 'black')], at('02'))).toEqual([]);
    expect(ids([stool('10', 'black')], at('10'))).toEqual(['black-stool']);
  });

  it('flags weight loss over 10% and slow recovery', () => {
    expect(ids([makeEntry('growth', '2026-03-04T10:00', { weightG: 3150 })], at('04'))).toEqual(['weight-loss']);
    expect(ids([makeEntry('growth', '2026-03-04T10:00', { weightG: 3300 })], at('04'))).toEqual([]);
    expect(ids([makeEntry('growth', '2026-03-16T10:00', { weightG: 3450 })], at('16'))).toEqual(['birth-weight']);
  });

  it('does not mistake a missing log for a missing diaper', () => {
    const feeds = Array.from({ length: 8 }, (_, i) =>
      makeEntry('feeding', `2026-03-09T${String(i * 2 + 1).padStart(2, '0')}:00`, { method: 'breast' }),
    );
    expect(ids(feeds, at('10'))).toEqual([]);
    expect(ids([...feeds, makeEntry('diaper', '2026-03-09T10:00', { wet: true, dirty: false })], at('10'))).toEqual([
      'wet-diapers',
    ]);
  });
});

describe('care plan', () => {
  it('repeats around the clock', () => {
    expect(timesEvery(3, '07:30')).toEqual([
      '01:30', '04:30', '07:30', '10:30', '13:30', '16:30', '19:30', '22:30',
    ]);
    expect(timesEvery(24, '09:00')).toEqual(['09:00']);
  });

  it('shows only active days and what was ticked off', () => {
    const routine = makeRoutine('child', { startDate: '2026-03-02', endDate: '2026-03-03' });
    const done = makeEntry('feeding', '2026-03-02T08:10', { method: 'breast' });
    done.data.routineKey = routineKey(routine.id, '2026-03-02', '08:00');
    expect(occurrencesOn([routine], [done], '2026-03-02').map((o) => o.doneBy !== null)).toEqual([true, false]);
    expect(occurrencesOn([routine], [], '2026-03-01')).toHaveLength(0);
    expect(occurrencesOn([routine], [], '2026-03-04')).toHaveLength(0);
  });
});

describe('ticking off by time', () => {
  const plan = makeRoutine('child', { times: ['08:00', '11:00'] });
  const fed = (time: string) => makeEntry('feeding', `2026-03-02T${time}`, { method: 'breast' });
  const done = (entries: Entry[], routine = plan) =>
    occurrencesOn([routine], entries, '2026-03-02').map((o) => o.doneBy?.id ?? null);

  it('counts a feed logged around the planned time, once', () => {
    const early = fed('07:40');
    const near = fed('08:10');
    expect(done([early, near])).toEqual([near.id, null]);
    expect(done([fed('09:30')])).toEqual([null, null]);
  });

  it('never lets one medicine tick off another', () => {
    const vitamin = makeRoutine('child', { title: 'Vitamin D', entryType: 'medication', times: ['08:00'] });
    expect(done([makeEntry('medication', '2026-03-02T08:00', { name: 'Paracetamol' })], vitamin)).toEqual([null]);
  });
});

describe('chart axes', () => {
  it('uses round steps that cover the data', () => {
    expect(niceTicks(0, 11)).toEqual([0, 5, 10, 15]);
    expect(niceTicks(2.1, 5.8)).toEqual([2, 3, 4, 5, 6]);
    const flat = niceTicks(3.4, 3.4);
    expect(flat[0]).toBeLessThanOrEqual(3.4);
    expect(flat.at(-1)).toBeGreaterThanOrEqual(3.4);
  });
});
