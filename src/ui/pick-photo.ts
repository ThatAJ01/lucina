import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';

import { MAX_AVATAR_LENGTH, PHOTO } from '@/domain/avatar';

/** Lets the user pick a photo and returns it as a small square, ready to store in a profile. */
export async function pickAvatarPhoto(): Promise<string | null> {
  const result = await launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1] });
  if (result.canceled) return null;
  const { uri, width, height } = result.assets[0];
  const side = Math.min(width, height);
  const square = { originX: (width - side) / 2, originY: (height - side) / 2, width: side, height: side };
  // Detailed photos compress badly, so go smaller until it fits.
  for (const size of [256, 192, 128]) {
    const image = await ImageManipulator.manipulate(uri).crop(square).resize({ width: size, height: size }).renderAsync();
    const { base64 = '' } = await image.saveAsync({ base64: true, compress: 0.7, format: SaveFormat.JPEG });
    const photo = PHOTO + base64.replace(/^data:[^,]*,/, '');
    if (photo.length <= MAX_AVATAR_LENGTH) return photo;
  }
  return null;
}
