import * as Calendar from 'expo-calendar';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

import { atTime, toDateKey } from '@/domain/dates';

import type { CalendarDevice } from './device.types';
import type { PlannedEvent } from './plan';

/**
 * Writes to the calendars set up on the phone. When the chosen calendar belongs
 * to a Google or iCloud account, the system syncs our events to that account.
 */

function toNative(event: PlannedEvent) {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return {
    title: event.title,
    notes: event.notes,
    location: event.location,
    allDay: event.allDay,
    ...times(event, timeZone),
    ...(event.alarmMinutes != null && { alarms: [{ relativeOffset: -event.alarmMinutes }] }),
    ...(event.daily && {
      recurrenceRule: {
        frequency: Calendar.Frequency.DAILY,
        interval: 1,
        ...(event.daily.lastDay && { endDate: atTime(event.daily.lastDay, '23:59') }),
      },
    }),
  };
}

function times(event: PlannedEvent, timeZone: string) {
  if (!event.allDay) return { startDate: event.start, endDate: event.end, timeZone };
  if (Platform.OS === 'android') {
    // Android requires all-day events to run from midnight to midnight in UTC.
    return {
      startDate: new Date(`${toDateKey(event.start)}T00:00:00Z`),
      endDate: new Date(`${toDateKey(event.end)}T00:00:00Z`),
      timeZone: 'UTC',
    };
  }
  // On iOS the end day of an all-day event is included.
  return { startDate: event.start, endDate: event.start, timeZone };
}

export const calendarDevice: CalendarDevice = {
  supported: Constants.executionEnvironment !== ExecutionEnvironment.StoreClient,

  async requestAccess() {
    return (await Calendar.requestCalendarPermissions()).granted;
  },

  async listWritable() {
    const calendars = await Calendar.getCalendars(Calendar.EntityTypes.EVENT);
    return calendars
      .filter((calendar) => calendar.allowsModifications)
      .map((calendar) => ({ id: calendar.id, title: calendar.title, account: calendar.source.name }));
  },

  writer: (calendarId) => ({
    async create(event) {
      const calendar = await Calendar.ExpoCalendar.get(calendarId);
      return (await calendar.createEvent(toNative(event))).id;
    },
    async remove(eventId) {
      let event;
      try {
        event = await Calendar.ExpoCalendarEvent.get(eventId);
      } catch {
        return; // The user already deleted it in their calendar app.
      }
      // "futureEvents" from the first occurrence on means the whole series.
      await (event.recurrenceRule ? event.getOccurrenceSync({ futureEvents: true }) : event).delete();
    },
  }),
};
