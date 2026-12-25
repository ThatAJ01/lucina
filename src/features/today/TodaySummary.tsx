import { StyleSheet, View } from 'react-native';

import { useApgar } from '@/data/hooks';
import type { Part, Sees } from '@/domain/access';
import { formatAge, formatDuration, toDateKey } from '@/domain/dates';
import { dailyStats } from '@/domain/stats';
import type { Child, Entry } from '@/domain/types';
import { t } from '@/i18n';
import { Avatar } from '@/ui/Avatar';
import { Text } from '@/ui/Text';
import { space } from '@/ui/theme';

interface Props {
  child: Child;
  entries: readonly Entry[];
  now: Date;
  sees: Sees;
}

/** The left half of the sky on wide pages: who it is about and the day in four numbers. */
export function TodaySummary({ child, entries, now, sees }: Props) {
  const today = toDateKey(now);
  const [day] = dailyStats(entries, [today], now);
  const apgar = useApgar(child.id)?.data.scores ?? [];
  const totals: { part: Part; label: string; value: string }[] = [
    { part: 'feeding', label: t('Feeds'), value: String(day.feeds) },
    { part: 'sleep', label: t('Sleep'), value: formatDuration(day.sleepMinutes) },
    { part: 'diaper', label: t('Wet diapers'), value: String(day.wet) },
    { part: 'diaper', label: t('Dirty diapers'), value: String(day.dirty) },
    ...(apgar.length ? [{ part: 'health' as const, label: t('Apgar score'), value: apgar.map((score) => score.total).join(' · ') }] : []),
  ];
  return (
    <>
      <View style={styles.child}>
        <Avatar avatar={child.avatar} size={84} />
        <View style={styles.name}>
          <Text variant="huge" numberOfLines={1}>{child.name}</Text>
          <Text>{formatAge(child.birthDate, today)}</Text>
        </View>
      </View>
      <View style={styles.totals} aria-label={t('So far today')}>
        {totals.filter(({ part }) => sees(part)).map(({ label, value }) => (
          <View key={label}>
            <Text variant="figure">{value}</Text>
            <Text variant="small">{label}</Text>
          </View>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  child: { flexDirection: 'row', alignItems: 'center', gap: space.l },
  name: { flex: 1, minWidth: 0 },
  totals: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 36, rowGap: space.m },
});
