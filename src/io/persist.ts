export interface Store {
  /** False when browser storage is unavailable and values only live in memory. */
  available: boolean;
  get<T>(key: string): Promise<T | undefined>;
  /** Resolves false if the value could not be saved (e.g. storage full). */
  set(key: string, value: unknown): Promise<boolean>;
  del(key: string): Promise<void>;
}

export const KEYS = { setup: 'setup', session: 'session', prefs: 'prefs' } as const;

const DB = 'hgs';
const STORE = 'kv';

function memoryStore(): Store {
  const m = new Map<string, unknown>();
  return {
    available: false,
    get: async <T>(k: string) => structuredClone(m.get(k)) as T | undefined,
    set: async (k, v) => { m.set(k, structuredClone(v)); return true; },
    del: async k => { m.delete(k); },
  };
}

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
    open.onblocked = () => reject(new Error('blocked'));
  });
}

/** Opens browser storage, falling back to memory if it's unavailable or doesn't answer within `timeoutMs`. */
export async function openStore(timeoutMs = 2000): Promise<Store> {
  let db: IDBDatabase;
  try {
    if (typeof indexedDB === 'undefined') return memoryStore();
    db = await Promise.race([
      openDb(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs)),
    ]);
  } catch {
    return memoryStore();
  }
  const tx = (mode: IDBTransactionMode) => db.transaction(STORE, mode).objectStore(STORE);
  return {
    available: true,
    async get<T>(key: string) {
      try {
        return (await req(tx('readonly').get(key))) as T | undefined;
      } catch {
        return undefined;
      }
    },
    async set(key, value) {
      try {
        const t = db.transaction(STORE, 'readwrite');
        t.objectStore(STORE).put(value, key);
        await new Promise<void>((resolve, reject) => {
          t.oncomplete = () => resolve();
          t.onerror = () => reject(t.error);
          t.onabort = () => reject(t.error);
        });
        return true;
      } catch {
        return false;
      }
    },
    async del(key) {
      try {
        await req(tx('readwrite').delete(key));
      } catch {
        /* ignore */
      }
    },
  };
}
