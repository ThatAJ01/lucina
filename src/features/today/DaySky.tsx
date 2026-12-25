import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';

import { formatDate, formatDuration, MINUTE, timeAgo, toDateKey } from '@/domain/dates';
import { dayArc, sleepState } from '@/domain/day-view';
import type { Entry } from '@/domain/types';
import { t } from '@/i18n';
import { HILL_RISE } from '@/ui/scene/Hill';
import { Nest } from '@/ui/scene/Nest';
import { Sky } from '@/ui/scene/Sky';
import { Text } from '@/ui/Text';
import { fonts, space, useScheme, useTheme } from '@/ui/theme';
import { PAGE_WIDTH, useWide } from '@/ui/wide';

const HEIGHT = 272;
const TOP = 26;
const BASE = HEIGHT - 44;
const MAX_WIDTH = 520;
/** The longest a baby is plausibly awake; beyond that, a sleep was not logged. */
const LONGEST_AWAKE = 14 * 60;

interface Props {
  avatar: string;
  entries: readonly Entry[];
  now: Date;
  /** False for people the sleep is not shared with. */
  showSleep: boolean;
  /** Lies over the arc for a moment, above the nest and away from everything that can be tapped. */
  note?: ReactNode;
  /** Name, age and warnings, above the arc. */
  children: ReactNode;
}

/** The sky over today: sleep and feeds along the path of the sun and moon. */
export function DaySky({ avatar, entries, now, showSleep, note, children }: Props) {
  const insets = useSafeAreaInsets();
  const wide = useWide();
  const state = sleepState(entries, now);
  const arc = dayArc(entries, now);
  const minutes = state ? Math.floor((now.getTime() - state.since.getTime()) / MINUTE) : 0;
  const status = !showSleep
    ? { label: formatDate(toDateKey(now), { weekday: 'long', day: 'numeric', month: 'long' }), figure: t('Hello!') }
    : !state
    ? { label: t('No sleep logged yet'), figure: t('Hello!') }
    : state.asleep
      ? { label: t('Asleep for'), figure: formatDuration(minutes) }
      : minutes > LONGEST_AWAKE
        ? { label: t('Last sleep ended'), figure: timeAgo(state.since.toISOString(), now) }
        : { label: t('Awake for'), figure: formatDuration(minutes) };

  const scene = (
    <View style={styles.scene}>
      <Arc {...arc} />
      <View style={styles.status}>
        <Text>{status.label}</Text>
        <Text variant="huge" numberOfLines={1} adjustsFontSizeToFit>{status.figure}</Text>
      </View>
      <View style={styles.nest}>
        <Nest avatar={avatar} asleep={state?.asleep ?? false} />
      </View>
      {note && <View style={styles.note}>{note}</View>}
    </View>
  );
  if (wide) {
    return (
      <Sky now={now} style={styles.wideSky}>
        <View style={styles.wide}>
          <View style={styles.wideText}>{children}</View>
          {scene}
        </View>
      </Sky>
    );
  }
  return (
    <Sky now={now} style={{ paddingTop: insets.top + space.m, paddingBottom: HILL_RISE }}>
      <View style={styles.top}>{children}</View>
      {scene}
    </Sky>
  );
}

function Arc({ now, sleeps, feeds }: ReturnType<typeof dayArc>) {
  const theme = useTheme();
  const isNight = useScheme() === 'dark';
  const window = useWindowDimensions().width;
  const width = Math.min(useWide() ? window * 0.45 : window, MAX_WIDTH);
  const radiusX = width / 2 - 30;

  const at = (fraction: number) => {
    const angle = Math.PI * (1 - fraction);
    return { x: width / 2 + radiusX * Math.cos(angle), y: BASE - (BASE - TOP) * Math.sin(angle) };
  };
  const path = (from: number, to: number) => {
    const steps = Math.max(2, Math.ceil((to - from) * 60));
    return Array.from({ length: steps + 1 }, (_, i) => {
      const { x, y } = at(from + ((to - from) * i) / steps);
      return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
  };
  const here = at(now);
  const sleepColor = isNight ? '#A9BAFF' : '#4E60C8';
  const feedColor = isNight ? '#FFD27A' : '#FFFFFF';

  return (
    <Svg width={width} height={HEIGHT}>
      <Path d={path(0, 1)} stroke={theme.text} strokeOpacity={0.16} strokeWidth={12} strokeLinecap="round" fill="none" />
      {sleeps.map((sleep) => (
        <Path
          key={sleep.from}
          d={path(sleep.from, sleep.to)}
          stroke={sleepColor}
          strokeWidth={12}
          strokeLinecap="round"
          fill="none"
        />
      ))}
      {feeds.map((feed, i) => (
        <Circle key={i} cx={at(feed).x} cy={at(feed).y} r={5.5} fill={feedColor} stroke={theme.text} strokeWidth={isNight ? 0 : 2} />
      ))}
      {[6, 12, 18].map((hour) => {
        const angle = Math.PI * (1 - hour / 24);
        return (
          <SvgText
            key={hour}
            x={width / 2 + (radiusX - 23) * Math.cos(angle)}
            y={BASE - (BASE - TOP - 23) * Math.sin(angle) + 4}
            fill={theme.text}
            fontFamily={fonts.body}
            fontSize={13}
            textAnchor="middle">
            {hour}
          </SvgText>
        );
      })}
      {isNight ? (
        <>
          <Circle cx={here.x} cy={here.y} r={25} fill="#F6DFA4" opacity={0.16} />
          <Circle cx={here.x} cy={here.y} r={16} fill="#F6DFA4" />
          <Circle cx={here.x - 5} cy={here.y - 3} r={3.4} fill="#DDBF79" />
          <Circle cx={here.x + 5} cy={here.y + 5} r={2.4} fill="#DDBF79" />
        </>
      ) : (
        <>
          <Circle cx={here.x} cy={here.y} r={26} fill="#FFFFFF" opacity={0.4} />
          <Circle cx={here.x} cy={here.y} r={16} fill="#FFC93C" />
        </>
      )}
    </Svg>
  );
}

const styles = StyleSheet.create({
  top: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: space.l, gap: space.m },
  scene: { height: HEIGHT, alignItems: 'center' },
  // Room for the lower edge, which the boxes to log with overlap.
  wideSky: { paddingTop: 40, paddingBottom: 116 },
  wide: {
    flexDirection: 'row', alignItems: 'center', gap: 40,
    width: '100%', maxWidth: PAGE_WIDTH, alignSelf: 'center', paddingHorizontal: space.l,
  },
  wideText: { flex: 1, minWidth: 0, gap: space.xl },
  status: { position: 'absolute', top: 76, width: 230, alignItems: 'center' },
  note: { position: 'absolute', top: 8, left: space.l, right: space.l, alignItems: 'center', pointerEvents: 'box-none' },
  nest: { position: 'absolute', bottom: -12 },
});
