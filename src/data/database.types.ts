import type { CollectionName, Collections } from '@/domain/types';

export interface StoredRow {
  collection: CollectionName;
  id: string;
  record: Collections[CollectionName];
  /** Changed on this phone and not yet confirmed by the server. */
  dirty: boolean;
}

export interface Snapshot {
  rows: StoredRow[];
  meta: Record<string, unknown>;
  /** Rows that could not be read. One bad row must not lock the family out of the rest. */
  damaged: number;
}

/** Reads rows one by one and counts the ones that are broken. */
export function readRows<R, T>(rows: readonly R[], read: (row: R) => T): { good: T[]; damaged: number } {
  const good: T[] = [];
  for (const row of rows) {
    try {
      good.push(read(row));
    } catch {
      // Counted below.
    }
  }
  return { good, damaged: rows.length - good.length };
}

/** What is kept on the phone. The app reads it once at start and then only writes. */
export interface LocalDatabase {
  load(): Promise<Snapshot>;
  put(rows: readonly StoredRow[]): Promise<void>;
  remove(rows: readonly Pick<StoredRow, 'collection' | 'id'>[]): Promise<void>;
  setMeta(key: string, value: unknown): Promise<void>;
  clear(): Promise<void>;
}
