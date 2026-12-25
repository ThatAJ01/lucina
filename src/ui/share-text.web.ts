import { t } from '@/i18n';

import { isTouchDevice, wasCancelled } from './browser';

/** The share sheet on phones, the clipboard on computers. */
export async function shareText(message: string): Promise<string | null> {
  if (isTouchDevice() && navigator.share) {
    try {
      await navigator.share({ text: message });
      return null;
    } catch (error) {
      if (wasCancelled(error)) return null;
    }
  }
  await navigator.clipboard.writeText(message);
  return t('Copied to the clipboard');
}
