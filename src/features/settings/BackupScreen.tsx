import { getDocumentAsync } from 'expo-document-picker';
import { useState } from 'react';

import { restoreBackup, saveBackup } from '@/data/backup-actions';
import { fileStore } from '@/data/files/file-store';
import { useStore } from '@/data/store';
import { timeAgo } from '@/domain/dates';
import { t } from '@/i18n';
import { HeaderBand } from '@/ui/Band';
import { Button } from '@/ui/Button';
import { Section } from '@/ui/Card';
import { FormError, Notice } from '@/ui/Notice';
import { Screen } from '@/ui/Screen';
import { Text } from '@/ui/Text';
import { useAction } from '@/ui/use-action';

export function BackupScreen() {
  const last = useStore((s) => s.meta.lastBackupAt);
  const [message, setMessage] = useState<string | null>(null);
  const save = useAction();
  const restore = useAction();

  const pick = () =>
    restore.run(async () => {
      setMessage(null);
      const result = await getDocumentAsync({ copyToCacheDirectory: true });
      if (result.canceled) return;
      const count = await restoreBackup(await fileStore.readText(result.assets[0].uri));
      setMessage(count > 0 ? t('Restored: {n} records', { n: count }) : t('Everything in this backup is already here.'));
    });

  return (
    <Screen
      hero={
        <HeaderBand
          tone="sleep"
          glyph="moon"
          title={t('Backup')}
          detail={last ? t('Last saved {time}', { time: timeAgo(last, new Date()) }) : t('Never saved yet')}
        />
      }>
      <Text>
        {t('One file with everything you logged and imported. Keep it somewhere safe, such as your email or cloud storage.')}
      </Text>
      <Button title={t('Save a backup')} icon="download" busy={save.busy} onPress={() => save.run(saveBackup)} />
      <FormError message={save.error} />
      <Text variant="small" color="muted">
        {t('The file holds health information about your child. Send it only to people you trust.')}
      </Text>
      <Section title={t('Restore')}>
        <Text color="muted">
          {t('Use this on a new phone, or after pinning Lucina to the home screen. Entries that are already here stay.')}
        </Text>
        <Button title={t('Choose a backup file')} kind="secondary" icon="upload" busy={restore.busy} onPress={pick} />
        {message && <Notice level="info" title={message} />}
        <FormError message={restore.error} />
      </Section>
    </Screen>
  );
}
