import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { formatDate, formatTime } from '@/domain/dates';

import type { DateTimeFieldProps } from './DateTimeField.types';
import { Text } from './Text';
import { radius, space, TOUCH, useScheme, useTheme } from './theme';

export function DateTimeField({ label, value, mode, onChange }: DateTimeFieldProps) {
  const theme = useTheme();
  const scheme = useScheme();

  if (Platform.OS === 'ios') {
    return (
      <View style={styles.iosRow}>
        <Text variant="label">{label}</Text>
        <DateTimePicker
          value={value}
          mode={mode}
          display="compact"
          accentColor={theme.primary}
          themeVariant={scheme}
          onValueChange={(_event, date) => onChange(date)}
        />
      </View>
    );
  }

  // Android has separate dialogs, so "datetime" opens the date first and then the time.
  const pickTime = (date: Date) =>
    DateTimePickerAndroid.open({ value: date, mode: 'time', onValueChange: (_event, picked) => onChange(picked) });
  const open = () => {
    if (mode === 'time') return pickTime(value);
    DateTimePickerAndroid.open({
      value,
      mode: 'date',
      onValueChange: (_event, picked) => {
        const date = new Date(picked);
        date.setHours(value.getHours(), value.getMinutes(), 0, 0);
        if (mode === 'date') onChange(date);
        else pickTime(date);
      },
    });
  };
  const text = [mode !== 'time' && formatDate(value), mode !== 'date' && formatTime(value)].filter(Boolean).join(', ');

  return (
    <View style={styles.field}>
      <Text variant="label">{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${text}`}
        onPress={open}
        style={[styles.box, { backgroundColor: theme.sunken }]}>
        <Text>{text}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  iosRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: TOUCH },
  field: { gap: space.xs },
  box: { minHeight: 56, justifyContent: 'center', borderRadius: radius.s, paddingHorizontal: 16 },
});
