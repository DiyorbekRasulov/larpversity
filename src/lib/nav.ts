import { router, type Href } from 'expo-router';

// On web, a refreshed or shared link has no history to go back to.
export function goBackOr(fallback: Href) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

export function goBack() {
  goBackOr('/');
}
