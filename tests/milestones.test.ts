import { afterEach, describe, expect, it } from 'vitest';

import { toIcs } from '@/calendar/ics';
import { planEvents, type PlanInput } from '@/calendar/plan';
import {
  achieved, ageText, beginning, birthdayNotice, developmentMonths, MILESTONES, milestoneOf, monthDay, rangeText, timeline, whenText, windowOf,
} from '@/domain/milestones';
import { addDays } from '@/domain/dates';
import { setLanguage } from '@/i18n';

import { makeChild, makeEntry } from './helpers/records';

afterEach(() => setLanguage('en'));

const born = (birthDate: string, gestationWeeks: number | null = null) => ({ ...makeChild(), birthDate, gestationWeeks });
const none = new Map<string, unknown>();
const keys = (list: readonly { key: string }[]) => list.map(({ key }) => key);
const walks = milestoneOf('walks')!;

describe('the list', () => {
  it('has unique keys and a sensible range around every milestone', () => {
    expect(new Set(keys(MILESTONES)).size).toBe(MILESTONES.length);
    for (const milestone of MILESTONES) {
      const [early, late] = windowOf(milestone);
      expect(milestone.to, milestone.key).toBeGreaterThanOrEqual(milestone.from);
      expect(early, milestone.key).toBeLessThanOrEqual(milestone.from);
      expect(late, milestone.key).toBeGreaterThanOrEqual(milestone.to);
      // Never a single month: that would be a deadline.
      expect(late - early, milestone.key).toBeGreaterThan(1);
    }
  });

  it('says when in words, also in halves of a year', () => {
    expect(whenText(walks)).toBe('Usually 11–12 months, for some 9–18 months');
    expect(whenText(milestoneOf('rolls')!)).toBe('Usually 6–8 months, give or take 2 months');
    expect(whenText(milestoneOf('two-blocks')!)).toBe('Usually about 15 months, give or take 3 months');
    expect(rangeText(42, 60)).toBe('3½–5 years');
    expect(rangeText(18, 36)).toBe('18–36 months');
    setLanguage('cs');
    expect(rangeText(30, 30)).toBe('asi 2½ roku');
    expect(rangeText(24, 36)).toBe('2–3 roky');
    setLanguage('sk');
    expect(rangeText(66, 66)).toBe('asi 5½ roka');
    expect(ageText(15)).toBe('1 rok, 3 mesiace');
  });
});

describe('the timeline', () => {
  it('moves a milestone from later to now to not noted', () => {
    const where = (age: number) => {
      const lists = timeline(age, none);
      return (['next', 'now', 'open'] as const).find((name) => lists[name].includes(walks));
    };
    expect([8, 9, 12, 18, 19].map(where)).toEqual(['next', 'now', 'now', 'now', 'open']);
    expect(keys(timeline(12, new Map([['walks', 1]])).now)).not.toContain('walks');
  });

  it('recognizes what was reached, also from before there were keys and in another language', () => {
    const at = (time: string, data: object) => makeEntry('milestone', time, data as never);
    setLanguage('sk');
    const found = achieved([
      at('2026-05-02T12:00', { name: 'Walks alone', key: 'walks' }),
      at('2026-05-01T12:00', { name: 'Walks alone', key: 'walks' }),
      at('2026-04-01T12:00', { name: 'First tooth' }),
      at('2026-04-01T12:00', { name: 'První úsměv' }),
      at('2026-04-01T12:00', { name: 'Saw the sea' }),
      { ...at('2026-04-01T12:00', { name: 'Runs', key: 'runs' }), deletedAt: '2026-04-02T12:00:00Z' },
    ]);
    expect([...found.keys()].sort()).toEqual(['first-tooth', 'smiles', 'walks']);
    expect(new Date(found.get('walks')!.startAt).getDate()).toBe(1);
  });

  it('counts babies born early from the due date until they are two', () => {
    expect(developmentMonths(born('2026-01-01'), '2026-07-01')).toBe(6);
    expect(developmentMonths(born('2026-01-01', 32), '2026-07-01')).toBe(4);
    expect(developmentMonths(born('2026-01-01', 32), '2026-02-01')).toBe(0);
    expect(developmentMonths(born('2026-01-01', 32), '2028-01-01')).toBe(24);
  });
});

describe('birthdays', () => {
  it('tell on the day, for a week, what may begin', () => {
    const child = born('2026-01-15');
    expect(birthdayNotice(child, '2026-10-14', none)).toBeNull();
    const notice = birthdayNotice(child, '2026-10-15', none)!;
    expect(notice).toMatchObject({ months: 9, isToday: true });
    expect(keys(notice.milestones)).toContain('crawls');
    expect(keys(notice.milestones)).not.toContain('walks');
    expect(birthdayNotice(child, '2026-10-21', none)?.isToday).toBe(false);
    expect(birthdayNotice(child, '2026-10-22', none)).toBeNull();
    expect(keys(birthdayNotice(child, '2026-10-15', new Map([['crawls', 1]]))!.milestones)).not.toContain('crawls');
  });

  it('keep quiet in months without news, but never on a real birthday', () => {
    const child = born('2026-01-15');
    expect(birthdayNotice(child, '2027-06-15', none)).toBeNull();
    for (const year of [2027, 2028, 2029, 2030, 2031, 2032]) {
      expect(birthdayNotice(child, `${year}-01-15`, none)?.milestones.length, String(year)).toBeGreaterThan(0);
    }
    expect(birthdayNotice(child, '2033-01-15', none)).toBeNull();
    expect(birthdayNotice(child, '2026-01-01', none)).toBeNull();
  });

  it('happen once a month for every day of birth, and name every milestone exactly once', () => {
    for (const child of [born('2026-01-31'), born('2024-02-29'), born('2026-08-30', 31), born('2026-05-01', 35)]) {
      const days = new Map<number, number>();
      for (let day = child.birthDate, i = 0; i < 2250; i++, day = addDays(day, 1)) {
        const notice = birthdayNotice(child, day, none);
        if (notice?.isToday) days.set(notice.months, (days.get(notice.months) ?? 0) + 1);
      }
      expect([...days.values()].every((n) => n === 1), child.birthDate).toBe(true);
      const named = Array.from({ length: 73 }, (_, months) => keys(beginning(child, months, none))).flat();
      expect([...named].sort(), child.birthDate).toEqual(keys(MILESTONES).sort());
    }
    expect(monthDay('2026-01-31', 1)).toBe('2026-03-01');
    expect(monthDay('2026-01-31', 2)).toBe('2026-03-31');
  });
});

describe('the calendar', () => {
  const child = { ...born('2026-01-15'), name: 'Mia' };
  const input = (patch: Partial<PlanInput> = {}): PlanInput => ({
    children: [child], appointments: [], routines: [], entries: [], unitSystem: 'metric', now: new Date('2026-10-01T12:00'),
    include: { appointments: true, routines: true, dailySummary: false, milestones: true },
    ...patch,
  });

  it('reminds in the morning of each birthday that brings something new', () => {
    const [first, ...rest] = planEvents(input());
    expect(first).toMatchObject({ title: 'Mia is 9 months old today', alarmMinutes: 0, allDay: false });
    expect(first.start).toEqual(new Date('2026-10-15T09:00'));
    expect(first.notes).toContain('Crawls');
    expect(first.notes).toContain('own pace');
    expect(rest.every((event) => event.start > first.start)).toBe(true);
    expect(toIcs([first], new Date())).toContain('TRIGGER:-PT0M');
  });

  it('leaves out what was reached, what is switched off and what is not shared', () => {
    const entries = [makeEntry('milestone', '2026-09-20T12:00', { name: 'Crawls', key: 'crawls' }, null, child.id)];
    expect(planEvents(input({ entries }))[0].notes).not.toContain('Crawls');
    expect(planEvents(input({ include: { appointments: true, routines: true, dailySummary: false } }))).toEqual([]);
    expect(planEvents(input({ withoutMoments: [child.id] }))).toEqual([]);
  });
});
