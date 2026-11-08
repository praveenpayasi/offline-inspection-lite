import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SavedResult } from './types';

export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  getAllKeys(): Promise<readonly string[]>;
}

// All app data lives under this prefix so reset never touches other data.
export const KEY_PREFIX = 'oil:v1:result:';
const keyFor = (jobId: string) => `${KEY_PREFIX}${jobId}`;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Turns an untrusted parsed value into a SavedResult, or null when any field is
 * unusable. Storage is a trust boundary: a half-written, downgraded or hand-edited
 * record must read back as "not started" rather than reach a screen that assumes
 * the shape. Returns a freshly built object, so no unchecked field survives.
 */
export function parseSavedResult(value: unknown, jobId: string): SavedResult | null {
  if (!isPlainObject(value)) return null;
  if (value.jobId !== jobId) return null;

  const { note, status, savedAt, answers } = value;
  if (typeof note !== 'string') return null;
  if (status !== 'Passed' && status !== 'Needs attention') return null;
  if (typeof savedAt !== 'string' || Number.isNaN(new Date(savedAt).getTime())) return null;
  if (!isPlainObject(answers)) return null;

  const checked: Record<string, boolean> = {};
  for (const [questionId, answer] of Object.entries(answers)) {
    if (typeof answer !== 'boolean') return null;
    if (questionId === '__proto__') continue; // never write through to the prototype
    checked[questionId] = answer;
  }

  return { jobId, answers: checked, note, status, savedAt };
}

export function createResultRepository(store: KeyValueStore = AsyncStorage) {
  // Serialises writes per job so rapid repeated saves cannot interleave.
  const queues = new Map<string, Promise<unknown>>();

  function enqueue<T>(jobId: string, task: () => Promise<T>): Promise<T> {
    const prev = queues.get(jobId) ?? Promise.resolve();
    const next = prev.catch(() => undefined).then(task);
    queues.set(jobId, next);
    return next;
  }

  return {
    // One key per job: the latest result replaces the previous one, no duplicates.
    // A rejected setItem leaves the old value in place.
    save(result: SavedResult): Promise<void> {
      return enqueue(result.jobId, () => store.setItem(keyFor(result.jobId), JSON.stringify(result)));
    },
    async load(jobId: string): Promise<SavedResult | null> {
      const raw = await store.getItem(keyFor(jobId));
      if (!raw) return null;
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        return null;
      }
      return parseSavedResult(parsed, jobId);
    },
    async loadAll(jobIds: string[]): Promise<Record<string, SavedResult>> {
      const out: Record<string, SavedResult> = {};
      for (const id of jobIds) {
        const r = await this.load(id);
        if (r) out[id] = r;
      }
      return out;
    },
    // Rejects on the first failed removal so the caller can show a retryable error.
    // Keys removed before the failure stay removed; a retry finishes the job.
    async resetDemoData(): Promise<void> {
      const keys = (await store.getAllKeys()).filter((k) => k.startsWith(KEY_PREFIX));
      for (const k of keys) await store.removeItem(k);
    },
  };
}

export type ResultRepository = ReturnType<typeof createResultRepository>;
