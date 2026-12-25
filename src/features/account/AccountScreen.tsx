import { router } from 'expo-router';
import { useState } from 'react';

import {
  confirmSignUp,
  deleteAccount,
  resetPassword,
  sendResetCode,
  signIn,
  signOut,
  signUp,
  useAuth,
} from '@/data/auth';
import { useStore } from '@/data/store';
import { supabase } from '@/data/supabase';
import { count, t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Button, LinkButton } from '@/ui/Button';
import { ChoiceChips } from '@/ui/Chips';
import { closeScreen } from '@/ui/close-screen';
import { confirm } from '@/ui/confirm';
import { FormError, Notice } from '@/ui/Notice';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { useAction } from '@/ui/use-action';

type Step = 'signIn' | 'signUp' | 'confirm' | 'reset';

const MIN_PASSWORD = 8;

const hero = () => <HeaderBand tone="body" glyph="heart" title={t('Account')} />;

export function AccountScreen() {
  const email = useAuth((s) => s.email);
  if (!supabase) {
    return (
      <Screen hero={hero()}>
        <Notice
          level="info"
          title={t('Sharing is not switched on')}
          detail={t('Everything you log is safe on this device. Accounts and sharing with family are not available here yet.')}
        />
      </Screen>
    );
  }
  return email ? <SignedIn email={email} /> : <SignedOut />;
}

function SignedIn({ email }: { email: string }) {
  const { busy, error, run } = useAction();
  const pending = useStore((s) => Object.keys(s.dirty).length);

  const leave = () =>
    run(async () => {
      const message = [
        t('The data is removed from this phone and stays in your account.'),
        pending > 0 && count('changesUnsent', pending),
      ].filter(Boolean).join(' ');
      if (!(await confirm(t('Sign out?'), message, t('Sign out')))) return;
      await signOut();
      router.dismissTo('/');
    });

  const remove = () =>
    run(async () => {
      const message = t('Your account and every child profile you own are deleted for everyone. This cannot be undone.');
      if (!(await confirm(t('Delete your account?'), message, t('Delete account')))) return;
      await deleteAccount();
      router.dismissTo('/');
    });

  return (
    <Screen hero={hero()}>
      <Text>{t('Signed in as {email}', { email })}</Text>
      <FormError message={error} />
      <Button title={t('Sign out')} kind="secondary" busy={busy} onPress={leave} />
      <Button title={t('Delete account')} kind="danger" busy={busy} onPress={remove} />
    </Screen>
  );
}

function SignedOut() {
  const [step, setStep] = useState<Step>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const { busy, error, setError, run } = useAction();

  function go(next: Step) {
    setError(null);
    setCode('');
    setStep(next);
  }

  const submit = () =>
    run(async () => {
      const address = email.trim();
      if (!address.includes('@')) throw new Error(t('Enter your email address'));
      if (step !== 'confirm' && password.length < MIN_PASSWORD) {
        throw new Error(t('The password needs at least {n} characters', { n: MIN_PASSWORD }));
      }
      if (step === 'signIn') {
        await signIn(address, password);
      } else if (step === 'signUp') {
        if (!name.trim()) throw new Error(t('Enter your name, so your family knows who logged what'));
        if (await signUp(address, password, name.trim())) return go('confirm');
      } else if (step === 'confirm') {
        await confirmSignUp(address, code.trim());
      } else {
        await resetPassword(address, code.trim(), password);
      }
      closeScreen();
    });

  const forgot = () =>
    run(async () => {
      if (!email.includes('@')) throw new Error(t('Enter your email address first'));
      await sendResetCode(email.trim());
      setPassword('');
      go('reset');
    });

  const isEntry = step === 'signIn' || step === 'signUp';
  const button = {
    signIn: t('Sign in'), signUp: t('Create account'), confirm: t('Confirm'), reset: t('Set new password'),
  }[step];

  return (
    <Screen
      hero={hero()}
      footer={
        <>
          <FormError message={error} />
          <Button title={button} busy={busy} onPress={submit} />
        </>
      }>
      {isEntry && (
        <>
          <Text color="muted">
            {t('You need an account only to share a profile or to use it on several phones. What you logged so far is added to it.')}
          </Text>
          <ChoiceChips
            value={step}
            onChange={go}
            choices={[
              { value: 'signIn', label: t('Sign in') },
              { value: 'signUp', label: t('Create account') },
            ]}
          />
        </>
      )}
      {step === 'signUp' && (
        <TextField label={t('Your name')} autoComplete="name" maxLength={80} value={name} onChangeText={setName} />
      )}
      {isEntry && (
        <TextField
          label={t('Email')}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
      )}
      {!isEntry && (
        <>
          <Text>{t('If {email} can be used here, we sent it a code. Enter the code to continue.', { email: email.trim() })}</Text>
          <TextField
            label={t('Code')}
            autoComplete="one-time-code"
            keyboardType="number-pad"
            value={code}
            onChangeText={setCode}
          />
        </>
      )}
      {step !== 'confirm' && (
        <TextField
          label={step === 'reset' ? t('New password') : t('Password')}
          autoCapitalize="none"
          autoComplete={step === 'signIn' ? 'current-password' : 'new-password'}
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />
      )}
      {step === 'signIn' && <LinkButton title={t('Forgot password?')} onPress={forgot} />}
      {!isEntry && <LinkButton title={t('Back to sign in')} onPress={() => go('signIn')} />}
    </Screen>
  );
}
