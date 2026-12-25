import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { Icon } from './Icon';
import { Text } from './Text';
import { space, useTheme } from './theme';
import { useSinglePress } from './use-single-press';
import { isHovered } from './wide';

interface RowProps {
  title: string;
  detail?: string;
  /** Shown first, usually a GlyphBadge. */
  lead?: ReactNode;
  /** Shown at the end; a chevron is used for pressable rows without one. */
  end?: ReactNode;
  onPress?: () => void;
}

export function Row({ title, detail, lead, end, onPress: action }: RowProps) {
  const onPress = useSinglePress(action);
  const body = (
    <>
      {lead}
      <View style={styles.text}>
        <Text variant="label">{title}</Text>
        {detail ? <Text variant="small" color="muted">{detail}</Text> : null}
      </View>
    </>
  );
  if (!onPress) return <View style={styles.row}>{body}{end}</View>;
  // The end stays outside of the button, because it may hold buttons of its own.
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={(state) => [styles.row, styles.main, (state.pressed || isHovered(state)) && styles.pressed]}>
        {body}
        {end === undefined && <Icon name="chevron-right" size={20} color="muted" />}
      </Pressable>
      {end}
    </View>
  );
}

interface SwitchRowProps {
  title: string;
  detail?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}

export function SwitchRow({ title, detail, value, onChange }: SwitchRowProps) {
  const theme = useTheme();
  return (
    <Row
      title={title}
      detail={detail}
      end={
        <Switch
          accessibilityLabel={title}
          value={value}
          onValueChange={onChange}
          trackColor={{ true: theme.primary, false: theme.line }}
          thumbColor={value ? theme.onPrimary : theme.muted}
          // Browsers use their own colour for the "on" state otherwise.
          {...{ activeThumbColor: theme.onPrimary }}
        />
      }
    />
  );
}

/** A line between rows. */
export function Divider() {
  return <View style={[styles.divider, { backgroundColor: useTheme().line }]} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 60, paddingVertical: space.xs },
  main: { flex: 1, paddingVertical: 0 },
  text: { flex: 1, gap: 2 },
  pressed: { opacity: 0.6 },
  divider: { height: 1 },
});
