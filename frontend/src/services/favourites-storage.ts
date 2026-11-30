import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';

// Saved places stay on this device, kept apart for each account.
const safeName = (owner: string) => `favourites-${owner.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;

export const favouritesStorage = {
  async get(owner: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      return typeof window === 'undefined' ? null : window.localStorage.getItem(safeName(owner));
    }
    const file = new File(Paths.document, safeName(owner));
    return file.exists ? file.text() : null;
  },
  async set(owner: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      window.localStorage.setItem(safeName(owner), value);
      return;
    }
    const file = new File(Paths.document, safeName(owner));
    if (!file.exists) file.create();
    await file.write(value);
  },
};
