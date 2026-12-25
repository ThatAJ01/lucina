import { transact } from '../browser-database';
import type { FileInfo, FileStore } from './file-store.types';

function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return transact('files', mode, (transaction) => {
    const request = action(transaction.objectStore('files'));
    return () => request.result;
  });
}

const load = (id: string) => run<Blob | undefined>('readonly', (store) => store.get(id));

async function fetchBlob(url: string, { mimeType }: FileInfo) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return new Blob([await response.arrayBuffer()], { type: mimeType });
}

async function save(file: FileInfo, url: string) {
  const blob = await fetchBlob(url, file);
  await run('readwrite', (store) => store.put(blob, file.id));
}

/** Types a browser only displays. Anything else is downloaded, so that a file can never run as a page. */
const SHOWN = /^(application\/pdf|image\/(jpeg|png|gif|webp|heic))$/;

/** Files in the browser's own database, for the website. */
export const fileStore: FileStore = {
  importFrom: save,
  download: save,
  sizeOf: async (sourceUri) => (await (await fetch(sourceUri)).blob()).size,
  has: async ({ id }) => (await load(id)) !== undefined,
  readText: async (sourceUri) => (await fetch(sourceUri)).text(),
  async write({ id, mimeType }, bytes) {
    await run('readwrite', (store) => store.put(new Blob([bytes], { type: mimeType }), id));
  },
  async read({ id }) {
    const blob = await load(id);
    if (!blob) throw new Error('The file is missing');
    return blob.arrayBuffer();
  },
  async imageUri({ id }) {
    const blob = await load(id);
    return blob ? URL.createObjectURL(blob) : null;
  },
  async open({ id, fileName, mimeType }) {
    const blob = await load(id);
    if (!blob) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    if (SHOWN.test(mimeType)) link.target = '_blank';
    else link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  },
  remove: async (id) => run('readwrite', (store) => store.delete(id)),
  clear: async () => run('readwrite', (store) => store.clear()),
};
