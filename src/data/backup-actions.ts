import { t } from '@/i18n';
import { shareFile } from '@/ui/share-file';

import { createBackup, fromBase64, readBackup, toBase64, type BackupFile } from './backup';
import { fileStore } from './files/file-store';
import { COLLECTIONS } from './records';
import { restoreRecords, setMeta, useStore } from './store';

export async function saveBackup() {
  const { tables } = useStore.getState();
  const files: BackupFile[] = [];
  for (const document of Object.values(tables.documents)) {
    if (document.deletedAt || !(await fileStore.has(document))) continue;
    files.push({ id: document.id, base64: toBase64(new Uint8Array(await fileStore.read(document))) });
  }
  const now = new Date();
  const name = `lucina-${now.toISOString().slice(0, 10)}.json`;
  await shareFile(name, JSON.stringify(createBackup(tables, files, now)), 'application/json');
  setMeta('lastBackupAt', now.toISOString());
}

/** Adds what is missing or newer in the backup. Nothing on this phone is overwritten by something older. */
export async function restoreBackup(text: string): Promise<number> {
  const backup = readBackup(text);
  if (!backup) throw new Error(t('This is not a backup from Lucina.'));
  let restored = 0;
  for (const collection of COLLECTIONS) restored += restoreRecords(collection, backup.records[collection] ?? []);
  const { documents } = useStore.getState().tables;
  for (const { id, base64 } of backup.files) {
    const document = documents[id];
    if (!document || document.deletedAt || (await fileStore.has(document))) continue;
    await fileStore.write(document, fromBase64(base64));
    setMeta('filesToUpload', [...useStore.getState().meta.filesToUpload, id]);
  }
  return restored;
}
