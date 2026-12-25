import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

/** Opens the share sheet with a text file. The website shares or downloads it; see share-file.web.ts. */
export async function shareFile(name: string, content: string, mimeType: string) {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(content);
  await shareAsync(file.uri, { mimeType, ...(mimeType === 'text/calendar' && { UTI: 'com.apple.ical.ics' }) });
}
