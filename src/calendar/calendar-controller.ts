import { useEffect } from 'react';
import { create } from 'zustand';

import { setMeta, useStore, type CalendarSettings } from '@/data/store';
import { shareFile } from '@/ui/share-file';

import { calendarDevice } from './device';
import { googleCalendarUrl } from './google-link';
import { toIcs } from './ics';
import { planEvents, type PlannedEvent } from './plan';
import { reconcile } from './reconcile';

interface CalendarStatus {
  busy: boolean;
  error: string | null;
  lastUpdatedAt: string | null;
}

export const useCalendarStatus = create<CalendarStatus>(() => ({ busy: false, error: null, lastUpdatedAt: null }));

const alive = <T extends { deletedAt: string | null }>(records: Record<string, T>) =>
  Object.values(records).filter((record) => record.deletedAt === null);

function currentPlan(include: Omit<CalendarSettings, 'calendarId'>): PlannedEvent[] {
  const { tables, meta } = useStore.getState();
  return planEvents({
    children: Object.values(tables.children),
    appointments: alive(tables.appointments),
    routines: alive(tables.routines),
    entries: alive(tables.entries),
    include,
    unitSystem: meta.unitSystem,
    now: new Date(),
    partlySeen: meta.members.filter((m) => m.userId === meta.accountId && m.sees).map((m) => m.childId),
    withoutMoments: meta.members
      .filter((m) => m.userId === meta.accountId && m.sees && !m.sees.includes('moments'))
      .map((m) => m.childId),
  });
}

let queue: Promise<void> = Promise.resolve();

/** Brings the phone's calendar up to date. Runs are queued, never parallel. */
export function updateCalendar(): Promise<void> {
  queue = queue.then(async () => {
    const { calendar, calendarLinks } = useStore.getState().meta;
    const target = calendar.calendarId;
    if (!calendarDevice.supported || (!target && Object.keys(calendarLinks).length === 0)) return;
    useCalendarStatus.setState({ busy: true });
    try {
      await reconcile(
        target ? currentPlan(calendar) : [],
        calendarLinks,
        calendarDevice.writer(target ?? ''),
        (links) => setMeta('calendarLinks', links),
      );
      useCalendarStatus.setState({ busy: false, error: null, lastUpdatedAt: new Date().toISOString() });
    } catch (error) {
      useCalendarStatus.setState({ busy: false, error: error instanceof Error ? error.message : String(error) });
    }
  });
  return queue;
}

/** Switches the target calendar. Null turns the feature off and removes our events. */
export async function chooseCalendar(calendarId: string | null) {
  const { calendar } = useStore.getState().meta;
  if (calendar.calendarId === calendarId) return;
  if (calendar.calendarId) {
    // Take everything out of the old calendar before writing to the new one.
    setMeta('calendar', { ...calendar, calendarId: null });
    await updateCalendar();
  }
  setMeta('calendar', { ...useStore.getState().meta.calendar, calendarId });
  await updateCalendar();
}

/** Keeps the calendar current while the app is open. */
export function useCalendarUpdates(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    void updateCalendar();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = useStore.subscribe((state, previous) => {
      const changed =
        state.tables !== previous.tables ||
        state.meta.calendar !== previous.meta.calendar ||
        state.meta.unitSystem !== previous.meta.unitSystem ||
        state.meta.language !== previous.meta.language;
      if (!changed) return;
      clearTimeout(timer);
      timer = setTimeout(() => void updateCalendar(), 2000);
    });
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [ready]);
}

export function shareAllAsFile(include: Omit<CalendarSettings, 'calendarId'>) {
  return shareFile('lucina.ics', toIcs(currentPlan(include), new Date()), 'text/calendar');
}

export function shareAppointmentAsFile(appointmentId: string) {
  return shareFile('appointment.ics', toIcs(eventsOf(appointmentId), new Date()), 'text/calendar');
}

/** The address that opens Google Calendar with this appointment filled in. */
export function appointmentInGoogle(appointmentId: string): string | null {
  const [event] = eventsOf(appointmentId);
  return event ? googleCalendarUrl(event) : null;
}

const eventsOf = (appointmentId: string) =>
  currentPlan({ appointments: true, routines: false, dailySummary: false, milestones: false }).filter(
    (event) => event.key === `appointment:${appointmentId}`,
  );
