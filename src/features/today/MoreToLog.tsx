import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useMetrics } from '@/data/hooks';
import { CATALOG, OTHER_TYPES } from '@/features/log/catalog';
import { t } from '@/i18n';
import { Section } from '@/ui/Card';
import { GlyphBadge, type GlyphName } from '@/ui/Glyph';
import { Text } from '@/ui/Text';
import { space, type Tone } from '@/ui/theme';
import { useSinglePress } from '@/ui/use-single-press';
import { Panel, useWide } from '@/ui/wide';

/** Everything logged less often, in one row to swipe through. */
export function MoreToLog({ childId }: { childId: string }) {
  const metrics = useMetrics(childId);
  const wide = useWide();
  const items = (
    <>
      {metrics.map((metric) => (
        <Item
          key={metric.id}
          {...CATALOG.custom}
          label={metric.name}
          onPress={() => router.push({ pathname: '/log/[type]', params: { type: 'custom', metricId: metric.id } })}
        />
      ))}
      {OTHER_TYPES.map((type) => (
        <Item
          key={type}
          {...CATALOG[type]}
          label={t(CATALOG[type].label)}
          onPress={() => (type === 'milestone' ? router.push('/milestones') : router.push({ pathname: '/log/[type]', params: { type } }))}
        />
      ))}
      <Item {...CATALOG.apgar} label={t('Apgar check')} onPress={() => router.push('/apgar-check')} />
      <Item label={t('Add your own')} glyph="plus" tone="own" onPress={() => router.push('/metrics')} />
    </>
  );
  if (wide) {
    return (
      <Panel>
        <Section title={t('Log something else')}>
          <View style={styles.grid}>{items}</View>
        </Section>
      </Panel>
    );
  }
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.row}>
      {items}
    </ScrollView>
  );
}

function Item({ label, glyph, tone, onPress: action }: { label: string; glyph: GlyphName; tone: Tone; onPress: () => void }) {
  const onPress = useSinglePress(action);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('Log: {name}', { name: label })}
      onPress={onPress}
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
      <GlyphBadge name={glyph} tone={tone} size={58} />
      <Text variant="small" numberOfLines={2} style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Reaches the screen edges, so it is clear that there is more to the right.
  scroll: { marginHorizontal: -space.l },
  row: { paddingHorizontal: space.l - space.s, gap: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.l, paddingTop: space.s },
  item: { width: 82, alignItems: 'center', gap: 6 },
  label: { textAlign: 'center' },
  pressed: { opacity: 0.6 },
});
