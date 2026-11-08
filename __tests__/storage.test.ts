import { createResultRepository, KEY_PREFIX } from '../src/storage';
import type { SavedResult } from '../src/types';
import { memoryStore } from './helpers';

// Real timestamps: load() rejects a record whose savedAt is not a parseable date.
const T1 = '2026-01-01T09:00:00.000Z';
const T2 = '2026-01-01T10:00:00.000Z';

const mk = (jobId: string, status: SavedResult['status'], savedAt = T1): SavedResult => ({
  jobId,
  answers: { q: status === 'Passed' },
  note: '',
  status,
  savedAt,
});

describe('result repository', () => {
  it('saves and reloads (reopen) with a new repository on the same store', async () => {
    const store = memoryStore();
    await createResultRepository(store).save(mk('j1', 'Passed'));
    expect(await createResultRepository(store).load('j1')).toMatchObject({ status: 'Passed' });
  });
  it('isolates jobs', async () => {
    const repo = createResultRepository(memoryStore());
    await repo.save(mk('j1', 'Passed'));
    await repo.save(mk('j2', 'Needs attention'));
    expect((await repo.load('j1'))?.status).toBe('Passed');
    expect((await repo.load('j2'))?.status).toBe('Needs attention');
  });
  it('rapid repeated saves keep one record, latest wins', async () => {
    const store = memoryStore();
    const repo = createResultRepository(store);
    await Promise.all([repo.save(mk('j1', 'Passed', T1)), repo.save(mk('j1', 'Needs attention', T2))]);
    expect(store.data.size).toBe(1);
    expect((await repo.load('j1'))?.savedAt).toBe(T2);
  });
  it('failed write keeps prior result; retry succeeds', async () => {
    const store = memoryStore();
    const repo = createResultRepository(store);
    await repo.save(mk('j1', 'Passed'));
    store.failWrites = true;
    await expect(repo.save(mk('j1', 'Needs attention'))).rejects.toThrow();
    expect((await repo.load('j1'))?.status).toBe('Passed');
    store.failWrites = false;
    await repo.save(mk('j1', 'Needs attention'));
    expect((await repo.load('j1'))?.status).toBe('Needs attention');
  });
  it('reset only removes app keys', async () => {
    const store = memoryStore();
    store.data.set('other:key', 'keep');
    const repo = createResultRepository(store);
    await repo.save(mk('j1', 'Passed'));
    await repo.resetDemoData();
    expect(await repo.load('j1')).toBeNull();
    expect(store.data.get('other:key')).toBe('keep');
  });

  it('propagates a failed removal so the caller can retry', async () => {
    const store = memoryStore();
    const repo = createResultRepository(store);
    await repo.save(mk('j1', 'Passed'));
    store.failRemovals = true;
    await expect(repo.resetDemoData()).rejects.toThrow();
    expect((await repo.load('j1'))?.status).toBe('Passed');
    store.failRemovals = false;
    await repo.resetDemoData();
    expect(await repo.load('j1')).toBeNull();
  });
});

describe('malformed saved records', () => {
  const key = `${KEY_PREFIX}j1`;
  const good = mk('j1', 'Needs attention');

  // Each entry is a record that a partial write, an older build or manual editing
  // could leave behind. None of them may reach a screen.
  const invalid: Record<string, string> = {
    'not json': '{oops',
    'json null': 'null',
    'json array': '[]',
    'wrong jobId': JSON.stringify({ ...good, jobId: 'j2' }),
    'missing answers': JSON.stringify({ ...good, answers: undefined }),
    'answers not an object': JSON.stringify({ ...good, answers: 'yes' }),
    'answers is an array': JSON.stringify({ ...good, answers: [true] }),
    'non-boolean answer': JSON.stringify({ ...good, answers: { q: 'true' } }),
    'null answer': JSON.stringify({ ...good, answers: { q: null } }),
    'unknown status': JSON.stringify({ ...good, status: 'Done' }),
    'missing status': JSON.stringify({ ...good, status: undefined }),
    'non-string note': JSON.stringify({ ...good, note: 42 }),
    'missing note': JSON.stringify({ ...good, note: undefined }),
    'unparseable savedAt': JSON.stringify({ ...good, savedAt: 'yesterday' }),
    'missing savedAt': JSON.stringify({ ...good, savedAt: undefined }),
  };

  it.each(Object.entries(invalid))('%s loads as null (not started)', async (_label, raw) => {
    const store = memoryStore();
    store.data.set(key, raw);
    await expect(createResultRepository(store).load('j1')).resolves.toBeNull();
  });

  it('keeps a valid record and drops nothing from it', async () => {
    const store = memoryStore();
    store.data.set(key, JSON.stringify(good));
    expect(await createResultRepository(store).load('j1')).toEqual(good);
  });

  it('a __proto__ answer key is never copied onto the result', async () => {
    const store = memoryStore();
    // Built as raw JSON on purpose: `{ __proto__: x }` in an object literal is the
    // prototype setter, so JSON.stringify would never emit the key.
    store.data.set(
      key,
      `{"jobId":"j1","answers":{"q":true,"__proto__":true},"note":"","status":"Needs attention","savedAt":"${T1}"}`,
    );
    const loaded = await createResultRepository(store).load('j1');
    expect(loaded?.answers).toEqual({ q: true });
    expect(Object.prototype.hasOwnProperty.call(loaded?.answers ?? {}, '__proto__')).toBe(false);
  });
});
