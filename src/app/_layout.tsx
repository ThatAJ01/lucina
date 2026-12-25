import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Gabarito_600SemiBold } from '@expo-google-fonts/gabarito/600SemiBold';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, useColorScheme, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useCalendarUpdates } from '@/calendar/calendar-controller';
import { useAuth } from '@/data/auth';
import { loadStore, useStore } from '@/data/store';
import { useBackgroundSync } from '@/data/sync/use-background-sync';
import { schemeFor } from '@/domain/appearance';
import { useCheckIns } from '@/features/routines/use-check-ins';
import { startWebsite, usePageColor } from '@/features/website/pinning';
import { SiteHeader } from '@/features/website/SiteHeader';
import { t } from '@/i18n';
import { Notice } from '@/ui/Notice';
import { Screen } from '@/ui/Screen';
import { fonts, SchemeContext, useScheme, useTheme } from '@/ui/theme';
import { useNow } from '@/ui/use-now';
import { useWide } from '@/ui/wide';

export { CrashScreen as ErrorBoundary } from '@/ui/CrashScreen';

void SplashScreen.preventAutoHideAsync();
startWebsite();

export default function RootLayout() {
  const stored = useStore((s) => s.ready);
  const userId = useAuth((s) => s.userId);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fontsLoaded, fontError] = useFonts({ Figtree_400Regular, Gabarito_600SemiBold, Gabarito_700Bold });
  // Without its typefaces the app still works in the system font.
  const fontsDone = fontsLoaded || fontError !== null;
  const ready = stored && fontsDone;
  // Building the screens again is what makes them look up their texts in the new language.
  const language = useStore((s) => s.meta.language);
  const scheme = schemeFor(useStore((s) => s.meta.appearance), useColorScheme(), useNow(60_000));

  useEffect(() => {
    loadStore().catch((error: unknown) => setLoadError(error instanceof Error ? error.message : String(error)));
  }, []);
  useEffect(() => {
    if (fontsDone && (stored || loadError)) void SplashScreen.hideAsync();
  }, [fontsDone, stored, loadError]);
  useBackgroundSync(ready ? userId : null);
  useCalendarUpdates(ready);
  useCheckIns(ready);

  return (
    <SafeAreaProvider>
      <SchemeContext value={scheme}>
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        {ready && <Navigation key={language} />}
        {loadError && (
          <Screen withoutHeader>
            <Notice level="urgent" title={t('Your data could not be opened')} detail={loadError} />
          </Screen>
        )}
      </SchemeContext>
    </SafeAreaProvider>
  );
}

function Navigation() {
  const theme = useTheme();
  usePageColor(theme.background);
  const wide = useWide();
  const base = useScheme() === 'dark' ? DarkTheme : DefaultTheme;
  const colors = {
    ...base.colors,
    primary: theme.primary,
    background: theme.background,
    card: theme.background,
    text: theme.text,
    border: theme.line,
  };
  return (
    <ThemeProvider value={{ ...base, colors }}>
      <View style={styles.fill}>
        {wide && <SiteHeader />}
        <Stack
          screenOptions={{
            // The website has its own navigation; headings bring their own way back.
            headerShown: !wide,
            headerBackButtonDisplayMode: 'minimal',
            headerShadowVisible: false,
            headerTitle: '',
            headerTitleStyle: { fontFamily: fonts.display, fontSize: 20 },
          }}>
          <Stack.Screen name="(tabs)" options={{ title: t('Home'), headerShown: false }} />
          <Stack.Screen name="welcome" options={{ headerShown: false }} />
        </Stack>
      </View>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
