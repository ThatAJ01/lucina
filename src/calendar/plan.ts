import { addDays, atTime, formatDuration, fromDateKey, lastDays, MINUTE, toDateKey } from '@/domain/dates';
import { completeDays, dailyStats, type DayStats } from '@/domain/stats';
import { achieved, ageText, beginning, LAST_BIRTHDAY, monthDay } from '@/domain/milestones';
import type { Appointment, Child, Entry, Routine } from '@/domain/types';
import { formatQuantity, type UnitSystem } from '@/domain/units';
import { count, t } from '@/i18n';

/** A calendar event as it should exist, independent of any calendar app. */
export interface PlannedEvent {
  /** Stable over time, so that a changed event updates instead of duplicating. */
  key: string;
  title: string;
  notes: string;
  location: string;
  start: Date;
  /** For all-day events this is the first day after the event. */
  end: Date;
  allDay: boolean;
  /** Repeats every day at the same local time, up to and including `lastDay`. */
  daily: { lastDay: string | null } | null;
  alarmMinutes: number | null;
}

export interface PlanInput {
  children: readonly Child[];
  appointments: readonly Appointment[];
  routines: readonly Routine[];
  entries: readonly Entry[];
  include: { appointments: boolean; routines: boolean; dailySummary: boolean; milestones?: boolean };
  unitSystem: UnitSystem;
  now: Date;
  /** Children we see only parts of: a daily summary would be wrong for them. */
  partlySeen?: readonly string[];
  /** Children whose milestones are not shared with us. */
  withoutMoments?: readonly string[];
}

const ROUTINE_MINUTES = 15;
const SUMMARY_DAYS = 30;

const lines = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join('\n');

function appointmentEvent(appointment: Appointment, child: Child): PlannedEvent {
  return {
    key: `appointment:${appointment.id}`,
    title: `${appointment.title} (${child.name})`,
    notes: lines(appointment.doctor && `${t('Doctor or nurse')}: ${appointment.doctor}`, appointment.notes),
    location: appointment.location,
    start: new Date(appointment.startAt),
    end: new Date(appointment.endAt),
    allDay: false,
    daily: null,
    alarmMinutes: appointment.reminderMinutes,
  };
}

function routineEvents(routine: Routine, child: Child): PlannedEvent[] {
  return routine.times.map((time) => {
    const start = atTime(routine.startDate, time);
    return {
      key: `routine:${routine.id}:${time}`,
      title: `${routine.title} (${child.name})`,
      notes: routine.instructions,
      location: '',
      start,
      end: new Date(start.getTime() + ROUTINE_MINUTES * MINUTE),
      allDay: false,
      daily: { lastDay: routine.endDate },
      alarmMinutes: 0,
    };
  });
}

export function describeDay(day: DayStats, unitSystem: UnitSystem): string {
  return lines(
    day.feeds > 0 && `${t('Feeds')}: ${day.feeds}`,
    day.milkMl > 0 && `${t('From the bottle')}: ${formatQuantity('volume', day.milkMl, unitSystem)}`,
    day.breastMinutes >= 1 && `${t('Breastfeeding')}: ${formatDuration(day.breastMinutes)}`,
    day.sleepMinutes >= 1 && `${t('Sleep')}: ${formatDuration(day.sleepMinutes)}`,
    day.wet + day.dirty > 0 && t('Diapers: {wet} wet, {dirty} dirty', { wet: day.wet, dirty: day.dirty }),
    day.maxCelsius != null && `${t('Highest temperature')}: ${formatQuantity('temperature', day.maxCelsius, unitSystem)}`,
  );
}

function summaryEvents(input: PlanInput, child: Child): PlannedEvent[] {
  const today = toDateKey(input.now);
  const entries = input.entries.filter((entry) => entry.childId === child.id);
  return completeDays(dailyStats(entries, lastDays(today, SUMMARY_DAYS + 1), input.now), today).map((day) => ({
    key: `day:${child.id}:${day.date}`,
    title: `${child.name}: ${count('feeds', day.feeds)}, ${t('{wet} wet, {dirty} dirty', { wet: day.wet, dirty: day.dirty })}`,
    notes: describeDay(day, input.unitSystem),
    location: '',
    start: fromDateKey(day.date),
    end: fromDateKey(addDays(day.date, 1)),
    allDay: true,
    daily: null,
    alarmMinutes: null,
  }));
}

/** A reminder on each coming monthly birthday on which something new may begin. */
function birthdayEvents(input: PlanInput, child: Child): PlannedEvent[] {
  const today = toDateKey(input.now);
  const done = achieved(input.entries.filter((entry) => entry.childId === child.id));
  const events: PlannedEvent[] = [];
  for (let months = 1; months <= LAST_BIRTHDAY; months++) {
    const day = monthDay(child.birthDate, months);
    if (day < today) continue;
    const milestones = beginning(child, months, done);
    if (milestones.length === 0) continue;
    const start = atTime(day, '09:00');
    events.push({
      key: `birthday:${child.id}:${months}`,
      title: t('{name} is {age} old today', { name: child.name, age: ageText(months) }),
      notes: lines(
        t('From about this age, a child may start to do this:'),
        ...milestones.map((milestone) => `- ${t(milestone.title)}`),
        t('Every child has their own pace. Earlier or later does not mean better or worse.'),
      ),
      location: '',
      start,
      end: new Date(start.getTime() + 15 * MINUTE),
      allDay: false,
      daily: null,
      alarmMinutes: 0,
    });
  }
  return events;
}

/** Everything that belongs in the calendar right now. */
export function planEvents(input: PlanInput): PlannedEvent[] {
  return input.children.flatMap((child) => [
    ...(input.include.appointments
      ? input.appointments.filter((a) => a.childId === child.id).map((a) => appointmentEvent(a, child))
      : []),
    ...(input.include.routines
      ? input.routines.filter((r) => r.childId === child.id).flatMap((r) => routineEvents(r, child))
      : []),
    ...(input.include.dailySummary && !input.partlySeen?.includes(child.id) ? summaryEvents(input, child) : []),
    ...(input.include.milestones && !input.withoutMoments?.includes(child.id) ? birthdayEvents(input, child) : []),
  ]);
}

/** Changes whenever anything visible in the event changes. */
export function eventHash(event: PlannedEvent): string {
  const { key: _key, ...content } = event;
  return JSON.stringify(content);
}
