import { setMeta, useStore } from '@/data/store';
import { t } from '@/i18n';
import { LinkButton } from '@/ui/Button';
import { Notice } from '@/ui/Notice';

import { usePinning } from './pinning';

/** Explains how to put the website on the home screen. Shows nothing in a pinned or installed app. */
export function PinCard({ hasData }: { hasData: boolean }) {
  const pinning = usePinning();
  const hidden = useStore((s) => s.meta.pinHintHidden);
  if (!pinning || hidden) return null;

  const steps = {
    button: t('It then opens full screen like an app and works without a connection.'),
    'share-menu': t('Tap the Share button of your browser, then "Add to Home Screen". It then opens full screen like an app.'),
    'browser-menu': t('Open the menu of your browser and choose "Add to Home screen". It then opens full screen like an app.'),
  }[pinning.how];
  // On iPhones a pinned app has its own storage and starts empty.
  const move = hasData && pinning.how === 'share-menu' ? ` ${t('Save a backup first (More > Backup) and restore it in the pinned app.')}` : '';

  return (
    <Notice level="info" title={t('Pin Lucina to your home screen')} detail={steps + move}>
      {pinning.how === 'button' && <LinkButton title={t('Pin now')} onPress={() => void pinning.pin()} />}
      {hasData && <LinkButton title={t('Not now')} onPress={() => setMeta('pinHintHidden', true)} />}
    </Notice>
  );
}
