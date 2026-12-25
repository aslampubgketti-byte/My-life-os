import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Archive,
  BarChart3,
  Bell,
  BookMarked,
  BookOpen,
  Bot,
  Brain,
  CalendarCheck,
  CalendarRange,
  CheckSquare,
  ChevronRight,
  Clapperboard,
  Clock,
  Download,
  Dumbbell,
  FolderKanban,
  GitBranch,
  GraduationCap,
  Grid2x2,
  History,
  Home,
  Languages,
  Layers,
  Moon,
  NotebookPen,
  Play,
  Scale,
  Search,
  Settings,
  Shield,
  Smartphone,
  Sun,
  Target,
  Timer,
  Utensils,
  Wallet,
} from 'lucide-react';
import {AppDataState, NavSection} from './types';
import {loadAppState, saveAppState} from './lib/db';
import {applySmartDailyReset, genId, todayISO} from './lib/utils';
import {
  isWithinQuietHours,
  normalizeReminderCategoryKey,
  resetWellbeingAlertsIfNewDay,
} from './lib/safeModeEngine';
import {playSoftChime, triggerVibration} from './lib/crypto';
import {copy, navLabels} from './lib/i18n';
import {useOnlineStatus, usePWAInstall} from './hooks/usePWA';
import {DashboardView} from './components/DashboardView';
import {PlannerView} from './components/PlannerView';
import {HabitsView} from './components/HabitsView';
import {FitnessView} from './components/FitnessView';
import {NutritionView} from './components/NutritionView';
import {LearningView} from './components/LearningView';
import {SecondBrainView} from './components/SecondBrainView';
import {ReadingTrackerView} from './components/ReadingTrackerView';
import {MediaCenterView} from './components/MediaCenterView';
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
import {QuickCaptureFAB} from './components/QuickCapture';
import {GlobalSearchModal} from './components/GlobalSearchModal';
import {AppLockGate} from './components/AppLockGate';
import {Card} from './components/ui';
import {
  GlassIconButton,
  GlassLoadingIndicator,
  GlassNavigationBar,
  GlassToast,
} from './components/glass';

export default function App() {
  const [state, setState] = useState<AppDataState | null>(null);
  const [section, setSection] = useState<NavSection>('dashboard');
  const [bodySubTab, setBodySubTab] = useState<'fitness' | 'nutrition'>('fitness');
  const [focusLabel, setFocusLabel] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [locked, setLocked] = useState(false);
  const [toast, setToast] = useState('');
  const lastActivityRef = useRef<number>(Date.now());

  const isOnline = useOnlineStatus();
  const {isInstallable, isInstalled, install} = usePWAInstall();

  // Initial load + Smart Daily Reset + Lock check
  useEffect(() => {
    void loadAppState().then((loaded) => {
      const {next} = applySmartDailyReset(loaded);
      setState(next);
      if (next.settings.lockEnabled && next.settings.lockPinHash) {
        setLocked(true);
      }
    });
  }, []);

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

  // Persist changes locally to IndexedDB + localStorage fallback
  useEffect(() => {
    if (!state) return;
    const id = window.setTimeout(() => {
      void saveAppState(state);
    }, 150);
    return () => window.clearTimeout(id);
  }, [state]);

  // Apply light/dark theme cleanly
  useEffect(() => {
    if (!state) return;
    const apply = () => {
      const mode = state.settings.theme;
      const isDark =
        mode === 'dark' ||
        (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.classList.toggle('dark', isDark);
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', isDark ? '#0B0D10' : '#F4F6F8');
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
    setState((prev) => (prev ? fn(prev) : prev));
  }, []);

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

  const sidebarItems: {id: NavSection; label: string; icon: React.ComponentType<{className?: string}>}[] = [
    {id: 'dashboard', label: labels.dashboard, icon: Home},
    {id: 'tasks', label: labels.tasks, icon: CheckSquare},
    {id: 'habits', label: labels.habits, icon: CalendarCheck},
    {id: 'learning', label: labels.learning, icon: BookOpen},
    {id: 'ilmAcademy', label: labels.ilmAcademy, icon: Layers},
    {id: 'englishAcademy', label: labels.englishAcademy, icon: GraduationCap},
    {id: 'arabicAcademy', label: labels.arabicAcademy, icon: Languages},
    {id: 'brain', label: labels.brain, icon: Brain},
    {id: 'reading', label: labels.reading, icon: BookMarked},
    {id: 'media', label: labels.media, icon: Clapperboard},
    {id: 'skills', label: labels.skills, icon: GitBranch},
    {id: 'projects', label: labels.projects, icon: FolderKanban},
    {id: 'decisions', label: labels.decisions, icon: Scale},
    {id: 'timeAudit', label: labels.timeAudit, icon: Clock},
    {id: 'antiProcrastination', label: labels.antiProcrastination, icon: Play},
    {id: 'focus', label: labels.focus, icon: Timer},
    {id: 'fitness', label: labels.fitness, icon: Dumbbell},
    {id: 'nutrition', label: labels.nutrition, icon: Utensils},
    {id: 'finance', label: labels.finance, icon: Wallet},
    {id: 'goals', label: labels.goals, icon: Target},
    {id: 'archive', label: labels.archive, icon: Archive},
    {id: 'timeline', label: labels.timeline, icon: History},
    {id: 'review', label: labels.review, icon: CalendarRange},
    {id: 'reminders', label: labels.reminders, icon: Bell},
    {id: 'journal', label: labels.journal, icon: NotebookPen},
    {id: 'stats', label: labels.stats, icon: BarChart3},
    {id: 'coach', label: labels.coach, icon: Bot},
    {id: 'safeMode', label: labels.safeMode, icon: Shield},
    {id: 'wellbeing', label: labels.wellbeing, icon: Smartphone},
    {id: 'qaza', label: labels.qaza, icon: Moon},
    {id: 'settings', label: labels.settings, icon: Settings},
  ];

  // Exact requested 5-tab mobile bottom nav: Home, Tasks, Habits, Learning, More
  const mobileTabs: {id: NavSection; label: string; icon: React.ComponentType<{className?: string}>}[] = [
    {id: 'dashboard', label: labels.dashboard, icon: Home},
    {id: 'tasks', label: labels.tasks, icon: CheckSquare},
    {id: 'habits', label: labels.habits, icon: CalendarCheck},
    {id: 'learning', label: labels.learning, icon: BookOpen},
    {id: 'more', label: labels.more, icon: Grid2x2},
  ];

  const moreActive = [
    'more',
    'brain',
    'reading',
    'media',
    'skills',
    'projects',
    'decisions',
    'timeAudit',
    'antiProcrastination',
    'archive',
    'timeline',
    'focus',
    'fitness',
    'nutrition',
    'review',
    'reminders',
    'journal',
    'finance',
    'goals',
    'stats',
    'coach',
    'ilmAcademy',
    'englishAcademy',
    'arabicAcademy',
    'safeMode',
    'wellbeing',
    'qaza',
    'settings',
  ].includes(section);

  return (
    <div className="min-h-[100dvh] lg-canvas text-[var(--lg-text)] flex">
      {/* Desktop Liquid Glass Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 glass-chrome border-r border-[var(--lg-border)] border-y-0 border-l-0 rounded-none sticky top-0 h-[100dvh]">
        <div className="px-5 h-16 flex items-center justify-between border-b border-[var(--lg-border)]">
          <span className="text-base font-bold tracking-tight text-[var(--lg-text)] whitespace-nowrap">
            MY LIFE OS
          </span>
          <GlassIconButton
            size="sm"
            label="Global search"
            onClick={() => setSearchOpen(true)}
          >
            <Search className="w-4 h-4" />
          </GlassIconButton>
        </div>
        <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full min-h-[40px] px-3 rounded-[12px] flex items-center gap-3 text-sm font-medium transition-all duration-150 cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[var(--lg-accent-soft)] text-[var(--lg-accent)] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] border border-[var(--lg-accent-border)]'
                    : 'text-[var(--lg-text-secondary)] hover:bg-[var(--lg-surface-subtle)] hover:text-[var(--lg-text)] border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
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
              label="Toggle theme"
              onClick={toggleThemeQuick}
            >
              {isDarkActive ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </GlassIconButton>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Floating Glass Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 px-3 pt-2 pt-safe">
          <div className="h-[52px] px-3.5 rounded-[18px] glass-chrome flex items-center justify-between gap-2">
            <span className="text-[15px] font-bold tracking-tight text-[var(--lg-text)] whitespace-nowrap shrink-0">
              MY LIFE OS
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <GlassIconButton size="sm" label="Search" onClick={() => setSearchOpen(true)}>
                <Search className="w-4 h-4" />
              </GlassIconButton>
              <button
                type="button"
                onClick={() => navigate('coach')}
                aria-label={labels.coach}
                className={`min-h-[36px] px-2.5 rounded-xl flex items-center gap-1 text-xs font-semibold cursor-pointer whitespace-nowrap transition-all ${
                  section === 'coach'
                    ? 'glass-btn-primary'
                    : 'bg-[var(--lg-accent-soft)] text-[var(--lg-accent)] border border-[var(--lg-accent-border)]'
                }`}
              >
                <Bot className="w-4 h-4 shrink-0" />
                <span>AI</span>
              </button>
              <GlassIconButton size="sm" label="Toggle theme" onClick={toggleThemeQuick}>
                {isDarkActive ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </GlassIconButton>
            </div>
          </div>
        </header>

        {/* Scrollable Content with safe clearance above floating bottom nav */}
        <main key={section} className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-28 lg:pb-12 animate-view-enter">
          {section === 'dashboard' && <DashboardView state={state} onUpdate={updateState} onNavigate={navigate} />}
          {section === 'tasks' && <PlannerView state={state} onUpdate={updateState} onStartFocus={startFocusForTask} />}
          {section === 'habits' && <HabitsView state={state} onUpdate={updateState} />}
          {section === 'focus' && <FocusView state={state} onUpdate={updateState} initialLabel={focusLabel} />}
          {section === 'review' && <ReviewView state={state} onUpdate={updateState} />}
          {section === 'reminders' && <RemindersView state={state} onUpdate={updateState} />}
          {section === 'fitness' && (
            <div className="space-y-4">
              <div className="lg:hidden inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-white/5">
                <button
                  type="button"
                  onClick={() => setBodySubTab('fitness')}
                  className={`min-h-[36px] px-4 rounded-lg text-xs font-medium cursor-pointer ${
                    bodySubTab === 'fitness' ? 'glass-surface text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {labels.fitness}
                </button>
                <button
                  type="button"
                  onClick={() => setBodySubTab('nutrition')}
                  className={`min-h-[36px] px-4 rounded-lg text-xs font-medium cursor-pointer ${
                    bodySubTab === 'nutrition' ? 'glass-surface text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {labels.nutrition}
                </button>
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
            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {lang === 'uz' ? 'CEFR A1–C1 · 6 koʻnikma · Multilevel tayyorgarlik' : 'CEFR A1–C1 · 6 Skills · Multilevel Prep'}
                </p>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
                  {labels.englishAcademy}
                </h1>
              </div>
              <EnglishAcademyView state={state} onUpdate={updateState} />
            </div>
          )}
          {section === 'arabicAcademy' && (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {lang === 'uz'
                    ? 'CEFR A1–C2 · Modern Standard Arabic (الفصحى) · Oʻzbekcha izohlar'
                    : 'CEFR A1–C2 · Modern Standard Arabic (MSA) · Uzbek explanations'}
                </p>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
                  {labels.arabicAcademy}
                </h1>
              </div>
              <ArabicAcademyView state={state} onUpdate={updateState} />
            </div>
          )}
          {section === 'safeMode' && <SafeModeView state={state} onUpdate={updateState} onNavigate={navigate} />}
          {section === 'wellbeing' && <DigitalWellbeingView state={state} onUpdate={updateState} />}
          {section === 'qaza' && <QazaTrackerView state={state} onUpdate={updateState} />}
          {section === 'settings' && (
            <SettingsView state={state} onUpdate={updateState} onReplaceAll={setState} />
          )}

          {section === 'more' && (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">{labels.more}</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'uz' ? 'Barcha boʻlimlar, modullar va sozlamalar' : 'All modules and settings'}
                </p>
              </div>
              <Card className="divide-y divide-[var(--lg-border)] overflow-hidden">
                {[
                  {id: 'coach' as NavSection, label: labels.coach, icon: Bot},
                  {id: 'ilmAcademy' as NavSection, label: labels.ilmAcademy, icon: Layers},
                  {id: 'englishAcademy' as NavSection, label: labels.englishAcademy, icon: GraduationCap},
                  {id: 'arabicAcademy' as NavSection, label: labels.arabicAcademy, icon: Languages},
                  {id: 'brain' as NavSection, label: labels.brain, icon: Brain},
                  {id: 'reading' as NavSection, label: labels.reading, icon: BookMarked},
                  {id: 'media' as NavSection, label: labels.media, icon: Clapperboard},
                  {id: 'skills' as NavSection, label: labels.skills, icon: GitBranch},
                  {id: 'projects' as NavSection, label: labels.projects, icon: FolderKanban},
                  {id: 'decisions' as NavSection, label: labels.decisions, icon: Scale},
                  {id: 'timeAudit' as NavSection, label: labels.timeAudit, icon: Clock},
                  {id: 'antiProcrastination' as NavSection, label: labels.antiProcrastination, icon: Play},
                  {id: 'archive' as NavSection, label: labels.archive, icon: Archive},
                  {id: 'timeline' as NavSection, label: labels.timeline, icon: History},
                  {id: 'focus' as NavSection, label: labels.focus, icon: Timer},
                  {id: 'review' as NavSection, label: labels.review, icon: CalendarRange},
                  {id: 'reminders' as NavSection, label: labels.reminders, icon: Bell},
                  {id: 'safeMode' as NavSection, label: labels.safeMode, icon: Shield},
                  {id: 'wellbeing' as NavSection, label: labels.wellbeing, icon: Smartphone},
                  {id: 'qaza' as NavSection, label: labels.qaza, icon: Moon},
                  {id: 'fitness' as NavSection, label: labels.fitness, icon: Dumbbell},
                  {id: 'nutrition' as NavSection, label: labels.nutrition, icon: Utensils},
                  {id: 'journal' as NavSection, label: labels.journal, icon: NotebookPen},
                  {id: 'finance' as NavSection, label: labels.finance, icon: Wallet},
                  {id: 'goals' as NavSection, label: labels.goals, icon: Target},
                  {id: 'stats' as NavSection, label: labels.stats, icon: BarChart3},
                  {id: 'settings' as NavSection, label: labels.settings, icon: Settings},
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(item.id)}
                      className="w-full min-h-[52px] px-4 flex items-center justify-between gap-3 text-left hover:bg-[var(--lg-surface-subtle)] transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-3 text-sm font-medium text-[var(--lg-text)]">
                        <Icon className="w-5 h-5 text-[var(--lg-accent)]" />
                        {item.label}
                      </span>
                      <ChevronRight className="w-4 h-4 text-[var(--lg-text-muted)]" />
                    </button>
                  );
                })}
              </Card>
            </div>
          )}
        </main>
      </div>

      {/* Quick Capture FAB on main screens */}
      {section !== 'focus' && section !== 'coach' && (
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
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 px-3 pb-2.5 pb-safe pointer-events-none">
        <div className="max-w-md mx-auto pointer-events-auto">
          <GlassNavigationBar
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

      {/* Reminder Toast */}
      <GlassToast message={toast || null} tone="accent" />

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-24 left-4 z-30 px-3.5 py-2 rounded-[14px] glass-elevated border border-amber-500/40 text-amber-500 dark:text-amber-300 text-xs font-medium">
          {t.offlineBanner}
        </div>
      )}
    </div>
  );
}
