import { eventHash, type PlannedEvent } from './plan';

export type CalendarLinks = Record<string, { eventId: string; hash: string }>;

/** The two calendar operations we need. Implemented per platform in device.ts. */
export interface EventWriter {
  create(event: PlannedEvent): Promise<string>;
  /** Must succeed when the event is already gone. */
  remove(eventId: string): Promise<void>;
}

/**
 * Makes the calendar match the plan by touching only what changed.
 * A changed event is replaced: editing a repeating series in place behaves
 * differently on Android and iOS, replacing does not.
 *
 * `saveLinks` runs after every step, so that an interruption never leaves an
 * event behind that we no longer know about.
 */
export async function reconcile(
  planned: readonly PlannedEvent[],
  links: CalendarLinks,
  writer: EventWriter,
  saveLinks: (links: CalendarLinks) => void,
): Promise<{ created: number; removed: number }> {
  const wanted = new Map(planned.map((event) => [event.key, event]));
  let current = links;
  let created = 0;
  let removed = 0;

  for (const [key, link] of Object.entries(links)) {
    const event = wanted.get(key);
    if (event && eventHash(event) === link.hash) continue;
    await writer.remove(link.eventId);
    const { [key]: _gone, ...rest } = current;
    current = rest;
    saveLinks(current);
    removed += 1;
  }

  for (const event of planned) {
    if (current[event.key]) continue;
    const eventId = await writer.create(event);
    current = { ...current, [event.key]: { eventId, hash: eventHash(event) } };
    saveLinks(current);
    created += 1;
  }
  return { created, removed };
}
