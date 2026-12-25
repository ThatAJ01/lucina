import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '@/i18n';

import { LinkButton } from './Button';
import { closeScreen } from './close-screen';
import { Glyph, GlyphBadge, type GlyphName } from './Glyph';
import { Hill, HILL_RISE } from './scene/Hill';
import { Text } from './Text';
import { space, useTheme, useTones, type Tone } from './theme';
import { usePageWidth, useWide } from './wide';

interface Props {
  title: string;
  tone: Tone;
  detail?: string;
  glyph?: GlyphName;
}

/** On wide pages a plain heading does the job: the navigation of the site is right above. */
function PageHeading({ title, tone, detail, glyph, canGoBack }: Props & { canGoBack: boolean }) {
  return (
    <View style={[styles.heading, { maxWidth: usePageWidth() }]}>
      {canGoBack && <LinkButton title={`‹ ${t('Back')}`} onPress={closeScreen} />}
      <View style={styles.headingRow}>
        {glyph && <GlyphBadge name={glyph} tone={tone} size={64} />}
        <View style={styles.text}>
          <Text variant="title" numberOfLines={2}>{title}</Text>
          {detail ? <Text color="muted">{detail}</Text> : null}
        </View>
      </View>
    </View>
  );
}

function Field({ title, tone, detail, glyph, paddingTop }: Props & { paddingTop: number }) {
  const { fill, onFill } = useTones()[tone];
  return (
    <>
      <View style={{ backgroundColor: fill, paddingTop }}>
        <View style={styles.inner}>
          <View style={styles.text}>
            <Text variant="title" numberOfLines={3} style={{ color: onFill }}>{title}</Text>
            {detail ? <Text style={{ color: onFill }}>{detail}</Text> : null}
          </View>
          {glyph && <Glyph name={glyph} size={60} color={onFill} />}
        </View>
      </View>
      <Hill color={useTheme().background} crest={1} />
    </>
  );
}

/** The coloured top of a tab. Pass it to Screen as `hero`. */
export function Band(props: Props) {
  const { top } = useSafeAreaInsets();
  return useWide() ? <PageHeading {...props} canGoBack={false} /> : <Field {...props} paddingTop={top + space.xl} />;
}

/** The same for screens opened from a tab: joined to the navigation header above it. */
export function HeaderBand(props: Props) {
  const { fill, onFill } = useTones()[props.tone];
  const wide = useWide();
  return (
    <>
      <Stack.Screen
        options={{
          title: props.title,
          headerTitle: () => null,
          headerStyle: { backgroundColor: fill },
          headerTintColor: onFill,
        }}
      />
      {wide ? <PageHeading {...props} canGoBack /> : <Field {...props} paddingTop={space.xs} />}
    </>
  );
}

const styles = StyleSheet.create({
  inner: {
    flexDirection: 'row', alignItems: 'center', gap: space.l, width: '100%', maxWidth: 640, alignSelf: 'center',
    paddingHorizontal: space.l, paddingBottom: HILL_RISE + space.m,
  },
  text: { flex: 1, gap: space.xs },
  heading: { width: '100%', alignSelf: 'center', paddingHorizontal: space.l, paddingTop: 40, gap: space.l, alignItems: 'flex-start' },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: space.l, width: '100%' },
});
