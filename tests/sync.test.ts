import test, {before, beforeEach} from 'node:test';
import assert from 'node:assert/strict';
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

// Loaded dynamically after localStorage polyfill is installed
let performFullSync: typeof import('../src/lib/syncEngine').performFullSync;
let resolveAndPushConflict: typeof import('../src/lib/syncEngine').resolveAndPushConflict;
let recordStateDeletions: typeof import('../src/lib/syncEngine').recordStateDeletions;
let loadTombstones: typeof import('../src/lib/syncEngine').loadTombstones;
let loadSyncedRevisions: typeof import('../src/lib/syncEngine').loadSyncedRevisions;
let hasPendingSync: typeof import('../src/lib/syncEngine').hasPendingSync;
let clearSyncPending: typeof import('../src/lib/syncEngine').clearSyncPending;
let SYNC_PAGE_SIZE: typeof import('../src/lib/syncEngine').SYNC_PAGE_SIZE;
let areJsonEqual: typeof import('../src/lib/accountLogic').areJsonEqual;
let canonicalStringify: typeof import('../src/lib/accountLogic').canonicalStringify;
let createInitialState: typeof import('../src/lib/db').createInitialState;

before(async () => {
  const syncMod = await import('../src/lib/syncEngine');
  const logicMod = await import('../src/lib/accountLogic');
  const dbMod = await import('../src/lib/db');
  performFullSync = syncMod.performFullSync;
  resolveAndPushConflict = syncMod.resolveAndPushConflict;
  recordStateDeletions = syncMod.recordStateDeletions;
  loadTombstones = syncMod.loadTombstones;
  loadSyncedRevisions = syncMod.loadSyncedRevisions;
  hasPendingSync = syncMod.hasPendingSync;
  clearSyncPending = syncMod.clearSyncPending;
  SYNC_PAGE_SIZE = syncMod.SYNC_PAGE_SIZE;
  areJsonEqual = logicMod.areJsonEqual;
  canonicalStringify = logicMod.canonicalStringify;
  createInitialState = dbMod.createInitialState;
});

beforeEach(() => {
  storage.clear();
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
    opts?: {deleted?: boolean; revision?: number; updatedAtIso?: string},
  ): void {
    this.getCol(subcol).set(id, {
      uid,
      id,
      deleted: opts?.deleted ?? false,
      revision: opts?.revision ?? 1,
      updatedAtIso: opts?.updatedAtIso ?? this.nextIso(),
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
            result.set(d.id, {
              id: d.id,
              deleted: d.deleted,
              revision: d.revision,
              updatedAtIso: d.updatedAtIso,
              payload: structuredClone(d.payload) as T,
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

      commitOps: async (pathLabel, ops, onChunkCommitted) => {
        const uid = pathLabel.split('/')[1] || 'u1';
        let committed = 0;
        for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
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
  assert.equal(hasPendingSync(), false);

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
  assert.equal(recordStateDeletions(devAState, devAAfterDelete), 1);
  assert.ok(loadTombstones().habits['h_1']);

  await performFullSync('u1', devAAfterDelete, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(server.getDoc('habits', 'h_1')?.deleted, true);

  // Device B syncs and applies deletion
  storage.restore(devBStorage);
  const devB2 = await performFullSync('u1', devB1.mergedState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(devB2.mergedState.habits.length, 0);
  assert.ok(loadTombstones().habits['h_1']);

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
  recordStateDeletions(devAState, devADel);
  await performFullSync('u1', devADel, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(server.getDoc('journal', 'j_1')?.deleted, true);

  storage.restore(devBStorage);
  const devB2 = await performFullSync('u1', devB1.mergedState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(devB2.mergedState.journalEntries.length, 0);
  assert.ok(loadTombstones().journal['j_1']);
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
  recordStateDeletions(devAState, devADel);
  await performFullSync('u1', devADel, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(server.getDoc('notes', 'bn_del')?.deleted, true);
  assert.equal((server.getDoc('notes', 'bn_del')?.payload as {kind: string}).kind, 'brain');
  assert.equal(server.getDoc('notes', 'qc_keep')?.deleted, false);

  storage.restore(devBStorage);
  const devB2 = await performFullSync('u1', devB1.mergedState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(devB2.mergedState.brainNotes.length, 0);
  assert.equal(devB2.mergedState.quickCaptures.length, 1);
  assert.ok(loadTombstones().notes['bn_del']);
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
  recordStateDeletions(devAState, devADel);
  await performFullSync('u1', devADel, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(server.getDoc('transactions', 'tx_1')?.deleted, true);

  storage.restore(devBStorage);
  const devB2 = await performFullSync('u1', devB1.mergedState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(devB2.mergedState.transactions.length, 0);
  assert.ok(loadTombstones().transactions['tx_1']);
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
  recordStateDeletions(initial, offlineState);

  assert.equal(hasPendingSync(), true);
  assert.ok(loadTombstones().tasks['t_del']);

  // Simulate app restart (localStorage persists, memory state reloaded)
  const persistedStorage = storage.snapshot();
  storage.restore(persistedStorage);
  assert.equal(hasPendingSync(), true);
  assert.ok(loadTombstones().tasks['t_del']);

  // Reconnect and sync
  const r = await performFullSync('u1', offlineState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(r.conflicts.length, 0);
  assert.equal(hasPendingSync(), false);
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
  recordStateDeletions(seed, nextState);
  server.resetStats();
  server.failOnChunkIndex = 1;

  await assert.rejects(
    () => performFullSync('u1', nextState, RECORD_ONLY_TOGGLES, 'merge', server.adapter()),
    /Injected Firestore write failure/,
  );

  // Pending flag & tombstone MUST survive failure; first 300 tasks checkpointed
  assert.equal(hasPendingSync(), true);
  assert.ok(loadTombstones().habits['h_fail']);
  assert.equal(server.getCol('tasks').size, 300);
  assert.equal(Object.keys(loadSyncedRevisions().tasks).length, 300);
  assert.equal(server.getDoc('habits', 'h_fail')?.deleted, false);

  // Clear injected failure and retry
  server.failOnChunkIndex = null;
  server.resetStats();
  const retryRes = await performFullSync('u1', nextState, RECORD_ONLY_TOGGLES, 'merge', server.adapter());
  assert.equal(retryRes.conflicts.length, 0);
  assert.equal(hasPendingSync(), false);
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
  recordStateDeletions(base, afterDel);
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
  assert.equal(hasPendingSync(), true);

  // Resolve brain note -> local, quick capture -> cloud, task -> local, journal -> cloud, tx -> local
  let current = syncRes.mergedState;
  const byId = new Map(syncRes.conflicts.map((c) => [c.id, c]));

  current = await resolveAndPushConflict('u1', current, byId.get('conflict_note_bn_c')!, 'local', server.adapter());
  current = await resolveAndPushConflict('u1', current, byId.get('conflict_quick_qc_c')!, 'cloud', server.adapter());
  current = await resolveAndPushConflict('u1', current, byId.get('conflict_task_t_c')!, 'local', server.adapter());
  current = await resolveAndPushConflict('u1', current, byId.get('conflict_journal_j_c')!, 'cloud', server.adapter());
  current = await resolveAndPushConflict('u1', current, byId.get('conflict_tx_tx_c')!, 'local', server.adapter());
  clearSyncPending();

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
  assert.equal(recordStateDeletions(prev, next), 6);
  // Idempotent on StrictMode double-invoke
  assert.equal(recordStateDeletions(prev, next), 0);

  const tombs = loadTombstones();
  assert.ok(tombs.tasks['t1']);
  assert.ok(tombs.habits['h1']);
  assert.ok(tombs.journal['j1']);
  assert.ok(tombs.notes['bn1']);
  assert.ok(tombs.notes['qc1']);
  assert.ok(tombs.transactions['tx1']);
});
