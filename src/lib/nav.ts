import { router } from 'expo-router';

// On web, a refreshed or shared link has no history to go back to.
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
