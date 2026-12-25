import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useChildren } from '@/data/hooks';
import { setMeta } from '@/data/store';
import { formatAge } from '@/domain/dates';
import type { Child } from '@/domain/types';
import { t } from '@/i18n';
import { Avatar } from '@/ui/Avatar';
import { Glyph } from '@/ui/Glyph';
import { Text } from '@/ui/Text';
import { radius, space, TOUCH, useTheme } from '@/ui/theme';

/** Who this is about, a way to help, and a switch for families with more than one child. */
export function ChildHeader({ child, today }: { child: Child; today: string }) {
  const theme = useTheme();
  const siblings = useChildren().filter((other) => other.id !== child.id);
  const header = (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('Edit the profile of {name}', { name: child.name })}
        onPress={() => router.push({ pathname: '/child', params: { id: child.id } })}
        style={({ pressed }) => [styles.child, pressed && styles.pressed]}>
        <Avatar avatar={child.avatar} size={56} />
        <View style={styles.text}>
          <Text variant="title" numberOfLines={1}>{child.name}</Text>
          {/* When it needs two lines, a number stays with its word. */}
          <Text>{formatAge(child.birthDate, today).replace(/(\d) /g, '$1\u00A0')}</Text>
        </View>
      </Pressable>
      {siblings.length <= 2 && <Siblings list={siblings} />}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('Emergency numbers and doctors')}
        onPress={() => router.push('/emergency')}
        style={({ pressed }) => [styles.help, { backgroundColor: theme.dangerSoft }, pressed && styles.pressed]}>
        <Glyph name="cross" size={28} color={theme.danger} />
      </Pressable>
    </View>
  );
  if (siblings.length <= 2) return header;
  return (
    <>
      {header}
      <View style={[styles.row, styles.many]}>
        <Siblings list={siblings} />
      </View>
    </>
  );
}

function Siblings({ list }: { list: readonly Child[] }) {
  return list.map((sibling) => (
    <Pressable
      key={sibling.id}
      accessibilityRole="button"
      accessibilityLabel={t('Switch to {name}', { name: sibling.name })}
      onPress={() => setMeta('activeChildId', sibling.id)}
      style={({ pressed }) => pressed && styles.pressed}>
      <Avatar avatar={sibling.avatar} size={TOUCH} />
    </Pressable>
  ));
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  many: { flexWrap: 'wrap' },
  child: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.m },
  text: { flex: 1, minWidth: 0 },
  help: { width: TOUCH, height: TOUCH, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
