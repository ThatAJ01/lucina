import { router, type ErrorBoundaryProps } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { t } from '@/i18n';

import { Button } from './Button';
import { Nest } from './scene/Nest';
import { Screen } from './Screen';
import { Text } from './Text';
import { space } from './theme';

/** Shown instead of a blank screen when something breaks. Nothing logged is lost. */
export function CrashScreen({ error, retry }: ErrorBoundaryProps) {
  return (
    <SafeAreaProvider>
      <Screen withoutHeader>
        <View style={styles.nest}>
          <Nest asleep size={170} />
        </View>
        <Text variant="title">{t('Something went wrong')}</Text>
        <Text>{t('Your entries are safe on this phone. Go back to the start and carry on.')}</Text>
        <Button
          title={t('Back to the start')}
          onPress={() => {
            router.replace('/');
            void retry();
          }}
        />
        <Text variant="small" color="muted" selectable>{error.message}</Text>
      </Screen>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ nest: { alignItems: 'center', paddingVertical: space.xl } });
