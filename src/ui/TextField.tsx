import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { t } from '@/i18n';

import { Text } from './Text';
import { fonts, radius, space, useTheme } from './theme';

interface Props extends Omit<TextInputProps, 'style' | 'onChange'> {
  label: string;
  suffix?: string;
  hint?: string;
}

export function TextField({ label, suffix, hint, multiline, keyboardType, ...rest }: Props) {
  const theme = useTheme();
  const isNumber = keyboardType === 'decimal-pad';
  return (
    <View style={styles.field}>
      <Text variant="label">{label}</Text>
      <View style={[styles.box, { backgroundColor: theme.sunken }]}>
        <TextInput
          accessibilityLabel={suffix ? t('{name} in {unit}', { name: label, unit: suffix }) : label}
          placeholderTextColor={theme.muted}
          keyboardType={keyboardType}
          multiline={multiline}
          style={[styles.input, { color: theme.text }, multiline && styles.multiline, isNumber && styles.number]}
          {...rest}
        />
        {suffix && <Text variant={isNumber ? 'heading' : 'body'} color="muted">{suffix}</Text>}
      </View>
      {hint && <Text variant="small" color="muted">{hint}</Text>}
    </View>
  );
}

/** Large digits, easy to check at a glance. */
export function NumberField(props: Omit<Props, 'keyboardType'>) {
  return <TextField keyboardType="decimal-pad" {...props} />;
}

const styles = StyleSheet.create({
  field: { gap: space.s },
  box: {
    flexDirection: 'row', alignItems: 'center', minHeight: 56, borderRadius: radius.s, paddingHorizontal: 16, gap: space.s,
  },
  input: { flex: 1, minWidth: 0, fontSize: 17, fontFamily: fonts.body, paddingVertical: space.m },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  number: { fontSize: 28, fontFamily: fonts.display },
});
