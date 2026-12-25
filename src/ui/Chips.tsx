import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { radius, space, TOUCH, useTheme } from './theme';

export interface Choice<T> {
  value: T;
  label: string;
}

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  role: 'radio' | 'checkbox' | 'button';
  /** Shares the row evenly with the others. */
  wide?: boolean;
}

function Chip({ label, selected, onPress, role, wide = false }: ChipProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole={role}
      aria-checked={role === 'button' ? undefined : selected}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        wide && styles.wide,
        { backgroundColor: theme[selected ? 'primary' : 'sunken'], opacity: pressed ? 0.7 : 1 },
      ]}>
      <Text variant="label" color={selected ? 'onPrimary' : 'text'}>{label}</Text>
    </Pressable>
  );
}

interface GroupProps<T> {
  label?: string;
  choices: readonly Choice<T>[];
}

/** Two or three short choices become big buttons side by side. */
const isShort = (choices: readonly Choice<unknown>[]) =>
  choices.length <= 3 && choices.every((choice) => choice.label.length <= 13);

/** Pick exactly one. */
export function ChoiceChips<T extends string | number | null>({
  label, choices, value, onChange,
}: GroupProps<T> & { value: T | undefined; onChange: (value: T) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.group}>
      {label && <Text variant="label">{label}</Text>}
      <View style={styles.row}>
        {choices.map((c) => (
          <Chip
            key={String(c.value)}
            role="radio"
            label={c.label}
            wide={isShort(choices)}
            selected={c.value === value}
            onPress={() => onChange(c.value)}
          />
        ))}
      </View>
    </View>
  );
}

/** Pick any number. */
export function MultiChips({
  label, choices, value, onChange,
}: GroupProps<string> & { value: readonly string[]; onChange: (value: string[]) => void }) {
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  return (
    <View style={styles.group}>
      {label && <Text variant="label">{label}</Text>}
      <View style={styles.row}>
        {choices.map((c) => (
          <Chip
            key={c.value}
            role="checkbox"
            label={c.label}
            wide={isShort(choices)}
            selected={value.includes(c.value)}
            onPress={() => toggle(c.value)}
          />
        ))}
      </View>
    </View>
  );
}

/** Shortcuts that fill in a value. */
export function SuggestionChips({ suggestions, onPick }: { suggestions: readonly string[]; onPick: (value: string) => void }) {
  return (
    <View style={styles.row}>
      {suggestions.map((s) => <Chip key={s} role="button" label={s} selected={false} onPress={() => onPick(s)} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.s },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  chip: {
    minHeight: TOUCH, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderRadius: radius.s,
  },
  wide: { flexGrow: 1, flexBasis: 0, minHeight: 56, paddingHorizontal: space.s },
});
