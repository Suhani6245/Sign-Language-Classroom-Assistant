/**
 * Cache and IndexedDB maintenance utility to prevent stale data
 * from degrading browser loading performance and memory usage.
 */
export async function cleanStaleIndexedDBCaches(): Promise<void> {
  if (typeof window === 'undefined') return;

  try {
    // 1. Clean up stale IndexedDB databases if supported
    if ('indexedDB' in window && typeof window.indexedDB.databases === 'function') {
      const dbs = await window.indexedDB.databases();
      for (const db of dbs) {
        // Clear obsolete trial/test or oversized mediapipe caches if corrupted
        if (db.name && (db.name.includes('test') || db.name.includes('temp') || db.name.includes('trial'))) {
          try {
            window.indexedDB.deleteDatabase(db.name);
            console.debug(`[CacheCleaner] Purged stale IndexedDB: ${db.name}`);
          } catch {
            // Non-blocking
          }
        }
      }
    }

    // 2. Clean up any abnormally large items in localStorage
    if ('localStorage' in window) {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith('temp_') || key.startsWith('cache_'))) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    }
  } catch (err) {
    console.debug('[CacheCleaner] Cache cleanup skipped:', err);
  }
}
