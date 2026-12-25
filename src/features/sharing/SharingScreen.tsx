import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { createInvite, useAuth } from '@/data/auth';
import { useActiveChild } from '@/data/hooks';
import { useStore } from '@/data/store';
import { type Access, isKnownRelation, PARTS, toAccess, usualAccess } from '@/domain/access';
import type { Member } from '@/domain/types';
import { t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Button } from '@/ui/Button';
import { Section } from '@/ui/Card';
import { GlyphBadge } from '@/ui/Glyph';
import { Gone } from '@/ui/Gone';
import { FormError, Notice } from '@/ui/Notice';
import { Row } from '@/ui/Rows';
import { Screen } from '@/ui/Screen';
import { shareText } from '@/ui/share-text';
import { Text } from '@/ui/Text';
import { useAction } from '@/ui/use-action';

import { AccessPicker } from './AccessPicker';
import { accessText, relationBadge, relationText, ROLE_LABEL } from './labels';
import { RelationPicker } from './RelationPicker';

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
        <Text>{t('Share the profile of {name} with your partner, grandparents or a nanny. You choose what each of them sees.', { name: child.name })}</Text>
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

/** The owner opens anybody, everybody else only themselves. */
function MemberRow({ member, isMe, iAmOwner }: { member: Member; isMe: boolean; iAmOwner: boolean }) {
  const { userId, displayName, relation, role } = member;
  const canOpen = isMe || iAmOwner;
  const who = relation ? relationText(relation) : isMe && t('Tap to say who you are');
  // What somebody else gets to see is between them and the owner.
  const access = canOpen ? accessText(member) : t(ROLE_LABEL[role]);
  return (
    <Row
      lead={<GlyphBadge {...relationBadge(relation)} size={46} />}
      title={isMe ? t('{name} (you)', { name: displayName }) : displayName}
      detail={[who, access].filter(Boolean).join(', ')}
      onPress={canOpen ? () => router.push({ pathname: '/member', params: { userId } }) : undefined}
    />
  );
}

function Invite({ childId, name }: { childId: string; name: string }) {
  const [relation, setRelation] = useState<string | null>(null);
  const [access, setAccess] = useState<Access>(usualAccess(''));
  const [code, setCode] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const { busy, error, run } = useAction();

  function choose(next: string) {
    // Typing a name must not undo what was already set below it.
    const usual = usualAccess(next);
    if (relation === null || isKnownRelation(next) || isKnownRelation(relation)) setAccess(usual);
    setRelation(next);
    setCode(null);
  }

  const create = () =>
    run(async () => {
      const chosen = toAccess(access.role, access.sees ?? PARTS);
      if (chosen.sees?.length === 0) throw new Error(t('Choose at least one thing they can see'));
      setCode(await createInvite(childId, (relation ?? '').trim(), chosen));
    });

  const send = (value: string) =>
    run(async () => {
      setMessage(await shareText(t('Join the profile of {name} in Lucina with this code: {code}. It works once, for 48 hours.', { name, code: spaced(value) })));
    });

  return (
    <Section title={t('Invite someone')}>
      <RelationPicker label={t('Who is it?')} value={relation} onChange={choose} />
      {relation !== null && (
        <AccessPicker
          value={access}
          onChange={(next) => {
            setAccess(next);
            setCode(null);
          }}
        />
      )}
      {code && (
        <>
          <Text variant="title" selectable>{spaced(code)}</Text>
          <Text variant="small" color="muted">{t('Works once, for 48 hours. Send it only to the person you want to invite.')}</Text>
          <Button title={t('Send code')} icon="share-variant" busy={busy} onPress={() => send(code)} />
        </>
      )}
      {relation !== null && !code && <Button title={t('Create code')} busy={busy} onPress={create} />}
      {message && <Notice level="info" title={message} />}
      <FormError message={error} />
    </Section>
  );
}
