import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useActiveChild, useCanEdit, useMetrics, useRecords, useUnits } from '@/data/hooks';
import { newEnvelope } from '@/data/new-record';
import { deleteRecord, saveRecord, useStore } from '@/data/store';
import { addDays, DAY, formatDuration, fromDateKey, MINUTE, timeAgo } from '@/domain/dates';
import { latestOf, nextBreastSide } from '@/domain/day-view';
import type { BreastSide, Child, Entry, Metric } from '@/domain/types';
import { t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Button, LinkButton } from '@/ui/Button';
import { ChoiceChips } from '@/ui/Chips';
import { closeScreen } from '@/ui/close-screen';
import { DateTimeField } from '@/ui/DateTimeField';
import { Gone } from '@/ui/Gone';
import { FormError, Notice } from '@/ui/Notice';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';

import { CATALOG, describeEntry, isLoggedType, type LoggedType } from './catalog';
import { formFor } from './forms';

type Params = { type: string; id?: string; metricId?: string; routineKey?: string; at?: string; method?: string; manual?: string };

/** Adds an entry, or edits the one given by `id`. */
export function LogScreen() {
  const params = useLocalSearchParams<Params>();
  const child = useActiveChild();
  const metrics = useMetrics(child?.id);
  const entries = useRecords('entries', child?.id);
  const entry = useStore((s) => (params.id ? s.tables.entries[params.id] : undefined));
  const type = entry?.type ?? params.type;

  if (!child || !isLoggedType(type) || (params.id && !entry)) {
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

/** Usual lengths in minutes, so that nobody has to work out when it ended. */
const LENGTHS = { sleep: [30, 60, 90, 120, 180], other: [5, 10, 15, 20, 30, 45] };
const lengthsOf = (type: LoggedType) => (type === 'sleep' ? LENGTHS.sleep : LENGTHS.other);

interface FormProps {
  child: Child;
  type: LoggedType;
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
  const usualLength = (type === 'sleep' ? 60 : 15) * MINUTE;
  // Somebody who asked to enter the times by hand gets a finished entry to correct.
  const byHand = !entry && params.manual === '1';
  const span = form.span(draft);
  const [startAt, setStart] = useState(
    () => new Date(entry?.startAt ?? params.at ?? Date.now() - (byHand && span === 'timer' ? usualLength : 0)),
  );
  const [running, setRunning] = useState(entry ? entry.data.running === true : !byHand);
  const [endAt, setEndAt] = useState(() => new Date(entry?.endAt ?? Date.now()));
  /** For entries where the end is only noted by those who want to. */
  const [hasEnd, setHasEnd] = useState(Boolean(entry?.endAt));
  const [note, setNote] = useState(entry?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const isTimer = span === 'timer';
  const isRunning = isTimer && running;
  const showEnd = isTimer ? !running : span === 'lasting' && hasEnd;
  // Pumping can start before the birth, but not a year before.
  const earliest = fromDateKey(addDays(child.birthDate, -300));

  function chooseRunning(next: boolean) {
    setRunning(next);
    // A finished entry needs a start before its end, so suggest something sensible.
    if (!next && endAt.getTime() - startAt.getTime() < MINUTE) {
      setStart(new Date(endAt.getTime() - usualLength));
    }
  }

  /** While entering something new, the end moves along. Correcting the start of a saved entry leaves its end alone. */
  function setStartAt(next: Date) {
    if (!entry && showEnd) setEndAt(new Date(endAt.getTime() + next.getTime() - startAt.getTime()));
    setStart(next);
  }

  /** Switching from a bottle to the breast turns one time into two. */
  function change(patch: object) {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (form.span(next) === 'timer' && !isTimer && !running && endAt.getTime() - startAt.getTime() < MINUTE) {
      setStart(new Date(endAt.getTime() - usualLength));
    }
  }

  /** Counts from the start, or back from the end when it would not be over yet. */
  function setLength(minutes: number) {
    const end = startAt.getTime() + minutes * MINUTE;
    const latest = Math.min(endAt.getTime(), Date.now());
    if (end <= Date.now()) setEndAt(new Date(end));
    else {
      setEndAt(new Date(latest));
      setStart(new Date(latest - minutes * MINUTE));
    }
  }

  function addEnd() {
    setHasEnd(true);
    // What was just logged usually ends now; for an earlier start, suggest the usual length.
    if (Date.now() - startAt.getTime() < usualLength) {
      const end = new Date();
      setEndAt(end);
      setStart(new Date(end.getTime() - usualLength));
    } else setEndAt(new Date(startAt.getTime() + usualLength));
  }

  function save() {
    const result = form.submit(draft, context);
    if ('error' in result) return setError(result.error);
    if (startAt.getTime() > Date.now() + 5 * MINUTE) return setError(t('The time is in the future'));
    if (startAt < earliest) return setError(t('This is long before the birth. Check the date.'));
    if (isRunning && startAt.getTime() < Date.now() - DAY) {
      return setError(t('A timer cannot start more than a day ago. Set when it ended instead.'));
    }
    if (showEnd && endAt.getTime() > Date.now() + 5 * MINUTE) return setError(t('The time is in the future'));
    if (showEnd && endAt <= startAt) return setError(t('The end has to be after the start'));

    const routineKey = entry?.data.routineKey ?? params.routineKey;
    saveRecord('entries', {
      ...(entry ?? newEnvelope(child.id)),
      // Saving wins over somebody who deleted the entry while the form was open.
      deletedAt: null,
      type,
      startAt: startAt.toISOString(),
      endAt: showEnd ? endAt.toISOString() : null,
      data: { ...result.data, ...(routineKey && { routineKey }), ...(isRunning && { running: true }) },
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
          <Button title={isRunning && !entry ? t('Start timer') : t('Save')} onPress={save} />
        </>
      }>
      {entry?.data.autoWithin !== undefined && (
        <Notice level="info" title={t('This was logged automatically')} detail={t('Nobody confirmed it. Correct what is different and save, or delete it if it did not happen.')} />
      )}
      <form.Fields draft={draft} set={change} context={context} />
      {isTimer && (
        <ChoiceChips
          label={t('When')}
          value={running ? 'running' : 'finished'}
          onChange={(value) => chooseRunning(value === 'running')}
          choices={[
            { value: 'running', label: entry ? t('Happening now') : t('Start timer') },
            { value: 'finished', label: entry ? t('Finished') : t('Enter times') },
          ]}
        />
      )}
      <DateTimeField label={isTimer || showEnd ? t('Begins') : t('Time')} mode="datetime" value={startAt} onChange={setStartAt} />
      {showEnd && (
        <>
          <DateTimeField label={t('End')} mode="datetime" value={endAt} onChange={setEndAt} />
          <ChoiceChips
            label={t('How long it took')}
            value={Math.round((endAt.getTime() - startAt.getTime()) / MINUTE)}
            onChange={setLength}
            choices={lengthsOf(type).map((minutes) => ({ value: minutes, label: formatDuration(minutes) }))}
          />
        </>
      )}
      {span === 'lasting' && (
        <LinkButton title={hasEnd ? t('Without an end') : t('Add an end')} onPress={hasEnd ? () => setHasEnd(false) : addEnd} />
      )}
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
