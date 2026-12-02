/** In-memory AsyncStorage mock with failure injection for tests. */
export const memoryStore = new Map<string, string>();
export const failures = { setItem: false, getItem: false };

const mock = {
  getItem: jest.fn(async (key: string) => {
    if (failures.getItem) throw new Error('read failed');
    return memoryStore.has(key) ? (memoryStore.get(key) as string) : null;
  }),
  setItem: jest.fn(async (key: string, value: string) => {
    if (failures.setItem) throw new Error('disk full');
    memoryStore.set(key, value);
  }),
  removeItem: jest.fn(async (key: string) => {
    memoryStore.delete(key);
  }),
  multiRemove: jest.fn(async (keys: string[]) => {
    keys.forEach((k) => memoryStore.delete(k));
  }),
  clear: jest.fn(async () => {
    memoryStore.clear();
  }),
};

export function resetMockStorage(): void {
  memoryStore.clear();
  failures.setItem = false;
  failures.getItem = false;
}

export default mock;
