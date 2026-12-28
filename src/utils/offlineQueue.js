import { openDB } from 'idb';
import axios from 'axios';

const DB_NAME = 'lifeos-offline';
const DB_VERSION = 1;
const QUEUE_STORE = 'sync_queue';
const META_STORE = 'meta';

export const SYNC_EVENT = 'lifeos-sync-change';
export const SYNC_DONE_EVENT = 'lifeos-data-synced';
const TOAST_EVENT = 'lifeos-toast-event';

const MAX_RETRIES = 5;

let dbPromise = null;
let flushing = false;
let initialized = false;
let retryTimer = null;

const getDB = () => {
  if (typeof indexedDB === 'undefined') return null;
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(QUEUE_STORE)) {
          const store = db.createObjectStore(QUEUE_STORE, { keyPath: 'id', autoIncrement: true });
          store.createIndex('status', 'status');
          store.createIndex('createdAt', 'createdAt');
        }
        if (!db.objectStoreNames.contains(META_STORE)) {
          db.createObjectStore(META_STORE, { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
};

const emitToast = (message, type = 'info') => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: { message, type } }));
};

const emitSyncState = async () => {
  if (typeof window === 'undefined') return;
  const summary = await getQueueSummary();
  window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: summary }));
};

export const requestPersistentStorage = async () => {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
    const already = await navigator.storage.persisted?.();
    if (already) return true;
    const granted = await navigator.storage.persist();
    const db = await getDB();
    if (db) {
      await db.put(META_STORE, { key: 'storagePersisted', value: granted, updatedAt: Date.now() });
    }
    return granted;
  } catch {
    return false;
  }
};

// Whitelist of safe, repeatable LifeOS write mutations eligible for offline optimistic queuing
export const isQueueableRequest = (config) => {
  if (!config || config.headers?.['X-Offline-Replay']) return false;
  const method = (config.method || 'get').toLowerCase();
  if (!['post', 'put', 'patch'].includes(method)) return false;

  const url = (config.url || '').split('?')[0];
  if (
    url.startsWith('/auth') ||
    url.startsWith('/ai') ||
    url.startsWith('/users/restore') ||
    url.startsWith('/users/profile')
  ) {
    return false;
  }

  return (
    (method === 'post' && ['/transactions', '/tasks', '/notes', '/goals', '/habits'].includes(url)) ||
    (method === 'put' && /^\/(habits|tasks|goals|routines)\/[^/]+\/(toggle|log)$/.test(url)) ||
    (method === 'post' && /^\/khata\/[^/]+\/entries$/.test(url))
  );
};

export const buildQueueLabel = (method, url, data) => {
  const cleanUrl = (url || '').split('?')[0];
  if (cleanUrl === '/transactions') return `Transaction: ${data?.title || 'Expense'}`;
  if (cleanUrl === '/tasks') return `Task: ${data?.title || 'New task'}`;
  if (cleanUrl === '/notes') return `Note: ${data?.title || 'New note'}`;
  if (/^\/habits\/[^/]+\/(toggle|log)$/.test(cleanUrl)) return 'Habit check-in';
  if (/^\/tasks\/[^/]+\/toggle$/.test(cleanUrl)) return 'Task toggle';
  if (/^\/routines\/[^/]+\/toggle$/.test(cleanUrl)) return 'Routine check-in';
  return `${method.toUpperCase()} ${cleanUrl}`;
};

export const enqueueMutation = async ({ method, url, data, baseURL }) => {
  const db = await getDB();
  if (!db) throw new Error('IndexedDB unavailable');

  const tempId = `offline-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const item = {
    method: (method || 'post').toLowerCase(),
    url,
    baseURL,
    data: data ? JSON.parse(JSON.stringify(data)) : null,
    label: buildQueueLabel(method || 'post', url, data),
    tempId,
    status: 'pending',
    retries: 0,
    lastError: '',
    createdAt: Date.now(),
  };

  const id = await db.add(QUEUE_STORE, item);
  await emitSyncState();
  return { ...item, id };
};

export const getQueueItems = async () => {
  const db = await getDB();
  if (!db) return [];
  return db.getAllFromIndex(QUEUE_STORE, 'createdAt');
};

export const getQueueSummary = async () => {
  const items = await getQueueItems();
  const pending = items.filter((i) => i.status === 'pending' || i.status === 'syncing').length;
  const failed = items.filter((i) => i.status === 'failed').length;
  return {
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    syncing: flushing,
    pending,
    failed,
    total: items.length,
    items,
  };
};

export const removeQueueItem = async (id) => {
  const db = await getDB();
  if (!db) return;
  await db.delete(QUEUE_STORE, id);
  await emitSyncState();
};

export const retryFailedItems = async () => {
  const db = await getDB();
  if (!db) return;
  const items = await db.getAll(QUEUE_STORE);
  const tx = db.transaction(QUEUE_STORE, 'readwrite');
  for (const item of items) {
    if (item.status === 'failed') {
      item.status = 'pending';
      item.retries = 0;
      item.lastError = '';
      await tx.store.put(item);
    }
  }
  await tx.done;
  await emitSyncState();
  return flushOfflineQueue();
};

export const clearFailedItems = async () => {
  const db = await getDB();
  if (!db) return;
  const items = await db.getAll(QUEUE_STORE);
  const tx = db.transaction(QUEUE_STORE, 'readwrite');
  for (const item of items) {
    if (item.status === 'failed') {
      await tx.store.delete(item.id);
    }
  }
  await tx.done;
  await emitSyncState();
};

export const flushOfflineQueue = async (fallbackBaseURL = '/api') => {
  if (flushing) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    await emitSyncState();
    return;
  }

  const db = await getDB();
  if (!db) return;

  const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null;
  if (!token) return;

  const allItems = await db.getAllFromIndex(QUEUE_STORE, 'createdAt');
  const pendingItems = allItems.filter((i) => i.status === 'pending' || i.status === 'syncing');
  if (pendingItems.length === 0) return;

  flushing = true;
  await emitSyncState();

  let syncedCount = 0;
  let failedCount = 0;

  try {
    for (const item of pendingItems) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) break;

      item.status = 'syncing';
      await db.put(QUEUE_STORE, item);

      try {
        await axios.request({
          method: item.method,
          baseURL: item.baseURL || fallbackBaseURL,
          url: item.url,
          data: item.data,
          timeout: 15000,
          headers: {
            Authorization: `Bearer ${token}`,
            'X-Offline-Replay': '1',
          },
        });

        await db.delete(QUEUE_STORE, item.id);
        syncedCount += 1;
      } catch (err) {
        const status = err.response?.status;
        // Permanent 4xx client error (except 401/408/429) -> mark failed so queue isn't blocked
        if (status && status >= 400 && status < 500 && ![401, 408, 429].includes(status)) {
          item.status = 'failed';
          item.lastError = err.response?.data?.message || `HTTP ${status}`;
          await db.put(QUEUE_STORE, item);
          failedCount += 1;
        } else {
          // Transient error / network drop -> retry later
          item.retries = (item.retries || 0) + 1;
          item.status = item.retries >= MAX_RETRIES ? 'failed' : 'pending';
          item.lastError = err.response?.data?.message || err.message || 'Network error';
          await db.put(QUEUE_STORE, item);
          if (!err.response) break;
        }
      }
    }

    if (syncedCount > 0) {
      await db.put(META_STORE, { key: 'lastSyncedAt', value: Date.now() });
      emitToast(`Synced ${syncedCount} offline ${syncedCount === 1 ? 'change' : 'changes'}!`, 'success');
      window.dispatchEvent(new CustomEvent(SYNC_DONE_EVENT, { detail: { syncedCount } }));
    }
    if (failedCount > 0) {
      emitToast(`${failedCount} queued ${failedCount === 1 ? 'item' : 'items'} failed to sync.`, 'warning');
    }
  } finally {
    flushing = false;
    await emitSyncState();
  }
};

export const initOfflineSync = (baseURL = '/api') => {
  if (typeof window === 'undefined' || initialized) return;
  initialized = true;

  requestPersistentStorage();
  emitSyncState();

  const handleOnline = () => {
    emitSyncState();
    flushOfflineQueue(baseURL);
  };
  const handleOffline = () => emitSyncState();
  const handleVisibility = () => {
    if (document.visibilityState === 'visible' && navigator.onLine) {
      flushOfflineQueue(baseURL);
    }
  };

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  document.addEventListener('visibilitychange', handleVisibility);

  // Attempt an initial flush shortly after boot if anything remained queued
  if (navigator.onLine) {
    setTimeout(() => flushOfflineQueue(baseURL), 1500);
  }

  retryTimer = setInterval(() => {
    if (navigator.onLine) {
      flushOfflineQueue(baseURL);
    }
  }, 30000);

  return () => {
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    document.removeEventListener('visibilitychange', handleVisibility);
    if (retryTimer) clearInterval(retryTimer);
    initialized = false;
  };
};
