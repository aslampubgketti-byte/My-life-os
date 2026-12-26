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
import {DEFAULT_SYNC_TOGGLES} from '../lib/accountLogic';
import {
  ensureUserProfile,
  fetchPrivateAccount,
  fetchUserProfile,
  refreshAuthUser,
} from '../lib/authService';
import {auth, isOfflineError, isQuotaExceededError, testConnection} from '../lib/firebase';
import {
  detectCloudDataExists,
  fetchSyncMeta,
  loadLastSyncIso,
  markSyncPending,
  performFullSync,
  resolveAndPushConflict,
  runResumableMigration,
  saveSyncMeta,
} from '../lib/syncEngine';

interface UseCloudAccountOptions {
  state: AppDataState | null;
  isOnline: boolean;
  onApplySyncedState: (next: AppDataState) => void;
  onNotify: (msg: string, tone?: 'accent' | 'danger' | 'neutral') => void;
}

export function useCloudAccount({
  state,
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
  const [lastSyncIso, setLastSyncIso] = useState<string | null>(() => loadLastSyncIso());
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
  const [migrationProgress, setMigrationProgress] = useState<MigrationProgress>({
    status: 'idle',
    stepLabel: '',
    completedUnits: 0,
    totalUnits: 4,
  });

  const latestStateRef = useRef<AppDataState | null>(state);
  latestStateRef.current = state;

  const suppressNextAutoSyncRef = useRef(false);
  const syncingRef = useRef(false);
  const lastSerializedRef = useRef<string>('');

  // Startup connectivity probe
  useEffect(() => {
    void testConnection().then((res) => {
      if (res.status === 'offline') {
        console.info(res.message);
      }
    });
  }, []);

  const loadAccountDocs = useCallback(async (firebaseUser: User) => {
    const s = latestStateRef.current;
    const defaults = {
      preferredLanguage: s?.settings.language || 'uz',
      themePreference: s?.settings.theme || 'light',
    };
    try {
      const [prof, priv, meta] = await Promise.all([
        ensureUserProfile(firebaseUser, defaults),
        fetchPrivateAccount(firebaseUser.uid),
        fetchSyncMeta(firebaseUser.uid),
      ]);
      setProfile(prof);
      setPrivateAccount(priv);
      setSyncMeta(meta);
      if (meta?.enabledModules) {
        setSyncToggles({...DEFAULT_SYNC_TOGGLES, ...meta.enabledModules});
      }
      if (firebaseUser.emailVerified) {
        const cloudCheck = await detectCloudDataExists(firebaseUser.uid);
        setHasCloudData(cloudCheck.hasCloudData);
        setSyncStatus(isOnline ? (meta?.migrationStatus === 'completed' ? 'synced' : 'offline') : 'offline');
        if (isOnline && meta?.migrationStatus === 'completed') {
          setSyncStatus('synced');
        }
      } else {
        setHasCloudData(null);
        setSyncStatus('verification_required');
      }
      setSyncError(null);
    } catch (err) {
      if (isOfflineError(err)) {
        setSyncStatus('offline');
      } else {
        setSyncStatus('failed');
        setSyncError(
          err instanceof Error ? err.message : 'Failed to load account metadata.',
        );
      }
    }
  }, [isOnline]);

  // Auth state observer
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setProfile(null);
        setPrivateAccount(null);
        setSyncMeta(null);
        setHasCloudData(null);
        setConflicts([]);
        setSyncError(null);
        setSyncStatus('unauthenticated');
        return;
      }
      if (!isOnline) {
        setSyncStatus('offline');
        return;
      }
      void loadAccountDocs(firebaseUser);
    });
    return () => unsub();
  }, [isOnline, loadAccountDocs]);

  const manualSync = useCallback(async () => {
    const currentState = latestStateRef.current;
    if (!user || !currentState) return;
    if (!isOnline) {
      setSyncStatus('offline');
      markSyncPending();
      return;
    }
    if (!user.emailVerified) {
      setSyncStatus('verification_required');
      return;
    }
    if (syncingRef.current) return;

    syncingRef.current = true;
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const result = await performFullSync(user.uid, currentState, syncToggles, 'merge');
      suppressNextAutoSyncRef.current = true;
      onApplySyncedState(result.mergedState);
      setLastSyncIso(result.syncedAt);
      setConflicts(result.conflicts);
      setSyncStatus(result.conflicts.length > 0 ? 'conflict' : 'synced');
      if (result.skippedOversizedModules.length > 0) {
        onNotify(
          `Skipped oversized modules (>900KB): ${result.skippedOversizedModules.join(', ')}`,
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
      markSyncPending();
      if (isOfflineError(err)) {
        setSyncStatus('offline');
      } else if (isQuotaExceededError(err)) {
        setSyncStatus('failed');
        setSyncError(
          currentState.settings.language === 'uz'
            ? 'Kunlik Firestore bepul kvota tugadi (ertaga Tinch okeani yarim tunda yangilanadi).'
            : 'Daily Firestore free-tier quota exceeded (resets midnight Pacific).',
        );
      } else {
        setSyncStatus('failed');
        setSyncError(err instanceof Error ? err.message : 'Sync failed');
      }
    } finally {
      syncingRef.current = false;
    }
  }, [user, isOnline, syncToggles, onApplySyncedState, onNotify]);

  const startMigration = useCallback(
    async (mode: MigrationMode) => {
      const currentState = latestStateRef.current;
      if (!user || !currentState) return;
      if (!isOnline) {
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
      syncingRef.current = true;
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const result = await runResumableMigration(
          user.uid,
          currentState,
          mode,
          syncToggles,
          setMigrationProgress,
        );
        suppressNextAutoSyncRef.current = true;
        onApplySyncedState(result.mergedState);
        setLastSyncIso(result.syncedAt);
        setConflicts(result.conflicts);
        setSyncMeta((prev) => ({
          uid: user.uid,
          schemaVersion: 1,
          migrationStatus: 'completed',
          enabledModules: syncToggles,
          createdAt: prev?.createdAt,
          updatedAt: new Date().toISOString(),
        }));
        setHasCloudData(true);
        setSyncStatus(result.conflicts.length > 0 ? 'conflict' : 'synced');
        onNotify(
          currentState.settings.language === 'uz'
            ? 'Maʼlumotlar muvaffaqiyatli sinxronlandi.'
            : 'Data migrated and verified in the cloud.',
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Migration failed';
        setMigrationProgress({
          status: 'failed',
          stepLabel: msg,
          completedUnits: 0,
          totalUnits: 4,
          error: msg,
        });
        setSyncStatus('failed');
        setSyncError(msg);
      } finally {
        syncingRef.current = false;
      }
    },
    [user, isOnline, syncToggles, onApplySyncedState, onNotify],
  );

  const resolveConflict = useCallback(
    async (conflict: SyncConflict, choice: 'local' | 'cloud') => {
      const currentState = latestStateRef.current;
      if (!user || !currentState) return;
      try {
        const updated = await resolveAndPushConflict(user.uid, currentState, conflict, choice);
        suppressNextAutoSyncRef.current = true;
        onApplySyncedState(updated);
        setConflicts((prev) => {
          const next = prev.filter((c) => c.id !== conflict.id);
          setSyncStatus(next.length > 0 ? 'conflict' : 'synced');
          return next;
        });
        onNotify(
          currentState.settings.language === 'uz'
            ? 'Ziddiyat hal qilindi.'
            : 'Conflict resolved.',
        );
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Failed to resolve conflict', 'danger');
      }
    },
    [user, onApplySyncedState, onNotify],
  );

  const toggleModule = useCallback(
    (key: keyof SyncModuleToggles, enabled: boolean) => {
      setSyncToggles((prev) => {
        const next = {...prev, [key]: enabled};
        if (user && isOnline && syncMeta) {
          void saveSyncMeta(user.uid, {
            migrationStatus: syncMeta.migrationStatus,
            enabledModules: next,
          }).catch(() => {
            // Non-fatal
          });
        }
        return next;
      });
    },
    [user, isOnline, syncMeta],
  );

  const refreshAuthState = useCallback(async () => {
    if (!auth.currentUser) return;
    const refreshed = await refreshAuthUser(auth.currentUser);
    setUser(refreshed);
    const [prof, priv] = await Promise.all([
      fetchUserProfile(refreshed.uid),
      fetchPrivateAccount(refreshed.uid),
    ]);
    if (prof) setProfile(prof);
    if (priv) setPrivateAccount(priv);
    await loadAccountDocs(refreshed);
  }, [loadAccountDocs]);

  // Debounced background sync on local edits (strictly after initial migration completed)
  useEffect(() => {
    if (!state || !user || !user.emailVerified) return;
    if (syncMeta?.migrationStatus !== 'completed') return;

    const fingerprint = `${state.tasks.length}:${state.habits.length}:${state.journalEntries.length}:${state.transactions.length}:${state.brainNotes.length}:${state.workoutLogs.length}:${state.englishAcademy.xp}:${state.arabicAcademy.xp}:${state.ilmAcademy.xp}:${state.books.length}:${state.settings.language}:${state.settings.theme}`;
    if (suppressNextAutoSyncRef.current) {
      suppressNextAutoSyncRef.current = false;
      lastSerializedRef.current = fingerprint;
      return;
    }
    if (lastSerializedRef.current === fingerprint) return;
    lastSerializedRef.current = fingerprint;

    if (!isOnline) {
      markSyncPending();
      setSyncStatus('offline');
      return;
    }

    const timer = window.setTimeout(() => {
      void manualSync();
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [state, user, isOnline, syncMeta?.migrationStatus, manualSync]);

  // Auto-sync when connectivity returns
  useEffect(() => {
    if (isOnline && user && user.emailVerified && syncMeta?.migrationStatus === 'completed') {
      void manualSync();
    } else if (!isOnline && user) {
      setSyncStatus('offline');
    }
  }, [isOnline, user, syncMeta?.migrationStatus, manualSync]);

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
