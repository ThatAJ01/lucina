import { Text as NativeText, type TextProps } from 'react-native';

import { fonts, useTheme, type Theme } from './theme';

const variants = {
  huge: { fontSize: 46, lineHeight: 50, fontFamily: fonts.display, letterSpacing: -0.8 },
  title: { fontSize: 34, lineHeight: 38, fontFamily: fonts.display, letterSpacing: -0.5 },
  figure: { fontSize: 25, lineHeight: 30, fontFamily: fonts.display },
  heading: { fontSize: 21, lineHeight: 27, fontFamily: fonts.display },
  label: { fontSize: 16, lineHeight: 21, fontFamily: fonts.displayMedium },
  body: { fontSize: 16, lineHeight: 23, fontFamily: fonts.body },
  small: { fontSize: 14, lineHeight: 19, fontFamily: fonts.body },
} as const;

interface Props extends TextProps {
  variant?: keyof typeof variants;
  color?: keyof Theme;
}

export function Text({ variant = 'body', color = 'text', style, ...rest }: Props) {
  const theme = useTheme();
  const isHeading = variant === 'title' || variant === 'heading';
  return (
    <NativeText
      accessibilityRole={isHeading ? 'header' : undefined}
      style={[variants[variant], { color: theme[color] }, style]}
      {...rest}
    />
  );
}
