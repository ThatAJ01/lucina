import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useActiveChild, useCanEdit, useSees } from '@/data/hooks';
import { newEnvelope } from '@/data/new-record';
import { deleteRecord, saveRecord, useStore } from '@/data/store';
import { APGAR_SIGNS, countSigns, emptyDraft, isComplete, isWorrying, sumSigns, withSign, type ApgarDraft } from '@/domain/apgar';
import { formatDate, formatTime, fromDateKey, MINUTE } from '@/domain/dates';
import { type ApgarCheck, type Child, isApgarCheck } from '@/domain/types';
import { t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Button, LinkButton } from '@/ui/Button';
import { closeScreen } from '@/ui/close-screen';
import { DateTimeField } from '@/ui/DateTimeField';
import { Gone } from '@/ui/Gone';
import { FormError, Notice } from '@/ui/Notice';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { space } from '@/ui/theme';

import { ScoreRing } from './ApgarDials';
import { ApgarSignPicker } from './ApgarSignPicker';
import { HOME_SIGNS } from './labels';

/** Adds a check of the five signs at any age, or opens the one given by `id`. */
export function ApgarCheckScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const child = useActiveChild();
  const entry = useStore((s) => (id ? s.tables.entries[id] : undefined));
  const canEdit = useCanEdit(child?.id);
  const sees = useSees(child?.id);
  if (!child || !sees('health') || (id ? !entry || !isApgarCheck(entry) : !canEdit)) return <Gone />;
  const check = entry && isApgarCheck(entry) ? entry : null;
  return canEdit || !check ? <CheckForm child={child} entry={check} /> : <CheckView entry={check} />;
}

const hero = () => (
  <HeaderBand tone="body" glyph="heart" title={t('Apgar check')} detail={t('The same five signs, at any age')} />
);

function CheckView({ entry }: { entry: ApgarCheck }) {
  const signs = entry.data.check;
  return (
    <Screen hero={hero()}>
      <Text variant="heading">{`${t('{total} of 10', { total: sumSigns(signs) })}, ${formatDate(entry.startAt)}, ${formatTime(entry.startAt)}`}</Text>
      {APGAR_SIGNS.map((sign) => (
        <Text key={sign}>{`${t(HOME_SIGNS[sign].label)}: ${signs[sign]}, ${t(HOME_SIGNS[sign].points[signs[sign]])}`}</Text>
      ))}
      {entry.note ? <Text>{entry.note}</Text> : null}
      <Text color="muted">{t('You can view this profile but not change it.')}</Text>
    </Screen>
  );
}

function CheckForm({ child, entry }: { child: Child; entry: ApgarCheck | null }) {
  const [draft, setDraft] = useState<ApgarDraft>(() =>
    entry ? { signs: entry.data.check, total: sumSigns(entry.data.check) } : emptyDraft,
  );
  const [startAt, setStartAt] = useState(() => new Date(entry?.startAt ?? Date.now()));
  const [note, setNote] = useState(entry?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const filled = countSigns(draft);
  const worrying = isWorrying(draft.signs);

  function save() {
    if (!isComplete(draft.signs)) return setError(t('Choose all five signs'));
    if (startAt.getTime() > Date.now() + 5 * MINUTE) return setError(t('The time is in the future'));
    if (startAt < fromDateKey(child.birthDate)) return setError(t('This is before the birth. Check the date.'));
    saveRecord('entries', {
      ...(entry ?? newEnvelope(child.id)),
      deletedAt: null,
      type: 'apgar',
      startAt: startAt.toISOString(),
      endAt: null,
      data: { check: draft.signs },
      note: note.trim(),
    });
    closeScreen();
  }

  return (
    <Screen
      hero={hero()}
      footer={
        <>
          {/* On a phone the ring has scrolled away by the time the last signs are chosen. */}
          {filled > 0 && (
            <Text variant="label" color={worrying ? 'danger' : 'text'}>
              {[t('{total} of 10', { total: draft.total ?? 0 }), worrying && t('This needs help, not a score')].filter(Boolean).join('. ')}
            </Text>
          )}
          <FormError message={error} />
          <Button title={t('Save')} onPress={save} />
        </>
      }>
      <View style={styles.live}>
        <ScoreRing total={draft.total ?? 0} />
        <View style={styles.text}>
          <Text variant="heading">{t('{total} of 10', { total: draft.total ?? 0 })}</Text>
          <Text color="muted" accessibilityLiveRegion="polite">
            {filled < APGAR_SIGNS.length ? t('{n} of 5 signs chosen, the total adds up as you tap', { n: filled }) : t('All five signs chosen')}
          </Text>
        </View>
      </View>
      {worrying && (
        <Notice
          level="urgent"
          title={t('This needs help, not a score')}
          detail={t('If your baby is like this now, call the emergency number. If it has passed, call your doctor today.')}>
          <LinkButton title={t('Emergency numbers and doctors')} onPress={() => router.push('/emergency')} />
        </Notice>
      )}
      <Text variant="small" color="muted">
        {t('Check while your baby is awake: asleep, babies are limp and their heart beats slower. For the heart rate, feel the chest, count for 30 seconds and double it.')}
      </Text>
      <ApgarSignPicker
        texts={HOME_SIGNS}
        signs={draft.signs}
        onChange={(sign, points) => {
          setDraft((d) => withSign(d, sign, points));
          setError(null);
        }}
      />
      <DateTimeField label={t('Time')} mode="datetime" value={startAt} onChange={setStartAt} />
      <TextField label={t('Note')} multiline maxLength={4000} value={note} onChangeText={setNote} />
      <Text variant="small" color="muted">
        {t('Doctors use this score only right after birth. Later it is just your own note: a high total does not prove that your baby is well.')}
      </Text>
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

const styles = StyleSheet.create({
  live: { flexDirection: 'row', alignItems: 'center', gap: space.l },
  text: { flex: 1, gap: 2 },
});
