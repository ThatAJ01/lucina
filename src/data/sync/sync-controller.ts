import { create } from 'zustand';

import { syncFiles } from '../files/documents';
import { setMeta, useStore, wipeStore } from '../store';
import { supabase } from '../supabase';
import { syncOnce } from './engine';
import { syncStore } from './store-adapter';
import { createSupabaseRemote } from './supabase-remote';

interface SyncStatus {
  state: 'idle' | 'syncing' | 'error';
  lastSyncedAt: string | null;
  rejected: number;
  error: string | null;
}

export const useSyncStatus = create<SyncStatus>(() => ({
  state: 'idle',
  lastSyncedAt: null,
  rejected: 0,
  error: null,
}));

const remote = supabase && createSupabaseRemote(supabase);
let running: Promise<void> | null = null;
let again = false;

/** Syncs now. Calls made while a round is running cause exactly one more round. */
export function requestSync(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = run().finally(() => {
    running = null;
  });
  return running;
}

async function run() {
  if (!supabase || !remote || !useStore.getState().ready) return;
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) return;

  // Never mix two people's data when another account signs in on this phone.
  const { accountId } = useStore.getState().meta;
  if (accountId && accountId !== userId) await wipeStore();
  if (accountId !== userId) setMeta('accountId', userId);

  useSyncStatus.setState({ state: 'syncing' });
  try {
    do {
      again = false;
      const { rejected } = await syncOnce(syncStore, remote, userId);
      useSyncStatus.setState({ rejected });
      await syncFiles(supabase);
    } while (again);
    useSyncStatus.setState({ state: 'idle', error: null, lastSyncedAt: new Date().toISOString() });
  } catch (error) {
    useSyncStatus.setState({ state: 'error', error: error instanceof Error ? error.message : String(error) });
  }
}
