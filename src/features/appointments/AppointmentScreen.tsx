import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking } from 'react-native';

import { appointmentInGoogle, shareAppointmentAsFile } from '@/calendar/calendar-controller';
import { useActiveChild, useCanEdit, useRecords } from '@/data/hooks';
import { newEnvelope } from '@/data/new-record';
import { deleteRecord, saveRecord, useStore } from '@/data/store';
import { atTime, formatDuration, MINUTE, toDateKey } from '@/domain/dates';
import { known } from '@/domain/entry-check';
import type { Appointment, AppointmentKind } from '@/domain/types';
import { count, t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Button } from '@/ui/Button';
import { ChoiceChips, SuggestionChips } from '@/ui/Chips';
import { closeScreen } from '@/ui/close-screen';
import { DateTimeField } from '@/ui/DateTimeField';
import { Gone } from '@/ui/Gone';
import { FormError } from '@/ui/Notice';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { useAction } from '@/ui/use-action';

import { AppointmentCard, KIND } from './AppointmentCard';

const REMINDERS = [null, 30, 120, 1440];
const DURATIONS = [15, 30, 60, 120];

/** Adds an appointment on `date`, or edits the one given by `id`. */
export function AppointmentScreen() {
  const params = useLocalSearchParams<{ id?: string; date?: string }>();
  const child = useActiveChild();
  const appointment = useStore((s) => (params.id ? s.tables.appointments[params.id] : undefined));
  const canEdit = useCanEdit(child?.id);
  if (!child || (params.id && !appointment)) return <Gone />;

  if (canEdit) return <AppointmentForm childId={child.id} appointment={appointment ?? null} date={params.date} />;
  return (
    <Screen hero={<Hero isNew={false} />}>
      {appointment && <AppointmentCard appointment={appointment} today={toDateKey(new Date())} />}
      {appointment?.notes ? <Text>{appointment.notes}</Text> : null}
    </Screen>
  );
}

const Hero = ({ isNew }: { isNew: boolean }) => (
  <HeaderBand tone="body" glyph="calendar" title={isNew ? t('New appointment') : t('Appointment')} />
);

interface FormProps {
  childId: string;
  appointment: Appointment | null;
  date: string | undefined;
}

function firstSuggestion(date: string | undefined): Date {
  if (date) return atTime(date, '09:00');
  const next = new Date();
  next.setHours(next.getHours() + 1, 0, 0, 0);
  return next;
}

function AppointmentForm({ childId, appointment, date }: FormProps) {
  const [title, setTitle] = useState(appointment?.title ?? '');
  const [kind, setKind] = useState<AppointmentKind>(appointment?.kind ?? 'checkup');
  const [startAt, setStartAt] = useState(() => (appointment ? new Date(appointment.startAt) : firstSuggestion(date)));
  const [minutes, setMinutes] = useState(() =>
    appointment ? (Date.parse(appointment.endAt) - Date.parse(appointment.startAt)) / MINUTE : 30,
  );
  const [doctor, setDoctor] = useState(appointment?.doctor ?? '');
  const [location, setLocation] = useState(appointment?.location ?? '');
  const [notes, setNotes] = useState(appointment?.notes ?? '');
  const [reminder, setReminder] = useState<number | null>(appointment ? appointment.reminderMinutes : 120);
  const contacts = useRecords('contacts', childId).filter((contact) => contact.kind !== 'family');
  const { busy, error, run } = useAction();

  function save() {
    saveRecord('appointments', {
      ...(appointment ?? newEnvelope(childId)),
      deletedAt: null,
      title: title.trim() || t(known(KIND, kind, 'other').label),
      kind,
      startAt: startAt.toISOString(),
      endAt: new Date(startAt.getTime() + minutes * MINUTE).toISOString(),
      doctor: doctor.trim(),
      location: location.trim(),
      notes: notes.trim(),
      reminderMinutes: reminder,
    });
    closeScreen();
  }

  return (
    <Screen
      hero={<Hero isNew={!appointment} />}
      footer={
        <>
          <FormError message={error} />
          <Button title={t('Save')} onPress={save} />
        </>
      }>
      <ChoiceChips
        label={t('Kind')}
        value={kind}
        onChange={setKind}
        choices={(Object.keys(KIND) as AppointmentKind[]).map((value) => ({ value, label: t(KIND[value].label) }))}
      />
      <TextField label={t('Title')} placeholder={t(known(KIND, kind, 'other').label)} maxLength={120} value={title} onChangeText={setTitle} />
      <DateTimeField label={t('Starts')} mode="datetime" value={startAt} onChange={setStartAt} />
      <ChoiceChips label={t('Lasts')} value={minutes} onChange={setMinutes} choices={DURATIONS.map((value) => ({ value, label: formatDuration(value) }))} />
      <TextField label={t('Doctor or nurse')} maxLength={120} value={doctor} onChangeText={setDoctor} />
      {!doctor && contacts.length > 0 && (
        <SuggestionChips
          suggestions={contacts.map((contact) => contact.name)}
          onPick={(name) => {
            setDoctor(name);
            setLocation((current) => current || (contacts.find((contact) => contact.name === name)?.address ?? ''));
          }}
        />
      )}
      <TextField label={t('Place')} maxLength={300} value={location} onChangeText={setLocation} />
      <TextField
        label={t('Questions and notes')}
        multiline
        maxLength={4000}
        value={notes}
        onChangeText={setNotes}
        hint={t('What do you want to ask? You can add the answers later.')}
      />
      <ChoiceChips label={t('Calendar reminder')} value={reminder} onChange={setReminder} choices={REMINDERS.map((value) => ({
          value,
          label: value === null ? t('None') : value < 1440 ? formatDuration(value) : count('days', value / 1440),
        }))} />
      {appointment && (
        <>
          <Button
            title={t('Add to Google Calendar')}
            kind="secondary"
            icon="google"
            busy={busy}
            onPress={() =>
              run(async () => {
                const url = appointmentInGoogle(appointment.id);
                if (url) await Linking.openURL(url);
              })
            }
          />
          <Button
            title={t('Send as calendar file')}
            kind="secondary"
            icon="calendar-export"
            busy={busy}
            onPress={() => run(() => shareAppointmentAsFile(appointment.id))}
          />
          <Button
            title={t('Delete appointment')}
            kind="danger"
            onPress={() => {
              deleteRecord('appointments', appointment.id);
              closeScreen();
            }}
          />
        </>
      )}
    </Screen>
  );
}
