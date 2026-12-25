import { createElement, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { atTime, fromDateKey, toDateKey, toTimeKey } from '@/domain/dates';

import type { DateTimeFieldProps } from './DateTimeField.types';
import { Text } from './Text';
import { fonts, radius, space, useScheme, useTheme } from './theme';

const inputType = { date: 'date', time: 'time', datetime: 'datetime-local' } as const;

function toText(value: Date, mode: DateTimeFieldProps['mode']) {
  if (mode === 'date') return toDateKey(value);
  if (mode === 'time') return toTimeKey(value);
  return `${toDateKey(value)}T${toTimeKey(value)}`;
}

function fromText(text: string, mode: DateTimeFieldProps['mode'], previous: Date) {
  if (mode === 'date') return fromDateKey(text);
  if (mode === 'time') return atTime(toDateKey(previous), text);
  const [date, time] = text.split('T');
  return atTime(date, time);
}

/** The native picker has no browser version, so this uses the browser's own. */
export function DateTimeField({ label, value, mode, onChange }: DateTimeFieldProps) {
  const theme = useTheme();
  const scheme = useScheme();
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <View style={styles.field}>
      <Text variant="label">{label}</Text>
      {createElement('input', {
        type: inputType[mode],
        value: typed ?? toText(value, mode),
        'aria-label': label,
        onChange: (event: { target: { value: string } }) => {
          // Typing the year goes through 0002 and 0020, which are not dates anybody means.
          setTyped(event.target.value);
          if (event.target.value && !event.target.value.startsWith('0') || mode === 'time' && event.target.value) {
            onChange(fromText(event.target.value, mode, value));
          }
        },
        onBlur: () => setTyped(null),
        style: {
          minHeight: 56, boxSizing: 'border-box', width: '100%', fontSize: 17, fontFamily: fonts.body, colorScheme: scheme,
          color: theme.text, backgroundColor: theme.sunken, borderRadius: radius.s,
          border: 'none', padding: '0 16px',
        },
      })}
    </View>
  );
}

const styles = StyleSheet.create({ field: { gap: space.xs } });
