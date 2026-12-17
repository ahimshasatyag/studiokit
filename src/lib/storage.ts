import AsyncStorage from "@react-native-async-storage/async-storage";

// Storage wrapper compatible with Expo Go and development builds.
// Swap to react-native-mmkv in custom native dev builds if desired.
export const localStorage = {
  async getJson<T>(key: string): Promise<T | null> {
    try {
      const raw = await AsyncStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },
  async setJson<T>(key: string, value: T): Promise<void> {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Non-fatal cache write failure
    }
  },
  async remove(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      // Non-fatal cache removal failure
    }
  },
};
