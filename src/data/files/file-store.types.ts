import type { ChildDocument } from '@/domain/types';

export type FileInfo = Pick<ChildDocument, 'id' | 'fileName' | 'mimeType'>;

/** Imported files on this device, one per document. */
export interface FileStore {
  /** Copies a picked file, so it stays when the original is deleted. */
  importFrom(file: FileInfo, sourceUri: string): Promise<void>;
  /** In bytes, of a picked file that is not imported yet. */
  sizeOf(sourceUri: string): Promise<number>;
  has(file: FileInfo): Promise<boolean>;
  /** The text of a picked file that is not imported. */
  readText(sourceUri: string): Promise<string>;
  write(file: FileInfo, bytes: Uint8Array<ArrayBuffer>): Promise<void>;
  read(file: FileInfo): Promise<ArrayBuffer>;
  download(file: FileInfo, url: string): Promise<void>;
  /** An address the Image component can show, or null when the file is not here. */
  imageUri(file: FileInfo): Promise<string | null>;
  /** Shows the file with the viewer of the phone. */
  open(file: FileInfo): Promise<void>;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
}
