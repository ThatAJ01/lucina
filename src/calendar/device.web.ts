import type { CalendarDevice } from './device.types';

const unavailable = () => Promise.reject(new Error('Browsers have no access to the device calendar.'));

export const calendarDevice: CalendarDevice = {
  supported: false,
  requestAccess: async () => false,
  listWritable: async () => [],
  writer: () => ({ create: unavailable, remove: unavailable }),
};
