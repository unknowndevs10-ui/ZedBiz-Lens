const DB_NAME = 'zedbiz-lens-offline-v1';
const STORE_NAME = 'pending-entry-drafts';

function openQueue() {
  if (!globalThis.indexedDB) return Promise.reject(new Error('Offline draft storage is unavailable in this browser.'));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        store.createIndex('userId', 'userId', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open offline draft storage.'));
    request.onblocked = () => reject(new Error('Offline draft storage is busy in another tab. Close the other ZedBiz tab and retry.'));
  });
}

export async function queueEntryDrafts(userId, rows) {
  if (!userId || !rows.length) return;
  const db = await openQueue();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      rows.forEach((row) => store.put({ key: `${userId}:${row.id}`, userId, row, queuedAt: Date.now() }));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error('Could not save drafts on this device.'));
      tx.onabort = () => reject(tx.error || new Error('Could not save drafts on this device.'));
    });
  } finally {
    db.close();
  }
}

export async function getQueuedEntryDrafts(userId) {
  if (!userId) return [];
  const db = await openQueue();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).index('userId').getAll(userId);
      request.onsuccess = () => resolve((request.result || []).map((item) => ({ ...item.row, localOnly: true, syncState: 'waiting' })));
      request.onerror = () => reject(request.error || new Error('Could not read offline drafts.'));
    });
  } finally {
    db.close();
  }
}

export async function removeQueuedEntryDrafts(userId, rowIds) {
  if (!userId || !rowIds.length) return;
  const db = await openQueue();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      rowIds.forEach((id) => store.delete(`${userId}:${id}`));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error('Could not clear synced drafts.'));
      tx.onabort = () => reject(tx.error || new Error('Could not clear synced drafts.'));
    });
  } finally {
    db.close();
  }
}

export function isConnectivityFailure(error) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  if (error instanceof TypeError) return true;
  const message = String(error?.message || '').toLowerCase();
  return /failed to fetch|networkerror|network request failed|load failed|connection (?:was )?lost|internet (?:is )?disconnected/.test(message);
}

