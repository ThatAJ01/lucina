import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { radius, space, TOUCH, useTheme, type Theme } from './theme';
import { useSinglePress } from './use-single-press';
import { isHovered, useWide } from './wide';

type Kind = 'primary' | 'secondary' | 'danger';

const colors: Record<Kind, { background: keyof Theme; text: keyof Theme }> = {
  primary: { background: 'primary', text: 'onPrimary' },
  secondary: { background: 'primarySoft', text: 'text' },
  danger: { background: 'dangerSoft', text: 'danger' },
};

interface Props {
  title: string;
  onPress: () => void;
  kind?: Kind;
  icon?: IconName;
  busy?: boolean;
  disabled?: boolean;
}

export function Button({ title, onPress: action, kind = 'primary', icon, busy = false, disabled = false }: Props) {
  const theme = useTheme();
  const { background, text } = colors[kind];
  const off = busy || disabled;
  const onPress = useSinglePress(action);
  const wide = useWide();
  return (
    <Pressable
      accessibilityRole="button"
      aria-disabled={off}
      aria-busy={busy}
      disabled={off}
      onPress={onPress}
      style={(state) => [
        styles.button,
        wide && styles.wide,
        { backgroundColor: theme[background], opacity: off ? 0.5 : state.pressed ? 0.8 : isHovered(state) ? 0.9 : 1 },
      ]}>
      {busy ? <ActivityIndicator color={theme[text]} /> : icon && <Icon name={icon} size={22} color={text} />}
      <Text variant={wide ? 'label' : 'heading'} color={text}>{title}</Text>
    </Pressable>
  );
}

/** A small text button for headings and rows. */
export function LinkButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={12} style={({ pressed }) => pressed && styles.pressed}>
      <Text variant="label" color="primary">{title}</Text>
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.icon, pressed && styles.pressed]}>
      <Icon name={icon} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 56, borderRadius: radius.m, paddingHorizontal: space.xl, paddingVertical: space.s,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s,
  },
  // As wide as its text, the way buttons on websites are.
  wide: { minHeight: 48, alignSelf: 'flex-start', borderRadius: radius.full },
  icon: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
