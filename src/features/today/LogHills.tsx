import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useUnits } from '@/data/hooks';
import type { Sees } from '@/domain/access';
import { formatDuration, formatTime, MINUTE, timeAgo } from '@/domain/dates';
import { latestOf, nextBreastSide } from '@/domain/day-view';
import type { Entry, EntryType } from '@/domain/types';
import { CATALOG, describeEntry } from '@/features/log/catalog';
import { logDiaper, startBreastfeeding, startSleep, stopTimer } from '@/features/log/one-tap';
import { t } from '@/i18n';
import { Glyph, type GlyphName } from '@/ui/Glyph';
import { Hill, HILL_RISE } from '@/ui/scene/Hill';
import { Text } from '@/ui/Text';
import { radius, space, useTheme, useTones } from '@/ui/theme';
import { useNow } from '@/ui/use-now';
import { useSinglePress } from '@/ui/use-single-press';
import { PAGE_WIDTH, useWide } from '@/ui/wide';

interface Props {
  childId: string;
  entries: readonly Entry[];
  canEdit: boolean;
  sees: Sees;
}

/** The three things logged many times a day, each on its own hill: when it last happened, and one tap to log it. */
export function LogHills({ childId, entries, canEdit, sees }: Props) {
  const theme = useTheme();
  const running = (type: EntryType) => entries.find((e) => e.type === type && e.data.running);
  const others = entries.filter((e) => e.data.running && !['feeding', 'sleep'].includes(e.type));
  const side = nextBreastSide(entries);
  const wide = useWide();

  const hills = (
    <>
      {sees('feeding') && (
        <LogHill type="feeding" crest={0} entries={entries} running={running('feeding')} canEdit={canEdit}>
          <HillButton
            type="feeding" text={t('L##left')} label={t('Start feeding, left side')} strong={side === 'left'}
            onPress={() => startBreastfeeding(childId, 'left')}
          />
          <HillButton
            type="feeding" text={t('R##right')} label={t('Start feeding, right side')} strong={side === 'right'}
            onPress={() => startBreastfeeding(childId, 'right')}
          />
          <HillButton
            type="feeding" glyph="bottle" label={t('Log a bottle')}
            onPress={() => router.push({ pathname: '/log/[type]', params: { type: 'feeding', method: 'bottle' } })}
          />
        </LogHill>
      )}
      {sees('sleep') && (
        <LogHill type="sleep" crest={1} entries={entries} running={running('sleep')} canEdit={canEdit}>
          <HillButton type="sleep" text={t('Start')} label={t('Start sleep')} strong onPress={() => startSleep(childId)} />
        </LogHill>
      )}
      {sees('diaper') && (
        <LogHill type="diaper" crest={2} entries={entries} running={undefined} canEdit={canEdit}>
          <HillButton type="diaper" text={t('Wet')} label={t('Log wet diaper')} onPress={() => logDiaper(childId, true, false)} />
          <HillButton type="diaper" text={t('Dirty')} label={t('Log dirty diaper')} onPress={() => logDiaper(childId, false, true)} />
          <HillButton type="diaper" text={t('Both')} label={t('Log wet and dirty diaper')} onPress={() => logDiaper(childId, true, true)} />
        </LogHill>
      )}
      {others.map((entry, i) => (
        <LogHill key={entry.id} type={entry.type} crest={3 + i} entries={entries} running={entry} canEdit={canEdit} />
      ))}
    </>
  );
  const isEmpty = !sees('feeding') && !sees('sleep') && !sees('diaper') && others.length === 0;
  if (wide && isEmpty) return null;
  if (wide) {
    // On a wide page they are three boxes next to each other, half in the sky.
    return (
      <View style={styles.wide}>
        <View style={styles.wideGround}>
          <Hill color={theme.background} crest={1} style={styles.groundBelow} />
        </View>
        <View style={styles.boxes}>{hills}</View>
      </View>
    );
  }
  return (
    <View>
      {hills}
      <Hill color={theme.background} crest={3 + others.length} />
    </View>
  );
}

interface HillProps {
  type: EntryType;
  crest: number;
  entries: readonly Entry[];
  running: Entry | undefined;
  canEdit: boolean;
  children?: ReactNode;
}

function LogHill({ type, crest, entries, running, canEdit, children }: HillProps) {
  const now = useNow(10_000);
  const units = useUnits();
  const wide = useWide();
  const { glyph, tone } = CATALOG[type];
  const label = t(CATALOG[type].label);
  const { fill, onFill } = useTones()[tone];
  const last = latestOf(entries, type);

  let title = label;
  let detail = t('Nothing logged yet');
  if (running) {
    title = formatDuration(Math.floor((now.getTime() - Date.parse(running.startAt)) / MINUTE));
    detail = t('{name} since {time}', { name: label, time: formatTime(running.startAt) });
  } else if (last) {
    // Sleep counts from waking up, everything else from its start.
    detail = timeAgo(type === 'sleep' ? (last.endAt ?? last.startAt) : last.startAt, now);
  }
  const more = running || !last ? '' : `, ${describeEntry(last, units, []).title}`;

  const content = (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}. ${title === label ? '' : `${title}. `}${detail}${more}. ${t('Opens the form')}`}
        onPress={() =>
          router.push({ pathname: '/log/[type]', params: running ? { type, id: running.id } : { type } })
        }
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}>
        <Glyph name={glyph} size={38} color={onFill} />
        <View style={styles.text}>
          <Text variant="heading" style={{ color: onFill }}>{title}</Text>
          <Text variant="small" style={{ color: onFill }}>{detail}</Text>
        </View>
      </Pressable>
      {canEdit && (
        <View style={styles.buttons}>
          {running ? (
            <HillButton
              type={type} text={t('Stop')} label={t('Stop: {name}', { name: label })} strong
              onPress={() => stopTimer(running)}
            />
          ) : (
            <>
              {children}
              <HillButton
                type={type} glyph="clock" text={t('Enter time')} label={t('Enter the time by hand: {name}', { name: label })}
                onPress={() => router.push({ pathname: '/log/[type]', params: { type, manual: '1' } })}
              />
            </>
          )}
        </View>
      )}
    </>
  );
  if (wide) return <View style={[styles.box, { backgroundColor: fill }]}>{content}</View>;
  return (
    <Hill color={fill} crest={crest} style={styles.hill}>
      <View style={styles.inner}>{content}</View>
    </Hill>
  );
}

interface ButtonProps {
  type: EntryType;
  label: string;
  onPress: () => void;
  text?: string;
  glyph?: GlyphName;
  /** The most likely choice. */
  strong?: boolean;
}

function HillButton({ type, label, onPress: action, text, glyph, strong = false }: ButtonProps) {
  const { fill, onFill, press } = useTones()[CATALOG[type].tone];
  const ink = strong ? fill : onFill;
  const onPress = useSinglePress(action);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: strong ? onFill : press, transform: [{ scale: pressed ? 0.94 : 1 }] },
      ]}>
      {glyph && <Glyph name={glyph} size={26} color={ink} />}
      {text && <Text variant="label" style={{ color: ink }}>{text}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hill: { paddingBottom: HILL_RISE + space.s },
  inner: {
    // On narrow phones or with large text, the buttons move to a second row.
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s, minHeight: 60,
    width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: space.l,
  },
  main: { flexGrow: 1, flexShrink: 1, flexBasis: 138, flexDirection: 'row', alignItems: 'center', gap: space.s },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 6, marginLeft: 'auto', flexShrink: 1 },
  text: { flex: 1, minWidth: 0 },
  button: {
    minWidth: 52, height: 52, paddingHorizontal: 10, borderRadius: radius.full,
    flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
  wide: { marginTop: -88 },
  wideGround: { position: 'absolute', left: 0, right: 0, top: 58 },
  // Reaches past the lower edge of the sky.
  groundBelow: { height: 80 },
  boxes: {
    flexDirection: 'row', flexWrap: 'wrap', gap: space.l,
    width: '100%', maxWidth: PAGE_WIDTH, alignSelf: 'center', paddingHorizontal: space.l,
  },
  box: {
    flexGrow: 1, flexBasis: 300, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.l,
    borderRadius: 24, padding: space.xl,
  },
});
