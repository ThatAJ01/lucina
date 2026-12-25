import { Share } from 'react-native';

/** Opens the system share sheet. Resolves to a message to show, if any. */
export async function shareText(message: string): Promise<string | null> {
  await Share.share({ message });
  return null;
}
