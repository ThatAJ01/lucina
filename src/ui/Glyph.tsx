import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { useTones, type Tone } from './theme';

/**
 * Lucina's own icons on a 32 x 32 grid: solid shapes with one quieter part.
 * Plain interface icons such as arrows come from Icon.tsx.
 */
const GLYPHS = {
  bottle: (c: string) => (
    <G transform="rotate(35 16 16)">
      <Path d="M13 7 C13 4 14.5 2.5 16 2.5 C17.5 2.5 19 4 19 7 Z" fill={c} opacity={0.55} />
      <Rect x={10} y={7} width={12} height={4} rx={2} fill={c} />
      <Path d="M10.5 12.5 H21.5 L23 16 V26 A4 4 0 0 1 19 30 H13 A4 4 0 0 1 9 26 V16 Z" fill={c} opacity={0.5} />
      <Path d="M9 19 H23 V26 A4 4 0 0 1 19 30 H13 A4 4 0 0 1 9 26 Z" fill={c} />
    </G>
  ),
  moon: (c: string) => (
    <>
      <Path d="M14 4 A12.5 12.5 0 1 0 28 18 A10.5 10.5 0 0 1 14 4 Z" fill={c} />
      <Circle cx={23} cy={7} r={2.4} fill={c} opacity={0.55} />
      <Circle cx={28.5} cy={11.5} r={1.4} fill={c} opacity={0.55} />
    </>
  ),
  diaper: (c: string) => (
    <>
      <Path d="M3 10 H29 V13.5 C23 14 20.5 18.5 20 26 H12 C11.5 18.5 9 14 3 13.5 Z" fill={c} />
      <Path d="M3 6 H10.5 V10 H3 Z M21.5 6 H29 V10 H21.5 Z" fill={c} opacity={0.55} />
    </>
  ),
  scale: (c: string) => (
    <>
      <Path d="M4 6 C9 12 23 12 28 6" stroke={c} strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.55} />
      <Path
        d="M8 13 H24 L27 26 A2 2 0 0 1 25 28.5 H7 A2 2 0 0 1 5 26 Z M16 16 A5 5 0 1 0 16 26 A5 5 0 1 0 16 16 Z"
        fill={c}
        fillRule="evenodd"
      />
      <Path d="M16 21 L18.4 18.4" stroke={c} strokeWidth={2} strokeLinecap="round" />
    </>
  ),
  thermometer: (c: string) => (
    <>
      <Path d="M12 6 A4 4 0 0 1 20 6 V17.3 A7 7 0 1 1 12 17.3 Z" fill={c} opacity={0.4} />
      <Circle cx={16} cy={23} r={4.4} fill={c} />
      <Path d="M16 23 V10" stroke={c} strokeWidth={3.4} strokeLinecap="round" />
    </>
  ),
  drop: (c: string) => (
    <>
      <Path d="M16 3 C21 10 25 14.5 25 20 A9 9 0 0 1 7 20 C7 14.5 11 10 16 3 Z" fill={c} opacity={0.45} />
      <Path d="M16 15 V25 M11 20 H21" stroke={c} strokeWidth={3.2} strokeLinecap="round" />
    </>
  ),
  plaster: (c: string) => (
    <G transform="rotate(-40 16 16)">
      <Rect x={2} y={10} width={28} height={12} rx={6} fill={c} opacity={0.5} />
      <Rect x={10.5} y={10} width={11} height={12} fill={c} />
    </G>
  ),
  syringe: (c: string) => (
    <G transform="rotate(45 16 16)">
      <Rect x={11.5} y={9} width={9} height={14} rx={2} fill={c} opacity={0.45} />
      <Path d="M11.5 15 H20.5 V21 A2 2 0 0 1 18.5 23 H13.5 A2 2 0 0 1 11.5 21 Z" fill={c} />
      <Path d="M16 23 V31 M16 9 V3 M11.5 2.5 H20.5" stroke={c} strokeWidth={2.4} strokeLinecap="round" />
    </G>
  ),
  cup: (c: string) => (
    <>
      <Path d="M16 2 C18.5 5.5 20 7.5 20 9.5 A4 4 0 0 1 12 9.5 C12 7.5 13.5 5.5 16 2 Z" fill={c} opacity={0.55} />
      <Path d="M6 16 H26 L24 27 A3 3 0 0 1 21 29.5 H11 A3 3 0 0 1 8 27 Z" fill={c} />
    </>
  ),
  rattle: (c: string) => (
    <G transform="rotate(40 16 16)">
      <Circle cx={16} cy={9} r={7.5} fill={c} />
      <Path d="M16 16 V24" stroke={c} strokeWidth={3.6} />
      <Circle cx={16} cy={27} r={3.4} fill="none" stroke={c} strokeWidth={2.6} opacity={0.55} />
    </G>
  ),
  star: (c: string) => (
    <Path
      d="M16 4 L19.4 11.6 L27.6 12.4 L21.4 17.9 L23.2 26 L16 21.8 L8.8 26 L10.6 17.9 L4.4 12.4 L12.6 11.6 Z"
      fill={c}
      stroke={c}
      strokeWidth={3}
      strokeLinejoin="round"
    />
  ),
  heart: (c: string) => (
    <Path
      d="M16 28 C8 21.5 3.5 17 3.5 11.5 A6.6 6.6 0 0 1 16 8.6 A6.6 6.6 0 0 1 28.5 11.5 C28.5 17 24 21.5 16 28 Z"
      fill={c}
    />
  ),
  bars: (c: string) => (
    <>
      <Rect x={4} y={17} width={6.5} height={11} rx={3} fill={c} opacity={0.5} />
      <Rect x={12.75} y={10} width={6.5} height={18} rx={3} fill={c} />
      <Rect x={21.5} y={4} width={6.5} height={24} rx={3} fill={c} opacity={0.5} />
    </>
  ),
  bird: (c: string) => (
    <>
      <Path d="M7 17.5 A9 9 0 0 1 25 17.5 Z" fill={c} />
      <Path d="M16 9 C15 6.5 15.5 4.5 17.5 3" stroke={c} strokeWidth={2.4} strokeLinecap="round" fill="none" />
      <Path d="M3 19 H29 C28 26 23 29.5 16 29.5 C9 29.5 4 26 3 19 Z" fill={c} opacity={0.55} />
    </>
  ),
  calendar: (c: string) => (
    <>
      <Path d="M4 12.5 H28 V24 A4 4 0 0 1 24 28 H8 A4 4 0 0 1 4 24 Z" fill={c} opacity={0.45} />
      <Path d="M4 11 V9 A4 4 0 0 1 8 5 H24 A4 4 0 0 1 28 9 V11 Z" fill={c} />
      <Path d="M10 3 V7 M22 3 V7" stroke={c} strokeWidth={3} strokeLinecap="round" />
      <Circle cx={20.5} cy={20.5} r={3} fill={c} />
    </>
  ),
  dots: (c: string) => (
    <>
      <Circle cx={6} cy={16} r={3.6} fill={c} />
      <Circle cx={16} cy={16} r={3.6} fill={c} opacity={0.55} />
      <Circle cx={26} cy={16} r={3.6} fill={c} />
    </>
  ),
  people: (c: string) => (
    <>
      <Circle cx={21.5} cy={10.5} r={4.2} fill={c} opacity={0.5} />
      <Path d="M14 27 C14 20 17 17 21.5 17 C26 17 29 20 29 27 Z" fill={c} opacity={0.5} />
      <Circle cx={11.5} cy={9.5} r={5} fill={c} />
      <Path d="M2.5 27.5 C2.5 20 6 16.5 11.5 16.5 C17 16.5 20.5 20 20.5 27.5 Z" fill={c} />
    </>
  ),
  list: (c: string) => (
    <>
      <Path d="M14 8 H28 M14 16 H28 M14 24 H24" stroke={c} strokeWidth={3.4} strokeLinecap="round" opacity={0.5} />
      <Circle cx={6} cy={8} r={3} fill={c} />
      <Circle cx={6} cy={16} r={3} fill={c} />
      <Circle cx={6} cy={24} r={3} fill={c} />
    </>
  ),
  cross: (c: string) => (
    <Path
      d="M12.500 5 H19.500 V12.500 H27 V19.500 H19.500 V27 H12.500 V19.500 H5 V12.500 H12.500 Z"
      fill={c}
      stroke={c}
      strokeWidth={3}
      strokeLinejoin="round"
    />
  ),
  phone: (c: string) => (
    <>
      <Path d="M20 4 A9 9 0 0 1 28 12 M20 9.500 A3.500 3.500 0 0 1 22.500 12" stroke={c} strokeWidth={2.6} strokeLinecap="round" fill="none" opacity={0.55} />
      <Path d="M7 4 L12 4.500 L14 11 L11 13.500 C12.500 17 15 19.500 18.500 21 L21 18 L27.500 20 L28 25 C28 27 26.500 28 25 28 C13.500 28 4 18.500 4 7 C4 5.500 5 4 7 4 Z" fill={c} />
    </>
  ),
  file: (c: string) => (
    <>
      <Path d="M9 3 H18 L26 11 V26 A3 3 0 0 1 23 29 H9 A3 3 0 0 1 6 26 V6 A3 3 0 0 1 9 3 Z" fill={c} opacity={0.45} />
      <Path d="M18 3 L26 11 H20 A2 2 0 0 1 18 9 Z" fill={c} />
      <Path d="M11 17 H21 M11 22.500 H18" stroke={c} strokeWidth={2.8} strokeLinecap="round" />
    </>
  ),
  picture: (c: string) => (
    <>
      <Rect x={3} y={6} width={26} height={20} rx={4} fill={c} opacity={0.4} />
      <Circle cx={10.5} cy={12.5} r={2.8} fill={c} />
      <Path d="M4 23 L12 16.500 L17 20.500 L22 14.500 L28.500 21.500 V22 A4 4 0 0 1 24.500 26 H7 A4 4 0 0 1 4 23 Z" fill={c} />
    </>
  ),
  clock: (c: string) => (
    <>
      <Circle cx={16} cy={16} r={13} fill={c} opacity={0.4} />
      <Path d="M16 8.5 V16 L21 20" stroke={c} strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </>
  ),
  plus: (c: string) => <Path d="M16 7 V25 M7 16 H25" stroke={c} strokeWidth={3.6} strokeLinecap="round" />,
  check: (c: string) => (
    <Path
      d="M7 17 L13.5 23.5 L25.5 9.5"
      stroke={c}
      strokeWidth={4}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  ),
} satisfies Record<string, (color: string) => ReactNode>;

export type GlyphName = keyof typeof GLYPHS;

export function Glyph({ name, size = 28, color }: { name: GlyphName; size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      {GLYPHS[name](color)}
    </Svg>
  );
}

/** The glyph on a disc of its colour. */
export function GlyphBadge({ name, tone, size = 40 }: { name: GlyphName; tone: Tone; size?: number }) {
  const { fill, onFill } = useTones()[tone];
  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: size / 2, backgroundColor: fill }]}>
      <Glyph name={name} size={size * 0.58} color={onFill} />
    </View>
  );
}

const styles = StyleSheet.create({ badge: { alignItems: 'center', justifyContent: 'center' } });
