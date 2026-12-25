import type { SupabaseClient } from '@supabase/supabase-js';

import type { ChildDocument } from '@/domain/types';
import { t } from '@/i18n';

import { deleteRecord, saveRecord, setMeta, useStore } from '../store';
import { supabase } from '../supabase';
import { fileStore } from './file-store';

/** Same limit as the storage bucket in supabase/migrations. */
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

const BUCKET = 'documents';
const remotePath = ({ childId, id }: Pick<ChildDocument, 'childId' | 'id'>) => `${childId}/${id}`;

export async function importDocument(document: ChildDocument, sourceUri: string) {
  await fileStore.importFrom(document, sourceUri);
  setMeta('filesToUpload', [...useStore.getState().meta.filesToUpload, document.id]);
  saveRecord('documents', document);
}

export async function deleteDocument(document: ChildDocument) {
  deleteRecord('documents', document.id);
  const { filesToUpload, filesToDelete } = useStore.getState().meta;
  // Never uploaded means there is nothing to delete on the server.
  if (filesToUpload.includes(document.id)) {
    setMeta('filesToUpload', filesToUpload.filter((id) => id !== document.id));
  } else {
    setMeta('filesToDelete', [...filesToDelete, remotePath(document)]);
  }
  await fileStore.remove(document.id);
}

/** Makes sure the file is on this phone, fetching it once if another phone imported it. */
export async function fetchDocument(document: ChildDocument): Promise<void> {
  if (await fileStore.has(document)) return;
  if (!supabase) throw new Error(t('This file is on another phone.'));
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(remotePath(document), 300);
  if (error) throw new Error(t('This file has not arrived yet. Try again when both phones have been online.'));
  await fileStore.download(document, data.signedUrl);
}

/** Sends new files and removes deleted ones. Runs after the records are in sync. */
export async function syncFiles(client: SupabaseClient) {
  const bucket = client.storage.from(BUCKET);
  const { tables } = useStore.getState();

  let failed: string | null = null;
  for (const id of useStore.getState().meta.filesToUpload) {
    const document = tables.documents[id];
    if (document && !document.deletedAt && (await fileStore.has(document))) {
      const { error } = await bucket.upload(remotePath(document), await fileStore.read(document), {
        contentType: document.mimeType,
        upsert: true,
      });
      if (error) {
        // One file that is refused must not hold back the others.
        failed = error.message;
        continue;
      }
    }
    setMeta('filesToUpload', useStore.getState().meta.filesToUpload.filter((other) => other !== id));
  }

  const { filesToDelete } = useStore.getState().meta;
  if (filesToDelete.length > 0) {
    const { error } = await bucket.remove(filesToDelete);
    if (error) throw new Error(error.message);
    setMeta('filesToDelete', useStore.getState().meta.filesToDelete.filter((path) => !filesToDelete.includes(path)));
  }

  // Somebody else deleted the document: the copy on this phone goes too.
  for (const document of Object.values(tables.documents)) {
    if (document.deletedAt) await fileStore.remove(document.id);
  }
  if (failed) throw new Error(failed);
}

/** The database cannot delete files by itself, so this runs before a child is deleted for everyone. */
export async function deleteRemoteFiles(client: SupabaseClient, childId: string) {
  const bucket = client.storage.from(BUCKET);
  for (;;) {
    const { data, error } = await bucket.list(childId, { limit: 100 });
    if (error) throw new Error(error.message);
    if (data.length === 0) return;
    const removed = await bucket.remove(data.map((file) => `${childId}/${file.name}`));
    if (removed.error) throw new Error(removed.error.message);
    if (removed.data.length === 0) return;
  }
}
