import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatDate, formatTime, relativeDay, toDateKey } from '@/domain/dates';
import type { Appointment } from '@/domain/types';
import { type MessageKey, t } from '@/i18n';
import { Text } from '@/ui/Text';
import { radius, space, useTones } from '@/ui/theme';

export const KIND: Record<Appointment['kind'], { label: MessageKey }> = {
  checkup: { label: 'Checkup' },
  vaccination: { label: 'Vaccination' },
  specialist: { label: 'Specialist' },
  other: { label: 'Other' },
};

/** Looks like a page torn off a calendar. */
export function AppointmentCard({ appointment, today }: { appointment: Appointment; today: string }) {
  const { fill, onFill, press } = useTones().body;
  const start = new Date(appointment.startAt);
  const key = toDateKey(start);
  const ink = { color: onFill };
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/appointment', params: { id: appointment.id } })}
      style={({ pressed }) => [styles.card, { backgroundColor: fill, opacity: pressed ? 0.75 : 1 }]}>
      <View style={[styles.date, { backgroundColor: press }]}>
        <Text variant="small" style={ink}>{formatDate(key, { month: 'short' })}</Text>
        <Text variant="title" style={ink}>{Number(key.slice(8))}</Text>
      </View>
      <View style={styles.text}>
        <Text variant="heading" style={ink}>{appointment.title}</Text>
        <Text variant="label" style={ink}>{t('{day} at {time}', { day: relativeDay(key, today), time: formatTime(start) })}</Text>
        <Text variant="small" style={ink}>{[appointment.doctor, appointment.location].filter(Boolean).join(', ')}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', borderRadius: radius.m, overflow: 'hidden' },
  date: { width: 84, alignItems: 'center', justifyContent: 'center', paddingVertical: space.l },
  text: { flex: 1, justifyContent: 'center', gap: 2, padding: space.m, paddingLeft: 16 },
});
