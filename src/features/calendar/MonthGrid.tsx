import { Pressable, StyleSheet, View } from 'react-native';

import { addDays, formatDate, fromDateKey, toDateKey } from '@/domain/dates';
import { t } from '@/i18n';
import { IconButton } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { radius, space, useTheme, useTones } from '@/ui/theme';
import { isHovered, useWide } from '@/ui/wide';

export interface DayMark {
  appointment: boolean;
  entries: boolean;
}

interface Props {
  /** Any day in the month to show. */
  month: string;
  selected: string;
  today: string;
  marks: ReadonlyMap<string, DayMark>;
  onSelect: (date: string) => void;
  onMonth: (month: string) => void;
}

/** Weeks from Monday to Sunday that cover the whole month. */
function weeksOf(month: string): string[][] {
  const first = fromDateKey(`${month.slice(0, 7)}-01`);
  const offset = (first.getDay() + 6) % 7;
  let day = addDays(toDateKey(first), -offset);
  const weeks: string[][] = [];
  do {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(day, i)));
    day = addDays(day, 7);
  } while (day.slice(0, 7) === month.slice(0, 7));
  return weeks;
}

function shiftMonth(month: string, by: number): string {
  const [year, m] = month.split('-').map(Number);
  return toDateKey(new Date(year, m - 1 + by, 1));
}

export function MonthGrid({ month, selected, today, marks, onSelect, onMonth }: Props) {
  const theme = useTheme();
  const wide = useWide();
  const { body, sleep } = useTones();
  const weeks = weeksOf(month);
  return (
    <View style={styles.grid}>
      <View style={styles.header}>
        <Text variant="heading" style={styles.title}>{formatDate(month, { month: 'long', year: 'numeric' })}</Text>
        <IconButton icon="chevron-left" label={t('Previous month')} onPress={() => onMonth(shiftMonth(month, -1))} />
        <IconButton icon="chevron-right" label={t('Next month')} onPress={() => onMonth(shiftMonth(month, 1))} />
      </View>
      <View style={styles.week}>
        {weeks[0].map((day) => (
          <Text key={day} variant="small" color="muted" style={styles.weekday}>
            {formatDate(day, { weekday: 'short' })}
          </Text>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={week[0]} style={styles.week}>
          {week.map((day) => {
            const isSelected = day === selected;
            const mark = marks.get(day);
            const outside = day.slice(0, 7) !== month.slice(0, 7);
            const label = [
              formatDate(day, { day: 'numeric', month: 'long' }),
              mark?.appointment && t('Appointment'),
              mark?.entries && t('Something logged'),
            ];
            // An appointment colours the whole day; the chosen day always wins.
            const field = isSelected ? theme.primary : mark?.appointment ? body.fill : undefined;
            const ink = isSelected ? theme.onPrimary : mark?.appointment ? body.onFill : theme.text;
            return (
              <Pressable
                key={day}
                accessibilityRole="button"
                aria-selected={isSelected}
                accessibilityLabel={label.filter(Boolean).join(', ')}
                onPress={() => onSelect(day)}
                style={(state) => [
                  styles.day, wide && styles.wideDay, outside && styles.outside,
                  isHovered(state) && { backgroundColor: theme.sunken },
                ]}>
                <View
                  style={[
                    styles.disc,
                    { backgroundColor: field },
                    day === today && !isSelected && { borderWidth: 2.5, borderColor: theme.primary },
                  ]}>
                  <Text variant="label" style={{ color: ink }}>{Number(day.slice(8))}</Text>
                </View>
                <View style={[styles.dot, mark?.entries && { backgroundColor: sleep.ink }]} />
              </Pressable>
            );
          })}
        </View>
      ))}
      <View style={styles.legend}>
        <View style={[styles.swatch, { backgroundColor: body.fill }]} />
        <Text variant="small" color="muted" style={styles.legendText}>{t('Appointment')}</Text>
        <View style={[styles.dot, { backgroundColor: sleep.ink }]} />
        <Text variant="small" color="muted">{t('Something logged')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 2 },
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center' },
  day: { flex: 1, height: 54, alignItems: 'center', justifyContent: 'center', gap: 3 },
  wideDay: { height: 84, borderRadius: radius.s },
  outside: { opacity: 0.45 },
  disc: { width: 40, height: 40, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 5, height: 5, borderRadius: 3 },
  swatch: { width: 16, height: 16, borderRadius: 8 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: space.s, paddingTop: space.s },
  legendText: { marginRight: space.m },
});
