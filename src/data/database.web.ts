import { keepStorage, transact } from './browser-database';
import type { LocalDatabase, StoredRow } from './database.types';

const keyOf = (row: Pick<StoredRow, 'collection' | 'id'>) => `${row.collection}:${row.id}`;

/** Storage of the website. Installed apps use SQLite in database.ts. */
export const database: LocalDatabase = {
  async load() {
    const snapshot = await transact(['records', 'meta'], 'readonly', (transaction) => {
      const rows = transaction.objectStore('records').getAll() as IDBRequest<StoredRow[]>;
      const keys = transaction.objectStore('meta').getAllKeys();
      const values = transaction.objectStore('meta').getAll() as IDBRequest<unknown[]>;
      return () => ({
        rows: rows.result.filter((row) => row?.record),
        meta: Object.fromEntries(keys.result.map((key, i) => [String(key), values.result[i]])),
        damaged: rows.result.filter((row) => !row?.record).length,
      });
    });
    if (snapshot.rows.length > 0) keepStorage();
    return snapshot;
  },
  put: (rows) =>
    transact('records', 'readwrite', (transaction) => {
      for (const row of rows) transaction.objectStore('records').put(row, keyOf(row));
      return () => undefined;
    }),
  remove: (rows) =>
    transact('records', 'readwrite', (transaction) => {
      for (const row of rows) transaction.objectStore('records').delete(keyOf(row));
      return () => undefined;
    }),
  setMeta: (key, value) =>
    transact('meta', 'readwrite', (transaction) => {
      transaction.objectStore('meta').put(value, key);
      return () => undefined;
    }),
  clear: () =>
    transact(['records', 'meta'], 'readwrite', (transaction) => {
      transaction.objectStore('records').clear();
      transaction.objectStore('meta').clear();
      return () => undefined;
    }),
};
