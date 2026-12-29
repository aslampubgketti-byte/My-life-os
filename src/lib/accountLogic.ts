import {
  AppDataState,
  BrainNote,
  FinanceTransaction,
  FinanceTxType,
  HabitItem,
  JournalEntry,
  LocalDataSummary,
  QuickCaptureItem,
  SyncConflict,
  SyncMetaDoc,
  SyncModuleKey,
  SyncModuleToggles,
  SyncStatus,
  TaskItem,
  TombstoneMap,
} from '../types';

export const USERNAME_REGEX = /^[a-z0-9_]{3,30}$/;
export const FIRESTORE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export const ALL_SYNC_MODULE_KEYS: SyncModuleKey[] = [
  'settings',
  'goals',
  'fitness',
  'learning',
  'books',
  'finance',
  'projects',
  'qaza',
  'aiChats',
  'mediaPreferences',
  'statistics',
];

export const DEFAULT_SYNC_TOGGLES: SyncModuleToggles = {
  tasks: true,
  habits: true,
  journal: true,
  notes: true,
  transactions: true,
  settings: true,
  goals: true,
  fitness: true,
  learning: true,
  books: true,
  finance: true,
  projects: true,
  qaza: true,
  aiChats: false, // Opt-in for privacy
  mediaPreferences: true,
  statistics: true,
};

export function createEmptyTombstones(): TombstoneMap {
  return {
    tasks: {},
    habits: {},
    journal: {},
    notes: {},
    transactions: {},
  };
}

export function normalizeUsername(raw: string): string {
  return String(raw || '').trim().toLowerCase();
}

export function validateUsername(
  raw: string,
  lang: 'uz' | 'en' = 'uz',
): {valid: boolean; normalized: string; error?: string} {
  const normalized = normalizeUsername(raw);
  if (normalized.length < 3) {
    return {
      valid: false,
      normalized,
      error:
        lang === 'uz'
          ? 'Foydalanuvchi nomi kamida 3 ta belgidan iborat boʻlishi kerak.'
          : 'Username must be at least 3 characters long.',
    };
  }
  if (normalized.length > 30) {
    return {
      valid: false,
      normalized,
      error:
        lang === 'uz'
          ? 'Foydalanuvchi nomi 30 ta belgidan oshmasligi kerak.'
          : 'Username must be 30 characters or fewer.',
    };
  }
  if (!USERNAME_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error:
        lang === 'uz'
          ? 'Faqat kichik lotin harflari (a-z), raqamlar (0-9) va pastki chiziq (_) ruxsat etiladi.'
          : 'Only lowercase letters (a-z), digits (0-9), and underscores (_) are allowed.',
    };
  }
  return {valid: true, normalized};
}

export function validateDisplayName(
  raw: string,
  lang: 'uz' | 'en' = 'uz',
): {valid: boolean; cleaned: string; error?: string} {
  const cleaned = String(raw || '').trim().replace(/\s+/g, ' ');
  if (cleaned.length === 0) {
    return {
      valid: false,
      cleaned,
      error: lang === 'uz' ? 'Ism kiritilishi shart.' : 'Display name is required.',
    };
  }
  if (cleaned.length > 80) {
    return {
      valid: false,
      cleaned: cleaned.slice(0, 80),
      error:
        lang === 'uz'
          ? 'Ism 80 ta belgidan oshmasligi kerak.'
          : 'Display name must be 80 characters or fewer.',
    };
  }
  return {valid: true, cleaned};
}

export function validatePhotoUrl(
  raw: string,
  lang: 'uz' | 'en' = 'uz',
): {valid: boolean; cleaned: string; error?: string} {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return {valid: true, cleaned: ''};
  if (cleaned.length > 500) {
    return {
      valid: false,
      cleaned,
      error:
        lang === 'uz'
          ? 'Rasm havolasi 500 belgidan oshmasligi kerak.'
          : 'Photo URL must be 500 characters or fewer.',
    };
  }
  if (!/^https?:\/\//i.test(cleaned)) {
    return {
      valid: false,
      cleaned,
      error:
        lang === 'uz'
          ? 'Faqat https:// yoki http:// bilan boshlanuvchi xavfsiz havolalar ruxsat etiladi.'
          : 'Only https:// or http:// URLs are allowed.',
    };
  }
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('Invalid protocol');
    }
    return {valid: true, cleaned: parsed.toString()};
  } catch {
    return {
      valid: false,
      cleaned,
      error: lang === 'uz' ? 'Havola notoʻgʻri.' : 'Invalid URL format.',
    };
  }
}

export function detectLocalDataSummary(state: AppDataState): LocalDataSummary {
  const tasksCount = state.tasks.length;
  const habitsCount = state.habits.length;
  const journalCount = state.journalEntries.length;
  const notesCount = state.brainNotes.length + state.quickCaptures.length;
  const transactionsCount = state.transactions.length;
  const workoutsCount = state.workoutLogs.length + state.workoutPlans.length + state.bodyWeights.length;
  const goalsCount = state.goals.length + state.financialGoals.length;
  const booksCount = state.books.length + state.readingSessions.length;
  const projectsCount = state.projects.length + state.projectTasks.length + state.projectMilestones.length;
  const aiConversationsCount = state.geminiAI.conversations.length;
  const qazaLogsCount = state.qaza.logs.length;
  const learningRecordsCount =
    state.englishVocab.length +
    state.arabicVocab.length +
    state.englishAcademy.completedLessonIds.length +
    state.arabicAcademy.completedLessonIds.length +
    state.ilmAcademy.completedLessonIds.length +
    state.studySessions.length;

  const totalRecords =
    tasksCount +
    habitsCount +
    journalCount +
    notesCount +
    transactionsCount +
    workoutsCount +
    goalsCount +
    booksCount +
    projectsCount +
    aiConversationsCount +
    qazaLogsCount +
    learningRecordsCount;

  return {
    tasksCount,
    habitsCount,
    journalCount,
    notesCount,
    transactionsCount,
    workoutsCount,
    goalsCount,
    booksCount,
    projectsCount,
    aiConversationsCount,
    qazaLogsCount,
    learningRecordsCount,
    totalRecords,
  };
}

function isoTime(raw?: string): number {
  if (!raw) return 0;
  const ts = Date.parse(raw);
  return Number.isFinite(ts) ? ts : 0;
}

function uniqueStrings(list: string[]): string[] {
  return Array.from(new Set(list.filter((s) => typeof s === 'string' && s.length > 0)));
}

function sanitizeKey(raw: string, prefix = 'rec'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return cleaned.length > 0 ? cleaned : `${prefix}_fallback`;
}

/**
 * Deterministic key-sorted JSON serializer (strips undefined recursively).
 * Ensures object property insertion order never triggers spurious Firestore writes.
 */
export function canonicalStringify(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value !== 'object') return JSON.stringify(value);
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (Array.isArray(value)) {
    return `[${value.filter((v) => v !== undefined).map((v) => canonicalStringify(v)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalStringify(obj[k])}`).join(',')}}`;
}

export function areJsonEqual(a: unknown, b: unknown): boolean {
  try {
    return canonicalStringify(a) === canonicalStringify(b);
  } catch {
    return false;
  }
}

export function isCloudUnchanged(
  cloudEnv: CloudDocEnvelope<unknown>,
  syncedRevisions?: Record<string, number>,
): boolean {
  if (!syncedRevisions) return false;
  const knownRev = syncedRevisions[cloudEnv.id];
  return typeof knownRev === 'number' && knownRev > 0 && cloudEnv.revision === knownRev;
}

export function isValidFinanceTxType(raw: unknown): raw is FinanceTxType {
  return raw === 'income' || raw === 'expense' || raw === 'saving' || raw === 'withdrawal';
}

export function normalizeFinanceTxType(raw: unknown): FinanceTxType {
  return isValidFinanceTxType(raw) ? raw : 'expense';
}

export function computeSyncRecordHash(value: unknown): string {
  const str = canonicalStringify(stripUndefinedDeep(value));
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${str.length}:${(h1 >>> 0).toString(36)}:${(h2 >>> 0).toString(36)}`;
}

function isLocalUnchangedAgainstCloudDeletion(
  localNormalized: unknown,
  cloudNormalizedPayload: unknown,
  docId: string,
  syncedHashes?: Record<string, string>,
): boolean {
  const baseHash = syncedHashes?.[docId];
  if (typeof baseHash === 'string' && baseHash.length > 0) {
    return computeSyncRecordHash(localNormalized) === baseHash;
  }
  if (
    cloudNormalizedPayload &&
    typeof cloudNormalizedPayload === 'object' &&
    Object.keys(cloudNormalizedPayload as Record<string, unknown>).length > 0
  ) {
    return areJsonEqual(stripUndefinedDeep(localNormalized), stripUndefinedDeep(cloudNormalizedPayload));
  }
  // Fail safe toward data preservation when neither baseline hash nor deleted snapshot exists
  return false;
}

function formatTxPreview(tx: FinanceTransaction): string {
  const sign = tx.type === 'income' ? '+' : tx.type === 'saving' ? '' : '-';
  const typeLabel =
    tx.type === 'withdrawal'
      ? 'withdrawal '
      : tx.type === 'saving'
      ? 'saving '
      : '';
  return `${typeLabel}${sign}${Number(tx.amount).toLocaleString()} · ${tx.description || tx.category}`;
}

export interface CloudDocEnvelope<T> {
  id: string;
  deleted: boolean;
  revision: number;
  updatedAtIso?: string;
  payload: T;
}

/**
 * Tasks: syncs additions/edits cleanly, respects soft-deletion tombstones for unchanged local
 * records, and raises explicit delete_vs_edit conflicts when an offline local edit collides
 * with a cloud deletion. Also protects offline completed->incomplete toggles.
 */
export function mergeTasksDomain(
  local: TaskItem[],
  cloud: CloudDocEnvelope<TaskItem>[],
  localTombstones: Record<string, string>,
  syncedRevisions?: Record<string, number>,
  syncedHashes?: Record<string, string>,
): {merged: TaskItem[]; conflicts: SyncConflict[]; mergedTombstones: Record<string, string>} {
  const conflicts: SyncConflict[] = [];
  const localMap = new Map(local.map((t) => [sanitizeKey(t.id, 'task'), t]));
  const cloudMap = new Map(cloud.map((c) => [c.id, c]));
  const allIds = new Set<string>([
    ...localMap.keys(),
    ...cloudMap.keys(),
    ...Object.keys(localTombstones),
  ]);
  const merged: TaskItem[] = [];
  const mergedTombstones: Record<string, string> = {...localTombstones};

  for (const id of allIds) {
    const l = localMap.get(id);
    const c = cloudMap.get(id);
    const localDelAt = localTombstones[id];

    if (c?.deleted) {
      if (!l) {
        mergedTombstones[id] = c.updatedAtIso || localDelAt || new Date().toISOString();
        continue;
      }
      if (localDelAt) {
        mergedTombstones[id] = c.updatedAtIso || localDelAt;
        continue;
      }
      const localNorm = {...l, id};
      const cloudNorm = c.payload && Object.keys(c.payload).length > 0 ? {...c.payload, id} : undefined;
      if (isLocalUnchangedAgainstCloudDeletion(localNorm, cloudNorm, id, syncedHashes)) {
        mergedTombstones[id] = c.updatedAtIso || new Date().toISOString();
        continue;
      }
      // Local task was edited offline while cloud deleted it: preserve local & emit explicit conflict
      merged.push(l);
      delete mergedTombstones[id];
      const deletedAt = c.updatedAtIso || '';
      conflicts.push({
        id: `conflict_del_task_${id}`,
        domain: 'tasks',
        conflictKind: 'delete_vs_edit',
        recordId: l.id,
        label: l.title || c.payload?.title || 'Task',
        localPreview: `${l.title} (${l.completed ? '✓' : '○'})`,
        cloudPreview: 'Deleted in cloud',
        localValue: l as unknown as Record<string, unknown>,
        cloudValue: {__deleted: true, id, deletedAt, payload: c.payload || {}},
        detectedAt: new Date().toISOString(),
        cloudDeletedAt: deletedAt || undefined,
      });
      continue;
    }

    if (localDelAt && !c) {
      continue;
    }

    if (localDelAt && c && !c.deleted) {
      if (isCloudUnchanged(c, syncedRevisions) || isoTime(localDelAt) >= isoTime(c.updatedAtIso)) {
        continue;
      }
      // Cloud was edited strictly after local deletion: keep local tombstone pending & emit explicit conflict
      mergedTombstones[id] = localDelAt;
      conflicts.push({
        id: `conflict_ldel_task_${id}`,
        domain: 'tasks',
        conflictKind: 'local_delete_vs_cloud_edit',
        recordId: c.payload.id || id,
        label: c.payload.title || 'Task',
        localPreview: 'Deleted locally',
        cloudPreview: `${c.payload.title} (${c.payload.completed ? '✓' : '○'})`,
        localValue: {__deleted: true, id, deletedAt: localDelAt},
        cloudValue: c.payload as unknown as Record<string, unknown>,
        detectedAt: new Date().toISOString(),
        localDeletedAt: localDelAt,
      });
      continue;
    }

    if (l && !c) {
      merged.push(l);
      continue;
    }
    if (!l && c && !c.deleted) {
      merged.push(c.payload);
      continue;
    }
    if (l && c && !c.deleted) {
      const sameCore =
        l.title === c.payload.title &&
        l.completed === c.payload.completed &&
        l.date === c.payload.date &&
        (l.time || '') === (c.payload.time || '') &&
        l.priority === c.payload.priority &&
        l.category === c.payload.category &&
        (l.notes || '') === (c.payload.notes || '');
      if (sameCore) {
        merged.push(l);
        continue;
      }
      // If cloud revision has not moved since our last confirmed sync, this is a pure local edit
      if (isCloudUnchanged(c, syncedRevisions)) {
        merged.push(l);
        continue;
      }
      const lTime = isoTime(l.completedAt || l.createdAt);
      const cTime = isoTime(c.updatedAtIso || c.payload.completedAt || c.payload.createdAt);
      // If task completion toggled offline (especially completed -> incomplete where completedAt is cleared)
      // while cloud also moved, preserve local state and surface explicit conflict instead of silently overwriting.
      if (l.title === c.payload.title && l.completed !== c.payload.completed) {
        const localEditedSinceSync =
          typeof syncedHashes?.[id] === 'string' &&
          computeSyncRecordHash({...l, id}) !== syncedHashes[id];
        if (localEditedSinceSync || (!l.completed && c.payload.completed)) {
          merged.push(l);
          conflicts.push({
            id: `conflict_task_${id}`,
            domain: 'tasks',
            conflictKind: 'edit_vs_edit',
            recordId: l.id,
            label: l.title || c.payload.title,
            localPreview: `${l.title} (${l.completed ? '✓' : '○'})`,
            cloudPreview: `${c.payload.title} (${c.payload.completed ? '✓' : '○'})`,
            localValue: l as unknown as Record<string, unknown>,
            cloudValue: c.payload as unknown as Record<string, unknown>,
            detectedAt: new Date().toISOString(),
          });
        } else {
          merged.push(lTime >= cTime ? l : c.payload);
        }
      } else {
        // Non-trivial divergent edits: keep newer provisionally AND surface conflict
        merged.push(lTime >= cTime ? l : c.payload);
        conflicts.push({
          id: `conflict_task_${id}`,
          domain: 'tasks',
          conflictKind: 'edit_vs_edit',
          recordId: l.id,
          label: l.title || c.payload.title,
          localPreview: `${l.title} (${l.completed ? '✓' : '○'})`,
          cloudPreview: `${c.payload.title} (${c.payload.completed ? '✓' : '○'})`,
          localValue: l as unknown as Record<string, unknown>,
          cloudValue: c.payload as unknown as Record<string, unknown>,
          detectedAt: new Date().toISOString(),
        });
      }
    }
  }

  return {merged, conflicts, mergedTombstones};
}

/**
 * Habits: NEVER loses historical completion dates — takes the sorted union of completedDates,
 * respects soft-deletion tombstones for unchanged records, and surfaces explicit delete_vs_edit
 * conflicts when a habit is edited offline while deleted in cloud.
 */
export function mergeHabitsDomain(
  local: HabitItem[],
  cloud: CloudDocEnvelope<HabitItem>[],
  localTombstones: Record<string, string>,
  syncedRevisions?: Record<string, number>,
  syncedHashes?: Record<string, string>,
): {merged: HabitItem[]; conflicts: SyncConflict[]; mergedTombstones: Record<string, string>} {
  const conflicts: SyncConflict[] = [];
  const localMap = new Map(local.map((h) => [sanitizeKey(h.id, 'habit'), h]));
  const cloudMap = new Map(cloud.map((c) => [c.id, c]));
  const allIds = new Set<string>([
    ...localMap.keys(),
    ...cloudMap.keys(),
    ...Object.keys(localTombstones),
  ]);
  const merged: HabitItem[] = [];
  const mergedTombstones: Record<string, string> = {...localTombstones};

  for (const id of allIds) {
    const l = localMap.get(id);
    const c = cloudMap.get(id);
    const localDelAt = localTombstones[id];

    if (c?.deleted) {
      if (!l) {
        mergedTombstones[id] = c.updatedAtIso || localDelAt || new Date().toISOString();
        continue;
      }
      if (localDelAt) {
        mergedTombstones[id] = c.updatedAtIso || localDelAt;
        continue;
      }
      const normalizedDates = Array.isArray(l.completedDates) ? l.completedDates.slice(-1900) : [];
      const localNorm = {...l, id, completedDates: normalizedDates};
      const cloudDates = Array.isArray(c.payload?.completedDates) ? c.payload.completedDates.slice(-1900) : [];
      const cloudNorm =
        c.payload && Object.keys(c.payload).length > 0
          ? {...c.payload, id, completedDates: cloudDates}
          : undefined;
      if (isLocalUnchangedAgainstCloudDeletion(localNorm, cloudNorm, id, syncedHashes)) {
        mergedTombstones[id] = c.updatedAtIso || new Date().toISOString();
        continue;
      }
      // Local habit edited offline while cloud deleted it: preserve local & emit conflict
      merged.push(l);
      delete mergedTombstones[id];
      const deletedAt = c.updatedAtIso || '';
      conflicts.push({
        id: `conflict_del_habit_${id}`,
        domain: 'habits',
        conflictKind: 'delete_vs_edit',
        recordId: l.id,
        label: l.title || c.payload?.title || 'Habit',
        localPreview: `${l.title} (${l.completedDates.length} days)`,
        cloudPreview: 'Deleted in cloud',
        localValue: l as unknown as Record<string, unknown>,
        cloudValue: {__deleted: true, id, deletedAt, payload: c.payload || {}},
        detectedAt: new Date().toISOString(),
        cloudDeletedAt: deletedAt || undefined,
      });
      continue;
    }
    if (localDelAt && !c) {
      continue;
    }
    if (localDelAt && c && !c.deleted) {
      if (isCloudUnchanged(c, syncedRevisions) || isoTime(localDelAt) >= isoTime(c.updatedAtIso)) {
        continue;
      }
      // Cloud was edited strictly after local deletion: keep local tombstone pending & emit explicit conflict
      mergedTombstones[id] = localDelAt;
      conflicts.push({
        id: `conflict_ldel_habit_${id}`,
        domain: 'habits',
        conflictKind: 'local_delete_vs_cloud_edit',
        recordId: c.payload.id || id,
        label: c.payload.title || 'Habit',
        localPreview: 'Deleted locally',
        cloudPreview: `${c.payload.title} (${(c.payload.completedDates || []).length} days)`,
        localValue: {__deleted: true, id, deletedAt: localDelAt},
        cloudValue: c.payload as unknown as Record<string, unknown>,
        detectedAt: new Date().toISOString(),
        localDeletedAt: localDelAt,
      });
      continue;
    }
    if (l && !c) {
      merged.push(l);
      continue;
    }
    if (!l && c && !c.deleted) {
      merged.push(c.payload);
      continue;
    }
    if (l && c && !c.deleted) {
      const unionDates = uniqueStrings([...(l.completedDates || []), ...(c.payload.completedDates || [])]).sort();
      merged.push({
        ...c.payload,
        ...l,
        completedDates: unionDates,
      });
    }
  }
  return {merged, conflicts, mergedTombstones};
}

/**
 * Journal: NEVER silently overwrites divergent private prose or discards offline edits on cloud deletion.
 * Emits explicit conflicts for user choice.
 */
export function mergeJournalDomain(
  local: JournalEntry[],
  cloud: CloudDocEnvelope<JournalEntry>[],
  localTombstones: Record<string, string>,
  syncedRevisions?: Record<string, number>,
  syncedHashes?: Record<string, string>,
): {merged: JournalEntry[]; conflicts: SyncConflict[]; mergedTombstones: Record<string, string>} {
  const conflicts: SyncConflict[] = [];
  const localMap = new Map(local.map((j) => [sanitizeKey(j.id, 'journal'), j]));
  const cloudMap = new Map(cloud.map((c) => [c.id, c]));
  const allIds = new Set<string>([
    ...localMap.keys(),
    ...cloudMap.keys(),
    ...Object.keys(localTombstones),
  ]);
  const merged: JournalEntry[] = [];
  const mergedTombstones: Record<string, string> = {...localTombstones};

  for (const id of allIds) {
    const l = localMap.get(id);
    const c = cloudMap.get(id);
    const localDelAt = localTombstones[id];

    if (c?.deleted) {
      if (!l) {
        mergedTombstones[id] = c.updatedAtIso || localDelAt || new Date().toISOString();
        continue;
      }
      if (localDelAt) {
        mergedTombstones[id] = c.updatedAtIso || localDelAt;
        continue;
      }
      const localNorm = {...l, id};
      const cloudNorm = c.payload && Object.keys(c.payload).length > 0 ? {...c.payload, id} : undefined;
      if (isLocalUnchangedAgainstCloudDeletion(localNorm, cloudNorm, id, syncedHashes)) {
        mergedTombstones[id] = c.updatedAtIso || new Date().toISOString();
        continue;
      }
      merged.push(l);
      delete mergedTombstones[id];
      const deletedAt = c.updatedAtIso || '';
      conflicts.push({
        id: `conflict_del_journal_${id}`,
        domain: 'journal',
        conflictKind: 'delete_vs_edit',
        recordId: l.id,
        label: `Kundalik — ${l.date}`,
        localPreview: (l.freeNote || l.accomplished || l.learned || '').slice(0, 140),
        cloudPreview: 'Deleted in cloud',
        localValue: l as unknown as Record<string, unknown>,
        cloudValue: {__deleted: true, id, deletedAt, payload: c.payload || {}},
        detectedAt: new Date().toISOString(),
        cloudDeletedAt: deletedAt || undefined,
      });
      continue;
    }
    if (localDelAt && !c) continue;
    if (localDelAt && c && !c.deleted) {
      if (isCloudUnchanged(c, syncedRevisions) || isoTime(localDelAt) >= isoTime(c.updatedAtIso)) {
        continue;
      }
      // Cloud was edited strictly after local deletion: keep local tombstone pending & emit explicit conflict
      mergedTombstones[id] = localDelAt;
      conflicts.push({
        id: `conflict_ldel_journal_${id}`,
        domain: 'journal',
        conflictKind: 'local_delete_vs_cloud_edit',
        recordId: c.payload.id || id,
        label: `Kundalik — ${c.payload.date}`,
        localPreview: 'Deleted locally',
        cloudPreview: (c.payload.freeNote || c.payload.accomplished || c.payload.learned || '').slice(0, 140),
        localValue: {__deleted: true, id, deletedAt: localDelAt},
        cloudValue: c.payload as unknown as Record<string, unknown>,
        detectedAt: new Date().toISOString(),
        localDeletedAt: localDelAt,
      });
      continue;
    }
    if (l && !c) {
      merged.push(l);
      continue;
    }
    if (!l && c && !c.deleted) {
      merged.push(c.payload);
      continue;
    }
    if (l && c && !c.deleted) {
      const lSerialized = canonicalStringify({
        accomplished: l.accomplished,
        failedToComplete: l.failedToComplete,
        learned: l.learned,
        improveTomorrow: l.improveTomorrow,
        difficulties: l.difficulties,
        freeNote: l.freeNote,
        mood: l.mood,
      });
      const cSerialized = canonicalStringify({
        accomplished: c.payload.accomplished,
        failedToComplete: c.payload.failedToComplete,
        learned: c.payload.learned,
        improveTomorrow: c.payload.improveTomorrow,
        difficulties: c.payload.difficulties,
        freeNote: c.payload.freeNote,
        mood: c.payload.mood,
      });
      // Keep local text safely in place while surfacing conflict for explicit resolution
      merged.push(l);
      if (lSerialized !== cSerialized && !isCloudUnchanged(c, syncedRevisions)) {
        conflicts.push({
          id: `conflict_journal_${id}`,
          domain: 'journal',
          conflictKind: 'edit_vs_edit',
          recordId: l.id,
          label: `Kundalik — ${l.date}`,
          localPreview: (l.freeNote || l.accomplished || l.learned || '').slice(0, 140),
          cloudPreview: (c.payload.freeNote || c.payload.accomplished || c.payload.learned || '').slice(0, 140),
          localValue: l as unknown as Record<string, unknown>,
          cloudValue: c.payload as unknown as Record<string, unknown>,
          detectedAt: new Date().toISOString(),
        });
      }
    }
  }
  return {merged, conflicts, mergedTombstones};
}

/**
 * Finance Transactions: Prevents silent overwrite of ledger records and preserves offline edits
 * when a cloud record is deleted, emitting an explicit delete_vs_edit conflict.
 */
export function mergeTransactionsDomain(
  local: FinanceTransaction[],
  cloud: CloudDocEnvelope<FinanceTransaction>[],
  localTombstones: Record<string, string>,
  syncedRevisions?: Record<string, number>,
  syncedHashes?: Record<string, string>,
): {merged: FinanceTransaction[]; conflicts: SyncConflict[]; mergedTombstones: Record<string, string>} {
  const conflicts: SyncConflict[] = [];
  const localMap = new Map(local.map((t) => [sanitizeKey(t.id, 'tx'), t]));
  const cloudMap = new Map(cloud.map((c) => [c.id, c]));
  const allIds = new Set<string>([
    ...localMap.keys(),
    ...cloudMap.keys(),
    ...Object.keys(localTombstones),
  ]);
  const merged: FinanceTransaction[] = [];
  const mergedTombstones: Record<string, string> = {...localTombstones};

  for (const id of allIds) {
    const l = localMap.get(id);
    const c = cloudMap.get(id);
    const localDelAt = localTombstones[id];

    if (c?.deleted) {
      if (!l) {
        mergedTombstones[id] = c.updatedAtIso || localDelAt || new Date().toISOString();
        continue;
      }
      if (localDelAt) {
        mergedTombstones[id] = c.updatedAtIso || localDelAt;
        continue;
      }
      const localNorm = {...l, id};
      const cloudNorm = c.payload && Object.keys(c.payload).length > 0 ? {...c.payload, id} : undefined;
      if (isLocalUnchangedAgainstCloudDeletion(localNorm, cloudNorm, id, syncedHashes)) {
        mergedTombstones[id] = c.updatedAtIso || new Date().toISOString();
        continue;
      }
      merged.push(l);
      delete mergedTombstones[id];
      const deletedAt = c.updatedAtIso || '';
      conflicts.push({
        id: `conflict_del_tx_${id}`,
        domain: 'transactions',
        conflictKind: 'delete_vs_edit',
        recordId: l.id,
        label: `${l.category} (${l.date})`,
        localPreview: formatTxPreview(l),
        cloudPreview: 'Deleted in cloud',
        localValue: l as unknown as Record<string, unknown>,
        cloudValue: {__deleted: true, id, deletedAt, payload: c.payload || {}},
        detectedAt: new Date().toISOString(),
        cloudDeletedAt: deletedAt || undefined,
      });
      continue;
    }
    if (localDelAt && !c) continue;
    if (localDelAt && c && !c.deleted) {
      if (isCloudUnchanged(c, syncedRevisions) || isoTime(localDelAt) >= isoTime(c.updatedAtIso)) {
        continue;
      }
      // Cloud was edited strictly after local deletion: keep local tombstone pending & emit explicit conflict
      mergedTombstones[id] = localDelAt;
      conflicts.push({
        id: `conflict_ldel_tx_${id}`,
        domain: 'transactions',
        conflictKind: 'local_delete_vs_cloud_edit',
        recordId: c.payload.id || id,
        label: `${c.payload.category} (${c.payload.date})`,
        localPreview: 'Deleted locally',
        cloudPreview: formatTxPreview(c.payload),
        localValue: {__deleted: true, id, deletedAt: localDelAt},
        cloudValue: c.payload as unknown as Record<string, unknown>,
        detectedAt: new Date().toISOString(),
        localDeletedAt: localDelAt,
      });
      continue;
    }
    if (l && !c) {
      merged.push(l);
      continue;
    }
    if (!l && c && !c.deleted) {
      merged.push(c.payload);
      continue;
    }
    if (l && c && !c.deleted) {
      const matches =
        l.amount === c.payload.amount &&
        l.type === c.payload.type &&
        l.date === c.payload.date &&
        l.category === c.payload.category &&
        (l.description || '') === (c.payload.description || '');
      merged.push(l);
      if (!matches && !isCloudUnchanged(c, syncedRevisions)) {
        conflicts.push({
          id: `conflict_tx_${id}`,
          domain: 'transactions',
          conflictKind: 'edit_vs_edit',
          recordId: l.id,
          label: `${l.category} (${l.date})`,
          localPreview: formatTxPreview(l),
          cloudPreview: formatTxPreview(c.payload),
          localValue: l as unknown as Record<string, unknown>,
          cloudValue: c.payload as unknown as Record<string, unknown>,
          detectedAt: new Date().toISOString(),
        });
      }
    }
  }
  return {merged, conflicts, mergedTombstones};
}

/**
 * Notes (Second Brain + Quick Captures):
 * - Preserves local edits when cloud revision has not changed since last confirmed sync.
 * - Surfaces explicit conflicts when both sides diverge on either brain notes or quick captures.
 * - Surfaces explicit delete_vs_edit conflicts when an offline edit collides with a cloud deletion.
 */
export function mergeNotesDomain(
  localBrain: BrainNote[],
  localQuick: QuickCaptureItem[],
  cloud: CloudDocEnvelope<{kind: 'brain'; item: BrainNote} | {kind: 'quick'; item: QuickCaptureItem}>[],
  localTombstones: Record<string, string>,
  syncedRevisions?: Record<string, number>,
  syncedHashes?: Record<string, string>,
): {
  brainNotes: BrainNote[];
  quickCaptures: QuickCaptureItem[];
  conflicts: SyncConflict[];
  mergedTombstones: Record<string, string>;
} {
  const conflicts: SyncConflict[] = [];
  const mergedTombstones: Record<string, string> = {...localTombstones};
  const brainMap = new Map(localBrain.map((n) => [sanitizeKey(n.id, 'note'), n]));
  const quickMap = new Map(localQuick.map((q) => [sanitizeKey(q.id, 'note'), q]));

  for (const c of cloud) {
    const localBrainItem = brainMap.get(c.id);
    const localQuickItem = quickMap.get(c.id);
    const localDelAt = localTombstones[c.id];

    if (c.deleted) {
      if (!localBrainItem && !localQuickItem) {
        mergedTombstones[c.id] = c.updatedAtIso || localDelAt || new Date().toISOString();
        continue;
      }
      if (localDelAt) {
        brainMap.delete(c.id);
        quickMap.delete(c.id);
        mergedTombstones[c.id] = c.updatedAtIso || localDelAt;
        continue;
      }
      const kind = localBrainItem ? 'brain' : 'quick';
      const localItem = localBrainItem ?? localQuickItem!;
      const localNorm = {kind, item: {...localItem, id: c.id}};
      const cloudNorm =
        c.payload && c.payload.item && Object.keys(c.payload.item).length > 0
          ? {kind: c.payload.kind === 'quick' ? 'quick' : 'brain', item: {...c.payload.item, id: c.id}}
          : undefined;

      if (isLocalUnchangedAgainstCloudDeletion(localNorm, cloudNorm, c.id, syncedHashes)) {
        brainMap.delete(c.id);
        quickMap.delete(c.id);
        mergedTombstones[c.id] = c.updatedAtIso || new Date().toISOString();
      } else {
        // Offline local edit collides with cloud deletion: keep local & emit explicit conflict
        delete mergedTombstones[c.id];
        const deletedAt = c.updatedAtIso || '';
        conflicts.push({
          id: kind === 'quick' ? `conflict_del_quick_${c.id}` : `conflict_del_note_${c.id}`,
          domain: 'notes',
          conflictKind: 'delete_vs_edit',
          recordId: localItem.id,
          label: localItem.title || c.payload?.item?.title || (kind === 'quick' ? 'Tezkor eslatma' : 'Eslatma'),
          localPreview: (localItem.content || localItem.title || '').slice(0, 120),
          cloudPreview: 'Deleted in cloud',
          localValue: {kind, item: localItem},
          cloudValue: {__deleted: true, kind, id: c.id, deletedAt, payload: c.payload || {}},
          detectedAt: new Date().toISOString(),
          cloudDeletedAt: deletedAt || undefined,
        });
      }
      continue;
    }

    if (localDelAt) {
      if (isCloudUnchanged(c, syncedRevisions) || isoTime(localDelAt) >= isoTime(c.updatedAtIso)) {
        brainMap.delete(c.id);
        quickMap.delete(c.id);
        continue;
      }
      // Cloud was edited strictly after local deletion: keep local tombstone pending & emit explicit conflict
      brainMap.delete(c.id);
      quickMap.delete(c.id);
      mergedTombstones[c.id] = localDelAt;
      const kind = c.payload.kind === 'quick' ? 'quick' : 'brain';
      const cloudItem = c.payload.item;
      conflicts.push({
        id: kind === 'quick' ? `conflict_ldel_quick_${c.id}` : `conflict_ldel_note_${c.id}`,
        domain: 'notes',
        conflictKind: 'local_delete_vs_cloud_edit',
        recordId: cloudItem?.id || c.id,
        label: cloudItem?.title || (kind === 'quick' ? 'Tezkor eslatma' : 'Eslatma'),
        localPreview: 'Deleted locally',
        cloudPreview: (cloudItem?.content || cloudItem?.title || '').slice(0, 120),
        localValue: {__deleted: true, kind, id: c.id, deletedAt: localDelAt},
        cloudValue: c.payload as unknown as Record<string, unknown>,
        detectedAt: new Date().toISOString(),
        localDeletedAt: localDelAt,
      });
      continue;
    }

    if (c.payload.kind === 'brain') {
      const l = brainMap.get(c.id);
      if (!l) {
        brainMap.set(c.id, c.payload.item);
      } else {
        const samePayload = areJsonEqual(
          {...l, id: c.id},
          {...c.payload.item, id: c.id},
        );
        if (!samePayload && !isCloudUnchanged(c, syncedRevisions)) {
          conflicts.push({
            id: `conflict_note_${c.id}`,
            domain: 'notes',
            conflictKind: 'edit_vs_edit',
            recordId: l.id,
            label: l.title || c.payload.item.title || 'Eslatma',
            localPreview: (l.content || '').slice(0, 120),
            cloudPreview: (c.payload.item.content || '').slice(0, 120),
            localValue: {kind: 'brain', item: l},
            cloudValue: c.payload as unknown as Record<string, unknown>,
            detectedAt: new Date().toISOString(),
          });
        }
      }
    } else if (c.payload.kind === 'quick') {
      const l = quickMap.get(c.id);
      if (!l) {
        quickMap.set(c.id, c.payload.item);
      } else {
        const samePayload = areJsonEqual(
          {...l, id: c.id},
          {...c.payload.item, id: c.id},
        );
        if (!samePayload && !isCloudUnchanged(c, syncedRevisions)) {
          conflicts.push({
            id: `conflict_quick_${c.id}`,
            domain: 'notes',
            conflictKind: 'edit_vs_edit',
            recordId: l.id,
            label: l.title || c.payload.item.title || 'Tezkor eslatma',
            localPreview: (l.content || l.title || '').slice(0, 120),
            cloudPreview: (c.payload.item.content || c.payload.item.title || '').slice(0, 120),
            localValue: {kind: 'quick', item: l},
            cloudValue: c.payload as unknown as Record<string, unknown>,
            detectedAt: new Date().toISOString(),
          });
        }
      }
    }
  }

  // Ensure locally tombstoned items missing from cloud are never retained locally
  const cloudIds = new Set(cloud.map((c) => c.id));
  for (const delId of Object.keys(mergedTombstones)) {
    if (!cloudIds.has(delId)) {
      brainMap.delete(delId);
      quickMap.delete(delId);
    }
  }

  return {
    brainNotes: Array.from(brainMap.values()),
    quickCaptures: Array.from(quickMap.values()),
    conflicts,
    mergedTombstones,
  };
}

function unionById<T extends {id: string}>(a: T[], b: T[], preferNewer = true): T[] {
  const map = new Map<string, T>();
  for (const item of a) {
    if (item && item.id) map.set(item.id, item);
  }
  for (const item of b) {
    if (!item || !item.id) continue;
    const prev = map.get(item.id);
    if (!prev) {
      map.set(item.id, item);
    } else if (preferNewer) {
      const prevTs = isoTime((prev as {updatedAt?: string; createdAt?: string}).updatedAt || (prev as {createdAt?: string}).createdAt);
      const nextTs = isoTime((item as {updatedAt?: string; createdAt?: string}).updatedAt || (item as {createdAt?: string}).createdAt);
      if (nextTs >= prevTs) map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

/**
 * Fitness: preserves full workout history, body weights, meals, and water logs by ID union.
 */
export function mergeFitnessDomain(
  local: Pick<AppDataState, 'workoutPlans' | 'workoutLogs' | 'bodyWeights' | 'meals' | 'waterLogs' | 'fitness'>,
  cloud: Partial<Pick<AppDataState, 'workoutPlans' | 'workoutLogs' | 'bodyWeights' | 'meals' | 'waterLogs' | 'fitness'>>,
) {
  return {
    workoutPlans: unionById(local.workoutPlans, cloud.workoutPlans || []),
    workoutLogs: unionById(local.workoutLogs, cloud.workoutLogs || []),
    bodyWeights: unionById(local.bodyWeights, cloud.bodyWeights || []),
    meals: unionById(local.meals, cloud.meals || []),
    waterLogs: (() => {
      const map = new Map<string, AppDataState['waterLogs'][number]>();
      for (const w of local.waterLogs) map.set(w.date, w);
      for (const w of cloud.waterLogs || []) {
        const prev = map.get(w.date);
        if (!prev || w.ml > prev.ml) map.set(w.date, w);
      }
      return Array.from(map.values());
    })(),
    fitness: {
      ...local.fitness,
      restDays: local.fitness.restDays.length > 0 ? local.fitness.restDays : cloud.fitness?.restDays || local.fitness.restDays,
      savedMeals: unionById(local.fitness.savedMeals, cloud.fitness?.savedMeals || []),
      waterEntries: unionById(local.fitness.waterEntries, cloud.fitness?.waterEntries || []),
      recoveryLogs: unionById(local.fitness.recoveryLogs, cloud.fitness?.recoveryLogs || []),
      settings: {
        ...local.fitness.settings,
        ...(cloud.fitness?.settings &&
        isoTime(cloud.fitness.settings.updatedAt) > isoTime(local.fitness.settings.updatedAt)
          ? cloud.fitness.settings
          : {}),
      },
    },
  };
}

/**
 * Learning (English + Arabic + ILM Academies): unions completed lessons/missions/badges/vocabulary
 * and takes Math.max for XP, totalStudyMin, and streakDays so progress is never lost.
 */
export function mergeLearningDomain(
  local: Pick<
    AppDataState,
    | 'englishVocab'
    | 'englishGrammar'
    | 'englishPractice'
    | 'arabicLearnedLetters'
    | 'arabicVocab'
    | 'arabicLogs'
    | 'generalTopics'
    | 'studySessions'
    | 'englishAcademy'
    | 'arabicAcademy'
    | 'ilmAcademy'
  >,
  cloud: Partial<
    Pick<
      AppDataState,
      | 'englishVocab'
      | 'englishGrammar'
      | 'englishPractice'
      | 'arabicLearnedLetters'
      | 'arabicVocab'
      | 'arabicLogs'
      | 'generalTopics'
      | 'studySessions'
      | 'englishAcademy'
      | 'arabicAcademy'
      | 'ilmAcademy'
    >
  >,
) {
  const cEa = cloud.englishAcademy;
  const cAr = cloud.arabicAcademy;
  const cIlm = cloud.ilmAcademy;

  return {
    englishVocab: unionById(local.englishVocab, cloud.englishVocab || []),
    englishGrammar: unionById(local.englishGrammar, cloud.englishGrammar || []),
    englishPractice: unionById(local.englishPractice, cloud.englishPractice || []),
    arabicLearnedLetters: uniqueStrings([
      ...local.arabicLearnedLetters,
      ...(cloud.arabicLearnedLetters || []),
    ]),
    arabicVocab: unionById(local.arabicVocab, cloud.arabicVocab || []),
    arabicLogs: unionById(local.arabicLogs, cloud.arabicLogs || []),
    generalTopics: unionById(local.generalTopics, cloud.generalTopics || []),
    studySessions: unionById(local.studySessions, cloud.studySessions || []),
    englishAcademy: cEa
      ? {
          ...local.englishAcademy,
          xp: Math.max(local.englishAcademy.xp, cEa.xp || 0),
          streakDays: Math.max(local.englishAcademy.streakDays, cEa.streakDays || 0),
          placementCompleted: Boolean(local.englishAcademy.placementCompleted || cEa.placementCompleted),
          completedMissionIds: uniqueStrings([
            ...local.englishAcademy.completedMissionIds,
            ...(cEa.completedMissionIds || []),
          ]),
          completedLessonIds: uniqueStrings([
            ...local.englishAcademy.completedLessonIds,
            ...(cEa.completedLessonIds || []),
          ]),
          unlockedBadges: uniqueStrings([
            ...local.englishAcademy.unlockedBadges,
            ...(cEa.unlockedBadges || []),
          ]),
          speakingSessions: unionById(local.englishAcademy.speakingSessions, cEa.speakingSessions || []),
          writingDrafts: unionById(local.englishAcademy.writingDrafts, cEa.writingDrafts || []),
          listeningAttempts: unionById(local.englishAcademy.listeningAttempts, cEa.listeningAttempts || []),
          readingAttempts: unionById(local.englishAcademy.readingAttempts, cEa.readingAttempts || []),
          shadowingSessions: unionById(local.englishAcademy.shadowingSessions, cEa.shadowingSessions || []),
          vocabMeta: {...(cEa.vocabMeta || {}), ...local.englishAcademy.vocabMeta},
        }
      : local.englishAcademy,
    arabicAcademy: cAr
      ? {
          ...local.arabicAcademy,
          xp: Math.max(local.arabicAcademy.xp, cAr.xp || 0),
          streakDays: Math.max(local.arabicAcademy.streakDays, cAr.streakDays || 0),
          totalStudyMin: Math.max(local.arabicAcademy.totalStudyMin, cAr.totalStudyMin || 0),
          placementCompleted: Boolean(local.arabicAcademy.placementCompleted || cAr.placementCompleted),
          completedRuleIds: uniqueStrings([...local.arabicAcademy.completedRuleIds, ...(cAr.completedRuleIds || [])]),
          completedGrammarIds: uniqueStrings([...local.arabicAcademy.completedGrammarIds, ...(cAr.completedGrammarIds || [])]),
          completedLessonIds: uniqueStrings([...local.arabicAcademy.completedLessonIds, ...(cAr.completedLessonIds || [])]),
          completedReadingIds: uniqueStrings([...local.arabicAcademy.completedReadingIds, ...(cAr.completedReadingIds || [])]),
          bookmarkedReadingIds: uniqueStrings([...local.arabicAcademy.bookmarkedReadingIds, ...(cAr.bookmarkedReadingIds || [])]),
          completedListeningIds: uniqueStrings([...local.arabicAcademy.completedListeningIds, ...(cAr.completedListeningIds || [])]),
          achievements: uniqueStrings([...local.arabicAcademy.achievements, ...(cAr.achievements || [])]),
          vocabCollections: uniqueStrings([...local.arabicAcademy.vocabCollections, ...(cAr.vocabCollections || [])]),
          readingHighlights: unionById(local.arabicAcademy.readingHighlights, cAr.readingHighlights || []),
          speakingRecords: unionById(local.arabicAcademy.speakingRecords, cAr.speakingRecords || []),
          writingSubmissions: unionById(local.arabicAcademy.writingSubmissions, cAr.writingSubmissions || []),
          exerciseAttempts: unionById(local.arabicAcademy.exerciseAttempts, cAr.exerciseAttempts || []),
          assessmentResults: unionById(local.arabicAcademy.assessmentResults, cAr.assessmentResults || []),
          certificates: unionById(local.arabicAcademy.certificates, cAr.certificates || []),
          vocabMeta: {...(cAr.vocabMeta || {}), ...local.arabicAcademy.vocabMeta},
          personalNotes: {...(cAr.personalNotes || {}), ...local.arabicAcademy.personalNotes},
          dailyActivity: {...(cAr.dailyActivity || {}), ...local.arabicAcademy.dailyActivity},
        }
      : local.arabicAcademy,
    ilmAcademy: cIlm
      ? {
          ...local.ilmAcademy,
          xp: Math.max(local.ilmAcademy.xp, cIlm.xp || 0),
          streakDays: Math.max(local.ilmAcademy.streakDays, cIlm.streakDays || 0),
          totalStudyMin: Math.max(local.ilmAcademy.totalStudyMin, cIlm.totalStudyMin || 0),
          courses: unionById(local.ilmAcademy.courses, cIlm.courses || []),
          exercises: unionById(local.ilmAcademy.exercises, cIlm.exercises || []),
          completedLessonIds: uniqueStrings([
            ...local.ilmAcademy.completedLessonIds,
            ...(cIlm.completedLessonIds || []),
          ]),
          exerciseAttempts: unionById(local.ilmAcademy.exerciseAttempts, cIlm.exerciseAttempts || []),
          assessmentResults: unionById(local.ilmAcademy.assessmentResults, cIlm.assessmentResults || []),
          learningPaths: unionById(local.ilmAcademy.learningPaths, cIlm.learningPaths || []),
          srsCards: unionById(local.ilmAcademy.srsCards, cIlm.srsCards || []),
          lessonNotes: unionById(local.ilmAcademy.lessonNotes, cIlm.lessonNotes || []),
          bookmarkedResourceIds: uniqueStrings([
            ...local.ilmAcademy.bookmarkedResourceIds,
            ...(cIlm.bookmarkedResourceIds || []),
          ]),
          achievements: uniqueStrings([...local.ilmAcademy.achievements, ...(cIlm.achievements || [])]),
          dailyActivity: {...(cIlm.dailyActivity || {}), ...local.ilmAcademy.dailyActivity},
        }
      : local.ilmAcademy,
  };
}

/**
 * Strips undefined values recursively because Firestore rejects `undefined`.
 */
export function stripUndefinedDeep<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value
      .filter((v) => v !== undefined)
      .map((v) => stripUndefinedDeep(v)) as unknown as T;
  }
  if (typeof value === 'object' && !(value instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

/**
 * Builds compact, binary-free module payloads strictly excluding media/file blobs.
 */
export function buildModulePayload(state: AppDataState, key: SyncModuleKey): Record<string, unknown> {
  switch (key) {
    case 'settings': {
      // Never sync device lockPinHash across cloud devices automatically
      const {lockPinHash: _pin, ...safeSettings} = state.settings;
      return stripUndefinedDeep({
        settings: safeSettings,
        dashboardPrefs: state.dashboardPrefs,
        timeCategories: state.timeCategories,
      });
    }
    case 'goals':
      return stripUndefinedDeep({
        goals: state.goals,
        financialGoals: state.financialGoals,
        decisions: state.decisions,
      });
    case 'fitness':
      return stripUndefinedDeep({
        workoutPlans: state.workoutPlans.slice(0, 100),
        workoutLogs: state.workoutLogs.slice(-300),
        bodyWeights: state.bodyWeights.slice(-365),
        meals: state.meals.slice(-300),
        waterLogs: state.waterLogs.slice(-365),
        fitness: {
          restDays: state.fitness.restDays,
          savedMeals: state.fitness.savedMeals.slice(0, 100),
          waterEntries: state.fitness.waterEntries.slice(-200),
          recoveryLogs: state.fitness.recoveryLogs.slice(-200),
          settings: state.fitness.settings,
        },
      });
    case 'learning':
      return stripUndefinedDeep({
        englishVocab: state.englishVocab.slice(0, 500),
        englishGrammar: state.englishGrammar.slice(0, 200),
        englishPractice: state.englishPractice.slice(-300),
        arabicLearnedLetters: state.arabicLearnedLetters,
        arabicVocab: state.arabicVocab.slice(0, 500),
        arabicLogs: state.arabicLogs.slice(-300),
        generalTopics: state.generalTopics.slice(0, 200),
        studySessions: state.studySessions.slice(-300),
        englishAcademy: state.englishAcademy,
        arabicAcademy: state.arabicAcademy,
        ilmAcademy: state.ilmAcademy,
      });
    case 'books':
      return stripUndefinedDeep({
        // Exclude raw binary file references and base64 cover blobs — only metadata & progress
        books: state.books.map(({importedFileId: _file, coverDataUrl: _cover, ...rest}) => rest),
        readingSessions: state.readingSessions.slice(-300),
        readingGoals: state.readingGoals,
        library: {
          collections: state.library.collections,
          bookmarks: state.library.bookmarks.slice(-300),
          highlights: state.library.highlights.slice(-300),
          bookNotes: state.library.bookNotes.slice(-300),
          listeningSessions: state.library.listeningSessions.slice(-200),
          readerPrefs: state.library.readerPrefs,
          recommendationPrefs: state.library.recommendationPrefs,
          lastReadBookId: state.library.lastReadBookId,
          lastListenedBookId: state.library.lastListenedBookId,
        },
      });
    case 'finance':
      return stripUndefinedDeep({
        assets: state.assets,
        financialGoals: state.financialGoals,
        workSkillLogs: state.workSkillLogs.slice(-300),
      });
    case 'projects':
      return stripUndefinedDeep({
        projects: state.projects,
        projectTasks: state.projectTasks,
        projectMilestones: state.projectMilestones,
        projectTemplates: state.projectTemplates,
        skills: state.skills,
        skillPracticeLogs: state.skillPracticeLogs.slice(-300),
      });
    case 'qaza':
      return stripUndefinedDeep({
        qaza: state.qaza,
        worshipItems: state.worshipItems,
        islamicNotes: state.islamicNotes.slice(-200),
      });
    case 'aiChats':
      return stripUndefinedDeep({
        conversations: state.geminiAI.conversations.slice(-20).map((c) => ({
          ...c,
          messages: c.messages.slice(-40),
        })),
        memories: state.geminiAI.memories.slice(0, 100),
        responseStyle: state.geminiAI.responseStyle,
        voiceLang: state.geminiAI.voiceLang,
      });
    case 'mediaPreferences':
      return stripUndefinedDeep({
        musicPrefs: state.mediaCenter.musicPrefs,
        videoPrefs: state.mediaCenter.videoPrefs,
        quranPrefs: state.mediaCenter.quranPrefs,
        quranBookmarks: state.mediaCenter.quranBookmarks,
        quranNotes: state.mediaCenter.quranNotes,
        quranMemorization: state.mediaCenter.quranMemorization,
      });
    case 'statistics':
      return stripUndefinedDeep({
        focusSessions: state.focusSessions.slice(-300),
        weeklyReviews: state.weeklyReviews.slice(-100),
        timeRecords: state.timeRecords.slice(-300),
        timelineEntries: state.timelineEntries.slice(-200),
        antiProcrastinationTasks: state.antiProcrastinationTasks.slice(-200),
        reminders: state.reminders.slice(-200),
      });
  }
}

export function applyModuleSnapshotToState(
  state: AppDataState,
  key: SyncModuleKey,
  data: Record<string, unknown>,
  mode: 'merge' | 'replace',
): AppDataState {
  if (!data || typeof data !== 'object') return state;
  switch (key) {
    case 'settings': {
      const incomingSettings = (data.settings || {}) as Partial<AppDataState['settings']>;
      return {
        ...state,
        settings: {
          ...state.settings,
          ...incomingSettings,
          // Always preserve local device PIN hash
          lockPinHash: state.settings.lockPinHash,
        },
        dashboardPrefs: (data.dashboardPrefs as AppDataState['dashboardPrefs']) || state.dashboardPrefs,
        timeCategories: Array.isArray(data.timeCategories) && data.timeCategories.length > 0
          ? (data.timeCategories as string[])
          : state.timeCategories,
      };
    }
    case 'goals':
      return {
        ...state,
        goals:
          mode === 'replace'
            ? (data.goals as AppDataState['goals']) || []
            : unionById(state.goals, (data.goals as AppDataState['goals']) || []),
        financialGoals:
          mode === 'replace'
            ? (data.financialGoals as AppDataState['financialGoals']) || []
            : unionById(state.financialGoals, (data.financialGoals as AppDataState['financialGoals']) || []),
        decisions:
          mode === 'replace'
            ? (data.decisions as AppDataState['decisions']) || []
            : unionById(state.decisions, (data.decisions as AppDataState['decisions']) || []),
      };
    case 'fitness': {
      if (mode === 'replace') {
        return {
          ...state,
          workoutPlans: (data.workoutPlans as AppDataState['workoutPlans']) || state.workoutPlans,
          workoutLogs: (data.workoutLogs as AppDataState['workoutLogs']) || [],
          bodyWeights: (data.bodyWeights as AppDataState['bodyWeights']) || [],
          meals: (data.meals as AppDataState['meals']) || [],
          waterLogs: (data.waterLogs as AppDataState['waterLogs']) || [],
          fitness: {
            ...state.fitness,
            ...((data.fitness as Partial<AppDataState['fitness']>) || {}),
          },
        };
      }
      const merged = mergeFitnessDomain(state, data as Partial<AppDataState>);
      return {...state, ...merged};
    }
    case 'learning': {
      if (mode === 'replace') {
        return {
          ...state,
          englishVocab: (data.englishVocab as AppDataState['englishVocab']) || [],
          englishGrammar: (data.englishGrammar as AppDataState['englishGrammar']) || [],
          englishPractice: (data.englishPractice as AppDataState['englishPractice']) || [],
          arabicLearnedLetters: (data.arabicLearnedLetters as string[]) || [],
          arabicVocab: (data.arabicVocab as AppDataState['arabicVocab']) || [],
          arabicLogs: (data.arabicLogs as AppDataState['arabicLogs']) || [],
          generalTopics: (data.generalTopics as AppDataState['generalTopics']) || [],
          studySessions: (data.studySessions as AppDataState['studySessions']) || [],
          englishAcademy: (data.englishAcademy as AppDataState['englishAcademy']) || state.englishAcademy,
          arabicAcademy: (data.arabicAcademy as AppDataState['arabicAcademy']) || state.arabicAcademy,
          ilmAcademy: (data.ilmAcademy as AppDataState['ilmAcademy']) || state.ilmAcademy,
        };
      }
      const merged = mergeLearningDomain(state, data as Partial<AppDataState>);
      return {...state, ...merged};
    }
    case 'books': {
      const lib = (data.library || {}) as Partial<AppDataState['library']>;
      return {
        ...state,
        books:
          mode === 'replace'
            ? (data.books as AppDataState['books']) || []
            : unionById(state.books, (data.books as AppDataState['books']) || []),
        readingSessions:
          mode === 'replace'
            ? (data.readingSessions as AppDataState['readingSessions']) || []
            : unionById(state.readingSessions, (data.readingSessions as AppDataState['readingSessions']) || []),
        readingGoals: (data.readingGoals as AppDataState['readingGoals']) || state.readingGoals,
        library: {
          ...state.library,
          collections:
            mode === 'replace'
              ? lib.collections || []
              : unionById(state.library.collections, lib.collections || []),
          bookmarks:
            mode === 'replace'
              ? lib.bookmarks || []
              : unionById(state.library.bookmarks, lib.bookmarks || []),
          highlights:
            mode === 'replace'
              ? lib.highlights || []
              : unionById(state.library.highlights, lib.highlights || []),
          bookNotes:
            mode === 'replace'
              ? lib.bookNotes || []
              : unionById(state.library.bookNotes, lib.bookNotes || []),
          listeningSessions:
            mode === 'replace'
              ? lib.listeningSessions || []
              : unionById(state.library.listeningSessions, lib.listeningSessions || []),
          readerPrefs: lib.readerPrefs || state.library.readerPrefs,
          recommendationPrefs: lib.recommendationPrefs || state.library.recommendationPrefs,
          lastReadBookId: lib.lastReadBookId || state.library.lastReadBookId,
          lastListenedBookId: lib.lastListenedBookId || state.library.lastListenedBookId,
        },
      };
    }
    case 'finance':
      return {
        ...state,
        assets:
          mode === 'replace'
            ? (data.assets as AppDataState['assets']) || []
            : unionById(state.assets, (data.assets as AppDataState['assets']) || []),
        financialGoals:
          mode === 'replace'
            ? (data.financialGoals as AppDataState['financialGoals']) || []
            : unionById(state.financialGoals, (data.financialGoals as AppDataState['financialGoals']) || []),
        workSkillLogs:
          mode === 'replace'
            ? (data.workSkillLogs as AppDataState['workSkillLogs']) || []
            : unionById(state.workSkillLogs, (data.workSkillLogs as AppDataState['workSkillLogs']) || []),
      };
    case 'projects':
      return {
        ...state,
        projects:
          mode === 'replace'
            ? (data.projects as AppDataState['projects']) || []
            : unionById(state.projects, (data.projects as AppDataState['projects']) || []),
        projectTasks:
          mode === 'replace'
            ? (data.projectTasks as AppDataState['projectTasks']) || []
            : unionById(state.projectTasks, (data.projectTasks as AppDataState['projectTasks']) || []),
        projectMilestones:
          mode === 'replace'
            ? (data.projectMilestones as AppDataState['projectMilestones']) || []
            : unionById(state.projectMilestones, (data.projectMilestones as AppDataState['projectMilestones']) || []),
        projectTemplates:
          mode === 'replace'
            ? (data.projectTemplates as AppDataState['projectTemplates']) || []
            : unionById(state.projectTemplates, (data.projectTemplates as AppDataState['projectTemplates']) || []),
        skills:
          mode === 'replace'
            ? (data.skills as AppDataState['skills']) || []
            : unionById(state.skills, (data.skills as AppDataState['skills']) || []),
        skillPracticeLogs:
          mode === 'replace'
            ? (data.skillPracticeLogs as AppDataState['skillPracticeLogs']) || []
            : unionById(state.skillPracticeLogs, (data.skillPracticeLogs as AppDataState['skillPracticeLogs']) || []),
      };
    case 'qaza': {
      const incomingQaza = data.qaza as AppDataState['qaza'] | undefined;
      return {
        ...state,
        qaza: incomingQaza
          ? mode === 'replace'
            ? incomingQaza
            : {
                initialEstimates: incomingQaza.initialEstimates || state.qaza.initialEstimates,
                logs: unionById(state.qaza.logs, incomingQaza.logs || []),
                goals: incomingQaza.goals || state.qaza.goals,
              }
          : state.qaza,
        worshipItems:
          mode === 'replace'
            ? (data.worshipItems as AppDataState['worshipItems']) || state.worshipItems
            : unionById(state.worshipItems, (data.worshipItems as AppDataState['worshipItems']) || []),
        islamicNotes:
          mode === 'replace'
            ? (data.islamicNotes as AppDataState['islamicNotes']) || []
            : unionById(state.islamicNotes, (data.islamicNotes as AppDataState['islamicNotes']) || []),
      };
    }
    case 'aiChats': {
      const convs = (data.conversations as AppDataState['geminiAI']['conversations']) || [];
      const mems = (data.memories as AppDataState['geminiAI']['memories']) || [];
      return {
        ...state,
        geminiAI: {
          ...state.geminiAI,
          conversations: mode === 'replace' ? convs : unionById(state.geminiAI.conversations, convs),
          memories: mode === 'replace' ? mems : unionById(state.geminiAI.memories, mems),
          responseStyle:
            (data.responseStyle as AppDataState['geminiAI']['responseStyle']) || state.geminiAI.responseStyle,
          voiceLang:
            (data.voiceLang as AppDataState['geminiAI']['voiceLang']) || state.geminiAI.voiceLang,
        },
      };
    }
    case 'mediaPreferences':
      return {
        ...state,
        mediaCenter: {
          ...state.mediaCenter,
          musicPrefs: (data.musicPrefs as AppDataState['mediaCenter']['musicPrefs']) || state.mediaCenter.musicPrefs,
          videoPrefs: (data.videoPrefs as AppDataState['mediaCenter']['videoPrefs']) || state.mediaCenter.videoPrefs,
          quranPrefs: (data.quranPrefs as AppDataState['mediaCenter']['quranPrefs']) || state.mediaCenter.quranPrefs,
          quranBookmarks:
            mode === 'replace'
              ? (data.quranBookmarks as AppDataState['mediaCenter']['quranBookmarks']) || []
              : unionById(
                  state.mediaCenter.quranBookmarks,
                  (data.quranBookmarks as AppDataState['mediaCenter']['quranBookmarks']) || [],
                ),
          quranNotes:
            mode === 'replace'
              ? (data.quranNotes as AppDataState['mediaCenter']['quranNotes']) || []
              : unionById(
                  state.mediaCenter.quranNotes,
                  (data.quranNotes as AppDataState['mediaCenter']['quranNotes']) || [],
                ),
          quranMemorization:
            mode === 'replace'
              ? (data.quranMemorization as AppDataState['mediaCenter']['quranMemorization']) || []
              : unionById(
                  state.mediaCenter.quranMemorization,
                  (data.quranMemorization as AppDataState['mediaCenter']['quranMemorization']) || [],
                ),
        },
      };
    case 'statistics':
      return {
        ...state,
        focusSessions:
          mode === 'replace'
            ? (data.focusSessions as AppDataState['focusSessions']) || []
            : unionById(state.focusSessions, (data.focusSessions as AppDataState['focusSessions']) || []),
        weeklyReviews:
          mode === 'replace'
            ? (data.weeklyReviews as AppDataState['weeklyReviews']) || []
            : unionById(state.weeklyReviews, (data.weeklyReviews as AppDataState['weeklyReviews']) || []),
        timeRecords:
          mode === 'replace'
            ? (data.timeRecords as AppDataState['timeRecords']) || []
            : unionById(state.timeRecords, (data.timeRecords as AppDataState['timeRecords']) || []),
        timelineEntries:
          mode === 'replace'
            ? (data.timelineEntries as AppDataState['timelineEntries']) || []
            : unionById(state.timelineEntries, (data.timelineEntries as AppDataState['timelineEntries']) || []),
        antiProcrastinationTasks:
          mode === 'replace'
            ? (data.antiProcrastinationTasks as AppDataState['antiProcrastinationTasks']) || []
            : unionById(
                state.antiProcrastinationTasks,
                (data.antiProcrastinationTasks as AppDataState['antiProcrastinationTasks']) || [],
              ),
        reminders:
          mode === 'replace'
            ? (data.reminders as AppDataState['reminders']) || []
            : unionById(state.reminders, (data.reminders as AppDataState['reminders']) || []),
      };
  }
}

export function estimateJsonBytes(val: unknown): number {
  try {
    return new Blob([JSON.stringify(val)]).size;
  } catch {
    return JSON.stringify(val).length;
  }
}

/**
 * Pure status resolver for post-load account state.
 * Guarantees we never display 'synced' while offline, pending changes exist,
 * conflicts are unresolved, migration is incomplete, or no sync has completed locally.
 */
export function derivePostLoadSyncStatus(params: {
  isOnline: boolean;
  emailVerified: boolean;
  migrationStatus: SyncMetaDoc['migrationStatus'] | null | undefined;
  hasPendingSync: boolean;
  unresolvedConflictsCount: number;
  lastSyncIso: string | null;
}): SyncStatus {
  if (!params.emailVerified) return 'verification_required';
  if (!params.isOnline) return 'offline';
  if (params.unresolvedConflictsCount > 0) return 'conflict';
  if (params.hasPendingSync) return 'pending';
  if (!params.migrationStatus || params.migrationStatus === 'pending' || params.migrationStatus === 'in_progress') {
    return 'pending';
  }
  if (params.migrationStatus === 'skipped') {
    return 'offline';
  }
  if (!params.lastSyncIso) {
    return 'pending';
  }
  return 'synced';
}
