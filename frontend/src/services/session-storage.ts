import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
const KEY = 'safar.auth.session.v1';
// Web uses sessionStorage so credentials do not outlive the browser session.
export const sessionStorageAdapter = {
  get: () => Platform.OS === 'web' ? Promise.resolve(typeof window === 'undefined' ? null : window.sessionStorage.getItem(KEY)) : SecureStore.getItemAsync(KEY),
  set: async (value: string) => {
    if (Platform.OS === 'web') window.sessionStorage.setItem(KEY, value);
    else await SecureStore.setItemAsync(KEY, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  },
  remove: async () => {
    if (Platform.OS === 'web') { if (typeof window !== 'undefined') window.sessionStorage.removeItem(KEY); }
    else await SecureStore.deleteItemAsync(KEY);
  },
};
