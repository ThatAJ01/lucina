import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { newEnvelope } from '@/data/new-record';
import { deleteRecord, saveRecord } from '@/data/store';
import { formatTime, toDateKey } from '@/domain/dates';
import type { RoutineOccurrence } from '@/domain/routines';
import { t } from '@/i18n';
import { Glyph } from '@/ui/Glyph';
import { Divider } from '@/ui/Rows';
import { Text } from '@/ui/Text';
import { space, TOUCH, useTheme } from '@/ui/theme';
import { useSinglePress } from '@/ui/use-single-press';

interface Props {
  occurrences: readonly RoutineOccurrence[];
  now: Date;
  canEdit: boolean;
}

/** The day's care plan. Ticking a feeding opens the feeding form, so the amount gets logged too. */
export function RoutineChecklist({ occurrences, now, canEdit }: Props) {
  function toggle({ routine, key, at, doneBy }: RoutineOccurrence) {
    if (doneBy) {
      // Undo a plain check mark right away; open real entries, which hold more than a tick.
      if (doneBy.type === 'care') deleteRecord('entries', doneBy.id);
      else router.push({ pathname: '/log/[type]', params: { type: doneBy.type, id: doneBy.id } });
      return;
    }
    const time = (at > now ? now : at).toISOString();
    if (routine.entryType) {
      router.push({ pathname: '/log/[type]', params: { type: routine.entryType, routineKey: key, at: time } });
      return;
    }
    saveRecord('entries', {
      ...newEnvelope(routine.childId),
      type: 'care',
      startAt: time,
      endAt: null,
      data: { name: routine.title, routineKey: key },
      note: '',
    });
  }

  return (
    <View>
      {occurrences.map((occurrence) => (
        <View key={occurrence.key}>
          <Occurrence
            occurrence={occurrence}
            due={!occurrence.doneBy && occurrence.at <= now}
            // Tomorrow's plan can be read but not ticked off yet.
            onToggle={canEdit && toDateKey(occurrence.at) <= toDateKey(now) ? () => toggle(occurrence) : undefined}
          />
          <Divider />
        </View>
      ))}
    </View>
  );
}

interface OccurrenceProps {
  occurrence: RoutineOccurrence;
  /** Its time has passed and nothing was logged. */
  due: boolean;
  onToggle: (() => void) | undefined;
}

function Occurrence({ occurrence: { routine, at, doneBy }, due, onToggle: action }: OccurrenceProps) {
  const onToggle = useSinglePress(action);
  const theme = useTheme();
  const done = doneBy !== null;
  return (
    <View style={styles.row}>
      <Text variant="label" color={due ? 'warning' : 'muted'} style={styles.time}>{formatTime(at)}</Text>
      <View style={styles.text}>
        <Text variant="label" color={done ? 'muted' : 'text'}>{due ? t('{title}, not ticked yet', { title: routine.title }) : routine.title}</Text>
        {routine.instructions ? <Text variant="small" color="muted">{routine.instructions}</Text> : null}
      </View>
      <Pressable
        accessibilityRole="checkbox"
        aria-checked={done}
        aria-disabled={!onToggle}
        accessibilityLabel={`${routine.title}, ${formatTime(at)}`}
        disabled={!onToggle}
        onPress={onToggle}
        style={styles.touch}>
        <View
          style={[
            styles.box,
            done ? { backgroundColor: theme.primary, borderColor: theme.primary } : { borderColor: due ? theme.warning : theme.muted },
          ]}>
          {done && <Glyph name="check" size={20} color={theme.onPrimary} />}
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 64 },
  time: { minWidth: 50 },
  text: { flex: 1, gap: 2 },
  touch: { width: TOUCH, height: TOUCH, alignItems: 'flex-end', justifyContent: 'center' },
  box: { width: 32, height: 32, borderRadius: 11, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
});
