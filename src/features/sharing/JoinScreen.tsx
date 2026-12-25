import { router } from 'expo-router';
import { useState } from 'react';

import { acceptInvite, useAuth } from '@/data/auth';
import { setMeta } from '@/data/store';
import { t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Button } from '@/ui/Button';
import { FormError } from '@/ui/Notice';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { useAction } from '@/ui/use-action';

const hero = () => <HeaderBand tone="feed" glyph="people" title={t('Join with a code')} />;

export function JoinScreen() {
  const userId = useAuth((s) => s.userId);
  const [code, setCode] = useState('');
  const { busy, error, run } = useAction();

  if (!userId) {
    return (
      <Screen hero={hero()}>
        <Text>{t('To join a shared profile, first sign in or create an account. Then enter the code you were sent.')}</Text>
        <Button title={t('Continue')} onPress={() => router.push('/account')} />
      </Screen>
    );
  }

  const join = () =>
    run(async () => {
      if (!code.trim()) throw new Error(t('Enter the code'));
      setMeta('activeChildId', await acceptInvite(code));
      router.dismissTo('/');
    });

  return (
    <Screen
      hero={hero()}
      footer={
        <>
          <FormError message={error} />
          <Button title={t('Join')} busy={busy} onPress={join} />
        </>
      }>
      <TextField
        label={t('Code')}
        placeholder="ABCDE-FGHJK"
        autoCapitalize="characters"
        autoCorrect={false}
        value={code}
        onChangeText={setCode}
      />
    </Screen>
  );
}
