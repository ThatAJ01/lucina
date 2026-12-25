import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useActiveChild } from '@/data/hooks';
import { type MessageKey, t } from '@/i18n';
import { Glyph, type GlyphName } from '@/ui/Glyph';
import { fonts, useTheme } from '@/ui/theme';
import { useWide } from '@/ui/wide';

const TABS: { name: string; title: MessageKey; glyph: GlyphName }[] = [
  { name: 'index', title: 'Today', glyph: 'bird' },
  { name: 'calendar', title: 'Calendar', glyph: 'calendar' },
  { name: 'stats', title: 'Growth', glyph: 'bars' },
  { name: 'more', title: 'More', glyph: 'dots' },
];

/** The default of 49 cuts off the labels at this text size. */
const BAR_HEIGHT = 62;

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const wide = useWide();
  if (!useActiveChild()) return <Redirect href="/welcome" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Hidden tabs wait instead of working through the whole log after every tap.
        freezeOnBlur: true,
        tabBarActiveTintColor: theme.text,
        tabBarInactiveTintColor: theme.muted,
        tabBarStyle: wide
          ? { display: 'none' }
          : { height: BAR_HEIGHT + insets.bottom, borderTopWidth: 0, elevation: 0 },
        tabBarLabelStyle: { fontFamily: fonts.displayMedium, fontSize: 13, lineHeight: 17 },
      }}>
      {TABS.map(({ name, title, glyph }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title: t(title),
            tabBarIcon: ({ focused }) => <Glyph name={glyph} size={27} color={focused ? theme.primary : theme.muted} />,
          }}
        />
      ))}
    </Tabs>
  );
}
