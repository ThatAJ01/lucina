import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import type { CollectionName } from '@/domain/types';

import { readRows, type LocalDatabase, type StoredRow } from './database.types';

let opening: Promise<SQLiteDatabase> | null = null;

function open() {
  opening ??= openDatabaseAsync('lucina.db').then(async (db) => {
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS records (
        collection TEXT NOT NULL,
        id TEXT NOT NULL,
        json TEXT NOT NULL,
        dirty INTEGER NOT NULL,
        PRIMARY KEY (collection, id)
      );
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, json TEXT NOT NULL);
    `);
    return db;
  });
  return opening;
}

/** SQLite storage for Android and iOS. The browser uses database.web.ts. */
export const database: LocalDatabase = {
  async load() {
    const db = await open();
    const rows = await db.getAllAsync<{ collection: CollectionName; id: string; json: string; dirty: number }>(
      'SELECT collection, id, json, dirty FROM records',
    );
    const meta = await db.getAllAsync<{ key: string; json: string }>('SELECT key, json FROM meta');
    const read = readRows(rows, (r): StoredRow => ({
      collection: r.collection,
      id: r.id,
      record: JSON.parse(r.json),
      dirty: r.dirty === 1,
    }));
    return {
      rows: read.good,
      meta: Object.fromEntries(readRows(meta, (m) => [m.key, JSON.parse(m.json)]).good),
      damaged: read.damaged,
    };
  },
  async put(rows) {
    if (rows.length === 0) return;
    const db = await open();
    await db.withTransactionAsync(async () => {
      for (const row of rows) {
        await db.runAsync(
          'INSERT OR REPLACE INTO records (collection, id, json, dirty) VALUES (?, ?, ?, ?)',
          [row.collection, row.id, JSON.stringify(row.record), row.dirty ? 1 : 0],
        );
      }
    });
  },
  async remove(rows) {
    if (rows.length === 0) return;
    const db = await open();
    await db.withTransactionAsync(async () => {
      for (const row of rows) {
        await db.runAsync('DELETE FROM records WHERE collection = ? AND id = ?', [row.collection, row.id]);
      }
    });
  },
  async setMeta(key, value) {
    const db = await open();
    await db.runAsync('INSERT OR REPLACE INTO meta (key, json) VALUES (?, ?)', [key, JSON.stringify(value)]);
  },
  async clear() {
    const db = await open();
    await db.execAsync('DELETE FROM records; DELETE FROM meta;');
  },
};
