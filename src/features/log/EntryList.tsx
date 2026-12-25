import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAuth } from '@/data/auth';
import { useMetrics, useUnits } from '@/data/hooks';
import { useStore } from '@/data/store';
import { formatTime } from '@/domain/dates';
import { milestoneOf } from '@/domain/milestones';
import type { Entry, Metric } from '@/domain/types';
import type { UnitSystem } from '@/domain/units';
import { personText } from '@/features/sharing/labels';
import { t } from '@/i18n';
import { GlyphBadge } from '@/ui/Glyph';
import { Text } from '@/ui/Text';
import { space, useTheme } from '@/ui/theme';
import { useSinglePress } from '@/ui/use-single-press';

import { CATALOG, describeEntry } from './catalog';

/** Entries of one day along a line, newest first. */
export function EntryList({ childId, entries, empty }: { childId: string; entries: readonly Entry[]; empty: string }) {
  const units = useUnits();
  const metrics = useMetrics(childId);
  if (entries.length === 0) return <Text color="muted">{empty}</Text>;
  const sorted = [...entries].sort((a, b) => Date.parse(b.startAt) - Date.parse(a.startAt));
  return (
    <View>
      {sorted.map((entry, i) => (
        <EntryRow
          key={entry.id}
          entry={entry}
          units={units}
          metrics={metrics}
          isFirst={i === 0}
          isLast={i === sorted.length - 1}
        />
      ))}
    </View>
  );
}

interface RowProps {
  entry: Entry;
  units: UnitSystem;
  metrics: readonly Metric[];
  isFirst: boolean;
  isLast: boolean;
}

/** Shows who wrote the entry when that was somebody else. */
function EntryRow({ entry, units, metrics, isFirst, isLast }: RowProps) {
  const theme = useTheme();
  const open = useSinglePress(() =>
    router.push(
      entry.type === 'apgar'
        ? { pathname: '/apgar-check', params: { id: entry.id } }
        : entry.type === 'milestone' && milestoneOf(entry.data.key)
          ? { pathname: '/milestone', params: { key: entry.data.key } }
          : { pathname: '/log/[type]', params: { type: entry.type, id: entry.id } },
    ),
  );
  const myId = useAuth((s) => s.userId);
  const author = useStore((s) => {
    if (!entry.createdBy || entry.createdBy === myId) return undefined;
    const member = s.meta.members.find((m) => m.childId === entry.childId && m.userId === entry.createdBy);
    return member && personText(member);
  });
  const { title, detail } = describeEntry(entry, units, metrics);
  const { glyph, tone } = CATALOG[entry.type];
  const line = [
    entry.data.running ? t('Running') : detail,
    entry.data.autoWithin !== undefined && t('automatic, ± {n} min', { n: entry.data.autoWithin }),
    author && t('by {name}', { name: author }),
    entry.note,
  ].filter(Boolean).join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      onPress={open}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Text variant="small" color="muted" style={styles.time}>{formatTime(entry.startAt)}</Text>
      <View style={styles.rail}>
        <View style={[styles.line, { backgroundColor: theme.line }, isFirst && styles.fromMiddle, isLast && styles.toMiddle]} />
        <GlyphBadge name={glyph} tone={tone} size={38} />
      </View>
      <View style={styles.text}>
        <Text variant="label">{title}</Text>
        {line ? <Text variant="small" color="muted">{line}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 62 },
  time: { minWidth: 42 },
  rail: { alignSelf: 'stretch', width: 38, alignItems: 'center', justifyContent: 'center' },
  line: { position: 'absolute', top: 0, bottom: 0, width: 3 },
  fromMiddle: { top: '50%' },
  toMiddle: { bottom: '50%' },
  text: { flex: 1, gap: 1, paddingVertical: space.s },
  pressed: { opacity: 0.6 },
});
