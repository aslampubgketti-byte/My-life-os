/**
 * Dedicated IndexedDB binary store for user-imported EPUB, PDF, and local audio files.
 * Kept strictly separate from AppDataState so localStorage fallback and JSON backups
 * never bloat or fail on large multi-megabyte media files.
 * All files remain strictly on-device unless the user explicitly chooses otherwise.
 */

const FILE_DB_NAME = 'my_life_os_library_files';
const FILE_DB_VERSION = 1;
const FILE_STORE = 'files';

export interface StoredLibraryFile {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'epub' | 'pdf' | 'audio';
  blob: Blob;
  savedAt: string;
}

function openFileDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this environment'));
      return;
    }
    const req = indexedDB.open(FILE_DB_NAME, FILE_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(FILE_STORE)) {
        db.createObjectStore(FILE_STORE, {keyPath: 'id'});
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open library file database'));
  });
}

export async function saveLibraryFile(record: StoredLibraryFile): Promise<void> {
  const db = await openFileDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(FILE_STORE, 'readwrite');
    tx.objectStore(FILE_STORE).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to save file locally'));
    };
  });
}

export async function getLibraryFile(id: string): Promise<StoredLibraryFile | null> {
  const db = await openFileDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(FILE_STORE, 'readonly');
    const req = tx.objectStore(FILE_STORE).get(id);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as StoredLibraryFile | undefined) ?? null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Failed to read local file'));
    };
  });
}

export async function deleteLibraryFile(id: string): Promise<void> {
  const db = await openFileDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(FILE_STORE, 'readwrite');
    tx.objectStore(FILE_STORE).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to delete local file'));
    };
  });
}

export async function listLibraryFileMeta(): Promise<Omit<StoredLibraryFile, 'blob'>[]> {
  const db = await openFileDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(FILE_STORE, 'readonly');
    const req = tx.objectStore(FILE_STORE).getAll();
    req.onsuccess = () => {
      db.close();
      const rows = (req.result as StoredLibraryFile[]) ?? [];
      resolve(rows.map(({blob: _blob, ...meta}) => meta));
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Failed to list local files'));
    };
  });
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
