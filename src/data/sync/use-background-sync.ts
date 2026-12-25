import { useEffect } from 'react';
import { AppState } from 'react-native';

import { COLLECTIONS } from '../records';
import { useStore } from '../store';
import { supabase } from '../supabase';
import { requestSync } from './sync-controller';

const POLL_MS = 60_000;

/** Keeps phones in step: after local edits, on live updates, when reopened, and once a minute. */
export function useBackgroundSync(userId: string | null) {
  useEffect(() => {
    if (!supabase || !userId) return;
    const client = supabase;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void requestSync(), 800);
    };

    void requestSync();
    const poll = setInterval(soon, POLL_MS);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') soon();
    });
    const stopStore = useStore.subscribe((state, previous) => {
      const count = Object.keys(state.dirty).length;
      if (count > 0 && state.dirty !== previous.dirty && count >= Object.keys(previous.dirty).length) soon();
    });
    let channel = client.channel('family');
    for (const table of [...COLLECTIONS, 'child_members']) {
      channel = channel.on('postgres_changes', { event: '*', schema: 'public', table }, soon);
    }
    channel.subscribe();

    return () => {
      clearTimeout(timer);
      clearInterval(poll);
      appState.remove();
      stopStore();
      void client.removeChannel(channel);
    };
  }, [userId]);
}
