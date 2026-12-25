import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useActiveChild, useCanEdit, useMetrics, useRecords, useUnits } from '@/data/hooks';
import { newEnvelope } from '@/data/new-record';
import { deleteRecord, saveRecord, useStore } from '@/data/store';
import { addDays, DAY, fromDateKey, MINUTE, timeAgo } from '@/domain/dates';
import { latestOf, nextBreastSide } from '@/domain/day-view';
import type { BreastSide, Child, Entry, EntryType, Metric } from '@/domain/types';
import { t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Button } from '@/ui/Button';
import { ChoiceChips } from '@/ui/Chips';
import { closeScreen } from '@/ui/close-screen';
import { DateTimeField } from '@/ui/DateTimeField';
import { Gone } from '@/ui/Gone';
import { FormError, Notice } from '@/ui/Notice';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';

import { CATALOG, describeEntry, isEntryType } from './catalog';
import { formFor } from './forms';

type Params = { type: string; id?: string; metricId?: string; routineKey?: string; at?: string; method?: string };

/** Adds an entry, or edits the one given by `id`. */
export function LogScreen() {
  const params = useLocalSearchParams<Params>();
  const child = useActiveChild();
  const metrics = useMetrics(child?.id);
  const entries = useRecords('entries', child?.id);
  const entry = useStore((s) => (params.id ? s.tables.entries[params.id] : undefined));
  const type = entry?.type ?? params.type;

  if (!child || !isEntryType(type) || (params.id && !entry)) {
    return (
      <Gone message={t('This entry no longer exists.')} />
    );
  }
  const metricId = entry?.type === 'custom' ? entry.data.metricId : params.metricId;
  const metric = metrics.find((m) => m.id === metricId) ?? null;

  return (
    <LogForm
      child={child}
      type={type}
      entry={entry ?? null}
      metric={metric}
      previous={latestOf(entries, type)}
      side={nextBreastSide(entries)}
      params={params}
    />
  );
}

interface FormProps {
  child: Child;
  type: EntryType;
  entry: Entry | null;
  metric: Metric | null;
  previous: Entry | null;
  side: BreastSide;
  params: Params;
}

function LogForm({ child, type, entry, metric, previous, side, params }: FormProps) {
  const units = useUnits();
  const canEdit = useCanEdit(child.id);
  const form = formFor(type);
  const context = {
    units, metric, previous, side, ...(params.method === 'bottle' && { method: 'bottle' as const }),
  };

  const [draft, setDraft] = useState(() => form.init(entry?.data ?? null, context));
  const [startAt, setStartAt] = useState(() => new Date(entry?.startAt ?? params.at ?? Date.now()));
  const [running, setRunning] = useState(entry ? entry.data.running === true : true);
  const [endAt, setEndAt] = useState(() => new Date(entry?.endAt ?? Date.now()));
  const [note, setNote] = useState(entry?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const timed = form.timed(draft);
  // Pumping can start before the birth, but not a year before.
  const earliest = fromDateKey(addDays(child.birthDate, -300));

  function chooseRunning(next: boolean) {
    setRunning(next);
    // A finished entry needs a start before its end, so suggest something sensible.
    if (!next && endAt.getTime() - startAt.getTime() < MINUTE) {
      setStartAt(new Date(endAt.getTime() - (type === 'sleep' ? 60 : 15) * MINUTE));
    }
  }

  function save() {
    const result = form.submit(draft, context);
    if ('error' in result) return setError(result.error);
    if (startAt.getTime() > Date.now() + 5 * MINUTE) return setError(t('The time is in the future'));
    if (startAt < earliest) return setError(t('This is long before the birth. Check the date.'));
    if (timed && running && startAt.getTime() < Date.now() - DAY) {
      return setError(t('A timer cannot start more than a day ago. Choose Finished and set the end.'));
    }
    if (timed && !running && endAt.getTime() > Date.now() + 5 * MINUTE) return setError(t('The time is in the future'));
    if (timed && !running && endAt <= startAt) return setError(t('The end has to be after the start'));

    const routineKey = entry?.data.routineKey ?? params.routineKey;
    saveRecord('entries', {
      ...(entry ?? newEnvelope(child.id)),
      // Saving wins over somebody who deleted the entry while the form was open.
      deletedAt: null,
      type,
      startAt: startAt.toISOString(),
      endAt: timed && !running ? endAt.toISOString() : null,
      data: { ...result.data, ...(routineKey && { routineKey }), ...(timed && running && { running: true }) },
      note: note.trim(),
    } as Entry);
    closeScreen();
  }

  const { label, glyph, tone } = CATALOG[type];
  const isOwn = type === 'custom';
  const hero = (
    <HeaderBand
      title={metric?.name ?? t(label)}
      detail={!entry && previous && !isOwn ? t('Last one {time}', { time: timeAgo(previous.startAt, new Date()) }) : undefined}
      glyph={glyph}
      tone={tone}
    />
  );

  if (!canEdit) {
    const text = entry && describeEntry(entry, units, metric ? [metric] : []);
    return (
      <Screen hero={hero}>
        {text && <Text variant="heading">{`${text.title}  ${text.detail}`}</Text>}
        {entry?.note ? <Text>{entry.note}</Text> : null}
        <Text color="muted">{t('You can view this profile but not change it.')}</Text>
      </Screen>
    );
  }

  return (
    <Screen
      hero={hero}
      footer={
        <>
          <FormError message={error} />
          <Button title={timed && running && !entry ? t('Start timer') : t('Save')} onPress={save} />
        </>
      }>
      {entry?.data.autoWithin !== undefined && (
        <Notice level="info" title={t('This was logged automatically')} detail={t('Nobody confirmed it. Correct what is different and save, or delete it if it did not happen.')} />
      )}
      <form.Fields draft={draft} set={(patch) => setDraft((d) => ({ ...d, ...patch }))} context={context} />
      {timed && (
        <ChoiceChips
          label={t('When')}
          value={running ? 'running' : 'finished'}
          onChange={(value) => chooseRunning(value === 'running')}
          choices={[
            { value: 'running', label: t('Happening now') },
            { value: 'finished', label: t('Finished') },
          ]}
        />
      )}
      <DateTimeField label={timed ? t('Begins') : t('Time')} mode="datetime" value={startAt} onChange={setStartAt} />
      {timed && !running && <DateTimeField label={t('End')} mode="datetime" value={endAt} onChange={setEndAt} />}
      <TextField label={t('Note')} multiline maxLength={4000} value={note} onChangeText={setNote} />
      {entry && (
        <Button
          title={t('Delete entry')}
          kind="danger"
          onPress={() => {
            deleteRecord('entries', entry.id);
            closeScreen();
          }}
        />
      )}
    </Screen>
  );
}
