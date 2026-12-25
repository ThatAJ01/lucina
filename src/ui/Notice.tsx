import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from './Card';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { space } from './theme';

const looks = {
  urgent: { background: 'dangerSoft', ink: 'danger', icon: 'alert-circle' },
  watch: { background: 'warningSoft', ink: 'warning', icon: 'information' },
  info: { background: 'primarySoft', ink: 'primary', icon: 'information-outline' },
} as const satisfies Record<string, { background: string; ink: string; icon: IconName }>;

interface Props {
  level: keyof typeof looks;
  title: string;
  detail?: string;
  /** What can be done about it, such as a LinkButton. */
  children?: ReactNode;
}

export function Notice({ level, title, detail, children }: Props) {
  const look = looks[level];
  return (
    <Card color={look.background}>
      <View style={styles.row} accessibilityRole={level === 'urgent' ? 'alert' : undefined}>
        <Icon name={look.icon} color={look.ink} />
        <View style={styles.text}>
          <Text variant="label" color={look.ink}>{title}</Text>
          {detail && <Text variant="small">{detail}</Text>}
          {children}
        </View>
      </View>
    </Card>
  );
}

/** The message under a form when something needs fixing. */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return <Text variant="label" color="danger" accessibilityRole="alert" accessibilityLiveRegion="polite">{message}</Text>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.m },
  text: { flex: 1, gap: 2, alignItems: 'flex-start' },
});
