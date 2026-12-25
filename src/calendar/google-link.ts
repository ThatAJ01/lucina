import type { PlannedEvent } from './plan';

const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');

/** Opens Google Calendar with the event filled in. The user still presses Save there. */
export function googleCalendarUrl(event: PlannedEvent): string {
  const values = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${stamp(event.start)}/${stamp(event.end)}`,
    details: event.notes.slice(0, 1000),
    location: event.location,
  });
  return `https://calendar.google.com/calendar/render?${values}`;
}
