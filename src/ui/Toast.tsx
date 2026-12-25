import { Pressable, StyleSheet, View } from 'react-native';
import { create } from 'zustand';

import { t } from '@/i18n';

import { Text } from './Text';
import { radius, space, useTheme } from './theme';

interface Message {
  text: string;
  undo: () => void;
}

const useMessage = create<{ message: Message | null }>(() => ({ message: null }));
let timer: ReturnType<typeof setTimeout> | undefined;

function hide() {
  clearTimeout(timer);
  useMessage.setState({ message: null });
}

/** Confirms something that happened in one tap, with a way back. */
export function showUndo(text: string, undo: () => void) {
  clearTimeout(timer);
  useMessage.setState({ message: { text, undo } });
  timer = setTimeout(hide, 7000);
}

export function Toast() {
  const theme = useTheme();
  const message = useMessage((s) => s.message);
  if (!message) return null;
  return (
    <View style={[styles.toast, { backgroundColor: theme.primary }]} accessibilityLiveRegion="polite">
      <Text variant="label" color="onPrimary" style={styles.text}>{message.text}</Text>
      <Pressable
        accessibilityRole="button"
        hitSlop={14}
        onPress={() => {
          message.undo();
          hide();
        }}>
        <Text variant="label" color="onPrimary" style={styles.undo}>{t('Undo')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    flexDirection: 'row', alignItems: 'center', gap: space.l, minHeight: 56,
    paddingHorizontal: space.l, borderRadius: radius.m, width: '100%', maxWidth: 480,
  },
  text: { flex: 1 },
  undo: { textDecorationLine: 'underline' },
});
