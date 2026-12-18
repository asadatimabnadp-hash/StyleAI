const DB_NAME = "styleai_tryon_cache_db";
const STORE_NAME = "renders";
const DB_VERSION = 1;

interface StoredRenderRecord {
  key: string;
  dataUrl: string;
  expiresAt: number;
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "key" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

export async function putCachedImageToIdb(
  key: string,
  dataUrl: string,
  ttlMs = FOURTEEN_DAYS_MS
): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;

  const expiresAt = Date.now() + ttlMs;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put({ key, dataUrl, expiresAt } satisfies StoredRenderRecord);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getAllCachedImagesFromIdb(): Promise<Record<string, string>> {
  const db = await openCacheDb();
  if (!db) return {};

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const now = Date.now();
        const records = (req.result as StoredRenderRecord[]) ?? [];
        const validMap: Record<string, string> = {};
        for (const rec of records) {
          if (rec.expiresAt > now) {
            validMap[rec.key] = rec.dataUrl;
          } else {
            store.delete(rec.key);
          }
        }
        resolve(validMap);
      };
      req.onerror = () => resolve({});
    } catch {
      resolve({});
    }
  });
}

export async function clearIdbImageCache(): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
