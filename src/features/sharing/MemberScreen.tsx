import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { removeMember, setAccess, setRelation, useAuth } from '@/data/auth';
import { useActiveChild } from '@/data/hooks';
import { useStore } from '@/data/store';
import { type Access, toAccess, PARTS } from '@/domain/access';
import type { Member } from '@/domain/types';
import { t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Button } from '@/ui/Button';
import { closeScreen } from '@/ui/close-screen';
import { confirm } from '@/ui/confirm';
import { Gone } from '@/ui/Gone';
import { FormError } from '@/ui/Notice';
import { Screen } from '@/ui/Screen';
import { useAction } from '@/ui/use-action';

import { AccessPicker } from './AccessPicker';
import { accessText } from './labels';
import { RelationPicker } from './RelationPicker';

/** One person the profile is shared with: who they are, and what they may do and see. */
export function MemberScreen() {
  const { userId } = useLocalSearchParams<{ userId?: string }>();
  const child = useActiveChild();
  const myId = useAuth((s) => s.userId);
  const members = useStore((s) => s.meta.members);
  const find = (id: string | null | undefined) => members.find((m) => m.childId === child?.id && m.userId === id);
  const member = find(userId);
  const iAmOwner = find(myId)?.role === 'owner';
  if (!member || (member.userId !== myId && !iAmOwner)) return <Gone />;
  return <MemberForm key={member.userId} member={member} isMe={member.userId === myId} iAmOwner={iAmOwner} />;
}

function MemberForm({ member, isMe, iAmOwner }: { member: Member; isMe: boolean; iAmOwner: boolean }) {
  const { childId, userId, displayName } = member;
  const canChangeAccess = iAmOwner && member.role !== 'owner';
  const [relation, setNewRelation] = useState(member.relation);
  const [access, setNewAccess] = useState<Access>({ role: member.role, sees: member.sees });
  const { busy, error, run } = useAction();

  const save = () =>
    run(async () => {
      const next = toAccess(access.role, access.sees ?? PARTS);
      if (next.sees?.length === 0) throw new Error(t('Choose at least one thing they can see'));
      if (canChangeAccess) await setAccess(childId, userId, next);
      await setRelation(childId, userId, relation.trim());
      closeScreen();
    });

  const remove = () =>
    run(async () => {
      const title = isMe ? t('Leave this profile?') : t('Remove {name}?', { name: displayName });
      const message = isMe ? t('It disappears from your phone.') : t('They no longer see this profile.');
      if (!(await confirm(title, message, isMe ? t('Leave') : t('Remove')))) return;
      await removeMember(childId, userId);
      if (isMe) router.dismissTo('/');
      else closeScreen();
    });

  return (
    <Screen
      hero={
        <HeaderBand
          tone="feed"
          glyph="people"
          title={isMe ? t('{name} (you)', { name: displayName }) : displayName}
          detail={canChangeAccess ? undefined : accessText(member)}
        />
      }
      footer={
        <>
          <FormError message={error} />
          <Button title={t('Save')} busy={busy} onPress={save} />
        </>
      }>
      <RelationPicker label={isMe ? t('Who are you to your baby?') : t('Who is it?')} value={relation} onChange={setNewRelation} />
      {canChangeAccess && <AccessPicker value={access} onChange={setNewAccess} />}
      {member.role !== 'owner' && (
        <Button title={isMe ? t('Leave this profile') : t('Remove from this profile')} kind="danger" busy={busy} onPress={remove} />
      )}
    </Screen>
  );
}
