import { createContext, useContext } from 'react';

import type { Scheme } from '@/domain/appearance';

/** Ink on paper by day, moonlight on a night sky after dark. */
const light = {
  background: '#FFFFFF',
  surface: '#F4F4F8',
  sunken: '#EDEEF5',
  text: '#20264A',
  muted: '#5F6486',
  line: '#DFE1EC',
  primary: '#2A3166',
  onPrimary: '#FFFFFF',
  primarySoft: '#E6E8F7',
  danger: '#A92F28',
  dangerSoft: '#FFE2DD',
  warning: '#8A5300',
  warningSoft: '#FFEFCF',
};

export type Theme = typeof light;

const dark: Theme = {
  background: '#12162B',
  surface: '#1C2140',
  sunken: '#272D51',
  text: '#F2EFE8',
  muted: '#A9AECD',
  line: '#30365A',
  primary: '#F6DFA4',
  onPrimary: '#23264A',
  primarySoft: '#2B3157',
  danger: '#FFABA1',
  dangerSoft: '#4B2430',
  warning: '#F6CB7A',
  warningSoft: '#40341F',
};

/** Each kind of entry keeps its colour everywhere: hills, forms, lists and charts. */
export type Tone = 'feed' | 'sleep' | 'diaper' | 'body' | 'own';

export interface ToneColors {
  /** Large areas. */
  fill: string;
  /** Text and icons on `fill` and on `press`. */
  onFill: string;
  /** Buttons that sit on `fill`. */
  press: string;
  /** Lines and columns on the plain background. */
  ink: string;
}

const lightTones: Record<Tone, ToneColors> = {
  feed: { fill: '#FFD27A', onFill: '#3A2A08', press: '#FFE6B3', ink: '#B87400' },
  sleep: { fill: '#B4C3FF', onFill: '#1D2658', press: '#D9E1FF', ink: '#5468D4' },
  diaper: { fill: '#A5DFC3', onFill: '#0F3B2A', press: '#D0F0E0', ink: '#23855C' },
  body: { fill: '#FFBBAA', onFill: '#4A1A10', press: '#FFDDD4', ink: '#C9503A' },
  own: { fill: '#DCCBF8', onFill: '#33205E', press: '#EFE6FC', ink: '#7A5AC2' },
};

const darkTones: Record<Tone, ToneColors> = {
  feed: { fill: '#5B4726', onFill: '#FFE3A8', press: '#7A6136', ink: '#FFD27A' },
  sleep: { fill: '#35407E', onFill: '#D3DBFF', press: '#4C59A3', ink: '#A9BAFF' },
  diaper: { fill: '#22513F', onFill: '#BDEFD7', press: '#326E57', ink: '#8FD9B5' },
  body: { fill: '#64372F', onFill: '#FFCFC3', press: '#854C42', ink: '#FFA48F' },
  own: { fill: '#483B70', onFill: '#E5D9FF', press: '#61518F', ink: '#C9B1F5' },
};

/** Set once in the root layout, from the phone's setting and the time of day. */
export const SchemeContext = createContext<Scheme>('light');

export const useScheme = () => useContext(SchemeContext);
export const useTheme = (): Theme => (useScheme() === 'dark' ? dark : light);
export const useTones = () => (useScheme() === 'dark' ? darkTones : lightTones);

export const fonts = {
  display: 'Gabarito_700Bold',
  displayMedium: 'Gabarito_600SemiBold',
  body: 'Figtree_400Regular',
} as const;

export const space = { xs: 4, s: 8, m: 12, l: 20, xl: 28 } as const;
export const radius = { s: 14, m: 20, full: 999 } as const;
/** Smallest comfortable touch target. */
export const TOUCH = 48;
