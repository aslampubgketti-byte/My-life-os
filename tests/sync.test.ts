import test, {before, beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import type {
  AppDataState,
  BrainNote,
  FinanceTransaction,
  HabitItem,
  JournalEntry,
  QuickCaptureItem,
  SyncModuleKey,
  SyncModuleToggles,
  TaskItem,
  TombstoneMap,
} from '../src/types';
import type {CloudDocEnvelope} from '../src/lib/accountLogic';
import type {SyncAdapterWriteOp, SyncBatchAdapter} from '../src/lib/syncEngine';

class MemoryStorage implements Storage {
  private store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.has(key) ? (this.store.get(key) as string) : null;
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
  snapshot(): Record<string, string> {
    return Object.fromEntries(this.store.entries());
  }
  restore(data: Record<string, string>): void {
    this.store = new Map(Object.entries(data));
  }
}

const storage = new MemoryStorage();
Object.defineProperty(globalThis, 'localStorage', {
  value: storage,
  configurable: true,
  writable: true,
});

// Minimal in-memory IndexedDB shim so db.ts tests cover BOTH IndexedDB and localStorage paths
class MemoryIndexedDB {
  private stores = new Map<string, Map<string, unknown>>();
  reset(): void {
    this.stores.clear();
  }
  getRaw(storeName: string, key: string): unknown {
    return this.stores.get(storeName)?.get(key);
  }
  setRaw(storeName: string, key: string, value: unknown): void {
    let store = this.stores.get(storeName);
    if (!store) {
      store = new Map();
      this.stores.set(storeName, store);
    }
    store.set(key, structuredClone(value));
  }
  hasRaw(storeName: string, key: string): boolean {
    return Boolean(this.stores.get(storeName)?.has(key));
  }
  install(): void {
    const idb = this;
    const fakeFactory = {
      open: (_name: string, _version?: number) => {
        const req: Record<string, unknown> = {
          result: null,
          error: null,
          onupgradeneeded: null,
          onsuccess: null,
          onerror: null,
        };
        const db = {
          objectStoreNames: {
            contains: (name: string) => idb.stores.has(name),
          },
          createObjectStore: (name: string) => {
            if (!idb.stores.has(name)) idb.stores.set(name, new Map());
          },
          transaction: (storeName: string) => ({
            objectStore: () => {
              let store = idb.stores.get(storeName);
              if (!store) {
                store = new Map();
                idb.stores.set(storeName, store);
              }
              return {
                get: (key: string) => {
                  const r: Record<string, unknown> = {onsuccess: null, onerror: null, result: undefined};
                  queueMicrotask(() => {
                    r.result = store!.has(key) ? structuredClone(store!.get(key)) : undefined;
                    (r.onsuccess as (() => void) | null)?.();
                  });
                  return r;
                },
                put: (value: unknown, key: string) => {
                  const r: Record<string, unknown> = {onsuccess: null, onerror: null};
                  queueMicrotask(() => {
                    store!.set(key, structuredClone(value));
                    (r.onsuccess as (() => void) | null)?.();
                  });
                  return r;
                },
                delete: (key: string) => {
                  const r: Record<string, unknown> = {onsuccess: null, onerror: null};
                  queueMicrotask(() => {
                    store!.delete(key);
                    (r.onsuccess as (() => void) | null)?.();
                  });
                  return r;
                },
              };
            },
          }),
          close: () => {},
        };
        queueMicrotask(() => {
          req.result = db;
          (req.onupgradeneeded as (() => void) | null)?.();
          (req.onsuccess as (() => void) | null)?.();
        });
        return req;
      },
    };
    Object.defineProperty(globalThis, 'indexedDB', {
      value: fakeFactory,
      configurable: true,
      writable: true,
    });
  }
}

const mockIDB = new MemoryIndexedDB();
mockIDB.install();

// Loaded dynamically after localStorage and indexedDB polyfills are installed
let performFullSync: typeof import('../src/lib/syncEngine').performFullSync;
let resolveAndPushConflict: typeof import('../src/lib/syncEngine').resolveAndPushConflict;
let recordStateDeletions: typeof import('../src/lib/syncEngine').recordStateDeletions;
let loadTombstones: typeof import('../src/lib/syncEngine').loadTombstones;
let saveTombstones: typeof import('../src/lib/syncEngine').saveTombstones;
let loadSyncedRevisions: typeof import('../src/lib/syncEngine').loadSyncedRevisions;
let saveSyncedRevisions: typeof import('../src/lib/syncEngine').saveSyncedRevisions;
let loadSyncedHashes: typeof import('../src/lib/syncEngine').loadSyncedHashes;
let saveSyncedHashes: typeof import('../src/lib/syncEngine').saveSyncedHashes;
let loadPersistedConflicts: typeof import('../src/lib/syncEngine').loadPersistedConflicts;
let savePersistedConflicts: typeof import('../src/lib/syncEngine').savePersistedConflicts;
let loadLastSyncIso: typeof import('../src/lib/syncEngine').loadLastSyncIso;
let saveLastSyncIso: typeof import('../src/lib/syncEngine').saveLastSyncIso;
let markSyncPending: typeof import('../src/lib/syncEngine').markSyncPending;
let hasPendingSync: typeof import('../src/lib/syncEngine').hasPendingSync;
let clearSyncPending: typeof import('../src/lib/syncEngine').clearSyncPending;
let clearUserSyncMetadata: typeof import('../src/lib/syncEngine').clearUserSyncMetadata;
let hasLegacyUnscopedSyncMetadata: typeof import('../src/lib/syncEngine').hasLegacyUnscopedSyncMetadata;
let setActiveSyncSession: typeof import('../src/lib/syncEngine').setActiveSyncSession;
let isSyncSessionActive: typeof import('../src/lib/syncEngine').isSyncSessionActive;
let runResumableMigration: typeof import('../src/lib/syncEngine').runResumableMigration;
let loadMigrationCheckpoint: typeof import('../src/lib/syncEngine').loadMigrationCheckpoint;
let saveMigrationCheckpoint: typeof import('../src/lib/syncEngine').saveMigrationCheckpoint;
let SyncCancelledError: typeof import('../src/lib/syncEngine').SyncCancelledError;
let SYNC_PAGE_SIZE: typeof import('../src/lib/syncEngine').SYNC_PAGE_SIZE;
let areJsonEqual: typeof import('../src/lib/accountLogic').areJsonEqual;
let canonicalStringify: typeof import('../src/lib/accountLogic').canonicalStringify;
let isValidFinanceTxType: typeof import('../src/lib/accountLogic').isValidFinanceTxType;
let derivePostLoadSyncStatus: typeof import('../src/lib/accountLogic').derivePostLoadSyncStatus;
let formatSyncError: typeof import('../src/lib/firebase').formatSyncError;
let sanitizeErrorForDisplay: typeof import('../src/lib/firebase').sanitizeErrorForDisplay;
let handleFirestoreError: typeof import('../src/lib/firebase').handleFirestoreError;
let FirestoreOperationError: typeof import('../src/lib/firebase').FirestoreOperationError;
let OperationType: typeof import('../src/lib/firebase').OperationType;
let getBrowserConnectivityState: typeof import('../src/lib/firebase').getBrowserConnectivityState;
let testConnection: typeof import('../src/lib/firebase').testConnection;
let isOfflineError: typeof import('../src/lib/firebase').isOfflineError;
let isQuotaExceededError: typeof import('../src/lib/firebase').isQuotaExceededError;
let createInitialState: typeof import('../src/lib/db').createInitialState;
let loadAppState: typeof import('../src/lib/db').loadAppState;
let saveAppState: typeof import('../src/lib/db').saveAppState;
let deleteUserAppState: typeof import('../src/lib/db').deleteUserAppState;
let clearAllAppData: typeof import('../src/lib/db').clearAllAppData;
let hasLegacyAppState: typeof import('../src/lib/db').hasLegacyAppState;
let getLegacyStateMigrationStatus: typeof import('../src/lib/db').getLegacyStateMigrationStatus;
let migrateLegacyStateToGuest: typeof import('../src/lib/db').migrateLegacyStateToGuest;
let redactSensitiveText: typeof import('../src/lib/firebase').redactSensitiveText;
let formatAuthError: typeof import('../src/lib/authService').formatAuthError;
let deleteAccountAndCloudData: typeof import('../src/lib/syncEngine').deleteAccountAndCloudData;
let AccountDeletionError: typeof import('../src/lib/syncEngine').AccountDeletionError;
let getLocalStateRevision: typeof import('../src/lib/db').getLocalStateRevision;
let createSyncCoordinator: typeof import('../src/lib/syncCoordinator').createSyncCoordinator;
let getSyncCoordinator: typeof import('../src/lib/syncCoordinator').getSyncCoordinator;
let setSyncCoordinatorForTests: typeof import('../src/lib/syncCoordinator').setSyncCoordinatorForTests;
let SyncLockBusyError: typeof import('../src/lib/syncEngine').SyncLockBusyError;
let getReducedMotionPreference: typeof import('../src/lib/motion').getReducedMotionPreference;
let getDocumentVisibility: typeof import('../src/lib/motion').getDocumentVisibility;

before(async () => {
  const syncMod = await import('../src/lib/syncEngine');
  const logicMod = await import('../src/lib/accountLogic');
  const fbMod = await import('../src/lib/firebase');
  const dbMod = await import('../src/lib/db');
  const authMod = await import('../src/lib/authService');
  const coordMod = await import('../src/lib/syncCoordinator');
  performFullSync = syncMod.performFullSync;
  resolveAndPushConflict = syncMod.resolveAndPushConflict;
  recordStateDeletions = syncMod.recordStateDeletions;
  loadTombstones = syncMod.loadTombstones;
  saveTombstones = syncMod.saveTombstones;
  loadSyncedRevisions = syncMod.loadSyncedRevisions;
  saveSyncedRevisions = syncMod.saveSyncedRevisions;
  loadSyncedHashes = syncMod.loadSyncedHashes;
  saveSyncedHashes = syncMod.saveSyncedHashes;
  loadPersistedConflicts = syncMod.loadPersistedConflicts;
  savePersistedConflicts = syncMod.savePersistedConflicts;
  loadLastSyncIso = syncMod.loadLastSyncIso;
  saveLastSyncIso = syncMod.saveLastSyncIso;
  markSyncPending = syncMod.markSyncPending;
  hasPendingSync = syncMod.hasPendingSync;
  clearSyncPending = syncMod.clearSyncPending;
  clearUserSyncMetadata = syncMod.clearUserSyncMetadata;
  hasLegacyUnscopedSyncMetadata = syncMod.hasLegacyUnscopedSyncMetadata;
  setActiveSyncSession = syncMod.setActiveSyncSession;
  isSyncSessionActive = syncMod.isSyncSessionActive;
  runResumableMigration = syncMod.runResumableMigration;
  loadMigrationCheckpoint = syncMod.loadMigrationCheckpoint;
  saveMigrationCheckpoint = syncMod.saveMigrationCheckpoint;
  SyncCancelledError = syncMod.SyncCancelledError;
  SYNC_PAGE_SIZE = syncMod.SYNC_PAGE_SIZE;
  deleteAccountAndCloudData = syncMod.deleteAccountAndCloudData;
  AccountDeletionError = syncMod.AccountDeletionError;
  areJsonEqual = logicMod.areJsonEqual;
  canonicalStringify = logicMod.canonicalStringify;
  isValidFinanceTxType = logicMod.isValidFinanceTxType;
  derivePostLoadSyncStatus = logicMod.derivePostLoadSyncStatus;
  formatSyncError = fbMod.formatSyncError;
  sanitizeErrorForDisplay = fbMod.sanitizeErrorForDisplay;
  redactSensitiveText = fbMod.redactSensitiveText;
  handleFirestoreError = fbMod.handleFirestoreError;
  FirestoreOperationError = fbMod.FirestoreOperationError;
  OperationType = fbMod.OperationType;
  getBrowserConnectivityState = fbMod.getBrowserConnectivityState;
  testConnection = fbMod.testConnection;
  isOfflineError = fbMod.isOfflineError;
  isQuotaExceededError = fbMod.isQuotaExceededError;
  createInitialState = dbMod.createInitialState;
  loadAppState = dbMod.loadAppState;
  saveAppState = dbMod.saveAppState;
  getLocalStateRevision = dbMod.getLocalStateRevision;
  deleteUserAppState = dbMod.deleteUserAppState;
  clearAllAppData = dbMod.clearAllAppData;
  hasLegacyAppState = dbMod.hasLegacyAppState;
  getLegacyStateMigrationStatus = dbMod.getLegacyStateMigrationStatus;
  migrateLegacyStateToGuest = dbMod.migrateLegacyStateToGuest;
  formatAuthError = authMod.formatAuthError;
  createSyncCoordinator = coordMod.createSyncCoordinator;
  getSyncCoordinator = coordMod.getSyncCoordinator;
  setSyncCoordinatorForTests = coordMod.setSyncCoordinatorForTests;
  SyncLockBusyError = coordMod.SyncLockBusyError;
  const motionMod = await import('../src/lib/motion');
  getReducedMotionPreference = motionMod.getReducedMotionPreference;
  getDocumentVisibility = motionMod.getDocumentVisibility;
});

beforeEach(() => {
  storage.clear();
  mockIDB.reset();
  setActiveSyncSession(null);
  setSyncCoordinatorForTests(null);
});

const RECORD_ONLY_TOGGLES: SyncModuleToggles = {
  tasks: true,
  habits: true,
  journal: true,
  notes: true,
  transactions: true,
  settings: false,
  goals: false,
  fitness: false,
  learning: false,
  books: false,
  finance: false,
  projects: false,
  qaza: false,
  aiChats: false,
  mediaPreferences: false,
  statistics: false,
};

interface StoredDoc {
  uid: string;
  id: string;
  deleted: boolean;
  revision: number;
  updatedAtIso: string;
  txType?: string;
  payload: Record<string, unknown>;
}

/**
 * Faithful in-memory Firestore simulation implementing:
 * - deterministic documentId() sorting + startAfter cursor pagination
 * - 300-op write batch chunking
 * - injectable failure on a specific batch chunk number
 * - write & page read telemetry for assertions
 */
class MockFirestoreServer {
  private cols = new Map<string, Map<string, StoredDoc>>();
  private modules = new Map<string, {revision: number; data: Record<string, unknown>; updatedAtIso: string}>();
  private clockMs = Date.parse('2026-12-27T08:00:00.000Z');
  public pagesRead: Record<string, number> = {};
  public committedBatches: number[] = [];
  public writtenOps: SyncAdapterWriteOp[] = [];
  public failOnChunkIndex: number | null = null;
  public failOnSubcol: string | null = null;
  private chunkCounter = 0;

  nextIso(): string {
    this.clockMs += 1000;
    return new Date(this.clockMs).toISOString();
  }

  advanceMinutes(mins: number): string {
    this.clockMs += mins * 60_000;
    return new Date(this.clockMs).toISOString();
  }

  getCol(subcol: string): Map<string, StoredDoc> {
    let col = this.cols.get(subcol);
    if (!col) {
      col = new Map();
      this.cols.set(subcol, col);
    }
    return col;
  }

  getDoc(subcol: string, id: string): StoredDoc | undefined {
    return this.getCol(subcol).get(id);
  }

  seedDoc(
    subcol: keyof TombstoneMap,
    uid: string,
    id: string,
    payload: Record<string, unknown>,
    opts?: {deleted?: boolean; revision?: number; updatedAtIso?: string; txType?: string},
  ): void {
    this.getCol(subcol).set(id, {
      uid,
      id,
      deleted: opts?.deleted ?? false,
      revision: opts?.revision ?? 1,
      updatedAtIso: opts?.updatedAtIso ?? this.nextIso(),
      ...(opts?.txType !== undefined ? {txType: opts.txType} : {}),
      payload,
    });
  }

  resetStats(): void {
    this.pagesRead = {};
    this.committedBatches = [];
    this.writtenOps = [];
    this.chunkCounter = 0;
  }

  adapter(): SyncBatchAdapter {
    const server = this;
    const BATCH_LIMIT = 300;
    return {
      listSubcollection: async <T>(uid: string, subcol: keyof TombstoneMap, pageSize: number) => {
        const col = server.getCol(subcol);
        const sortedDocs = Array.from(col.values())
          .filter((d) => d.uid === uid)
          .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

        const result = new Map<string, CloudDocEnvelope<T>>();
        let cursor: string | null = null;
        let pages = 0;

        for (;;) {
          const page = sortedDocs
            .filter((d) => (cursor === null ? true : d.id > cursor))
            .slice(0, pageSize);
          if (page.length === 0) break;
          pages += 1;
          for (const d of page) {
            const payloadCopy = structuredClone(d.payload) as Record<string, unknown>;
            if (subcol === 'transactions' && Object.keys(payloadCopy).length > 0) {
              const resolvedType = isValidFinanceTxType(payloadCopy.type)
                ? payloadCopy.type
                : isValidFinanceTxType(d.txType)
                ? d.txType
                : 'expense';
              payloadCopy.type = resolvedType;
            }
            result.set(d.id, {
              id: d.id,
              deleted: d.deleted,
              revision: d.revision,
              updatedAtIso: d.updatedAtIso,
              payload: payloadCopy as T,
            });
          }
          const tail = page[page.length - 1];
          if (page.length < pageSize || tail.id === cursor) break;
          cursor = tail.id;
        }
        server.pagesRead[subcol] = (server.pagesRead[subcol] || 0) + pages;
        return result;
      },

      listModules: async () => {
        return new Map<SyncModuleKey, {revision: number; data: Record<string, unknown>; updatedAtIso?: string}>(
          Array.from(server.modules.entries()).map(([k, v]) => [k as SyncModuleKey, structuredClone(v)]),
        );
      },

      commitOps: async (pathLabel, ops, onChunkCommitted, assertActive) => {
        const uid = pathLabel.split('/')[1] || 'u1';
        let committed = 0;
        for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
          assertActive?.();
          const chunk = ops.slice(i, i + BATCH_LIMIT);
          const currentChunkIdx = server.chunkCounter++;
          if (
            (server.failOnSubcol && pathLabel.endsWith(`/${server.failOnSubcol}`)) ||
            (server.failOnChunkIndex !== null && currentChunkIdx === server.failOnChunkIndex)
          ) {
            throw new Error(`Injected Firestore write failure on chunk ${currentChunkIdx} (${pathLabel})`);
          }
          for (const op of chunk) {
            const nowIso = server.nextIso();
            if (op.subcol === 'modules') {
              server.modules.set(op.id, {
                revision: op.revision,
                data: structuredClone((op.data.data || {}) as Record<string, unknown>),
                updatedAtIso: nowIso,
              });
            } else {
              const col = server.getCol(op.subcol);
              const existing = col.get(op.id);
              if (op.mode === 'update' && !existing) {
                throw new Error(`Cannot update missing document ${op.subcol}/${op.id}`);
              }
              col.set(op.id, {
                uid,
                id: op.id,
                deleted: Boolean(op.data.deleted),
                revision: op.revision,
                updatedAtIso: nowIso,
                ...(typeof op.data.txType === 'string'
                  ? {txType: op.data.txType}
                  : existing?.txType !== undefined
                  ? {txType: existing.txType}
                  : {}),
                payload: structuredClone((op.data.payload || {}) as Record<string, unknown>),
              });
            }
            server.writtenOps.push(op);
          }
          server.committedBatches.push(chunk.length);
          committed += chunk.length;
          onChunkCommitted?.(chunk);
        }
        return committed;
      },

      getDocSnapshot: async (_uid, subcol, docId) => {
        const doc = server.getDoc(subcol, docId);
        if (!doc) return {exists: false, revision: 0};
        return {
          exists: true,
          revision: doc.revision,
          data: {
            ...doc,
            payload: structuredClone(doc.payload),
          },
        };
      },
    };
  }
}

function makeTask(id: string, overrides?: Partial<TaskItem>): TaskItem {
  return {
    id,
    title: `Task ${id}`,
    date: '2026-12-27',
    priority: 'medium',
    category: 'personal',
    completed: false,
    createdAt: '2026-12-27T08:00:00.000Z',
    ...overrides,
  };
}

function makeHabit(id: string, overrides?: Partial<HabitItem>): HabitItem {
  return {
    id,
    title: `Habit ${id}`,
    category: 'personal',
    scheduleType: 'daily',
    selectedDays: [],
    weeklyTarget: 7,
    completedDates: ['2026-12-26'],
    createdAt: '2026-12-27T08:00:00.000Z',
    ...overrides,
  };
}

function makeJournal(id: string, overrides?: Partial<JournalEntry>): JournalEntry {
  return {
    id,
    date: '2026-12-27',
    mood: 'focused',
    accomplished: 'Done',
    failedToComplete: '',
    learned: 'Lessons',
    improveTomorrow: '',
    difficulties: '',
    freeNote: 'Initial entry',
    updatedAt: '2026-12-27T08:00:00.000Z',
    ...overrides,
  };
}

function makeBrainNote(id: string, overrides?: Partial<BrainNote>): BrainNote {
  return {
    id,
    title: `Brain ${id}`,
    content: 'Initial note body',
    type: 'general',
    category: 'general',
    tags: ['sync'],
    linkedNoteIds: [],
    needsReview: false,
    createdAt: '2026-12-27T08:00:00.000Z',
    updatedAt: '2026-12-27T08:00:00.000Z',
    ...overrides,
  };
}

function makeQuickCapture(id: string, overrides?: Partial<QuickCaptureItem>): QuickCaptureItem {
  return {
    id,
    type: 'idea',
    title: `Quick ${id}`,
    content: 'Quick body',
    category: 'inbox',
    pinned: false,
    date: '2026-12-27',
    time: '08:00',
    createdAt: '2026-12-27T08:00:00.000Z',
    ...overrides,
  };
}

function makeTx(id: string, overrides?: Partial<FinanceTransaction>): FinanceTransaction {
  return {
    id,
    date: '2026-12-27',
    type: 'expense',
    amount: 50000,
    category: 'Food',
    description: 'Lunch',
    createdAt: '2026-12-27T08:00:00.000Z',
    ...overrides,
  };
}

function emptyState(): AppDataState {
  const s = createInitialState();
  s.tasks = [];
  s.habits = [];
  s.journalEntries = [];
  s.brainNotes = [];
  s.quickCaptures = [];
  s.transactions = [];
  return s;
}

test('1. Create new Brain Note syncs to Firestore and subsequent unchanged sync skips writes', async () => {
  const server = new MockFirestoreServer();
  const state = emptyState();
  state.brainNotes = [makeBrainNote('bn_1')];

  const r1 = await performFullSync('u1', state, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(r1.conflicts.length, 0);
  assert.equal(r1.pushedCount, 1);
  assert.equal(server.getDoc('notes', 'bn_1')?.revision, 1);
  assert.equal((server.getDoc('notes', 'bn_1')?.payload as {kind: string}).kind, 'brain');
  assert.equal(hasPendingSync('u1'), false);

  server.resetStats();
  const r2 = await performFullSync('u1', r1.mergedState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(r2.pushedCount, 0);
  assert.equal(r2.conflicts.length, 0);
});

test('2. Edit existing Brain Note updates Firestore without false conflict and skips unchanged follow-up', async () => {
  const server = new MockFirestoreServer();
  const state = emptyState();
  state.brainNotes = [makeBrainNote('bn_edit', {title: 'v1', content: 'old content'})];

  await performFullSync('u1', state, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(server.getDoc('notes', 'bn_edit')?.revision, 1);

  const edited = emptyState();
  edited.brainNotes = [
    makeBrainNote('bn_edit', {
      title: 'v2 updated',
      content: 'new edited content',
      tags: ['sync', 'fixed'],
      updatedAt: '2026-12-27T08:05:00.000Z',
    }),
  ];

  server.resetStats();
  const r2 = await performFullSync('u1', edited, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(r2.conflicts.length, 0);
  assert.equal(r2.pushedCount, 1);
  const stored = server.getDoc('notes', 'bn_edit');
  assert.equal(stored?.revision, 2);
  assert.equal((stored?.payload as {item: BrainNote}).item.content, 'new edited content');
  assert.equal((stored?.payload as {item: BrainNote}).item.title, 'v2 updated');

  server.resetStats();
  const r3 = await performFullSync('u1', r2.mergedState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(r3.pushedCount, 0);
});

test('3. Edit existing Quick Capture updates Firestore without false conflict and skips unchanged follow-up', async () => {
  const server = new MockFirestoreServer();
  const state = emptyState();
  state.quickCaptures = [makeQuickCapture('qc_1', {title: 'Initial', content: 'Draft', pinned: false})];

  await performFullSync('u1', state, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(server.getDoc('notes', 'qc_1')?.revision, 1);

  const edited = emptyState();
  edited.quickCaptures = [
    makeQuickCapture('qc_1', {title: 'Updated Idea', content: 'Refined draft', pinned: true}),
  ];

  server.resetStats();
  const r2 = await performFullSync('u1', edited, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(r2.conflicts.length, 0);
  assert.equal(r2.pushedCount, 1);
  const stored = server.getDoc('notes', 'qc_1');
  assert.equal(stored?.revision, 2);
  const payload = stored?.payload as {kind: string; item: QuickCaptureItem};
  assert.equal(payload.kind, 'quick');
  assert.equal(payload.item.title, 'Updated Idea');
  assert.equal(payload.item.pinned, true);

  server.resetStats();
  const r3 = await performFullSync('u1', r2.mergedState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(r3.pushedCount, 0);
});

test('4. Create and delete Habit propagates tombstone to cloud and Device B without resurrecting', async () => {
  const server = new MockFirestoreServer();
  const devAState = emptyState();
  devAState.habits = [makeHabit('h_1')];

  // Device A uploads habit
  await performFullSync('u1', devAState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  const devAStorage = storage.snapshot();

  // Device B syncs and receives habit
  storage.clear();
  const devB1 = await performFullSync('u1', emptyState(), RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(devB1.mergedState.habits.length, 1);
  const devBStorage = storage.snapshot();

  // Device A deletes habit
  storage.restore(devAStorage);
  const devAAfterDelete = {...devAState, habits: []};
  assert.equal(recordStateDeletions('u1', devAState, devAAfterDelete), 1);
  assert.ok(loadTombstones('u1').habits['h_1']);

  await performFullSync('u1', devAAfterDelete, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(server.getDoc('habits', 'h_1')?.deleted, true);

  // Device B syncs and applies deletion
  storage.restore(devBStorage);
  const devB2 = await performFullSync('u1', devB1.mergedState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(devB2.mergedState.habits.length, 0);
  assert.ok(loadTombstones('u1').habits['h_1']);

  // Third sync keeps habit deleted
  const devB3 = await performFullSync('u1', devB2.mergedState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(devB3.mergedState.habits.length, 0);
});

test('5. Delete Journal entry propagates tombstone and deletes on Device B', async () => {
  const server = new MockFirestoreServer();
  const devAState = emptyState();
  devAState.journalEntries = [makeJournal('j_1')];
  await performFullSync('u1', devAState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  const devAStorage = storage.snapshot();

  storage.clear();
  const devB1 = await performFullSync('u1', emptyState(), RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(devB1.mergedState.journalEntries.length, 1);
  const devBStorage = storage.snapshot();

  storage.restore(devAStorage);
  const devADel = {...devAState, journalEntries: []};
  recordStateDeletions('u1', devAState, devADel);
  await performFullSync('u1', devADel, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(server.getDoc('journal', 'j_1')?.deleted, true);

  storage.restore(devBStorage);
  const devB2 = await performFullSync('u1', devB1.mergedState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(devB2.mergedState.journalEntries.length, 0);
  assert.ok(loadTombstones('u1').journal['j_1']);
});

test('6. Delete Brain Note propagates tombstone preserving kind and deletes on Device B', async () => {
  const server = new MockFirestoreServer();
  const devAState = emptyState();
  devAState.brainNotes = [makeBrainNote('bn_del')];
  devAState.quickCaptures = [makeQuickCapture('qc_keep')];
  await performFullSync('u1', devAState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  const devAStorage = storage.snapshot();

  storage.clear();
  const devB1 = await performFullSync('u1', emptyState(), RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(devB1.mergedState.brainNotes.length, 1);
  assert.equal(devB1.mergedState.quickCaptures.length, 1);
  const devBStorage = storage.snapshot();

  storage.restore(devAStorage);
  const devADel = {...devAState, brainNotes: []};
  recordStateDeletions('u1', devAState, devADel);
  await performFullSync('u1', devADel, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(server.getDoc('notes', 'bn_del')?.deleted, true);
  assert.equal((server.getDoc('notes', 'bn_del')?.payload as {kind: string}).kind, 'brain');
  assert.equal(server.getDoc('notes', 'qc_keep')?.deleted, false);

  storage.restore(devBStorage);
  const devB2 = await performFullSync('u1', devB1.mergedState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(devB2.mergedState.brainNotes.length, 0);
  assert.equal(devB2.mergedState.quickCaptures.length, 1);
  assert.ok(loadTombstones('u1').notes['bn_del']);
});

test('7. Delete Transaction propagates tombstone and deletes on Device B', async () => {
  const server = new MockFirestoreServer();
  const devAState = emptyState();
  devAState.transactions = [makeTx('tx_1')];
  await performFullSync('u1', devAState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  const devAStorage = storage.snapshot();

  storage.clear();
  const devB1 = await performFullSync('u1', emptyState(), RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(devB1.mergedState.transactions.length, 1);
  const devBStorage = storage.snapshot();

  storage.restore(devAStorage);
  const devADel = {...devAState, transactions: []};
  recordStateDeletions('u1', devAState, devADel);
  await performFullSync('u1', devADel, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(server.getDoc('transactions', 'tx_1')?.deleted, true);

  storage.restore(devBStorage);
  const devB2 = await performFullSync('u1', devB1.mergedState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(devB2.mergedState.transactions.length, 0);
  assert.ok(loadTombstones('u1').transactions['tx_1']);
});

test('8. Synchronize >500 records (650 tasks) across paginated reads and batched writes with zero skips or duplicates', async () => {
  const server = new MockFirestoreServer();
  const state = emptyState();
  const TOTAL = 650;
  state.tasks = Array.from({length: TOTAL}, (_, i) =>
    makeTask(`task_${String(i).padStart(4, '0')}`),
  );

  // Push 650 tasks -> 3 batches (300 + 300 + 50)
  const r1 = await performFullSync('u1', state, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(r1.pushedCount, TOTAL);
  assert.deepEqual(server.committedBatches, [300, 300, 50]);
  assert.equal(server.getCol('tasks').size, TOTAL);

  // Device B pulls all 650 tasks via cursor pagination (SYNC_PAGE_SIZE=250 -> 3 pages)
  storage.clear();
  server.resetStats();
  const r2 = await performFullSync('u1', emptyState(), RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(r2.pulledCount, TOTAL);
  assert.equal(r2.mergedState.tasks.length, TOTAL);
  assert.equal(new Set(r2.mergedState.tasks.map((t) => t.id)).size, TOTAL);
  assert.equal(server.pagesRead.tasks, Math.ceil(TOTAL / SYNC_PAGE_SIZE));
  assert.equal(r2.pushedCount, 0);
});

test('9. Offline edits and deletions persist across simulated restart and sync on reconnect', async () => {
  const server = new MockFirestoreServer();
  const initial = emptyState();
  initial.tasks = [makeTask('t_keep'), makeTask('t_del')];
  initial.brainNotes = [makeBrainNote('n_edit', {content: 'before'})];

  await performFullSync('u1', initial, RECORD_ONLY_TOGGLES, 'merge', server.adapter());

  // User goes offline: edits note, deletes task, creates quick capture
  const offlineState = structuredClone(initial);
  offlineState.tasks = [makeTask('t_keep')];
  offlineState.brainNotes = [
    makeBrainNote('n_edit', {content: 'edited offline', updatedAt: '2026-12-27T09:00:00.000Z'}),
  ];
  offlineState.quickCaptures = [makeQuickCapture('qc_offline')];
  recordStateDeletions('u1', initial, offlineState);

  assert.equal(hasPendingSync('u1'), true);
  assert.ok(loadTombstones('u1').tasks['t_del']);

  // Simulate app restart (localStorage persists, memory state reloaded)
  const persistedStorage = storage.snapshot();
  storage.restore(persistedStorage);
  assert.equal(hasPendingSync('u1'), true);
  assert.ok(loadTombstones('u1').tasks['t_del']);

  // Reconnect and sync
  const r = await performFullSync('u1', offlineState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(r.conflicts.length, 0);
  assert.equal(hasPendingSync('u1'), false);
  assert.equal(server.getDoc('tasks', 't_del')?.deleted, true);
  assert.equal(
    (server.getDoc('notes', 'n_edit')?.payload as {item: BrainNote}).item.content,
    'edited offline',
  );
  assert.equal(server.getDoc('notes', 'qc_offline')?.deleted, false);
});

test('10. Partial batch write failure preserves tombstones, pending queue, and checkpoints committed chunk for safe retry', async () => {
  const server = new MockFirestoreServer();
  const state = emptyState();
  state.tasks = Array.from({length: 650}, (_, i) =>
    makeTask(`t_${String(i).padStart(4, '0')}`),
  );
  state.habits = [makeHabit('h_fail')];

  // First sync habits only so h_fail exists in cloud
  const seed = emptyState();
  seed.habits = [makeHabit('h_fail')];
  await performFullSync('u1', seed, RECORD_ONLY_TOGGLES, 'merge', server.adapter());

  // Now delete habit AND add 650 tasks; inject failure on chunk index 1 (second 300-task chunk)
  const nextState = structuredClone(state);
  nextState.habits = [];
  recordStateDeletions('u1', seed, nextState);
  server.resetStats();
  server.failOnChunkIndex = 1;

  await assert.rejects(
    () => performFullSync('u1', nextState, RECORD_ONLY_TOGGLES, 'merge', server.adapter()),
    /Injected Firestore write failure/,
  );

  // Pending flag & tombstone MUST survive failure; first 300 tasks checkpointed
  assert.equal(hasPendingSync('u1'), true);
  assert.ok(loadTombstones('u1').habits['h_fail']);
  assert.equal(server.getCol('tasks').size, 300);
  assert.equal(Object.keys(loadSyncedRevisions('u1').tasks).length, 300);
  assert.equal(server.getDoc('habits', 'h_fail')?.deleted, false);

  // Clear injected failure and retry
  server.failOnChunkIndex = null;
  server.resetStats();
  const retryRes = await performFullSync('u1', nextState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(retryRes.conflicts.length, 0);
  assert.equal(hasPendingSync('u1'), false);
  assert.equal(server.getCol('tasks').size, 650);
  assert.equal(server.getDoc('habits', 'h_fail')?.deleted, true);
  // Only remaining 350 tasks + 1 habit tombstone pushed on retry
  assert.equal(retryRes.pushedCount, 351);
});

test('11. Deleted records never reappear across repeated syncs even if another device still holds stale copy', async () => {
  const server = new MockFirestoreServer();
  const base = emptyState();
  base.brainNotes = [makeBrainNote('bn_stay_dead')];
  base.habits = [makeHabit('h_stay_dead')];
  base.journalEntries = [makeJournal('j_stay_dead')];
  base.transactions = [makeTx('tx_stay_dead')];
  base.tasks = [makeTask('t_stay_dead')];

  await performFullSync('u1', base, RECORD_ONLY_TOGGLES, 'merge', server.adapter());

  // Device A deletes everything
  const afterDel = emptyState();
  recordStateDeletions('u1', base, afterDel);
  await performFullSync('u1', afterDel, RECORD_ONLY_TOGGLES, 'merge', server.adapter());

  // Stale Device B (with no local tombstones) still holds old local copies and syncs twice
  storage.clear();
  const staleRes1 = await performFullSync('u1', base, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(staleRes1.mergedState.brainNotes.length, 0);
  assert.equal(staleRes1.mergedState.habits.length, 0);
  assert.equal(staleRes1.mergedState.journalEntries.length, 0);
  assert.equal(staleRes1.mergedState.transactions.length, 0);
  assert.equal(staleRes1.mergedState.tasks.length, 0);

  const staleRes2 = await performFullSync('u1', staleRes1.mergedState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(staleRes2.mergedState.brainNotes.length, 0);
  assert.equal(staleRes2.mergedState.habits.length, 0);
  assert.equal(staleRes2.mergedState.journalEntries.length, 0);
  assert.equal(staleRes2.mergedState.transactions.length, 0);
  assert.equal(staleRes2.mergedState.tasks.length, 0);
  assert.equal(staleRes2.pushedCount, 0);
});

test('12. Concurrent conflicting edits on brainNotes, quickCaptures, tasks, journal, transactions resolve cleanly', async () => {
  const server = new MockFirestoreServer();
  const initial = emptyState();
  initial.brainNotes = [makeBrainNote('bn_c', {content: 'base'})];
  initial.quickCaptures = [makeQuickCapture('qc_c', {content: 'base'})];
  initial.tasks = [makeTask('t_c', {title: 'base'})];
  initial.journalEntries = [makeJournal('j_c', {freeNote: 'base'})];
  initial.transactions = [makeTx('tx_c', {amount: 100})];

  await performFullSync('u1', initial, RECORD_ONLY_TOGGLES, 'merge', server.adapter());

  // Another device updates all 5 in cloud (revision -> 2)
  server.seedDoc(
    'notes',
    'u1',
    'bn_c',
    {kind: 'brain', item: makeBrainNote('bn_c', {content: 'cloud edit', updatedAt: server.advanceMinutes(5)})} as unknown as Record<string, unknown>,
    {revision: 2},
  );
  server.seedDoc(
    'notes',
    'u1',
    'qc_c',
    {kind: 'quick', item: makeQuickCapture('qc_c', {content: 'cloud quick'})} as unknown as Record<string, unknown>,
    {revision: 2},
  );
  server.seedDoc(
    'tasks',
    'u1',
    't_c',
    makeTask('t_c', {title: 'cloud task'}) as unknown as Record<string, unknown>,
    {revision: 2},
  );
  server.seedDoc(
    'journal',
    'u1',
    'j_c',
    makeJournal('j_c', {freeNote: 'cloud journal'}) as unknown as Record<string, unknown>,
    {revision: 2},
  );
  server.seedDoc(
    'transactions',
    'u1',
    'tx_c',
    makeTx('tx_c', {amount: 250}) as unknown as Record<string, unknown>,
    {revision: 2},
  );

  // Local device edits all 5 offline
  const localEdited = emptyState();
  localEdited.brainNotes = [makeBrainNote('bn_c', {content: 'local edit', updatedAt: '2026-12-27T08:02:00.000Z'})];
  localEdited.quickCaptures = [makeQuickCapture('qc_c', {content: 'local quick'})];
  localEdited.tasks = [makeTask('t_c', {title: 'local task'})];
  localEdited.journalEntries = [makeJournal('j_c', {freeNote: 'local journal'})];
  localEdited.transactions = [makeTx('tx_c', {amount: 175})];

  const syncRes = await performFullSync('u1', localEdited, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(syncRes.conflicts.length, 5);
  assert.equal(hasPendingSync('u1'), true);

  // Resolve brain note -> local, quick capture -> cloud, task -> local, journal -> cloud, tx -> local
  let current = syncRes.mergedState;
  const byId = new Map(syncRes.conflicts.map((c) => [c.id, c]));

  current = await resolveAndPushConflict('u1', current, byId.get('conflict_note_bn_c')!, 'local', server.adapter());
  current = await resolveAndPushConflict('u1', current, byId.get('conflict_quick_qc_c')!, 'cloud', server.adapter());
  current = await resolveAndPushConflict('u1', current, byId.get('conflict_task_t_c')!, 'local', server.adapter());
  current = await resolveAndPushConflict('u1', current, byId.get('conflict_journal_j_c')!, 'cloud', server.adapter());
  current = await resolveAndPushConflict('u1', current, byId.get('conflict_tx_tx_c')!, 'local', server.adapter());
  clearSyncPending('u1');

  assert.equal(current.brainNotes[0].content, 'local edit');
  assert.equal(current.quickCaptures[0].content, 'cloud quick');
  assert.equal((server.getDoc('notes', 'qc_c')?.payload as {kind: string}).kind, 'quick');
  assert.equal(current.tasks[0].title, 'local task');
  assert.equal(current.journalEntries[0].freeNote, 'cloud journal');
  assert.equal(current.transactions[0].amount, 175);

  // Next sync emits 0 conflicts and 0 unnecessary writes
  server.resetStats();
  const after = await performFullSync('u1', current, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(after.conflicts.length, 0);
  assert.equal(after.pushedCount, 0);
});

test('13. Canonical JSON diffing ignores property insertion order and undefined fields', () => {
  const a = {z: 1, a: 'hello', nested: {b: true, a: [1, undefined, 2]}, undef: undefined};
  const b = {a: 'hello', nested: {a: [1, 2], b: true}, z: 1};
  assert.equal(areJsonEqual(a, b), true);
  assert.equal(canonicalStringify(a), canonicalStringify(b));
  assert.equal(areJsonEqual({...a, z: 2}, b), false);
});

test('14. recordStateDeletions captures removals across all 6 arrays and is idempotent', () => {
  const prev = emptyState();
  prev.tasks = [makeTask('t1')];
  prev.habits = [makeHabit('h1')];
  prev.journalEntries = [makeJournal('j1')];
  prev.brainNotes = [makeBrainNote('bn1')];
  prev.quickCaptures = [makeQuickCapture('qc1')];
  prev.transactions = [makeTx('tx1')];

  const next = emptyState();
  assert.equal(recordStateDeletions('u1', prev, next), 6);
  // Idempotent on StrictMode double-invoke
  assert.equal(recordStateDeletions('u1', prev, next), 0);

  const tombs = loadTombstones('u1');
  assert.ok(tombs.tasks['t1']);
  assert.ok(tombs.habits['h1']);
  assert.ok(tombs.journal['j1']);
  assert.ok(tombs.notes['bn1']);
  assert.ok(tombs.notes['qc1']);
  assert.ok(tombs.transactions['tx1']);
});

// ---------------------------------------------------------------------------
// Cross-Account Isolation & Legacy Migration Tests (15-25)
// ---------------------------------------------------------------------------

test('15. User A creates local data (IDB + LS), signs out, User B signs in and cannot see User A data', async () => {
  const stateA = emptyState();
  stateA.tasks = [makeTask('a_task_1', {title: 'User A Private Task'})];
  stateA.brainNotes = [makeBrainNote('a_note_1', {title: 'User A Secret Note'})];

  await saveAppState(stateA, 'userA');
  assert.equal(mockIDB.hasRaw('state', 'state:uid:userA'), true);
  assert.ok(storage.getItem('my_life_os_state_v2:uid:userA'));

  // Simulate sign-out -> User B sign-in
  setActiveSyncSession(null);
  setActiveSyncSession('userB');

  const loadedB = await loadAppState('userB');
  assert.equal(loadedB.tasks.length, 0);
  assert.equal(loadedB.brainNotes.length, 0);
  assert.equal(mockIDB.hasRaw('state', 'state:uid:userB'), false);
});

test('16. User B cannot upload User A pending changes or tombstones', async () => {
  const server = new MockFirestoreServer();
  const stateA = emptyState();
  stateA.tasks = [makeTask('a_pending_task', {title: 'Must stay in User A'})];
  await saveAppState(stateA, 'userA');

  const deletedA = emptyState();
  recordStateDeletions('userA', stateA, deletedA);
  assert.equal(hasPendingSync('userA'), true);
  assert.ok(loadTombstones('userA').tasks['a_pending_task']);

  // Sign out A, sign in B with empty B state
  setActiveSyncSession(null);
  setActiveSyncSession('userB');
  assert.equal(hasPendingSync('userB'), false);
  assert.equal(Object.keys(loadTombstones('userB').tasks).length, 0);

  const stateB = await loadAppState('userB');
  const syncB = await performFullSync('userB', stateB, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(syncB.pushedCount, 0);
  assert.equal(server.writtenOps.length, 0);

  // User A pending marker and tombstone remain untouched
  assert.equal(hasPendingSync('userA'), true);
  assert.ok(loadTombstones('userA').tasks['a_pending_task']);
});

test('17. User A signs back in and retains all preserved local state and pending metadata', async () => {
  const stateA = emptyState();
  stateA.brainNotes = [makeBrainNote('a_note_persist', {content: 'Persisted across switch'})];
  await saveAppState(stateA, 'userA');
  markSyncPending('userA');
  saveLastSyncIso('userA', '2026-12-27T10:00:00.000Z');

  // Switch to User B and write User B data
  const stateB = emptyState();
  stateB.tasks = [makeTask('b_task_only', {title: 'User B Only'})];
  await saveAppState(stateB, 'userB');
  saveLastSyncIso('userB', '2026-12-27T11:00:00.000Z');

  // Sign back in as User A
  const reloadedA = await loadAppState('userA');
  assert.equal(reloadedA.brainNotes.length, 1);
  assert.equal(reloadedA.brainNotes[0].content, 'Persisted across switch');
  assert.equal(reloadedA.tasks.length, 0);
  assert.equal(hasPendingSync('userA'), true);
  assert.equal(loadLastSyncIso('userA'), '2026-12-27T10:00:00.000Z');
  assert.equal(loadLastSyncIso('userB'), '2026-12-27T11:00:00.000Z');
});

test('18. Tombstones, syncedRevisions, lastSyncIso, and pending queue are strictly UID-isolated', () => {
  const tA = loadTombstones('userA');
  tA.habits['shared_id'] = '2026-12-27T08:00:00.000Z';
  saveTombstones('userA', tA);

  const rA = loadSyncedRevisions('userA');
  rA.tasks['shared_id'] = 7;
  saveSyncedRevisions('userA', rA);
  markSyncPending('userA');

  const rB = loadSyncedRevisions('userB');
  rB.tasks['shared_id'] = 2;
  saveSyncedRevisions('userB', rB);

  assert.ok(loadTombstones('userA').habits['shared_id']);
  assert.equal(loadTombstones('userB').habits['shared_id'], undefined);
  assert.equal(loadSyncedRevisions('userA').tasks['shared_id'], 7);
  assert.equal(loadSyncedRevisions('userB').tasks['shared_id'], 2);
  assert.equal(hasPendingSync('userA'), true);
  assert.equal(hasPendingSync('userB'), false);

  // Invalid/empty UID must throw instead of falling back to an unscoped global key
  assert.throws(() => loadTombstones(''));
  assert.throws(() => loadSyncedRevisions('bad/uid'));
  assert.throws(() => hasPendingSync(''));
  assert.throws(() => loadLastSyncIso('invalid uid'));
});

test('19. Account switch mid-sync cancels stale performFullSync and prevents cross-account writes', async () => {
  const server = new MockFirestoreServer();
  const stateA = emptyState();
  stateA.tasks = Array.from({length: 650}, (_, i) =>
    makeTask(`a_t_${String(i).padStart(4, '0')}`),
  );

  const epochA = setActiveSyncSession('userA');
  const guardA = {
    uid: 'userA',
    isActive: () => isSyncSessionActive('userA', epochA),
  };

  const baseAdapter = server.adapter();
  const switchingAdapter: SyncBatchAdapter = {
    ...baseAdapter,
    commitOps: async (pathLabel, ops, onChunkCommitted, assertActive) => {
      return baseAdapter.commitOps(
        pathLabel,
        ops,
        (chunk) => {
          onChunkCommitted?.(chunk);
          // Simulate User A signing out and User B signing in immediately after chunk 0
          setActiveSyncSession('userB');
        },
        assertActive,
      );
    },
  };

  await assert.rejects(
    () => performFullSync('userA', stateA, RECORD_ONLY_TOGGLES, 'merge', switchingAdapter, guardA),
    (err: unknown) => err instanceof SyncCancelledError,
  );

  // Chunk 0 (300 tasks) committed to userA before switch; remaining chunks NEVER ran
  assert.equal(server.committedBatches.length, 1);
  assert.equal(server.committedBatches[0], 300);
  assert.equal(Object.keys(loadSyncedRevisions('userA').tasks).length, 300);
  // Zero leakage into userB
  assert.equal(Object.keys(loadSyncedRevisions('userB').tasks).length, 0);
  assert.equal(hasPendingSync('userB'), false);
  assert.equal(loadLastSyncIso('userB'), null);
});

test('20. Account switch mid-conflict-resolution cancels write before touching User B session', async () => {
  const server = new MockFirestoreServer();
  const stateA = emptyState();
  stateA.tasks = [makeTask('c_task', {title: 'local A'})];
  server.seedDoc(
    'tasks',
    'userA',
    'c_task',
    makeTask('c_task', {title: 'cloud A'}) as unknown as Record<string, unknown>,
    {revision: 2},
  );

  const syncRes = await performFullSync('userA', stateA, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(syncRes.conflicts.length, 1);

  const epochA = setActiveSyncSession('userA');
  const guardA = {
    uid: 'userA',
    isActive: () => isSyncSessionActive('userA', epochA),
  };

  const baseAdapter = server.adapter();
  const switchingAdapter: SyncBatchAdapter = {
    ...baseAdapter,
    getDocSnapshot: async (uid, subcol, docId) => {
      if (!baseAdapter.getDocSnapshot) {
        throw new Error('Expected baseAdapter.getDocSnapshot to be defined');
      }
      const snap = await baseAdapter.getDocSnapshot(uid, subcol, docId);
      setActiveSyncSession('userB');
      return snap;
    },
  };

  server.resetStats();
  await assert.rejects(
    () =>
      resolveAndPushConflict(
        'userA',
        syncRes.mergedState,
        syncRes.conflicts[0],
        'local',
        switchingAdapter,
        guardA,
      ),
    (err: unknown) => err instanceof SyncCancelledError,
  );
  assert.equal(server.writtenOps.length, 0);
  assert.equal(Object.keys(loadSyncedRevisions('userB').tasks).length, 0);
});

test('21. Application restart with User B authenticated loads only User B state and metadata', async () => {
  const stateA = emptyState();
  stateA.tasks = [makeTask('task_a', {title: 'From A'})];
  await saveAppState(stateA, 'userA');

  const guestState = emptyState();
  guestState.tasks = [makeTask('task_g', {title: 'From Guest'})];
  await saveAppState(guestState, null);

  const stateB = emptyState();
  stateB.tasks = [makeTask('task_b', {title: 'From B'})];
  await saveAppState(stateB, 'userB');
  saveLastSyncIso('userB', '2026-12-27T15:30:00.000Z');

  // Simulate restart: snapshot persisted storage, reset in-memory session state
  const lsSnap = storage.snapshot();
  const idbA = mockIDB.getRaw('state', 'state:uid:userA');
  const idbG = mockIDB.getRaw('state', 'state:guest');
  const idbB = mockIDB.getRaw('state', 'state:uid:userB');
  storage.restore(lsSnap);
  mockIDB.reset();
  mockIDB.setRaw('state', 'state:uid:userA', idbA);
  mockIDB.setRaw('state', 'state:guest', idbG);
  mockIDB.setRaw('state', 'state:uid:userB', idbB);

  setActiveSyncSession('userB');
  const restartedB = await loadAppState('userB');
  assert.deepEqual(restartedB.tasks.map((t) => t.id), ['task_b']);
  assert.equal(loadLastSyncIso('userB'), '2026-12-27T15:30:00.000Z');
});

test('22. Legacy unscoped data is never auto-assigned to authenticated accounts', async () => {
  const legacyState = emptyState();
  legacyState.tasks = [makeTask('legacy_task', {title: 'Legacy Unscoped'})];
  mockIDB.setRaw('state', 'primary_state', legacyState);
  storage.setItem('my_life_os_state_v1', JSON.stringify(legacyState));
  storage.setItem('my_life_os_sync_queue_v1', '2026-12-26T00:00:00.000Z');

  assert.equal(await hasLegacyAppState(), true);
  assert.equal(hasLegacyUnscopedSyncMetadata(), true);

  // Authenticated user signing in MUST NOT inherit legacy state or legacy pending queue
  const loadedA = await loadAppState('userA');
  assert.equal(loadedA.tasks.length, 0);
  assert.equal(hasPendingSync('userA'), false);
  assert.equal(getLegacyStateMigrationStatus(), 'idle');
  // Legacy originals remain intact
  assert.equal(mockIDB.hasRaw('state', 'primary_state'), true);
  assert.ok(storage.getItem('my_life_os_state_v1'));
});

test('23. Legacy migration to guest is resumable after interruption and idempotent, preserving originals', async () => {
  const legacyState = emptyState();
  legacyState.brainNotes = [makeBrainNote('legacy_bn', {title: 'Old Guest Note'})];
  mockIDB.setRaw('state', 'primary_state', legacyState);
  storage.setItem('my_life_os_state_v1', JSON.stringify(legacyState));

  // Simulate interrupted previous migration
  storage.setItem('my_life_os_legacy_state_migration_v1', 'in_progress');
  assert.equal(getLegacyStateMigrationStatus(), 'in_progress');

  const res1 = await migrateLegacyStateToGuest();
  assert.equal(res1.status, 'migrated');
  assert.equal(getLegacyStateMigrationStatus(), 'completed');

  const guestLoaded = await loadAppState(null);
  assert.deepEqual(guestLoaded.brainNotes.map((n) => n.id), ['legacy_bn']);

  // Original legacy keys preserved untouched
  assert.equal(mockIDB.hasRaw('state', 'primary_state'), true);
  assert.ok(storage.getItem('my_life_os_state_v1'));

  // Repeat call is idempotent
  const res2 = await migrateLegacyStateToGuest();
  assert.equal(res2.status, 'already_completed');

  // Authenticated User B still cannot see migrated guest data
  const loadedB = await loadAppState('userB');
  assert.equal(loadedB.brainNotes.length, 0);
});

test('24. Account deletion cleanup removes ONLY deleted user data and sync metadata', async () => {
  const legacyState = emptyState();
  legacyState.tasks = [makeTask('legacy_keep')];
  mockIDB.setRaw('state', 'primary_state', legacyState);
  storage.setItem('my_life_os_state_v1', JSON.stringify(legacyState));
  storage.setItem('my_life_os_tombstones_v1', '{"tasks":{"legacy_keep":"2026-12-20"}}');

  const stateA = emptyState();
  stateA.tasks = [makeTask('a_delete_me')];
  await saveAppState(stateA, 'userA');
  markSyncPending('userA');
  saveLastSyncIso('userA', '2026-12-27T08:00:00.000Z');
  saveTombstones('userA', {...loadTombstones('userA'), tasks: {a_del: '2026-12-27T08:00:00.000Z'}});

  const stateB = emptyState();
  stateB.tasks = [makeTask('b_keep_me')];
  await saveAppState(stateB, 'userB');
  markSyncPending('userB');
  saveLastSyncIso('userB', '2026-12-27T09:00:00.000Z');
  saveTombstones('userB', {...loadTombstones('userB'), tasks: {b_del: '2026-12-27T09:00:00.000Z'}});

  const guestState = emptyState();
  guestState.tasks = [makeTask('g_keep_me')];
  await saveAppState(guestState, null);

  // Clean up User A (exact same local cleanup performed by deleteAccountAndCloudData)
  clearUserSyncMetadata('userA');
  await deleteUserAppState('userA');

  // User A removed
  assert.equal(mockIDB.hasRaw('state', 'state:uid:userA'), false);
  assert.equal(storage.getItem('my_life_os_state_v2:uid:userA'), null);
  assert.equal(hasPendingSync('userA'), false);
  assert.equal(loadLastSyncIso('userA'), null);
  assert.equal(Object.keys(loadTombstones('userA').tasks).length, 0);

  // User B, guest, and legacy originals completely intact
  assert.deepEqual((await loadAppState('userB')).tasks.map((t) => t.id), ['b_keep_me']);
  assert.equal(hasPendingSync('userB'), true);
  assert.equal(loadLastSyncIso('userB'), '2026-12-27T09:00:00.000Z');
  assert.ok(loadTombstones('userB').tasks['b_del']);
  assert.deepEqual((await loadAppState(null)).tasks.map((t) => t.id), ['g_keep_me']);
  assert.equal(mockIDB.hasRaw('state', 'primary_state'), true);
  assert.ok(storage.getItem('my_life_os_state_v1'));
  assert.ok(storage.getItem('my_life_os_tombstones_v1'));
});

test('25. clearAllAppData(uid) resets only the specified account scope', async () => {
  const stateA = emptyState();
  stateA.tasks = [makeTask('a_clear')];
  await saveAppState(stateA, 'userA');

  const stateB = emptyState();
  stateB.tasks = [makeTask('b_preserve')];
  await saveAppState(stateB, 'userB');

  const freshA = await clearAllAppData('userA');
  assert.equal(freshA.tasks.length, 0);
  assert.equal((await loadAppState('userA')).tasks.length, 0);
  assert.deepEqual((await loadAppState('userB')).tasks.map((t) => t.id), ['b_preserve']);
});

// ---------------------------------------------------------------------------
// Bug #2: Finance withdrawal txType preservation (Tests 26-28)
// ---------------------------------------------------------------------------

test('26. Finance withdrawal transaction preserves txType and payload.type across sync and pull', async () => {
  const server = new MockFirestoreServer();
  const devA = emptyState();
  devA.transactions = [
    makeTx('tx_w_1', {
      type: 'withdrawal',
      amount: 120000,
      category: 'Emergency Fund',
      description: 'Goal withdrawal',
      savingsGoalId: 'goal_1',
    }),
  ];

  const r1 = await performFullSync('u1', devA, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(r1.conflicts.length, 0);
  assert.equal(r1.pushedCount, 1);

  const stored = server.getDoc('transactions', 'tx_w_1');
  assert.ok(stored);
  assert.equal(stored.txType, 'withdrawal');
  assert.equal(stored.payload.type, 'withdrawal');
  assert.equal(stored.payload.savingsGoalId, 'goal_1');

  // Pull on fresh Device B
  storage.clear();
  const r2 = await performFullSync('u1', emptyState(), RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(r2.mergedState.transactions.length, 1);
  assert.equal(r2.mergedState.transactions[0].type, 'withdrawal');
  assert.equal(r2.mergedState.transactions[0].amount, 120000);
  assert.equal(r2.pushedCount, 0);
});

test('27. Finance conflict resolution preserves withdrawal, income, expense, and saving types consistently', async () => {
  const server = new MockFirestoreServer();
  const types: FinanceTransaction['type'][] = ['income', 'expense', 'saving', 'withdrawal'];

  // Seed initial v1 records and sync
  const base = emptyState();
  base.transactions = types.map((tp) =>
    makeTx(`tx_${tp}`, {type: tp, amount: 100, description: `base ${tp}`}),
  );
  await performFullSync('u1', base, RECORD_ONLY_TOGGLES, 'merge', server.adapter());

  // Cloud updates all 4 (revision -> 2)
  for (const tp of types) {
    server.seedDoc(
      'transactions',
      'u1',
      `tx_${tp}`,
      makeTx(`tx_${tp}`, {type: tp, amount: 300, description: `cloud ${tp}`}) as unknown as Record<string, unknown>,
      {revision: 2, txType: tp},
    );
  }

  // Local edits all 4 offline
  const local = emptyState();
  local.transactions = types.map((tp) =>
    makeTx(`tx_${tp}`, {type: tp, amount: 200, description: `local ${tp}`}),
  );

  const syncRes = await performFullSync('u1', local, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(syncRes.conflicts.length, 4);

  const byId = new Map(syncRes.conflicts.map((c) => [c.id, c]));
  let current = syncRes.mergedState;

  // Test local-wins on withdrawal + saving, cloud-wins on income + expense
  current = await resolveAndPushConflict('u1', current, byId.get('conflict_tx_tx_withdrawal')!, 'local', server.adapter());
  current = await resolveAndPushConflict('u1', current, byId.get('conflict_tx_tx_saving')!, 'local', server.adapter());
  current = await resolveAndPushConflict('u1', current, byId.get('conflict_tx_tx_income')!, 'cloud', server.adapter());
  current = await resolveAndPushConflict('u1', current, byId.get('conflict_tx_tx_expense')!, 'cloud', server.adapter());

  assert.equal(server.getDoc('transactions', 'tx_withdrawal')?.txType, 'withdrawal');
  assert.equal(server.getDoc('transactions', 'tx_withdrawal')?.payload.type, 'withdrawal');
  assert.equal(server.getDoc('transactions', 'tx_withdrawal')?.payload.amount, 200);

  assert.equal(server.getDoc('transactions', 'tx_saving')?.txType, 'saving');
  assert.equal(server.getDoc('transactions', 'tx_saving')?.payload.type, 'saving');
  assert.equal(server.getDoc('transactions', 'tx_saving')?.payload.amount, 200);

  assert.equal(server.getDoc('transactions', 'tx_income')?.txType, 'income');
  assert.equal(server.getDoc('transactions', 'tx_income')?.payload.type, 'income');
  assert.equal(server.getDoc('transactions', 'tx_income')?.payload.amount, 300);

  assert.equal(server.getDoc('transactions', 'tx_expense')?.txType, 'expense');
  assert.equal(server.getDoc('transactions', 'tx_expense')?.payload.type, 'expense');
  assert.equal(server.getDoc('transactions', 'tx_expense')?.payload.amount, 300);

  // Also verify cloud-wins resolution with a withdrawal
  server.seedDoc(
    'transactions',
    'u1',
    'tx_withdrawal',
    makeTx('tx_withdrawal', {type: 'withdrawal', amount: 500, description: 'cloud w2'}) as unknown as Record<string, unknown>,
    {revision: 5, txType: 'withdrawal'},
  );
  const localW2 = structuredClone(current);
  localW2.transactions = localW2.transactions.map((t) =>
    t.id === 'tx_withdrawal' ? {...t, amount: 450, description: 'local w2'} : t,
  );
  const syncRes2 = await performFullSync('u1', localW2, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  const wConflict = syncRes2.conflicts.find((c) => c.recordId === 'tx_withdrawal');
  assert.ok(wConflict);
  const afterCloud = await resolveAndPushConflict('u1', syncRes2.mergedState, wConflict, 'cloud', server.adapter());
  assert.equal(afterCloud.transactions.find((t) => t.id === 'tx_withdrawal')?.type, 'withdrawal');
  assert.equal(afterCloud.transactions.find((t) => t.id === 'tx_withdrawal')?.amount, 500);
  assert.equal(server.getDoc('transactions', 'tx_withdrawal')?.txType, 'withdrawal');
  assert.equal(server.getDoc('transactions', 'tx_withdrawal')?.payload.type, 'withdrawal');
});

test('28. Legacy transaction docs missing payload.type fall back to top-level txType, and rules/blueprint allow withdrawal', async () => {
  const server = new MockFirestoreServer();
  const types: FinanceTransaction['type'][] = ['withdrawal', 'income', 'saving', 'expense'];

  for (const tp of types) {
    const payloadWithoutType: Record<string, unknown> = {
      id: `legacy_${tp}`,
      date: '2026-12-20',
      amount: 7500,
      category: 'Legacy',
      description: `Legacy ${tp}`,
      createdAt: '2026-12-20T08:00:00.000Z',
    };
    server.seedDoc('transactions', 'u1', `legacy_${tp}`, payloadWithoutType, {
      revision: 1,
      txType: tp,
    });
  }

  const res = await performFullSync('u1', emptyState(), RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(res.mergedState.transactions.length, 4);
  for (const tp of types) {
    const tx = res.mergedState.transactions.find((t) => t.id === `legacy_${tp}`);
    assert.ok(tx, `expected legacy_${tp}`);
    assert.equal(tx.type, tp);
  }

  const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
  assert.match(rules, /data\.txType\s+in\s+\['income',\s*'expense',\s*'saving',\s*'withdrawal'\]/);

  const blueprint = JSON.parse(readFileSync(resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8'));
  assert.deepEqual(blueprint.entities.UserTransaction.properties.txType.enum, [
    'income',
    'expense',
    'saving',
    'withdrawal',
  ]);
});

// ---------------------------------------------------------------------------
// Bug #3: Offline local edits preserved on cloud deletion (Tests 29-38)
// ---------------------------------------------------------------------------

test('29. Tasks delete_vs_edit conflict lifecycle (keep local and accept cloud deletion)', async () => {
  for (const resolution of ['local', 'cloud'] as const) {
    storage.clear();
    const server = new MockFirestoreServer();
    const base = emptyState();
    base.tasks = [makeTask('t_dve', {title: 'Initial task', completed: false})];

    await performFullSync('u1', base, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    const devAStorage = storage.snapshot();

    // Device B pulls initial state
    storage.clear();
    const devB1 = await performFullSync('u1', emptyState(), RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    const devBStorage = storage.snapshot();

    // Device A deletes the task and syncs
    storage.restore(devAStorage);
    const devADel = emptyState();
    recordStateDeletions('u1', base, devADel);
    await performFullSync('u1', devADel, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    assert.equal(server.getDoc('tasks', 't_dve')?.deleted, true);

    // Device B edits task offline, then syncs
    storage.restore(devBStorage);
    const devBEdited = structuredClone(devB1.mergedState);
    devBEdited.tasks = [makeTask('t_dve', {title: 'Edited offline on B', completed: false})];

    server.resetStats();
    const syncB = await performFullSync('u1', devBEdited, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    assert.equal(syncB.mergedState.tasks.length, 1);
    assert.equal(syncB.mergedState.tasks[0].title, 'Edited offline on B');
    assert.equal(syncB.conflicts.length, 1);
    assert.equal(syncB.conflicts[0].id, 'conflict_del_task_t_dve');
    assert.equal(syncB.conflicts[0].conflictKind, 'delete_vs_edit');
    assert.equal(syncB.conflicts[0].domain, 'tasks');
    // Must NOT auto-resurrect in cloud
    assert.equal(server.getDoc('tasks', 't_dve')?.deleted, true);
    assert.equal(server.writtenOps.length, 0);
    // Persisted conflict survives restart
    assert.equal(loadPersistedConflicts('u1').length, 1);

    // Resolve
    const resolved = await resolveAndPushConflict(
      'u1',
      syncB.mergedState,
      syncB.conflicts[0],
      resolution,
      server.adapter(),
    );
    assert.equal(loadPersistedConflicts('u1').length, 0);

    // Simulate restart + follow-up sync
    const postStorage = storage.snapshot();
    storage.restore(postStorage);
    const after = await performFullSync('u1', resolved, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    assert.equal(after.conflicts.length, 0);
    assert.equal(after.pushedCount, 0);

    if (resolution === 'local') {
      assert.equal(after.mergedState.tasks.length, 1);
      assert.equal(after.mergedState.tasks[0].title, 'Edited offline on B');
      assert.equal(server.getDoc('tasks', 't_dve')?.deleted, false);
    } else {
      assert.equal(after.mergedState.tasks.length, 0);
      assert.equal(server.getDoc('tasks', 't_dve')?.deleted, true);
      assert.ok(loadTombstones('u1').tasks['t_dve']);
    }
  }
});

test('30. Habits delete_vs_edit conflict lifecycle (keep local and accept cloud deletion)', async () => {
  for (const resolution of ['local', 'cloud'] as const) {
    storage.clear();
    const server = new MockFirestoreServer();
    const base = emptyState();
    base.habits = [makeHabit('h_dve', {completedDates: ['2026-12-26']})];

    await performFullSync('u1', base, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    const devAStorage = storage.snapshot();

    storage.clear();
    const devB1 = await performFullSync('u1', emptyState(), RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    const devBStorage = storage.snapshot();

    storage.restore(devAStorage);
    const devADel = emptyState();
    recordStateDeletions('u1', base, devADel);
    await performFullSync('u1', devADel, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    assert.equal(server.getDoc('habits', 'h_dve')?.deleted, true);

    storage.restore(devBStorage);
    const devBEdited = structuredClone(devB1.mergedState);
    devBEdited.habits = [makeHabit('h_dve', {completedDates: ['2026-12-26', '2026-12-27']})];

    server.resetStats();
    const syncB = await performFullSync('u1', devBEdited, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    assert.equal(syncB.mergedState.habits.length, 1);
    assert.deepEqual(syncB.mergedState.habits[0].completedDates, ['2026-12-26', '2026-12-27']);
    assert.equal(syncB.conflicts.length, 1);
    assert.equal(syncB.conflicts[0].id, 'conflict_del_habit_h_dve');
    assert.equal(syncB.conflicts[0].conflictKind, 'delete_vs_edit');
    assert.equal(syncB.conflicts[0].domain, 'habits');
    assert.equal(server.getDoc('habits', 'h_dve')?.deleted, true);
    assert.equal(loadPersistedConflicts('u1').length, 1);

    const resolved = await resolveAndPushConflict('u1', syncB.mergedState, syncB.conflicts[0], resolution, server.adapter());
    assert.equal(loadPersistedConflicts('u1').length, 0);

    const postStorage = storage.snapshot();
    storage.restore(postStorage);
    const after = await performFullSync('u1', resolved, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    assert.equal(after.conflicts.length, 0);
    assert.equal(after.pushedCount, 0);

    if (resolution === 'local') {
      assert.equal(after.mergedState.habits.length, 1);
      assert.deepEqual(after.mergedState.habits[0].completedDates, ['2026-12-26', '2026-12-27']);
      assert.equal(server.getDoc('habits', 'h_dve')?.deleted, false);
    } else {
      assert.equal(after.mergedState.habits.length, 0);
      assert.equal(server.getDoc('habits', 'h_dve')?.deleted, true);
      assert.ok(loadTombstones('u1').habits['h_dve']);
    }
  }
});

test('31. Journal delete_vs_edit conflict lifecycle (keep local and accept cloud deletion)', async () => {
  for (const resolution of ['local', 'cloud'] as const) {
    storage.clear();
    const server = new MockFirestoreServer();
    const base = emptyState();
    base.journalEntries = [makeJournal('j_dve', {freeNote: 'Original entry'})];

    await performFullSync('u1', base, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    const devAStorage = storage.snapshot();

    storage.clear();
    const devB1 = await performFullSync('u1', emptyState(), RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    const devBStorage = storage.snapshot();

    storage.restore(devAStorage);
    const devADel = emptyState();
    recordStateDeletions('u1', base, devADel);
    await performFullSync('u1', devADel, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    assert.equal(server.getDoc('journal', 'j_dve')?.deleted, true);

    storage.restore(devBStorage);
    const devBEdited = structuredClone(devB1.mergedState);
    devBEdited.journalEntries = [
      makeJournal('j_dve', {freeNote: 'Offline reflection edit', updatedAt: '2026-12-27T09:15:00.000Z'}),
    ];

    const syncB = await performFullSync('u1', devBEdited, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    assert.equal(syncB.mergedState.journalEntries.length, 1);
    assert.equal(syncB.mergedState.journalEntries[0].freeNote, 'Offline reflection edit');
    assert.equal(syncB.conflicts.length, 1);
    assert.equal(syncB.conflicts[0].id, 'conflict_del_journal_j_dve');
    assert.equal(syncB.conflicts[0].conflictKind, 'delete_vs_edit');
    assert.equal(server.getDoc('journal', 'j_dve')?.deleted, true);
    assert.equal(loadPersistedConflicts('u1').length, 1);

    const resolved = await resolveAndPushConflict('u1', syncB.mergedState, syncB.conflicts[0], resolution, server.adapter());
    assert.equal(loadPersistedConflicts('u1').length, 0);

    const postStorage = storage.snapshot();
    storage.restore(postStorage);
    const after = await performFullSync('u1', resolved, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    assert.equal(after.conflicts.length, 0);
    assert.equal(after.pushedCount, 0);

    if (resolution === 'local') {
      assert.equal(after.mergedState.journalEntries.length, 1);
      assert.equal(after.mergedState.journalEntries[0].freeNote, 'Offline reflection edit');
      assert.equal(server.getDoc('journal', 'j_dve')?.deleted, false);
    } else {
      assert.equal(after.mergedState.journalEntries.length, 0);
      assert.equal(server.getDoc('journal', 'j_dve')?.deleted, true);
      assert.ok(loadTombstones('u1').journal['j_dve']);
    }
  }
});

test('32. Finance withdrawal transaction delete_vs_edit conflict lifecycle preserves txType on restore', async () => {
  for (const resolution of ['local', 'cloud'] as const) {
    storage.clear();
    const server = new MockFirestoreServer();
    const base = emptyState();
    base.transactions = [makeTx('tx_dve', {type: 'withdrawal', amount: 50000, description: 'Initial withdrawal'})];

    await performFullSync('u1', base, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    const devAStorage = storage.snapshot();

    storage.clear();
    const devB1 = await performFullSync('u1', emptyState(), RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    const devBStorage = storage.snapshot();

    storage.restore(devAStorage);
    const devADel = emptyState();
    recordStateDeletions('u1', base, devADel);
    await performFullSync('u1', devADel, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    assert.equal(server.getDoc('transactions', 'tx_dve')?.deleted, true);

    storage.restore(devBStorage);
    const devBEdited = structuredClone(devB1.mergedState);
    devBEdited.transactions = [
      makeTx('tx_dve', {type: 'withdrawal', amount: 75000, description: 'Edited offline withdrawal'}),
    ];

    const syncB = await performFullSync('u1', devBEdited, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    assert.equal(syncB.mergedState.transactions.length, 1);
    assert.equal(syncB.mergedState.transactions[0].amount, 75000);
    assert.equal(syncB.mergedState.transactions[0].type, 'withdrawal');
    assert.equal(syncB.conflicts.length, 1);
    assert.equal(syncB.conflicts[0].id, 'conflict_del_tx_tx_dve');
    assert.equal(syncB.conflicts[0].conflictKind, 'delete_vs_edit');
    assert.match(syncB.conflicts[0].localPreview, /withdrawal/i);
    assert.equal(server.getDoc('transactions', 'tx_dve')?.deleted, true);

    const resolved = await resolveAndPushConflict('u1', syncB.mergedState, syncB.conflicts[0], resolution, server.adapter());
    assert.equal(loadPersistedConflicts('u1').length, 0);

    const postStorage = storage.snapshot();
    storage.restore(postStorage);
    const after = await performFullSync('u1', resolved, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    assert.equal(after.conflicts.length, 0);
    assert.equal(after.pushedCount, 0);

    if (resolution === 'local') {
      assert.equal(after.mergedState.transactions.length, 1);
      assert.equal(after.mergedState.transactions[0].type, 'withdrawal');
      assert.equal(after.mergedState.transactions[0].amount, 75000);
      assert.equal(server.getDoc('transactions', 'tx_dve')?.deleted, false);
      assert.equal(server.getDoc('transactions', 'tx_dve')?.txType, 'withdrawal');
      assert.equal(server.getDoc('transactions', 'tx_dve')?.payload.type, 'withdrawal');
    } else {
      assert.equal(after.mergedState.transactions.length, 0);
      assert.equal(server.getDoc('transactions', 'tx_dve')?.deleted, true);
      assert.ok(loadTombstones('u1').transactions['tx_dve']);
    }
  }
});

test('33. Brain Notes and Quick Captures delete_vs_edit conflict lifecycle preserves kind', async () => {
  for (const resolution of ['local', 'cloud'] as const) {
    storage.clear();
    const server = new MockFirestoreServer();
    const base = emptyState();
    base.brainNotes = [makeBrainNote('bn_dve', {content: 'brain v1'})];
    base.quickCaptures = [makeQuickCapture('qc_dve', {content: 'quick v1'})];

    await performFullSync('u1', base, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    const devAStorage = storage.snapshot();

    storage.clear();
    const devB1 = await performFullSync('u1', emptyState(), RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    const devBStorage = storage.snapshot();

    storage.restore(devAStorage);
    const devADel = emptyState();
    recordStateDeletions('u1', base, devADel);
    await performFullSync('u1', devADel, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    assert.equal(server.getDoc('notes', 'bn_dve')?.deleted, true);
    assert.equal(server.getDoc('notes', 'qc_dve')?.deleted, true);

    storage.restore(devBStorage);
    const devBEdited = structuredClone(devB1.mergedState);
    devBEdited.brainNotes = [
      makeBrainNote('bn_dve', {content: 'brain offline edit', updatedAt: '2026-12-27T09:20:00.000Z'}),
    ];
    devBEdited.quickCaptures = [makeQuickCapture('qc_dve', {content: 'quick offline edit', pinned: true})];

    const syncB = await performFullSync('u1', devBEdited, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    assert.equal(syncB.mergedState.brainNotes.length, 1);
    assert.equal(syncB.mergedState.quickCaptures.length, 1);
    assert.equal(syncB.conflicts.length, 2);

    const byId = new Map(syncB.conflicts.map((c) => [c.id, c]));
    assert.equal(byId.get('conflict_del_note_bn_dve')?.conflictKind, 'delete_vs_edit');
    assert.equal(byId.get('conflict_del_quick_qc_dve')?.conflictKind, 'delete_vs_edit');
    assert.equal(server.getDoc('notes', 'bn_dve')?.deleted, true);
    assert.equal(server.getDoc('notes', 'qc_dve')?.deleted, true);

    let current = syncB.mergedState;
    current = await resolveAndPushConflict('u1', current, byId.get('conflict_del_note_bn_dve')!, resolution, server.adapter());
    current = await resolveAndPushConflict('u1', current, byId.get('conflict_del_quick_qc_dve')!, resolution, server.adapter());
    assert.equal(loadPersistedConflicts('u1').length, 0);

    const postStorage = storage.snapshot();
    storage.restore(postStorage);
    const after = await performFullSync('u1', current, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    assert.equal(after.conflicts.length, 0);
    assert.equal(after.pushedCount, 0);

    if (resolution === 'local') {
      assert.equal(after.mergedState.brainNotes[0].content, 'brain offline edit');
      assert.equal(after.mergedState.quickCaptures[0].content, 'quick offline edit');
      assert.equal((server.getDoc('notes', 'bn_dve')?.payload as {kind: string}).kind, 'brain');
      assert.equal((server.getDoc('notes', 'qc_dve')?.payload as {kind: string}).kind, 'quick');
      assert.equal(server.getDoc('notes', 'bn_dve')?.deleted, false);
      assert.equal(server.getDoc('notes', 'qc_dve')?.deleted, false);
    } else {
      assert.equal(after.mergedState.brainNotes.length, 0);
      assert.equal(after.mergedState.quickCaptures.length, 0);
      assert.ok(loadTombstones('u1').notes['bn_dve']);
      assert.ok(loadTombstones('u1').notes['qc_dve']);
    }
  }
});

test('34. Unchanged local records accept cloud deletion cleanly across all 5 domains with zero conflicts', async () => {
  const server = new MockFirestoreServer();
  const base = emptyState();
  base.tasks = [makeTask('t_clean')];
  base.habits = [makeHabit('h_clean')];
  base.journalEntries = [makeJournal('j_clean')];
  base.transactions = [makeTx('tx_clean', {type: 'withdrawal'})];
  base.brainNotes = [makeBrainNote('bn_clean')];
  base.quickCaptures = [makeQuickCapture('qc_clean')];

  await performFullSync('u1', base, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  const devAStorage = storage.snapshot();

  storage.clear();
  const devB1 = await performFullSync('u1', emptyState(), RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  const devBStorage = storage.snapshot();

  storage.restore(devAStorage);
  recordStateDeletions('u1', base, emptyState());
  await performFullSync('u1', emptyState(), RECORD_ONLY_TOGGLES, 'merge', server.adapter());

  storage.restore(devBStorage);
  const devB2 = await performFullSync('u1', devB1.mergedState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(devB2.conflicts.length, 0);
  assert.equal(devB2.mergedState.tasks.length, 0);
  assert.equal(devB2.mergedState.habits.length, 0);
  assert.equal(devB2.mergedState.journalEntries.length, 0);
  assert.equal(devB2.mergedState.transactions.length, 0);
  assert.equal(devB2.mergedState.brainNotes.length, 0);
  assert.equal(devB2.mergedState.quickCaptures.length, 0);
  assert.ok(loadTombstones('u1').tasks['t_clean']);
  assert.ok(loadTombstones('u1').habits['h_clean']);
  assert.ok(loadTombstones('u1').journal['j_clean']);
  assert.ok(loadTombstones('u1').transactions['tx_clean']);
  assert.ok(loadTombstones('u1').notes['bn_clean']);
  assert.ok(loadTombstones('u1').notes['qc_clean']);
});

test('35. Repeated syncs and duplicate tombstone delivery keep single delete_vs_edit conflict without auto-resurrecting', async () => {
  const server = new MockFirestoreServer();
  const base = emptyState();
  base.tasks = [makeTask('t_dup', {title: 'v1'})];
  await performFullSync('u1', base, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  const devAStorage = storage.snapshot();

  storage.clear();
  const devB1 = await performFullSync('u1', emptyState(), RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  const devBStorage = storage.snapshot();

  // Device A deletes
  storage.restore(devAStorage);
  recordStateDeletions('u1', base, emptyState());
  await performFullSync('u1', emptyState(), RECORD_ONLY_TOGGLES, 'merge', server.adapter());

  // Device B edits offline
  storage.restore(devBStorage);
  const editedB = structuredClone(devB1.mergedState);
  editedB.tasks = [makeTask('t_dup', {title: 'keep my offline edit'})];

  // Sync #1
  const r1 = await performFullSync('u1', editedB, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(r1.conflicts.length, 1);
  assert.equal(hasPendingSync('u1'), true);
  assert.equal(server.getDoc('tasks', 't_dup')?.deleted, true);

  // Simulate duplicate tombstone delivery with bumped revision
  server.seedDoc(
    'tasks',
    'u1',
    't_dup',
    makeTask('t_dup', {title: 'v1'}) as unknown as Record<string, unknown>,
    {deleted: true, revision: 5},
  );

  // Sync #2 and #3 while conflict remains unresolved
  const r2 = await performFullSync('u1', r1.mergedState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  const r3 = await performFullSync('u1', r2.mergedState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());

  for (const r of [r2, r3]) {
    assert.equal(r.conflicts.length, 1);
    assert.equal(r.conflicts[0].id, 'conflict_del_task_t_dup');
    assert.equal(r.mergedState.tasks.length, 1);
    assert.equal(r.mergedState.tasks[0].title, 'keep my offline edit');
    assert.equal(hasPendingSync('u1'), true);
    assert.equal(server.getDoc('tasks', 't_dup')?.deleted, true);
  }
  assert.equal(loadPersistedConflicts('u1').length, 1);
});

test('36. Failed write during delete_vs_edit resolution preserves conflict and local edit until retry succeeds', async () => {
  const server = new MockFirestoreServer();
  const base = emptyState();
  base.brainNotes = [makeBrainNote('bn_retry', {content: 'v1'})];
  await performFullSync('u1', base, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  const devAStorage = storage.snapshot();

  storage.clear();
  const devB1 = await performFullSync('u1', emptyState(), RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  const devBStorage = storage.snapshot();

  storage.restore(devAStorage);
  recordStateDeletions('u1', base, emptyState());
  await performFullSync('u1', emptyState(), RECORD_ONLY_TOGGLES, 'merge', server.adapter());

  storage.restore(devBStorage);
  const editedB = structuredClone(devB1.mergedState);
  editedB.brainNotes = [makeBrainNote('bn_retry', {content: 'must survive failed resolve'})];

  const syncB = await performFullSync('u1', editedB, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(syncB.conflicts.length, 1);

  // Inject write failure on notes
  server.failOnSubcol = 'notes';
  await assert.rejects(
    () => resolveAndPushConflict('u1', syncB.mergedState, syncB.conflicts[0], 'local', server.adapter()),
    /Injected Firestore write failure/,
  );

  // Conflict and local edit remain intact; cloud still deleted
  assert.equal(loadPersistedConflicts('u1').length, 1);
  assert.equal(syncB.mergedState.brainNotes[0].content, 'must survive failed resolve');
  assert.equal(server.getDoc('notes', 'bn_retry')?.deleted, true);

  // Clear failure and retry
  server.failOnSubcol = null;
  const resolved = await resolveAndPushConflict(
    'u1',
    syncB.mergedState,
    syncB.conflicts[0],
    'local',
    server.adapter(),
  );
  assert.equal(loadPersistedConflicts('u1').length, 0);
  assert.equal(resolved.brainNotes[0].content, 'must survive failed resolve');
  assert.equal(server.getDoc('notes', 'bn_retry')?.deleted, false);
  assert.equal((server.getDoc('notes', 'bn_retry')?.payload as {item: BrainNote}).item.content, 'must survive failed resolve');
});

test('37. Task toggled completed -> incomplete offline is preserved against both unchanged and bumped completed cloud copy', async () => {
  // Case A: cloud stayed at same revision (completed: true) -> pure local edit pushes completed: false
  {
    const server = new MockFirestoreServer();
    const base = emptyState();
    base.tasks = [
      makeTask('t_uncheck_a', {
        title: 'Finish report',
        completed: true,
        completedAt: '2026-12-27T08:00:00.000Z',
      }),
    ];
    await performFullSync('u1', base, RECORD_ONLY_TOGGLES, 'merge', server.adapter());

    const unchecked = emptyState();
    unchecked.tasks = [
      makeTask('t_uncheck_a', {
        title: 'Finish report',
        completed: false,
        completedAt: undefined,
      }),
    ];
    const r = await performFullSync('u1', unchecked, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    assert.equal(r.conflicts.length, 0);
    assert.equal(r.mergedState.tasks[0].completed, false);
    assert.equal(server.getDoc('tasks', 't_uncheck_a')?.payload.completed, false);
  }

  // Case B: cloud bumped revision while staying completed: true -> preserves local completed: false + emits conflict
  {
    storage.clear();
    const server = new MockFirestoreServer();
    const base = emptyState();
    base.tasks = [
      makeTask('t_uncheck_b', {
        title: 'Review PR',
        completed: true,
        completedAt: '2026-12-27T08:00:00.000Z',
      }),
    ];
    await performFullSync('u1', base, RECORD_ONLY_TOGGLES, 'merge', server.adapter());

    server.seedDoc(
      'tasks',
      'u1',
      't_uncheck_b',
      makeTask('t_uncheck_b', {
        title: 'Review PR',
        completed: true,
        completedAt: server.advanceMinutes(10),
      }) as unknown as Record<string, unknown>,
      {revision: 2},
    );

    const unchecked = emptyState();
    unchecked.tasks = [
      makeTask('t_uncheck_b', {
        title: 'Review PR',
        completed: false,
        completedAt: undefined,
      }),
    ];
    const r = await performFullSync('u1', unchecked, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    assert.equal(r.mergedState.tasks[0].completed, false);
    assert.equal(r.conflicts.length, 1);
    assert.equal(r.conflicts[0].id, 'conflict_task_t_uncheck_b');
    assert.equal(r.conflicts[0].conflictKind, 'edit_vs_edit');
  }
});

test('38. syncedHashes and persistedConflicts are strictly UID-isolated and cleaned by clearUserSyncMetadata', () => {
  const hA = loadSyncedHashes('userA');
  hA.tasks['shared'] = 'hash_a_123';
  saveSyncedHashes('userA', hA);

  const hB = loadSyncedHashes('userB');
  hB.tasks['shared'] = 'hash_b_456';
  saveSyncedHashes('userB', hB);

  savePersistedConflicts('userA', [
    {
      id: 'conflict_del_task_shared',
      domain: 'tasks',
      conflictKind: 'delete_vs_edit',
      recordId: 'shared',
      label: 'A task',
      localPreview: 'A local',
      cloudPreview: 'Deleted in cloud',
      localValue: {id: 'shared', title: 'A local'},
      cloudValue: {__deleted: true},
      detectedAt: '2026-12-27T10:00:00.000Z',
    },
  ]);

  assert.equal(loadSyncedHashes('userA').tasks['shared'], 'hash_a_123');
  assert.equal(loadSyncedHashes('userB').tasks['shared'], 'hash_b_456');
  assert.equal(loadPersistedConflicts('userA').length, 1);
  assert.equal(loadPersistedConflicts('userB').length, 0);

  // Invalid UID must throw
  assert.throws(() => loadSyncedHashes(''));
  assert.throws(() => saveSyncedHashes('bad/uid', hA));
  assert.throws(() => loadPersistedConflicts(''));
  assert.throws(() => savePersistedConflicts('invalid uid', []));

  // Clearing User A leaves User B completely untouched
  clearUserSyncMetadata('userA');
  assert.equal(loadSyncedHashes('userA').tasks['shared'], undefined);
  assert.equal(loadPersistedConflicts('userA').length, 0);
  assert.equal(loadSyncedHashes('userB').tasks['shared'], 'hash_b_456');
});

// ---------------------------------------------------------------------------
// Bug #4: Safe localized sync error normalization (Tests 39-43)
// ---------------------------------------------------------------------------

test('39. Permission error maps to safe localized Uzbek and English messages', () => {
  const err = Object.assign(new Error('Missing or insufficient permissions.'), {code: 'permission-denied'});
  const uz = formatSyncError(err, 'uz');
  const en = formatSyncError(err, 'en');
  assert.equal(uz.code, 'permission-denied');
  assert.equal(uz.isPermission, true);
  assert.equal(en.isPermission, true);
  assert.match(uz.message, /ruxsat/i);
  assert.match(en.message, /Permission denied/i);
  assert.notEqual(uz.message, en.message);
});

test('40. Network / offline error maps to safe localized Uzbek and English messages', () => {
  const err = Object.assign(new Error('Failed to get document because the client is offline.'), {
    code: 'unavailable',
  });
  const uz = formatSyncError(err, 'uz');
  const en = formatSyncError(err, 'en');
  assert.equal(uz.isOffline, true);
  assert.equal(en.isOffline, true);
  assert.match(uz.message, /Tarmoq/i);
  assert.match(en.message, /Network unavailable/i);
});

test('41. Quota exceeded error maps to safe localized Uzbek and English messages', () => {
  const err = Object.assign(
    new Error("Quota exceeded for quota metric 'Free daily write units per project'"),
    {code: 'resource-exhausted'},
  );
  const uz = formatSyncError(err, 'uz');
  const en = formatSyncError(err, 'en');
  assert.equal(uz.isQuota, true);
  assert.equal(en.isQuota, true);
  assert.match(uz.message, /kvota/i);
  assert.match(en.message, /quota exceeded/i);
});

test('42. Unknown error receives a safe generic localized message without leaking raw internals', () => {
  const err = new Error('Internal stack trace: SQLITE_CORRUPT secret_server_node_42');
  const uz = formatSyncError(err, 'uz');
  const en = formatSyncError(err, 'en');
  assert.equal(uz.code, 'unknown');
  assert.equal(uz.message.includes('secret_server_node_42'), false);
  assert.equal(en.message.includes('secret_server_node_42'), false);
  assert.match(uz.message, /kutilmagan xatolik/i);
  assert.match(en.message, /unexpected sync error/i);
});

test('43. Raw JSON containing authInfo.userId, email, providerInfo, and tokens never leaks in UI messages or thrown error.message', () => {
  const sensitiveJson = JSON.stringify({
    error: 'Missing or insufficient permissions.',
    code: 'permission-denied',
    operationType: 'write',
    path: 'users/uid_secret_123/tasks/t1',
    authInfo: {
      userId: 'uid_secret_123',
      email: 'private.user@example.com',
      providerInfo: [{providerId: 'google.com', email: 'private.user@example.com'}],
      accessToken: 'ya29.secret_token_value',
    },
  });

  // 1) formatSyncError
  const formattedUz = formatSyncError(new Error(sensitiveJson), 'uz');
  const formattedEn = formatSyncError(new Error(sensitiveJson), 'en');
  for (const msg of [formattedUz.message, formattedEn.message]) {
    assert.equal(msg.includes('uid_secret_123'), false);
    assert.equal(msg.includes('private.user@example.com'), false);
    assert.equal(msg.includes('providerInfo'), false);
    assert.equal(msg.includes('authInfo'), false);
    assert.equal(msg.includes('ya29.secret_token_value'), false);
  }
  assert.equal(formattedUz.isPermission, true);
  assert.equal(formattedEn.isPermission, true);

  // 2) sanitizeErrorForDisplay defense-in-depth
  const sanitizedUz = sanitizeErrorForDisplay(sensitiveJson, 'uz') || '';
  const sanitizedEn = sanitizeErrorForDisplay(sensitiveJson, 'en') || '';
  for (const msg of [sanitizedUz, sanitizedEn]) {
    assert.equal(msg.includes('uid_secret_123'), false);
    assert.equal(msg.includes('private.user@example.com'), false);
    assert.equal(msg.includes('authInfo'), false);
  }

  // 3) handleFirestoreError throws FirestoreOperationError with safe .message and preserves diagnostics
  const origConsoleError = console.error;
  const logged: unknown[] = [];
  console.error = (...args: unknown[]) => {
    logged.push(args);
  };
  try {
    assert.throws(
      () =>
        handleFirestoreError(
          new Error('Missing or insufficient permissions for private.user@example.com Bearer ya29.abc'),
          OperationType.WRITE,
          'users/u1/tasks/t1',
        ),
      (caught: unknown) => {
        assert.ok(caught instanceof FirestoreOperationError);
        assert.equal(caught.code, 'permission-denied');
        assert.equal(caught.message.includes('private.user@example.com'), false);
        assert.equal(caught.message.includes('ya29.abc'), false);
        assert.equal(caught.message.includes('authInfo'), false);
        assert.equal(isOfflineError(caught), false);
        assert.equal(isQuotaExceededError(caught), false);
        assert.equal(formatSyncError(caught, 'en').isPermission, true);
        return true;
      },
    );
    const logText = JSON.stringify(logged);
    assert.equal(logText.includes('private.user@example.com'), false);
    assert.equal(logText.includes('ya29.abc'), false);
  } finally {
    console.error = origConsoleError;
  }
});

// ---------------------------------------------------------------------------
// Bug #5: Explicit navigator.onLine states & honest sync status (Tests 44-49)
// ---------------------------------------------------------------------------

test('44. navigator.onLine === true reports online and probes Firestore', async () => {
  assert.equal(getBrowserConnectivityState({onLine: true}), 'online');
  let probed = false;
  const res = await testConnection({
    navigator: {onLine: true},
    probe: async () => {
      probed = true;
    },
  });
  assert.equal(probed, true);
  assert.equal(res.status, 'online');
});

test('45. navigator.onLine === false reports offline without probing Firestore', async () => {
  assert.equal(getBrowserConnectivityState({onLine: false}), 'offline');
  let probed = false;
  const res = await testConnection({
    navigator: {onLine: false},
    probe: async () => {
      probed = true;
    },
  });
  assert.equal(probed, false);
  assert.equal(res.status, 'offline');
});

test('46. navigator.onLine === undefined reports unknown (not offline) and probes Firestore', async () => {
  assert.equal(getBrowserConnectivityState({onLine: undefined}), 'unknown');
  let probed = false;
  const res = await testConnection({
    navigator: {onLine: undefined},
    probe: async () => {
      probed = true;
    },
  });
  assert.equal(probed, true);
  assert.equal(res.status, 'online');
});

test('47. Unavailable navigator (undefined) reports unknown (not offline) and probes Firestore', async () => {
  assert.equal(getBrowserConnectivityState(undefined), 'unknown');
  let probed = false;
  const res = await testConnection({
    navigator: undefined,
    probe: async () => {
      probed = true;
    },
  });
  assert.equal(probed, true);
  assert.equal(res.status, 'online');
});

test('48. derivePostLoadSyncStatus never reports synced when pending, offline, unverified, conflicted, or incomplete', () => {
  // Pending queue exists -> NEVER synced
  assert.equal(
    derivePostLoadSyncStatus({
      isOnline: true,
      emailVerified: true,
      migrationStatus: 'completed',
      hasPendingSync: true,
      unresolvedConflictsCount: 0,
      lastSyncIso: '2026-12-28T00:00:00.000Z',
    }),
    'pending',
  );
  // Offline -> offline
  assert.equal(
    derivePostLoadSyncStatus({
      isOnline: false,
      emailVerified: true,
      migrationStatus: 'completed',
      hasPendingSync: false,
      unresolvedConflictsCount: 0,
      lastSyncIso: '2026-12-28T00:00:00.000Z',
    }),
    'offline',
  );
  // Unverified email -> verification_required
  assert.equal(
    derivePostLoadSyncStatus({
      isOnline: true,
      emailVerified: false,
      migrationStatus: 'completed',
      hasPendingSync: false,
      unresolvedConflictsCount: 0,
      lastSyncIso: '2026-12-28T00:00:00.000Z',
    }),
    'verification_required',
  );
  // Unresolved conflicts -> conflict
  assert.equal(
    derivePostLoadSyncStatus({
      isOnline: true,
      emailVerified: true,
      migrationStatus: 'completed',
      hasPendingSync: true,
      unresolvedConflictsCount: 2,
      lastSyncIso: '2026-12-28T00:00:00.000Z',
    }),
    'conflict',
  );
  // Migration incomplete -> pending
  assert.equal(
    derivePostLoadSyncStatus({
      isOnline: true,
      emailVerified: true,
      migrationStatus: 'in_progress',
      hasPendingSync: false,
      unresolvedConflictsCount: 0,
      lastSyncIso: '2026-12-28T00:00:00.000Z',
    }),
    'pending',
  );
  // No local confirmed sync yet -> pending
  assert.equal(
    derivePostLoadSyncStatus({
      isOnline: true,
      emailVerified: true,
      migrationStatus: 'completed',
      hasPendingSync: false,
      unresolvedConflictsCount: 0,
      lastSyncIso: null,
    }),
    'pending',
  );
  // Truly clean & confirmed -> synced
  assert.equal(
    derivePostLoadSyncStatus({
      isOnline: true,
      emailVerified: true,
      migrationStatus: 'completed',
      hasPendingSync: false,
      unresolvedConflictsCount: 0,
      lastSyncIso: '2026-12-28T00:00:00.000Z',
    }),
    'synced',
  );
});

test('49. Pending queue survives failed sync (never synced) and clears only after reconnect sync succeeds', async () => {
  const server = new MockFirestoreServer();
  const state = emptyState();
  state.tasks = [makeTask('t_pending_1', {title: 'Offline edit'})];
  markSyncPending('u1');

  // While pending before sync completes, post-load status is 'pending'
  assert.equal(
    derivePostLoadSyncStatus({
      isOnline: true,
      emailVerified: true,
      migrationStatus: 'completed',
      hasPendingSync: hasPendingSync('u1'),
      unresolvedConflictsCount: 0,
      lastSyncIso: loadLastSyncIso('u1'),
    }),
    'pending',
  );

  // Failed sync attempt must keep pending true and never produce 'synced'
  server.failOnSubcol = 'tasks';
  await assert.rejects(() =>
    performFullSync('u1', state, RECORD_ONLY_TOGGLES, 'merge', server.adapter()),
  );
  assert.equal(hasPendingSync('u1'), true);
  assert.equal(
    derivePostLoadSyncStatus({
      isOnline: true,
      emailVerified: true,
      migrationStatus: 'completed',
      hasPendingSync: hasPendingSync('u1'),
      unresolvedConflictsCount: 0,
      lastSyncIso: loadLastSyncIso('u1'),
    }),
    'pending',
  );

  // Reconnect succeeds -> pending cleared, status becomes 'synced'
  server.failOnSubcol = null;
  const r = await performFullSync('u1', state, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(r.conflicts.length, 0);
  assert.equal(hasPendingSync('u1'), false);
  assert.equal(
    derivePostLoadSyncStatus({
      isOnline: true,
      emailVerified: true,
      migrationStatus: 'completed',
      hasPendingSync: hasPendingSync('u1'),
      unresolvedConflictsCount: r.conflicts.length,
      lastSyncIso: loadLastSyncIso('u1'),
    }),
    'synced',
  );
});

// ---------------------------------------------------------------------------
// Bug #6: Resumable migration statuses & idempotency (Tests 50-56)
// ---------------------------------------------------------------------------

function makeMockMetaStore() {
  const metas = new Map<string, {migrationStatus: 'pending' | 'in_progress' | 'completed' | 'skipped'; enabledModules: SyncModuleToggles}>();
  return {
    metas,
    fetchMeta: async (uid: string) => {
      const m = metas.get(uid);
      if (!m) return null;
      return {uid, schemaVersion: 1, migrationStatus: m.migrationStatus, enabledModules: m.enabledModules};
    },
    saveMeta: async (
      uid: string,
      partial: {migrationStatus: 'pending' | 'in_progress' | 'completed' | 'skipped'; enabledModules: SyncModuleToggles},
    ) => {
      metas.set(uid, structuredClone(partial));
    },
    verifyMetaExists: async (uid: string) => metas.has(uid),
  };
}

test('50. Migration with no conflicts and no skipped modules completes cleanly and clears checkpoint', async () => {
  const server = new MockFirestoreServer();
  const metaStore = makeMockMetaStore();
  const state = emptyState();
  state.tasks = [makeTask('mig_t1')];
  state.brainNotes = [makeBrainNote('mig_n1')];

  const events: string[] = [];
  const res = await runResumableMigration(
    'u1',
    state,
    'merge_both',
    RECORD_ONLY_TOGGLES,
    (p) => events.push(p.status),
    undefined,
    {
      adapter: server.adapter(),
      fetchMeta: metaStore.fetchMeta,
      saveMeta: metaStore.saveMeta,
      verifyMetaExists: metaStore.verifyMetaExists,
      lang: 'en',
    },
  );

  assert.equal(res.migrationStatus, 'completed');
  assert.equal(res.conflicts.length, 0);
  assert.equal(res.skippedOversizedModules.length, 0);
  assert.equal(metaStore.metas.get('u1')?.migrationStatus, 'completed');
  assert.equal(loadMigrationCheckpoint('u1'), null);
  assert.equal(hasPendingSync('u1'), false);
  assert.ok(events.includes('verifying'));
  assert.equal(events[events.length - 1], 'completed');
});

test('51. Migration with unresolved conflicts stays blocked_by_conflicts and never marks completed', async () => {
  const server = new MockFirestoreServer();
  const metaStore = makeMockMetaStore();
  const base = emptyState();
  base.tasks = [makeTask('mig_c', {title: 'base'})];
  await performFullSync('u1', base, RECORD_ONLY_TOGGLES, 'merge', server.adapter());

  // Cloud moves to rev 2
  server.seedDoc(
    'tasks',
    'u1',
    'mig_c',
    makeTask('mig_c', {title: 'cloud conflict'}) as unknown as Record<string, unknown>,
    {revision: 2},
  );

  const localConflict = emptyState();
  localConflict.tasks = [makeTask('mig_c', {title: 'local conflict'})];

  const res = await runResumableMigration(
    'u1',
    localConflict,
    'merge_both',
    RECORD_ONLY_TOGGLES,
    () => {},
    undefined,
    {
      adapter: server.adapter(),
      fetchMeta: metaStore.fetchMeta,
      saveMeta: metaStore.saveMeta,
      verifyMetaExists: metaStore.verifyMetaExists,
      lang: 'en',
    },
  );

  assert.equal(res.migrationStatus, 'blocked_by_conflicts');
  assert.equal(res.conflicts.length, 1);
  assert.equal(metaStore.metas.get('u1')?.migrationStatus, 'in_progress');
  assert.equal(hasPendingSync('u1'), true);
  const ckpt = loadMigrationCheckpoint('u1');
  assert.ok(ckpt);
  assert.equal(ckpt.status, 'blocked_by_conflicts');
  assert.equal(ckpt.unresolvedConflictCount, 1);
});

test('52. Migration with oversized module stays partial, preserves skippedModules and local data, never marks completed', async () => {
  const server = new MockFirestoreServer();
  const metaStore = makeMockMetaStore();
  const state = emptyState();
  state.tasks = [makeTask('mig_ok_t1')];
  // Force 'aiChats' module payload over MAX_FIRESTORE_DOC_BYTES (900KB)
  state.geminiAI = {
    ...state.geminiAI,
    conversations: [
      {
        id: 'huge_chat',
        title: 'Huge',
        mode: 'general',
        archived: false,
        messages: [
          {
            id: 'm1',
            role: 'user',
            taskType: 'coach',
            text: 'x'.repeat(950_000),
            source: 'local',
            createdAt: '2026-12-28T00:00:00.000Z',
          },
        ],
        createdAt: '2026-12-28T00:00:00.000Z',
        updatedAt: '2026-12-28T00:00:00.000Z',
      },
    ],
  };
  const toggles: SyncModuleToggles = {...RECORD_ONLY_TOGGLES, aiChats: true};

  const progressEvents: Array<{status: string; skippedModules?: string[]}> = [];
  const res = await runResumableMigration(
    'u1',
    state,
    'upload_local',
    toggles,
    (p) => progressEvents.push({status: p.status, skippedModules: p.skippedModules}),
    undefined,
    {
      adapter: server.adapter(),
      fetchMeta: metaStore.fetchMeta,
      saveMeta: metaStore.saveMeta,
      verifyMetaExists: metaStore.verifyMetaExists,
      lang: 'en',
    },
  );

  assert.equal(res.migrationStatus, 'partial');
  assert.deepEqual(res.skippedOversizedModules, ['aiChats']);
  assert.equal(metaStore.metas.get('u1')?.migrationStatus, 'in_progress');
  assert.equal(hasPendingSync('u1'), true);
  // Local oversized data is NOT discarded
  assert.equal(res.mergedState.geminiAI.conversations.length, 1);
  assert.equal(server.getDoc('tasks', 'mig_ok_t1')?.deleted, false);
  const ckpt = loadMigrationCheckpoint('u1');
  assert.ok(ckpt);
  assert.equal(ckpt.status, 'partial');
  assert.deepEqual(ckpt.skippedModules, ['aiChats']);
  assert.equal(progressEvents[progressEvents.length - 1].status, 'partial');
});

test('53. Interrupted migration saves interrupted checkpoint and preserves completedSteps', async () => {
  const server = new MockFirestoreServer();
  const metaStore = makeMockMetaStore();
  const state = emptyState();
  state.tasks = Array.from({length: 350}, (_, i) => makeTask(`int_${String(i).padStart(3, '0')}`));

  const epoch = setActiveSyncSession('u1');
  const guard = {uid: 'u1', isActive: () => isSyncSessionActive('u1', epoch)};
  const baseAdapter = server.adapter();
  const interruptingAdapter: SyncBatchAdapter = {
    ...baseAdapter,
    commitOps: async (pathLabel, ops, onChunkCommitted, assertActive) => {
      return baseAdapter.commitOps(
        pathLabel,
        ops,
        (chunk) => {
          onChunkCommitted?.(chunk);
          setActiveSyncSession('u2');
        },
        assertActive,
      );
    },
  };

  await assert.rejects(
    () =>
      runResumableMigration('u1', state, 'upload_local', RECORD_ONLY_TOGGLES, () => {}, guard, {
        adapter: interruptingAdapter,
        fetchMeta: metaStore.fetchMeta,
        saveMeta: metaStore.saveMeta,
        verifyMetaExists: metaStore.verifyMetaExists,
        lang: 'en',
      }),
    (err: unknown) => err instanceof SyncCancelledError,
  );

  const ckpt = loadMigrationCheckpoint('u1');
  assert.ok(ckpt);
  assert.equal(ckpt.status, 'interrupted');
  assert.ok(ckpt.completedSteps.includes('meta_started'));
  assert.equal(metaStore.metas.get('u1')?.migrationStatus, 'in_progress');
});

test('54. Failed migration resumes cleanly without duplicate uploads of already-migrated records or modules', async () => {
  const server = new MockFirestoreServer();
  const metaStore = makeMockMetaStore();
  const toggles: SyncModuleToggles = {...RECORD_ONLY_TOGGLES, settings: true};
  const state = emptyState();
  state.tasks = Array.from({length: 350}, (_, i) => makeTask(`res_${String(i).padStart(3, '0')}`));

  // First attempt fails on second batch chunk (after first 300 tasks commit)
  server.failOnChunkIndex = 1;
  await assert.rejects(() =>
    runResumableMigration('u1', state, 'upload_local', toggles, () => {}, undefined, {
      adapter: server.adapter(),
      fetchMeta: metaStore.fetchMeta,
      saveMeta: metaStore.saveMeta,
      verifyMetaExists: metaStore.verifyMetaExists,
      lang: 'en',
    }),
  );

  const failedCkpt = loadMigrationCheckpoint('u1');
  assert.ok(failedCkpt);
  assert.equal(failedCkpt.status, 'failed');
  assert.ok(failedCkpt.lastError);
  assert.equal(metaStore.metas.get('u1')?.migrationStatus, 'in_progress');
  assert.equal(server.getCol('tasks').size, 300);

  // Resume without failure -> only remaining 50 tasks + 1 settings module written (zero duplicates!)
  server.failOnChunkIndex = null;
  server.resetStats();
  const resumed = await runResumableMigration('u1', state, 'upload_local', toggles, () => {}, undefined, {
    adapter: server.adapter(),
    fetchMeta: metaStore.fetchMeta,
    saveMeta: metaStore.saveMeta,
    verifyMetaExists: metaStore.verifyMetaExists,
    lang: 'en',
  });

  assert.equal(resumed.migrationStatus, 'completed');
  assert.equal(resumed.pushedCount, 51); // 50 tasks + 1 module snapshot
  assert.equal(metaStore.metas.get('u1')?.migrationStatus, 'completed');
  assert.equal(loadMigrationCheckpoint('u1'), null);
});

test('55. Repeated migration attempts after clean completion are idempotent with zero duplicate uploads', async () => {
  const server = new MockFirestoreServer();
  const metaStore = makeMockMetaStore();
  const toggles: SyncModuleToggles = {...RECORD_ONLY_TOGGLES, settings: true};
  const state = emptyState();
  state.tasks = [makeTask('idem_t1')];

  const first = await runResumableMigration('u1', state, 'upload_local', toggles, () => {}, undefined, {
    adapter: server.adapter(),
    fetchMeta: metaStore.fetchMeta,
    saveMeta: metaStore.saveMeta,
    verifyMetaExists: metaStore.verifyMetaExists,
    lang: 'en',
  });
  assert.equal(first.migrationStatus, 'completed');
  assert.equal(first.pushedCount, 2); // 1 task + 1 settings module

  server.resetStats();
  const second = await runResumableMigration('u1', state, 'upload_local', toggles, () => {}, undefined, {
    adapter: server.adapter(),
    fetchMeta: metaStore.fetchMeta,
    saveMeta: metaStore.saveMeta,
    verifyMetaExists: metaStore.verifyMetaExists,
    lang: 'en',
  });
  assert.equal(second.migrationStatus, 'completed');
  assert.equal(second.alreadyCompleted, true);
  assert.equal(second.pushedCount, 0);
  assert.equal(server.writtenOps.length, 0);
});

test('56. Migration checkpoints are strictly UID-isolated and cleaned without touching other accounts', () => {
  saveMigrationCheckpoint({
    uid: 'userA',
    mode: 'upload_local',
    status: 'partial',
    completedSteps: ['meta_started', 'sync_complete'],
    skippedModules: ['aiChats'],
    unresolvedConflictCount: 0,
    updatedAt: '2026-12-28T00:00:00.000Z',
  });
  saveMigrationCheckpoint({
    uid: 'userB',
    mode: 'merge_both',
    status: 'blocked_by_conflicts',
    completedSteps: ['meta_started'],
    skippedModules: [],
    unresolvedConflictCount: 3,
    updatedAt: '2026-12-28T00:05:00.000Z',
  });

  assert.equal(loadMigrationCheckpoint('userA')?.status, 'partial');
  assert.deepEqual(loadMigrationCheckpoint('userA')?.skippedModules, ['aiChats']);
  assert.equal(loadMigrationCheckpoint('userB')?.status, 'blocked_by_conflicts');
  assert.equal(loadMigrationCheckpoint('userB')?.unresolvedConflictCount, 3);

  assert.throws(() => loadMigrationCheckpoint(''));
  assert.throws(() => loadMigrationCheckpoint('bad/uid'));

  clearUserSyncMetadata('userA');
  assert.equal(loadMigrationCheckpoint('userA'), null);
  assert.equal(loadMigrationCheckpoint('userB')?.status, 'blocked_by_conflicts');
  assert.equal(loadMigrationCheckpoint('userB')?.unresolvedConflictCount, 3);
});

// ---------------------------------------------------------------------------
// Phase 1 Security & Data Integrity Regression Tests (Tests 57-63)
// ---------------------------------------------------------------------------

test('57. Unknown auth errors containing sensitive details never leak in formatAuthError UI output or logs', () => {
  const secretErr = Object.assign(
    new Error(
      'Backend failure: {"user_id":"uid_hidden_99","email":"hidden.user@example.com","access_token":"tok_secret_xyz","password":"superSecretPassword!","provider_info":[{"providerId":"google.com"}]}',
    ),
    {code: 'auth/internal-weird-code'},
  );

  const origConsoleError = console.error;
  const capturedLogs: unknown[] = [];
  console.error = (...args: unknown[]) => {
    capturedLogs.push(args);
  };
  try {
    const uz = formatAuthError(secretErr, 'uz');
    const en = formatAuthError(secretErr, 'en');

    for (const msg of [uz.message, en.message]) {
      assert.equal(msg.includes('uid_hidden_99'), false);
      assert.equal(msg.includes('hidden.user@example.com'), false);
      assert.equal(msg.includes('tok_secret_xyz'), false);
      assert.equal(msg.includes('superSecretPassword!'), false);
      assert.equal(msg.includes('provider_info'), false);
      assert.equal(msg.includes('Backend failure'), false);
    }
    assert.match(uz.message, /kutilmagan autentifikatsiya/i);
    assert.match(en.message, /unexpected authentication error/i);

    const logDump = JSON.stringify(capturedLogs);
    assert.equal(logDump.includes('uid_hidden_99'), false);
    assert.equal(logDump.includes('hidden.user@example.com'), false);
    assert.equal(logDump.includes('tok_secret_xyz'), false);
    assert.equal(logDump.includes('superSecretPassword!'), false);
    assert.equal(logDump.includes('google.com'), false);

    // Known incomplete deletion error renders localized safe copy
    const delUz = formatAuthError({code: 'account-delete-incomplete'}, 'uz');
    const delEn = formatAuthError({code: 'account-delete-incomplete'}, 'en');
    assert.match(delUz.message, /toʻliq yakunlanmadi/i);
    assert.match(delEn.message, /did not finish completely/i);
  } finally {
    console.error = origConsoleError;
  }
});

test('58. redactSensitiveText strips sensitive VALUES (not just key names) including snake_case, passwords, JWTs, and nested JSON', () => {
  const snakeCaseJson = JSON.stringify({
    code: 'permission-denied',
    user_id: 'uid_snake_42',
    access_token: 'acc_snake_secret',
    refresh_token: 'ref_snake_secret',
    id_token: 'idt_snake_secret',
    api_key: 'AIzaSyFakeSecretKeyValue',
    current_password: 'oldPassValue123',
    new_password: 'newPassValue456',
    client_secret: 'csec_value_789',
    display_name: 'Private Person',
    photo_url: 'https://example.com/private.png',
    auth_info: {uid: 'nested_uid', email: 'nested@example.com'},
  });

  const redactedJson = redactSensitiveText(snakeCaseJson);
  for (const secret of [
    'uid_snake_42',
    'acc_snake_secret',
    'ref_snake_secret',
    'idt_snake_secret',
    'AIzaSyFakeSecretKeyValue',
    'oldPassValue123',
    'newPassValue456',
    'csec_value_789',
    'Private Person',
    'https://example.com/private.png',
    'nested_uid',
    'nested@example.com',
  ]) {
    assert.equal(redactedJson.includes(secret), false, `expected redactedJson to hide ${secret}`);
  }
  assert.ok(redactedJson.includes('[redacted]'));

  const mixedText =
    'Auth fail access_token=tok_query_123 password=myPlainPass! Bearer ya29.bearerSecret999 jwt=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c email=owner@example.com';
  const redactedMixed = redactSensitiveText(mixedText);
  for (const secret of [
    'tok_query_123',
    'myPlainPass!',
    'ya29.bearerSecret999',
    'eyJhbGciOiJIUzI1NiJ9',
    'owner@example.com',
  ]) {
    assert.equal(redactedMixed.includes(secret), false, `expected redactedMixed to hide ${secret}`);
  }

  // Also verify handleFirestoreError logs strip values, not merely key names
  const origConsoleError = console.error;
  const logged: unknown[] = [];
  console.error = (...args: unknown[]) => {
    logged.push(args);
  };
  try {
    assert.throws(() =>
      handleFirestoreError(
        new Error('Rejected "access_token": "secret_val_abc" "password": "pw_val_xyz"'),
        OperationType.WRITE,
        'users/u1/tasks/t1',
      ),
    );
    const dump = JSON.stringify(logged);
    assert.equal(dump.includes('secret_val_abc'), false);
    assert.equal(dump.includes('pw_val_xyz'), false);
  } finally {
    console.error = origConsoleError;
  }
});

test('59. Offline local deletion vs newer cloud edit raises persisted local_delete_vs_cloud_edit conflict across all 5 domains and supports both resolutions', async () => {
  const newerCloudIso = new Date(Date.now() + 60_000).toISOString();

  // Exercise BOTH resolutions ('local' = keep deleted, 'cloud' = restore cloud) across every domain
  for (const resolution of ['local', 'cloud'] as const) {
    storage.clear();
    const server = new MockFirestoreServer();

    const base = emptyState();
    base.tasks = [makeTask('t_ld', {title: 'Task v1'})];
    base.habits = [makeHabit('h_ld', {completedDates: ['2026-12-20']})];
    base.journalEntries = [makeJournal('j_ld', {freeNote: 'Journal v1'})];
    base.transactions = [makeTx('tx_ld', {type: 'withdrawal', amount: 15000, description: 'Withdraw v1'})];
    base.brainNotes = [makeBrainNote('bn_ld', {title: 'Brain v1', content: 'Content v1'})];
    base.quickCaptures = [makeQuickCapture('qc_ld', {title: 'Quick v1', content: 'Quick body v1'})];

    await performFullSync('u1', base, RECORD_ONLY_TOGGLES, 'merge', server.adapter());

    // Local device deletes all 6 records offline (creates tombstones dated "now")
    const localAfterDelete = emptyState();
    recordStateDeletions('u1', base, localAfterDelete);

    // Cloud receives strictly newer edits (revision -> 2, updatedAtIso -> +60s)
    server.seedDoc(
      'tasks',
      'u1',
      't_ld',
      makeTask('t_ld', {title: 'Task cloud v2', completed: true}) as unknown as Record<string, unknown>,
      {revision: 2, updatedAtIso: newerCloudIso},
    );
    server.seedDoc(
      'habits',
      'u1',
      'h_ld',
      makeHabit('h_ld', {title: 'Habit cloud v2', completedDates: ['2026-12-20', '2026-12-21']}) as unknown as Record<string, unknown>,
      {revision: 2, updatedAtIso: newerCloudIso},
    );
    server.seedDoc(
      'journal',
      'u1',
      'j_ld',
      makeJournal('j_ld', {freeNote: 'Journal cloud v2'}) as unknown as Record<string, unknown>,
      {revision: 2, updatedAtIso: newerCloudIso},
    );
    server.seedDoc(
      'transactions',
      'u1',
      'tx_ld',
      makeTx('tx_ld', {type: 'withdrawal', amount: 25000, description: 'Withdraw cloud v2'}) as unknown as Record<string, unknown>,
      {revision: 2, txType: 'withdrawal', updatedAtIso: newerCloudIso},
    );
    server.seedDoc(
      'notes',
      'u1',
      'bn_ld',
      {kind: 'brain', item: makeBrainNote('bn_ld', {title: 'Brain v2', content: 'Content cloud v2'})},
      {revision: 2, updatedAtIso: newerCloudIso},
    );
    server.seedDoc(
      'notes',
      'u1',
      'qc_ld',
      {kind: 'quick', item: makeQuickCapture('qc_ld', {title: 'Quick v2', content: 'Quick body cloud v2'})},
      {revision: 2, updatedAtIso: newerCloudIso},
    );

    server.resetStats();
    const syncRes = await performFullSync('u1', localAfterDelete, RECORD_ONLY_TOGGLES, 'merge', server.adapter());

    // Must NOT silently restore locally OR silently delete in cloud
    assert.equal(syncRes.mergedState.tasks.length, 0);
    assert.equal(syncRes.mergedState.habits.length, 0);
    assert.equal(syncRes.mergedState.journalEntries.length, 0);
    assert.equal(syncRes.mergedState.transactions.length, 0);
    assert.equal(syncRes.mergedState.brainNotes.length, 0);
    assert.equal(syncRes.mergedState.quickCaptures.length, 0);
    assert.equal(server.writtenOps.length, 0);

    assert.equal(server.getDoc('tasks', 't_ld')?.deleted, false);
    assert.equal(server.getDoc('habits', 'h_ld')?.deleted, false);
    assert.equal(server.getDoc('journal', 'j_ld')?.deleted, false);
    assert.equal(server.getDoc('transactions', 'tx_ld')?.deleted, false);
    assert.equal(server.getDoc('notes', 'bn_ld')?.deleted, false);
    assert.equal(server.getDoc('notes', 'qc_ld')?.deleted, false);

    // Must emit & persist all 6 local_delete_vs_cloud_edit conflicts
    assert.equal(syncRes.conflicts.length, 6);
    assert.equal(loadPersistedConflicts('u1').length, 6);
    for (const c of syncRes.conflicts) {
      assert.equal(c.conflictKind, 'local_delete_vs_cloud_edit');
      assert.ok(c.localDeletedAt);
    }

    // Resolve all 6 conflicts with the chosen direction
    let resolvedState = syncRes.mergedState;
    for (const c of syncRes.conflicts) {
      resolvedState = await resolveAndPushConflict('u1', resolvedState, c, resolution, server.adapter());
    }
    assert.equal(loadPersistedConflicts('u1').length, 0);

    // Follow-up sync must converge cleanly with zero conflicts and zero redundant writes
    server.resetStats();
    const after = await performFullSync('u1', resolvedState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
    assert.equal(after.conflicts.length, 0);
    assert.equal(after.pushedCount, 0);

    if (resolution === 'local') {
      assert.equal(after.mergedState.tasks.length, 0);
      assert.equal(after.mergedState.habits.length, 0);
      assert.equal(after.mergedState.journalEntries.length, 0);
      assert.equal(after.mergedState.transactions.length, 0);
      assert.equal(after.mergedState.brainNotes.length, 0);
      assert.equal(after.mergedState.quickCaptures.length, 0);
      assert.equal(server.getDoc('tasks', 't_ld')?.deleted, true);
      assert.equal(server.getDoc('habits', 'h_ld')?.deleted, true);
      assert.equal(server.getDoc('journal', 'j_ld')?.deleted, true);
      assert.equal(server.getDoc('transactions', 'tx_ld')?.deleted, true);
      assert.equal(server.getDoc('transactions', 'tx_ld')?.txType, 'withdrawal');
      assert.equal(server.getDoc('notes', 'bn_ld')?.deleted, true);
      assert.equal(server.getDoc('notes', 'qc_ld')?.deleted, true);
      assert.ok(loadTombstones('u1').tasks['t_ld']);
      assert.ok(loadTombstones('u1').notes['bn_ld']);
      assert.ok(loadTombstones('u1').notes['qc_ld']);
    } else {
      assert.equal(after.mergedState.tasks[0]?.title, 'Task cloud v2');
      assert.equal(after.mergedState.habits[0]?.title, 'Habit cloud v2');
      assert.equal(after.mergedState.journalEntries[0]?.freeNote, 'Journal cloud v2');
      assert.equal(after.mergedState.transactions[0]?.type, 'withdrawal');
      assert.equal(after.mergedState.transactions[0]?.amount, 25000);
      assert.equal(after.mergedState.brainNotes[0]?.title, 'Brain v2');
      assert.equal(after.mergedState.quickCaptures[0]?.title, 'Quick v2');
      assert.equal(loadTombstones('u1').tasks['t_ld'], undefined);
      assert.equal(loadTombstones('u1').notes['bn_ld'], undefined);
      assert.equal(loadTombstones('u1').notes['qc_ld'], undefined);
    }
  }
});

test('60. Account deletion interrupted by re-authentication failure deletes zero cloud docs and preserves local data', async () => {
  const uid = 'del_reauth_u1';
  const epoch = setActiveSyncSession(uid);
  assert.equal(isSyncSessionActive(uid, epoch), true);
  markSyncPending(uid);
  await saveAppState(emptyState(), uid);

  let batchCalled = false;
  let coreCalled = false;
  let authDeleteCalled = false;
  let localCleared = false;

  const fakeUser = {uid, emailVerified: true} as unknown as import('firebase/auth').User;
  await assert.rejects(
    () =>
      deleteAccountAndCloudData(
        fakeUser,
        'myuser',
        undefined,
        {
          verifyRecentAuth: async () => {
            // Session must already be invalidated before re-auth check runs
            assert.equal(isSyncSessionActive(uid, epoch), false);
            throw Object.assign(new Error('Re-auth expired'), {code: 'auth/requires-recent-login'});
          },
          deleteSubcollectionBatch: async () => {
            batchCalled = true;
            return {deletedCount: 0, lastId: null, hasMore: false};
          },
          deleteCoreDoc: async () => {
            coreCalled = true;
          },
          deleteAuthUser: async () => {
            authDeleteCalled = true;
          },
          clearLocalMetadata: () => {
            localCleared = true;
          },
          deleteLocalState: async () => {
            localCleared = true;
          },
        },
      ),
    (err: unknown) => {
      assert.ok(err instanceof AccountDeletionError);
      assert.equal(err.code, 'auth/requires-recent-login');
      assert.equal(err.stage, 'reauth_check');
      assert.equal(err.deletedDocs, 0);
      assert.equal(err.authDeleted, false);
      assert.equal(err.localCleaned, false);
      assert.equal(err.recoverable, true);
      return true;
    },
  );

  assert.equal(isSyncSessionActive(uid, epoch), false);
  assert.equal(batchCalled, false);
  assert.equal(coreCalled, false);
  assert.equal(authDeleteCalled, false);
  assert.equal(localCleared, false);
  assert.equal(hasPendingSync(uid), true);
});

test('61. Account deletion paginates past previous 12,500-doc cap and throws if docs still remain at cap', async () => {
  const uid = 'del_big_u1';
  const totalDocs = 13_000;
  let remainingTasks = totalDocs;
  let pageSeq = 0;

  const deletedCore: string[] = [];
  let authDeleted = false;
  let localMetaCleared = false;
  let localStateDeleted = false;

  const fakeUser = {uid, emailVerified: true} as unknown as import('firebase/auth').User;
  const result = await deleteAccountAndCloudData(
    fakeUser,
    'big_user',
    {reauthenticatedJustNow: true},
    {
      verifyRecentAuth: async () => {},
      deleteSubcollectionBatch: async (_u, subcol, pageSize, afterId) => {
        if (subcol !== 'tasks') {
          return {deletedCount: 0, lastId: null, hasMore: false};
        }
        if (remainingTasks <= 0) {
          return {deletedCount: 0, lastId: afterId, hasMore: false};
        }
        const batchCount = Math.min(pageSize, remainingTasks);
        remainingTasks -= batchCount;
        pageSeq += 1;
        return {
          deletedCount: batchCount,
          lastId: `task_${String(pageSeq).padStart(5, '0')}`,
          hasMore: batchCount >= pageSize && remainingTasks > 0,
        };
      },
      deleteCoreDoc: async (path) => {
        deletedCore.push(path);
      },
      deleteAuthUser: async () => {
        authDeleted = true;
      },
      clearLocalMetadata: () => {
        localMetaCleared = true;
      },
      deleteLocalState: async () => {
        localStateDeleted = true;
      },
    },
  );

  assert.equal(remainingTasks, 0);
  assert.equal(pageSeq, 52); // 13,000 / 250 = 52 rounds (> old 50-round / 12,500-doc cap!)
  assert.equal(result.deletedDocs, 13_000 + 4);
  assert.equal(result.authDeleted, true);
  assert.equal(result.localCleaned, true);
  assert.equal(authDeleted, true);
  assert.equal(localMetaCleared, true);
  assert.equal(localStateDeleted, true);
  assert.equal(deletedCore.length, 4);

  // Also confirm we NEVER silently report success when docs remain after maxDeleteRoundsPerCollection
  let cappedCounter = 0;
  await assert.rejects(
    () =>
      deleteAccountAndCloudData(
        fakeUser,
        'big_user',
        {reauthenticatedJustNow: true, maxDeleteRoundsPerCollection: 2},
        {
          verifyRecentAuth: async () => {},
          deleteSubcollectionBatch: async (_u, subcol, pageSize) => {
            if (subcol !== 'tasks') return {deletedCount: 0, lastId: null, hasMore: false};
            cappedCounter += 1;
            return {
              deletedCount: pageSize,
              lastId: `cap_${cappedCounter}`,
              hasMore: true,
            };
          },
          deleteCoreDoc: async () => {
            throw new Error('must not reach core docs');
          },
          deleteAuthUser: async () => {
            throw new Error('must not delete auth user');
          },
        },
      ),
    (err: unknown) => {
      assert.ok(err instanceof AccountDeletionError);
      assert.equal(err.code, 'account-delete-incomplete');
      assert.equal(err.stage, 'cloud_subcollections');
      assert.equal(err.authDeleted, false);
      assert.equal(err.localCleaned, false);
      assert.ok(err.remainingCollections.includes('tasks'));
      return true;
    },
  );
});

test('62. Account deletion invalidates active sync session immediately before any destructive step', async () => {
  const uid = 'del_session_u1';
  const epoch = setActiveSyncSession(uid);
  const events: string[] = [];
  const fakeUser = {uid, emailVerified: false} as unknown as import('firebase/auth').User;

  await deleteAccountAndCloudData(
    fakeUser,
    undefined,
    {reauthenticatedJustNow: true},
    {
      verifyRecentAuth: async () => {
        events.push(`reauth:active=${isSyncSessionActive(uid, epoch)}`);
      },
      deleteCoreDoc: async (path) => {
        events.push(`core:${path}:active=${isSyncSessionActive(uid, epoch)}`);
      },
      deleteAuthUser: async () => {
        events.push(`auth:active=${isSyncSessionActive(uid, epoch)}`);
      },
      clearLocalMetadata: () => {
        events.push(`meta:active=${isSyncSessionActive(uid, epoch)}`);
      },
      deleteLocalState: async () => {
        events.push(`state:active=${isSyncSessionActive(uid, epoch)}`);
      },
    },
  );

  assert.equal(isSyncSessionActive(uid, epoch), false);
  for (const ev of events) {
    assert.ok(ev.endsWith('active=false'), `expected session invalidated before ${ev}`);
  }
});

test('63. Partial account deletion failures never report success and preserve local data for recovery', async () => {
  const uid = 'del_partial_u1';
  const fakeUser = {uid, emailVerified: true} as unknown as import('firebase/auth').User;

  // Case A: subcollection fails midway
  let localTouchedA = false;
  await assert.rejects(
    () =>
      deleteAccountAndCloudData(
        fakeUser,
        'puser',
        {reauthenticatedJustNow: true},
        {
          verifyRecentAuth: async () => {},
          deleteSubcollectionBatch: async (_u, subcol) => {
            if (subcol === 'tasks') return {deletedCount: 10, lastId: 't10', hasMore: false};
            if (subcol === 'journal') throw Object.assign(new Error('offline'), {code: 'unavailable'});
            return {deletedCount: 0, lastId: null, hasMore: false};
          },
          deleteCoreDoc: async () => {
            throw new Error('must not delete core docs');
          },
          deleteAuthUser: async () => {
            throw new Error('must not delete auth user');
          },
          clearLocalMetadata: () => {
            localTouchedA = true;
          },
          deleteLocalState: async () => {
            localTouchedA = true;
          },
        },
      ),
    (err: unknown) => {
      assert.ok(err instanceof AccountDeletionError);
      assert.equal(err.stage, 'cloud_subcollections');
      assert.equal(err.deletedDocs, 10);
      assert.equal(err.authDeleted, false);
      assert.equal(err.localCleaned, false);
      assert.ok(err.remainingCollections.includes('journal'));
      assert.equal(err.remainingCollections.includes('tasks'), false);
      return true;
    },
  );
  assert.equal(localTouchedA, false);

  // Case B: core doc fails with non-not-found permission-denied (must NOT be swallowed!)
  let localTouchedB = false;
  await assert.rejects(
    () =>
      deleteAccountAndCloudData(
        fakeUser,
        'puser',
        {reauthenticatedJustNow: true},
        {
          verifyRecentAuth: async () => {},
          deleteSubcollectionBatch: async () => ({deletedCount: 0, lastId: null, hasMore: false}),
          deleteCoreDoc: async (path) => {
            if (path.startsWith('usernames/')) {
              throw Object.assign(new Error('Missing doc'), {code: 'not-found'});
            }
            throw Object.assign(new Error('Denied'), {code: 'permission-denied'});
          },
          deleteAuthUser: async () => {
            throw new Error('must not delete auth user');
          },
          clearLocalMetadata: () => {
            localTouchedB = true;
          },
          deleteLocalState: async () => {
            localTouchedB = true;
          },
        },
      ),
    (err: unknown) => {
      assert.ok(err instanceof AccountDeletionError);
      assert.equal(err.stage, 'core_docs');
      assert.equal(err.code, 'permission-denied');
      assert.equal(err.authDeleted, false);
      assert.equal(err.localCleaned, false);
      return true;
    },
  );
  assert.equal(localTouchedB, false);

  // Case C: deleteAuthUser fails after cloud deletion (must NOT clean local data or report success)
  let localTouchedC = false;
  await assert.rejects(
    () =>
      deleteAccountAndCloudData(
        fakeUser,
        'puser',
        {reauthenticatedJustNow: true},
        {
          verifyRecentAuth: async () => {},
          deleteSubcollectionBatch: async () => ({deletedCount: 2, lastId: 'x2', hasMore: false}),
          deleteCoreDoc: async () => {},
          deleteAuthUser: async () => {
            throw Object.assign(new Error('Requires recent login'), {code: 'auth/requires-recent-login'});
          },
          clearLocalMetadata: () => {
            localTouchedC = true;
          },
          deleteLocalState: async () => {
            localTouchedC = true;
          },
        },
      ),
    (err: unknown) => {
      assert.ok(err instanceof AccountDeletionError);
      assert.equal(err.stage, 'auth_user');
      assert.equal(err.code, 'auth/requires-recent-login');
      assert.equal(err.authDeleted, false);
      assert.equal(err.localCleaned, false);
      assert.equal(err.recoverable, true);
      return true;
    },
  );
  assert.equal(localTouchedC, false);
});

// ---------------------------------------------------------------------------
// PHASE 2 TESTS: Multi-Tab Coordination, Concurrency, Auth Lifecycle &
// Long-Running Deletion Re-Auth
// ---------------------------------------------------------------------------

function createSharedWebLocksMock() {
  const held = new Set<string>();
  return {
    held,
    locks: {
      async request<T>(
        name: string,
        _options: {mode: 'exclusive'; ifAvailable: true},
        callback: (lock: unknown | null) => Promise<T>,
      ): Promise<T> {
        if (held.has(name)) {
          return await callback(null);
        }
        held.add(name);
        try {
          return await callback({name});
        } finally {
          held.delete(name);
        }
      },
    },
  };
}

function createSharedBroadcastBus() {
  const channels = new Map<string, Set<{onmessage: ((ev: {data: unknown}) => void) | null}>>();
  const createChannel = (name: string) => {
    let group = channels.get(name);
    if (!group) {
      group = new Set();
      channels.set(name, group);
    }
    const ch = {
      onmessage: null as ((ev: {data: unknown}) => void) | null,
      postMessage(data: unknown) {
        const g = channels.get(name);
        if (!g) return;
        for (const peer of g) {
          if (peer !== ch && peer.onmessage) {
            peer.onmessage({data});
          }
        }
      },
      close() {
        channels.get(name)?.delete(ch);
      },
    };
    group.add(ch);
    return ch;
  };
  return {createChannel};
}

function createStorageEventBus() {
  const listeners = new Set<(ev: {key: string | null; newValue: string | null}) => void>();
  const addStorageListener = (handler: (ev: {key: string | null; newValue: string | null}) => void) => {
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  };
  const emit = (key: string | null, newValue: string | null) => {
    for (const l of listeners) {
      l({key, newValue});
    }
  };
  return {addStorageListener, emit};
}

test('64. Phase 2: Two tabs attempting sync simultaneously are coordinated via Web Locks and localStorage lease fallback', async () => {
  const uid = 'uid_phase2_sync_tabs';
  setActiveSyncSession(uid);

  // Part A: Web Locks exclusive coordination
  const webLocks = createSharedWebLocksMock();
  const bus = createSharedBroadcastBus();
  const tabA = createSyncCoordinator({
    tabId: 'tab_a',
    locks: webLocks.locks,
    storage,
    createChannel: bus.createChannel,
    addStorageListener: () => () => {},
  });
  const tabB = createSyncCoordinator({
    tabId: 'tab_b',
    locks: webLocks.locks,
    storage,
    createChannel: bus.createChannel,
    addStorageListener: () => () => {},
  });

  const eventsSeenByB: string[] = [];
  const unsubB = tabB.subscribe(uid, (ev) => eventsSeenByB.push(ev.type));

  let releaseTabA!: () => void;
  const tabAGate = new Promise<void>((res) => {
    releaseTabA = res;
  });
  let tabAEntered!: () => void;
  const tabAStarted = new Promise<void>((res) => {
    tabAEntered = res;
  });

  setSyncCoordinatorForTests(tabA);
  const pA = tabA.runExclusive(uid, 'sync_op', async () => {
    tabAEntered();
    await tabAGate;
    tabA.publishEvent(uid, 'sync_completed');
    return 'ok-a';
  });
  await tabAStarted;

  // Tab B tries performFullSync while Tab A holds the Web Lock -> must fail cleanly with SyncLockBusyError
  setSyncCoordinatorForTests(tabB);
  const server = new MockFirestoreServer();
  const state = emptyState();
  state.tasks = [makeTask('t1', {title: 'Blocked'})];
  await assert.rejects(
    () => performFullSync(uid, state, RECORD_ONLY_TOGGLES, 'merge', server.adapter()),
    (err: unknown) => err instanceof SyncLockBusyError && err.scope === 'cross_tab',
  );

  releaseTabA();
  assert.equal(await pA, 'ok-a');
  assert.ok(eventsSeenByB.includes('sync_completed'));
  assert.equal(webLocks.held.size, 0);

  // Now Tab B can run performFullSync cleanly
  const syncRes = await performFullSync(uid, state, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(syncRes.pushedCount, 1);
  unsubB();

  // Part B: localStorage lease fallback (locks: null)
  storage.clear();
  const fakeNow = 100_000;
  const leaseTabA = createSyncCoordinator({
    tabId: 'lease_a',
    locks: null,
    storage,
    createChannel: null,
    addStorageListener: () => () => {},
    now: () => fakeNow,
    lockTtlMs: 5_000,
  });
  const leaseTabB = createSyncCoordinator({
    tabId: 'lease_b',
    locks: null,
    storage,
    createChannel: null,
    addStorageListener: () => () => {},
    now: () => fakeNow,
    lockTtlMs: 5_000,
  });

  let releaseLeaseA!: () => void;
  const leaseAGate = new Promise<void>((res) => {
    releaseLeaseA = res;
  });
  let leaseAEntered!: () => void;
  const leaseAStarted = new Promise<void>((res) => {
    leaseAEntered = res;
  });
  const lpA = leaseTabA.runExclusive(uid, 'sync_op', async () => {
    leaseAEntered();
    await leaseAGate;
    return 'lease-ok';
  });
  await leaseAStarted;

  await assert.rejects(
    () => leaseTabB.runExclusive(uid, 'sync_op', async () => 'should-not-run'),
    (err: unknown) => err instanceof SyncLockBusyError && err.scope === 'cross_tab',
  );

  releaseLeaseA();
  assert.equal(await lpA, 'lease-ok');
  assert.equal(storage.getItem(`my_life_os_sync_lock_v1:${uid}:sync_op`), null);
});

test('65. Phase 2: Two tabs attempting migration simultaneously prevent duplicate writes and preserve checkpoint', async () => {
  const uid = 'uid_phase2_migration';
  setActiveSyncSession(uid);
  const webLocks = createSharedWebLocksMock();
  const bus = createSharedBroadcastBus();
  const tabA = createSyncCoordinator({
    tabId: 'mig_a',
    locks: webLocks.locks,
    storage,
    createChannel: bus.createChannel,
    addStorageListener: () => () => {},
  });
  const tabB = createSyncCoordinator({
    tabId: 'mig_b',
    locks: webLocks.locks,
    storage,
    createChannel: bus.createChannel,
    addStorageListener: () => () => {},
  });

  const server = new MockFirestoreServer();
  const state = emptyState();
  state.tasks = [makeTask('m1', {title: 'Migrate 1'})];
  state.brainNotes = [makeBrainNote('n1', {title: 'Note 1', content: 'Body'})];

  let migEventsSeen = 0;
  const unsub = tabB.subscribe(uid, (ev) => {
    if (ev.type === 'migration_updated') migEventsSeen += 1;
  });

  let releaseFirstChunk!: () => void;
  const gate = new Promise<void>((res) => {
    releaseFirstChunk = res;
  });
  let enteredChunk!: () => void;
  const chunkStarted = new Promise<void>((res) => {
    enteredChunk = res;
  });

  const baseAdapter = server.adapter();
  let gatedOnce = false;
  const slowAdapter: SyncBatchAdapter = {
    ...baseAdapter,
    async commitOps(subcol, ops, onChunkCommitted, assertActive) {
      if (!gatedOnce) {
        gatedOnce = true;
        enteredChunk();
        await gate;
      }
      return baseAdapter.commitOps(subcol, ops, onChunkCommitted, assertActive);
    },
  };

  let savedMeta: Record<string, unknown> | null = null;
  const makeDeps = (adapter: SyncBatchAdapter) => ({
    adapter,
    fetchMeta: async () => savedMeta as never,
    saveMeta: async (_u: string, patch: Record<string, unknown>) => {
      savedMeta = {...(savedMeta || {}), ...patch};
    },
    verifyMetaExists: async () => savedMeta !== null,
  });

  setSyncCoordinatorForTests(tabA);
  const migA = runResumableMigration(
    uid,
    state,
    'merge_both',
    RECORD_ONLY_TOGGLES,
    () => {},
    undefined,
    makeDeps(slowAdapter),
  );
  await chunkStarted;

  // Concurrent migration attempt from Tab B must fail fast with SyncLockBusyError
  setSyncCoordinatorForTests(tabB);
  await assert.rejects(
    () =>
      runResumableMigration(
        uid,
        state,
        'merge_both',
        RECORD_ONLY_TOGGLES,
        () => {},
        undefined,
        makeDeps(baseAdapter),
      ),
    (err: unknown) => err instanceof SyncLockBusyError,
  );
  setSyncCoordinatorForTests(tabA);

  // Release Tab A — it must finish without self-deadlocking on performFullSync({lockHeld: true})
  releaseFirstChunk();
  const resA = await migA;
  assert.equal(resA.pushedCount, 2);
  assert.equal(migEventsSeen, 1);
  assert.equal(webLocks.held.size, 0);

  // Verify no duplicate writes occurred for m1 or n1
  const m1Writes = server.writtenOps.filter((op) => op.subcol === 'tasks' && op.id === 'm1');
  const n1Writes = server.writtenOps.filter((op) => op.subcol === 'notes' && op.id === 'n1');
  assert.equal(m1Writes.length, 1);
  assert.equal(n1Writes.length, 1);

  // Verify failure during migration releases lock AND preserves checkpoint
  savedMeta = null;
  const failServer = new MockFirestoreServer();
  failServer.failOnChunkIndex = 0;
  const state2 = emptyState();
  state2.tasks = [makeTask('m1', {title: 'Migrate 1'}), makeTask('m2', {title: 'Migrate 2'})];
  state2.brainNotes = [makeBrainNote('n1', {title: 'Note 1', content: 'Body'})];
  markSyncPending(uid);
  await assert.rejects(
    () =>
      runResumableMigration(
        uid,
        state2,
        'merge_both',
        RECORD_ONLY_TOGGLES,
        () => {},
        undefined,
        makeDeps(failServer.adapter()),
      ),
  );
  assert.equal(webLocks.held.size, 0);
  const cp = loadMigrationCheckpoint(uid);
  assert.ok(cp !== null);
  assert.ok(cp.status === 'failed' || cp.status === 'in_progress' || cp.status === 'partial');

  unsub();
});

test('66. Phase 2: Expired localStorage lease recovery after tab crash, release on error, and BroadcastChannel fallback', async () => {
  const uid = 'uid_phase2_crash';
  const nowMs = 1_000_000;
  const eventBus = createStorageEventBus();

  // Simulate a crashed tab that left a lease in localStorage
  const lockKey = `my_life_os_sync_lock_v1:${uid}:sync_op`;
  storage.setItem(
    lockKey,
    JSON.stringify({
      ownerTabId: 'crashed_tab',
      token: 'stale_token',
      acquiredAt: nowMs - 40_000,
      expiresAt: nowMs - 1_000, // already expired
    }),
  );

  // No Web Locks and no BroadcastChannel — pure storage fallback
  const tab1 = createSyncCoordinator({
    tabId: 'survivor_1',
    locks: null,
    storage,
    createChannel: null,
    addStorageListener: eventBus.addStorageListener,
    now: () => nowMs,
    lockTtlMs: 10_000,
  });
  const tab2 = createSyncCoordinator({
    tabId: 'survivor_2',
    locks: null,
    storage,
    createChannel: null,
    addStorageListener: eventBus.addStorageListener,
    now: () => nowMs,
    lockTtlMs: 10_000,
  });

  // Tab 1 steals expired lease, throws an exception, and lock must be released in finally
  await assert.rejects(
    () =>
      tab1.runExclusive(uid, 'sync_op', async () => {
        throw new Error('simulated crash inside op');
      }),
    /simulated crash inside op/,
  );
  assert.equal(storage.getItem(lockKey), null);

  // Tab 2 can immediately acquire the lock afterwards
  const val = await tab2.runExclusive(uid, 'sync_op', async () => 'recovered');
  assert.equal(val, 'recovered');

  // Verify storage-event fallback delivers notifications when BroadcastChannel is unavailable
  const received: string[] = [];
  const unsub = tab2.subscribe(uid, (ev) => received.push(`${ev.uid}:${ev.type}`));
  tab1.publishEvent(uid, 'pending_changed');
  const eventKey = `my_life_os_sync_event_v1:${uid}`;
  eventBus.emit(eventKey, storage.getItem(eventKey));
  assert.deepEqual(received, [`${uid}:pending_changed`]);

  unsub();
});

test('67. Phase 2: Account switching isolates cross-tab events/locks and blocks stale-tab saveAppState overwrites', async () => {
  const uidA = 'uid_switch_a';
  const uidB = 'uid_switch_b';
  const bus = createSharedBroadcastBus();
  const webLocks = createSharedWebLocksMock();

  const coordA = createSyncCoordinator({
    tabId: 'tab_a',
    locks: webLocks.locks,
    storage,
    createChannel: bus.createChannel,
    addStorageListener: () => () => {},
  });
  const coordB = createSyncCoordinator({
    tabId: 'tab_b',
    locks: webLocks.locks,
    storage,
    createChannel: bus.createChannel,
    addStorageListener: () => () => {},
  });

  const eventsForB: string[] = [];
  const unsubB = coordB.subscribe(uidB, (ev) => eventsForB.push(ev.type));

  // Pending event & lock for User A must never leak to User B
  let releaseA!: () => void;
  const gateA = new Promise<void>((res) => {
    releaseA = res;
  });
  let startedA!: () => void;
  const readyA = new Promise<void>((res) => {
    startedA = res;
  });
  const lockA = coordA.runExclusive(uidA, 'sync_op', async () => {
    startedA();
    coordA.publishEvent(uidA, 'pending_changed');
    coordA.publishEvent(uidA, 'conflicts_updated');
    await gateA;
  });
  await readyA;

  // User B is unaffected by User A's lock or events
  const resB = await coordB.runExclusive(uidB, 'sync_op', async () => 'b-ok');
  assert.equal(resB, 'b-ok');
  assert.deepEqual(eventsForB, []);

  releaseA();
  await lockA;

  // Stale-tab saveAppState protection via expectedRevision
  const baseState = emptyState();
  baseState.tasks = [makeTask('t1', {title: 'Newer Version'})];
  const save1 = await saveAppState(baseState, uidA, {expectedRevision: getLocalStateRevision(uidA)});
  assert.equal(save1.saved, true);
  assert.equal(save1.revision, 1);

  // Simulate Tab B saving a newer state
  const newerState = emptyState();
  newerState.tasks = [makeTask('t1', {title: 'From Tab B'})];
  const save2 = await saveAppState(newerState, uidA, {expectedRevision: save1.revision});
  assert.equal(save2.saved, true);
  assert.equal(save2.revision, 2);

  // Stale Tab A still holds expectedRevision = 0 -> must refuse to overwrite!
  const staleState = emptyState();
  staleState.tasks = [makeTask('t1', {title: 'Stale Overwrite'})];
  const staleRes = await saveAppState(staleState, uidA, {expectedRevision: 0});
  assert.equal(staleRes.saved, false);
  assert.equal(staleRes.skippedAsStale, true);
  assert.equal(staleRes.revision, 2);

  const loaded = await loadAppState(uidA);
  assert.equal(loaded.tasks[0]?.title, 'From Tab B');

  // Revision keys are strictly UID-scoped
  assert.equal(getLocalStateRevision(uidB), 0);

  unsubB();
});

test('68. Phase 2: Concurrent conflict resolution attempts are serialized and preserve unresolvedConflictCount', async () => {
  const uid = 'uid_phase2_conflicts';
  setActiveSyncSession(uid);
  const webLocks = createSharedWebLocksMock();
  const bus = createSharedBroadcastBus();
  const tabA = createSyncCoordinator({
    tabId: 'conf_a',
    locks: webLocks.locks,
    storage,
    createChannel: bus.createChannel,
    addStorageListener: () => () => {},
  });
  const tabB = createSyncCoordinator({
    tabId: 'conf_b',
    locks: webLocks.locks,
    storage,
    createChannel: bus.createChannel,
    addStorageListener: () => () => {},
  });

  const server = new MockFirestoreServer();
  const task = makeTask('cf1', {title: 'Local edit'});
  server.seedDoc('tasks', uid, 'cf1', {...task, title: 'Cloud edit'}, {revision: 2});

  const c1 = {
    id: 'tasks:cf1',
    domain: 'tasks' as const,
    recordId: 'cf1',
    title: 'Task CF1',
    label: 'Task CF1',
    localPreview: 'Local edit',
    cloudPreview: 'Cloud edit',
    localValue: task as unknown as Record<string, unknown>,
    cloudValue: {...task, title: 'Cloud edit'} as unknown as Record<string, unknown>,
    cloudRevision: 2,
    detectedAt: '2026-12-28T00:00:00.000Z',
  };
  const c2 = {
    id: 'tasks:cf2',
    domain: 'tasks' as const,
    recordId: 'cf2',
    title: 'Task CF2',
    label: 'Task CF2',
    localPreview: 'L2',
    cloudPreview: 'C2',
    localValue: makeTask('cf2', {title: 'L2'}) as unknown as Record<string, unknown>,
    cloudValue: makeTask('cf2', {title: 'C2'}) as unknown as Record<string, unknown>,
    cloudRevision: 1,
    detectedAt: '2026-12-28T00:00:00.000Z',
  };
  savePersistedConflicts(uid, [c1, c2]);
  saveMigrationCheckpoint({
    uid,
    mode: 'merge_both',
    status: 'blocked_by_conflicts',
    completedSteps: ['tasks'],
    skippedModules: [],
    unresolvedConflictCount: 2,
    updatedAt: '2026-12-28T00:00:00.000Z',
  });

  let releaseFirst!: () => void;
  const gate = new Promise<void>((res) => {
    releaseFirst = res;
  });
  let started!: () => void;
  const ready = new Promise<void>((res) => {
    started = res;
  });
  const baseAdapter = server.adapter();
  const slowAdapter: SyncBatchAdapter = {
    ...baseAdapter,
    async getDocSnapshot(subcol, docId, rawId) {
      started();
      await gate;
      if (!baseAdapter.getDocSnapshot) return {exists: false, revision: 0};
      return baseAdapter.getDocSnapshot(subcol, docId, rawId);
    },
  };

  const state = emptyState();
  state.tasks = [task];
  setSyncCoordinatorForTests(tabA);
  const p1 = resolveAndPushConflict(uid, state, c1, 'local', slowAdapter);
  await ready;

  // Concurrent resolve attempt from Tab B must reject with SyncLockBusyError
  setSyncCoordinatorForTests(tabB);
  await assert.rejects(
    () => resolveAndPushConflict(uid, state, c1, 'cloud', baseAdapter),
    (err: unknown) => err instanceof SyncLockBusyError,
  );

  releaseFirst();
  await p1;

  // Remaining conflict c2 is preserved and checkpoint count updated to 1
  const remaining = loadPersistedConflicts(uid);
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].id, 'tasks:cf2');
  assert.equal(loadMigrationCheckpoint(uid)?.unresolvedConflictCount, 1);
  assert.equal(webLocks.held.size, 0);
});

test('69. Phase 2: Auth listener effect in useCloudAccount does not resubscribe on connectivity changes', () => {
  const hookSrc = readFileSync(resolve('src/hooks/useCloudAccount.ts'), 'utf8');
  const authEffectMatch = hookSrc.match(
    /onAuthStateChanged\(auth,[\s\S]*?\n\s*\}, \[([^\]]*)\]\);/,
  );
  assert.ok(authEffectMatch, 'onAuthStateChanged useEffect must exist');
  const deps = authEffectMatch[1];
  assert.equal(
    deps.includes('isOnline'),
    false,
    'onAuthStateChanged useEffect must NOT depend on isOnline',
  );
  assert.ok(hookSrc.includes('isOnlineRef.current'), 'must read connectivity via ref');
  assert.ok(hookSrc.includes('loadingDocsUidRef.current'), 'must deduplicate in-flight loadAccountDocs');
});

test('70. Phase 2: Stale asynchronous callbacks after account switching are rejected cleanly', async () => {
  const uidA = 'uid_stale_a';
  const uidB = 'uid_stale_b';
  const epochA = setActiveSyncSession(uidA);
  assert.equal(isSyncSessionActive(uidA, epochA), true);

  const server = new MockFirestoreServer();
  let releasePull!: () => void;
  const pullGate = new Promise<void>((res) => {
    releasePull = res;
  });
  let enteredPull!: () => void;
  const pullStarted = new Promise<void>((res) => {
    enteredPull = res;
  });

  const baseAdapter = server.adapter();
  const slowAdapter: SyncBatchAdapter = {
    ...baseAdapter,
    async listSubcollection(u, subcol, pageSize) {
      if (subcol === 'tasks') {
        enteredPull();
        await pullGate;
      }
      return baseAdapter.listSubcollection(u, subcol, pageSize);
    },
  };

  const stateA = emptyState();
  stateA.tasks = [makeTask('a1', {title: 'User A'})];
  const syncA = performFullSync(
    uidA,
    stateA,
    RECORD_ONLY_TOGGLES,
    'merge',
    slowAdapter,
    {
      uid: uidA,
      isActive: () => isSyncSessionActive(uidA, epochA),
    },
  );
  await pullStarted;

  // Switch account to User B mid-flight
  const epochB = setActiveSyncSession(uidB);
  assert.equal(isSyncSessionActive(uidA, epochA), false);
  assert.equal(isSyncSessionActive(uidB, epochB), true);

  releasePull();
  await assert.rejects(() => syncA, (err: unknown) => err instanceof SyncCancelledError);

  // User B metadata must remain untouched and User A must not have written anything
  assert.equal(server.writtenOps.length, 0);
  assert.equal(loadLastSyncIso(uidB), null);
});

test('71. Phase 2: Long-running account deletion re-verifies auth when elapsed time exceeds threshold', async () => {
  const uid = 'uid_long_delete';
  const fakeUser = {
    uid,
    emailVerified: true,
    metadata: {lastSignInTime: new Date('2026-12-28T00:00:00.000Z').toISOString()},
  } as unknown as import('firebase/auth').User;

  let clockMs = Date.parse('2026-12-28T00:00:00.000Z');
  let reauthCalls = 0;
  let reauthFlags: Array<boolean | undefined> = [];
  let deletedAuthUser = false;
  let cleanedLocal = false;
  let deletedColCount = 0;

  await assert.rejects(
    () =>
      deleteAccountAndCloudData(
        fakeUser,
        'longuser',
        {
          reauthenticatedJustNow: true,
          recentAuthMaxAgeMs: 60_000,
          now: () => clockMs,
        },
        {
          verifyRecentAuth: async (_u, opts) => {
            reauthCalls += 1;
            reauthFlags.push(opts?.reauthenticatedJustNow);
            if (reauthCalls >= 2) {
              throw Object.assign(new Error('Session expired'), {
                code: 'auth/requires-recent-login',
              });
            }
          },
          deleteSubcollectionBatch: async () => {
            deletedColCount += 1;
            // Advance clock past maxAuthAgeMs on the second subcollection
            if (deletedColCount === 2) {
              clockMs += 120_000;
            }
            return {deletedCount: 1, lastId: 'doc1', hasMore: false};
          },
          deleteCoreDoc: async () => {},
          deleteAuthUser: async () => {
            deletedAuthUser = true;
          },
          clearLocalMetadata: () => {
            cleanedLocal = true;
          },
          deleteLocalState: async () => {
            cleanedLocal = true;
          },
        },
      ),
    (err: unknown) => {
      assert.ok(err instanceof AccountDeletionError);
      assert.equal(err.stage, 'cloud_subcollections');
      assert.equal(err.code, 'auth/requires-recent-login');
      assert.equal(err.authDeleted, false);
      assert.equal(err.localCleaned, false);
      assert.equal(err.recoverable, true);
      assert.ok((err.remainingCollections?.length ?? 0) > 0);
      return true;
    },
  );

  assert.equal(reauthCalls, 2);
  // First check honored initial flag, re-check MUST force reauthenticatedJustNow: false
  assert.deepEqual(reauthFlags, [true, false]);
  assert.equal(deletedAuthUser, false);
  assert.equal(cleanedLocal, false);
});

test('72. Phase 2: Partial deletion recovery releases lock, allows clean retry, and emits account_deleted only after full cleanup', async () => {
  const uid = 'uid_partial_recover';
  const fakeUser = {
    uid,
    emailVerified: true,
    metadata: {lastSignInTime: new Date('2026-12-28T00:00:00.000Z').toISOString()},
  } as unknown as import('firebase/auth').User;

  const coord = createSyncCoordinator({
    tabId: 'del_tab',
    locks: createSharedWebLocksMock().locks,
    storage,
    createChannel: createSharedBroadcastBus().createChannel,
    addStorageListener: () => () => {},
  });
  setSyncCoordinatorForTests(coord);

  const emitted: string[] = [];
  const unsub = coord.subscribe(uid, (ev) => emitted.push(ev.type));

  // Attempt 1 fails mid-way at core_docs
  let coreAttempts = 0;
  await assert.rejects(
    () =>
      deleteAccountAndCloudData(
        fakeUser,
        'recuser',
        {reauthenticatedJustNow: true},
        {
          verifyRecentAuth: async () => {},
          deleteSubcollectionBatch: async () => ({deletedCount: 1, lastId: 'd1', hasMore: false}),
          deleteCoreDoc: async () => {
            coreAttempts += 1;
            if (coreAttempts === 1) {
              throw Object.assign(new Error('Transient failure'), {code: 'unavailable'});
            }
          },
          deleteAuthUser: async () => {},
          clearLocalMetadata: () => {},
          deleteLocalState: async () => {},
        },
      ),
    (err: unknown) => err instanceof AccountDeletionError && err.stage === 'core_docs',
  );
  // Must NOT emit account_deleted on partial failure
  assert.deepEqual(emitted, []);

  // Lock must be released so retry after re-auth succeeds cleanly
  let localMetaCleared = false;
  let localStateDeleted = false;
  const ok = await deleteAccountAndCloudData(
    fakeUser,
    'recuser',
    {reauthenticatedJustNow: true},
    {
      verifyRecentAuth: async () => {},
      deleteSubcollectionBatch: async () => ({deletedCount: 0, lastId: null, hasMore: false}),
      deleteCoreDoc: async () => {},
      deleteAuthUser: async () => {},
      clearLocalMetadata: () => {
        localMetaCleared = true;
      },
      deleteLocalState: async () => {
        localStateDeleted = true;
      },
    },
  );
  assert.equal(ok.authDeleted, true);
  assert.equal(ok.localCleaned, true);
  assert.equal(localMetaCleared, true);
  assert.equal(localStateDeleted, true);
  // Now account_deleted event is published strictly on success
  unsub();

  // Verify sibling tab receives account_deleted strictly on success
  const bus2 = createSharedBroadcastBus();
  const locks2 = createSharedWebLocksMock();
  const deleter = createSyncCoordinator({
    tabId: 'del_a',
    locks: locks2.locks,
    storage,
    createChannel: bus2.createChannel,
    addStorageListener: () => () => {},
  });
  const sibling = createSyncCoordinator({
    tabId: 'del_b',
    locks: locks2.locks,
    storage,
    createChannel: bus2.createChannel,
    addStorageListener: () => () => {},
  });
  const siblingEvents: string[] = [];
  const unsubSib = sibling.subscribe(uid, (ev) => siblingEvents.push(ev.type));
  setSyncCoordinatorForTests(deleter);
  await deleteAccountAndCloudData(
    fakeUser,
    'recuser',
    {reauthenticatedJustNow: true},
    {
      verifyRecentAuth: async () => {},
      deleteSubcollectionBatch: async () => ({deletedCount: 0, lastId: null, hasMore: false}),
      deleteCoreDoc: async () => {},
      deleteAuthUser: async () => {},
      clearLocalMetadata: () => {},
      deleteLocalState: async () => {},
    },
  );
  assert.deepEqual(siblingEvents, ['account_deleted']);
  unsubSib();
});

test('73. Phase 2: Auth feedback sanitization covers SyncLockBusyError, unknown raw secrets, and all AccountView paths', () => {
  const busyErr = new SyncLockBusyError('uid_secret_123', 'sync_op', 'cross_tab');
  const uzBusy = formatAuthError(busyErr, 'uz');
  const enBusy = formatAuthError(busyErr, 'en');
  assert.equal(uzBusy.code, 'sync-lock-busy');
  assert.equal(enBusy.code, 'sync-lock-busy');
  assert.equal(uzBusy.message.includes('uid_secret_123'), false);
  assert.equal(enBusy.message.includes('uid_secret_123'), false);

  const leaky = new Error(
    'Failed login for user@example.com id_token=eyJhbGciOi secret_value=12345 uid=abc_999',
  );
  const uzLeaky = formatAuthError(leaky, 'uz');
  const enLeaky = formatAuthError(leaky, 'en');
  for (const text of [uzLeaky.message, enLeaky.message]) {
    assert.equal(text.includes('user@example.com'), false);
    assert.equal(text.includes('eyJhbGciOi'), false);
    assert.equal(text.includes('12345'), false);
    assert.equal(text.includes('abc_999'), false);
  }

  const accountViewSrc = readFileSync(resolve('src/components/AccountView.tsx'), 'utf8');
  assert.equal(
    accountViewSrc.includes('setAuthFeedback({tone: \'error\', message: f.message'),
    false,
    'AccountView must sanitize auth feedback error messages',
  );
  assert.equal(
    accountViewSrc.includes('onNotify(f.message, \'danger\')'),
    false,
    'AccountView must sanitize danger notifications from formatAuthError',
  );
  assert.ok(accountViewSrc.includes('sanitizeErrorForDisplay(authFeedback.message, lang)'));
  assert.ok(accountViewSrc.includes('sanitizeErrorForDisplay(deleteError, lang)'));
});

test('74. testConnection aborts stalled backend probes cleanly before 10s timeout and invokes onTimeout cleanup', async () => {
  let cleanedUp = false;
  const res = await testConnection({
    navigator: {onLine: true},
    timeoutMs: 25,
    probe: () => new Promise(() => {}),
    onTimeout: async () => {
      cleanedUp = true;
    },
  });
  assert.equal(cleanedUp, true);
  assert.equal(res.status, 'offline');
});

test('75. Phase 2.1 motion utilities (getReducedMotionPreference and getDocumentVisibility) return safe default states', () => {
  const reduced = getReducedMotionPreference();
  assert.equal(typeof reduced, 'boolean');
  const vis = getDocumentVisibility();
  assert.equal(vis === 'visible' || vis === 'hidden', true);
});
