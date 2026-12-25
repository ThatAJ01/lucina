import { useEffect } from 'react';
import { create } from 'zustand';

import { isAppleDevice, isPinned, isTouchDevice } from '@/ui/browser';

import type { Pinning } from './pinning';

interface InstallPrompt extends Event {
  prompt(): Promise<unknown>;
}

const MAIN_SCREENS = ['/', '/calendar', '/stats', '/more', '/welcome'];

/** Milliseconds after the page has loaded. */
const COPY_AFTER = 4000;

const useInstall = create<{ prompt: InstallPrompt | null; done: boolean }>(() => ({ prompt: null, done: false }));

/** Runs once, before anything is drawn: the browser offers to install only one time. */
export function startWebsite() {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    useInstall.setState({ prompt: event as InstallPrompt });
  });
  window.addEventListener('appinstalled', () => useInstall.setState({ prompt: null, done: true }));

  if (__DEV__ || !('serviceWorker' in navigator)) return;
  // The copy is about 3 MB. On a first visit it must not compete with the page itself.
  const startLater = () => setTimeout(keepCopy, COPY_AFTER);
  if (document.readyState === 'complete') startLater();
  else window.addEventListener('load', startLater, { once: true });
}

/** Makes the site work without a connection. The file is made by scripts/build-web.mjs. */
function keepCopy() {
  void navigator.serviceWorker
    .register('/sw.js')
    .then((registration) => {
      // A pinned app can stay open for weeks, so it changes to a new version when it is
      // opened again. Not in the middle of a form, where typed text would be lost.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') return;
        if (registration.waiting && MAIN_SCREENS.includes(window.location.pathname)) {
          navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
          registration.waiting.postMessage('use-new-version');
        } else void registration.update().catch(() => undefined);
      });
    })
    .catch(() => undefined);
}

export function usePinning(): Pinning {
  const { prompt, done } = useInstall();
  if (done || isPinned()) return null;
  if (prompt) {
    return {
      how: 'button',
      pin: async () => {
        await prompt.prompt();
        useInstall.setState({ prompt: null });
      },
    };
  }
  if (!isTouchDevice()) return null;
  return { how: isAppleDevice() ? 'share-menu' : 'browser-menu' };
}

/** Colours the bar around the page, so that a pinned app looks like one piece. */
export function usePageColor(color: string) {
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
    document.body.style.backgroundColor = color;
  }, [color]);
}
