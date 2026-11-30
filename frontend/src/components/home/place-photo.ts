import { Platform } from 'react-native';
import { DESTINATION_IMAGES } from '@/constants/destination-images';
import type { PlacePhoto } from '@/utils/home-data';

// Wikimedia asks apps to say who is asking. A browser sends its own name and does not allow another.
const headers = Platform.OS === 'web' ? undefined : { 'User-Agent': 'kerala-places-app/1.0' };

/** The picture for a place: the one shipped with the app if there is one, otherwise its Wikimedia photo. */
export function placePhoto(id: string | null, remote?: PlacePhoto) {
  const bundled = id ? DESTINATION_IMAGES[id] : undefined;
  // Bundled assets are numeric module ids, which expo-image accepts.
  if (bundled) return { ...bundled, source: bundled.source as number };
  return remote ? { ...remote, title: '', source: { uri: remote.url, headers } } : undefined;
}
