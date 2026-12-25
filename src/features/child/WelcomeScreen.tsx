import { Redirect, router } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useActiveChild } from '@/data/hooks';
import { chooseLanguage } from '@/data/store';
import { supabase } from '@/data/supabase';
import { PinCard } from '@/features/website/PinCard';
import { currentLanguage, LANGUAGES, t, type MessageKey } from '@/i18n';
import { Button, LinkButton } from '@/ui/Button';
import { GlyphBadge, type GlyphName } from '@/ui/Glyph';
import { Row } from '@/ui/Rows';
import { Hill, HILL_RISE } from '@/ui/scene/Hill';
import { Nest } from '@/ui/scene/Nest';
import { Sky } from '@/ui/scene/Sky';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { space, useTheme, useTones, type Tone } from '@/ui/theme';
import { useNow } from '@/ui/use-now';
import { PAGE_WIDTH, Panel, Tiles, useWide } from '@/ui/wide';

export function WelcomeScreen() {
  // The back button can lead here again after the first child was added.
  const child = useActiveChild();
  const wide = useWide();
  if (child) return <Redirect href="/" />;
  if (wide) return <WelcomePage />;
  return (
    <Screen
      withoutHeader
      hero={<Landscape />}
      footer={
        <>
          <Button title={t('Add your baby')} onPress={() => router.push('/child')} />
          {supabase && (
            <View style={styles.links}>
              <LinkButton title={t('Join with a code')} onPress={() => router.push('/join')} />
              <LinkButton title={t('Sign in')} onPress={() => router.push('/account')} />
            </View>
          )}
          <View style={styles.links}>
            <LinkButton title={t('Restore')} onPress={() => router.push('/backup')} />
            <LinkButton title={t('Emergency')} onPress={() => router.push('/emergency')} />
            {LANGUAGES.filter(({ value }) => value !== currentLanguage()).map(({ value, label }) => (
              <LinkButton key={value} title={label} onPress={() => chooseLanguage(value)} />
            ))}
          </View>
        </>
      }>
      <PinCard hasData={false} />
      <View>
        <Row
          lead={<GlyphBadge name="list" tone="own" size={46} />}
          title={t("Follow the nurse's advice")}
          detail={t('Write down the routine and tick it off through the day.')}
        />
        <Row
          lead={<GlyphBadge name="bottle" tone="feed" size={46} />}
          title={t('Log with one tap')}
          detail={t('Feeds, sleep and diapers, even half asleep.')}
        />
        <Row
          lead={<GlyphBadge name="bars" tone="body" size={46} />}
          title={t('Be ready for checkups')}
          detail={t('The numbers your pediatrician asks for, on one page.')}
        />
      </View>
      <Text variant="small" color="muted">
        {t('Lucina keeps notes. It does not give medical advice. If you are worried about your baby, call your doctor.')}
      </Text>
    </Screen>
  );
}

const REASONS: { glyph: GlyphName; tone: Tone; title: MessageKey; detail: MessageKey }[] = [
  { glyph: 'list', tone: 'own', title: "Follow the nurse's advice", detail: 'Write down the routine and tick it off through the day.' },
  { glyph: 'bottle', tone: 'feed', title: 'Log with one tap', detail: 'Feeds, sleep and diapers, even half asleep.' },
  { glyph: 'bars', tone: 'body', title: 'Be ready for checkups', detail: 'The numbers your pediatrician asks for, on one page.' },
];

/** The front page of the website on a computer. */
function WelcomePage() {
  const tones = useTones();
  const now = useNow(60_000);
  const background = useTheme().background;
  return (
    <Screen
      withoutHeader
      page
      hero={
        <>
          <Sky now={now} style={styles.pageSky}>
            <View style={styles.pageHero}>
              <View style={styles.pageText}>
                <Text variant="huge" style={styles.pageTitle}>{t("Your baby's days and nights, in one calm place.")}</Text>
                <View style={styles.pageActions}>
                  <Button title={t('Add your baby')} onPress={() => router.push('/child')} />
                  {supabase && <LinkButton title={t('Join with a code')} onPress={() => router.push('/join')} />}
                  {supabase && <LinkButton title={t('Sign in')} onPress={() => router.push('/account')} />}
                  <LinkButton title={t('Restore')} onPress={() => router.push('/backup')} />
                </View>
              </View>
              <Nest asleep size={380} />
            </View>
          </Sky>
          <Hill color={tones.feed.fill} crest={0} style={styles.hill} />
          <Hill color={tones.sleep.fill} crest={1} style={styles.hill} />
          <Hill color={tones.diaper.fill} crest={2} style={styles.hill} />
          <Hill color={background} crest={3} />
        </>
      }>
      <Tiles>
        {REASONS.map(({ glyph, tone, title, detail }) => (
          <Panel key={title}>
            <GlyphBadge name={glyph} tone={tone} size={64} />
            <Text variant="heading">{t(title)}</Text>
            <Text color="muted">{t(detail)}</Text>
          </Panel>
        ))}
      </Tiles>
      <PinCard hasData={false} />
      <Text variant="small" color="muted">
        {t('Lucina is open source and keeps notes. It does not give medical advice. If you are worried about your baby, call your doctor.')}
      </Text>
    </Screen>
  );
}

/** The same sky, nest and hills as on the Today screen. */
function Landscape() {
  const insets = useSafeAreaInsets();
  const tones = useTones();
  const now = useNow(60_000);
  const nest = Math.min(230, useWindowDimensions().width * 0.52);
  return (
    <>
      <Sky now={now} style={[styles.sky, { paddingTop: insets.top + space.xl }]}>
        <Text variant="huge">Lucina</Text>
        <Text style={styles.tagline}>{t("Your baby's days and nights, in one calm place.")}</Text>
        <View style={styles.nest}>
          <Nest asleep size={nest} />
        </View>
      </Sky>
      <Hill color={tones.feed.fill} crest={0} style={styles.hill} />
      <Hill color={tones.sleep.fill} crest={1} style={styles.hill} />
      <Hill color={tones.diaper.fill} crest={2} style={styles.hill} />
      <Hill color={useTheme().background} crest={3} />
    </>
  );
}

const styles = StyleSheet.create({
  sky: { alignItems: 'center', paddingHorizontal: space.l, paddingBottom: HILL_RISE },
  tagline: { textAlign: 'center' },
  nest: { marginTop: space.xl, marginBottom: -14 },
  hill: { height: HILL_RISE + 10 },
  pageSky: { paddingTop: 48, paddingBottom: HILL_RISE },
  pageHero: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 40,
    width: '100%', maxWidth: PAGE_WIDTH, alignSelf: 'center', paddingHorizontal: space.l, marginBottom: -20,
  },
  pageText: { flex: 1, gap: space.xl, alignSelf: 'center', paddingBottom: 40 },
  pageTitle: { fontSize: 60, lineHeight: 64 },
  pageActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xl },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.xl, paddingVertical: space.s },
});
