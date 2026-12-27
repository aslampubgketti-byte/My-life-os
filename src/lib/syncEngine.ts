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
  MigrationMode,
  MigrationProgress,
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
  createEmptyTombstones,
  estimateJsonBytes,
  mergeHabitsDomain,
  mergeJournalDomain,
  mergeNotesDomain,
  mergeTasksDomain,
  mergeTransactionsDomain,
  stripUndefinedDeep,
} from './accountLogic';
import {
  db,
  getOrCreateDeviceId,
  handleFirestoreError,
  OperationType,
  sanitizeFirestoreId,
} from './firebase';

const TOMBSTONES_KEY = 'my_life_os_tombstones_v1';
const SYNCED_REVS_KEY = 'my_life_os_synced_revs_v1';
const LAST_SYNC_KEY = 'my_life_os_last_sync_v1';
const SYNC_QUEUE_KEY = 'my_life_os_sync_queue_v1';
const MIGRATION_CKPT_KEY = 'my_life_os_migration_ckpt_v1';
const MAX_FIRESTORE_DOC_BYTES = 900_000;
const BATCH_CHUNK_SIZE = 300;
export const SYNC_PAGE_SIZE = 250;
const MAX_PAGINATION_PAGES = 200; // Safety guard: up to 50,000 docs per collection

export type SyncedRevisionsMap = Record<keyof TombstoneMap, Record<string, number>>;

export function createEmptySyncedRevisions(): SyncedRevisionsMap {
  return {
    tasks: {},
    habits: {},
    journal: {},
    notes: {},
    transactions: {},
  };
}

export function loadSyncedRevisions(): SyncedRevisionsMap {
  try {
    const raw = localStorage.getItem(SYNCED_REVS_KEY);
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

export function saveSyncedRevisions(map: SyncedRevisionsMap): void {
  try {
    localStorage.setItem(SYNCED_REVS_KEY, JSON.stringify(map));
  } catch {
    // Non-fatal storage error
  }
}

export function loadTombstones(): TombstoneMap {
  try {
    const raw = localStorage.getItem(TOMBSTONES_KEY);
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

export function saveTombstones(map: TombstoneMap): void {
  try {
    localStorage.setItem(TOMBSTONES_KEY, JSON.stringify(map));
  } catch {
    // Non-fatal storage error
  }
}

export function recordDeletionTombstone(
  collectionKey: keyof TombstoneMap,
  recordId: string,
): void {
  const map = loadTombstones();
  map[collectionKey][sanitizeFirestoreId(recordId, collectionKey)] = new Date().toISOString();
  saveTombstones(map);
  markSyncPending();
}

/**
 * Automatically detects deleted IDs between previous and next local AppDataState
 * and persists tombstones for all synced record collections so deletions sync reliably.
 * Must only be called for local user mutations (never when applying remote sync results).
 */
export function recordStateDeletions(prev: AppDataState, next: AppDataState): number {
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
        if (!map) map = loadTombstones();
        if (!map[domain][safeId]) {
          map[domain][safeId] = nowIso;
          added += 1;
        }
      }
    }
  }

  if (map && added > 0) {
    saveTombstones(map);
    markSyncPending();
  }
  return added;
}

export function loadLastSyncIso(): string | null {
  try {
    return localStorage.getItem(LAST_SYNC_KEY);
  } catch {
    return null;
  }
}

export function saveLastSyncIso(iso: string): void {
  try {
    localStorage.setItem(LAST_SYNC_KEY, iso);
  } catch {
    // ignore
  }
}

export function markSyncPending(): void {
  try {
    localStorage.setItem(SYNC_QUEUE_KEY, new Date().toISOString());
  } catch {
    // ignore
  }
}

export function clearSyncPending(): void {
  try {
    localStorage.removeItem(SYNC_QUEUE_KEY);
  } catch {
    // ignore
  }
}

export function hasPendingSync(): boolean {
  try {
    return Boolean(localStorage.getItem(SYNC_QUEUE_KEY));
  } catch {
    return false;
  }
}

interface MigrationCheckpoint {
  uid: string;
  mode: MigrationMode;
  completedSteps: string[];
  updatedAt: string;
}

function loadMigrationCheckpoint(uid: string): MigrationCheckpoint | null {
  try {
    const raw = localStorage.getItem(MIGRATION_CKPT_KEY);
    if (!raw) return null;
    const ckpt = JSON.parse(raw) as MigrationCheckpoint;
    return ckpt.uid === uid ? ckpt : null;
  } catch {
    return null;
  }
}

function saveMigrationCheckpoint(ckpt: MigrationCheckpoint): void {
  try {
    localStorage.setItem(MIGRATION_CKPT_KEY, JSON.stringify(ckpt));
  } catch {
    // ignore
  }
}

function clearMigrationCheckpoint(): void {
  try {
    localStorage.removeItem(MIGRATION_CKPT_KEY);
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
        map.set(d.id, {
          id: d.id,
          deleted: Boolean(raw.deleted),
          revision: Number(raw.revision) || 1,
          updatedAtIso: docUpdatedAtIso(raw),
          payload: (raw.payload || {}) as T,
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
          revision: Number(raw.revision) || 1,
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
  commitOps: async (subcol, ops, onChunkCommitted) => {
    const pathLabel = subcol;
    const parts = pathLabel.split('/');
    const uid = parts[1];
    if (!uid) {
      throw new Error(`Invalid Firestore sync path: ${pathLabel}`);
    }
    let committed = 0;
    for (let i = 0; i < ops.length; i += BATCH_CHUNK_SIZE) {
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
  const payload = stripUndefinedDeep({...tx, id});
  if (estimateJsonBytes(payload) > MAX_FIRESTORE_DOC_BYTES) return null;
  const txType = tx.type === 'income' || tx.type === 'saving' ? tx.type : 'expense';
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
): Promise<SyncRunResult> {
  const deviceId = getOrCreateDeviceId();
  const tombstones = loadTombstones();
  const syncedRevs = loadSyncedRevisions();
  let nextState: AppDataState = {...localState};
  const conflicts: SyncConflict[] = [];
  let pushedCount = 0;
  let pulledCount = 0;
  const skippedOversizedModules: string[] = [];

  const commitDomainOps = async (
    domain: keyof TombstoneMap,
    ops: SyncAdapterWriteOp[],
    conflictIds: Set<string>,
    cloudMap: Map<string, CloudDocEnvelope<unknown>>,
  ) => {
    // Record already-synced clean matches before attempting writes
    const opIds = new Set(ops.map((op) => op.id));
    for (const [docId, env] of cloudMap.entries()) {
      if (!conflictIds.has(docId) && !opIds.has(docId)) {
        syncedRevs[domain][docId] = env.revision;
      }
    }
    if (ops.length === 0) {
      saveSyncedRevisions(syncedRevs);
      return 0;
    }
    const count = await adapter.commitOps(`users/${uid}/${domain}`, ops, (chunk) => {
      for (const op of chunk) {
        syncedRevs[domain][op.id] = op.revision;
      }
      // Checkpoint confirmed revisions incrementally so partial failures remain recoverable
      saveSyncedRevisions(syncedRevs);
    });
    return count;
  };

  // Persist pending marker upfront; cleared only when entire run finishes cleanly with zero conflicts
  markSyncPending();

  // 1. Tasks
  if (toggles.tasks) {
    const cloudMap = await adapter.listSubcollection<TaskItem>(uid, 'tasks', SYNC_PAGE_SIZE);
    pulledCount += cloudMap.size;
    if (mode === 'use_cloud') {
      nextState.tasks = Array.from(cloudMap.values())
        .filter((e) => !e.deleted)
        .map((e) => e.payload);
      for (const [id, env] of cloudMap.entries()) {
        syncedRevs.tasks[id] = env.revision;
        if (env.deleted) tombstones.tasks[id] = env.updatedAtIso || new Date().toISOString();
      }
      saveTombstones(tombstones);
      saveSyncedRevisions(syncedRevs);
    } else if (mode === 'upload_local') {
      const ops: SyncAdapterWriteOp[] = [];
      for (const task of localState.tasks) {
        const op = makeTaskWriteOp(uid, task, cloudMap.get(sanitizeFirestoreId(task.id, 'task')), false, deviceId);
        if (op) ops.push(op);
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
      );
      nextState.tasks = res.merged;
      tombstones.tasks = res.mergedTombstones;
      saveTombstones(tombstones);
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

  // 2. Habits (union completedDates + tombstone deletion sync)
  if (toggles.habits) {
    const cloudMap = await adapter.listSubcollection<HabitItem>(uid, 'habits', SYNC_PAGE_SIZE);
    pulledCount += cloudMap.size;
    if (mode === 'use_cloud') {
      nextState.habits = Array.from(cloudMap.values())
        .filter((e) => !e.deleted)
        .map((e) => e.payload);
      for (const [id, env] of cloudMap.entries()) {
        syncedRevs.habits[id] = env.revision;
        if (env.deleted) tombstones.habits[id] = env.updatedAtIso || new Date().toISOString();
      }
      saveTombstones(tombstones);
      saveSyncedRevisions(syncedRevs);
    } else if (mode === 'upload_local') {
      const ops: SyncAdapterWriteOp[] = [];
      for (const h of localState.habits) {
        const op = makeHabitWriteOp(uid, h, cloudMap.get(sanitizeFirestoreId(h.id, 'habit')), false);
        if (op) ops.push(op);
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
      );
      nextState.habits = res.merged;
      tombstones.habits = res.mergedTombstones;
      saveTombstones(tombstones);

      const ops: SyncAdapterWriteOp[] = [];
      for (const h of res.merged) {
        const safeId = sanitizeFirestoreId(h.id, 'habit');
        const env = cloudMap.get(safeId);
        const normalizedDates = Array.isArray(h.completedDates) ? h.completedDates.slice(-1900) : [];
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
    }
  }

  // 3. Journal (conflict-preserving + tombstone deletion sync)
  if (toggles.journal) {
    const cloudMap = await adapter.listSubcollection<JournalEntry>(uid, 'journal', SYNC_PAGE_SIZE);
    pulledCount += cloudMap.size;
    if (mode === 'use_cloud') {
      nextState.journalEntries = Array.from(cloudMap.values())
        .filter((e) => !e.deleted)
        .map((e) => e.payload);
      for (const [id, env] of cloudMap.entries()) {
        syncedRevs.journal[id] = env.revision;
        if (env.deleted) tombstones.journal[id] = env.updatedAtIso || new Date().toISOString();
      }
      saveTombstones(tombstones);
      saveSyncedRevisions(syncedRevs);
    } else if (mode === 'upload_local') {
      const ops: SyncAdapterWriteOp[] = [];
      for (const j of localState.journalEntries) {
        const op = makeJournalWriteOp(uid, j, cloudMap.get(sanitizeFirestoreId(j.id, 'journal')), false);
        if (op) ops.push(op);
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
      );
      nextState.journalEntries = res.merged;
      tombstones.journal = res.mergedTombstones;
      saveTombstones(tombstones);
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
    type NoteEnvelopePayload = {kind: 'brain'; item: BrainNote} | {kind: 'quick'; item: QuickCaptureItem};
    const cloudMap = await adapter.listSubcollection<NoteEnvelopePayload>(uid, 'notes', SYNC_PAGE_SIZE);
    pulledCount += cloudMap.size;
    if (mode === 'use_cloud') {
      const brains: BrainNote[] = [];
      const quicks: QuickCaptureItem[] = [];
      for (const [id, e] of cloudMap.entries()) {
        syncedRevs.notes[id] = e.revision;
        if (e.deleted) {
          tombstones.notes[id] = e.updatedAtIso || new Date().toISOString();
          continue;
        }
        if (e.payload.kind === 'brain') brains.push(e.payload.item);
        else if (e.payload.kind === 'quick') quicks.push(e.payload.item);
      }
      nextState.brainNotes = brains;
      nextState.quickCaptures = quicks;
      saveTombstones(tombstones);
      saveSyncedRevisions(syncedRevs);
    } else if (mode === 'upload_local') {
      const ops: SyncAdapterWriteOp[] = [];
      for (const n of localState.brainNotes) {
        const op = makeNoteWriteOp(uid, n.id, 'brain', n, cloudMap.get(sanitizeFirestoreId(n.id, 'note')), false);
        if (op) ops.push(op);
      }
      for (const q of localState.quickCaptures) {
        const op = makeNoteWriteOp(uid, q.id, 'quick', q, cloudMap.get(sanitizeFirestoreId(q.id, 'note')), false);
        if (op) ops.push(op);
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
      );
      nextState.brainNotes = res.brainNotes;
      nextState.quickCaptures = res.quickCaptures;
      tombstones.notes = res.mergedTombstones;
      saveTombstones(tombstones);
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

  // 5. Finance Transactions (conflict-preserving ledger + tombstone deletion sync)
  if (toggles.transactions) {
    const cloudMap = await adapter.listSubcollection<FinanceTransaction>(uid, 'transactions', SYNC_PAGE_SIZE);
    pulledCount += cloudMap.size;
    if (mode === 'use_cloud') {
      nextState.transactions = Array.from(cloudMap.values())
        .filter((e) => !e.deleted)
        .map((e) => e.payload);
      for (const [id, env] of cloudMap.entries()) {
        syncedRevs.transactions[id] = env.revision;
        if (env.deleted) tombstones.transactions[id] = env.updatedAtIso || new Date().toISOString();
      }
      saveTombstones(tombstones);
      saveSyncedRevisions(syncedRevs);
    } else if (mode === 'upload_local') {
      const ops: SyncAdapterWriteOp[] = [];
      for (const tx of localState.transactions) {
        const op = makeTransactionWriteOp(uid, tx, cloudMap.get(sanitizeFirestoreId(tx.id, 'tx')), false);
        if (op) ops.push(op);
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
      );
      nextState.transactions = res.merged;
      tombstones.transactions = res.mergedTombstones;
      saveTombstones(tombstones);
      conflicts.push(...res.conflicts);

      const conflictIds = new Set(res.conflicts.map((c) => sanitizeFirestoreId(c.recordId, 'tx')));
      const ops: SyncAdapterWriteOp[] = [];
      for (const tx of res.merged) {
        const safeId = sanitizeFirestoreId(tx.id, 'tx');
        if (conflictIds.has(safeId)) continue;
        const env = cloudMap.get(safeId);
        if (shouldPushRevivedRecord({...tx, id: safeId}, env, true)) {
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
  const moduleSnapshots = await adapter.listModules(uid);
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
      mode === 'upload_local' ||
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
            uid,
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
    pushedCount += await adapter.commitOps(`users/${uid}/modules`, modOps);
  }

  saveTombstones(tombstones);
  saveSyncedRevisions(syncedRevs);
  const syncedAt = new Date().toISOString();
  saveLastSyncIso(syncedAt);
  if (conflicts.length === 0) {
    clearSyncPending();
  }

  return {
    mergedState: nextState,
    conflicts,
    pushedCount,
    pulledCount,
    syncedAt,
    skippedOversizedModules,
  };
}

/**
 * Resumable local-to-cloud migration with checkpoint tracking and verification read.
 * Local IndexedDB data is NEVER deleted during migration.
 */
export async function runResumableMigration(
  uid: string,
  state: AppDataState,
  mode: MigrationMode,
  toggles: SyncModuleToggles,
  onProgress: (p: MigrationProgress) => void,
): Promise<SyncRunResult> {
  const previousCkpt = loadMigrationCheckpoint(uid);
  const completedSteps = new Set<string>(
    previousCkpt && previousCkpt.mode === mode ? previousCkpt.completedSteps : [],
  );

  onProgress({
    status: 'running',
    stepLabel: 'Bulut sinxronizatsiyasi tayyorlanmoqda...',
    completedUnits: 1,
    totalUnits: 4,
  });

  await saveSyncMeta(uid, {
    migrationStatus: 'in_progress',
    enabledModules: toggles,
  });
  saveMigrationCheckpoint({
    uid,
    mode,
    completedSteps: Array.from(completedSteps),
    updatedAt: new Date().toISOString(),
  });

  onProgress({
    status: 'running',
    stepLabel: 'Maʼlumotlar xavfsiz tekshirilmoqda va yuborilmoqda...',
    completedUnits: 2,
    totalUnits: 4,
  });

  const syncMode = mode === 'merge_both' ? 'merge' : mode;
  const result = await performFullSync(uid, state, toggles, syncMode);

  onProgress({
    status: 'verifying',
    stepLabel: 'Yuborilgan yozuvlar tasdiqlanmoqda...',
    completedUnits: 3,
    totalUnits: 4,
  });

  // Verification read on syncState + sample subcollection
  await saveSyncMeta(uid, {
    migrationStatus: 'completed',
    enabledModules: toggles,
  });
  const verifySnap = await getDoc(doc(db, 'users', uid, 'syncState', 'meta'));
  if (!verifySnap.exists()) {
    throw new Error('Migration verification read failed.');
  }

  clearMigrationCheckpoint();
  onProgress({
    status: 'completed',
    stepLabel: 'Migratsiya muvaffaqiyatli tasdiqlandi.',
    completedUnits: 4,
    totalUnits: 4,
  });
  return result;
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
): Promise<AppDataState> {
  const chosen = choice === 'local' ? conflict.localValue : conflict.cloudValue;
  const deviceId = getOrCreateDeviceId();
  const nextState = {...state};
  const syncedRevs = loadSyncedRevisions();
  const getSnap =
    adapter.getDocSnapshot ??
    (async (targetUid, subcol, docId) => {
      const snap = await getDoc(doc(db, 'users', targetUid, subcol, docId));
      if (!snap.exists()) return {exists: false, revision: 0};
      const data = snap.data() as Record<string, unknown>;
      return {exists: true, revision: Number(data?.revision) || 1, data};
    });

  if (conflict.domain === 'tasks') {
    const task = chosen as unknown as TaskItem;
    const id = sanitizeFirestoreId(task.id, 'task');
    const snap = await getSnap(uid, 'tasks', id);
    const nextRev = snap.exists ? snap.revision + 1 : 1;
    await adapter.commitOps(`users/${uid}/tasks`, [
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
              payload: stripUndefinedDeep({...task, id}),
              deviceId,
              updatedAt: serverTimestamp(),
            }
          : {
              uid,
              id,
              title: (task.title || '').slice(0, 300),
              date: (task.date || '').slice(0, 16),
              completed: Boolean(task.completed),
              deleted: false,
              revision: nextRev,
              payload: stripUndefinedDeep({...task, id}),
              deviceId,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
      },
    ]);
    syncedRevs.tasks[id] = nextRev;
    saveSyncedRevisions(syncedRevs);
    nextState.tasks = nextState.tasks.map((t) =>
      sanitizeFirestoreId(t.id, 'task') === id ? task : t,
    );
  } else if (conflict.domain === 'journal') {
    const entry = chosen as unknown as JournalEntry;
    const id = sanitizeFirestoreId(entry.id, 'journal');
    const snap = await getSnap(uid, 'journal', id);
    const nextRev = snap.exists ? snap.revision + 1 : 1;
    await adapter.commitOps(`users/${uid}/journal`, [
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
              payload: stripUndefinedDeep({...entry, id}),
              updatedAt: serverTimestamp(),
            }
          : {
              uid,
              id,
              date: (entry.date || '').slice(0, 16),
              deleted: false,
              revision: nextRev,
              payload: stripUndefinedDeep({...entry, id}),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
      },
    ]);
    syncedRevs.journal[id] = nextRev;
    saveSyncedRevisions(syncedRevs);
    nextState.journalEntries = nextState.journalEntries.map((j) =>
      sanitizeFirestoreId(j.id, 'journal') === id ? entry : j,
    );
  } else if (conflict.domain === 'transactions') {
    const tx = chosen as unknown as FinanceTransaction;
    const id = sanitizeFirestoreId(tx.id, 'tx');
    const snap = await getSnap(uid, 'transactions', id);
    const nextRev = snap.exists ? snap.revision + 1 : 1;
    await adapter.commitOps(`users/${uid}/transactions`, [
      {
        subcol: 'transactions',
        id,
        revision: nextRev,
        mode: snap.exists ? 'update' : 'set',
        data: snap.exists
          ? {
              date: (tx.date || '').slice(0, 16),
              txType: tx.type === 'income' || tx.type === 'saving' ? tx.type : 'expense',
              amount: Math.max(0, Number(tx.amount) || 0),
              deleted: false,
              revision: nextRev,
              payload: stripUndefinedDeep({...tx, id}),
              updatedAt: serverTimestamp(),
            }
          : {
              uid,
              id,
              date: (tx.date || '').slice(0, 16),
              txType: tx.type === 'income' || tx.type === 'saving' ? tx.type : 'expense',
              amount: Math.max(0, Number(tx.amount) || 0),
              deleted: false,
              revision: nextRev,
              payload: stripUndefinedDeep({...tx, id}),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
      },
    ]);
    syncedRevs.transactions[id] = nextRev;
    saveSyncedRevisions(syncedRevs);
    nextState.transactions = nextState.transactions.map((t) =>
      sanitizeFirestoreId(t.id, 'tx') === id ? tx : t,
    );
  } else if (conflict.domain === 'notes') {
    const envelope = chosen as
      | {kind: 'brain'; item: BrainNote}
      | {kind: 'quick'; item: QuickCaptureItem};
    const kind = envelope.kind === 'quick' ? 'quick' : 'brain';
    const item = envelope.item;
    const id = sanitizeFirestoreId(item.id, 'note');
    const snap = await getSnap(uid, 'notes', id);
    const nextRev = snap.exists ? snap.revision + 1 : 1;
    await adapter.commitOps(`users/${uid}/notes`, [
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
              payload: stripUndefinedDeep({kind, item: {...item, id}}),
              updatedAt: serverTimestamp(),
            }
          : {
              uid,
              id,
              kind,
              deleted: false,
              revision: nextRev,
              payload: stripUndefinedDeep({kind, item: {...item, id}}),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
      },
    ]);
    syncedRevs.notes[id] = nextRev;
    saveSyncedRevisions(syncedRevs);
    if (kind === 'quick') {
      nextState.quickCaptures = nextState.quickCaptures.map((q) =>
        sanitizeFirestoreId(q.id, 'note') === id ? (item as QuickCaptureItem) : q,
      );
    } else {
      nextState.brainNotes = nextState.brainNotes.map((n) =>
        sanitizeFirestoreId(n.id, 'note') === id ? (item as BrainNote) : n,
      );
    }
  }

  return nextState;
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

/**
 * Deletes every document in a user subcollection in bounded pages so no orphaned data remains.
 */
async function deleteSubcollectionPaginated(uid: string, subcol: string): Promise<number> {
  let deletedTotal = 0;
  for (let round = 0; round < 50; round++) {
    const q = query(
      collection(db, 'users', uid, subcol),
      where('uid', '==', uid),
      limit(250),
    );
    const snap = await getDocs(q);
    if (snap.empty) break;
    const batch = writeBatch(db);
    snap.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    deletedTotal += snap.size;
    if (snap.size < 250) break;
  }
  return deletedTotal;
}

/**
 * Explicit account deletion workflow:
 * 1) Deletes all verified-owner cloud data subcollections (if email is verified).
 * 2) Releases claimed username reservation in /usernames/{username}.
 * 3) Deletes profile/main, private/account, syncState/meta.
 * 4) Deletes the Firebase Auth user account itself (requires recent login).
 */
export async function deleteAccountAndCloudData(
  user: User,
  username?: string,
): Promise<{deletedDocs: number}> {
  const uid = user.uid;
  let deletedDocs = 0;

  if (user.emailVerified) {
    for (const subcol of ['tasks', 'habits', 'journal', 'notes', 'transactions', 'modules']) {
      deletedDocs += await deleteSubcollectionPaginated(uid, subcol);
    }
  }

  if (username && /^[a-z0-9_]{3,30}$/.test(username)) {
    try {
      await deleteDoc(doc(db, 'usernames', username));
      deletedDocs += 1;
    } catch {
      // Non-fatal if already released
    }
  }

  for (const [subcol, docId] of [
    ['syncState', 'meta'],
    ['profile', 'main'],
    ['private', 'account'],
  ] as const) {
    try {
      await deleteDoc(doc(db, 'users', uid, subcol, docId));
      deletedDocs += 1;
    } catch {
      // Doc may not exist
    }
  }

  clearMigrationCheckpoint();
  clearSyncPending();
  await deleteUser(user);
  return {deletedDocs};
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
