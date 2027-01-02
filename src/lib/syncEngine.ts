import {User, deleteUser} from 'firebase/auth';
import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  deleteDoc,
  Query,
  QueryDocumentSnapshot,
  QuerySnapshot,
  DocumentData,
} from 'firebase/firestore';
import {
  AppDataState,
  BrainNote,
  FinanceTransaction,
  HabitItem,
  JournalEntry,
  Language,
  MigrationMode,
  MigrationProgress,
  MigrationProgressStatus,
  QuickCaptureItem,
  SyncCollectionKey,
  SyncConflict,
  SyncMetaDoc,
  SyncModuleKey,
  SyncModuleToggles,
  TaskItem,
  TombstoneMap,
  UserProfileDoc,
} from '../types';
import {
  ALL_SYNC_MODULE_KEYS,
  CloudDocEnvelope,
  DEFAULT_SYNC_TOGGLES,
  applyModuleSnapshotToState,
  areJsonEqual,
  buildModulePayload,
  computeSyncRecordHash,
  createEmptyTombstones,
  estimateJsonBytes,
  isValidFinanceTxType,
  mergeHabitsDomain,
  mergeJournalDomain,
  mergeNotesDomain,
  mergeTasksDomain,
  mergeTransactionsDomain,
  normalizeFinanceTxType,
  stripUndefinedDeep,
} from './accountLogic';
import {
  db,
  extractErrorCode,
  formatSyncError,
  getOrCreateDeviceId,
  handleFirestoreError,
  OperationType,
  sanitizeFirestoreId,
} from './firebase';
import {deleteUserAppState} from './db';
import {
  SyncLockBusyError,
  clearCoordinatorStorageKeys,
  getSyncCoordinator,
} from './syncCoordinator';

export {SyncLockBusyError};

const TOMBSTONES_KEY = 'my_life_os_tombstones_v1';
const SYNCED_REVS_KEY = 'my_life_os_synced_revs_v1';
const SYNCED_HASHES_KEY = 'my_life_os_synced_hashes_v1';
const SYNC_CONFLICTS_KEY = 'my_life_os_sync_conflicts_v1';
const LAST_SYNC_KEY = 'my_life_os_last_sync_v1';
const SYNC_QUEUE_KEY = 'my_life_os_sync_queue_v1';
const MIGRATION_CKPT_KEY = 'my_life_os_migration_ckpt_v1';
const LEGACY_SYNC_KEYS = [
  TOMBSTONES_KEY,
  SYNCED_REVS_KEY,
  LAST_SYNC_KEY,
  SYNC_QUEUE_KEY,
  MIGRATION_CKPT_KEY,
] as const;
const USER_SCOPED_SYNC_KEYS = [
  ...LEGACY_SYNC_KEYS,
  SYNCED_HASHES_KEY,
  SYNC_CONFLICTS_KEY,
] as const;
const MAX_FIRESTORE_DOC_BYTES = 900_000;
const BATCH_CHUNK_SIZE = 300;
export const SYNC_PAGE_SIZE = 250;
const MAX_PAGINATION_PAGES = 200; // Safety guard: up to 50,000 docs per collection
const VALID_UID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export class SyncCancelledError extends Error {
  constructor(uid: string) {
    super(`Sync operation cancelled for inactive session (${uid}).`);
    this.name = 'SyncCancelledError';
  }
}

export interface SyncSessionGuard {
  uid: string;
  isActive: () => boolean;
}

let activeSyncUid: string | null = null;
let activeSyncEpoch = 0;

export function setActiveSyncSession(uid: string | null): number {
  activeSyncEpoch += 1;
  activeSyncUid = uid && VALID_UID_REGEX.test(uid) ? uid : null;
  return activeSyncEpoch;
}

export function getActiveSyncSession(): {uid: string | null; epoch: number} {
  return {uid: activeSyncUid, epoch: activeSyncEpoch};
}

export function isSyncSessionActive(uid: string, epoch: number): boolean {
  return activeSyncUid === uid && activeSyncEpoch === epoch;
}

function assertValidUid(uid: string): string {
  if (typeof uid !== 'string' || !VALID_UID_REGEX.test(uid)) {
    throw new Error('Invalid authenticated UID for sync metadata operation.');
  }
  return uid;
}

function scopedSyncKey(baseKey: string, uid: string): string {
  return `${baseKey}:${assertValidUid(uid)}`;
}

function assertGuardActive(uid: string, guard?: SyncSessionGuard): void {
  if (guard && (guard.uid !== uid || !guard.isActive())) {
    throw new SyncCancelledError(uid);
  }
}

export function hasLegacyUnscopedSyncMetadata(): boolean {
  try {
    return LEGACY_SYNC_KEYS.some((key) => localStorage.getItem(key) !== null);
  } catch {
    return false;
  }
}

/**
 * Deletes ONLY the specified user's UID-scoped sync metadata keys.
 * Never removes another user's keys or legacy unscoped keys.
 */
export function clearUserSyncMetadata(uid: string): void {
  const safeUid = assertValidUid(uid);
  try {
    for (const baseKey of USER_SCOPED_SYNC_KEYS) {
      localStorage.removeItem(`${baseKey}:${safeUid}`);
    }
  } catch {
    // Non-fatal storage error
  }
  clearCoordinatorStorageKeys(safeUid);
}

export type SyncedRevisionsMap = Record<keyof TombstoneMap, Record<string, number>>;
export type SyncedHashesMap = Record<keyof TombstoneMap, Record<string, string>>;

export function createEmptySyncedRevisions(): SyncedRevisionsMap {
  return {
    tasks: {},
    habits: {},
    journal: {},
    notes: {},
    transactions: {},
  };
}

export function createEmptySyncedHashes(): SyncedHashesMap {
  return {
    tasks: {},
    habits: {},
    journal: {},
    notes: {},
    transactions: {},
  };
}

export function loadSyncedHashes(uid: string): SyncedHashesMap {
  const key = scopedSyncKey(SYNCED_HASHES_KEY, uid);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return createEmptySyncedHashes();
    const parsed = JSON.parse(raw) as Partial<SyncedHashesMap>;
    return {
      tasks: parsed.tasks || {},
      habits: parsed.habits || {},
      journal: parsed.journal || {},
      notes: parsed.notes || {},
      transactions: parsed.transactions || {},
    };
  } catch {
    return createEmptySyncedHashes();
  }
}

export function saveSyncedHashes(uid: string, map: SyncedHashesMap): void {
  const key = scopedSyncKey(SYNCED_HASHES_KEY, uid);
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // Non-fatal storage error
  }
}

export function loadPersistedConflicts(uid: string): SyncConflict[] {
  const key = scopedSyncKey(SYNC_CONFLICTS_KEY, uid);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as SyncConflict[]) : [];
  } catch {
    return [];
  }
}

export function savePersistedConflicts(uid: string, conflicts: SyncConflict[]): void {
  const key = scopedSyncKey(SYNC_CONFLICTS_KEY, uid);
  try {
    if (conflicts.length === 0) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(conflicts));
    }
  } catch {
    // Non-fatal storage error
  }
}

export function loadSyncedRevisions(uid: string): SyncedRevisionsMap {
  const key = scopedSyncKey(SYNCED_REVS_KEY, uid);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return createEmptySyncedRevisions();
    const parsed = JSON.parse(raw) as Partial<SyncedRevisionsMap>;
    return {
      tasks: parsed.tasks || {},
      habits: parsed.habits || {},
      journal: parsed.journal || {},
      notes: parsed.notes || {},
      transactions: parsed.transactions || {},
    };
  } catch {
    return createEmptySyncedRevisions();
  }
}

export function saveSyncedRevisions(uid: string, map: SyncedRevisionsMap): void {
  const key = scopedSyncKey(SYNCED_REVS_KEY, uid);
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // Non-fatal storage error
  }
}

export function loadTombstones(uid: string): TombstoneMap {
  const key = scopedSyncKey(TOMBSTONES_KEY, uid);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return createEmptyTombstones();
    const parsed = JSON.parse(raw) as Partial<TombstoneMap>;
    return {
      tasks: parsed.tasks || {},
      habits: parsed.habits || {},
      journal: parsed.journal || {},
      notes: parsed.notes || {},
      transactions: parsed.transactions || {},
    };
  } catch {
    return createEmptyTombstones();
  }
}

export function saveTombstones(uid: string, map: TombstoneMap): void {
  const key = scopedSyncKey(TOMBSTONES_KEY, uid);
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // Non-fatal storage error
  }
}

export function recordDeletionTombstone(
  uid: string,
  collectionKey: keyof TombstoneMap,
  recordId: string,
): void {
  const map = loadTombstones(uid);
  map[collectionKey][sanitizeFirestoreId(recordId, collectionKey)] = new Date().toISOString();
  saveTombstones(uid, map);
  markSyncPending(uid);
}

/**
 * Automatically detects deleted IDs between previous and next local AppDataState
 * and persists tombstones for the specified authenticated UID only.
 * Must only be called for local user mutations (never when applying remote sync results).
 */
export function recordStateDeletions(uid: string, prev: AppDataState, next: AppDataState): number {
  const safeUid = assertValidUid(uid);
  const checks: Array<[keyof TombstoneMap, ReadonlyArray<{id: string}>, ReadonlyArray<{id: string}>]> = [
    ['tasks', prev.tasks, next.tasks],
    ['habits', prev.habits, next.habits],
    ['journal', prev.journalEntries, next.journalEntries],
    ['notes', prev.brainNotes, next.brainNotes],
    ['notes', prev.quickCaptures, next.quickCaptures],
    ['transactions', prev.transactions, next.transactions],
  ];

  let map: TombstoneMap | null = null;
  let added = 0;
  const nowIso = new Date().toISOString();

  for (const [domain, prevArr, nextArr] of checks) {
    if (prevArr === nextArr) continue;
    const nextIds = new Set(nextArr.map((item) => sanitizeFirestoreId(item.id, domain)));
    for (const item of prevArr) {
      const safeId = sanitizeFirestoreId(item.id, domain);
      if (!nextIds.has(safeId)) {
        if (!map) map = loadTombstones(safeUid);
        if (!map[domain][safeId]) {
          map[domain][safeId] = nowIso;
          added += 1;
        }
      }
    }
  }

  if (map && added > 0) {
    saveTombstones(safeUid, map);
    markSyncPending(safeUid);
  }
  return added;
}

export function loadLastSyncIso(uid: string): string | null {
  const key = scopedSyncKey(LAST_SYNC_KEY, uid);
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function saveLastSyncIso(uid: string, iso: string): void {
  const key = scopedSyncKey(LAST_SYNC_KEY, uid);
  try {
    localStorage.setItem(key, iso);
  } catch {
    // ignore
  }
}

export function markSyncPending(uid: string): void {
  const key = scopedSyncKey(SYNC_QUEUE_KEY, uid);
  try {
    localStorage.setItem(key, new Date().toISOString());
  } catch {
    // ignore
  }
}

export function clearSyncPending(uid: string): void {
  const key = scopedSyncKey(SYNC_QUEUE_KEY, uid);
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function hasPendingSync(uid: string): boolean {
  const key = scopedSyncKey(SYNC_QUEUE_KEY, uid);
  try {
    return Boolean(localStorage.getItem(key));
  } catch {
    return false;
  }
}

export type MigrationCheckpointStatus =
  | 'in_progress'
  | 'completed'
  | 'partial'
  | 'blocked_by_conflicts'
  | 'interrupted'
  | 'failed';

export interface MigrationCheckpoint {
  uid: string;
  mode: MigrationMode;
  status: MigrationCheckpointStatus;
  completedSteps: string[];
  skippedModules: string[];
  unresolvedConflictCount: number;
  lastError?: string;
  updatedAt: string;
}

export function loadMigrationCheckpoint(uid: string): MigrationCheckpoint | null {
  const key = scopedSyncKey(MIGRATION_CKPT_KEY, uid);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const ckpt = JSON.parse(raw) as Partial<MigrationCheckpoint>;
    if (!ckpt || ckpt.uid !== uid || !ckpt.mode) return null;
    const validStatus: MigrationCheckpointStatus =
      ckpt.status === 'in_progress' ||
      ckpt.status === 'completed' ||
      ckpt.status === 'partial' ||
      ckpt.status === 'blocked_by_conflicts' ||
      ckpt.status === 'interrupted' ||
      ckpt.status === 'failed'
        ? ckpt.status
        : 'interrupted';
    return {
      uid,
      mode: ckpt.mode,
      status: validStatus,
      completedSteps: Array.isArray(ckpt.completedSteps) ? ckpt.completedSteps.filter((s) => typeof s === 'string') : [],
      skippedModules: Array.isArray(ckpt.skippedModules) ? ckpt.skippedModules.filter((s) => typeof s === 'string') : [],
      unresolvedConflictCount:
        typeof ckpt.unresolvedConflictCount === 'number' && ckpt.unresolvedConflictCount >= 0
          ? ckpt.unresolvedConflictCount
          : 0,
      lastError: typeof ckpt.lastError === 'string' ? ckpt.lastError : undefined,
      updatedAt: typeof ckpt.updatedAt === 'string' ? ckpt.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveMigrationCheckpoint(ckpt: MigrationCheckpoint): void {
  const key = scopedSyncKey(MIGRATION_CKPT_KEY, ckpt.uid);
  try {
    localStorage.setItem(key, JSON.stringify(ckpt));
  } catch {
    // ignore
  }
}

export function clearMigrationCheckpoint(uid: string): void {
  const key = scopedSyncKey(MIGRATION_CKPT_KEY, uid);
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export async function fetchSyncMeta(uid: string): Promise<SyncMetaDoc | null> {
  const path = `users/${uid}/syncState/meta`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'syncState', 'meta'));
    if (!snap.exists()) return null;
    const d = snap.data();
    const rawModules = (d.enabledModules || {}) as Partial<SyncModuleToggles>;
    return {
      uid: String(d.uid || uid),
      schemaVersion: Number(d.schemaVersion) || 1,
      migrationStatus:
        d.migrationStatus === 'in_progress' ||
        d.migrationStatus === 'completed' ||
        d.migrationStatus === 'skipped'
          ? d.migrationStatus
          : 'pending',
      lastDeviceId: typeof d.lastDeviceId === 'string' ? d.lastDeviceId : undefined,
      enabledModules: {...DEFAULT_SYNC_TOGGLES, ...rawModules},
      createdAt: d.createdAt?.toDate ? d.createdAt.toDate().toISOString() : undefined,
      updatedAt: d.updatedAt?.toDate ? d.updatedAt.toDate().toISOString() : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveSyncMeta(
  uid: string,
  partial: {
    migrationStatus: SyncMetaDoc['migrationStatus'];
    enabledModules: SyncModuleToggles;
  },
): Promise<void> {
  const ref = doc(db, 'users', uid, 'syncState', 'meta');
  const path = `users/${uid}/syncState/meta`;
  const deviceId = getOrCreateDeviceId();
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        uid,
        schemaVersion: 1,
        migrationStatus: partial.migrationStatus,
        lastDeviceId: deviceId,
        enabledModules: partial.enabledModules,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        schemaVersion: 1,
        migrationStatus: partial.migrationStatus,
        lastDeviceId: deviceId,
        enabledModules: partial.enabledModules,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Lightweight bounded check to see if the user already has synced data in Firestore.
 */
export async function detectCloudDataExists(uid: string): Promise<{
  hasCloudData: boolean;
  foundCollections: string[];
}> {
  const found: string[] = [];
  const subcols = ['tasks', 'habits', 'journal', 'notes', 'transactions', 'modules'] as const;
  for (const col of subcols) {
    const path = `users/${uid}/${col}`;
    try {
      const q = query(
        collection(db, 'users', uid, col),
        where('uid', '==', uid),
        limit(1),
      );
      const snap = await getDocs(q);
      if (!snap.empty) found.push(col);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }
  return {
    hasCloudData: found.length > 0,
    foundCollections: found,
  };
}

function docUpdatedAtIso(data: DocumentData): string | undefined {
  if (data.updatedAt?.toDate) {
    return data.updatedAt.toDate().toISOString();
  }
  return undefined;
}

/**
 * Paginated subcollection reader using deterministic documentId() cursors.
 * Never silently truncates collections beyond 500 documents and deduplicates by doc ID.
 */
async function listUserSubcollection<T>(
  uid: string,
  subcol: keyof TombstoneMap,
  pageSize = SYNC_PAGE_SIZE,
): Promise<Map<string, CloudDocEnvelope<T>>> {
  const path = `users/${uid}/${subcol}`;
  const map = new Map<string, CloudDocEnvelope<T>>();
  let lastDoc: QueryDocumentSnapshot<DocumentData> | null = null;

  try {
    for (let page = 0; page < MAX_PAGINATION_PAGES; page++) {
      const q: Query<DocumentData> = lastDoc
        ? query(
            collection(db, 'users', uid, subcol),
            where('uid', '==', uid),
            orderBy(documentId()),
            startAfter(lastDoc),
            limit(pageSize),
          )
        : query(
            collection(db, 'users', uid, subcol),
            where('uid', '==', uid),
            orderBy(documentId()),
            limit(pageSize),
          );

      const snap: QuerySnapshot<DocumentData> = await getDocs(q);
      if (snap.empty) break;

      const prevCursorId: string | undefined = lastDoc?.id;
      snap.forEach((d: QueryDocumentSnapshot<DocumentData>) => {
        const raw = d.data();
        const rawPayload = (raw.payload || {}) as Record<string, unknown>;
        if (subcol === 'transactions' && Object.keys(rawPayload).length > 0) {
          const resolvedType = isValidFinanceTxType(rawPayload.type)
            ? rawPayload.type
            : isValidFinanceTxType(raw.txType)
            ? raw.txType
            : 'expense';
          rawPayload.type = resolvedType;
        }
        map.set(d.id, {
          id: d.id,
          deleted: Boolean(raw.deleted),
          revision: Number(raw.revision) || 1,
          updatedAtIso: docUpdatedAtIso(raw),
          payload: rawPayload as T,
        });
      });

      const tail: QueryDocumentSnapshot<DocumentData> | undefined = snap.docs[snap.docs.length - 1];
      if (!tail || tail.id === prevCursorId || snap.size < pageSize) break;
      lastDoc = tail;
    }
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

async function listModuleSnapshots(
  uid: string,
): Promise<Map<SyncModuleKey, {revision: number; data: Record<string, unknown>; updatedAtIso?: string}>> {
  const path = `users/${uid}/modules`;
  try {
    const q = query(
      collection(db, 'users', uid, 'modules'),
      where('uid', '==', uid),
      limit(30),
    );
    const snap = await getDocs(q);
    const map = new Map<
      SyncModuleKey,
      {revision: number; data: Record<string, unknown>; updatedAtIso?: string}
    >();
    snap.forEach((d) => {
      const raw = d.data();
      if (ALL_SYNC_MODULE_KEYS.includes(d.id as SyncModuleKey)) {
        map.set(d.id as SyncModuleKey, {
          revision: Math.max(1, Math.floor(Number(raw.revision) || 1)),
          data: (raw.data || {}) as Record<string, unknown>,
          updatedAtIso: docUpdatedAtIso(raw),
        });
      }
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface SyncBatchAdapter {
  listSubcollection: <T>(
    uid: string,
    subcol: keyof TombstoneMap,
    pageSize: number,
  ) => Promise<Map<string, CloudDocEnvelope<T>>>;
  listModules: (
    uid: string,
  ) => Promise<Map<SyncModuleKey, {revision: number; data: Record<string, unknown>; updatedAtIso?: string}>>;
  commitOps: (
    subcol: string,
    ops: SyncAdapterWriteOp[],
    onChunkCommitted?: (chunk: SyncAdapterWriteOp[]) => void,
    assertActive?: () => void,
  ) => Promise<number>;
  getDocSnapshot?: (
    uid: string,
    subcol: keyof TombstoneMap,
    docId: string,
  ) => Promise<{exists: boolean; revision: number; data?: Record<string, unknown>}>;
}

export interface SyncAdapterWriteOp {
  subcol: keyof TombstoneMap | 'modules';
  id: string;
  revision: number;
  mode: 'set' | 'update';
  data: Record<string, unknown>;
}

const defaultFirestoreAdapter: SyncBatchAdapter = {
  listSubcollection: (uid, subcol, pageSize) => listUserSubcollection(uid, subcol, pageSize),
  listModules: (uid) => listModuleSnapshots(uid),
  commitOps: async (subcol, ops, onChunkCommitted, assertActive) => {
    const pathLabel = subcol;
    const parts = pathLabel.split('/');
    const uid = parts[1];
    if (!uid) {
      throw new Error(`Invalid Firestore sync path: ${pathLabel}`);
    }
    let committed = 0;
    for (let i = 0; i < ops.length; i += BATCH_CHUNK_SIZE) {
      assertActive?.();
      const chunk = ops.slice(i, i + BATCH_CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of chunk) {
        const ref = doc(db, 'users', uid, op.subcol, op.id);
        if (op.mode === 'set') {
          batch.set(ref, op.data);
        } else {
          batch.update(ref, op.data);
        }
      }
      try {
        await batch.commit();
        committed += chunk.length;
        onChunkCommitted?.(chunk);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, pathLabel);
      }
    }
    return committed;
  },
  getDocSnapshot: async (uid, subcol, docId) => {
    const snap = await getDoc(doc(db, 'users', uid, subcol, docId));
    if (!snap.exists()) return {exists: false, revision: 0};
    const data = snap.data() as Record<string, unknown>;
    return {exists: true, revision: Number(data?.revision) || 1, data};
  },
};

function makeTaskWriteOp(
  uid: string,
  task: TaskItem,
  existingEnv: CloudDocEnvelope<TaskItem> | undefined,
  deleted: boolean,
  deviceId: string,
): SyncAdapterWriteOp | null {
  const id = sanitizeFirestoreId(task.id, 'task');
  const nextRev = existingEnv ? existingEnv.revision + 1 : 1;
  const payload = stripUndefinedDeep({...task, id});
  if (estimateJsonBytes(payload) > MAX_FIRESTORE_DOC_BYTES) return null;

  const title = (task.title || '').slice(0, 300);
  const date = (task.date || '').slice(0, 16);

  if (!existingEnv) {
    return {
      subcol: 'tasks',
      id,
      revision: nextRev,
      mode: 'set',
      data: {
        uid,
        id,
        title,
        date,
        completed: Boolean(task.completed),
        deleted,
        revision: nextRev,
        payload,
        deviceId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    };
  }
  return {
    subcol: 'tasks',
    id,
    revision: nextRev,
    mode: 'update',
    data: {
      title,
      date,
      completed: Boolean(task.completed),
      deleted,
      revision: nextRev,
      payload,
      deviceId,
      updatedAt: serverTimestamp(),
    },
  };
}

function makeHabitWriteOp(
  uid: string,
  habit: HabitItem,
  existingEnv: CloudDocEnvelope<HabitItem> | undefined,
  deleted: boolean,
): SyncAdapterWriteOp | null {
  const id = sanitizeFirestoreId(habit.id, 'habit');
  const nextRev = existingEnv ? existingEnv.revision + 1 : 1;
  const completedDates = Array.isArray(habit.completedDates)
    ? habit.completedDates.slice(-1900)
    : [];
  const payload = stripUndefinedDeep({...habit, id, completedDates});
  if (estimateJsonBytes(payload) > MAX_FIRESTORE_DOC_BYTES) return null;
  const title = (habit.title || '').slice(0, 200);

  if (!existingEnv) {
    return {
      subcol: 'habits',
      id,
      revision: nextRev,
      mode: 'set',
      data: {
        uid,
        id,
        title,
        completedDates,
        deleted,
        revision: nextRev,
        payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    };
  }
  return {
    subcol: 'habits',
    id,
    revision: nextRev,
    mode: 'update',
    data: {
      title,
      completedDates,
      deleted,
      revision: nextRev,
      payload,
      updatedAt: serverTimestamp(),
    },
  };
}

function makeJournalWriteOp(
  uid: string,
  entry: JournalEntry,
  existingEnv: CloudDocEnvelope<JournalEntry> | undefined,
  deleted: boolean,
): SyncAdapterWriteOp | null {
  const id = sanitizeFirestoreId(entry.id, 'journal');
  const nextRev = existingEnv ? existingEnv.revision + 1 : 1;
  const payload = stripUndefinedDeep({...entry, id});
  if (estimateJsonBytes(payload) > MAX_FIRESTORE_DOC_BYTES) return null;
  const date = (entry.date || '').slice(0, 16);

  if (!existingEnv) {
    return {
      subcol: 'journal',
      id,
      revision: nextRev,
      mode: 'set',
      data: {
        uid,
        id,
        date,
        deleted,
        revision: nextRev,
        payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    };
  }
  return {
    subcol: 'journal',
    id,
    revision: nextRev,
    mode: 'update',
    data: {
      date,
      deleted,
      revision: nextRev,
      payload,
      updatedAt: serverTimestamp(),
    },
  };
}

function makeNoteWriteOp(
  uid: string,
  idRaw: string,
  kind: 'brain' | 'quick',
  item: BrainNote | QuickCaptureItem,
  existingEnv: CloudDocEnvelope<unknown> | undefined,
  deleted: boolean,
): SyncAdapterWriteOp | null {
  const id = sanitizeFirestoreId(idRaw, 'note');
  const nextRev = existingEnv ? existingEnv.revision + 1 : 1;
  const payload = stripUndefinedDeep({kind, item: {...item, id}});
  if (estimateJsonBytes(payload) > MAX_FIRESTORE_DOC_BYTES) return null;

  if (!existingEnv) {
    return {
      subcol: 'notes',
      id,
      revision: nextRev,
      mode: 'set',
      data: {
        uid,
        id,
        kind,
        deleted,
        revision: nextRev,
        payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    };
  }
  return {
    subcol: 'notes',
    id,
    revision: nextRev,
    mode: 'update',
    data: {
      kind,
      deleted,
      revision: nextRev,
      payload,
      updatedAt: serverTimestamp(),
    },
  };
}

function makeTransactionWriteOp(
  uid: string,
  tx: FinanceTransaction,
  existingEnv: CloudDocEnvelope<FinanceTransaction> | undefined,
  deleted: boolean,
): SyncAdapterWriteOp | null {
  const id = sanitizeFirestoreId(tx.id, 'tx');
  const nextRev = existingEnv ? existingEnv.revision + 1 : 1;
  const txType = normalizeFinanceTxType(tx.type);
  const payload = stripUndefinedDeep({...tx, id, type: txType});
  if (estimateJsonBytes(payload) > MAX_FIRESTORE_DOC_BYTES) return null;
  const amount = Math.max(0, Number(tx.amount) || 0);
  const date = (tx.date || '').slice(0, 16);

  if (!existingEnv) {
    return {
      subcol: 'transactions',
      id,
      revision: nextRev,
      mode: 'set',
      data: {
        uid,
        id,
        date,
        txType,
        amount,
        deleted,
        revision: nextRev,
        payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    };
  }
  return {
    subcol: 'transactions',
    id,
    revision: nextRev,
    mode: 'update',
    data: {
      date,
      txType,
      amount,
      deleted,
      revision: nextRev,
      payload,
      updatedAt: serverTimestamp(),
    },
  };
}

export interface SyncRunResult {
  mergedState: AppDataState;
  conflicts: SyncConflict[];
  pushedCount: number;
  pulledCount: number;
  syncedAt: string;
  skippedOversizedModules: string[];
}

function shouldPushRevivedRecord(
  localObj: unknown,
  cloudEnv: CloudDocEnvelope<unknown> | undefined,
  isAliveAfterMerge: boolean,
): boolean {
  if (!cloudEnv) return true;
  if (cloudEnv.deleted) return isAliveAfterMerge;
  return !areJsonEqual(stripUndefinedDeep(localObj), stripUndefinedDeep(cloudEnv.payload));
}

/**
 * Full domain-aware bidirectional sync:
 * - Paginates all subcollections deterministically (no 500-doc truncation).
 * - Syncs creations, edits (including brainNotes & quickCaptures), and deletion tombstones
 *   for every synced collection.
 * - Uses syncedRevisions to prevent false conflicts on pure local edits and avoid clock-skew bugs.
 * - Preserves tombstones and pending sync markers on any partial failure for safe retries.
 */
export async function performFullSync(
  uid: string,
  localState: AppDataState,
  toggles: SyncModuleToggles,
  mode: 'merge' | 'upload_local' | 'use_cloud' = 'merge',
  adapter: SyncBatchAdapter = defaultFirestoreAdapter,
  guard?: SyncSessionGuard,
  internalOptions?: {lockHeld?: boolean},
): Promise<SyncRunResult> {
  const safeUid = assertValidUid(uid);
  const runBody = async (): Promise<SyncRunResult> => {
  const checkActive = () => assertGuardActive(safeUid, guard);
  checkActive();

  const deviceId = getOrCreateDeviceId();
  const tombstones = loadTombstones(safeUid);
  const syncedRevs = loadSyncedRevisions(safeUid);
  const syncedHashes = loadSyncedHashes(safeUid);
  let nextState: AppDataState = {...localState};
  const conflicts: SyncConflict[] = [];
  let pushedCount = 0;
  let pulledCount = 0;
  const skippedOversizedModules: string[] = [];

  const recordHashForDomain = (
    domain: keyof TombstoneMap,
    docId: string,
    deleted: boolean,
    payload: unknown,
  ) => {
    if (deleted) {
      delete syncedHashes[domain][docId];
    } else if (payload && typeof payload === 'object' && Object.keys(payload as Record<string, unknown>).length > 0) {
      syncedHashes[domain][docId] = computeSyncRecordHash(payload);
    }
  };

  const commitDomainOps = async (
    domain: keyof TombstoneMap,
    ops: SyncAdapterWriteOp[],
    conflictIds: Set<string>,
    cloudMap: Map<string, CloudDocEnvelope<unknown>>,
  ) => {
    checkActive();
    // Record already-synced clean matches before attempting writes
    const opIds = new Set(ops.map((op) => op.id));
    for (const [docId, env] of cloudMap.entries()) {
      if (!conflictIds.has(docId) && !opIds.has(docId)) {
        syncedRevs[domain][docId] = env.revision;
        recordHashForDomain(domain, docId, env.deleted, env.payload);
      }
    }
    if (ops.length === 0) {
      saveSyncedRevisions(safeUid, syncedRevs);
      saveSyncedHashes(safeUid, syncedHashes);
      return 0;
    }
    const count = await adapter.commitOps(
      `users/${safeUid}/${domain}`,
      ops,
      (chunk) => {
        for (const op of chunk) {
          syncedRevs[domain][op.id] = op.revision;
          recordHashForDomain(domain, op.id, Boolean(op.data.deleted), op.data.payload);
        }
        // Checkpoint confirmed revisions and baseline hashes incrementally for safe retries
        saveSyncedRevisions(safeUid, syncedRevs);
        saveSyncedHashes(safeUid, syncedHashes);
      },
      checkActive,
    );
    return count;
  };

  // Persist pending marker upfront; cleared only when entire run finishes cleanly with zero conflicts
  markSyncPending(safeUid);

  // 1. Tasks
  if (toggles.tasks) {
    checkActive();
    const cloudMap = await adapter.listSubcollection<TaskItem>(safeUid, 'tasks', SYNC_PAGE_SIZE);
    checkActive();
    pulledCount += cloudMap.size;
    if (mode === 'use_cloud') {
      nextState.tasks = Array.from(cloudMap.values())
        .filter((e) => !e.deleted)
        .map((e) => e.payload);
      for (const [id, env] of cloudMap.entries()) {
        syncedRevs.tasks[id] = env.revision;
        recordHashForDomain('tasks', id, env.deleted, env.payload);
        if (env.deleted) tombstones.tasks[id] = env.updatedAtIso || new Date().toISOString();
      }
      saveTombstones(safeUid, tombstones);
      saveSyncedRevisions(safeUid, syncedRevs);
      saveSyncedHashes(safeUid, syncedHashes);
    } else if (mode === 'upload_local') {
      const ops: SyncAdapterWriteOp[] = [];
      for (const task of localState.tasks) {
        const safeId = sanitizeFirestoreId(task.id, 'task');
        const env = cloudMap.get(safeId);
        if (shouldPushRevivedRecord({...task, id: safeId}, env, true)) {
          const op = makeTaskWriteOp(uid, task, env, false, deviceId);
          if (op) ops.push(op);
        }
      }
      for (const delId of Object.keys(tombstones.tasks)) {
        const env = cloudMap.get(delId);
        if (env && !env.deleted) {
          const op = makeTaskWriteOp(uid, env.payload, env, true, deviceId);
          if (op) ops.push(op);
        }
      }
      pushedCount += await commitDomainOps('tasks', ops, new Set(), cloudMap);
    } else {
      const res = mergeTasksDomain(
        localState.tasks,
        Array.from(cloudMap.values()),
        tombstones.tasks,
        syncedRevs.tasks,
        syncedHashes.tasks,
      );
      nextState.tasks = res.merged;
      tombstones.tasks = res.mergedTombstones;
      saveTombstones(safeUid, tombstones);
      conflicts.push(...res.conflicts);

      const conflictIds = new Set(res.conflicts.map((c) => sanitizeFirestoreId(c.recordId, 'task')));
      const ops: SyncAdapterWriteOp[] = [];
      for (const task of res.merged) {
        const safeId = sanitizeFirestoreId(task.id, 'task');
        if (conflictIds.has(safeId)) continue;
        const env = cloudMap.get(safeId);
        if (shouldPushRevivedRecord({...task, id: safeId}, env, true)) {
          const op = makeTaskWriteOp(uid, task, env, false, deviceId);
          if (op) ops.push(op);
        }
      }
      for (const delId of Object.keys(tombstones.tasks)) {
        if (conflictIds.has(delId)) continue;
        const env = cloudMap.get(delId);
        if (env && !env.deleted) {
          const op = makeTaskWriteOp(uid, env.payload, env, true, deviceId);
          if (op) ops.push(op);
        }
      }
      pushedCount += await commitDomainOps('tasks', ops, conflictIds, cloudMap);
    }
  }

  // 2. Habits (union completedDates + tombstone deletion sync + delete_vs_edit conflict protection)
  if (toggles.habits) {
    checkActive();
    const cloudMap = await adapter.listSubcollection<HabitItem>(safeUid, 'habits', SYNC_PAGE_SIZE);
    checkActive();
    pulledCount += cloudMap.size;
    if (mode === 'use_cloud') {
      nextState.habits = Array.from(cloudMap.values())
        .filter((e) => !e.deleted)
        .map((e) => e.payload);
      for (const [id, env] of cloudMap.entries()) {
        syncedRevs.habits[id] = env.revision;
        recordHashForDomain('habits', id, env.deleted, env.payload);
        if (env.deleted) tombstones.habits[id] = env.updatedAtIso || new Date().toISOString();
      }
      saveTombstones(safeUid, tombstones);
      saveSyncedRevisions(safeUid, syncedRevs);
      saveSyncedHashes(safeUid, syncedHashes);
    } else if (mode === 'upload_local') {
      const ops: SyncAdapterWriteOp[] = [];
      for (const h of localState.habits) {
        const safeId = sanitizeFirestoreId(h.id, 'habit');
        const env = cloudMap.get(safeId);
        const normalizedDates = Array.from(new Set(h.completedDates || [])).sort();
        if (shouldPushRevivedRecord({...h, id: safeId, completedDates: normalizedDates}, env, true)) {
          const op = makeHabitWriteOp(uid, h, env, false);
          if (op) ops.push(op);
        }
      }
      for (const delId of Object.keys(tombstones.habits)) {
        const env = cloudMap.get(delId);
        if (env && !env.deleted) {
          const op = makeHabitWriteOp(uid, env.payload, env, true);
          if (op) ops.push(op);
        }
      }
      pushedCount += await commitDomainOps('habits', ops, new Set(), cloudMap);
    } else {
      const res = mergeHabitsDomain(
        localState.habits,
        Array.from(cloudMap.values()),
        tombstones.habits,
        syncedRevs.habits,
        syncedHashes.habits,
      );
      nextState.habits = res.merged;
      tombstones.habits = res.mergedTombstones;
      saveTombstones(safeUid, tombstones);
      conflicts.push(...res.conflicts);

      const conflictIds = new Set(res.conflicts.map((c) => sanitizeFirestoreId(c.recordId, 'habit')));
      const ops: SyncAdapterWriteOp[] = [];
      for (const h of res.merged) {
        const safeId = sanitizeFirestoreId(h.id, 'habit');
        if (conflictIds.has(safeId)) continue;
        const env = cloudMap.get(safeId);
        const normalizedDates = Array.isArray(h.completedDates) ? h.completedDates.slice(-1900) : [];
        if (shouldPushRevivedRecord({...h, id: safeId, completedDates: normalizedDates}, env, true)) {
          const op = makeHabitWriteOp(uid, h, env, false);
          if (op) ops.push(op);
        }
      }
      for (const delId of Object.keys(tombstones.habits)) {
        if (conflictIds.has(delId)) continue;
        const env = cloudMap.get(delId);
        if (env && !env.deleted) {
          const op = makeHabitWriteOp(uid, env.payload, env, true);
          if (op) ops.push(op);
        }
      }
      pushedCount += await commitDomainOps('habits', ops, conflictIds, cloudMap);
    }
  }

  // 3. Journal (conflict-preserving + tombstone deletion sync)
  if (toggles.journal) {
    checkActive();
    const cloudMap = await adapter.listSubcollection<JournalEntry>(safeUid, 'journal', SYNC_PAGE_SIZE);
    checkActive();
    pulledCount += cloudMap.size;
    if (mode === 'use_cloud') {
      nextState.journalEntries = Array.from(cloudMap.values())
        .filter((e) => !e.deleted)
        .map((e) => e.payload);
      for (const [id, env] of cloudMap.entries()) {
        syncedRevs.journal[id] = env.revision;
        recordHashForDomain('journal', id, env.deleted, env.payload);
        if (env.deleted) tombstones.journal[id] = env.updatedAtIso || new Date().toISOString();
      }
      saveTombstones(safeUid, tombstones);
      saveSyncedRevisions(safeUid, syncedRevs);
      saveSyncedHashes(safeUid, syncedHashes);
    } else if (mode === 'upload_local') {
      const ops: SyncAdapterWriteOp[] = [];
      for (const j of localState.journalEntries) {
        const safeId = sanitizeFirestoreId(j.id, 'journal');
        const env = cloudMap.get(safeId);
        if (shouldPushRevivedRecord({...j, id: safeId}, env, true)) {
          const op = makeJournalWriteOp(uid, j, env, false);
          if (op) ops.push(op);
        }
      }
      for (const delId of Object.keys(tombstones.journal)) {
        const env = cloudMap.get(delId);
        if (env && !env.deleted) {
          const op = makeJournalWriteOp(uid, env.payload, env, true);
          if (op) ops.push(op);
        }
      }
      pushedCount += await commitDomainOps('journal', ops, new Set(), cloudMap);
    } else {
      const res = mergeJournalDomain(
        localState.journalEntries,
        Array.from(cloudMap.values()),
        tombstones.journal,
        syncedRevs.journal,
        syncedHashes.journal,
      );
      nextState.journalEntries = res.merged;
      tombstones.journal = res.mergedTombstones;
      saveTombstones(safeUid, tombstones);
      conflicts.push(...res.conflicts);

      const conflictIds = new Set(res.conflicts.map((c) => sanitizeFirestoreId(c.recordId, 'journal')));
      const ops: SyncAdapterWriteOp[] = [];
      for (const j of res.merged) {
        const safeId = sanitizeFirestoreId(j.id, 'journal');
        if (conflictIds.has(safeId)) continue;
        const env = cloudMap.get(safeId);
        if (shouldPushRevivedRecord({...j, id: safeId}, env, true)) {
          const op = makeJournalWriteOp(uid, j, env, false);
          if (op) ops.push(op);
        }
      }
      for (const delId of Object.keys(tombstones.journal)) {
        if (conflictIds.has(delId)) continue;
        const env = cloudMap.get(delId);
        if (env && !env.deleted) {
          const op = makeJournalWriteOp(uid, env.payload, env, true);
          if (op) ops.push(op);
        }
      }
      pushedCount += await commitDomainOps('journal', ops, conflictIds, cloudMap);
    }
  }

  // 4. Notes (Second Brain + Quick Captures — creates, edits, conflicts & tombstones)
  if (toggles.notes) {
    checkActive();
    type NoteEnvelopePayload = {kind: 'brain'; item: BrainNote} | {kind: 'quick'; item: QuickCaptureItem};
    const cloudMap = await adapter.listSubcollection<NoteEnvelopePayload>(safeUid, 'notes', SYNC_PAGE_SIZE);
    checkActive();
    pulledCount += cloudMap.size;
    if (mode === 'use_cloud') {
      const brains: BrainNote[] = [];
      const quicks: QuickCaptureItem[] = [];
      for (const [id, e] of cloudMap.entries()) {
        syncedRevs.notes[id] = e.revision;
        recordHashForDomain('notes', id, e.deleted, e.payload);
        if (e.deleted) {
          tombstones.notes[id] = e.updatedAtIso || new Date().toISOString();
          continue;
        }
        if (e.payload.kind === 'brain') brains.push(e.payload.item);
        else if (e.payload.kind === 'quick') quicks.push(e.payload.item);
      }
      nextState.brainNotes = brains;
      nextState.quickCaptures = quicks;
      saveTombstones(safeUid, tombstones);
      saveSyncedRevisions(safeUid, syncedRevs);
      saveSyncedHashes(safeUid, syncedHashes);
    } else if (mode === 'upload_local') {
      const ops: SyncAdapterWriteOp[] = [];
      for (const n of localState.brainNotes) {
        const safeId = sanitizeFirestoreId(n.id, 'note');
        const env = cloudMap.get(safeId);
        const normalizedPayload = {kind: 'brain' as const, item: {...n, id: safeId}};
        if (shouldPushRevivedRecord(normalizedPayload, env, true)) {
          const op = makeNoteWriteOp(uid, n.id, 'brain', n, env, false);
          if (op) ops.push(op);
        }
      }
      for (const q of localState.quickCaptures) {
        const safeId = sanitizeFirestoreId(q.id, 'note');
        const env = cloudMap.get(safeId);
        const normalizedPayload = {kind: 'quick' as const, item: {...q, id: safeId}};
        if (shouldPushRevivedRecord(normalizedPayload, env, true)) {
          const op = makeNoteWriteOp(uid, q.id, 'quick', q, env, false);
          if (op) ops.push(op);
        }
      }
      for (const delId of Object.keys(tombstones.notes)) {
        const env = cloudMap.get(delId);
        if (env && !env.deleted) {
          const kind = env.payload.kind === 'quick' ? 'quick' : 'brain';
          const op = makeNoteWriteOp(uid, delId, kind, env.payload.item, env, true);
          if (op) ops.push(op);
        }
      }
      pushedCount += await commitDomainOps('notes', ops, new Set(), cloudMap);
    } else {
      const res = mergeNotesDomain(
        localState.brainNotes,
        localState.quickCaptures,
        Array.from(cloudMap.values()),
        tombstones.notes,
        syncedRevs.notes,
        syncedHashes.notes,
      );
      nextState.brainNotes = res.brainNotes;
      nextState.quickCaptures = res.quickCaptures;
      tombstones.notes = res.mergedTombstones;
      saveTombstones(safeUid, tombstones);
      conflicts.push(...res.conflicts);

      const conflictIds = new Set(res.conflicts.map((c) => sanitizeFirestoreId(c.recordId, 'note')));
      const ops: SyncAdapterWriteOp[] = [];
      for (const n of res.brainNotes) {
        const safeId = sanitizeFirestoreId(n.id, 'note');
        if (conflictIds.has(safeId)) continue;
        const env = cloudMap.get(safeId);
        const normalizedPayload = {kind: 'brain' as const, item: {...n, id: safeId}};
        if (shouldPushRevivedRecord(normalizedPayload, env, true)) {
          const op = makeNoteWriteOp(uid, n.id, 'brain', n, env, false);
          if (op) ops.push(op);
        }
      }
      for (const q of res.quickCaptures) {
        const safeId = sanitizeFirestoreId(q.id, 'note');
        if (conflictIds.has(safeId)) continue;
        const env = cloudMap.get(safeId);
        const normalizedPayload = {kind: 'quick' as const, item: {...q, id: safeId}};
        if (shouldPushRevivedRecord(normalizedPayload, env, true)) {
          const op = makeNoteWriteOp(uid, q.id, 'quick', q, env, false);
          if (op) ops.push(op);
        }
      }
      for (const delId of Object.keys(tombstones.notes)) {
        if (conflictIds.has(delId)) continue;
        const env = cloudMap.get(delId);
        if (env && !env.deleted) {
          const kind = env.payload.kind === 'quick' ? 'quick' : 'brain';
          const op = makeNoteWriteOp(uid, delId, kind, env.payload.item, env, true);
          if (op) ops.push(op);
        }
      }
      pushedCount += await commitDomainOps('notes', ops, conflictIds, cloudMap);
    }
  }

  // 5. Finance Transactions (conflict-preserving ledger + tombstone deletion sync + withdrawal preserved)
  if (toggles.transactions) {
    checkActive();
    const cloudMap = await adapter.listSubcollection<FinanceTransaction>(safeUid, 'transactions', SYNC_PAGE_SIZE);
    checkActive();
    pulledCount += cloudMap.size;
    if (mode === 'use_cloud') {
      nextState.transactions = Array.from(cloudMap.values())
        .filter((e) => !e.deleted)
        .map((e) => e.payload);
      for (const [id, env] of cloudMap.entries()) {
        syncedRevs.transactions[id] = env.revision;
        recordHashForDomain('transactions', id, env.deleted, env.payload);
        if (env.deleted) tombstones.transactions[id] = env.updatedAtIso || new Date().toISOString();
      }
      saveTombstones(safeUid, tombstones);
      saveSyncedRevisions(safeUid, syncedRevs);
      saveSyncedHashes(safeUid, syncedHashes);
    } else if (mode === 'upload_local') {
      const ops: SyncAdapterWriteOp[] = [];
      for (const tx of localState.transactions) {
        const safeId = sanitizeFirestoreId(tx.id, 'tx');
        const env = cloudMap.get(safeId);
        const normalizedTx = {...tx, id: safeId, type: normalizeFinanceTxType(tx.type)};
        if (shouldPushRevivedRecord(normalizedTx, env, true)) {
          const op = makeTransactionWriteOp(uid, tx, env, false);
          if (op) ops.push(op);
        }
      }
      for (const delId of Object.keys(tombstones.transactions)) {
        const env = cloudMap.get(delId);
        if (env && !env.deleted) {
          const op = makeTransactionWriteOp(uid, env.payload, env, true);
          if (op) ops.push(op);
        }
      }
      pushedCount += await commitDomainOps('transactions', ops, new Set(), cloudMap);
    } else {
      const res = mergeTransactionsDomain(
        localState.transactions,
        Array.from(cloudMap.values()),
        tombstones.transactions,
        syncedRevs.transactions,
        syncedHashes.transactions,
      );
      nextState.transactions = res.merged;
      tombstones.transactions = res.mergedTombstones;
      saveTombstones(safeUid, tombstones);
      conflicts.push(...res.conflicts);

      const conflictIds = new Set(res.conflicts.map((c) => sanitizeFirestoreId(c.recordId, 'tx')));
      const ops: SyncAdapterWriteOp[] = [];
      for (const tx of res.merged) {
        const safeId = sanitizeFirestoreId(tx.id, 'tx');
        if (conflictIds.has(safeId)) continue;
        const env = cloudMap.get(safeId);
        const normalizedTx = {...tx, id: safeId, type: normalizeFinanceTxType(tx.type)};
        if (shouldPushRevivedRecord(normalizedTx, env, true)) {
          const op = makeTransactionWriteOp(uid, tx, env, false);
          if (op) ops.push(op);
        }
      }
      for (const delId of Object.keys(tombstones.transactions)) {
        if (conflictIds.has(delId)) continue;
        const env = cloudMap.get(delId);
        if (env && !env.deleted) {
          const op = makeTransactionWriteOp(uid, env.payload, env, true);
          if (op) ops.push(op);
        }
      }
      pushedCount += await commitDomainOps('transactions', ops, conflictIds, cloudMap);
    }
  }

  // 6. Module Snapshots
  checkActive();
  const moduleSnapshots = await adapter.listModules(safeUid);
  checkActive();
  const modOps: SyncAdapterWriteOp[] = [];

  for (const key of ALL_SYNC_MODULE_KEYS) {
    if (!toggles[key]) continue;
    const cloudSnap = moduleSnapshots.get(key);
    if (cloudSnap) {
      pulledCount += 1;
      if (mode === 'use_cloud') {
        nextState = applyModuleSnapshotToState(nextState, key, cloudSnap.data, 'replace');
        continue;
      }
      if (mode === 'merge') {
        nextState = applyModuleSnapshotToState(nextState, key, cloudSnap.data, 'merge');
      }
    }

    const payload = buildModulePayload(nextState, key);
    if (estimateJsonBytes(payload) > MAX_FIRESTORE_DOC_BYTES) {
      skippedOversizedModules.push(key);
      continue;
    }

    const changed =
      !cloudSnap ||
      !areJsonEqual(payload, stripUndefinedDeep(cloudSnap.data));

    if (changed) {
      const nextRev = cloudSnap ? cloudSnap.revision + 1 : 1;
      if (!cloudSnap) {
        modOps.push({
          subcol: 'modules',
          id: key,
          revision: nextRev,
          mode: 'set',
          data: {
            uid: safeUid,
            moduleKey: key,
            revision: nextRev,
            deviceId,
            data: payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      } else {
        modOps.push({
          subcol: 'modules',
          id: key,
          revision: nextRev,
          mode: 'update',
          data: {
            revision: nextRev,
            deviceId,
            data: payload,
            updatedAt: serverTimestamp(),
          },
        });
      }
    }
  }

  if (modOps.length > 0) {
    checkActive();
    pushedCount += await adapter.commitOps(`users/${safeUid}/modules`, modOps, undefined, checkActive);
  }

  checkActive();
  saveTombstones(safeUid, tombstones);
  saveSyncedRevisions(safeUid, syncedRevs);
  saveSyncedHashes(safeUid, syncedHashes);
  savePersistedConflicts(safeUid, conflicts);
  const syncedAt = new Date().toISOString();
  saveLastSyncIso(safeUid, syncedAt);
  if (conflicts.length === 0 && skippedOversizedModules.length === 0) {
    clearSyncPending(safeUid);
  } else {
    markSyncPending(safeUid);
  }

  const coordinator = getSyncCoordinator();
  coordinator.publishEvent(safeUid, conflicts.length > 0 ? 'conflicts_updated' : 'sync_completed');

  return {
    mergedState: nextState,
    conflicts,
    pushedCount,
    pulledCount,
    syncedAt,
    skippedOversizedModules,
  };
  };

  if (internalOptions?.lockHeld) {
    return await runBody();
  }
  return await getSyncCoordinator().runExclusive(safeUid, 'sync_op', runBody);
}

export interface MigrationRunResult extends SyncRunResult {
  migrationStatus: Extract<MigrationProgressStatus, 'completed' | 'partial' | 'blocked_by_conflicts'>;
  alreadyCompleted?: boolean;
}

export interface MigrationDeps {
  adapter?: SyncBatchAdapter;
  fetchMeta?: (uid: string) => Promise<SyncMetaDoc | null>;
  saveMeta?: (
    uid: string,
    partial: {migrationStatus: SyncMetaDoc['migrationStatus']; enabledModules: SyncModuleToggles},
  ) => Promise<void>;
  verifyMetaExists?: (uid: string) => Promise<boolean>;
  lang?: Language;
}

/**
 * Resumable local-to-cloud migration with UID-scoped checkpoint tracking and verification read.
 * - Never marks migration as 'completed' while unresolved conflicts or skipped oversized modules remain.
 * - Preserves completed steps across interrupted/failed runs and avoids duplicate uploads on retries.
 * - Idempotent when migration has already completed cleanly with no pending work.
 * - Local IndexedDB data is NEVER deleted during migration.
 */
export async function runResumableMigration(
  uid: string,
  state: AppDataState,
  mode: MigrationMode,
  toggles: SyncModuleToggles,
  onProgress: (p: MigrationProgress) => void,
  guard?: SyncSessionGuard,
  deps?: MigrationDeps,
): Promise<MigrationRunResult> {
  const safeUid = assertValidUid(uid);
  return await getSyncCoordinator().runExclusive(safeUid, 'sync_op', async () => {
  const checkActive = () => assertGuardActive(safeUid, guard);
  const lang: Language = deps?.lang ?? state.settings?.language ?? 'uz';
  const uz = lang !== 'en';
  const adapter = deps?.adapter ?? defaultFirestoreAdapter;
  const fetchMetaFn = deps?.fetchMeta ?? fetchSyncMeta;
  const saveMetaFn = deps?.saveMeta ?? saveSyncMeta;
  const verifyMetaExistsFn =
    deps?.verifyMetaExists ??
    (async (targetUid: string) => {
      const verifySnap = await getDoc(doc(db, 'users', targetUid, 'syncState', 'meta'));
      return verifySnap.exists();
    });

  checkActive();

  const previousCkpt = loadMigrationCheckpoint(safeUid);
  const existingMeta = await fetchMetaFn(safeUid);
  checkActive();

  const persistedConflicts = loadPersistedConflicts(safeUid);
  const hasIncompleteCheckpoint = Boolean(
    previousCkpt && previousCkpt.status !== 'completed',
  );
  const hasSkippedFromCkpt = Boolean(previousCkpt && previousCkpt.skippedModules.length > 0);

  // Idempotent short-circuit if already cleanly migrated with zero unresolved work
  if (
    existingMeta?.migrationStatus === 'completed' &&
    !hasIncompleteCheckpoint &&
    !hasSkippedFromCkpt &&
    !hasPendingSync(safeUid) &&
    persistedConflicts.length === 0
  ) {
    const syncedAt = loadLastSyncIso(safeUid) || new Date().toISOString();
    onProgress({
      status: 'completed',
      stepLabel: uz
        ? 'Migratsiya allaqachon yakunlangan va tasdiqlangan.'
        : 'Migration is already completed and verified.',
      completedUnits: 4,
      totalUnits: 4,
      skippedModules: [],
      unresolvedConflictCount: 0,
    });
    return {
      mergedState: state,
      conflicts: [],
      pushedCount: 0,
      pulledCount: 0,
      syncedAt,
      skippedOversizedModules: [],
      migrationStatus: 'completed',
      alreadyCompleted: true,
    };
  }

  const isResuming = Boolean(previousCkpt && previousCkpt.mode === mode && previousCkpt.status !== 'completed');
  const completedSteps = new Set<string>(
    isResuming && previousCkpt ? previousCkpt.completedSteps : [],
  );

  onProgress({
    status: 'running',
    stepLabel: isResuming
      ? uz
        ? 'Migratsiya avvalgi bosqichdan davom ettirilmoqda...'
        : 'Resuming migration from last checkpoint...'
      : uz
      ? 'Bulut sinxronizatsiyasi tayyorlanmoqda...'
      : 'Preparing cloud migration...',
    completedUnits: completedSteps.has('meta_started') ? 2 : 1,
    totalUnits: 4,
  });

  if (!completedSteps.has('meta_started') || existingMeta?.migrationStatus !== 'in_progress') {
    await saveMetaFn(safeUid, {
      migrationStatus: 'in_progress',
      enabledModules: toggles,
    });
    checkActive();
    completedSteps.add('meta_started');
  }

  saveMigrationCheckpoint({
    uid: safeUid,
    mode,
    status: 'in_progress',
    completedSteps: Array.from(completedSteps),
    skippedModules: previousCkpt?.skippedModules ?? [],
    unresolvedConflictCount: previousCkpt?.unresolvedConflictCount ?? 0,
    updatedAt: new Date().toISOString(),
  });

  onProgress({
    status: 'running',
    stepLabel: uz
      ? 'Maʼlumotlar xavfsiz tekshirilmoqda va yuborilmoqda...'
      : 'Checking and syncing data safely...',
    completedUnits: 2,
    totalUnits: 4,
  });

  const syncMode = mode === 'merge_both' ? 'merge' : mode;
  let result: SyncRunResult;
  try {
    result = await performFullSync(safeUid, state, toggles, syncMode, adapter, guard, {lockHeld: true});
    checkActive();
  } catch (err) {
    const cancelled = err instanceof SyncCancelledError || (guard ? !guard.isActive() : false);
    const formatted = cancelled ? null : formatSyncError(err, lang);
    saveMigrationCheckpoint({
      uid: safeUid,
      mode,
      status: cancelled ? 'interrupted' : 'failed',
      completedSteps: Array.from(completedSteps),
      skippedModules: previousCkpt?.skippedModules ?? [],
      unresolvedConflictCount: loadPersistedConflicts(safeUid).length,
      lastError: formatted?.message,
      updatedAt: new Date().toISOString(),
    });
    if (!cancelled) {
      markSyncPending(safeUid);
      onProgress({
        status: 'failed',
        stepLabel: uz ? 'Migratsiya toʻxtadi.' : 'Migration failed.',
        completedUnits: completedSteps.size > 0 ? 2 : 1,
        totalUnits: 4,
        error: formatted?.message,
        skippedModules: previousCkpt?.skippedModules ?? [],
        unresolvedConflictCount: loadPersistedConflicts(safeUid).length,
      });
    }
    throw err;
  }

  completedSteps.add('sync_complete');

  onProgress({
    status: 'verifying',
    stepLabel: uz
      ? 'Yuborilgan yozuvlar tasdiqlanmoqda...'
      : 'Verifying migrated records...',
    completedUnits: 3,
    totalUnits: 4,
    skippedModules: result.skippedOversizedModules,
    unresolvedConflictCount: result.conflicts.length,
  });

  // Never mark migration completed if conflicts remain unresolved or oversized modules were skipped
  if (result.conflicts.length > 0) {
    await saveMetaFn(safeUid, {
      migrationStatus: 'in_progress',
      enabledModules: toggles,
    });
    checkActive();
    markSyncPending(safeUid);
    saveMigrationCheckpoint({
      uid: safeUid,
      mode,
      status: 'blocked_by_conflicts',
      completedSteps: Array.from(completedSteps),
      skippedModules: result.skippedOversizedModules,
      unresolvedConflictCount: result.conflicts.length,
      updatedAt: new Date().toISOString(),
    });
    onProgress({
      status: 'blocked_by_conflicts',
      stepLabel: uz
        ? `Migratsiya ${result.conflicts.length} ta ziddiyat sababli toʻliq yakunlanmadi.`
        : `Migration blocked by ${result.conflicts.length} unresolved conflict(s).`,
      completedUnits: 3,
      totalUnits: 4,
      skippedModules: result.skippedOversizedModules,
      unresolvedConflictCount: result.conflicts.length,
    });
    return {
      ...result,
      migrationStatus: 'blocked_by_conflicts',
    };
  }

  if (result.skippedOversizedModules.length > 0) {
    await saveMetaFn(safeUid, {
      migrationStatus: 'in_progress',
      enabledModules: toggles,
    });
    checkActive();
    markSyncPending(safeUid);
    saveMigrationCheckpoint({
      uid: safeUid,
      mode,
      status: 'partial',
      completedSteps: Array.from(completedSteps),
      skippedModules: result.skippedOversizedModules,
      unresolvedConflictCount: 0,
      updatedAt: new Date().toISOString(),
    });
    onProgress({
      status: 'partial',
      stepLabel: uz
        ? `Qisman yakunlandi: hajmi katta modullar oʻtkazib yuborildi (${result.skippedOversizedModules.join(', ')}).`
        : `Partially migrated: oversized modules skipped (${result.skippedOversizedModules.join(', ')}).`,
      completedUnits: 3,
      totalUnits: 4,
      skippedModules: result.skippedOversizedModules,
      unresolvedConflictCount: 0,
    });
    return {
      ...result,
      migrationStatus: 'partial',
    };
  }

  // Verification read before declaring full completion
  await saveMetaFn(safeUid, {
    migrationStatus: 'completed',
    enabledModules: toggles,
  });
  checkActive();
  const verified = await verifyMetaExistsFn(safeUid);
  checkActive();
  if (!verified) {
    saveMigrationCheckpoint({
      uid: safeUid,
      mode,
      status: 'failed',
      completedSteps: Array.from(completedSteps),
      skippedModules: [],
      unresolvedConflictCount: 0,
      lastError: uz
        ? 'Migratsiyani tasdiqlab boʻlmadi. Qayta urinib koʻring.'
        : 'Migration verification read failed. Please retry.',
      updatedAt: new Date().toISOString(),
    });
    markSyncPending(safeUid);
    throw new Error('Migration verification read failed.');
  }

  clearMigrationCheckpoint(safeUid);
  clearSyncPending(safeUid);
  getSyncCoordinator().publishEvent(safeUid, 'migration_updated');
  onProgress({
    status: 'completed',
    stepLabel: uz
      ? 'Migratsiya muvaffaqiyatli tasdiqlandi.'
      : 'Migration completed and verified.',
    completedUnits: 4,
    totalUnits: 4,
    skippedModules: [],
    unresolvedConflictCount: 0,
  });
  return {
    ...result,
    migrationStatus: 'completed',
  };
  });
}

/**
 * Resolves an explicit sync conflict by applying either the local or cloud version
 * and pushing the confirmed winner to Firestore. Handles both Brain Notes and Quick Captures.
 */
export async function resolveAndPushConflict(
  uid: string,
  state: AppDataState,
  conflict: SyncConflict,
  choice: 'local' | 'cloud',
  adapter: SyncBatchAdapter = defaultFirestoreAdapter,
  guard?: SyncSessionGuard,
): Promise<AppDataState> {
  const safeUid = assertValidUid(uid);
  return await getSyncCoordinator().runExclusive(safeUid, 'sync_op', async () => {
  const checkActive = () => assertGuardActive(safeUid, guard);
  checkActive();

  const deviceId = getOrCreateDeviceId();
  const nextState = {...state};
  const syncedRevs = loadSyncedRevisions(safeUid);
  const syncedHashes = loadSyncedHashes(safeUid);
  const tombstones = loadTombstones(safeUid);
  const isAcceptingCloudDeletion =
    choice === 'cloud' &&
    (conflict.conflictKind === 'delete_vs_edit' ||
      Boolean((conflict.cloudValue as {__deleted?: boolean} | undefined)?.__deleted));

  const isKeepingLocalDeletion =
    choice === 'local' &&
    (conflict.conflictKind === 'local_delete_vs_cloud_edit' ||
      Boolean((conflict.localValue as {__deleted?: boolean} | undefined)?.__deleted));

  const upsertById = <T extends {id: string}>(
    list: T[],
    item: T,
    safeId: string,
    prefix: string,
  ): T[] => {
    const idx = list.findIndex((x) => sanitizeFirestoreId(x.id, prefix) === safeId);
    if (idx === -1) return [...list, item];
    const copy = [...list];
    copy[idx] = item;
    return copy;
  };

  const clearPersistedConflict = () => {
    const remaining = loadPersistedConflicts(safeUid).filter((c) => c.id !== conflict.id);
    savePersistedConflicts(safeUid, remaining);
    const ckpt = loadMigrationCheckpoint(safeUid);
    if (ckpt) {
      saveMigrationCheckpoint({
        ...ckpt,
        unresolvedConflictCount: remaining.length,
        updatedAt: new Date().toISOString(),
      });
    }
    getSyncCoordinator().publishEvent(safeUid, 'conflicts_updated');
  };

  const getSnap =
    adapter.getDocSnapshot ??
    (async (targetUid, subcol, docId) => {
      const snap = await getDoc(doc(db, 'users', targetUid, subcol, docId));
      if (!snap.exists()) return {exists: false, revision: 0};
      const data = snap.data() as Record<string, unknown>;
      return {exists: true, revision: Number(data?.revision) || 1, data};
    });

  const removeFromLocalState = (domain: keyof TombstoneMap, safeId: string) => {
    if (domain === 'tasks') {
      nextState.tasks = nextState.tasks.filter((t) => sanitizeFirestoreId(t.id, 'task') !== safeId);
    } else if (domain === 'habits') {
      nextState.habits = nextState.habits.filter((h) => sanitizeFirestoreId(h.id, 'habit') !== safeId);
    } else if (domain === 'journal') {
      nextState.journalEntries = nextState.journalEntries.filter(
        (j) => sanitizeFirestoreId(j.id, 'journal') !== safeId,
      );
    } else if (domain === 'transactions') {
      nextState.transactions = nextState.transactions.filter(
        (tx) => sanitizeFirestoreId(tx.id, 'tx') !== safeId,
      );
    } else if (domain === 'notes') {
      nextState.brainNotes = nextState.brainNotes.filter(
        (n) => sanitizeFirestoreId(n.id, 'note') !== safeId,
      );
      nextState.quickCaptures = nextState.quickCaptures.filter(
        (q) => sanitizeFirestoreId(q.id, 'note') !== safeId,
      );
    }
  };

  if (isKeepingLocalDeletion) {
    const domain = conflict.domain;
    const prefixMap: Record<keyof TombstoneMap, string> = {
      tasks: 'task',
      habits: 'habit',
      journal: 'journal',
      notes: 'note',
      transactions: 'tx',
    };
    const prefix = prefixMap[domain];
    const id = sanitizeFirestoreId(conflict.recordId, prefix);
    const snap = await getSnap(safeUid, domain, id);
    checkActive();

    const cloudPayloadRaw = (snap.data?.payload ?? conflict.cloudValue) as Record<string, unknown>;
    let deleteOp: SyncAdapterWriteOp | null = null;
    const envMeta = snap.exists
      ? {id, deleted: false, revision: snap.revision, payload: cloudPayloadRaw as never}
      : undefined;

    if (domain === 'tasks') {
      deleteOp = makeTaskWriteOp(safeUid, {...(cloudPayloadRaw as unknown as TaskItem), id}, envMeta, true, deviceId);
    } else if (domain === 'habits') {
      deleteOp = makeHabitWriteOp(safeUid, {...(cloudPayloadRaw as unknown as HabitItem), id}, envMeta, true);
    } else if (domain === 'journal') {
      deleteOp = makeJournalWriteOp(safeUid, {...(cloudPayloadRaw as unknown as JournalEntry), id}, envMeta, true);
    } else if (domain === 'transactions') {
      const txPayload = cloudPayloadRaw as unknown as FinanceTransaction;
      const txType = normalizeFinanceTxType(txPayload?.type ?? snap.data?.txType);
      deleteOp = makeTransactionWriteOp(safeUid, {...txPayload, id, type: txType}, envMeta, true);
    } else if (domain === 'notes') {
      const noteEnv = cloudPayloadRaw as {kind?: 'brain' | 'quick'; item?: BrainNote | QuickCaptureItem};
      const kind: 'brain' | 'quick' =
        noteEnv?.kind === 'quick' || snap.data?.kind === 'quick' ? 'quick' : 'brain';
      const item = (noteEnv?.item ?? {id, title: '', content: ''}) as BrainNote | QuickCaptureItem;
      deleteOp = makeNoteWriteOp(safeUid, id, kind, item, envMeta, true);
    }

    if (deleteOp) {
      await adapter.commitOps(`users/${safeUid}/${domain}`, [deleteOp], undefined, checkActive);
      checkActive();
      syncedRevs[domain][id] = deleteOp.revision;
    } else if (snap.exists) {
      syncedRevs[domain][id] = snap.revision;
    }

    tombstones[domain][id] = conflict.localDeletedAt || new Date().toISOString();
    delete syncedHashes[domain][id];
    saveTombstones(safeUid, tombstones);
    saveSyncedRevisions(safeUid, syncedRevs);
    saveSyncedHashes(safeUid, syncedHashes);
    clearPersistedConflict();
    removeFromLocalState(domain, id);
    return nextState;
  }

  if (isAcceptingCloudDeletion) {
    const domain = conflict.domain;
    const prefixMap: Record<keyof TombstoneMap, string> = {
      tasks: 'task',
      habits: 'habit',
      journal: 'journal',
      notes: 'note',
      transactions: 'tx',
    };
    const prefix = prefixMap[domain];
    const id = sanitizeFirestoreId(conflict.recordId, prefix);
    const snap = await getSnap(safeUid, domain, id);
    checkActive();
    tombstones[domain][id] = conflict.cloudDeletedAt || new Date().toISOString();
    if (snap.exists) {
      syncedRevs[domain][id] = snap.revision;
    }
    delete syncedHashes[domain][id];
    saveTombstones(safeUid, tombstones);
    saveSyncedRevisions(safeUid, syncedRevs);
    saveSyncedHashes(safeUid, syncedHashes);
    clearPersistedConflict();
    removeFromLocalState(domain, id);
    return nextState;
  }

  const chosen = choice === 'local' ? conflict.localValue : conflict.cloudValue;

  if (conflict.domain === 'tasks') {
    const task = chosen as unknown as TaskItem;
    const id = sanitizeFirestoreId(task.id, 'task');
    const payload = stripUndefinedDeep({...task, id});
    const snap = await getSnap(safeUid, 'tasks', id);
    checkActive();
    const nextRev = snap.exists ? snap.revision + 1 : 1;
    await adapter.commitOps(`users/${safeUid}/tasks`, [
      {
        subcol: 'tasks',
        id,
        revision: nextRev,
        mode: snap.exists ? 'update' : 'set',
        data: snap.exists
          ? {
              title: (task.title || '').slice(0, 300),
              date: (task.date || '').slice(0, 16),
              completed: Boolean(task.completed),
              deleted: false,
              revision: nextRev,
              payload,
              deviceId,
              updatedAt: serverTimestamp(),
            }
          : {
              uid: safeUid,
              id,
              title: (task.title || '').slice(0, 300),
              date: (task.date || '').slice(0, 16),
              completed: Boolean(task.completed),
              deleted: false,
              revision: nextRev,
              payload,
              deviceId,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
      },
    ], undefined, checkActive);
    checkActive();
    delete tombstones.tasks[id];
    syncedRevs.tasks[id] = nextRev;
    syncedHashes.tasks[id] = computeSyncRecordHash(payload);
    saveTombstones(safeUid, tombstones);
    saveSyncedRevisions(safeUid, syncedRevs);
    saveSyncedHashes(safeUid, syncedHashes);
    clearPersistedConflict();
    nextState.tasks = upsertById(nextState.tasks, task, id, 'task');
  } else if (conflict.domain === 'habits') {
    const habit = chosen as unknown as HabitItem;
    const id = sanitizeFirestoreId(habit.id, 'habit');
    const completedDates = Array.isArray(habit.completedDates) ? habit.completedDates.slice(-1900) : [];
    const payload = stripUndefinedDeep({...habit, id, completedDates});
    const snap = await getSnap(safeUid, 'habits', id);
    checkActive();
    const nextRev = snap.exists ? snap.revision + 1 : 1;
    await adapter.commitOps(`users/${safeUid}/habits`, [
      {
        subcol: 'habits',
        id,
        revision: nextRev,
        mode: snap.exists ? 'update' : 'set',
        data: snap.exists
          ? {
              title: (habit.title || '').slice(0, 200),
              completedDates,
              deleted: false,
              revision: nextRev,
              payload,
              updatedAt: serverTimestamp(),
            }
          : {
              uid: safeUid,
              id,
              title: (habit.title || '').slice(0, 200),
              completedDates,
              deleted: false,
              revision: nextRev,
              payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
      },
    ], undefined, checkActive);
    checkActive();
    delete tombstones.habits[id];
    syncedRevs.habits[id] = nextRev;
    syncedHashes.habits[id] = computeSyncRecordHash(payload);
    saveTombstones(safeUid, tombstones);
    saveSyncedRevisions(safeUid, syncedRevs);
    saveSyncedHashes(safeUid, syncedHashes);
    clearPersistedConflict();
    nextState.habits = upsertById(nextState.habits, habit, id, 'habit');
  } else if (conflict.domain === 'journal') {
    const entry = chosen as unknown as JournalEntry;
    const id = sanitizeFirestoreId(entry.id, 'journal');
    const payload = stripUndefinedDeep({...entry, id});
    const snap = await getSnap(safeUid, 'journal', id);
    checkActive();
    const nextRev = snap.exists ? snap.revision + 1 : 1;
    await adapter.commitOps(`users/${safeUid}/journal`, [
      {
        subcol: 'journal',
        id,
        revision: nextRev,
        mode: snap.exists ? 'update' : 'set',
        data: snap.exists
          ? {
              date: (entry.date || '').slice(0, 16),
              deleted: false,
              revision: nextRev,
              payload,
              updatedAt: serverTimestamp(),
            }
          : {
              uid: safeUid,
              id,
              date: (entry.date || '').slice(0, 16),
              deleted: false,
              revision: nextRev,
              payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
      },
    ], undefined, checkActive);
    checkActive();
    delete tombstones.journal[id];
    syncedRevs.journal[id] = nextRev;
    syncedHashes.journal[id] = computeSyncRecordHash(payload);
    saveTombstones(safeUid, tombstones);
    saveSyncedRevisions(safeUid, syncedRevs);
    saveSyncedHashes(safeUid, syncedHashes);
    clearPersistedConflict();
    nextState.journalEntries = upsertById(nextState.journalEntries, entry, id, 'journal');
  } else if (conflict.domain === 'transactions') {
    const rawTx = chosen as unknown as FinanceTransaction;
    const id = sanitizeFirestoreId(rawTx.id, 'tx');
    const txType = normalizeFinanceTxType(rawTx.type);
    const tx: FinanceTransaction = {...rawTx, id: rawTx.id, type: txType};
    const payload = stripUndefinedDeep({...tx, id, type: txType});
    const snap = await getSnap(safeUid, 'transactions', id);
    checkActive();
    const nextRev = snap.exists ? snap.revision + 1 : 1;
    await adapter.commitOps(`users/${safeUid}/transactions`, [
      {
        subcol: 'transactions',
        id,
        revision: nextRev,
        mode: snap.exists ? 'update' : 'set',
        data: snap.exists
          ? {
              date: (tx.date || '').slice(0, 16),
              txType,
              amount: Math.max(0, Number(tx.amount) || 0),
              deleted: false,
              revision: nextRev,
              payload,
              updatedAt: serverTimestamp(),
            }
          : {
              uid: safeUid,
              id,
              date: (tx.date || '').slice(0, 16),
              txType,
              amount: Math.max(0, Number(tx.amount) || 0),
              deleted: false,
              revision: nextRev,
              payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
      },
    ], undefined, checkActive);
    checkActive();
    delete tombstones.transactions[id];
    syncedRevs.transactions[id] = nextRev;
    syncedHashes.transactions[id] = computeSyncRecordHash(payload);
    saveTombstones(safeUid, tombstones);
    saveSyncedRevisions(safeUid, syncedRevs);
    saveSyncedHashes(safeUid, syncedHashes);
    clearPersistedConflict();
    nextState.transactions = upsertById(nextState.transactions, tx, id, 'tx');
  } else if (conflict.domain === 'notes') {
    const envelope = chosen as
      | {kind: 'brain'; item: BrainNote}
      | {kind: 'quick'; item: QuickCaptureItem};
    const kind = envelope.kind === 'quick' ? 'quick' : 'brain';
    const item = envelope.item;
    const id = sanitizeFirestoreId(item.id, 'note');
    const payload = stripUndefinedDeep({kind, item: {...item, id}});
    const snap = await getSnap(safeUid, 'notes', id);
    checkActive();
    const nextRev = snap.exists ? snap.revision + 1 : 1;
    await adapter.commitOps(`users/${safeUid}/notes`, [
      {
        subcol: 'notes',
        id,
        revision: nextRev,
        mode: snap.exists ? 'update' : 'set',
        data: snap.exists
          ? {
              kind,
              deleted: false,
              revision: nextRev,
              payload,
              updatedAt: serverTimestamp(),
            }
          : {
              uid: safeUid,
              id,
              kind,
              deleted: false,
              revision: nextRev,
              payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
      },
    ], undefined, checkActive);
    checkActive();
    delete tombstones.notes[id];
    syncedRevs.notes[id] = nextRev;
    syncedHashes.notes[id] = computeSyncRecordHash(payload);
    saveTombstones(safeUid, tombstones);
    saveSyncedRevisions(safeUid, syncedRevs);
    saveSyncedHashes(safeUid, syncedHashes);
    clearPersistedConflict();
    if (kind === 'quick') {
      nextState.quickCaptures = upsertById(nextState.quickCaptures, item as QuickCaptureItem, id, 'note');
    } else {
      nextState.brainNotes = upsertById(nextState.brainNotes, item as BrainNote, id, 'note');
    }
  }

  return nextState;
  });
}

export function exportAccountDataJson(state: AppDataState, profile: UserProfileDoc | null): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'MY LIFE OS',
      schemaVersion: state.version,
      profile,
      data: state,
    },
    null,
    2,
  );
}

export type AccountDeletionStage =
  | 'validation'
  | 'reauth_check'
  | 'cloud_subcollections'
  | 'core_docs'
  | 'auth_user'
  | 'local_cleanup';

export class AccountDeletionError extends Error {
  public readonly code: string;
  public readonly stage: AccountDeletionStage;
  public readonly deletedDocs: number;
  public readonly remainingCollections: string[];
  public readonly authDeleted: boolean;
  public readonly localCleaned: boolean;
  public readonly recoverable: boolean;

  constructor(params: {
    code: string;
    message: string;
    stage: AccountDeletionStage;
    deletedDocs: number;
    remainingCollections?: string[];
    authDeleted?: boolean;
    localCleaned?: boolean;
    recoverable?: boolean;
  }) {
    super(params.message);
    this.name = 'AccountDeletionError';
    this.code = params.code;
    this.stage = params.stage;
    this.deletedDocs = params.deletedDocs;
    this.remainingCollections = params.remainingCollections ?? [];
    this.authDeleted = Boolean(params.authDeleted);
    this.localCleaned = Boolean(params.localCleaned);
    this.recoverable = params.recoverable ?? true;
  }
}

export interface DeleteAccountOptions {
  reauthenticatedJustNow?: boolean;
  maxDeleteRoundsPerCollection?: number;
  recentAuthMaxAgeMs?: number;
  now?: () => number;
}

export interface DeleteAccountDeps {
  verifyRecentAuth?: (user: User, options?: DeleteAccountOptions) => Promise<void>;
  deleteSubcollectionBatch?: (
    uid: string,
    subcol: string,
    pageSize: number,
    afterId: string | null,
  ) => Promise<{deletedCount: number; lastId: string | null; hasMore: boolean}>;
  deleteCoreDoc?: (path: string) => Promise<void>;
  deleteAuthUser?: (user: User) => Promise<void>;
  clearLocalMetadata?: (uid: string) => void;
  deleteLocalState?: (uid: string) => Promise<void>;
}

const ACCOUNT_DELETE_SUBCOLLECTIONS = [
  'tasks',
  'habits',
  'journal',
  'notes',
  'transactions',
  'modules',
] as const;

const RECENT_AUTH_MAX_AGE_MS = 5 * 60 * 1000;
const DELETE_PAGE_SIZE = 250;
const DEFAULT_MAX_DELETE_ROUNDS = 500; // Safety ceiling: up to 125,000 docs per collection

function isNotFoundError(error: unknown): boolean {
  const code = (extractErrorCode(error) || '').toLowerCase();
  return code === 'not-found' || code === 'firestore/not-found';
}

async function defaultVerifyRecentAuth(
  user: User,
  options?: DeleteAccountOptions,
): Promise<void> {
  const nowMs = options?.now ? options.now() : Date.now();
  const maxAgeMs = options?.recentAuthMaxAgeMs ?? RECENT_AUTH_MAX_AGE_MS;
  if (options?.reauthenticatedJustNow) return;

  const maybeGetTokenResult = (user as {getIdTokenResult?: (forceRefresh?: boolean) => Promise<{authTime?: string}>}).getIdTokenResult;
  if (typeof maybeGetTokenResult === 'function') {
    const tokenResult = await maybeGetTokenResult.call(user, true);
    const authTimeMs = tokenResult?.authTime ? Date.parse(tokenResult.authTime) : NaN;
    if (!Number.isNaN(authTimeMs) && nowMs - authTimeMs > maxAgeMs) {
      const err = new Error('Recent authentication required.') as Error & {code?: string};
      err.code = 'auth/requires-recent-login';
      throw err;
    }
    return;
  }

  const lastSignInMs = user.metadata?.lastSignInTime
    ? Date.parse(user.metadata.lastSignInTime)
    : NaN;
  if (!Number.isNaN(lastSignInMs) && nowMs - lastSignInMs > maxAgeMs) {
    const err = new Error('Recent authentication required.') as Error & {code?: string};
    err.code = 'auth/requires-recent-login';
    throw err;
  }
}

/**
 * Deletes every document in a user subcollection using deterministic documentId() cursor pagination.
 * Throws AccountDeletionError instead of silently stopping if documents still remain after maxRounds.
 */
async function defaultDeleteSubcollectionBatch(
  uid: string,
  subcol: string,
  pageSize: number,
  afterId: string | null,
): Promise<{deletedCount: number; lastId: string | null; hasMore: boolean}> {
  const q: Query<DocumentData> = afterId
    ? query(
        collection(db, 'users', uid, subcol),
        where('uid', '==', uid),
        orderBy(documentId()),
        startAfter(afterId),
        limit(pageSize),
      )
    : query(
        collection(db, 'users', uid, subcol),
        where('uid', '==', uid),
        orderBy(documentId()),
        limit(pageSize),
      );
  const snap = await getDocs(q);
  if (snap.empty) {
    return {deletedCount: 0, lastId: null, hasMore: false};
  }
  const batch = writeBatch(db);
  snap.forEach((d) => batch.delete(d.ref));
  await batch.commit();
  const tail = snap.docs[snap.docs.length - 1];
  return {
    deletedCount: snap.size,
    lastId: tail?.id ?? null,
    hasMore: snap.size >= pageSize,
  };
}

async function deleteSubcollectionPaginated(
  uid: string,
  subcol: string,
  deleteBatchFn: NonNullable<DeleteAccountDeps['deleteSubcollectionBatch']>,
  maxRounds: number,
): Promise<{deletedCount: number; complete: boolean}> {
  let deletedTotal = 0;
  let afterId: string | null = null;
  let hasMore = true;
  let round = 0;

  while (hasMore && round < maxRounds) {
    const res = await deleteBatchFn(uid, subcol, DELETE_PAGE_SIZE, afterId);
    deletedTotal += res.deletedCount;
    round += 1;
    if (res.deletedCount === 0 || !res.hasMore) {
      hasMore = false;
      break;
    }
    if (!res.lastId || res.lastId === afterId) {
      return {deletedCount: deletedTotal, complete: false};
    }
    afterId = res.lastId;
  }

  // If loop stopped at maxRounds while hasMore is still true, probe once to confirm completion
  if (hasMore) {
    const probe = await deleteBatchFn(uid, subcol, 1, afterId);
    deletedTotal += probe.deletedCount;
    if (probe.deletedCount > 0) {
      return {deletedCount: deletedTotal, complete: false};
    }
  }

  return {deletedCount: deletedTotal, complete: true};
}

export interface DeleteAccountResult {
  deletedDocs: number;
  authDeleted: boolean;
  localCleaned: boolean;
}

/**
 * Safe, auditable account deletion workflow:
 * 1) Validates UID, acquires exclusive UID-scoped sync_op lock, and immediately invalidates
 *    any active sync session before destructive ops.
 * 2) Verifies recent authentication BEFORE deleting any cloud documents (prevents partial wipe).
 * 3) Re-verifies recent authentication during long-running deletions whenever elapsed time
 *    exceeds recentAuthMaxAgeMs (never weakens Firebase Auth recent-login enforcement).
 * 4) Deletes all verified-owner cloud subcollections via deterministic cursor pagination without
 *    silently truncating at 12,500 docs. Throws AccountDeletionError if incomplete.
 * 5) Releases claimed username and deletes syncState/meta, profile/main, private/account
 *    (ignoring only not-found errors).
 * 6) Deletes the Firebase Auth user account itself (only after cloud cleanup finished completely).
 * 7) Cleans local UID-scoped sync metadata & local app state ONLY after Auth deletion succeeds
 *    and publishes 'account_deleted' to sibling tabs for the same UID.
 */
export async function deleteAccountAndCloudData(
  user: User,
  username?: string,
  options?: DeleteAccountOptions,
  deps?: DeleteAccountDeps,
): Promise<DeleteAccountResult> {
  const uid = assertValidUid(user?.uid);
  // Immediately cancel any active/in-flight sync operations before any destructive step
  setActiveSyncSession(null);

  return await getSyncCoordinator().runExclusive(uid, 'sync_op', async () => {
    const nowFn = options?.now ?? (() => Date.now());
    const maxAuthAgeMs = Math.max(1, options?.recentAuthMaxAgeMs ?? RECENT_AUTH_MAX_AGE_MS);
    const verifyRecentAuth = deps?.verifyRecentAuth ?? defaultVerifyRecentAuth;
    const deleteBatchFn = deps?.deleteSubcollectionBatch ?? defaultDeleteSubcollectionBatch;
    const deleteCoreDocFn =
      deps?.deleteCoreDoc ??
      (async (path: string) => {
        const segments = path.split('/').filter(Boolean);
        if (segments.length === 2) {
          await deleteDoc(doc(db, segments[0], segments[1]));
        } else if (segments.length === 4) {
          await deleteDoc(doc(db, segments[0], segments[1], segments[2], segments[3]));
        } else {
          throw new Error('Invalid core document path for deletion.');
        }
      });
    const deleteAuthUserFn = deps?.deleteAuthUser ?? ((target: User) => deleteUser(target));
    const clearLocalMetadataFn = deps?.clearLocalMetadata ?? clearUserSyncMetadata;
    const deleteLocalStateFn = deps?.deleteLocalState ?? deleteUserAppState;
    const maxRounds = Math.max(1, options?.maxDeleteRoundsPerCollection ?? DEFAULT_MAX_DELETE_ROUNDS);

    let deletedDocs = 0;
    let lastAuthVerifiedAt = 0;

    const assertRecentAuthStillValid = async (
      stage: AccountDeletionStage,
      remainingCollections: string[],
      forceFreshCheck: boolean,
    ) => {
      if (forceFreshCheck || nowFn() - lastAuthVerifiedAt > maxAuthAgeMs) {
        try {
          // On re-check after elapsed time, never bypass with initial reauthenticatedJustNow flag
          await verifyRecentAuth(
            user,
            forceFreshCheck ? options : {...options, reauthenticatedJustNow: false},
          );
          lastAuthVerifiedAt = nowFn();
        } catch (err) {
          const code =
            extractErrorCode(err) || (err as {code?: string})?.code || 'auth/requires-recent-login';
          throw new AccountDeletionError({
            code,
            message: 'Recent authentication is required before continuing account deletion.',
            stage,
            deletedDocs,
            remainingCollections,
            authDeleted: false,
            localCleaned: false,
            recoverable: true,
          });
        }
      }
    };

    // Step 1: Verify recent auth BEFORE deleting a single cloud document
    await assertRecentAuthStillValid(
      'reauth_check',
      user.emailVerified ? [...ACCOUNT_DELETE_SUBCOLLECTIONS] : [],
      true,
    );

    // Step 2: Delete all verified-owner subcollections via cursor pagination
    if (user.emailVerified) {
      for (let idx = 0; idx < ACCOUNT_DELETE_SUBCOLLECTIONS.length; idx++) {
        const remainingCols = [...ACCOUNT_DELETE_SUBCOLLECTIONS.slice(idx)];
        // Re-check recent auth if deletion has been running longer than maxAuthAgeMs
        if (idx > 0) {
          await assertRecentAuthStillValid('cloud_subcollections', remainingCols, false);
        }
        const subcol = ACCOUNT_DELETE_SUBCOLLECTIONS[idx];
        try {
          const res = await deleteSubcollectionPaginated(uid, subcol, deleteBatchFn, maxRounds);
          deletedDocs += res.deletedCount;
          if (!res.complete) {
            throw new AccountDeletionError({
              code: 'account-delete-incomplete',
              message: 'Account deletion could not finish clearing all cloud records. Retry deletion.',
              stage: 'cloud_subcollections',
              deletedDocs,
              remainingCollections: remainingCols,
              authDeleted: false,
              localCleaned: false,
              recoverable: true,
            });
          }
        } catch (err) {
          if (err instanceof AccountDeletionError) throw err;
          const code = extractErrorCode(err) || 'account-delete-incomplete';
          throw new AccountDeletionError({
            code,
            message: 'Account deletion stopped before completing cloud data removal.',
            stage: 'cloud_subcollections',
            deletedDocs,
            remainingCollections: remainingCols,
            authDeleted: false,
            localCleaned: false,
            recoverable: true,
          });
        }
      }
    }

    // Step 3: Release username claim and delete core account documents (ignore only not-found)
    const coreDocPaths: string[] = [];
    if (username && /^[a-z0-9_]{3,30}$/.test(username)) {
      coreDocPaths.push(`usernames/${username}`);
    }
    coreDocPaths.push(
      `users/${uid}/syncState/meta`,
      `users/${uid}/profile/main`,
      `users/${uid}/private/account`,
    );

    for (const path of coreDocPaths) {
      try {
        await deleteCoreDocFn(path);
        deletedDocs += 1;
      } catch (err) {
        if (isNotFoundError(err)) continue;
        const code = extractErrorCode(err) || 'account-delete-incomplete';
        throw new AccountDeletionError({
          code,
          message: 'Account deletion could not remove account metadata documents.',
          stage: 'core_docs',
          deletedDocs,
          authDeleted: false,
          localCleaned: false,
          recoverable: true,
        });
      }
    }

    // Re-verify recent auth before deleting Firebase Auth user if deletion took too long
    await assertRecentAuthStillValid('auth_user', [], false);

    // Step 4: Delete Firebase Auth user (only after cloud cleanup finished completely)
    try {
      await deleteAuthUserFn(user);
    } catch (err) {
      const rawCode = (err as {code?: string})?.code;
      const code =
        typeof rawCode === 'string' && rawCode.startsWith('auth/')
          ? rawCode
          : extractErrorCode(err) || 'account-delete-incomplete';
      throw new AccountDeletionError({
        code,
        message: 'Cloud data was removed, but deleting the authentication account failed.',
        stage: 'auth_user',
        deletedDocs,
        authDeleted: false,
        localCleaned: false,
        recoverable: true,
      });
    }

    // Step 5: Clear local UID-scoped metadata & state strictly AFTER Auth deletion succeeded
    try {
      clearLocalMetadataFn(uid);
      await deleteLocalStateFn(uid);
    } catch {
      throw new AccountDeletionError({
        code: 'account-delete-incomplete',
        message: 'Account was deleted in the cloud, but local device cleanup did not finish.',
        stage: 'local_cleanup',
        deletedDocs,
        authDeleted: true,
        localCleaned: false,
        recoverable: true,
      });
    }

    getSyncCoordinator().publishEvent(uid, 'account_deleted');
    return {deletedDocs, authDeleted: true, localCleaned: true};
  });
}

export const SYNC_MODULE_META: {
  key: SyncCollectionKey;
  labelUz: string;
  labelEn: string;
  descUz: string;
  descEn: string;
}[] = [
  {
    key: 'tasks',
    labelUz: 'Vazifalar',
    labelEn: 'Tasks',
    descUz: 'Rejalar va oʻchirilgan yozuvlar holati',
    descEn: 'Task items with soft-delete tombstone sync',
  },
  {
    key: 'habits',
    labelUz: 'Odatlar',
    labelEn: 'Habits',
    descUz: 'Barcha bajarilgan sanalar birlashtiriladi',
    descEn: 'All completed dates unioned without loss',
  },
  {
    key: 'journal',
    labelUz: 'Kundalik',
    labelEn: 'Journal',
    descUz: 'Tahrirlar himoyalangan, ziddiyatlar koʻrsatiladi',
    descEn: 'Protected edits with explicit conflict prompts',
  },
  {
    key: 'notes',
    labelUz: 'Ikkinchi miya va tezkor eslatmalar',
    labelEn: 'Notes & Quick Captures',
    descUz: 'Shaxsiy qaydlar va gʻoyalar',
    descEn: 'Private knowledge notes and quick captures',
  },
  {
    key: 'transactions',
    labelUz: 'Moliya amaliyotlari',
    labelEn: 'Finance Transactions',
    descUz: 'Sokin ustidan yozishdan himoyalangan daftar',
    descEn: 'Protected ledger preventing silent overwrites',
  },
  {
    key: 'settings',
    labelUz: 'Sozlamalar va koʻrinish',
    labelEn: 'Settings & Preferences',
    descUz: 'Til, mavzu, bosh sahifa tartibi (PIN kodsiz)',
    descEn: 'Language, theme, layout (local PIN excluded)',
  },
  {
    key: 'goals',
    labelUz: 'Maqsadlar va qarorlar',
    labelEn: 'Goals & Decisions',
    descUz: 'Hayotiy maqsadlar va tahlillar',
    descEn: 'Life goals, financial targets, decisions',
  },
  {
    key: 'fitness',
    labelUz: 'Fitness tarixi',
    labelEn: 'Fitness History',
    descUz: 'Mashqlar, vazn, ovqatlanish va tiklanish',
    descEn: 'Workout history, weights, meals, recovery',
  },
  {
    key: 'learning',
    labelUz: 'Taʼlim akademiyalari',
    labelEn: 'Learning Academies',
    descUz: 'Ingliz, Arab va ILM taraqqiyoti (XP saqlanadi)',
    descEn: 'English, Arabic & ILM progress (max XP preserved)',
  },
  {
    key: 'books',
    labelUz: 'Kitoblar metamaʼlumoti',
    labelEn: 'Books Metadata',
    descUz: 'Oʻqish taraqqiyoti (PDF/audio fayllar yuborilmaydi)',
    descEn: 'Reading progress only (no heavy PDF/audio blobs)',
  },
  {
    key: 'finance',
    labelUz: 'Aktivlar va moliyaviy maqsadlar',
    labelEn: 'Assets & Financial Goals',
    descUz: 'Kapital va jamgʻarma maqsadlari',
    descEn: 'Assets and savings target records',
  },
  {
    key: 'projects',
    labelUz: 'Loyihalar va koʻnikmalar',
    labelEn: 'Projects & Skills',
    descUz: 'Loyiha vazifalari va koʻnikma daraxti',
    descEn: 'Project boards, milestones, skill tree',
  },
  {
    key: 'qaza',
    labelUz: 'Qazo va ibodat qaydlari',
    labelEn: 'Qaza & Worship',
    descUz: 'Qazo namoz hisobi va izohlar',
    descEn: 'Qaza logs, targets, and worship checklist',
  },
  {
    key: 'aiChats',
    labelUz: 'AI suhbatlar (ixtiyoriy)',
    labelEn: 'AI Chats (opt-in)',
    descUz: 'Ruxsat berilgan suhbatlar va xotira (standart oʻchiq)',
    descEn: 'Permitted AI conversations & memory (off by default)',
  },
  {
    key: 'mediaPreferences',
    labelUz: 'Media va Qurʼon xatchoʻplari',
    labelEn: 'Media & Quran Bookmarks',
    descUz: 'Sozlamalar va oyat belgilari (video/musiqa faylsiz)',
    descEn: 'Preferences & ayah bookmarks (no media blobs)',
  },
  {
    key: 'statistics',
    labelUz: 'Fokus va statistika',
    labelEn: 'Focus & Statistics',
    descUz: 'Fokus sessiyalari va haftalik tahlillar',
    descEn: 'Focus logs, weekly reviews, time records',
  },
];
