/**
 * Dedicated IndexedDB binary & cache store for Media Center.
 * Keeps large local video, music, subtitle, and offline Quran audio blobs
 * strictly on-device and completely separate from AppDataState JSON sync.
 */

const MEDIA_DB_NAME = 'my_life_os_media_files';
const MEDIA_DB_VERSION = 1;
const BLOB_STORE = 'blobs';
const QURAN_CACHE_STORE = 'quran_cache';

export interface StoredMediaBlob {
  id: string;
  kind: 'video' | 'music' | 'subtitle' | 'quran_audio';
  name: string;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
  savedAt: string;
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
    };
    req.onsuccess = () => resolve(req.result);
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
