import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useActiveChild, useCanEdit, useRecords, useUnits } from '@/data/hooks';
import { newEnvelope } from '@/data/new-record';
import { deleteRecord, saveRecord, useStore } from '@/data/store';
import { canLogItself } from '@/domain/check-ins';
import { addDays, atTime, fromDateKey, toDateKey, toTimeKey } from '@/domain/dates';
import { latestOf, nextBreastSide } from '@/domain/day-view';
import { timesEvery } from '@/domain/routines';
import type { EntryType, Routine } from '@/domain/types';
import { CATALOG } from '@/features/log/catalog';
import { formFor } from '@/features/log/forms';
import { type MessageKey, t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Button, IconButton, LinkButton } from '@/ui/Button';
import { ChoiceChips } from '@/ui/Chips';
import { closeScreen } from '@/ui/close-screen';
import { DateTimeField } from '@/ui/DateTimeField';
import { Gone } from '@/ui/Gone';
import { FormError } from '@/ui/Notice';
import { SwitchRow } from '@/ui/Rows';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { space } from '@/ui/theme';

import { AutomaticFields, emptyForm, hasFields, type AutomaticDraft } from './AutomaticFields';

/** Starting points only; the instructions should come from the family's own nurse. */
const PRESETS = [
  { label: 'Feeding', title: 'Feed', entryType: 'feeding', every: 3 },
  { label: 'Vitamin D', title: 'Vitamin D', entryType: 'medication', every: 24 },
  { label: 'Cord care', title: 'Cord care', entryType: null, every: 24 },
  { label: 'Tummy time', title: 'Tummy time', entryType: 'activity', every: 12 },
  { label: 'Weighing', title: 'Weigh', entryType: 'growth', every: 24 },
] as const satisfies readonly { label: MessageKey; title: MessageKey; entryType: EntryType | null; every: number }[];

const EVERY = [2, 3, 4, 6, 8, 12, 24];

const LOG_TYPES: (EntryType | null)[] = [
  null, 'feeding', 'diaper', 'medication', 'growth', 'temperature', 'activity', 'pumping',
];

export function RoutineScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const child = useActiveChild();
  const canEdit = useCanEdit(child?.id);
  const routine = useStore((s) => (id ? s.tables.routines[id] : undefined));
  if (!child || !canEdit || (id && !routine)) return <Gone />;
  return <RoutineForm childId={child.id} routine={routine ?? null} />;
}

function RoutineForm({ childId, routine }: { childId: string; routine: Routine | null }) {
  const today = toDateKey(new Date());
  const [title, setTitle] = useState(routine?.title ?? '');
  const [instructions, setInstructions] = useState(routine?.instructions ?? '');
  const [entryType, setEntryType] = useState<EntryType | null>(routine?.entryType ?? null);
  const [times, setTimes] = useState<string[]>(routine?.times ?? ['08:00']);
  const [every, setEvery] = useState<number | undefined>(routine ? undefined : 24);
  const [startDate, setStartDate] = useState(routine?.startDate ?? today);
  const [endDate, setEndDate] = useState<string | null>(routine?.endDate ?? null);
  const [error, setError] = useState<string | null>(null);
  const units = useUnits();
  const entries = useRecords('entries', childId);
  const contextFor = (type: EntryType | null) => ({
    units, metric: null, previous: type && latestOf(entries, type), side: nextBreastSide(entries),
  });
  const [auto, setAuto] = useState<AutomaticDraft>(() => ({
    on: Boolean(routine?.autoFrom),
    within: routine?.autoWithin ?? 5,
    form: emptyForm(entryType, routine?.autoData ?? null, contextFor(entryType)),
  }));

  function changeType(type: EntryType | null) {
    setEntryType(type);
    setAuto((current) => ({ ...current, form: emptyForm(type, null, contextFor(type)) }));
  }

  function repeat(hours: number) {
    setEvery(hours);
    setTimes(timesEvery(hours, times[0] ?? '08:00'));
  }

  function applyPreset(label: string) {
    const preset = PRESETS.find((p) => p.label === label);
    if (!preset) return;
    setTitle(t(preset.title));
    changeType(preset.entryType);
    repeat(preset.every);
  }

  function changeTimes(next: string[]) {
    setTimes(next);
    setEvery(undefined);
  }

  function save() {
    if (!title.trim()) return setError(t('Give it a title'));
    if (times.length === 0) return setError(t('Add at least one time'));
    if (endDate && endDate < startDate) return setError(t('The last day is before the first day'));
    const isAuto = auto.on && canLogItself(entryType);
    let autoData: object | null = null;
    if (isAuto && hasFields(entryType)) {
      const result = formFor(entryType!).submit(auto.form, contextFor(entryType));
      if ('error' in result) return setError(result.error);
      autoData = result.data;
    }
    const newTimes = [...new Set(times)].sort();
    // Another schedule starts now. Otherwise the past week would be filled in again at the new times.
    const isSameSchedule =
      routine?.entryType === entryType && routine.startDate === startDate && routine.times.join() === newTimes.join();
    saveRecord('routines', {
      ...(routine ?? newEnvelope(childId)),
      deletedAt: null,
      title: title.trim(),
      instructions: instructions.trim(),
      entryType,
      times: newTimes,
      startDate,
      endDate,
      // Counts from the moment it is switched on; earlier times stay as people left them.
      autoFrom: isAuto ? ((isSameSchedule && routine?.autoFrom) || new Date().toISOString()) : null,
      autoWithin: auto.within,
      autoData,
    });
    closeScreen();
  }

  return (
    <Screen
      hero={<HeaderBand tone="own" glyph="list" title={routine ? t('Edit care plan') : t('Add to care plan')} />}
      footer={
        <>
          <FormError message={error} />
          <Button title={t('Save')} onPress={save} />
        </>
      }>
      {!routine && (
        <ChoiceChips
          label={t('Start from')}
          value={PRESETS.find((p) => t(p.title) === title)?.label}
          onChange={applyPreset}
          choices={PRESETS.map(({ label }) => ({ value: label as string, label: t(label) }))}
        />
      )}
      <TextField label={t('Title')} maxLength={120} value={title} onChangeText={setTitle} />
      <TextField
        label={t('How to do it')}
        hint={t("In the nurse's words: position, amount, what to look out for.")}
        multiline
        maxLength={4000}
        value={instructions}
        onChangeText={setInstructions}
      />
      <ChoiceChips label={t('Repeat')} value={every} onChange={repeat} choices={EVERY.map((value) => ({
          value,
          label: value === 24 ? t('Once a day') : t('Every {n} h', { n: value }),
        }))} />
      <View style={styles.times}>
        <View style={styles.row}>
          <Text variant="label" style={styles.fill}>{t('Times')}</Text>
          {times.length < 24 && (
            <LinkButton title={t('Add time')} onPress={() => changeTimes([...times, toTimeKey(new Date())])} />
          )}
        </View>
        {times.map((time, i) => (
          <View key={i} style={styles.row}>
            <View style={styles.fill}>
              <DateTimeField
                label={t('Time {n}', { n: i + 1 })}
                mode="time"
                value={atTime(today, time)}
                onChange={(date) => changeTimes(times.map((t, j) => (j === i ? toTimeKey(date) : t)))}
              />
            </View>
            {times.length > 1 && (
              <IconButton
                icon="close"
                label={t('Remove time {n}', { n: i + 1 })}
                onPress={() => changeTimes(times.filter((_, j) => j !== i))}
              />
            )}
          </View>
        ))}
      </View>
      <ChoiceChips label={t('When ticked, log')} value={entryType} onChange={changeType} choices={LOG_TYPES.map((value) => ({
          value,
          label: value === null ? t('Just a check mark') : t(CATALOG[value].label),
        }))} />
      <AutomaticFields
        type={entryType}
        draft={auto}
        set={(patch) => setAuto((current) => ({ ...current, ...patch }))}
        context={contextFor(entryType)}
      />
      <DateTimeField
        label={t('First day')}
        mode="date"
        value={fromDateKey(startDate)}
        onChange={(date) => setStartDate(toDateKey(date))}
      />
      <SwitchRow
        title={t('Ends on a date')}
        value={endDate !== null}
        onChange={(on) => setEndDate(on ? addDays(startDate, 13) : null)}
      />
      {endDate && (
        <DateTimeField
          label={t('Last day')}
          mode="date"
          value={fromDateKey(endDate)}
          onChange={(date) => setEndDate(toDateKey(date))}
        />
      )}
      {routine && (
        <Button
          title={t('Remove from care plan')}
          kind="danger"
          onPress={() => {
            deleteRecord('routines', routine.id);
            closeScreen();
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  times: { gap: space.s },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: space.s },
  fill: { flex: 1 },
});
