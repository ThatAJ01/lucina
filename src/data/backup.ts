import type { CollectionName, Collections } from '@/domain/types';

import { COLLECTIONS, type RecordTables } from './records';

/**
 * A backup is one JSON file with everything the family logged. It matters most
 * for the website: a browser may clear its storage, and a pinned iPhone app
 * starts with an empty one.
 */
export interface BackupFile {
  id: string;
  base64: string;
}

export interface Backup {
  app: 'lucina';
  version: 1;
  createdAt: string;
  records: { [C in CollectionName]?: Collections[C][] };
  files: BackupFile[];
}

export function createBackup(tables: RecordTables, files: BackupFile[], now: Date): Backup {
  const records = Object.fromEntries(COLLECTIONS.map((collection) => [collection, Object.values(tables[collection])]));
  return { app: 'lucina', version: 1, createdAt: now.toISOString(), records, files };
}

/** Null when the text is not one of our backups. Unknown or broken records are left out. */
export function readBackup(text: string): Backup | null {
  let data: Partial<Backup>;
  try {
    data = JSON.parse(text) as Partial<Backup>;
  } catch {
    return null;
  }
  if (data?.app !== 'lucina' || typeof data.records !== 'object' || data.records === null) return null;
  const isRecord = (value: unknown) => {
    const record = value as { id?: unknown; updatedAt?: unknown } | null;
    return typeof record?.id === 'string' && Number.isFinite(Date.parse(String(record.updatedAt)));
  };
  const lists = data.records as Record<string, unknown>;
  const records = Object.fromEntries(
    COLLECTIONS.map((collection) => {
      const list = lists[collection];
      return [collection, Array.isArray(list) ? list.filter(isRecord) : []];
    }),
  );
  const files = Array.isArray(data.files)
    ? data.files.filter((file) => typeof file?.id === 'string' && typeof file.base64 === 'string')
    : [];
  return { app: 'lucina', version: 1, createdAt: String(data.createdAt), records, files };
}

export function toBase64(bytes: Uint8Array): string {
  let text = '';
  // In pieces, because a call cannot take millions of arguments.
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

export const fromBase64 = (base64: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
