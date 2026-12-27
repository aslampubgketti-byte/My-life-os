/**
 * Dedicated IndexedDB binary & cache store for Media Center.
 * Keeps large local video, music, subtitle, and offline Quran audio blobs
 * strictly on-device and completely separate from AppDataState JSON sync.
 */

const MEDIA_DB_NAME = 'my_life_os_media_files';
const MEDIA_DB_VERSION = 2;
const BLOB_STORE = 'blobs';
const QURAN_CACHE_STORE = 'quran_cache';
const QURAN_DOWNLOADS_STORE = 'quran_downloads';
const QURAN_CHUNKS_STORE = 'quran_download_chunks';

export interface StoredMediaBlob {
  id: string;
  kind: 'video' | 'music' | 'subtitle' | 'quran_audio' | 'quran_chapter';
  name: string;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
  savedAt: string;
}

export type QuranDownloadStatus =
  | 'downloading'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface QuranDownloadMeta {
  id: string; // `${reciter}:${surahNumber}`
  surahNumber: number;
  reciter: string;
  translation: string;
  surahNameEn: string;
  surahNameAr: string;
  ayahCount: number;
  mode: 'chapter' | 'per_ayah';
  status: QuranDownloadStatus;
  audioUrl?: string;
  totalBytes: number;
  downloadedBytes: number;
  completedAyahs: number;
  totalAyahs: number;
  hasTimings: boolean;
  timingSource: string | null;
  durationSec: number;
  mimeType: string;
  fileVerified: boolean;
  errorMsg?: string | null;
  savedAt: string;
  updatedAt: string;
}

export interface QuranDownloadChunk {
  id: string; // `${downloadId}:${seq}`
  downloadId: string;
  seq: number;
  data: Blob;
}

export interface StorageEstimateInfo {
  usageBytes: number;
  quotaBytes: number;
  supported: boolean;
  persisted?: boolean;
}

function openMediaDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }
    const req = indexedDB.open(MEDIA_DB_NAME, MEDIA_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(BLOB_STORE)) {
        db.createObjectStore(BLOB_STORE, {keyPath: 'id'});
      }
      if (!db.objectStoreNames.contains(QURAN_CACHE_STORE)) {
        db.createObjectStore(QURAN_CACHE_STORE, {keyPath: 'key'});
      }
      if (!db.objectStoreNames.contains(QURAN_DOWNLOADS_STORE)) {
        db.createObjectStore(QURAN_DOWNLOADS_STORE, {keyPath: 'id'});
      }
      if (!db.objectStoreNames.contains(QURAN_CHUNKS_STORE)) {
        const chunkStore = db.createObjectStore(QURAN_CHUNKS_STORE, {keyPath: 'id'});
        chunkStore.createIndex('by_download', 'downloadId', {unique: false});
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
      };
      resolve(db);
    };
    req.onblocked = () => reject(new Error('Ilova xotirasi boshqa oyna tomonidan band. Sahifani yangilang.'));
    req.onerror = () => reject(req.error ?? new Error('Failed to open media database'));
  });
}

export async function saveMediaBlob(record: StoredMediaBlob): Promise<void> {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE, 'readwrite');
    tx.objectStore(BLOB_STORE).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to save media locally'));
    };
  });
}

export async function getMediaBlob(id: string): Promise<StoredMediaBlob | null> {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE, 'readonly');
    const req = tx.objectStore(BLOB_STORE).get(id);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as StoredMediaBlob | undefined) ?? null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Failed to read media blob'));
    };
  });
}

export async function deleteMediaBlob(id: string): Promise<void> {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE, 'readwrite');
    tx.objectStore(BLOB_STORE).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to delete media blob'));
    };
  });
}

export async function deleteMediaBlobsByPrefix(prefix: string): Promise<void> {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE, 'readwrite');
    const store = tx.objectStore(BLOB_STORE);
    const req = store.openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        if (typeof cursor.key === 'string' && cursor.key.startsWith(prefix)) {
          cursor.delete();
        }
        cursor.continue();
      }
    };
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to delete cached audio'));
    };
  });
}

export async function saveQuranCache<T>(key: string, data: T): Promise<void> {
  try {
    const db = await openMediaDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(QURAN_CACHE_STORE, 'readwrite');
      tx.objectStore(QURAN_CACHE_STORE).put({key, data, savedAt: new Date().toISOString()});
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Non-fatal cache write failure
  }
}

export async function getQuranCache<T>(key: string): Promise<T | null> {
  try {
    const db = await openMediaDB();
    return await new Promise<T | null>((resolve) => {
      const tx = db.transaction(QURAN_CACHE_STORE, 'readonly');
      const req = tx.objectStore(QURAN_CACHE_STORE).get(key);
      req.onsuccess = () => {
        db.close();
        const row = req.result as {data?: T} | undefined;
        resolve(row?.data ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------------ */
/*  Persistent Quran Download Manager Metadata & Partial Chunks (v2)        */
/* ------------------------------------------------------------------------ */

export async function saveQuranDownloadMeta(meta: QuranDownloadMeta): Promise<void> {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(QURAN_DOWNLOADS_STORE, 'readwrite');
    tx.objectStore(QURAN_DOWNLOADS_STORE).put(meta);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to save download metadata'));
    };
  });
}

export async function getQuranDownloadMeta(id: string): Promise<QuranDownloadMeta | null> {
  try {
    const db = await openMediaDB();
    return await new Promise<QuranDownloadMeta | null>((resolve) => {
      const tx = db.transaction(QURAN_DOWNLOADS_STORE, 'readonly');
      const req = tx.objectStore(QURAN_DOWNLOADS_STORE).get(id);
      req.onsuccess = () => {
        db.close();
        resolve((req.result as QuranDownloadMeta | undefined) ?? null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

export async function listQuranDownloadMeta(): Promise<QuranDownloadMeta[]> {
  try {
    const db = await openMediaDB();
    return await new Promise<QuranDownloadMeta[]>((resolve) => {
      const tx = db.transaction(QURAN_DOWNLOADS_STORE, 'readonly');
      const req = tx.objectStore(QURAN_DOWNLOADS_STORE).getAll();
      req.onsuccess = () => {
        db.close();
        resolve(((req.result as QuranDownloadMeta[]) ?? []).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
      };
      req.onerror = () => {
        db.close();
        resolve([]);
      };
    });
  } catch {
    return [];
  }
}

export async function deleteQuranDownloadMeta(id: string): Promise<void> {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(QURAN_DOWNLOADS_STORE, 'readwrite');
    tx.objectStore(QURAN_DOWNLOADS_STORE).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to delete download metadata'));
    };
  });
}

export async function saveQuranDownloadChunk(chunk: QuranDownloadChunk): Promise<void> {
  const db = await openMediaDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(QURAN_CHUNKS_STORE, 'readwrite');
    tx.objectStore(QURAN_CHUNKS_STORE).put(chunk);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to save download chunk'));
    };
  });
}

export async function getQuranDownloadChunks(downloadId: string): Promise<QuranDownloadChunk[]> {
  const db = await openMediaDB();
  if (!db.objectStoreNames.contains(QURAN_CHUNKS_STORE)) {
    db.close();
    return [];
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(QURAN_CHUNKS_STORE, 'readonly');
    const store = tx.objectStore(QURAN_CHUNKS_STORE);
    const req = store.indexNames.contains('by_download')
      ? store.index('by_download').getAll(downloadId)
      : store.getAll();
    req.onsuccess = () => {
      db.close();
      const raw = (req.result as QuranDownloadChunk[]) ?? [];
      const rows = store.indexNames.contains('by_download')
        ? raw
        : raw.filter((r) => r.downloadId === downloadId);
      rows.sort((a, b) => a.seq - b.seq);
      resolve(rows);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Failed to read download chunks'));
    };
  });
}

export async function clearQuranDownloadChunks(downloadId: string): Promise<void> {
  const db = await openMediaDB();
  if (!db.objectStoreNames.contains(QURAN_CHUNKS_STORE)) {
    db.close();
    return;
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(QURAN_CHUNKS_STORE, 'readwrite');
    const store = tx.objectStore(QURAN_CHUNKS_STORE);
    const hasIndex = store.indexNames.contains('by_download');
    const req = hasIndex && typeof IDBKeyRange !== 'undefined'
      ? store.index('by_download').openCursor(IDBKeyRange.only(downloadId))
      : store.openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        const val = cursor.value as QuranDownloadChunk | undefined;
        if (hasIndex || val?.downloadId === downloadId) {
          cursor.delete();
        }
        cursor.continue();
      }
    };
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to clear download chunks'));
    };
  });
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore unsupported WebView storage persist API
  }
  return false;
}

export async function getStorageEstimate(): Promise<StorageEstimateInfo> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return {usageBytes: 0, quotaBytes: 0, supported: false, persisted: false};
  }
  try {
    const [est, persisted] = await Promise.all([
      navigator.storage.estimate(),
      navigator.storage.persisted
        ? navigator.storage.persisted().catch(() => false)
        : Promise.resolve(false),
    ]);
    return {
      usageBytes: est.usage ?? 0,
      quotaBytes: est.quota ?? 0,
      supported: true,
      persisted,
    };
  } catch {
    return {usageBytes: 0, quotaBytes: 0, supported: false, persisted: false};
  }
}

export function formatMediaClock(totalSec: number): string {
  if (!Number.isFinite(totalSec) || totalSec <= 0) return '0:00';
  const sec = Math.floor(totalSec);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatMediaSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/**
 * Converts standard SRT subtitles into WebVTT format with optional timing offset.
 */
export function srtToVtt(srtText: string, offsetSec = 0): string {
  const normalized = srtText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  const body = normalized
    .replace(/^\d+\s*\n/gm, '')
    .replace(/(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/g, (_m, hh, mm, ss, ms) => {
      const totalMs = Math.max(
        0,
        ((Number(hh) * 3600 + Number(mm) * 60 + Number(ss)) * 1000 + Number(ms)) + Math.round(offsetSec * 1000),
      );
      const nh = Math.floor(totalMs / 3_600_000);
      const nm = Math.floor((totalMs % 3_600_000) / 60_000);
      const ns = Math.floor((totalMs % 60_000) / 1000);
      const nms = totalMs % 1000;
      return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}:${String(ns).padStart(2, '0')}.${String(nms).padStart(3, '0')}`;
    });
  return body.startsWith('WEBVTT') ? body : `WEBVTT\n\n${body}`;
}

export function probeMediaDuration(file: Blob, kind: 'video' | 'music'): Promise<number> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(0);
      return;
    }
    const el = document.createElement(kind === 'video' ? 'video' : 'audio');
    const url = URL.createObjectURL(file);
    let done = false;
    const finish = (sec: number) => {
      if (done) return;
      done = true;
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(sec) && sec > 0 ? Math.round(sec) : 0);
    };
    const timer = window.setTimeout(() => finish(0), 3000);
    el.preload = 'metadata';
    el.onloadedmetadata = () => {
      window.clearTimeout(timer);
      finish(el.duration);
    };
    el.onerror = () => {
      window.clearTimeout(timer);
      finish(0);
    };
    el.src = url;
  });
}
