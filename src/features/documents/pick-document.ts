import { getDocumentAsync } from 'expo-document-picker';
import { launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync } from 'expo-image-picker';

import { t } from '@/i18n';

/** A picked file that is not saved yet. */
export interface PickedFile {
  uri: string;
  name: string;
  mimeType: string;
}

export async function pickFile(): Promise<PickedFile | null> {
  const result = await getDocumentAsync({ copyToCacheDirectory: true });
  if (result.canceled) return null;
  const { uri, name, mimeType } = result.assets[0];
  return { uri, name, mimeType: mimeType ?? 'application/octet-stream' };
}

export async function pickPhoto(source: 'camera' | 'library'): Promise<PickedFile | null> {
  if (source === 'camera' && !(await requestCameraPermissionsAsync()).granted) {
    throw new Error(t('Camera access is off. You can allow it for Lucina in your phone settings.'));
  }
  const options = { mediaTypes: ['images' as const], quality: 0.8 };
  const result = await (source === 'camera' ? launchCameraAsync(options) : launchImageLibraryAsync(options));
  if (result.canceled) return null;
  const { uri, fileName, mimeType = 'image/jpeg' } = result.assets[0];
  return { uri, name: fileName ?? `photo.${mimeType.split('/')[1]}`, mimeType };
}
