import AsyncStorage from '@react-native-async-storage/async-storage';

import { sample } from './sample';
import type { StorageDriver } from './types';

/** Device-local persistence (localStorage on web, native storage on iOS/Android). */
export const asyncStorageDriver: StorageDriver = {
  // TEST BUILD ONLY: made-up data, kept once it has been read.
  getItem: async (key) => {
    const saved = await AsyncStorage.getItem(key);
    if (saved != null) return saved;
    const made = sample(key);
    if (made != null) await AsyncStorage.setItem(key, made);
    return made;
  },
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeItem: (key) => AsyncStorage.removeItem(key),
  getAllKeys: () => AsyncStorage.getAllKeys(),
};
