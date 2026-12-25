import { router } from 'expo-router';

import { t } from '@/i18n';

import { Button } from './Button';
import { Screen } from './Screen';
import { Text } from './Text';

/** For a screen whose subject is missing: deleted on another phone, or sharing has ended. */
export function Gone({ message }: { message?: string }) {
  return (
    <Screen>
      <Text variant="heading">{message ?? t('This is no longer here.')}</Text>
      <Button title={t('Back to the start')} onPress={() => router.dismissTo('/')} />
    </Screen>
  );
}
