import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from './Text';
import { radius, space, useTheme, type Theme } from './theme';
import { useWide } from './wide';

interface Props {
  children: ReactNode;
  color?: keyof Theme;
  style?: StyleProp<ViewStyle>;
}

/** Sets something apart, such as a warning or a small form. Lists sit on the plain background. */
export function Card({ children, color = 'surface', style }: Props) {
  return <View style={[styles.card, { backgroundColor: useTheme()[color] }, style]}>{children}</View>;
}

/** A heading with an optional action on the right, followed by its content. */
export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View style={[styles.section, useWide() && styles.wide]}>
      <View style={styles.header}>
        <Text variant="heading" style={styles.title}>{title}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.m, padding: space.l, gap: space.m },
  section: { gap: space.s, marginTop: space.s },
  // Panels and columns already keep the distance.
  wide: { marginTop: -space.xs },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 36 },
  title: { flex: 1 },
});
