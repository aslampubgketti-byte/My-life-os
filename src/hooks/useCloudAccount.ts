import {useCallback, useEffect, useRef, useState} from 'react';
import {User, onAuthStateChanged} from 'firebase/auth';
import {
  AppDataState,
  MigrationMode,
  MigrationProgress,
  SyncConflict,
  SyncMetaDoc,
  SyncModuleToggles,
  SyncStatus,
  UserPrivateAccountDoc,
  UserProfileDoc,
} from '../types';
import {
  ALL_SYNC_MODULE_KEYS,
  DEFAULT_SYNC_TOGGLES,
  buildModulePayload,
  canonicalStringify,
  derivePostLoadSyncStatus,
} from '../lib/accountLogic';
import {
  ensureUserProfile,
  refreshAuthUser,
  syncPrivateAccountDoc,
} from '../lib/authService';
import {
  auth,
  ensureFirestoreNetworkEnabled,
  formatSyncError,
  isFirestoreNetworkPaused,
  isOfflineError,
  testConnection,
} from '../lib/firebase';
import {
  SyncCancelledError,
  SyncLockBusyError,
  SyncSessionGuard,
  clearSyncPending,
  detectCloudDataExists,
  fetchSyncMeta,
  hasPendingSync,
  isSyncSessionActive,
  loadLastSyncIso,
  loadMigrationCheckpoint,
  loadPersistedConflicts,
  markSyncPending,
  performFullSync,
  resolveAndPushConflict,
  runResumableMigration,
  saveSyncMeta,
  setActiveSyncSession,
} from '../lib/syncEngine';
import {getSyncCoordinator} from '../lib/syncCoordinator';

function fnv1aHash(str: string): string {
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

function buildSyncFingerprint(state: AppDataState, toggles: SyncModuleToggles): string {
  const parts: string[] = [];
  if (toggles.tasks) parts.push(`t:${canonicalStringify(state.tasks)}`);
  if (toggles.habits) parts.push(`h:${canonicalStringify(state.habits)}`);
  if (toggles.journal) parts.push(`j:${canonicalStringify(state.journalEntries)}`);
  if (toggles.notes) {
    parts.push(`bn:${canonicalStringify(state.brainNotes)}`);
    parts.push(`qc:${canonicalStringify(state.quickCaptures)}`);
  }
  if (toggles.transactions) parts.push(`tx:${canonicalStringify(state.transactions)}`);
  for (const key of ALL_SYNC_MODULE_KEYS) {
    if (toggles[key]) {
      parts.push(`m_${key}:${canonicalStringify(buildModulePayload(state, key))}`);
    }
  }
  return fnv1aHash(parts.join('|'));
}

function checkpointToMigrationProgress(
  savedCkpt: ReturnType<typeof loadMigrationCheckpoint>,
): MigrationProgress {
  if (!savedCkpt) {
    return {
      status: 'idle',
      stepLabel: '',
      completedUnits: 0,
      totalUnits: 4,
    };
  }
  return {
    status: savedCkpt.status === 'in_progress' ? 'interrupted' : savedCkpt.status,
    stepLabel: '',
    completedUnits:
      savedCkpt.status === 'completed'
        ? 4
        : savedCkpt.completedSteps.includes('sync_complete')
        ? 3
        : savedCkpt.completedSteps.includes('meta_started')
        ? 2
        : 1,
    totalUnits: 4,
    error: savedCkpt.lastError,
    skippedModules: savedCkpt.skippedModules,
    unresolvedConflictCount: savedCkpt.unresolvedConflictCount,
  };
}

interface UseCloudAccountOptions {
  state: AppDataState | null;
  stateScope: string | null;
  isOnline: boolean;
  onApplySyncedState: (next: AppDataState, expectedUid: string) => void;
  onNotify: (msg: string, tone?: 'accent' | 'danger' | 'neutral') => void;
}

export function useCloudAccount({
  state,
  stateScope,
  isOnline,
  onApplySyncedState,
  onNotify,
}: UseCloudAccountOptions) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileDoc | null>(null);
  const [privateAccount, setPrivateAccount] = useState<UserPrivateAccountDoc | null>(null);
  const [syncMeta, setSyncMeta] = useState<SyncMetaDoc | null>(null);
  const [hasCloudData, setHasCloudData] = useState<boolean | null>(null);
  const [syncToggles, setSyncToggles] = useState<SyncModuleToggles>({...DEFAULT_SYNC_TOGGLES});
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('unauthenticated');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncIso, setLastSyncIso] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
  const [migrationProgress, setMigrationProgress] = useState<MigrationProgress>({
    status: 'idle',
    stepLabel: '',
    completedUnits: 0,
    totalUnits: 4,
  });

  const latestStateRef = useRef<AppDataState | null>(state);
  latestStateRef.current = state;

  const latestStateScopeRef = useRef<string | null>(stateScope);
  latestStateScopeRef.current = stateScope;

  const isOnlineRef = useRef<boolean>(isOnline);
  isOnlineRef.current = isOnline;

  const mountedRef = useRef(true);
  const activeUidRef = useRef<string | null>(null);
  const authInitializedRef = useRef(false);
  const sessionEpochRef = useRef<number>(0);
  const debounceTimerRef = useRef<number | null>(null);
  const suppressNextAutoSyncRef = useRef(false);
  const syncingRef = useRef(false);
  const resolvingConflictIdsRef = useRef<Set<string>>(new Set());
  const conflictsRef = useRef<SyncConflict[]>([]);
  conflictsRef.current = conflicts;
  const syncMetaRef = useRef<SyncMetaDoc | null>(null);
  syncMetaRef.current = syncMeta;
  const lastSerializedRef = useRef<string>('');
  const lastLoadedDocsUidRef = useRef<string | null>(null);
  const loadingDocsUidRef = useRef<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const clearPendingDebounce = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  const makeSessionGuard = useCallback((uid: string): SyncSessionGuard => {
    const epoch = sessionEpochRef.current;
    return {
      uid,
      isActive: () =>
        mountedRef.current &&
        activeUidRef.current === uid &&
        sessionEpochRef.current === epoch &&
        isSyncSessionActive(uid, epoch),
    };
  }, []);

  // Startup connectivity probe (skips while offline; retries automatically on reconnect)
  useEffect(() => {
    if (!isOnline) return;
    void testConnection().then((res) => {
      if (res.status === 'offline') {
        console.info(res.message);
      }
    });
  }, [isOnline]);

  const loadAccountDocs = useCallback(async (firebaseUser: User, guard: SyncSessionGuard) => {
    if (!guard.isActive()) return;
    if (loadingDocsUidRef.current === firebaseUser.uid) return;
    loadingDocsUidRef.current = firebaseUser.uid;
    const s =
      latestStateScopeRef.current === firebaseUser.uid ? latestStateRef.current : null;
    const defaults = {
      preferredLanguage: s?.settings.language || 'uz',
      themePreference: s?.settings.theme || 'light',
    };
    try {
      const conn = await testConnection();
      if (!guard.isActive()) return;
      if (conn.status === 'offline') {
        setSyncStatus('offline');
        return;
      }
      const [priv, prof, meta] = await Promise.all([
        syncPrivateAccountDoc(firebaseUser),
        ensureUserProfile(firebaseUser, defaults, {skipPrivateSync: true}),
        fetchSyncMeta(firebaseUser.uid),
      ]);
      if (!guard.isActive()) return;
      setProfile(prof);
      setPrivateAccount(priv);
      setSyncMeta(meta);
      if (meta?.enabledModules) {
        setSyncToggles({...DEFAULT_SYNC_TOGGLES, ...meta.enabledModules});
      }
      if (firebaseUser.emailVerified) {
        const cloudCheck = await detectCloudDataExists(firebaseUser.uid);
        if (!guard.isActive()) return;
        setHasCloudData(cloudCheck.hasCloudData);
        if (!syncingRef.current) {
          const nextStatus = derivePostLoadSyncStatus({
            isOnline: isOnlineRef.current,
            emailVerified: true,
            migrationStatus: meta?.migrationStatus,
            hasPendingSync: hasPendingSync(firebaseUser.uid),
            unresolvedConflictsCount: loadPersistedConflicts(firebaseUser.uid).length,
            lastSyncIso: loadLastSyncIso(firebaseUser.uid),
          });
          setSyncStatus(nextStatus);
        }
      } else {
        setHasCloudData(null);
        setSyncStatus('verification_required');
      }
      lastLoadedDocsUidRef.current = firebaseUser.uid;
      setSyncError(null);
    } catch (err) {
      if (!guard.isActive()) return;
      const lang = s?.settings.language || 'uz';
      if (isOfflineError(err)) {
        setSyncStatus('offline');
      } else {
        const formatted = formatSyncError(err, lang);
        setSyncStatus('failed');
        setSyncError(formatted.message);
      }
    } finally {
      if (loadingDocsUidRef.current === firebaseUser.uid) {
        loadingDocsUidRef.current = null;
      }
    }
  }, []);

  // Auth state observer: stable subscription — never unsubscribes/resubscribes on connectivity toggles.
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      if (!mountedRef.current) return;
      const prevUid = activeUidRef.current;
      const nextUid = firebaseUser?.uid ?? null;
      const didAccountChange = prevUid !== nextUid;

      if (didAccountChange || !authInitializedRef.current) {
        authInitializedRef.current = true;
        clearPendingDebounce();
        const nextEpoch = setActiveSyncSession(nextUid);
        activeUidRef.current = nextUid;
        sessionEpochRef.current = nextEpoch;
        suppressNextAutoSyncRef.current = false;
        syncingRef.current = false;
        resolvingConflictIdsRef.current.clear();
        lastSerializedRef.current = '';
        lastLoadedDocsUidRef.current = null;
        loadingDocsUidRef.current = null;
        setProfile(null);
        setPrivateAccount(null);
        setSyncMeta(null);
        setHasCloudData(null);
        setSyncToggles({...DEFAULT_SYNC_TOGGLES});
        setConflicts(nextUid ? loadPersistedConflicts(nextUid) : []);
        setSyncError(null);
        setLastSyncIso(nextUid ? loadLastSyncIso(nextUid) : null);
        setMigrationProgress(
          checkpointToMigrationProgress(nextUid ? loadMigrationCheckpoint(nextUid) : null),
        );
      }

      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setSyncStatus('unauthenticated');
        return;
      }
      if (!isOnlineRef.current) {
        setSyncStatus('offline');
        return;
      }
      if (didAccountChange || lastLoadedDocsUidRef.current !== firebaseUser.uid) {
        const guard = makeSessionGuard(firebaseUser.uid);
        void loadAccountDocs(firebaseUser, guard);
      }
    });
    return () => {
      unsub();
      clearPendingDebounce();
    };
  }, [loadAccountDocs, clearPendingDebounce, makeSessionGuard]);

  // If user signed in while offline and later came online before docs loaded, load them once
  useEffect(() => {
    if (!isOnline || !user || !mountedRef.current) return;
    if (lastLoadedDocsUidRef.current === user.uid || loadingDocsUidRef.current === user.uid) return;
    const guard = makeSessionGuard(user.uid);
    void loadAccountDocs(user, guard);
  }, [isOnline, user, loadAccountDocs, makeSessionGuard]);

  // UID-scoped cross-tab event listener: keeps conflicts, sync timestamps, and migration state in sync
  useEffect(() => {
    if (!user) return;
    const uid = user.uid;
    const guard = makeSessionGuard(uid);
    const coordinator = getSyncCoordinator();
    return coordinator.subscribe(uid, (ev) => {
      if (!guard.isActive()) return;
      if (ev.type === 'conflicts_updated' || ev.type === 'sync_completed') {
        const latestConflicts = loadPersistedConflicts(uid);
        const latestSyncIso = loadLastSyncIso(uid);
        setConflicts(latestConflicts);
        if (latestSyncIso) setLastSyncIso(latestSyncIso);
        if (!syncingRef.current) {
          setSyncStatus(
            derivePostLoadSyncStatus({
              isOnline: isOnlineRef.current,
              emailVerified: Boolean(user.emailVerified),
              migrationStatus: syncMetaRef.current?.migrationStatus,
              hasPendingSync: hasPendingSync(uid),
              unresolvedConflictsCount: latestConflicts.length,
              lastSyncIso: latestSyncIso,
            }),
          );
        }
      } else if (ev.type === 'migration_updated') {
        setMigrationProgress(checkpointToMigrationProgress(loadMigrationCheckpoint(uid)));
        void loadAccountDocs(user, guard);
      } else if (ev.type === 'account_deleted') {
        setConflicts([]);
        setLastSyncIso(null);
        setSyncMeta(null);
        setHasCloudData(false);
        setMigrationProgress(checkpointToMigrationProgress(null));
      }
    });
  }, [user, loadAccountDocs, makeSessionGuard]);

  const manualSync = useCallback(async () => {
    const currentState = latestStateRef.current;
    if (!user || !currentState) return;
    if (latestStateScopeRef.current !== user.uid) return;
    const guard = makeSessionGuard(user.uid);
    if (!guard.isActive()) return;

    if (!isOnlineRef.current) {
      setSyncStatus('offline');
      markSyncPending(user.uid);
      return;
    }
    if (!user.emailVerified) {
      setSyncStatus('verification_required');
      onNotify(
        currentState.settings.language === 'uz'
          ? 'Bulut sinxronizatsiyasi uchun avval email manzilingizni tasdiqlang. Mahalliy oʻzgarishlaringiz qurilmada xavfsiz saqlangan.'
          : 'Verify your email address to enable cloud sync. Your local changes remain safely saved on this device.',
        'neutral',
      );
      return;
    }
    if (syncingRef.current) return;

    if (isFirestoreNetworkPaused()) {
      const conn = await testConnection();
      if (!guard.isActive()) return;
      if (conn.status === 'offline') {
        markSyncPending(user.uid);
        setSyncStatus('offline');
        return;
      }
    }

    syncingRef.current = true;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const result = await performFullSync(
        user.uid,
        currentState,
        syncToggles,
        'merge',
        undefined,
        guard,
      );
      if (!guard.isActive()) return;
      suppressNextAutoSyncRef.current = true;
      onApplySyncedState(result.mergedState, user.uid);
      setLastSyncIso(result.syncedAt);
      setConflicts(result.conflicts);
      setSyncStatus(
        result.conflicts.length > 0
          ? 'conflict'
          : result.skippedOversizedModules.length > 0 || hasPendingSync(user.uid)
          ? 'pending'
          : 'synced',
      );
      if (result.skippedOversizedModules.length > 0) {
        onNotify(
          currentState.settings.language === 'uz'
            ? `Hajmi katta modullar (>900KB) oʻtkazib yuborildi: ${result.skippedOversizedModules.join(', ')}`
            : `Skipped oversized modules (>900KB): ${result.skippedOversizedModules.join(', ')}`,
          'neutral',
        );
      }
      if (result.conflicts.length > 0) {
        onNotify(
          currentState.settings.language === 'uz'
            ? `${result.conflicts.length} ta ziddiyat aniqlandi — Hisob boʻlimida koʻrib chiqing.`
            : `${result.conflicts.length} sync conflict(s) detected — review in Account.`,
          'neutral',
        );
      }
    } catch (err) {
      if (err instanceof SyncCancelledError || !guard.isActive()) return;
      if (err instanceof SyncLockBusyError) {
        setSyncStatus(
          derivePostLoadSyncStatus({
            isOnline: isOnlineRef.current,
            emailVerified: Boolean(user.emailVerified),
            migrationStatus: syncMetaRef.current?.migrationStatus,
            hasPendingSync: hasPendingSync(user.uid),
            unresolvedConflictsCount: loadPersistedConflicts(user.uid).length,
            lastSyncIso: loadLastSyncIso(user.uid),
          }),
        );
        return;
      }
      markSyncPending(user.uid);
      const formatted = formatSyncError(err, currentState.settings.language);
      if (formatted.isOffline) {
        setSyncStatus('offline');
      } else {
        setSyncStatus('failed');
        setSyncError(formatted.message);
      }
    } finally {
      syncingRef.current = false;
    }
  }, [user, syncToggles, onApplySyncedState, onNotify, makeSessionGuard]);

  const startMigration = useCallback(
    async (mode: MigrationMode) => {
      const currentState = latestStateRef.current;
      if (!user || !currentState) return;
      if (latestStateScopeRef.current !== user.uid) return;
      const guard = makeSessionGuard(user.uid);
      if (!guard.isActive()) return;

      if (!isOnlineRef.current) {
        onNotify(
          currentState.settings.language === 'uz'
            ? 'Migratsiya uchun internet aloqasi kerak.'
            : 'Internet connection is required for migration.',
          'danger',
        );
        return;
      }
      if (!user.emailVerified) {
        onNotify(
          currentState.settings.language === 'uz'
            ? 'Avval email manzilingizni tasdiqlang.'
            : 'Please verify your email first.',
          'danger',
        );
        return;
      }
      if (syncingRef.current) {
        onNotify(
          currentState.settings.language === 'uz'
            ? 'Sinxronizatsiya yoki migratsiya allaqachon bajarilmoqda.'
            : 'A sync or migration operation is already in progress.',
          'neutral',
        );
        return;
      }

      if (isFirestoreNetworkPaused()) {
        const conn = await testConnection();
        if (!guard.isActive()) return;
        if (conn.status === 'offline') {
          setSyncStatus('offline');
          onNotify(
            currentState.settings.language === 'uz'
              ? 'Migratsiya uchun internet aloqasi kerak.'
              : 'Internet connection is required for migration.',
            'danger',
          );
          return;
        }
      }

      syncingRef.current = true;
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const result = await runResumableMigration(
          user.uid,
          currentState,
          mode,
          syncToggles,
          (p) => {
            if (guard.isActive()) setMigrationProgress(p);
          },
          guard,
          {lang: currentState.settings.language},
        );
        if (!guard.isActive()) return;
        suppressNextAutoSyncRef.current = true;
        onApplySyncedState(result.mergedState, user.uid);
        setLastSyncIso(result.syncedAt);
        setConflicts(result.conflicts);
        const firestoreMigrationStatus =
          result.migrationStatus === 'completed' ? 'completed' : 'in_progress';
        setSyncMeta((prev) => ({
          uid: user.uid,
          schemaVersion: 1,
          migrationStatus: firestoreMigrationStatus,
          enabledModules: syncToggles,
          createdAt: prev?.createdAt,
          updatedAt: new Date().toISOString(),
        }));
        setHasCloudData(true);
        setSyncStatus(
          result.migrationStatus === 'blocked_by_conflicts'
            ? 'conflict'
            : result.migrationStatus === 'partial'
            ? 'pending'
            : 'synced',
        );
        if (result.migrationStatus === 'blocked_by_conflicts') {
          onNotify(
            currentState.settings.language === 'uz'
              ? `Migratsiya ${result.conflicts.length} ta ziddiyat sababli toʻliq yakunlanmadi. Avval ziddiyatlarni hal qiling.`
              : `Migration paused with ${result.conflicts.length} unresolved conflict(s). Resolve them to complete.`,
            'neutral',
          );
        } else if (result.migrationStatus === 'partial') {
          onNotify(
            currentState.settings.language === 'uz'
              ? `Qisman yakunlandi: hajmi katta modullar oʻtkazib yuborildi (${result.skippedOversizedModules.join(', ')}).`
              : `Partially migrated: oversized modules skipped (${result.skippedOversizedModules.join(', ')}).`,
            'neutral',
          );
        } else {
          onNotify(
            currentState.settings.language === 'uz'
              ? 'Maʼlumotlar muvaffaqiyatli sinxronlandi.'
              : 'Data migrated and verified in the cloud.',
          );
        }
      } catch (err) {
        if (err instanceof SyncCancelledError || !guard.isActive()) return;
        if (err instanceof SyncLockBusyError) {
          onNotify(
            currentState.settings.language === 'uz'
              ? 'Boshqa oyna (tab) sinxronizatsiya yoki migratsiyani bajarmoqda. Birozdan soʻng qayta urinib koʻring.'
              : 'Another tab is currently running sync or migration. Please try again shortly.',
            'neutral',
          );
          setSyncStatus(
            derivePostLoadSyncStatus({
              isOnline: isOnlineRef.current,
              emailVerified: Boolean(user.emailVerified),
              migrationStatus: syncMetaRef.current?.migrationStatus,
              hasPendingSync: hasPendingSync(user.uid),
              unresolvedConflictsCount: loadPersistedConflicts(user.uid).length,
              lastSyncIso: loadLastSyncIso(user.uid),
            }),
          );
          return;
        }
        const formatted = formatSyncError(err, currentState.settings.language);
        const savedCkpt = loadMigrationCheckpoint(user.uid);
        setMigrationProgress({
          ...checkpointToMigrationProgress(savedCkpt),
          status: 'failed',
          stepLabel: currentState.settings.language === 'uz' ? 'Migratsiya toʻxtadi.' : 'Migration failed.',
          error: formatted.message,
        });
        setSyncStatus(formatted.isOffline ? 'offline' : 'failed');
        setSyncError(formatted.message);
      } finally {
        syncingRef.current = false;
      }
    },
    [user, syncToggles, onApplySyncedState, onNotify, makeSessionGuard],
  );

  const resolveConflict = useCallback(
    async (conflict: SyncConflict, choice: 'local' | 'cloud') => {
      const currentState = latestStateRef.current;
      if (!user || !currentState) return;
      if (latestStateScopeRef.current !== user.uid) return;
      const guard = makeSessionGuard(user.uid);
      if (!guard.isActive()) return;

      if (!isOnlineRef.current) {
        onNotify(
          currentState.settings.language === 'uz'
            ? 'Ziddiyatni hal qilish uchun internet aloqasi kerak.'
            : 'Internet connection is required to resolve conflicts.',
          'danger',
        );
        return;
      }
      if (syncingRef.current || resolvingConflictIdsRef.current.has(conflict.id)) {
        onNotify(
          currentState.settings.language === 'uz'
            ? 'Boshqa sinxronizatsiya amali bajarilmoqda. Biroz kutib turing.'
            : 'Another sync action is in progress. Please wait a moment.',
          'neutral',
        );
        return;
      }

      if (isFirestoreNetworkPaused()) {
        const conn = await testConnection();
        if (!guard.isActive()) return;
        if (conn.status === 'offline') {
          setSyncStatus('offline');
          onNotify(
            currentState.settings.language === 'uz'
              ? 'Ziddiyatni hal qilish uchun internet aloqasi kerak.'
              : 'Internet connection is required to resolve conflicts.',
            'danger',
          );
          return;
        }
      }

      resolvingConflictIdsRef.current.add(conflict.id);
      syncingRef.current = true;
      try {
        const updated = await resolveAndPushConflict(
          user.uid,
          currentState,
          conflict,
          choice,
          undefined,
          guard,
        );
        if (!guard.isActive()) return;
        suppressNextAutoSyncRef.current = true;
        onApplySyncedState(updated, user.uid);
        const nextConflicts = conflictsRef.current.filter((c) => c.id !== conflict.id);
        const savedCkpt = loadMigrationCheckpoint(user.uid);
        const hasSkipped = Boolean(savedCkpt && savedCkpt.skippedModules.length > 0);
        if (nextConflicts.length === 0 && !hasSkipped) {
          clearSyncPending(user.uid);
        }
        setConflicts(nextConflicts);
        setSyncStatus(
          nextConflicts.length > 0
            ? 'conflict'
            : hasPendingSync(user.uid) || hasSkipped || syncMetaRef.current?.migrationStatus !== 'completed'
            ? 'pending'
            : 'synced',
        );
        onNotify(
          currentState.settings.language === 'uz'
            ? 'Ziddiyat hal qilindi.'
            : 'Conflict resolved.',
        );
      } catch (err) {
        if (err instanceof SyncCancelledError || !guard.isActive()) return;
        if (err instanceof SyncLockBusyError) {
          onNotify(
            currentState.settings.language === 'uz'
              ? 'Boshqa oyna (tab) sinxronizatsiya bajarmoqda. Birozdan soʻng qayta urinib koʻring.'
              : 'Another tab is currently running a sync operation. Please try again shortly.',
            'neutral',
          );
          return;
        }
        const formatted = formatSyncError(err, currentState.settings.language);
        setSyncError(formatted.message);
        onNotify(formatted.message, 'danger');
      } finally {
        resolvingConflictIdsRef.current.delete(conflict.id);
        syncingRef.current = false;
      }
    },
    [user, onApplySyncedState, onNotify, makeSessionGuard],
  );

  const toggleModule = useCallback(
    (key: keyof SyncModuleToggles, enabled: boolean) => {
      setSyncToggles((prev) => {
        const next = {...prev, [key]: enabled};
        if (user && isOnlineRef.current && syncMetaRef.current) {
          void ensureFirestoreNetworkEnabled()
            .then(() =>
              saveSyncMeta(user.uid, {
                migrationStatus: syncMetaRef.current!.migrationStatus,
                enabledModules: next,
              }),
            )
            .catch(() => {
              // Non-fatal
            });
        }
        return next;
      });
    },
    [user],
  );

  const refreshAuthState = useCallback(async () => {
    if (!auth.currentUser) return;
    const expectedUid = auth.currentUser.uid;
    const guard = makeSessionGuard(expectedUid);
    const refreshed = await refreshAuthUser(auth.currentUser);
    if (!guard.isActive() || refreshed.uid !== expectedUid) return;
    setUser(refreshed);
    if (!isOnlineRef.current) {
      setSyncStatus('offline');
      return;
    }
    await loadAccountDocs(refreshed, guard);
  }, [loadAccountDocs, makeSessionGuard]);

  // Debounced background sync on local edits (strictly after matching user state is loaded & migration completed)
  useEffect(() => {
    if (!state || !user || !user.emailVerified) return;
    if (stateScope !== user.uid) return;
    if (syncMeta?.migrationStatus !== 'completed') return;

    const fingerprint = buildSyncFingerprint(state, syncToggles);
    if (suppressNextAutoSyncRef.current) {
      suppressNextAutoSyncRef.current = false;
      lastSerializedRef.current = fingerprint;
      return;
    }
    if (lastSerializedRef.current === '') {
      lastSerializedRef.current = fingerprint;
      if (!isOnline || !hasPendingSync(user.uid)) return;
    } else if (lastSerializedRef.current === fingerprint) {
      if (!isOnline || !hasPendingSync(user.uid)) return;
    } else {
      lastSerializedRef.current = fingerprint;
      markSyncPending(user.uid);
    }

    if (!isOnline) {
      markSyncPending(user.uid);
      setSyncStatus('offline');
      return;
    }

    clearPendingDebounce();
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      void manualSync();
    }, 3000);
    return () => {
      clearPendingDebounce();
    };
  }, [state, stateScope, user, isOnline, syncMeta?.migrationStatus, syncToggles, manualSync, clearPendingDebounce]);

  // Auto-sync when connectivity returns or pending offline queue exists after restart
  useEffect(() => {
    if (!user) return;
    if (stateScope !== user.uid) return;
    if (isOnline && user.emailVerified && syncMeta?.migrationStatus === 'completed') {
      void manualSync();
    } else if (!isOnline) {
      setSyncStatus('offline');
    }
  }, [isOnline, user, stateScope, syncMeta?.migrationStatus, manualSync]);

  return {
    authReady,
    user,
    profile,
    privateAccount,
    syncMeta,
    hasCloudData,
    syncToggles,
    syncStatus,
    syncError,
    lastSyncIso,
    conflicts,
    migrationProgress,
    setProfile,
    manualSync,
    startMigration,
    resolveConflict,
    toggleModule,
    refreshAuthState,
  };
}
