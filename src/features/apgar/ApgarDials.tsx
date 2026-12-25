import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { APGAR_SIGNS, type ApgarScore } from '@/domain/apgar';
import { t } from '@/i18n';
import { Text } from '@/ui/Text';
import { space, useTheme } from '@/ui/theme';

const SIZE = 84;
const STROKE = 9;
const RADIUS = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * RADIUS;

export function ScoreRing({ total }: { total: number }) {
  const theme = useTheme();
  return (
    <View style={styles.ring}>
      <Svg width={SIZE} height={SIZE} style={styles.svg}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={theme.sunken} strokeWidth={STROKE} fill="none" />
        {total > 0 && (
          <Circle
            cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} stroke={theme.primary} strokeWidth={STROKE} fill="none"
            strokeLinecap="round" strokeDasharray={`${(LENGTH * total) / 10} ${LENGTH}`}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        )}
      </Svg>
      <Text variant="figure">{total}</Text>
    </View>
  );
}

/** One ring per scored minute. One calm colour for all of them: this is a record, not an alarm. */
export function ApgarDials({ scores }: { scores: readonly (ApgarScore & { filled?: number })[] }) {
  return (
    <View style={styles.row}>
      {scores.map(({ minute, total, filled = 0 }) => (
        <View
          key={minute}
          accessible
          accessibilityLabel={t('{total} of 10 at {n} min after birth', { total, n: minute })}
          style={styles.dial}>
          <ScoreRing total={total} />
          <Text variant="small" color="muted">{t('{n} min', { n: minute })}</Text>
          {filled > 0 && filled < APGAR_SIGNS.length && (
            <Text variant="small" color="warning">{t('{n} of 5 signs', { n: filled })}</Text>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.l },
  dial: { alignItems: 'center', gap: space.xs },
  ring: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  svg: { position: 'absolute' },
});
