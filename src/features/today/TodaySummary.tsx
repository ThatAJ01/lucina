import { StyleSheet, View } from 'react-native';

import { formatAge, formatDuration, toDateKey } from '@/domain/dates';
import { dailyStats } from '@/domain/stats';
import type { Child, Entry } from '@/domain/types';
import { t } from '@/i18n';
import { Avatar } from '@/ui/Avatar';
import { Text } from '@/ui/Text';
import { space } from '@/ui/theme';

/** The left half of the sky on wide pages: who it is about and the day in four numbers. */
export function TodaySummary({ child, entries, now }: { child: Child; entries: readonly Entry[]; now: Date }) {
  const today = toDateKey(now);
  const [day] = dailyStats(entries, [today], now);
  const totals = [
    { label: t('Feeds'), value: String(day.feeds) },
    { label: t('Sleep'), value: formatDuration(day.sleepMinutes) },
    { label: t('Wet diapers'), value: String(day.wet) },
    { label: t('Dirty diapers'), value: String(day.dirty) },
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
        {totals.map(({ label, value }) => (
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
