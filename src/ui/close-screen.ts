import { router } from 'expo-router';

/** Goes back, or home when the screen was opened directly by a link or a page reload. */
export function closeScreen() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
