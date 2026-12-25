import { toDateKey, toTimeKey } from '@/domain/dates';

import type { PlannedEvent } from './plan';

/** Writes RFC 5545 files, which Google, Apple and Outlook calendars all import. */

const escapeText = (text: string) =>
  text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

const utc = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
const day = (date: Date) => toDateKey(date).replaceAll('-', '');
/** Time without a zone: "8:00 wherever the family is", right for daily routines. */
const floating = (date: Date) => `${day(date)}T${toTimeKey(date).replace(':', '')}00`;

const byteLength = (char: string) => {
  const code = char.codePointAt(0)!;
  return code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
};

/** Lines may hold at most 75 bytes; longer ones continue after a space. */
export function foldLine(line: string): string {
  let out = '';
  let bytes = 0;
  for (const char of line) {
    const size = byteLength(char);
    if (bytes + size > 75) {
      out += '\r\n ';
      bytes = 1;
    }
    out += char;
    bytes += size;
  }
  return out;
}

function eventLines(event: PlannedEvent, stamp: Date): string[] {
  const out = ['BEGIN:VEVENT', `UID:${event.key.replace(/[^A-Za-z0-9-]/g, '-')}@lucina`, `DTSTAMP:${utc(stamp)}`];
  if (event.allDay) {
    out.push(`DTSTART;VALUE=DATE:${day(event.start)}`, `DTEND;VALUE=DATE:${day(event.end)}`);
  } else if (event.daily) {
    out.push(`DTSTART:${floating(event.start)}`, `DTEND:${floating(event.end)}`);
    const until = event.daily.lastDay && `;UNTIL=${event.daily.lastDay.replaceAll('-', '')}T235959`;
    out.push(`RRULE:FREQ=DAILY${until ?? ''}`);
  } else {
    out.push(`DTSTART:${utc(event.start)}`, `DTEND:${utc(event.end)}`);
  }
  out.push(`SUMMARY:${escapeText(event.title)}`);
  if (event.notes) out.push(`DESCRIPTION:${escapeText(event.notes)}`);
  if (event.location) out.push(`LOCATION:${escapeText(event.location)}`);
  if (event.alarmMinutes != null) {
    out.push(
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeText(event.title)}`,
      `TRIGGER:-PT${event.alarmMinutes}M`,
      'END:VALARM',
    );
  }
  out.push('END:VEVENT');
  return out;
}

export function toIcs(events: readonly PlannedEvent[], now: Date): string {
  const all = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Lucina//Baby routine//EN',
    'CALSCALE:GREGORIAN',
    ...events.flatMap((event) => eventLines(event, now)),
    'END:VCALENDAR',
  ];
  return all.map(foldLine).join('\r\n') + '\r\n';
}
