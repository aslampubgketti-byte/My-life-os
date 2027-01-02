import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  BookOpen,
  Bot,
  CalendarCheck,
  CheckSquare,
  Cloud,
  Download,
  Grid2x2,
  Home,
  Moon,
  Search,
  Sun,
} from 'lucide-react';
import {AppDataState, NavSection} from './types';
import {getLocalStateRevision, loadAppState, saveAppState} from './lib/db';
import {applySmartDailyReset, genId, todayISO} from './lib/utils';
import {
  isWithinQuietHours,
  normalizeReminderCategoryKey,
  resetWellbeingAlertsIfNewDay,
} from './lib/safeModeEngine';
import {playSoftChime, triggerVibration} from './lib/crypto';
import {copy, navLabels} from './lib/i18n';
import {NAV_GROUPS, PRIMARY_TAB_SECTIONS, findNavGroupForSection} from './lib/navigation';
import {clearExpiredImageCache, prefetchVisualAssets} from './lib/visualAssets';
import {useOnlineStatus, usePWAInstall} from './hooks/usePWA';
import {useCloudAccount} from './hooks/useCloudAccount';
import {recordStateDeletions} from './lib/syncEngine';
import {getSyncCoordinator} from './lib/syncCoordinator';
import {DashboardView} from './components/DashboardView';
import {PlannerView} from './components/PlannerView';
import {HabitsView} from './components/HabitsView';
import {FitnessView} from './components/FitnessView';
import {NutritionView} from './components/NutritionView';
import {LearningView} from './components/LearningView';
import {SecondBrainView} from './components/SecondBrainView';
import {ReadingTrackerView} from './components/ReadingTrackerView';
import {MediaCenterView} from './components/MediaCenterView';
import {GlobalMiniPlayer} from './components/media/GlobalMiniPlayer';
import {ExpandedPlayerModal} from './components/media/ExpandedPlayerModal';
import {playbackService} from './lib/playback/playbackService';
import {useHasActivePlayback} from './lib/playback/usePlayback';
import {SURAH_INDEX} from './data/surahIndex';
import {SkillTreeView} from './components/SkillTreeView';
import {ProjectManagerView} from './components/ProjectManagerView';
import {DecisionJournalView} from './components/DecisionJournalView';
import {TimeAuditView} from './components/TimeAuditView';
import {PersonalArchiveView} from './components/PersonalArchiveView';
import {LifeTimelineView} from './components/LifeTimelineView';
import {AntiProcrastinationView} from './components/AntiProcrastinationView';
import {FocusView} from './components/FocusView';
import {ReviewView} from './components/ReviewView';
import {RemindersView} from './components/RemindersView';
import {JournalView} from './components/JournalView';
import {FinanceView} from './components/FinanceView';
import {GoalsView} from './components/GoalsView';
import {StatsView} from './components/StatsView';
import {CoachView} from './components/CoachView';
import {EnglishAcademyView} from './components/english/EnglishAcademyView';
import {ArabicAcademyView} from './components/arabic/ArabicAcademyView';
import {IlmAcademyView} from './components/ilm/IlmAcademyView';
import {SafeModeView} from './components/SafeModeView';
import {DigitalWellbeingView} from './components/DigitalWellbeingView';
import {QazaTrackerView} from './components/QazaTrackerView';
import {SettingsView} from './components/SettingsView';
import {AccountView} from './components/AccountView';
import {OnboardingWelcomeModal} from './components/OnboardingWelcomeModal';
import {QuickCaptureFAB} from './components/QuickCapture';
import {GlobalSearchModal} from './components/GlobalSearchModal';
import {AppLockGate} from './components/AppLockGate';
import {Card} from './components/ui';
import {
  GlassBackBar,
  GlassIconButton,
  GlassLanguageContext,
  GlassLoadingIndicator,
  GlassNavigationBar,
  GlassPageHeader,
  GlassTabBar,
  GlassToast,
} from './components/glass';

const GUEST_STATE_SCOPE = 'guest';

export default function App() {
  const [state, setState] = useState<AppDataState | null>(null);
  const [stateScope, setStateScope] = useState<string | null>(null);
  const [section, setSection] = useState<NavSection>('dashboard');
  const [bodySubTab, setBodySubTab] = useState<'fitness' | 'nutrition'>('fitness');
  const [focusLabel, setFocusLabel] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [locked, setLocked] = useState(false);
  const [toast, setToast] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const lastActivityRef = useRef<number>(Date.now());
  const latestScopedStateRef = useRef<{scope: string; data: AppDataState} | null>(null);
  const stateScopeRef = useRef<string | null>(null);
  const stateRevisionRef = useRef<{scope: string; rev: number} | null>(null);
  const activeAuthUidRef = useRef<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const isOnline = useOnlineStatus();
  const hasMiniPlayer = useHasActivePlayback();
  const {isInstallable, isInstalled, install} = usePWAInstall();

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 5000);
  }, []);

  const applySyncedState = useCallback((next: AppDataState, expectedUid: string) => {
    if (activeAuthUidRef.current !== expectedUid || stateScopeRef.current !== expectedUid) {
      return;
    }
    latestScopedStateRef.current = {scope: expectedUid, data: next};
    setState(next);
  }, []);

  const cloudAccount = useCloudAccount({
    state,
    stateScope,
    isOnline,
    onApplySyncedState: applySyncedState,
    onNotify: notify,
  });

  const activeUid = cloudAccount.user?.uid ?? null;
  const targetScope = activeUid ?? GUEST_STATE_SCOPE;
  activeAuthUidRef.current = activeUid;
  stateScopeRef.current = stateScope;

  // Passive scroll listener for smooth scroll-aware glass header elevation
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Offline visual warm-up
  useEffect(() => {
    void clearExpiredImageCache();
    prefetchVisualAssets();
  }, []);

  // Account-isolated state loader: waits for authReady, flushes outgoing scope safely,
  // and loads strictly the active user's (or guest's) local AppDataState.
  useEffect(() => {
    if (!cloudAccount.authReady) return;
    let cancelled = false;

    const flushOutgoing = () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
        const outgoing = latestScopedStateRef.current;
        if (outgoing) {
          const outUid = outgoing.scope === GUEST_STATE_SCOPE ? null : outgoing.scope;
          const expectedRev =
            stateRevisionRef.current?.scope === outgoing.scope
              ? stateRevisionRef.current.rev
              : undefined;
          void saveAppState(outgoing.data, outUid, {expectedRevision: expectedRev}).then((res) => {
            if (res.saved && outUid) {
              getSyncCoordinator().publishEvent(outUid, 'state_updated', {revision: res.revision});
            }
          });
        }
      }
    };

    flushOutgoing();
    setState(null);
    setStateScope(null);
    stateScopeRef.current = null;
    stateRevisionRef.current = null;
    latestScopedStateRef.current = null;

    const loadUid = activeUid;
    const reqScope = targetScope;
    void loadAppState(loadUid).then((loaded) => {
      if (cancelled || activeAuthUidRef.current !== loadUid) return;
      const rev = getLocalStateRevision(loadUid);
      const {next} = applySmartDailyReset(loaded);
      latestScopedStateRef.current = {scope: reqScope, data: next};
      stateScopeRef.current = reqScope;
      stateRevisionRef.current = {scope: reqScope, rev};
      setStateScope(reqScope);
      setState(next);
      setLocked(Boolean(next.settings.lockEnabled && next.settings.lockPinHash));
    });

    return () => {
      cancelled = true;
    };
  }, [cloudAccount.authReady, activeUid, targetScope]);

  // Cross-tab UID-scoped state reload: never overwrites newer state from a sibling tab
  useEffect(() => {
    if (!activeUid) return;
    const coord = getSyncCoordinator();
    return coord.subscribe(activeUid, (ev) => {
      if (ev.type !== 'state_updated') return;
      if (activeAuthUidRef.current !== activeUid) return;
      const currentRev =
        stateRevisionRef.current?.scope === activeUid ? stateRevisionRef.current.rev : 0;
      if (typeof ev.revision === 'number' && ev.revision <= currentRev) return;
      void loadAppState(activeUid).then((loaded) => {
        if (activeAuthUidRef.current !== activeUid) return;
        const freshRev = getLocalStateRevision(activeUid);
        const latestRev =
          stateRevisionRef.current?.scope === activeUid ? stateRevisionRef.current.rev : 0;
        if (freshRev <= latestRev) return;
        latestScopedStateRef.current = {scope: activeUid, data: loaded};
        stateRevisionRef.current = {scope: activeUid, rev: freshRev};
        setState(loaded);
      });
    });
  }, [activeUid]);

  // Re-run Smart Daily Reset if user returns on a new local date
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        setState((prev) => {
          if (!prev) return prev;
          const {next, didReset} = applySmartDailyReset(prev);
          return didReset ? next : prev;
        });
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Persist changes locally to the ACTIVE account's isolated IndexedDB + localStorage slot
  useEffect(() => {
    if (!state || !stateScope || stateScope !== targetScope) return;
    latestScopedStateRef.current = {scope: stateScope, data: state};
    const persistUid = stateScope === GUEST_STATE_SCOPE ? null : stateScope;
    const commitSave = (snapshot: AppDataState) => {
      const expectedRev =
        stateRevisionRef.current?.scope === stateScope
          ? stateRevisionRef.current.rev
          : undefined;
      void saveAppState(snapshot, persistUid, {expectedRevision: expectedRev}).then((res) => {
        if (activeAuthUidRef.current !== persistUid) return;
        if (res.skippedAsStale) {
          void loadAppState(persistUid).then((newer) => {
            if (activeAuthUidRef.current !== persistUid) return;
            const freshRev = getLocalStateRevision(persistUid);
            latestScopedStateRef.current = {scope: stateScope, data: newer};
            stateRevisionRef.current = {scope: stateScope, rev: freshRev};
            setState(newer);
          });
          return;
        }
        stateRevisionRef.current = {scope: stateScope, rev: res.revision};
        if (persistUid) {
          getSyncCoordinator().publishEvent(persistUid, 'state_updated', {revision: res.revision});
        }
      });
    };
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      commitSave(state);
    }, 150);
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
        commitSave(state);
      }
    };
  }, [state, stateScope, targetScope]);

  // Apply light/dark theme cleanly
  useEffect(() => {
    if (!state) return;
    const apply = () => {
      const mode = state.settings.theme;
      const isDark =
        mode === 'dark' ||
        (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.classList.toggle('dark', isDark);
      const metas = document.querySelectorAll('meta[name="theme-color"]');
      metas.forEach((meta) => meta.setAttribute('content', isDark ? '#0B0F19' : '#EEF1F7'));
    };
    apply();
    if (state.settings.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [state?.settings.theme]);

  useEffect(() => {
    if (state) document.documentElement.lang = state.settings.language;
  }, [state?.settings.language]);

  // Auto-lock after configured inactivity
  useEffect(() => {
    if (!state?.settings.lockEnabled || !state.settings.lockPinHash) return;
    const touch = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('pointerdown', touch, {passive: true});
    window.addEventListener('keydown', touch, {passive: true});
    const timer = window.setInterval(() => {
      const timeoutMs = Math.max(1, state.settings.lockTimeoutMin || 5) * 60_000;
      if (!locked && Date.now() - lastActivityRef.current > timeoutMs) {
        setLocked(true);
      }
    }, 15_000);
    return () => {
      window.removeEventListener('pointerdown', touch);
      window.removeEventListener('keydown', touch);
      window.clearInterval(timer);
    };
  }, [state?.settings.lockEnabled, state?.settings.lockPinHash, state?.settings.lockTimeoutMin, locked]);

  // Real automatic in-app active time tracker (strictly MY LIFE OS foreground minutes only)
  useEffect(() => {
    if (!state) return;
    const addLaunch = () => {
      const today = todayISO();
      setState((prev) => {
        if (!prev) return prev;
        const dw = resetWellbeingAlertsIfNewDay(prev.digitalWellbeing, today);
        const selfApp = dw.apps.find((a) => a.isSelfApp || a.id === 'app_my_life_os');
        if (!selfApp) return prev;
        const logs = [...dw.logs];
        const idx = logs.findIndex((l) => l.appId === selfApp.id && l.date === today && l.source === 'in_app_auto');
        const nowIso = new Date().toISOString();
        if (idx >= 0) {
          logs[idx] = {...logs[idx], launches: logs[idx].launches + 1, updatedAt: nowIso};
        } else {
          logs.push({
            id: genId('ulog'),
            appId: selfApp.id,
            date: today,
            minutes: 0,
            launches: 1,
            source: 'in_app_auto',
            updatedAt: nowIso,
          });
        }
        return {...prev, digitalWellbeing: {...dw, logs}};
      });
    };
    addLaunch();

    const tick = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const today = todayISO();
      setState((prev) => {
        if (!prev) return prev;
        const dw = resetWellbeingAlertsIfNewDay(prev.digitalWellbeing, today);
        const selfApp = dw.apps.find((a) => a.isSelfApp || a.id === 'app_my_life_os');
        if (!selfApp) return prev;
        const logs = [...dw.logs];
        const idx = logs.findIndex((l) => l.appId === selfApp.id && l.date === today && l.source === 'in_app_auto');
        const nowIso = new Date().toISOString();
        if (idx >= 0) {
          logs[idx] = {...logs[idx], minutes: logs[idx].minutes + 1, updatedAt: nowIso};
        } else {
          logs.push({
            id: genId('ulog'),
            appId: selfApp.id,
            date: today,
            minutes: 1,
            launches: 1,
            source: 'in_app_auto',
            updatedAt: nowIso,
          });
        }
        return {...prev, digitalWellbeing: {...dw, logs}};
      });
    }, 60_000);
    return () => window.clearInterval(tick);
  }, [Boolean(state)]);

  // Foreground Smart Reminders checker (Quiet Hours, 14 categories, Qaza pause, duplicate prevention)
  useEffect(() => {
    if (!state || state.reminders.length === 0) return;
    const check = () => {
      const now = new Date();
      const today = todayISO();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const dow = now.getDay();
      const key = `${today}-${hhmm}`;
      const quiet = isWithinQuietHours(hhmm, state.notificationCenter);

      const due = state.reminders.filter((r) => {
        if (!r.enabled || r.time !== hhmm || r.lastTriggeredKey === key) return false;
        if (r.category === 'qaza' && state.qaza.goals.remindersPaused) return false;
        const catKey = normalizeReminderCategoryKey(r.category);
        const catSetting = state.notificationCenter.categorySettings[catKey];
        if (catSetting && !catSetting.enabled) return false;
        if (r.repeat === 'once') return r.date === today;
        if (r.repeat === 'daily') return true;
        return r.weekdays.includes(dow);
      });

      if (due.length === 0) return;

      const newLogs = due.map((r) => ({
        id: genId('nlog'),
        reminderId: r.id,
        category: r.category,
        title: r.title,
        message: r.message,
        scheduledDate: today,
        scheduledTime: hhmm,
        status: 'fired' as const,
        priority: r.priority ?? 'normal',
        createdAt: now.toISOString(),
      }));

      for (const r of due) {
        const isHighSafe = r.category === 'safeMode' || r.priority === 'high';
        const allowSound = (r.sound ?? true) && state.settings.soundEnabled && (!quiet || isHighSafe);
        setToast(`${r.title}: ${r.message}`);
        if (allowSound) playSoftChime(true);
        if (!quiet || isHighSafe) triggerVibration(state.settings.vibrationEnabled);
        if (
          (!quiet || isHighSafe) &&
          state.settings.notificationsEnabled &&
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification(r.title, {body: r.message, icon: '/pwa-192x192.png'});
          } catch {
            // Ignore restricted Notification constructor on some browsers
          }
        }
      }

      setState((prev) =>
        prev
          ? {
              ...prev,
              reminders: prev.reminders.map((r) =>
                due.some((d) => d.id === r.id) ? {...r, lastTriggeredKey: key} : r,
              ),
              notificationCenter: {
                ...prev.notificationCenter,
                logs: [...newLogs, ...prev.notificationCenter.logs].slice(0, 200),
              },
            }
          : prev,
      );
      window.setTimeout(() => setToast(''), 6000);
    };
    const id = window.setInterval(check, 25_000);
    return () => window.clearInterval(id);
  }, [state]);

  const updateState = useCallback((fn: (prev: AppDataState) => AppDataState) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = fn(prev);
      const uid = activeAuthUidRef.current;
      if (next !== prev && uid && stateScopeRef.current === uid) {
        recordStateDeletions(uid, prev, next);
      }
      return next;
    });
  }, []);

  // Register centralized background audio callbacks at the App root so
  // progress, history, memorization loops, and sleep timers keep working
  // across every module navigation.
  useEffect(() => {
    return playbackService.registerHostCallbacks({
      onMusicProgress: (itemId, positionSec, durationSec, recordHistory) => {
        const safeSec = Math.max(0, Math.floor(positionSec));
        const safeDur = Math.max(0, Math.floor(durationSec));
        const nowIso = new Date().toISOString();
        updateState((prev) => {
          const item = prev.mediaCenter.items.find((x) => x.id === itemId);
          if (!item) return prev;
          return {
            ...prev,
            mediaCenter: {
              ...prev.mediaCenter,
              items: prev.mediaCenter.items.map((x) =>
                x.id === itemId
                  ? {
                      ...x,
                      lastPositionSec: safeSec,
                      durationSec: safeDur || x.durationSec,
                      lastPlayedAt: nowIso,
                      playCount: recordHistory ? x.playCount + 1 : x.playCount,
                    }
                  : x,
              ),
              history: recordHistory
                ? [
                    {
                      id: genId('mh'),
                      kind: 'music' as const,
                      itemId: item.id,
                      title: item.title,
                      subtitle: item.artist || item.album,
                      positionSec: safeSec,
                      playedAt: nowIso,
                    },
                    ...prev.mediaCenter.history.filter(
                      (h) => !(h.kind === 'music' && h.itemId === item.id),
                    ),
                  ].slice(0, 60)
                : prev.mediaCenter.history,
              musicPrefs: {...prev.mediaCenter.musicPrefs, lastItemId: item.id},
            },
          };
        });
      },
      onQuranPosition: (surahNumber, ayahNumber, recordHistory) => {
        const meta = SURAH_INDEX.find((s) => s.number === surahNumber);
        const nowIso = new Date().toISOString();
        updateState((prev) => ({
          ...prev,
          mediaCenter: {
            ...prev.mediaCenter,
            quranPrefs: {
              ...prev.mediaCenter.quranPrefs,
              lastSurah: surahNumber,
              lastAyah: ayahNumber,
            },
            history: recordHistory
              ? [
                  {
                    id: genId('mh'),
                    kind: 'quran' as const,
                    itemId: `surah:${surahNumber}:ayah:${ayahNumber}`,
                    title: meta
                      ? `${meta.number}. ${meta.nameEn} (${ayahNumber}-oyat)`
                      : `Surah ${surahNumber}:${ayahNumber}`,
                    subtitle: meta?.nameAr,
                    positionSec: ayahNumber,
                    playedAt: nowIso,
                  },
                  ...prev.mediaCenter.history.filter(
                    (h) => !(h.kind === 'quran' && h.itemId.startsWith(`surah:${surahNumber}:`)),
                  ),
                ].slice(0, 60)
              : prev.mediaCenter.history,
          },
        }));
      },
      onMemorizationLoopProgress: (memId, completedRepeats) => {
        updateState((prev) => ({
          ...prev,
          mediaCenter: {
            ...prev.mediaCenter,
            quranMemorization: prev.mediaCenter.quranMemorization.map((m) =>
              m.id === memId
                ? {
                    ...m,
                    completedRepeats: Math.max(m.completedRepeats + 1, completedRepeats),
                    updatedAt: new Date().toISOString(),
                  }
                : m,
            ),
          },
        }));
      },
      onSleepExpired: (type) => {
        updateState((prev) => ({
          ...prev,
          mediaCenter: {
            ...prev.mediaCenter,
            musicPrefs:
              type === 'music'
                ? {...prev.mediaCenter.musicPrefs, sleepMin: 0}
                : prev.mediaCenter.musicPrefs,
            quranPrefs:
              type === 'quran'
                ? {...prev.mediaCenter.quranPrefs, sleepMin: 0}
                : prev.mediaCenter.quranPrefs,
          },
        }));
        notify(
          type === 'quran'
            ? 'Uyqu taymeri yakunlandi — Qurʼon tilovati toʻxtatildi.'
            : 'Uyqu taymeri yakunlandi — musiqa toʻxtatildi.',
        );
      },
    });
  }, [notify, updateState]);

  const navigate = (next: NavSection) => {
    if (next === 'fitness') setBodySubTab('fitness');
    if (next === 'nutrition') setBodySubTab('nutrition');
    setSection(next);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const startFocusForTask = (taskTitle: string) => {
    setFocusLabel(taskTitle);
    navigate('focus');
  };

  if (!state) {
    return (
      <div className="min-h-[100dvh] lg-canvas flex items-center justify-center">
        <GlassLoadingIndicator size="lg" label="MY LIFE OS" />
      </div>
    );
  }

  if (locked && state.settings.lockEnabled && state.settings.lockPinHash) {
    return (
      <AppLockGate
        lang={state.settings.language}
        pinHash={state.settings.lockPinHash}
        onUnlock={() => {
          lastActivityRef.current = Date.now();
          setLocked(false);
        }}
      />
    );
  }

  const lang = state.settings.language;
  const labels = navLabels[lang];
  const t = copy[lang];
  const isDarkActive =
    state.settings.theme === 'dark' ||
    (state.settings.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const toggleThemeQuick = () => {
    updateState((prev) => ({
      ...prev,
      settings: {...prev.settings, theme: isDarkActive ? 'light' : 'dark'},
    }));
  };

  // Exact 5-tab mobile bottom nav: Home, Tasks, Habits, Learning, More
  const mobileTabs: {id: NavSection; label: string; icon: React.ComponentType<{className?: string}>}[] = [
    {id: 'dashboard', label: lang === 'uz' ? 'Asosiy' : labels.dashboard, icon: Home},
    {id: 'tasks', label: labels.tasks, icon: CheckSquare},
    {id: 'habits', label: labels.habits, icon: CalendarCheck},
    {id: 'learning', label: labels.learning, icon: BookOpen},
    {id: 'more', label: labels.more, icon: Grid2x2},
  ];

  const isPrimaryTab = PRIMARY_TAB_SECTIONS.includes(section);
  const moreActive = !isPrimaryTab || section === 'more';
  const activeGroup = findNavGroupForSection(section);
  const showQuickCapture = section !== 'focus' && section !== 'coach';
  const isLearningSub = ['ilmAcademy', 'englishAcademy', 'arabicAcademy', 'reading', 'media'].includes(section);
  const backTarget: NavSection = isLearningSub ? 'learning' : 'more';
  const backLabel =
    lang === 'uz'
      ? isLearningSub
        ? labels.learning
        : labels.more
      : isLearningSub
      ? labels.learning
      : labels.more;

  return (
    <GlassLanguageContext.Provider value={lang}>
    <div
      data-mini-player={hasMiniPlayer ? 'true' : 'false'}
      className="min-h-[100dvh] lg-canvas text-[var(--lg-text)] flex"
    >
      {/* Stage 1: Unused SVG #lg-liquid-refract filter removed; CSS edge-sheen replaces GPU-heavy displacement. */}

      {/* Desktop Liquid Glass Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 glass-chrome border-r border-[var(--lg-border-strong)] border-y-0 border-l-0 rounded-none sticky top-0 h-[100dvh]">
        <div className="px-5 h-16 flex items-center justify-between border-b border-[var(--lg-border)]">
          <span className="text-base font-bold tracking-tight text-[var(--lg-text)] whitespace-nowrap">
            MY LIFE OS
          </span>
          <GlassIconButton
            size="sm"
            label={lang === 'uz' ? 'Global qidiruv' : 'Global search'}
            onClick={() => setSearchOpen(true)}
          >
            <Search className="w-4 h-4" />
          </GlassIconButton>
        </div>
        <nav aria-label={t.primaryNav} className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.id} className="space-y-1">
              <p className="os-eyebrow px-3 pb-1 opacity-80">
                {lang === 'uz' ? group.titleUz : group.titleEn}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full min-h-[40px] px-3 rounded-full flex items-center gap-2.5 text-[13px] font-medium transition-all duration-180 active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                      active
                        ? 'lg-droplet text-[var(--lg-accent-nav-text)] font-semibold'
                        : 'text-[var(--lg-text-secondary)] hover:bg-[var(--lg-surface-subtle)] hover:text-[var(--lg-text)] border border-transparent'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 transition-transform duration-150 ${active ? 'scale-105' : ''}`} />
                    <span className="truncate">{labels[item.id]}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="p-3 border-t border-[var(--lg-border)] space-y-2">
          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={() => void install()}
              className="w-full min-h-[38px] px-3 rounded-xl glass-btn-secondary text-xs font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {t.installApp}
            </button>
          )}
          <div className="flex items-center justify-between gap-2 px-1">
            <button
              type="button"
              onClick={() =>
                updateState((prev) => ({
                  ...prev,
                  settings: {...prev.settings, language: lang === 'uz' ? 'en' : 'uz'},
                }))
              }
              className="min-h-[36px] px-3 rounded-xl glass-btn-ghost text-xs font-medium cursor-pointer"
            >
              {lang === 'uz' ? 'UZ / EN' : 'EN / UZ'}
            </button>
            <GlassIconButton
              size="sm"
              label={lang === 'uz' ? 'Mavzuni almashtirish' : 'Toggle theme'}
              onClick={toggleThemeQuick}
            >
              {isDarkActive ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </GlassIconButton>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Floating Glass Mobile Header with scroll-aware elevation */}
        <header className="lg:hidden sticky top-0 z-30 px-2.5 sm:px-3 pt-[var(--os-header-pad-top)]">
          <div
            className={`h-[52px] px-2.5 sm:px-3.5 rounded-[18px] glass-chrome flex items-center justify-between gap-1.5 sm:gap-2 ${
              scrolled ? 'glass-toolbar-scrolled border-[var(--lg-border-strong)]' : ''
            }`}
          >
            <span className="min-w-0 truncate text-[14px] sm:text-[15px] font-bold tracking-tight text-[var(--lg-text)]">
              MY LIFE OS
            </span>
            <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
              <GlassIconButton
                size="sm"
                label={lang === 'uz' ? 'Qidiruv' : 'Search'}
                onClick={() => setSearchOpen(true)}
              >
                <Search className="w-4 h-4" />
              </GlassIconButton>
              <button
                type="button"
                onClick={() => navigate('coach')}
                aria-label={labels.coach}
                className={`min-h-[36px] px-2.5 sm:px-3 rounded-full flex items-center gap-1 text-xs font-semibold cursor-pointer whitespace-nowrap transition-all active:scale-95 ${
                  section === 'coach'
                    ? 'glass-btn-primary'
                    : 'lg-droplet text-[var(--lg-accent-nav-text)] hover:brightness-105'
                }`}
              >
                <Bot className="w-4 h-4 shrink-0" />
                <span>AI</span>
              </button>
              <GlassIconButton
                size="sm"
                label={labels.account}
                variant={section === 'account' ? 'primary' : 'ghost'}
                onClick={() => navigate('account')}
              >
                <Cloud className="w-4 h-4" />
              </GlassIconButton>
              <GlassIconButton
                size="sm"
                label={lang === 'uz' ? 'Mavzuni almashtirish' : 'Toggle theme'}
                onClick={toggleThemeQuick}
              >
                {isDarkActive ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </GlassIconButton>
            </div>
          </div>
        </header>

        {/* Scrollable Content with safe clearance above floating bottom nav & persistent mini-player */}
        <main
          key={section}
          className={`flex-1 w-full ${
            section === 'dashboard' ? 'max-w-6xl' : 'max-w-5xl'
          } mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-[calc(var(--os-dock-bottom)+1.25rem)] lg:pb-[calc(var(--os-desktop-dock-bottom)+3.5rem)] animate-view-enter space-y-4`}
        >
          {!isPrimaryTab && (
            <GlassBackBar
              backLabel={backLabel}
              groupLabel={activeGroup ? (lang === 'uz' ? activeGroup.titleUz : activeGroup.titleEn) : undefined}
              currentLabel={labels[section]}
              onBack={() => navigate(backTarget)}
            />
          )}
          {section === 'dashboard' && <DashboardView state={state} onUpdate={updateState} onNavigate={navigate} />}
          {section === 'tasks' && <PlannerView state={state} onUpdate={updateState} onStartFocus={startFocusForTask} />}
          {section === 'habits' && <HabitsView state={state} onUpdate={updateState} />}
          {section === 'focus' && <FocusView state={state} onUpdate={updateState} initialLabel={focusLabel} />}
          {section === 'review' && <ReviewView state={state} onUpdate={updateState} />}
          {section === 'reminders' && <RemindersView state={state} onUpdate={updateState} />}
          {section === 'fitness' && (
            <div className="space-y-4">
              <div className="lg:hidden">
                <GlassTabBar
                  activeId={bodySubTab}
                  onChange={(id) => setBodySubTab(id as 'fitness' | 'nutrition')}
                  tabs={[
                    {id: 'fitness', label: labels.fitness},
                    {id: 'nutrition', label: labels.nutrition},
                  ]}
                />
              </div>
              {bodySubTab === 'nutrition' ? (
                <NutritionView state={state} onUpdate={updateState} />
              ) : (
                <FitnessView state={state} onUpdate={updateState} />
              )}
            </div>
          )}
          {section === 'nutrition' && <NutritionView state={state} onUpdate={updateState} />}
          {section === 'learning' && <LearningView state={state} onUpdate={updateState} onNavigate={navigate} />}
          {section === 'ilmAcademy' && (
            <IlmAcademyView state={state} onUpdate={updateState} onNavigateApp={navigate} />
          )}
          {section === 'brain' && <SecondBrainView state={state} onUpdate={updateState} onNavigate={navigate} />}
          {section === 'reading' && <ReadingTrackerView state={state} onUpdate={updateState} onNavigate={navigate} />}
          {section === 'media' && <MediaCenterView state={state} onUpdate={updateState} />}
          {section === 'skills' && <SkillTreeView state={state} onUpdate={updateState} />}
          {section === 'projects' && <ProjectManagerView state={state} onUpdate={updateState} />}
          {section === 'decisions' && <DecisionJournalView state={state} onUpdate={updateState} />}
          {section === 'timeAudit' && <TimeAuditView state={state} onUpdate={updateState} />}
          {section === 'antiProcrastination' && <AntiProcrastinationView state={state} onUpdate={updateState} />}
          {section === 'archive' && <PersonalArchiveView state={state} onUpdate={updateState} />}
          {section === 'timeline' && <LifeTimelineView state={state} onUpdate={updateState} />}
          {section === 'journal' && <JournalView state={state} onUpdate={updateState} />}
          {section === 'finance' && <FinanceView state={state} onUpdate={updateState} />}
          {section === 'goals' && <GoalsView state={state} onUpdate={updateState} />}
          {section === 'stats' && <StatsView state={state} />}
          {section === 'coach' && <CoachView state={state} onUpdate={updateState} />}
          {section === 'englishAcademy' && (
            <div className="os-page">
              <GlassPageHeader
                eyebrow={lang === 'uz' ? 'CEFR A1–C1 · 6 koʻnikma · Multilevel tayyorgarlik' : 'CEFR A1–C1 · 6 Skills · Multilevel Prep'}
                title={labels.englishAcademy}
              />
              <EnglishAcademyView state={state} onUpdate={updateState} />
            </div>
          )}
          {section === 'arabicAcademy' && (
            <div className="os-page">
              <GlassPageHeader
                eyebrow={
                  lang === 'uz'
                    ? 'CEFR A1–C2 · Modern Standard Arabic (الفصحى)'
                    : 'CEFR A1–C2 · Modern Standard Arabic (MSA)'
                }
                title={labels.arabicAcademy}
              />
              <ArabicAcademyView state={state} onUpdate={updateState} />
            </div>
          )}
          {section === 'safeMode' && <SafeModeView state={state} onUpdate={updateState} onNavigate={navigate} />}
          {section === 'wellbeing' && <DigitalWellbeingView state={state} onUpdate={updateState} />}
          {section === 'qaza' && <QazaTrackerView state={state} onUpdate={updateState} />}
          {section === 'account' && (
            <AccountView
              state={state}
              lang={lang}
              isOnline={isOnline}
              authReady={cloudAccount.authReady}
              user={cloudAccount.user}
              profile={cloudAccount.profile}
              privateAccount={cloudAccount.privateAccount}
              syncMeta={cloudAccount.syncMeta}
              syncStatus={cloudAccount.syncStatus}
              syncError={cloudAccount.syncError}
              lastSyncIso={cloudAccount.lastSyncIso}
              syncToggles={cloudAccount.syncToggles}
              conflicts={cloudAccount.conflicts}
              hasCloudData={cloudAccount.hasCloudData}
              migrationProgress={cloudAccount.migrationProgress}
              onProfileUpdated={cloudAccount.setProfile}
              onLanguageChange={(nextLang) =>
                updateState((prev) => ({...prev, settings: {...prev.settings, language: nextLang}}))
              }
              onThemeChange={(nextTheme) =>
                updateState((prev) => ({...prev, settings: {...prev.settings, theme: nextTheme}}))
              }
              onToggleModule={cloudAccount.toggleModule}
              onManualSync={cloudAccount.manualSync}
              onStartMigration={cloudAccount.startMigration}
              onResolveConflict={cloudAccount.resolveConflict}
              onRefreshAuth={cloudAccount.refreshAuthState}
              onNotify={notify}
            />
          )}
          {section === 'settings' && (
            <SettingsView
              state={state}
              activeUid={activeUid}
              onUpdate={updateState}
              onReplaceAll={setState}
              onNavigate={navigate}
            />
          )}

          {section === 'more' && (
            <div className="os-page">
              <GlassPageHeader
                eyebrow={lang === 'uz' ? 'Barcha modullar' : 'All modules'}
                title={labels.more}
                subtitle={
                  lang === 'uz'
                    ? 'Boʻlimlar mantiqiy guruhlarga ajratilgan'
                    : 'Organized by life category'
                }
              />
              <div className="space-y-5">
                {NAV_GROUPS.map((group) => {
                  const groupItems = group.items.filter(
                    (item) => !PRIMARY_TAB_SECTIONS.includes(item.id),
                  );
                  if (groupItems.length === 0) return null;
                  return (
                    <section key={group.id} className="space-y-2.5">
                      <h2 className="os-eyebrow px-1">
                        {lang === 'uz' ? group.titleUz : group.titleEn}
                      </h2>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {groupItems.map((item) => {
                          const Icon = item.icon;
                          return (
                            <Card
                              key={item.id}
                              interactive
                              className="p-0 overflow-hidden"
                            >
                              <button
                                type="button"
                                onClick={() => navigate(item.id)}
                                className="w-full min-h-[60px] px-3.5 py-3 flex items-center gap-3 text-left cursor-pointer"
                              >
                                <span className="w-10 h-10 rounded-[14px] lg-droplet text-[var(--lg-accent-nav-text)] flex items-center justify-center shrink-0">
                                  <Icon className="w-[18px] h-[18px]" />
                                </span>
                                <span className="text-[13px] font-semibold text-[var(--lg-text)] leading-tight line-clamp-2">
                                  {labels[item.id]}
                                </span>
                              </button>
                            </Card>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Quick Capture FAB on main screens */}
      {showQuickCapture && (
        <QuickCaptureFAB state={state} onUpdate={updateState} />
      )}

      {/* Global Search Modal */}
      <GlobalSearchModal
        open={searchOpen}
        state={state}
        onClose={() => setSearchOpen(false)}
        onNavigate={navigate}
        onUpdate={updateState}
      />

      {/* Floating Liquid Glass Mobile Bottom Nav (Home, Tasks, Habits, Learning, More) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 px-3 pb-[var(--os-nav-pad-bottom)] pointer-events-none">
        <div className="max-w-md mx-auto pointer-events-auto">
          <GlassNavigationBar
            ariaLabel={t.mobileNav}
            items={mobileTabs.map((item) => ({
              id: item.id,
              label: item.label,
              icon: item.icon,
              active: item.id === 'more' ? moreActive : section === item.id,
            }))}
            onSelect={(id) => navigate(id as NavSection)}
          />
        </div>
      </div>

      {/* Persistent Global Audio Mini-Player & Expanded Player (mounted outside MediaCenterView) */}
      <GlobalMiniPlayer lang={lang} />
      <ExpandedPlayerModal lang={lang} onOpenMediaCenter={navigate} />

      {/* Reminder Toast */}
      <GlassToast message={toast || null} tone="accent" />

      {/* Offline Banner */}
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className={`fixed bottom-[var(--os-dock-bottom)] lg:bottom-[var(--os-desktop-dock-bottom)] left-4 lg:left-[calc(16rem+1.5rem)] lg:right-auto lg:max-w-sm z-30 px-3.5 py-2 rounded-[14px] glass-elevated border border-amber-500/40 text-[var(--lg-warning)] text-xs font-medium leading-snug transition-[bottom] duration-200 ${
            showQuickCapture ? 'right-[calc(1rem+var(--os-fab-size)+var(--os-chrome-gap))]' : 'right-4'
          }`}
        >
          {t.offlineBanner}
        </div>
      )}

      {cloudAccount.authReady && cloudAccount.user && cloudAccount.profile && !cloudAccount.profile.onboardingCompleted && (
        <OnboardingWelcomeModal
          user={cloudAccount.user}
          profile={cloudAccount.profile}
          lang={lang}
          isOnline={isOnline}
          onProfileSaved={cloudAccount.setProfile}
          onLanguageChange={(nextLang) =>
            updateState((prev) => ({...prev, settings: {...prev.settings, language: nextLang}}))
          }
          onThemeChange={(nextTheme) =>
            updateState((prev) => ({...prev, settings: {...prev.settings, theme: nextTheme}}))
          }
          onNotify={notify}
        />
      )}
    </div>
    </GlassLanguageContext.Provider>
  );
}
