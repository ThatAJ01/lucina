import { create } from 'zustand';

import type { Access } from '@/domain/access';

import { deleteRemoteFiles } from './files/documents';
import { forgetChild, useStore, wipeStore } from './store';
import { requireSupabase, supabase } from './supabase';
import { requestSync } from './sync/sync-controller';

interface AuthState {
  userId: string | null;
  email: string | null;
}

export const useAuth = create<AuthState>(() => ({ userId: null, email: null }));

supabase?.auth.onAuthStateChange((_event, session) => {
  useAuth.setState({ userId: session?.user.id ?? null, email: session?.user.email ?? null });
});

/** Supabase returns errors instead of throwing; screens want them thrown. */
function throwIf(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

export async function signIn(email: string, password: string) {
  const { error } = await requireSupabase().auth.signInWithPassword({ email, password });
  throwIf(error);
}

/** Returns true when the server first wants the code it sent by email. */
export async function signUp(email: string, password: string, displayName: string) {
  const { data, error } = await requireSupabase().auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName } },
  });
  throwIf(error);
  return data.session === null;
}

export async function confirmSignUp(email: string, token: string) {
  const { error } = await requireSupabase().auth.verifyOtp({ email, token, type: 'signup' });
  throwIf(error);
}

export async function sendResetCode(email: string) {
  const { error } = await requireSupabase().auth.resetPasswordForEmail(email);
  throwIf(error);
}

export async function resetPassword(email: string, token: string, password: string) {
  const { auth } = requireSupabase();
  throwIf((await auth.verifyOtp({ email, token, type: 'recovery' })).error);
  throwIf((await auth.updateUser({ password })).error);
}

export async function signOut() {
  await requestSync();
  // "local" also works offline; the server session then simply expires.
  await requireSupabase().auth.signOut({ scope: 'local' });
  await wipeStore();
}

export async function deleteAccount() {
  const client = requireSupabase();
  const { userId } = useAuth.getState();
  const owned = useStore.getState().meta.members.filter((m) => m.userId === userId && m.role === 'owner');
  for (const { childId } of owned) await deleteRemoteFiles(client, childId);
  const { error } = await client.rpc('delete_account');
  throwIf(error);
  await client.auth.signOut({ scope: 'local' });
  await wipeStore();
}

export async function createInvite(childId: string, relation: string, { role, sees }: Access): Promise<string> {
  // The child may have been added a second ago; the server has to know it first.
  await requestSync();
  const { data, error } = await requireSupabase().rpc('create_invite', {
    target_child: childId,
    invite_role: role,
    invite_relation: relation,
    invite_sees: sees,
  });
  throwIf(error);
  return data as string;
}

/** Joins a shared child and returns its id once the data is on this phone. */
export async function acceptInvite(code: string): Promise<string> {
  const { data, error } = await requireSupabase().rpc('accept_invite', { invite_code: code });
  throwIf(error);
  await requestSync();
  return data as string;
}

export async function setRelation(childId: string, userId: string, relation: string) {
  const { error } = await requireSupabase().rpc('set_relation', {
    target_child: childId,
    target_user: userId,
    new_relation: relation,
  });
  throwIf(error);
  await requestSync();
}

export async function setAccess(childId: string, userId: string, { role, sees }: Access) {
  const { error } = await requireSupabase().rpc('set_access', {
    target_child: childId,
    target_user: userId,
    new_role: role,
    new_sees: sees,
  });
  throwIf(error);
}

export async function removeMember(childId: string, userId: string) {
  const { error } = await requireSupabase()
    .from('child_members')
    .delete()
    .eq('child_id', childId)
    .eq('user_id', userId);
  throwIf(error);
  if (userId === useAuth.getState().userId) forgetChild(childId);
  await requestSync();
}

export async function deleteSharedChild(childId: string) {
  const client = requireSupabase();
  await deleteRemoteFiles(client, childId);
  const { error } = await client.rpc('delete_child', { target_child: childId });
  throwIf(error);
  forgetChild(childId);
}
