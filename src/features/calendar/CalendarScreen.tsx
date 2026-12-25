import { router } from 'expo-router';
import { useMemo, useState } from 'react';

import { useActiveChild, useCanEdit, useRecords, useSees } from '@/data/hooks';
import { formatDate, relativeDay, toDateKey } from '@/domain/dates';
import { occurrencesOn } from '@/domain/routines';
import { AppointmentCard } from '@/features/appointments/AppointmentCard';
import { EntryList } from '@/features/log/EntryList';
import { RoutineChecklist } from '@/features/routines/RoutineChecklist';
import { t } from '@/i18n';
import { Band } from '@/ui/Band';
import { Button } from '@/ui/Button';
import { Section } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useNow } from '@/ui/use-now';
import { Columns, Panel } from '@/ui/wide';

import { MonthGrid, type DayMark } from './MonthGrid';

/** The month at a glance, and everything planned and logged on the chosen day. */
export function CalendarScreen() {
  const child = useActiveChild();
  const now = useNow(60_000);
  const today = toDateKey(now);
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState(today);
  const entries = useRecords('entries', child?.id);
  const routines = useRecords('routines', child?.id);
  const appointments = useRecords('appointments', child?.id);
  const canEdit = useCanEdit(child?.id);
  const sees = useSees(child?.id);

  const marks = useMemo(() => {
    const map = new Map<string, DayMark>();
    const mark = (iso: string, patch: Partial<DayMark>) => {
      const key = toDateKey(new Date(iso));
      map.set(key, { appointment: false, entries: false, ...map.get(key), ...patch });
    };
    for (const entry of entries) mark(entry.startAt, { entries: true });
    for (const appointment of appointments) mark(appointment.startAt, { appointment: true });
    return map;
  }, [entries, appointments]);

  if (!child) return null;
  const onDay = (iso: string) => toDateKey(new Date(iso)) === selected;
  const dayAppointments = appointments
    .filter((a) => onDay(a.startAt))
    .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
  const next = appointments
    .filter((a) => new Date(a.endAt) >= now)
    .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))[0];
  const nextText = !sees('appointments')
    ? undefined
    : next
    ? t('Next: {title}, {day}', { title: next.title, day: relativeDay(toDateKey(new Date(next.startAt)), today) })
    : t('No appointments coming up');
  const plan = occurrencesOn(routines, entries, selected);
  const heading = relativeDay(selected, today);
  const fullDate = formatDate(selected, { weekday: 'long', day: 'numeric', month: 'long' });

  function select(date: string) {
    setSelected(date);
    setMonth(date);
  }

  return (
    <Screen withoutHeader page hero={<Band tone="sleep" glyph="calendar" title={t('Calendar')} detail={nextText} />}>
      <Columns
        main={
          <Panel>
            <MonthGrid
              month={month}
              selected={selected}
              today={today}
              marks={marks}
              onSelect={select}
              onMonth={setMonth}
            />
          </Panel>
        }
        side={
          <>
            <Text variant="heading">{/\d/.test(heading) ? fullDate : `${heading}, ${fullDate}`}</Text>
            {dayAppointments.map((appointment) => (
              <AppointmentCard key={appointment.id} appointment={appointment} today={today} />
            ))}
            {canEdit && (
              <Button
                title={t('Add appointment')}
                kind="secondary"
                icon="plus"
                onPress={() => router.push({ pathname: '/appointment', params: { date: selected } })}
              />
            )}
            {plan.length > 0 && (
              <Section title={t('Care plan')}>
                <RoutineChecklist occurrences={plan} now={now} canEdit={canEdit} />
              </Section>
            )}
            {selected <= today && (
              <Section title={t('Log')}>
                <EntryList
                  childId={child.id}
                  entries={entries.filter((e) => onDay(e.startAt))}
                  empty={t('Nothing was logged on this day.')}
                />
              </Section>
            )}
          </>
        }
      />
    </Screen>
  );
}
