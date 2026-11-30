import 'fake-indexeddb/auto';
import { test, expect, vi, afterEach } from 'vitest';
import { openStore, KEYS } from '../src/io/persist';

afterEach(() => vi.restoreAllMocks());

test('set/get/del round-trip', async () => {
  const store = await openStore();
  expect(store.available).toBe(true);
  expect(await store.set(KEYS.setup, { a: 1, nested: [1, 2] })).toBe(true);
  expect(await store.get(KEYS.setup)).toEqual({ a: 1, nested: [1, 2] });
  await store.del(KEYS.setup);
  expect(await store.get(KEYS.setup)).toBeUndefined();
});

test('values survive reopening the store', async () => {
  const a = await openStore();
  await a.set(KEYS.session, { cursor: 3 });
  const b = await openStore();
  expect(await b.get(KEYS.session)).toEqual({ cursor: 3 });
});

test('falls back to memory when indexedDB throws', async () => {
  vi.spyOn(globalThis.indexedDB, 'open').mockImplementation(() => { throw new Error('SecurityError'); });
  const store = await openStore();
  expect(store.available).toBe(false);
  expect(await store.set('x', 5)).toBe(true);
  expect(await store.get('x')).toBe(5);
});

test('falls back to memory when indexedDB is missing', async () => {
  const original = globalThis.indexedDB;
  // @ts-expect-error simulate a browser without IndexedDB
  delete globalThis.indexedDB;
  try {
    const store = await openStore();
    expect(store.available).toBe(false);
  } finally {
    globalThis.indexedDB = original;
  }
});

test('falls back to memory when indexedDB never answers', async () => {
  vi.spyOn(globalThis.indexedDB, 'open').mockImplementation(() => ({}) as IDBOpenDBRequest);
  const store = await openStore(50);
  expect(store.available).toBe(false);
});
