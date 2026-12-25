/**
 * IndexedDB for the website. Unlike localStorage it holds years of entries and
 * the imported documents, and it can be marked as permanent.
 */
export type StoreName = 'records' | 'meta' | 'files';
const STORES: readonly StoreName[] = ['records', 'meta', 'files'];

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('lucina', 1);
    request.onupgradeneeded = () => {
      for (const name of STORES) request.result.createObjectStore(name);
    };
    request.onsuccess = () => {
      const db = request.result;
      // Phones close the connection of a page that slept for long.
      db.onclose = () => (opening = null);
      db.onversionchange = () => {
        db.close();
        opening = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      opening = null;
      reject(request.error);
    };
  });
  return opening;
}

/** Runs `action` as one step: either all of its writes are stored or none. */
export async function transact<T>(
  names: StoreName | StoreName[],
  mode: IDBTransactionMode,
  action: (transaction: IDBTransaction) => () => T,
): Promise<T> {
  const attempt = async () => {
    const db = await open();
    return new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(names, mode);
      const result = action(transaction);
      transaction.oncomplete = () => resolve(result());
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error('Storage is full'));
    });
  };
  try {
    return await attempt();
  } catch (error) {
    // A connection that died while the page slept: open a new one and try once more.
    if (!(error instanceof DOMException) || !['InvalidStateError', 'UnknownError'].includes(error.name)) throw error;
    opening = null;
    return attempt();
  }
}

/** Asks the browser not to clear our data when space runs low. */
export function keepStorage() {
  void navigator.storage?.persist?.().catch(() => undefined);
}
