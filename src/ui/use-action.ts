import { useState } from 'react';

import { tKnown } from '@/i18n';

/** Runs an async action from a button and keeps track of "busy" and the error text. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(tKnown(e instanceof Error ? e.message : String(e)));
    }
    setBusy(false);
  }

  return { busy, error, setError, run };
}
