import { useId, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useScheme } from '../theme';

const SKIES = {
  dawn: { top: '#FFC9B5', bottom: '#FFF0D2' },
  day: { top: '#93C8F4', bottom: '#DDF0FC' },
  dusk: { top: '#F59E8B', bottom: '#FFDDAE' },
  night: { top: '#0C102C', bottom: '#2F3970' },
} as const;

/** The dark theme is always night, so the screen never lights up a dark room. */
function phaseAt(hour: number, isDark: boolean): keyof typeof SKIES {
  if (isDark) return 'night';
  if (hour >= 5 && hour < 9) return 'dawn';
  return hour >= 17 || hour < 5 ? 'dusk' : 'day';
}

/** Position in percent of the sky, and size. */
const STARS = [
  [6, 22, 1.4], [14, 58, 1], [21, 12, 1], [29, 38, 1.6], [38, 8, 1.2], [47, 30, 0.9], [57, 14, 1.5],
  [66, 44, 1], [73, 20, 1.2], [82, 9, 1], [88, 36, 1.7], [95, 60, 1.1], [10, 82, 1.2], [91, 84, 1],
] as const;

interface Props {
  now: Date;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** A sky that follows the clock. */
export function Sky({ now, children, style }: Props) {
  const phase = phaseAt(now.getHours(), useScheme() === 'dark');
  const { top, bottom } = SKIES[phase];
  // Unique, because a browser keeps earlier screens around and would mix up equal names.
  const gradient = `sky-${useId()}`;
  return (
    <View style={style}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={top} />
            <Stop offset="1" stopColor={bottom} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${gradient})`} />
        {phase === 'night' ? (
          STARS.map(([x, y, r]) => <Circle key={x} cx={`${x}%`} cy={`${y}%`} r={r} fill="#FFF6DC" opacity={0.75} />)
        ) : (
          <G fill="#FFFFFF" opacity={0.45}>
            <Ellipse cx="4%" cy="80%" rx={58} ry={11} />
            <Ellipse cx="9%" cy="77%" rx={26} ry={15} />
            <Ellipse cx="97%" cy="70%" rx={56} ry={10} />
            <Ellipse cx="92%" cy="67%" rx={24} ry={14} />
          </G>
        )}
      </Svg>
      {children}
    </View>
  );
}
