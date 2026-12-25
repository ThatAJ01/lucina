import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

import type { FileInfo, FileStore } from './file-store.types';

const root = () => new Directory(Paths.document, 'documents');
const folder = (id: string) => new Directory(root(), id);

/** Keeps the name and its ending, which viewers need, without characters a path cannot hold. */
const safeName = (name: string) => name.replace(/[^\p{L}\p{N}._ -]/gu, '_').replace(/^[. ]+/, '').slice(-120) || 'document';
const fileFor = ({ id, fileName }: FileInfo) => new File(folder(id), safeName(fileName));

/** Files in the app's private folder. The browser uses file-store.web.ts. */
export const fileStore: FileStore = {
  async importFrom(file, sourceUri) {
    folder(file.id).create({ intermediates: true, idempotent: true });
    await new File(sourceUri).copy(fileFor(file));
  },
  sizeOf: async (sourceUri) => new File(sourceUri).size,
  has: async (file) => fileFor(file).exists,
  readText: async (sourceUri) => new File(sourceUri).text(),
  async write(file, bytes) {
    folder(file.id).create({ intermediates: true, idempotent: true });
    await fileFor(file).write(bytes);
  },
  read: async (file) => (await fileFor(file).bytes()).buffer,
  async download(file, url) {
    folder(file.id).create({ intermediates: true, idempotent: true });
    await File.downloadFileAsync(url, fileFor(file));
  },
  async imageUri(file) {
    const stored = fileFor(file);
    return stored.exists ? stored.uri : null;
  },
  async open(file) {
    const stored = fileFor(file);
    if (await stored.canPreview()) await stored.preview();
    else await shareAsync(stored.uri, { mimeType: file.mimeType });
  },
  async remove(id) {
    if (folder(id).exists) folder(id).delete();
  },
  async clear() {
    if (root().exists) root().delete();
  },
};
