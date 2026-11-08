import type { KeyValueStore } from '../src/storage';

export function memoryStore(): KeyValueStore & {
  data: Map<string, string>;
  failWrites: boolean;
  failRemovals: boolean;
} {
  const data = new Map<string, string>();
  const s = {
    data,
    failWrites: false,
    failRemovals: false,
    async getItem(k: string) {
      return data.has(k) ? (data.get(k) as string) : null;
    },
    async setItem(k: string, v: string) {
      if (s.failWrites) throw new Error('disk full');
      data.set(k, v);
    },
    async removeItem(k: string) {
      if (s.failRemovals) throw new Error('remove failed');
      data.delete(k);
    },
    async getAllKeys() {
      return Array.from(data.keys());
    },
  };
  return s;
}
