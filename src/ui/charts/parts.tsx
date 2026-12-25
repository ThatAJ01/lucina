import { Pressable, StyleSheet } from 'react-native';
import { Text as SvgText, type TextProps } from 'react-native-svg';

import { localNumber } from '@/i18n';

import { fonts, useTheme } from '../theme';

/** Axis text in the app's own typeface. */
export function AxisText(props: TextProps) {
  const { muted } = useTheme();
  const { children } = props;
  return (
    <SvgText fontSize={11} fill={muted} fontFamily={fonts.body} {...props}>
      {typeof children === 'number' ? localNumber(String(children)) : children}
    </SvgText>
  );
}

export interface Strip {
  left: number;
  width: number;
  label: string;
}

/**
 * Invisible full-height buttons on top of a chart, one per value, so that
 * small marks are easy to hit and screen readers can step through them.
 */
export function TouchStrips({ strips, selected, onSelect }: {
  strips: readonly Strip[];
  selected: number | null;
  onSelect: (index: number | null) => void;
}) {
  return strips.map((strip, i) => (
    <Pressable
      key={i}
      accessibilityRole="button"
      accessibilityLabel={strip.label}
      onPress={() => onSelect(selected === i ? null : i)}
      style={[styles.strip, { left: strip.left, width: strip.width }]}
    />
  ));
}

const styles = StyleSheet.create({ strip: { position: 'absolute', top: 0, bottom: 0 } });
