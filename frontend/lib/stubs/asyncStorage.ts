const memoryStore = new Map<string, string | null>();

const AsyncStorage = {
  getItem: async (key: string) => {
    return memoryStore.has(key) ? (memoryStore.get(key) as string | null) : null;
  },
  setItem: async (key: string, value: string) => {
    memoryStore.set(key, value);
  },
  removeItem: async (key: string) => {
    memoryStore.delete(key);
  },
  clear: async () => {
    memoryStore.clear();
  }
};

export default AsyncStorage;
