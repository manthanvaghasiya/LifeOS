import { openDB } from 'idb';

const DB_NAME = 'lifeos-snapshots';
const DB_VERSION = 1;
const STORE_NAME = 'snapshots';

let dbPromise = null;

const getDB = () => {
  if (typeof indexedDB === 'undefined') return null;
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      },
    }).catch(() => {
      dbPromise = null;
      return null;
    });
  }
  return dbPromise;
};

const getActiveUserScope = () => {
  try {
    const raw = localStorage.getItem('user');
    if (!raw) return 'anon';
    const user = JSON.parse(raw);
    return user?._id || user?.id || user?.email || 'anon';
  } catch {
    return 'anon';
  }
};

export const readSnapshot = async (name) => {
  try {
    const db = await getDB();
    if (!db) return null;
    const key = `${getActiveUserScope()}:${name}`;
    const record = await db.get(STORE_NAME, key);
    return record?.data ?? null;
  } catch {
    return null;
  }
};

export const writeSnapshot = async (name, data) => {
  try {
    const db = await getDB();
    if (!db) return;
    const key = `${getActiveUserScope()}:${name}`;
    await db.put(STORE_NAME, { key, data, updatedAt: Date.now() });
  } catch {
    // Ignore storage quota or private-mode errors
  }
};

export const clearSnapshots = async () => {
  try {
    const db = await getDB();
    if (!db) return;
    await db.clear(STORE_NAME);
  } catch {
    // Ignore
  }
};
