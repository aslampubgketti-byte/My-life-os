import {
  AppDataState,
  DashboardPreferences,
  DashboardWidgetId,
  DigitalWellbeingState,
  EnglishAcademyState,
  GeminiAIState,
  GeminiMessage,
  NotificationCategoryKey,
  NotificationCenterState,
  QazaState,
  SafeModeState,
} from '../types';
import {DEFAULT_EXERCISES, DEFAULT_WORSHIP_ITEMS} from '../data/defaults';

const DB_NAME = 'my_life_os_db';
const DB_VERSION = 5;
const STORE_NAME = 'state';
const STATE_KEY = 'primary_state';
const LS_FALLBACK_KEY = 'my_life_os_state_v1';

export const DEFAULT_DASHBOARD_WIDGETS: DashboardWidgetId[] = [
  'overviewStats',
  'disciplineSummary',
  'smartInsights',
  'priorityOverview',
  'lifeAreas',
  'weeklyChart',
  'checklist',
  'quickNotes',
  'shortcuts',
];

export const DEFAULT_SAFE_KEYWORDS = ['porn', 'pornography', 'sex', 'sexual', 'kiss'];

export const ALL_NOTIFICATION_CATEGORIES: NotificationCategoryKey[] = [
  'prayer',
  'qaza',
  'task',
  'habit',
  'english',
  'arabic',
  'workout',
  'reading',
  'focus',
  'dailyPlan',
  'weeklyReview',
  'goals',
  'wellbeing',
  'safeMode',
];

export function createDefaultSafeMode(): SafeModeState {
  const now = new Date().toISOString();
  return {
    enabled: true,
    sensitivity: 'medium',
    keywords: DEFAULT_SAFE_KEYWORDS.map((term, idx) => ({
      id: `sm_def_${idx + 1}`,
      term,
      enabled: true,
      isDefault: true,
      createdAt: now,
    })),
    excludedKeywords: [],
    excludedApps: [],
    events: [],
    accessibilityConnected: false,
  };
}

export function createDefaultDigitalWellbeing(): DigitalWellbeingState {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  return {
    dailyPhoneLimitMin: 180,
    alertsEnabled: true,
    lastAlertDate: today,
    alertThresholdsFired: [],
    apps: [
      {
        id: 'app_my_life_os',
        appName: 'MY LIFE OS',
        packageName: 'uz.mylifeos.app',
        category: 'Productivity',
        isSelfApp: true,
        createdAt: now,
      },
    ],
    logs: [],
    limitEvents: [],
  };
}

export function createDefaultQaza(): QazaState {
  return {
    initialEstimates: {
      bomdod: 0,
      peshin: 0,
      asr: 0,
      shom: 0,
      xufton: 0,
    },
    logs: [],
    goals: {
      dailyGoal: 0,
      weeklyGoal: 0,
      monthlyGoal: 0,
      remindersPaused: false,
    },
  };
}

export function createDefaultNotificationCenter(): NotificationCenterState {
  const categorySettings = {} as NotificationCenterState['categorySettings'];
  for (const cat of ALL_NOTIFICATION_CATEGORIES) {
    categorySettings[cat] = {
      enabled: true,
      sound: true,
      priority: cat === 'safeMode' || cat === 'prayer' ? 'high' : 'normal',
    };
  }
  return {
    categorySettings,
    quietHoursEnabled: false,
    quietStart: '22:30',
    quietEnd: '05:30',
    logs: [],
  };
}

export function createDefaultGeminiAI(): GeminiAIState {
  return {
    enabled: true,
    contextSharing: true,
    dailyLimit: 40,
    approvedContextAreas: {
      goals: true,
      tasks: true,
      learning: true,
      vocabulary: true,
      schedule: true,
      fitness: false,
      notes: false,
    },
    messages: [],
    usageLog: [],
  };
}

export function createDefaultEnglishAcademy(): EnglishAcademyState {
  const emptySkill = () => ({sessions: 0, minutes: 0, xp: 0});
  return {
    currentLevel: 'B1',
    targetLevel: 'B2',
    targetExamDate: '',
    dailyStudyMin: 45,
    preferredActivities: ['speaking', 'listening', 'writing', 'reading', 'vocabulary', 'shadowing'],
    placementCompleted: false,
    xp: 0,
    streakDays: 0,
    completedMissionIds: [],
    completedLessonIds: [],
    unlockedBadges: [],
    skillStats: {
      speaking: emptySkill(),
      listening: emptySkill(),
      writing: emptySkill(),
      reading: emptySkill(),
      vocabulary: emptySkill(),
      shadowing: emptySkill(),
    },
    speakingSessions: [],
    writingDrafts: [],
    listeningAttempts: [],
    readingAttempts: [],
    shadowingSessions: [],
    vocabMeta: {},
  };
}

export const DEFAULT_LIFE_AREAS = [
  'annualGoals',
  'quarterlyGoals',
  'monthlyGoals',
  'tasks',
  'habits',
  'education',
  'fitness',
  'finance',
  'islamic',
  'projects',
  'reading',
  'skills',
];

export const DEFAULT_TIME_CATEGORIES = [
  'Education',
  'Work',
  'Worship',
  'Exercise',
  'Personal',
  'Rest',
  'Entertainment',
  'Other',
];

export function createDefaultDashboardPrefs(): DashboardPreferences {
  return {
    widgetOrder: [...DEFAULT_DASHBOARD_WIDGETS],
    hiddenWidgets: [],
    layout: 'standard',
    visibleAreas: [...DEFAULT_LIFE_AREAS],
  };
}

export function createInitialState(): AppDataState {
  return {
    version: 5,
    settings: {
      language: 'uz',
      theme: 'light',
      dailyWaterGoalMl: 2000,
      dailyEnglishGoalMin: 30,
      dailyLearningGoalMin: 60,
      dailyAvailableMinutes: 360,
      timeFormat: '24h',
      weekStartDay: 'mon',
      soundEnabled: true,
      vibrationEnabled: true,
      notificationsEnabled: false,
      lockEnabled: false,
      lockTimeoutMin: 5,
      aiPrivacyAccepted: false,
      defaultCurrency: 'UZS',
    },
    tasks: [],
    habits: [],
    exercises: DEFAULT_EXERCISES,
    workoutPlans: [],
    workoutLogs: [],
    bodyWeights: [],
    meals: [],
    waterLogs: [],
    englishVocab: [],
    englishGrammar: [],
    englishPractice: [],
    arabicLearnedLetters: [],
    arabicVocab: [],
    arabicLogs: [],
    generalTopics: [],
    books: [],
    readingSessions: [],
    readingGoals: {
      annualBooksGoal: 12,
      monthlyBooksGoal: 1,
      dailyPagesGoal: 20,
    },
    studySessions: [],
    islamicNotes: [],
    worshipItems: DEFAULT_WORSHIP_ITEMS,
    journalEntries: [],
    transactions: [],
    financialGoals: [],
    assets: [],
    workSkillLogs: [],
    goals: [],
    coachMessages: [],
    focusSessions: [],
    quickCaptures: [],
    reminders: [],
    weeklyReviews: [],
    recentSearches: [],
    dashboardPrefs: createDefaultDashboardPrefs(),
    brainNotes: [],
    skills: [],
    skillPracticeLogs: [],
    projects: [],
    projectTasks: [],
    projectMilestones: [],
    projectTemplates: [],
    decisions: [],
    timeRecords: [],
    timeCategories: [...DEFAULT_TIME_CATEGORIES],
    archiveFiles: [],
    timelineEntries: [],
    antiProcrastinationTasks: [],
    safeMode: createDefaultSafeMode(),
    digitalWellbeing: createDefaultDigitalWellbeing(),
    qaza: createDefaultQaza(),
    notificationCenter: createDefaultNotificationCenter(),
    geminiAI: createDefaultGeminiAI(),
    englishAcademy: createDefaultEnglishAcademy(),
  };
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function mergeWithDefaults(raw: Partial<AppDataState>): AppDataState {
  const base = createInitialState();
  const rawPrefs = raw.dashboardPrefs;
  const widgetOrder =
    rawPrefs && Array.isArray(rawPrefs.widgetOrder) && rawPrefs.widgetOrder.length > 0
      ? Array.from(new Set([...rawPrefs.widgetOrder, ...DEFAULT_DASHBOARD_WIDGETS]))
      : [...DEFAULT_DASHBOARD_WIDGETS];

  const {multiAI: legacyMultiAI, ...cleanRaw} = raw as Partial<AppDataState> & {multiAI?: unknown};

  return {
    ...base,
    ...cleanRaw,
    version: 5,
    settings: {
      ...base.settings,
      ...(raw.settings ?? {}),
    },
    exercises: Array.isArray(raw.exercises) && raw.exercises.length > 0 ? raw.exercises : base.exercises,
    worshipItems: Array.isArray(raw.worshipItems) && raw.worshipItems.length > 0 ? raw.worshipItems : base.worshipItems,
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
    habits: Array.isArray(raw.habits) ? raw.habits : [],
    workoutPlans: Array.isArray(raw.workoutPlans) ? raw.workoutPlans : [],
    workoutLogs: Array.isArray(raw.workoutLogs) ? raw.workoutLogs : [],
    bodyWeights: Array.isArray(raw.bodyWeights) ? raw.bodyWeights : [],
    meals: Array.isArray(raw.meals) ? raw.meals : [],
    waterLogs: Array.isArray(raw.waterLogs) ? raw.waterLogs : [],
    englishVocab: Array.isArray(raw.englishVocab) ? raw.englishVocab : [],
    englishGrammar: Array.isArray(raw.englishGrammar) ? raw.englishGrammar : [],
    englishPractice: Array.isArray(raw.englishPractice) ? raw.englishPractice : [],
    arabicLearnedLetters: Array.isArray(raw.arabicLearnedLetters) ? raw.arabicLearnedLetters : [],
    arabicVocab: Array.isArray(raw.arabicVocab) ? raw.arabicVocab : [],
    arabicLogs: Array.isArray(raw.arabicLogs) ? raw.arabicLogs : [],
    generalTopics: Array.isArray(raw.generalTopics) ? raw.generalTopics : [],
    books: Array.isArray(raw.books) ? raw.books : [],
    readingSessions: Array.isArray(raw.readingSessions) ? raw.readingSessions : [],
    readingGoals: {
      ...base.readingGoals,
      ...(raw.readingGoals ?? {}),
    },
    studySessions: Array.isArray(raw.studySessions) ? raw.studySessions : [],
    islamicNotes: Array.isArray(raw.islamicNotes) ? raw.islamicNotes : [],
    journalEntries: Array.isArray(raw.journalEntries) ? raw.journalEntries : [],
    transactions: Array.isArray(raw.transactions) ? raw.transactions : [],
    financialGoals: Array.isArray(raw.financialGoals) ? raw.financialGoals : [],
    assets: Array.isArray(raw.assets) ? raw.assets : [],
    workSkillLogs: Array.isArray(raw.workSkillLogs) ? raw.workSkillLogs : [],
    goals: Array.isArray(raw.goals) ? raw.goals : [],
    coachMessages: Array.isArray(raw.coachMessages) ? raw.coachMessages : [],
    focusSessions: Array.isArray(raw.focusSessions) ? raw.focusSessions : [],
    quickCaptures: Array.isArray(raw.quickCaptures) ? raw.quickCaptures : [],
    reminders: Array.isArray(raw.reminders) ? raw.reminders : [],
    weeklyReviews: Array.isArray(raw.weeklyReviews) ? raw.weeklyReviews : [],
    recentSearches: Array.isArray(raw.recentSearches) ? raw.recentSearches : [],
    dashboardPrefs: {
      widgetOrder,
      hiddenWidgets: Array.isArray(rawPrefs?.hiddenWidgets) ? rawPrefs.hiddenWidgets : [],
      layout: rawPrefs?.layout === 'compact' ? 'compact' : 'standard',
      visibleAreas:
        Array.isArray(rawPrefs?.visibleAreas) && rawPrefs.visibleAreas.length > 0
          ? rawPrefs.visibleAreas
          : [...DEFAULT_LIFE_AREAS],
    },
    brainNotes: Array.isArray(raw.brainNotes) ? raw.brainNotes : [],
    skills: Array.isArray(raw.skills) ? raw.skills : [],
    skillPracticeLogs: Array.isArray(raw.skillPracticeLogs) ? raw.skillPracticeLogs : [],
    projects: Array.isArray(raw.projects) ? raw.projects : [],
    projectTasks: Array.isArray(raw.projectTasks) ? raw.projectTasks : [],
    projectMilestones: Array.isArray(raw.projectMilestones) ? raw.projectMilestones : [],
    projectTemplates: Array.isArray(raw.projectTemplates) ? raw.projectTemplates : [],
    decisions: Array.isArray(raw.decisions) ? raw.decisions : [],
    timeRecords: Array.isArray(raw.timeRecords) ? raw.timeRecords : [],
    timeCategories:
      Array.isArray(raw.timeCategories) && raw.timeCategories.length > 0
        ? raw.timeCategories
        : [...DEFAULT_TIME_CATEGORIES],
    archiveFiles: Array.isArray(raw.archiveFiles) ? raw.archiveFiles : [],
    timelineEntries: Array.isArray(raw.timelineEntries) ? raw.timelineEntries : [],
    antiProcrastinationTasks: Array.isArray(raw.antiProcrastinationTasks) ? raw.antiProcrastinationTasks : [],
    safeMode: (() => {
      const def = createDefaultSafeMode();
      const s = raw.safeMode;
      if (!s || typeof s !== 'object') return def;
      return {
        enabled: typeof s.enabled === 'boolean' ? s.enabled : def.enabled,
        sensitivity: s.sensitivity === 'low' || s.sensitivity === 'high' ? s.sensitivity : 'medium',
        keywords: Array.isArray(s.keywords) ? s.keywords : def.keywords,
        excludedKeywords: Array.isArray(s.excludedKeywords) ? s.excludedKeywords : [],
        excludedApps: Array.isArray(s.excludedApps) ? s.excludedApps : [],
        events: Array.isArray(s.events) ? s.events : [],
        accessibilityConnected: Boolean(s.accessibilityConnected),
      };
    })(),
    digitalWellbeing: (() => {
      const def = createDefaultDigitalWellbeing();
      const dw = raw.digitalWellbeing;
      if (!dw || typeof dw !== 'object') return def;
      const apps = Array.isArray(dw.apps) && dw.apps.length > 0 ? dw.apps : def.apps;
      const hasSelf = apps.some((a) => a.isSelfApp || a.id === 'app_my_life_os');
      return {
        dailyPhoneLimitMin: typeof dw.dailyPhoneLimitMin === 'number' && dw.dailyPhoneLimitMin > 0 ? dw.dailyPhoneLimitMin : def.dailyPhoneLimitMin,
        alertsEnabled: typeof dw.alertsEnabled === 'boolean' ? dw.alertsEnabled : def.alertsEnabled,
        lastAlertDate: typeof dw.lastAlertDate === 'string' ? dw.lastAlertDate : def.lastAlertDate,
        alertThresholdsFired: Array.isArray(dw.alertThresholdsFired) ? dw.alertThresholdsFired : [],
        apps: hasSelf ? apps : [def.apps[0], ...apps],
        logs: Array.isArray(dw.logs) ? dw.logs : [],
        limitEvents: Array.isArray(dw.limitEvents) ? dw.limitEvents : [],
      };
    })(),
    qaza: (() => {
      const def = createDefaultQaza();
      const q = raw.qaza;
      if (!q || typeof q !== 'object') return def;
      return {
        initialEstimates: {
          bomdod: Math.max(0, Number(q.initialEstimates?.bomdod) || 0),
          peshin: Math.max(0, Number(q.initialEstimates?.peshin) || 0),
          asr: Math.max(0, Number(q.initialEstimates?.asr) || 0),
          shom: Math.max(0, Number(q.initialEstimates?.shom) || 0),
          xufton: Math.max(0, Number(q.initialEstimates?.xufton) || 0),
        },
        logs: Array.isArray(q.logs) ? q.logs : [],
        goals: {
          dailyGoal: Math.max(0, Number(q.goals?.dailyGoal) || 0),
          weeklyGoal: Math.max(0, Number(q.goals?.weeklyGoal) || 0),
          monthlyGoal: Math.max(0, Number(q.goals?.monthlyGoal) || 0),
          remindersPaused: Boolean(q.goals?.remindersPaused),
        },
      };
    })(),
    notificationCenter: (() => {
      const def = createDefaultNotificationCenter();
      const nc = raw.notificationCenter;
      if (!nc || typeof nc !== 'object') return def;
      const mergedCats = {...def.categorySettings};
      if (nc.categorySettings && typeof nc.categorySettings === 'object') {
        for (const cat of ALL_NOTIFICATION_CATEGORIES) {
          const incoming = nc.categorySettings[cat];
          if (incoming) {
            mergedCats[cat] = {
              enabled: typeof incoming.enabled === 'boolean' ? incoming.enabled : true,
              sound: typeof incoming.sound === 'boolean' ? incoming.sound : true,
              priority: incoming.priority === 'low' || incoming.priority === 'high' ? incoming.priority : 'normal',
            };
          }
        }
      }
      return {
        categorySettings: mergedCats,
        quietHoursEnabled: Boolean(nc.quietHoursEnabled),
        quietStart: typeof nc.quietStart === 'string' ? nc.quietStart : def.quietStart,
        quietEnd: typeof nc.quietEnd === 'string' ? nc.quietEnd : def.quietEnd,
        logs: Array.isArray(nc.logs) ? nc.logs : [],
      };
    })(),
    geminiAI: (() => {
      const def = createDefaultGeminiAI();
      const ga = (raw.geminiAI ?? legacyMultiAI) as Record<string, unknown> | undefined;
      if (!ga || typeof ga !== 'object') return def;

      const rawMsgs = Array.isArray(ga.messages) ? ga.messages : [];
      const messages: GeminiMessage[] = [];
      for (const m of rawMsgs) {
        if (!m || typeof m !== 'object') continue;
        const msg = m as Record<string, unknown>;
        if (msg.role !== 'user' && typeof msg.provider === 'string' && msg.provider !== 'gemini') continue;
        const textVal =
          typeof msg.text === 'string'
            ? msg.text
            : Array.isArray(msg.results)
            ? (msg.results as {provider?: string; ok?: boolean; reply?: string}[])
                .find((r) => r.provider === 'gemini' && r.ok && r.reply)?.reply || ''
            : '';
        if (!textVal) continue;
        messages.push({
          id: typeof msg.id === 'string' ? msg.id : `gm_${messages.length}`,
          role: msg.role === 'user' ? 'user' : 'assistant',
          taskType: typeof msg.taskType === 'string' ? (msg.taskType as GeminiMessage['taskType']) : 'coach',
          text: textVal,
          model: typeof msg.model === 'string' ? msg.model : undefined,
          source: msg.source === 'local' ? 'local' : msg.source === 'error' ? 'error' : 'gemini',
          createdAt: typeof msg.createdAt === 'string' ? msg.createdAt : new Date().toISOString(),
        });
      }

      const rawUsage = Array.isArray(ga.usageLog) ? ga.usageLog : [];
      const usageLog = rawUsage
        .filter((u): u is Record<string, unknown> => Boolean(u) && typeof u === 'object' && (!('provider' in u) || (u as {provider?: string}).provider === 'gemini'))
        .map((u, idx) => ({
          id: typeof u.id === 'string' ? u.id : `gu_${idx}`,
          date: typeof u.date === 'string' ? u.date : new Date().toISOString().slice(0, 10),
          model: typeof u.model === 'string' ? u.model : 'gemini-helium',
          inputTokens: Number(u.inputTokens) || 0,
          outputTokens: Number(u.outputTokens) || 0,
          taskType: (typeof u.taskType === 'string' ? u.taskType : 'coach') as GeminiMessage['taskType'],
        }));

      const cs = ga.contextSharing;
      const contextSharing =
        typeof cs === 'boolean'
          ? cs
          : cs && typeof cs === 'object' && typeof (cs as {gemini?: unknown}).gemini === 'boolean'
          ? Boolean((cs as {gemini: boolean}).gemini)
          : def.contextSharing;

      const dailyLimit =
        typeof ga.dailyLimit === 'number' && ga.dailyLimit >= 5 && ga.dailyLimit <= 200
          ? Math.round(ga.dailyLimit)
          : def.dailyLimit;

      return {
        enabled: typeof ga.enabled === 'boolean' ? ga.enabled : def.enabled,
        contextSharing,
        dailyLimit,
        approvedContextAreas: {
          ...def.approvedContextAreas,
          ...((ga.approvedContextAreas && typeof ga.approvedContextAreas === 'object'
            ? ga.approvedContextAreas
            : {}) as Partial<GeminiAIState['approvedContextAreas']>),
        },
        messages: messages.slice(-80),
        usageLog: usageLog.slice(0, 200),
      };
    })(),
    englishAcademy: (() => {
      const def = createDefaultEnglishAcademy();
      const ea = raw.englishAcademy;
      if (!ea || typeof ea !== 'object') return def;
      return {
        ...def,
        currentLevel: ea.currentLevel ?? def.currentLevel,
        targetLevel: ea.targetLevel ?? def.targetLevel,
        targetExamDate: typeof ea.targetExamDate === 'string' ? ea.targetExamDate : def.targetExamDate,
        dailyStudyMin: typeof ea.dailyStudyMin === 'number' ? ea.dailyStudyMin : def.dailyStudyMin,
        placementCompleted: Boolean(ea.placementCompleted),
        placementScore: typeof ea.placementScore === 'number' ? ea.placementScore : undefined,
        xp: typeof ea.xp === 'number' ? ea.xp : 0,
        streakDays: typeof ea.streakDays === 'number' ? ea.streakDays : 0,
        lastStudyDate: typeof ea.lastStudyDate === 'string' ? ea.lastStudyDate : undefined,
        preferredActivities:
          Array.isArray(ea.preferredActivities) && ea.preferredActivities.length > 0
            ? ea.preferredActivities
            : def.preferredActivities,
        completedMissionIds: Array.isArray(ea.completedMissionIds) ? ea.completedMissionIds : [],
        completedLessonIds: Array.isArray(ea.completedLessonIds) ? ea.completedLessonIds : [],
        unlockedBadges: Array.isArray(ea.unlockedBadges) ? ea.unlockedBadges : [],
        skillStats: {
          speaking: ea.skillStats?.speaking ?? def.skillStats.speaking,
          listening: ea.skillStats?.listening ?? def.skillStats.listening,
          writing: ea.skillStats?.writing ?? def.skillStats.writing,
          reading: ea.skillStats?.reading ?? def.skillStats.reading,
          vocabulary: ea.skillStats?.vocabulary ?? def.skillStats.vocabulary,
          shadowing: ea.skillStats?.shadowing ?? def.skillStats.shadowing,
        },
        speakingSessions: Array.isArray(ea.speakingSessions) ? ea.speakingSessions : [],
        writingDrafts: Array.isArray(ea.writingDrafts) ? ea.writingDrafts : [],
        listeningAttempts: Array.isArray(ea.listeningAttempts) ? ea.listeningAttempts : [],
        readingAttempts: Array.isArray(ea.readingAttempts) ? ea.readingAttempts : [],
        shadowingSessions: Array.isArray(ea.shadowingSessions) ? ea.shadowingSessions : [],
        vocabMeta: ea.vocabMeta && typeof ea.vocabMeta === 'object' ? ea.vocabMeta : {},
      };
    })(),
  };
}

export function dedupeById<T extends {id: string}>(existing: T[], incoming: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of existing) map.set(item.id, item);
  for (const item of incoming) map.set(item.id, item);
  return Array.from(map.values());
}

export function mergeBackupStates(current: AppDataState, incoming: AppDataState): AppDataState {
  return {
    ...current,
    settings: {
      ...current.settings,
      ...incoming.settings,
    },
    tasks: dedupeById(current.tasks, incoming.tasks),
    habits: dedupeById(current.habits, incoming.habits),
    exercises: dedupeById(current.exercises, incoming.exercises),
    workoutPlans: dedupeById(current.workoutPlans, incoming.workoutPlans),
    workoutLogs: dedupeById(current.workoutLogs, incoming.workoutLogs),
    bodyWeights: dedupeById(current.bodyWeights, incoming.bodyWeights),
    meals: dedupeById(current.meals, incoming.meals),
    waterLogs: (() => {
      const m = new Map<string, {date: string; ml: number}>();
      for (const w of current.waterLogs) m.set(w.date, w);
      for (const w of incoming.waterLogs) {
        const prev = m.get(w.date);
        m.set(w.date, prev ? {date: w.date, ml: Math.max(prev.ml, w.ml)} : w);
      }
      return Array.from(m.values());
    })(),
    englishVocab: dedupeById(current.englishVocab, incoming.englishVocab),
    englishGrammar: dedupeById(current.englishGrammar, incoming.englishGrammar),
    englishPractice: dedupeById(current.englishPractice, incoming.englishPractice),
    arabicLearnedLetters: Array.from(new Set([...current.arabicLearnedLetters, ...incoming.arabicLearnedLetters])),
    arabicVocab: dedupeById(current.arabicVocab, incoming.arabicVocab),
    arabicLogs: dedupeById(current.arabicLogs, incoming.arabicLogs),
    generalTopics: dedupeById(current.generalTopics, incoming.generalTopics),
    books: dedupeById(current.books, incoming.books),
    readingSessions: dedupeById(current.readingSessions, incoming.readingSessions),
    readingGoals: incoming.readingGoals ?? current.readingGoals,
    studySessions: dedupeById(current.studySessions, incoming.studySessions),
    islamicNotes: dedupeById(current.islamicNotes, incoming.islamicNotes),
    worshipItems: dedupeById(current.worshipItems, incoming.worshipItems),
    journalEntries: dedupeById(current.journalEntries, incoming.journalEntries),
    transactions: dedupeById(current.transactions, incoming.transactions),
    financialGoals: dedupeById(current.financialGoals, incoming.financialGoals),
    assets: dedupeById(current.assets, incoming.assets),
    workSkillLogs: dedupeById(current.workSkillLogs, incoming.workSkillLogs),
    goals: dedupeById(current.goals, incoming.goals),
    coachMessages: dedupeById(current.coachMessages, incoming.coachMessages),
    focusSessions: dedupeById(current.focusSessions, incoming.focusSessions),
    quickCaptures: dedupeById(current.quickCaptures, incoming.quickCaptures),
    reminders: dedupeById(current.reminders, incoming.reminders),
    weeklyReviews: dedupeById(current.weeklyReviews, incoming.weeklyReviews),
    recentSearches: Array.from(new Set([...current.recentSearches, ...incoming.recentSearches])).slice(0, 12),
    dashboardPrefs: incoming.dashboardPrefs ?? current.dashboardPrefs,
    brainNotes: dedupeById(current.brainNotes, incoming.brainNotes),
    skills: dedupeById(current.skills, incoming.skills),
    skillPracticeLogs: dedupeById(current.skillPracticeLogs, incoming.skillPracticeLogs),
    projects: dedupeById(current.projects, incoming.projects),
    projectTasks: dedupeById(current.projectTasks, incoming.projectTasks),
    projectMilestones: dedupeById(current.projectMilestones, incoming.projectMilestones),
    projectTemplates: dedupeById(current.projectTemplates, incoming.projectTemplates),
    decisions: dedupeById(current.decisions, incoming.decisions),
    timeRecords: dedupeById(current.timeRecords, incoming.timeRecords),
    timeCategories: Array.from(new Set([...current.timeCategories, ...incoming.timeCategories])),
    archiveFiles: dedupeById(current.archiveFiles, incoming.archiveFiles),
    timelineEntries: dedupeById(current.timelineEntries, incoming.timelineEntries),
    antiProcrastinationTasks: dedupeById(current.antiProcrastinationTasks, incoming.antiProcrastinationTasks),
    safeMode: {
      ...current.safeMode,
      ...incoming.safeMode,
      keywords: dedupeById(current.safeMode.keywords, incoming.safeMode.keywords),
      excludedKeywords: Array.from(new Set([...current.safeMode.excludedKeywords, ...incoming.safeMode.excludedKeywords])),
      excludedApps: Array.from(new Set([...current.safeMode.excludedApps, ...incoming.safeMode.excludedApps])),
      events: dedupeById(current.safeMode.events, incoming.safeMode.events),
    },
    digitalWellbeing: {
      ...current.digitalWellbeing,
      ...incoming.digitalWellbeing,
      apps: dedupeById(current.digitalWellbeing.apps, incoming.digitalWellbeing.apps),
      logs: (() => {
        const m = new Map<string, DigitalWellbeingState['logs'][number]>();
        for (const l of current.digitalWellbeing.logs) m.set(`${l.appId}_${l.date}_${l.source}`, l);
        for (const l of incoming.digitalWellbeing.logs) {
          const k = `${l.appId}_${l.date}_${l.source}`;
          const prev = m.get(k);
          m.set(k, prev && prev.minutes > l.minutes ? prev : l);
        }
        return Array.from(m.values());
      })(),
      limitEvents: dedupeById(current.digitalWellbeing.limitEvents, incoming.digitalWellbeing.limitEvents),
    },
    qaza: {
      initialEstimates: {
        bomdod: Math.max(current.qaza.initialEstimates.bomdod, incoming.qaza.initialEstimates.bomdod),
        peshin: Math.max(current.qaza.initialEstimates.peshin, incoming.qaza.initialEstimates.peshin),
        asr: Math.max(current.qaza.initialEstimates.asr, incoming.qaza.initialEstimates.asr),
        shom: Math.max(current.qaza.initialEstimates.shom, incoming.qaza.initialEstimates.shom),
        xufton: Math.max(current.qaza.initialEstimates.xufton, incoming.qaza.initialEstimates.xufton),
      },
      logs: dedupeById(current.qaza.logs, incoming.qaza.logs),
      goals: incoming.qaza.goals ?? current.qaza.goals,
    },
    notificationCenter: {
      ...current.notificationCenter,
      ...incoming.notificationCenter,
      categorySettings: {
        ...current.notificationCenter.categorySettings,
        ...incoming.notificationCenter.categorySettings,
      },
      logs: dedupeById(current.notificationCenter.logs, incoming.notificationCenter.logs),
    },
    geminiAI: {
      ...current.geminiAI,
      ...incoming.geminiAI,
      messages: dedupeById(current.geminiAI.messages, incoming.geminiAI.messages),
      usageLog: dedupeById(current.geminiAI.usageLog, incoming.geminiAI.usageLog),
    },
    englishAcademy: {
      ...current.englishAcademy,
      ...incoming.englishAcademy,
      xp: Math.max(current.englishAcademy.xp, incoming.englishAcademy.xp),
      streakDays: Math.max(current.englishAcademy.streakDays, incoming.englishAcademy.streakDays),
      completedMissionIds: Array.from(new Set([...current.englishAcademy.completedMissionIds, ...incoming.englishAcademy.completedMissionIds])),
      completedLessonIds: Array.from(new Set([...current.englishAcademy.completedLessonIds, ...incoming.englishAcademy.completedLessonIds])),
      unlockedBadges: Array.from(new Set([...current.englishAcademy.unlockedBadges, ...incoming.englishAcademy.unlockedBadges])),
      speakingSessions: dedupeById(current.englishAcademy.speakingSessions, incoming.englishAcademy.speakingSessions),
      writingDrafts: dedupeById(current.englishAcademy.writingDrafts, incoming.englishAcademy.writingDrafts),
      listeningAttempts: dedupeById(current.englishAcademy.listeningAttempts, incoming.englishAcademy.listeningAttempts),
      readingAttempts: dedupeById(current.englishAcademy.readingAttempts, incoming.englishAcademy.readingAttempts),
      shadowingSessions: dedupeById(current.englishAcademy.shadowingSessions, incoming.englishAcademy.shadowingSessions),
      vocabMeta: {...current.englishAcademy.vocabMeta, ...incoming.englishAcademy.vocabMeta},
    },
  };
}

export interface BackupPreview {
  exportedAt?: string;
  version: number;
  counts: {
    tasks: number;
    habits: number;
    workouts: number;
    notesAndJournal: number;
    learningItems: number;
    transactions: number;
    goals: number;
    focusSessions: number;
    reminders: number;
    brainNotes: number;
    projects: number;
    skills: number;
    decisions: number;
    timeRecords: number;
    assets: number;
    archiveFiles: number;
    timelineEntries: number;
    safeKeywords: number;
    safeEvents: number;
    wellbeingApps: number;
    qazaLogs: number;
    academyDrafts: number;
  };
  state: AppDataState;
}

export function parseBackupWithPreview(parsed: unknown): BackupPreview | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const obj = parsed as {version?: number; exportedAt?: string; data?: Partial<AppDataState>} & Partial<AppDataState>;
  const rawState = obj.data && typeof obj.data === 'object' ? obj.data : obj;
  if (typeof rawState.version !== 'number' && !Array.isArray(rawState.tasks) && !Array.isArray(rawState.habits)) {
    return null;
  }
  const state = mergeWithDefaults(rawState);
  return {
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : undefined,
    version: state.version,
    counts: {
      tasks: state.tasks.length,
      habits: state.habits.length,
      workouts: state.workoutLogs.length,
      notesAndJournal: state.journalEntries.length + state.quickCaptures.length + state.islamicNotes.length,
      learningItems: state.englishVocab.length + state.arabicVocab.length + state.generalTopics.length + state.books.length,
      transactions: state.transactions.length,
      goals: state.goals.length + state.financialGoals.length,
      focusSessions: state.focusSessions.length,
      reminders: state.reminders.length,
      brainNotes: state.brainNotes.length,
      projects: state.projects.length,
      skills: state.skills.length,
      decisions: state.decisions.length,
      timeRecords: state.timeRecords.length,
      assets: state.assets.length,
      archiveFiles: state.archiveFiles.length,
      timelineEntries: state.timelineEntries.length,
      safeKeywords: state.safeMode.keywords.length,
      safeEvents: state.safeMode.events.length,
      wellbeingApps: state.digitalWellbeing.apps.length,
      qazaLogs: state.qaza.logs.length,
      academyDrafts: state.englishAcademy.writingDrafts.length + state.englishAcademy.speakingSessions.length,
    },
    state,
  };
}

export async function loadAppState(): Promise<AppDataState> {
  try {
    const db = await openDB();
    const record = await new Promise<Partial<AppDataState> | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(STATE_KEY);
      req.onsuccess = () => resolve(req.result as Partial<AppDataState> | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (record && typeof record === 'object') {
      return mergeWithDefaults(record);
    }
  } catch {
    // Fallback to localStorage below
  }
  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (raw) {
      return mergeWithDefaults(JSON.parse(raw) as Partial<AppDataState>);
    }
  } catch {
    // Ignore parse error
  }
  return createInitialState();
}

export async function saveAppState(state: AppDataState): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const req = tx.objectStore(STORE_NAME).put(state, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // Fallback ensures local copy
  }
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(state));
  } catch {
    // Quota reached (archive binaries are in separate IndexedDB blob DB)
  }
}

export async function clearAllAppData(): Promise<AppDataState> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const req = tx.objectStore(STORE_NAME).delete(STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // Ignore
  }
  try {
    localStorage.removeItem(LS_FALLBACK_KEY);
  } catch {
    // Ignore
  }
  const fresh = createInitialState();
  await saveAppState(fresh);
  return fresh;
}

export function validateImportedState(parsed: unknown): AppDataState | null {
  return parseBackupWithPreview(parsed)?.state ?? null;
}
