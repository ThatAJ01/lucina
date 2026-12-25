import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { setMeta, useStore } from '@/data/store';
import { KIND_SOURCES, type KindWord, nextKindWord } from '@/domain/kind-words';
import { t } from '@/i18n';
import { IconButton } from '@/ui/Button';
import { GlyphBadge } from '@/ui/Glyph';
import { Text } from '@/ui/Text';
import { radius, space, useTheme } from '@/ui/theme';

/** First the page, then the note. */
const APPEARS_AFTER = 1500;
const STAYS = 20_000;

/** A kind word for the parent when Lucina is opened. Asks for nothing and leaves by itself. */
export function KindNote({ ageMonths }: { ageMonths: number }) {
  const theme = useTheme();
  const isOn = useStore((s) => s.meta.kindWords);
  const [word, setWord] = useState<KindWord | null>(null);

  useEffect(() => {
    if (!isOn) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const appear = () => {
      const now = new Date();
      const next = nextKindWord(useStore.getState().meta.lastKindWord, ageMonths, now, Math.random());
      if (!next) return;
      setMeta('lastKindWord', { key: next.key, at: now.toISOString() });
      setWord(next);
      timer = setTimeout(() => setWord(null), STAYS);
    };
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(appear, APPEARS_AFTER);
    };
    soon();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active' && nextKindWord(useStore.getState().meta.lastKindWord, ageMonths, new Date(), 0)) soon();
    });
    return () => {
      clearTimeout(timer);
      appState.remove();
    };
  }, [isOn, ageMonths]);

  if (!word || !isOn) return null;
  const source = KIND_SOURCES[word.source];
  return (
    <Animated.View
      entering={FadeIn.duration(700)}
      exiting={FadeOut.duration(500)}
      accessibilityLiveRegion="polite"
      style={[styles.note, { backgroundColor: theme.surface, borderColor: theme.line }]}>
      <GlyphBadge name="heart" tone="feed" size={38} />
      <View style={styles.text}>
        <Text>{t(word.text)}</Text>
        <Link href={source.url} target="_blank" rel="noopener noreferrer" style={styles.link}>
          <Text variant="small" color="muted" style={styles.source}>{t('Based on: {name}', { name: source.name })}</Text>
        </Link>
      </View>
      <IconButton icon="close" label={t('Close')} onPress={() => setWord(null)} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  note: {
    // High enough to cover the figure inside the arc instead of cutting through it.
    minHeight: 146,
    flexDirection: 'row', alignItems: 'center', gap: space.m, width: '100%', maxWidth: 440,
    paddingVertical: space.m, paddingLeft: space.l, paddingRight: space.s, borderRadius: radius.m, borderWidth: 1,
  },
  text: { flex: 1, gap: 2 },
  link: { alignSelf: 'flex-start', paddingVertical: space.xs },
  source: { textDecorationLine: 'underline' },
});
