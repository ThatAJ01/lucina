import type { EventWriter } from './reconcile';

export interface DeviceCalendar {
  id: string;
  title: string;
  /** The account it belongs to, for example a Google address or "iCloud". */
  account: string;
}

export interface CalendarDevice {
  /** False in the browser and in Expo Go, where only the .ics export works. */
  readonly supported: boolean;
  /** Asks for permission when needed. Returns false when the user said no. */
  requestAccess(): Promise<boolean>;
  listWritable(): Promise<DeviceCalendar[]>;
  writer(calendarId: string): EventWriter;
}
