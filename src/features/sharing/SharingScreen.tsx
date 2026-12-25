import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { createInvite, removeMember, useAuth } from '@/data/auth';
import { useActiveChild } from '@/data/hooks';
import { useStore } from '@/data/store';
import type { Member, MemberRole } from '@/domain/types';
import { type MessageKey, t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Button, LinkButton } from '@/ui/Button';
import { Section } from '@/ui/Card';
import { ChoiceChips } from '@/ui/Chips';
import { confirm } from '@/ui/confirm';
import { GlyphBadge } from '@/ui/Glyph';
import { Gone } from '@/ui/Gone';
import { FormError, Notice } from '@/ui/Notice';
import { Row } from '@/ui/Rows';
import { Screen } from '@/ui/Screen';
import { shareText } from '@/ui/share-text';
import { Text } from '@/ui/Text';
import { useAction } from '@/ui/use-action';

const ROLE_LABEL: Record<MemberRole, MessageKey> = {
  owner: 'Owner',
  editor: 'Can add and change',
  viewer: 'View only',
};

const spaced = (code: string) => `${code.slice(0, 5)}-${code.slice(5)}`;

export function SharingScreen() {
  const child = useActiveChild();
  const userId = useAuth((s) => s.userId);
  const allMembers = useStore((s) => s.meta.members);
  if (!child) return <Gone />;
  const members = allMembers.filter((m) => m.childId === child.id);
  const myRole = members.find((m) => m.userId === userId)?.role;

  const hero = <HeaderBand tone="feed" glyph="people" title={t('Share with family')} detail={t('Look after {name} together', { name: child.name })} />;

  if (!userId) {
    return (
      <Screen hero={hero}>
        <Text>{t('Share the profile of {name} with your partner, grandparents or a nanny. Everyone sees the same log on their own phone.', { name: child.name })}</Text>
        <Button title={t('Sign in to share')} onPress={() => router.push('/account')} />
      </Screen>
    );
  }

  return (
    <Screen hero={hero}>
      {members.length > 0 && (
        <Section title={t('People')}>
          <View>
            {members.map((member) => (
              <MemberRow key={member.userId} member={member} isMe={member.userId === userId} iAmOwner={myRole === 'owner'} />
            ))}
          </View>
        </Section>
      )}
      {/* A profile that was never uploaded has no members yet; it is ours. */}
      {(myRole === 'owner' || members.length === 0) && <Invite childId={child.id} name={child.name} />}
      <Section title={t('Got a code?')}>
        <Button title={t('Join another profile')} kind="secondary" onPress={() => router.push('/join')} />
      </Section>
    </Screen>
  );
}

function MemberRow({ member, isMe, iAmOwner }: { member: Member; isMe: boolean; iAmOwner: boolean }) {
  const { error, run } = useAction();
  const canRemove = member.role !== 'owner' && (isMe || iAmOwner);

  const remove = () =>
    run(async () => {
      const title = isMe ? t('Leave this profile?') : t('Remove {name}?', { name: member.displayName });
      const message = isMe ? t('It disappears from your phone.') : t('They no longer see this profile.');
      if (!(await confirm(title, message, isMe ? t('Leave') : t('Remove')))) return;
      await removeMember(member.childId, member.userId);
      if (isMe) router.dismissTo('/');
    });

  return (
    <>
      <Row
        lead={<GlyphBadge name="bird" tone="own" size={46} />}
        title={isMe ? t('{name} (you)', { name: member.displayName }) : member.displayName}
        detail={t(ROLE_LABEL[member.role])}
        end={canRemove && <LinkButton title={isMe ? t('Leave') : t('Remove')} onPress={remove} />}
      />
      <FormError message={error} />
    </>
  );
}

function Invite({ childId, name }: { childId: string; name: string }) {
  const [role, setRole] = useState<'editor' | 'viewer'>('editor');
  const [code, setCode] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const { busy, error, run } = useAction();

  const send = (value: string) =>
    run(async () => {
      setMessage(await shareText(t('Join the profile of {name} in Lucina with this code: {code}. It works once, for 48 hours.', { name, code: spaced(value) })));
    });

  return (
    <Section title={t('Invite someone')}>
      <ChoiceChips
        value={role}
        onChange={(next) => {
          setRole(next);
          setCode(null);
        }}
        choices={[
          { value: 'editor', label: t(ROLE_LABEL.editor) },
          { value: 'viewer', label: t(ROLE_LABEL.viewer) },
        ]}
      />
      {code ? (
        <>
          <Text variant="title" selectable>{spaced(code)}</Text>
          <Text variant="small" color="muted">{t('Works once, for 48 hours. Send it only to the person you want to invite.')}</Text>
          <Button title={t('Send code')} icon="share-variant" busy={busy} onPress={() => send(code)} />
        </>
      ) : (
        <Button title={t('Create code')} busy={busy} onPress={() => run(async () => setCode(await createInvite(childId, role)))} />
      )}
      {message && <Notice level="info" title={message} />}
      <FormError message={error} />
    </Section>
  );
}
