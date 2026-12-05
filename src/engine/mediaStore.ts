/**
 * IndexedDB + in-memory cache for large binary/DataURL media assets:
 * custom course music, race fanfares, results jingles, results music loops,
 * baseplate photos, skybox PNGs, custom PFPs, and Time Trial ghost replays.
 * Prevents localStorage 5MB QuotaExceededError from silently dropping course audio/images!
 */

const DB_NAME = 'apexkart_media_v1';
const STORE_NAME = 'blobs';
const memoryCache = new Map<string, string>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
        try {
            const req = indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = () => {
                const db = req.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME);
                }
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(null);
        } catch {
            resolve(null);
        }
    });
    return dbPromise;
}

export function getMediaSync(key: string | undefined): string | undefined {
    if (!key) return undefined;
    return memoryCache.get(key);
}

export async function putMedia(key: string, value: string): Promise<void> {
    memoryCache.set(key, value);
    const db = await openDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
        try {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).put(value, key);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
        } catch {
            resolve();
        }
    });
}

export async function deleteMedia(key: string): Promise<void> {
    memoryCache.delete(key);
    const db = await openDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
        try {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).delete(key);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
        } catch {
            resolve();
        }
    });
}

export async function hydrateAllMedia(): Promise<Map<string, string>> {
    const db = await openDb();
    if (!db) return memoryCache;
    await new Promise<void>((resolve) => {
        try {
            const tx = db.transaction(STORE_NAME, 'readonly');
            const store = tx.objectStore(STORE_NAME);
            const req = store.openCursor();
            req.onsuccess = () => {
                const cursor = req.result;
                if (cursor) {
                    if (typeof cursor.key === 'string' && typeof cursor.value === 'string') {
                        memoryCache.set(cursor.key, cursor.value);
                    }
                    cursor.continue();
                } else {
                    resolve();
                }
            };
            req.onerror = () => resolve();
        } catch {
            resolve();
        }
    });
    return memoryCache;
}
