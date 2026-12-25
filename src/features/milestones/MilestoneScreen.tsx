import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useActiveChild, useCanEdit, useRecords, useSees } from '@/data/hooks';
import { newEnvelope } from '@/data/new-record';
import { deleteRecord, saveRecord } from '@/data/store';
import { atTime, formatAge, toDateKey } from '@/domain/dates';
import { achieved, keyOf, type Milestone, milestoneOf, whenText } from '@/domain/milestones';
import type { Child, EntryOf } from '@/domain/types';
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

import { AREA, reachedText } from './labels';

/** One milestone: when it usually comes, and when this child reached it. */
export function MilestoneScreen() {
  const { key } = useLocalSearchParams<{ key?: string }>();
  const child = useActiveChild();
  const sees = useSees(child?.id);
  const canEdit = useCanEdit(child?.id);
  const entries = useRecords('entries', child?.id);
  const milestone = milestoneOf(key);
  if (!child || !milestone || !sees('moments')) return <Gone />;
  const entry = achieved(entries).get(milestone.key) ?? null;
  // Two phones may have noted the same one; deleting has to remove both.
  const all = entries.filter((e) => e.type === 'milestone' && keyOf(e) === milestone.key).map((e) => e.id);
  return <MilestoneForm key={milestone.key} child={child} milestone={milestone} entry={entry} ids={all} canEdit={canEdit} />;
}

interface Props {
  child: Child;
  milestone: Milestone;
  entry: EntryOf<'milestone'> | null;
  ids: readonly string[];
  canEdit: boolean;
}

function MilestoneForm({ child, milestone, entry, ids, canEdit }: Props) {
  const [day, setDay] = useState(() => new Date(entry?.startAt ?? Date.now()));
  const [about, setAbout] = useState(entry?.data.about ?? false);
  const [note, setNote] = useState(entry?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const { glyph, tone } = AREA[milestone.area];

  function save() {
    const date = toDateKey(day);
    if (date > toDateKey(new Date())) return setError(t('The time is in the future'));
    if (date < child.birthDate) return setError(t('This is before the birth. Check the date.'));
    const isToday = date === toDateKey(new Date());
    saveRecord('entries', {
      ...(entry ?? newEnvelope(child.id)),
      deletedAt: null,
      type: 'milestone',
      startAt: (isToday ? new Date() : atTime(date, '12:00')).toISOString(),
      endAt: null,
      // The name is for phones that still run an older version.
      data: { name: t(milestone.title), key: milestone.key, ...(about && { about: true }) },
      note: note.trim(),
    });
    closeScreen();
  }

  return (
    <Screen
      hero={<HeaderBand tone={tone} glyph={glyph} title={t(milestone.title)} detail={whenText(milestone)} />}
      footer={
        canEdit && (
          <>
            <FormError message={error} />
            <Button title={entry ? t('Save') : t('Yes, reached')} icon={entry ? undefined : 'check'} onPress={save} />
          </>
        )
      }>
      {milestone.hint && <Notice level="info" title={t(milestone.hint)} />}
      {entry && (
        <Text variant="heading">
          {`${t('Reached')}: ${reachedText(entry)} (${formatAge(child.birthDate, toDateKey(new Date(entry.startAt)))})`}
        </Text>
      )}
      {canEdit ? (
        <>
          <ChoiceChips
            label={t('When did it happen?')}
            value={about ? 'about' : 'day'}
            onChange={(value) => setAbout(value === 'about')}
            choices={[{ value: 'day', label: t('On this day') }, { value: 'about', label: t('Around then') }]}
          />
          <DateTimeField label={t('Day')} mode="date" value={day} onChange={setDay} />
          <TextField label={t('Note')} multiline maxLength={4000} value={note} onChangeText={setNote} />
          {entry && (
            <Button
              title={t('Not reached yet')}
              kind="danger"
              onPress={() => {
                for (const id of ids) deleteRecord('entries', id);
                closeScreen();
              }}
            />
          )}
        </>
      ) : (
        <>
          {entry?.note ? <Text>{entry.note}</Text> : null}
          <Text color="muted">{t('You can view this profile but not change it.')}</Text>
        </>
      )}
      <Text variant="small" color="muted">
        {t('Every child has their own pace. Earlier or later does not mean better or worse.')}
      </Text>
    </Screen>
  );
}
