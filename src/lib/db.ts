import {
  AiConversation,
  AIMemoryItem,
  AppDataState,
  ArabicAcademyState,
  DashboardPreferences,
  DashboardWidgetId,
  DigitalWellbeingState,
  EnglishAcademyState,
  FitnessModuleState,
  GeminiAIState,
  GeminiMessage,
  IlmAcademyState,
  LibraryModuleState,
  MediaCenterState,
  NotificationCategoryKey,
  NotificationCenterState,
  QazaState,
  SafeModeState,
} from '../types';
import {DEFAULT_WORSHIP_ITEMS} from '../data/defaults';
import {ENRICHED_EXERCISE_LIBRARY} from '../data/fitnessLibrary';

const DB_NAME = 'my_life_os_db';
const DB_VERSION = 5;
const STORE_NAME = 'state';
const STATE_KEY = 'primary_state';
const LS_FALLBACK_KEY = 'my_life_os_state_v1';

export const DEFAULT_DASHBOARD_WIDGETS: DashboardWidgetId[] = [
  'overviewStats',
  'checklist',
  'weeklyChart',
  'disciplineSummary',
  'smartInsights',
  'priorityOverview',
  'lifeAreas',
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
      habits: true,
      learning: true,
      arabic: true,
      ilm: true,
      vocabulary: true,
      books: true,
      schedule: true,
      projects: true,
      statistics: true,
      fitness: false,
      finance: false,
      journal: false,
      qaza: false,
      notes: false,
    },
    messages: [],
    conversations: [],
    activeConversationId: null,
    memories: [],
    usageLog: [],
    streamEnabled: true,
    fastMode: true,
    voiceLang: 'uz-UZ',
    autoSpeak: false,
    responseStyle: 'balanced',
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

export function createDefaultFitnessModule(): FitnessModuleState {
  return {
    activeSession: null,
    restDays: [0], // Sunday default rest day (user can change freely)
    savedMeals: [],
    waterEntries: [],
    recoveryLogs: [],
    coachMessages: [],
    settings: {
      unit: 'kg',
      defaultRestSec: 60,
      waterServingPresetsMl: [150, 250, 350, 500],
      showEstimatedNutrition: true,
      aiDataPermission: false,
      workoutRemindersEnabled: true,
      restRemindersEnabled: false,
      hydrationRemindersEnabled: false,
      reviewRemindersEnabled: false,
      activityRemindersEnabled: false,
    },
  };
}

export function createDefaultArabicAcademy(): ArabicAcademyState {
  const emptySkill = (level: ArabicAcademyState['currentLevel'] = 'A1') => ({
    level,
    sessions: 0,
    minutes: 0,
    correct: 0,
    total: 0,
    xp: 0,
  });
  return {
    currentLevel: 'A1',
    placementCompleted: false,
    currentLessonId: 'rule-fatha',
    xp: 0,
    streakDays: 0,
    totalStudyMin: 0,
    dailyActivity: {},
    completedRuleIds: [],
    completedGrammarIds: [],
    completedLessonIds: [],
    completedReadingIds: [],
    bookmarkedReadingIds: [],
    completedListeningIds: [],
    readingHighlights: [],
    vocabMeta: {},
    vocabCollections: ['Asosiy lugʻat', 'Sevimlilar'],
    personalNotes: {},
    speakingRecords: [],
    writingSubmissions: [],
    exerciseAttempts: [],
    assessmentResults: [],
    certificates: [],
    achievements: [],
    coachMessages: [],
    aiDataPermission: false,
    plan: {
      targetLevel: 'B1',
      dailyStudyMin: 25,
      priorities: ['alphabet', 'vocabulary', 'grammar', 'reading'],
      studyDays: [1, 2, 3, 4, 5, 6],
      preferredTime: '08:00',
    },
    skillStats: {
      alphabet: emptySkill('A1'),
      vocabulary: emptySkill('A1'),
      grammar: emptySkill('A1'),
      reading: emptySkill('A1'),
      listening: emptySkill('A1'),
      speaking: emptySkill('A1'),
      writing: emptySkill('A1'),
    },
  };
}

export function createDefaultIlmAcademy(): IlmAcademyState {
  const now = new Date().toISOString();
  return {
    courses: [
      {
        id: 'ilm-bridge-english',
        title: 'English Academy (Multilevel A1–C1)',
        description:
          'MY LIFE OS ichidagi mavjud Ingliz akademiyasiga bogʻlangan rasmiy yoʻl: Speaking, Listening, Writing, Reading, Vocabulary va Shadowing.',
        category: 'languages',
        difficulty: 'intermediate',
        objectives: [
          'Multilevel imtihon formatiga tayyorgarlik',
          '6 ta koʻnikmani alohida kuzatish',
        ],
        estimatedMin: 0,
        status: 'published',
        enrolled: true,
        bookmarked: false,
        isUserCreated: false,
        sourceNote: 'Linked to MY LIFE OS English Academy (no duplicated content).',
        linkedAcademy: 'english',
        modules: [],
        resources: [],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'ilm-bridge-arabic',
        title: 'Arab akademiyasi (MSA / الفصحى A1–C2)',
        description:
          'MY LIFE OS ichidagi mavjud Arab akademiyasiga bogʻlangan yoʻl: Alifbo, harakatlar, Nahv/Sarf, lugʻat, mutolaa, tinglash va yozish.',
        category: 'languages',
        difficulty: 'beginner',
        objectives: [
          'Zamonaviy adabiy arab tilini (الفصحى) bosqichma-bosqich oʻrganish',
          'Oʻzbekcha izohlar va RTL mashqlar',
        ],
        estimatedMin: 0,
        status: 'published',
        enrolled: true,
        bookmarked: false,
        isUserCreated: false,
        sourceNote: 'Linked to MY LIFE OS Arabic Academy (no duplicated content).',
        linkedAcademy: 'arabic',
        modules: [],
        resources: [],
        createdAt: now,
        updatedAt: now,
      },
    ],
    exercises: [],
    completedLessonIds: [],
    exerciseAttempts: [],
    assessmentResults: [],
    learningPaths: [
      {
        id: 'ilm-path-english',
        title: 'Ingliz tili yoʻl xaritasi (Multilevel)',
        description: 'Mavjud English Academy moduli bilan sinxronlangan maxsus til yoʻli.',
        startLevel: 'beginner',
        targetLevel: 'upper_intermediate',
        objectives: ['CEFR A1–C1 bosqichlarini muntazam oʻtish'],
        orderedCourseIds: ['ilm-bridge-english'],
        linkedAcademies: ['english'],
        milestones: [
          {id: 'ms-en-1', title: 'English Academy placement testini topshirish', linkedAcademy: 'english'},
        ],
        isCustom: false,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'ilm-path-arabic',
        title: 'Arab tili yoʻl xaritasi (الفصحى)',
        description: 'Mavjud Arabic Academy moduli bilan sinxronlangan maxsus til yoʻli.',
        startLevel: 'beginner',
        targetLevel: 'intermediate',
        objectives: ['Alifbo va harakatlardan Fusha matnlarigacha'],
        orderedCourseIds: ['ilm-bridge-arabic'],
        linkedAcademies: ['arabic'],
        milestones: [
          {id: 'ms-ar-1', title: '28 arab harfini oʻzlashtirish', linkedAcademy: 'arabic'},
        ],
        isCustom: false,
        createdAt: now,
        updatedAt: now,
      },
    ],
    srsCards: [],
    lessonNotes: [],
    bookmarkedResourceIds: [],
    dailyActivity: {},
    xp: 0,
    streakDays: 0,
    totalStudyMin: 0,
    achievements: [],
    coachMessages: [],
    aiDataPermission: false,
    reminders: {
      dailyLearningEnabled: false,
      dailyLearningTime: '08:00',
      unfinishedLessonEnabled: false,
      revisionEnabled: false,
      revisionTime: '19:00',
      assessmentEnabled: false,
      weeklyReviewEnabled: false,
      weeklyReviewDay: 0,
    },
    gamification: {
      leaderboardOptIn: false,
      displayName: 'Men',
      dailyGoalMin: 30,
    },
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

export function createDefaultLibraryState(): LibraryModuleState {
  return {
    collections: [],
    bookmarks: [],
    highlights: [],
    bookNotes: [],
    listeningSessions: [],
    archivedBookHistory: [],
    readerPrefs: {
      fontSize: 17,
      fontFamily: 'serif',
      lineHeight: 1.75,
      textAlign: 'left',
      theme: 'dark',
      fullscreenDefault: false,
    },
    recommendationPrefs: {
      enabled: true,
      interests: [],
    },
  };
}

export function createDefaultMediaCenter(): MediaCenterState {
  return {
    items: [],
    playlists: [],
    history: [],
    musicQueue: [],
    musicPrefs: {
      shuffle: false,
      repeat: 'off',
      playbackRate: 1,
      sleepMin: 0,
      eqEnabled: false,
      eqBass: 0,
      eqMid: 0,
      eqTreble: 0,
    },
    videoPrefs: {
      playbackRate: 1,
      subtitleSyncOffsetSec: 0,
      subtitleEnabled: true,
    },
    quranPrefs: {
      reciter: 'ar.alafasy',
      translation: 'uz.sodik',
      showTranslation: true,
      repeatMode: 'off',
      rangeFrom: 1,
      rangeTo: 7,
      playbackRate: 1,
      sleepMin: 0,
      arabicFontSize: 28,
      lastSurah: 1,
      lastAyah: 1,
    },
    quranBookmarks: [],
    quranNotes: [],
    quranMemorization: [],
    downloadedSurahs: [],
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
    exercises: ENRICHED_EXERCISE_LIBRARY,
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
    fitness: createDefaultFitnessModule(),
    arabicAcademy: createDefaultArabicAcademy(),
    ilmAcademy: createDefaultIlmAcademy(),
    library: createDefaultLibraryState(),
    mediaCenter: createDefaultMediaCenter(),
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
    exercises: (() => {
      if (!Array.isArray(raw.exercises) || raw.exercises.length === 0) return base.exercises;
      const libById = new Map(ENRICHED_EXERCISE_LIBRARY.map((item) => [item.id, item]));
      const merged = raw.exercises.map((ex) => {
        const ref = libById.get(ex.id);
        if (!ref) return ex;
        return {
          ...ref,
          ...ex,
          muscleGroups: ex.muscleGroups && ex.muscleGroups.length > 0 ? ex.muscleGroups : ref.muscleGroups,
          equipment: ex.equipment ?? ref.equipment,
          difficulty: ex.difficulty ?? ref.difficulty,
          instructions: ex.instructions ?? ref.instructions,
          technique: ex.technique ?? ref.technique,
          commonMistakes: ex.commonMistakes ?? ref.commonMistakes,
          safety: ex.safety ?? ref.safety,
        };
      });
      const existingIds = new Set(merged.map((x) => x.id));
      for (const ref of ENRICHED_EXERCISE_LIBRARY) {
        if (!existingIds.has(ref.id)) merged.push(ref);
      }
      return merged;
    })(),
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

      const rawConvs = Array.isArray(ga.conversations) ? ga.conversations : [];
      const conversations: AiConversation[] = [];
      for (const c of rawConvs) {
        if (!c || typeof c !== 'object') continue;
        const obj = c as Record<string, unknown>;
        if (typeof obj.id !== 'string' || !obj.id) continue;
        const convMsgs = Array.isArray(obj.messages)
          ? (obj.messages as GeminiMessage[]).filter(
              (m) => m && typeof m === 'object' && typeof m.id === 'string' && typeof m.text === 'string',
            )
          : [];
        const createdAt = typeof obj.createdAt === 'string' ? obj.createdAt : new Date().toISOString();
        const updatedAt = typeof obj.updatedAt === 'string' ? obj.updatedAt : createdAt;
        conversations.push({
          id: obj.id,
          title: typeof obj.title === 'string' && obj.title.trim() ? obj.title : 'Suhbat',
          mode: obj.mode === 'coach' || obj.mode === 'learning' ? obj.mode : 'general',
          archived: Boolean(obj.archived),
          createdAt,
          updatedAt,
          messages: convMsgs.slice(-120),
        });
      }

      // Lossless migration: move legacy flat messages[] into a separate conversation if no conversations exist yet
      if (conversations.length === 0 && messages.length > 0) {
        const firstUser = messages.find((m) => m.role === 'user');
        const legacyTitle = firstUser ? firstUser.text.slice(0, 44).trim() : 'Avvalgi suhbat';
        conversations.push({
          id: 'conv_legacy_migrated',
          title: legacyTitle || 'Avvalgi suhbat',
          mode: 'coach',
          archived: false,
          createdAt: messages[0].createdAt,
          updatedAt: messages[messages.length - 1].createdAt,
          messages: messages.slice(-120),
        });
      }

      const rawMems = Array.isArray(ga.memories) ? ga.memories : [];
      const memories: AIMemoryItem[] = rawMems
        .filter(
          (m): m is AIMemoryItem =>
            Boolean(m) &&
            typeof m === 'object' &&
            typeof (m as AIMemoryItem).id === 'string' &&
            typeof (m as AIMemoryItem).content === 'string' &&
            (m as AIMemoryItem).content.trim().length > 0,
        )
        .slice(0, 200);

      const activeId =
        typeof ga.activeConversationId === 'string' &&
        conversations.some((c) => c.id === ga.activeConversationId)
          ? ga.activeConversationId
          : conversations.find((c) => !c.archived)?.id ?? null;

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
        conversations,
        activeConversationId: activeId,
        memories,
        usageLog: usageLog.slice(0, 200),
        streamEnabled: typeof ga.streamEnabled === 'boolean' ? ga.streamEnabled : def.streamEnabled,
        fastMode: typeof ga.fastMode === 'boolean' ? ga.fastMode : def.fastMode,
        voiceLang:
          ga.voiceLang === 'en-US' || ga.voiceLang === 'ar-SA' ? ga.voiceLang : 'uz-UZ',
        autoSpeak: typeof ga.autoSpeak === 'boolean' ? ga.autoSpeak : false,
        responseStyle:
          ga.responseStyle === 'concise' || ga.responseStyle === 'detailed'
            ? ga.responseStyle
            : 'balanced',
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
    fitness: (() => {
      const def = createDefaultFitnessModule();
      const ft = raw.fitness;
      if (!ft || typeof ft !== 'object') return def;
      const s = ft.settings && typeof ft.settings === 'object' ? ft.settings : def.settings;
      const presets =
        Array.isArray(s.waterServingPresetsMl) && s.waterServingPresetsMl.length > 0
          ? s.waterServingPresetsMl.filter((n) => typeof n === 'number' && n >= 50 && n <= 3000)
          : def.settings.waterServingPresetsMl;
      return {
        activeSession: ft.activeSession && typeof ft.activeSession === 'object' ? ft.activeSession : null,
        restDays: Array.isArray(ft.restDays)
          ? ft.restDays.filter((d) => typeof d === 'number' && d >= 0 && d <= 6)
          : def.restDays,
        savedMeals: Array.isArray(ft.savedMeals) ? ft.savedMeals : [],
        waterEntries: Array.isArray(ft.waterEntries) ? ft.waterEntries : [],
        recoveryLogs: Array.isArray(ft.recoveryLogs) ? ft.recoveryLogs : [],
        coachMessages: Array.isArray(ft.coachMessages) ? ft.coachMessages : [],
        settings: {
          unit: s.unit === 'lb' ? 'lb' : 'kg',
          defaultRestSec:
            typeof s.defaultRestSec === 'number' && s.defaultRestSec >= 10 && s.defaultRestSec <= 600
              ? s.defaultRestSec
              : def.settings.defaultRestSec,
          waterServingPresetsMl: presets.length > 0 ? presets : def.settings.waterServingPresetsMl,
          showEstimatedNutrition:
            typeof s.showEstimatedNutrition === 'boolean' ? s.showEstimatedNutrition : def.settings.showEstimatedNutrition,
          aiDataPermission: typeof s.aiDataPermission === 'boolean' ? s.aiDataPermission : def.settings.aiDataPermission,
          workoutRemindersEnabled:
            typeof s.workoutRemindersEnabled === 'boolean' ? s.workoutRemindersEnabled : def.settings.workoutRemindersEnabled,
          restRemindersEnabled:
            typeof s.restRemindersEnabled === 'boolean' ? s.restRemindersEnabled : def.settings.restRemindersEnabled,
          hydrationRemindersEnabled:
            typeof s.hydrationRemindersEnabled === 'boolean' ? s.hydrationRemindersEnabled : def.settings.hydrationRemindersEnabled,
          reviewRemindersEnabled:
            typeof s.reviewRemindersEnabled === 'boolean' ? s.reviewRemindersEnabled : def.settings.reviewRemindersEnabled,
          activityRemindersEnabled:
            typeof s.activityRemindersEnabled === 'boolean' ? s.activityRemindersEnabled : def.settings.activityRemindersEnabled,
          updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : undefined,
        },
        syncedAt: typeof ft.syncedAt === 'string' ? ft.syncedAt : undefined,
      };
    })(),
    arabicAcademy: (() => {
      const def = createDefaultArabicAcademy();
      const ar = raw.arabicAcademy;
      if (!ar || typeof ar !== 'object') return def;
      const validLevels = new Set(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
      const safeLv = (v: unknown, fb: ArabicAcademyState['currentLevel']) =>
        typeof v === 'string' && validLevels.has(v) ? (v as ArabicAcademyState['currentLevel']) : fb;
      const rawSkills = ar.skillStats && typeof ar.skillStats === 'object' ? ar.skillStats : def.skillStats;
      return {
        currentLevel: safeLv(ar.currentLevel, def.currentLevel),
        placementCompleted: Boolean(ar.placementCompleted),
        placementScore: typeof ar.placementScore === 'number' ? ar.placementScore : undefined,
        currentLessonId: typeof ar.currentLessonId === 'string' ? ar.currentLessonId : def.currentLessonId,
        xp: typeof ar.xp === 'number' ? ar.xp : 0,
        streakDays: typeof ar.streakDays === 'number' ? ar.streakDays : 0,
        lastStudyDate: typeof ar.lastStudyDate === 'string' ? ar.lastStudyDate : undefined,
        totalStudyMin: typeof ar.totalStudyMin === 'number' ? ar.totalStudyMin : 0,
        dailyActivity: ar.dailyActivity && typeof ar.dailyActivity === 'object' ? ar.dailyActivity : {},
        completedRuleIds: Array.isArray(ar.completedRuleIds) ? ar.completedRuleIds : [],
        completedGrammarIds: Array.isArray(ar.completedGrammarIds) ? ar.completedGrammarIds : [],
        completedLessonIds: Array.isArray(ar.completedLessonIds) ? ar.completedLessonIds : [],
        completedReadingIds: Array.isArray(ar.completedReadingIds) ? ar.completedReadingIds : [],
        bookmarkedReadingIds: Array.isArray(ar.bookmarkedReadingIds) ? ar.bookmarkedReadingIds : [],
        completedListeningIds: Array.isArray(ar.completedListeningIds) ? ar.completedListeningIds : [],
        readingHighlights: Array.isArray(ar.readingHighlights) ? ar.readingHighlights : [],
        vocabMeta: ar.vocabMeta && typeof ar.vocabMeta === 'object' ? ar.vocabMeta : {},
        vocabCollections:
          Array.isArray(ar.vocabCollections) && ar.vocabCollections.length > 0
            ? ar.vocabCollections
            : def.vocabCollections,
        personalNotes: ar.personalNotes && typeof ar.personalNotes === 'object' ? ar.personalNotes : {},
        speakingRecords: Array.isArray(ar.speakingRecords) ? ar.speakingRecords : [],
        writingSubmissions: Array.isArray(ar.writingSubmissions) ? ar.writingSubmissions : [],
        exerciseAttempts: Array.isArray(ar.exerciseAttempts) ? ar.exerciseAttempts : [],
        assessmentResults: Array.isArray(ar.assessmentResults) ? ar.assessmentResults : [],
        certificates: Array.isArray(ar.certificates) ? ar.certificates : [],
        achievements: Array.isArray(ar.achievements) ? ar.achievements : [],
        coachMessages: Array.isArray(ar.coachMessages) ? ar.coachMessages : [],
        aiDataPermission: typeof ar.aiDataPermission === 'boolean' ? ar.aiDataPermission : false,
        plan: {
          targetLevel: safeLv(ar.plan?.targetLevel, def.plan.targetLevel),
          dailyStudyMin:
            typeof ar.plan?.dailyStudyMin === 'number' && ar.plan.dailyStudyMin >= 5 && ar.plan.dailyStudyMin <= 240
              ? ar.plan.dailyStudyMin
              : def.plan.dailyStudyMin,
          priorities:
            Array.isArray(ar.plan?.priorities) && ar.plan.priorities.length > 0
              ? ar.plan.priorities
              : def.plan.priorities,
          studyDays:
            Array.isArray(ar.plan?.studyDays) && ar.plan.studyDays.length > 0
              ? ar.plan.studyDays
              : def.plan.studyDays,
          preferredTime: typeof ar.plan?.preferredTime === 'string' ? ar.plan.preferredTime : def.plan.preferredTime,
        },
        skillStats: {
          alphabet: rawSkills.alphabet ?? def.skillStats.alphabet,
          vocabulary: rawSkills.vocabulary ?? def.skillStats.vocabulary,
          grammar: rawSkills.grammar ?? def.skillStats.grammar,
          reading: rawSkills.reading ?? def.skillStats.reading,
          listening: rawSkills.listening ?? def.skillStats.listening,
          speaking: rawSkills.speaking ?? def.skillStats.speaking,
          writing: rawSkills.writing ?? def.skillStats.writing,
        },
        syncedAt: typeof ar.syncedAt === 'string' ? ar.syncedAt : undefined,
      };
    })(),
    ilmAcademy: (() => {
      const def = createDefaultIlmAcademy();
      const rawIlm = raw.ilmAcademy;
      if (!rawIlm || typeof rawIlm !== 'object') return def;
      const incomingCourses = Array.isArray(rawIlm.courses) ? rawIlm.courses : [];
      const existingIds = new Set(incomingCourses.map((c) => c.id));
      const mergedCourses = [...incomingCourses];
      for (const bridge of def.courses) {
        if (!existingIds.has(bridge.id)) mergedCourses.unshift(bridge);
      }
      const incomingPaths = Array.isArray(rawIlm.learningPaths) ? rawIlm.learningPaths : [];
      const pathIds = new Set(incomingPaths.map((p) => p.id));
      const mergedPaths = [...incomingPaths];
      for (const bp of def.learningPaths) {
        if (!pathIds.has(bp.id)) mergedPaths.unshift(bp);
      }
      return {
        courses: mergedCourses,
        exercises: Array.isArray(rawIlm.exercises) ? rawIlm.exercises : [],
        completedLessonIds: Array.isArray(rawIlm.completedLessonIds) ? rawIlm.completedLessonIds : [],
        exerciseAttempts: Array.isArray(rawIlm.exerciseAttempts) ? rawIlm.exerciseAttempts : [],
        assessmentResults: Array.isArray(rawIlm.assessmentResults) ? rawIlm.assessmentResults : [],
        learningPaths: mergedPaths,
        srsCards: Array.isArray(rawIlm.srsCards) ? rawIlm.srsCards : [],
        lessonNotes: Array.isArray(rawIlm.lessonNotes) ? rawIlm.lessonNotes : [],
        bookmarkedResourceIds: Array.isArray(rawIlm.bookmarkedResourceIds) ? rawIlm.bookmarkedResourceIds : [],
        dailyActivity: rawIlm.dailyActivity && typeof rawIlm.dailyActivity === 'object' ? rawIlm.dailyActivity : {},
        xp: typeof rawIlm.xp === 'number' ? rawIlm.xp : 0,
        streakDays: typeof rawIlm.streakDays === 'number' ? rawIlm.streakDays : 0,
        lastStudyDate: typeof rawIlm.lastStudyDate === 'string' ? rawIlm.lastStudyDate : undefined,
        totalStudyMin: typeof rawIlm.totalStudyMin === 'number' ? rawIlm.totalStudyMin : 0,
        lastCourseId: typeof rawIlm.lastCourseId === 'string' ? rawIlm.lastCourseId : undefined,
        lastLessonId: typeof rawIlm.lastLessonId === 'string' ? rawIlm.lastLessonId : undefined,
        achievements: Array.isArray(rawIlm.achievements) ? rawIlm.achievements : [],
        coachMessages: Array.isArray(rawIlm.coachMessages) ? rawIlm.coachMessages : [],
        aiDataPermission: typeof rawIlm.aiDataPermission === 'boolean' ? rawIlm.aiDataPermission : false,
        reminders: {
          ...def.reminders,
          ...(rawIlm.reminders && typeof rawIlm.reminders === 'object' ? rawIlm.reminders : {}),
        },
        gamification: {
          ...def.gamification,
          ...(rawIlm.gamification && typeof rawIlm.gamification === 'object' ? rawIlm.gamification : {}),
        },
        syncedAt: typeof rawIlm.syncedAt === 'string' ? rawIlm.syncedAt : undefined,
      };
    })(),
    library: (() => {
      const def = createDefaultLibraryState();
      const rawLib = (raw.library ?? {}) as Partial<LibraryModuleState>;
      return {
        collections: Array.isArray(rawLib.collections) ? rawLib.collections : [],
        bookmarks: Array.isArray(rawLib.bookmarks) ? rawLib.bookmarks : [],
        highlights: Array.isArray(rawLib.highlights) ? rawLib.highlights : [],
        bookNotes: Array.isArray(rawLib.bookNotes) ? rawLib.bookNotes : [],
        listeningSessions: Array.isArray(rawLib.listeningSessions) ? rawLib.listeningSessions : [],
        archivedBookHistory: Array.isArray(rawLib.archivedBookHistory) ? rawLib.archivedBookHistory : [],
        readerPrefs: {
          ...def.readerPrefs,
          ...(rawLib.readerPrefs && typeof rawLib.readerPrefs === 'object' ? rawLib.readerPrefs : {}),
        },
        recommendationPrefs: {
          enabled:
            typeof rawLib.recommendationPrefs?.enabled === 'boolean'
              ? rawLib.recommendationPrefs.enabled
              : true,
          interests: Array.isArray(rawLib.recommendationPrefs?.interests)
            ? rawLib.recommendationPrefs.interests
            : [],
        },
        lastReadBookId: typeof rawLib.lastReadBookId === 'string' ? rawLib.lastReadBookId : undefined,
        lastListenedBookId: typeof rawLib.lastListenedBookId === 'string' ? rawLib.lastListenedBookId : undefined,
        syncedAt: typeof rawLib.syncedAt === 'string' ? rawLib.syncedAt : undefined,
      };
    })(),
    mediaCenter: (() => {
      const def = createDefaultMediaCenter();
      const rawMc = (raw.mediaCenter ?? {}) as Partial<MediaCenterState>;
      return {
        items: Array.isArray(rawMc.items) ? rawMc.items : [],
        playlists: Array.isArray(rawMc.playlists) ? rawMc.playlists : [],
        history: Array.isArray(rawMc.history) ? rawMc.history.slice(0, 200) : [],
        musicQueue: Array.isArray(rawMc.musicQueue) ? rawMc.musicQueue : [],
        musicPrefs: {
          ...def.musicPrefs,
          ...(rawMc.musicPrefs && typeof rawMc.musicPrefs === 'object' ? rawMc.musicPrefs : {}),
        },
        videoPrefs: {
          ...def.videoPrefs,
          ...(rawMc.videoPrefs && typeof rawMc.videoPrefs === 'object' ? rawMc.videoPrefs : {}),
        },
        quranPrefs: {
          ...def.quranPrefs,
          ...(rawMc.quranPrefs && typeof rawMc.quranPrefs === 'object' ? rawMc.quranPrefs : {}),
        },
        quranBookmarks: Array.isArray(rawMc.quranBookmarks) ? rawMc.quranBookmarks : [],
        quranNotes: Array.isArray(rawMc.quranNotes) ? rawMc.quranNotes : [],
        quranMemorization: Array.isArray(rawMc.quranMemorization) ? rawMc.quranMemorization : [],
        downloadedSurahs: Array.isArray(rawMc.downloadedSurahs) ? rawMc.downloadedSurahs : [],
        syncedAt: typeof rawMc.syncedAt === 'string' ? rawMc.syncedAt : undefined,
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
    geminiAI: (() => {
      const convMap = new Map<string, AiConversation>();
      for (const c of [...current.geminiAI.conversations, ...incoming.geminiAI.conversations]) {
        const prev = convMap.get(c.id);
        if (!prev) {
          convMap.set(c.id, c);
        } else {
          convMap.set(c.id, {
            ...(c.updatedAt >= prev.updatedAt ? c : prev),
            messages: dedupeById(prev.messages, c.messages).sort((a, b) =>
              a.createdAt.localeCompare(b.createdAt),
            ),
          });
        }
      }
      const conversations = Array.from(convMap.values()).sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt),
      );
      return {
        ...current.geminiAI,
        ...incoming.geminiAI,
        approvedContextAreas: {
          ...current.geminiAI.approvedContextAreas,
          ...incoming.geminiAI.approvedContextAreas,
        },
        messages: dedupeById(current.geminiAI.messages, incoming.geminiAI.messages),
        conversations,
        activeConversationId:
          current.geminiAI.activeConversationId &&
          conversations.some((c) => c.id === current.geminiAI.activeConversationId)
            ? current.geminiAI.activeConversationId
            : conversations[0]?.id ?? null,
        memories: dedupeById(current.geminiAI.memories, incoming.geminiAI.memories),
        usageLog: dedupeById(current.geminiAI.usageLog, incoming.geminiAI.usageLog),
      };
    })(),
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
    fitness: {
      activeSession: incoming.fitness?.activeSession ?? current.fitness.activeSession,
      restDays: Array.from(new Set([...current.fitness.restDays, ...(incoming.fitness?.restDays ?? [])])),
      savedMeals: dedupeById(current.fitness.savedMeals, incoming.fitness?.savedMeals ?? []),
      waterEntries: dedupeById(current.fitness.waterEntries, incoming.fitness?.waterEntries ?? []),
      recoveryLogs: dedupeById(current.fitness.recoveryLogs, incoming.fitness?.recoveryLogs ?? []),
      coachMessages: dedupeById(current.fitness.coachMessages, incoming.fitness?.coachMessages ?? []),
      settings: {
        ...current.fitness.settings,
        ...(incoming.fitness?.settings ?? {}),
      },
      syncedAt: incoming.fitness?.syncedAt ?? current.fitness.syncedAt,
    },
    arabicAcademy: {
      ...current.arabicAcademy,
      ...(incoming.arabicAcademy ?? {}),
      xp: Math.max(current.arabicAcademy.xp, incoming.arabicAcademy?.xp ?? 0),
      streakDays: Math.max(current.arabicAcademy.streakDays, incoming.arabicAcademy?.streakDays ?? 0),
      totalStudyMin: Math.max(current.arabicAcademy.totalStudyMin, incoming.arabicAcademy?.totalStudyMin ?? 0),
      dailyActivity: {...current.arabicAcademy.dailyActivity, ...(incoming.arabicAcademy?.dailyActivity ?? {})},
      completedRuleIds: Array.from(new Set([...current.arabicAcademy.completedRuleIds, ...(incoming.arabicAcademy?.completedRuleIds ?? [])])),
      completedGrammarIds: Array.from(new Set([...current.arabicAcademy.completedGrammarIds, ...(incoming.arabicAcademy?.completedGrammarIds ?? [])])),
      completedLessonIds: Array.from(new Set([...current.arabicAcademy.completedLessonIds, ...(incoming.arabicAcademy?.completedLessonIds ?? [])])),
      completedReadingIds: Array.from(new Set([...current.arabicAcademy.completedReadingIds, ...(incoming.arabicAcademy?.completedReadingIds ?? [])])),
      bookmarkedReadingIds: Array.from(new Set([...current.arabicAcademy.bookmarkedReadingIds, ...(incoming.arabicAcademy?.bookmarkedReadingIds ?? [])])),
      completedListeningIds: Array.from(new Set([...current.arabicAcademy.completedListeningIds, ...(incoming.arabicAcademy?.completedListeningIds ?? [])])),
      readingHighlights: dedupeById(current.arabicAcademy.readingHighlights, incoming.arabicAcademy?.readingHighlights ?? []),
      vocabMeta: {...current.arabicAcademy.vocabMeta, ...(incoming.arabicAcademy?.vocabMeta ?? {})},
      vocabCollections: Array.from(new Set([...current.arabicAcademy.vocabCollections, ...(incoming.arabicAcademy?.vocabCollections ?? [])])),
      personalNotes: {...current.arabicAcademy.personalNotes, ...(incoming.arabicAcademy?.personalNotes ?? {})},
      speakingRecords: dedupeById(current.arabicAcademy.speakingRecords, incoming.arabicAcademy?.speakingRecords ?? []),
      writingSubmissions: dedupeById(current.arabicAcademy.writingSubmissions, incoming.arabicAcademy?.writingSubmissions ?? []),
      exerciseAttempts: dedupeById(current.arabicAcademy.exerciseAttempts, incoming.arabicAcademy?.exerciseAttempts ?? []),
      assessmentResults: dedupeById(current.arabicAcademy.assessmentResults, incoming.arabicAcademy?.assessmentResults ?? []),
      certificates: dedupeById(current.arabicAcademy.certificates, incoming.arabicAcademy?.certificates ?? []),
      achievements: Array.from(new Set([...current.arabicAcademy.achievements, ...(incoming.arabicAcademy?.achievements ?? [])])),
      coachMessages: dedupeById(current.arabicAcademy.coachMessages, incoming.arabicAcademy?.coachMessages ?? []),
      plan: incoming.arabicAcademy?.plan ?? current.arabicAcademy.plan,
      skillStats: incoming.arabicAcademy?.skillStats ?? current.arabicAcademy.skillStats,
      syncedAt: incoming.arabicAcademy?.syncedAt ?? current.arabicAcademy.syncedAt,
    },
    ilmAcademy: {
      ...current.ilmAcademy,
      ...(incoming.ilmAcademy ?? {}),
      courses: dedupeById(current.ilmAcademy.courses, incoming.ilmAcademy?.courses ?? []),
      exercises: dedupeById(current.ilmAcademy.exercises, incoming.ilmAcademy?.exercises ?? []),
      completedLessonIds: Array.from(
        new Set([...current.ilmAcademy.completedLessonIds, ...(incoming.ilmAcademy?.completedLessonIds ?? [])]),
      ),
      exerciseAttempts: dedupeById(current.ilmAcademy.exerciseAttempts, incoming.ilmAcademy?.exerciseAttempts ?? []),
      assessmentResults: dedupeById(current.ilmAcademy.assessmentResults, incoming.ilmAcademy?.assessmentResults ?? []),
      learningPaths: dedupeById(current.ilmAcademy.learningPaths, incoming.ilmAcademy?.learningPaths ?? []),
      srsCards: dedupeById(current.ilmAcademy.srsCards, incoming.ilmAcademy?.srsCards ?? []),
      lessonNotes: dedupeById(current.ilmAcademy.lessonNotes, incoming.ilmAcademy?.lessonNotes ?? []),
      bookmarkedResourceIds: Array.from(
        new Set([...current.ilmAcademy.bookmarkedResourceIds, ...(incoming.ilmAcademy?.bookmarkedResourceIds ?? [])]),
      ),
      dailyActivity: {...current.ilmAcademy.dailyActivity, ...(incoming.ilmAcademy?.dailyActivity ?? {})},
      xp: Math.max(current.ilmAcademy.xp, incoming.ilmAcademy?.xp ?? 0),
      streakDays: Math.max(current.ilmAcademy.streakDays, incoming.ilmAcademy?.streakDays ?? 0),
      totalStudyMin: Math.max(current.ilmAcademy.totalStudyMin, incoming.ilmAcademy?.totalStudyMin ?? 0),
      achievements: Array.from(
        new Set([...current.ilmAcademy.achievements, ...(incoming.ilmAcademy?.achievements ?? [])]),
      ),
      coachMessages: dedupeById(current.ilmAcademy.coachMessages, incoming.ilmAcademy?.coachMessages ?? []),
      reminders: {
        ...current.ilmAcademy.reminders,
        ...(incoming.ilmAcademy?.reminders ?? {}),
      },
      gamification: {
        ...current.ilmAcademy.gamification,
        ...(incoming.ilmAcademy?.gamification ?? {}),
      },
      syncedAt: incoming.ilmAcademy?.syncedAt ?? current.ilmAcademy.syncedAt,
    },
    library: {
      ...current.library,
      ...(incoming.library ?? {}),
      collections: dedupeById(current.library.collections, incoming.library?.collections ?? []),
      bookmarks: dedupeById(current.library.bookmarks, incoming.library?.bookmarks ?? []),
      highlights: dedupeById(current.library.highlights, incoming.library?.highlights ?? []),
      bookNotes: dedupeById(current.library.bookNotes, incoming.library?.bookNotes ?? []),
      listeningSessions: dedupeById(current.library.listeningSessions, incoming.library?.listeningSessions ?? []),
      archivedBookHistory: (() => {
        const map = new Map(current.library.archivedBookHistory.map((h) => [h.bookId, h]));
        for (const h of incoming.library?.archivedBookHistory ?? []) map.set(h.bookId, h);
        return Array.from(map.values());
      })(),
      readerPrefs: incoming.library?.readerPrefs ?? current.library.readerPrefs,
      recommendationPrefs: incoming.library?.recommendationPrefs ?? current.library.recommendationPrefs,
      syncedAt: incoming.library?.syncedAt ?? current.library.syncedAt,
    },
    mediaCenter: {
      ...current.mediaCenter,
      ...(incoming.mediaCenter ?? {}),
      items: dedupeById(current.mediaCenter.items, incoming.mediaCenter?.items ?? []),
      playlists: dedupeById(current.mediaCenter.playlists, incoming.mediaCenter?.playlists ?? []),
      history: dedupeById(current.mediaCenter.history, incoming.mediaCenter?.history ?? [])
        .sort((a, b) => b.playedAt.localeCompare(a.playedAt))
        .slice(0, 200),
      quranBookmarks: dedupeById(current.mediaCenter.quranBookmarks, incoming.mediaCenter?.quranBookmarks ?? []),
      quranNotes: dedupeById(current.mediaCenter.quranNotes, incoming.mediaCenter?.quranNotes ?? []),
      quranMemorization: dedupeById(current.mediaCenter.quranMemorization, incoming.mediaCenter?.quranMemorization ?? []),
      downloadedSurahs: (() => {
        const map = new Map(
          current.mediaCenter.downloadedSurahs.map((d) => [`${d.reciter}:${d.surahNumber}`, d]),
        );
        for (const d of incoming.mediaCenter?.downloadedSurahs ?? []) {
          map.set(`${d.reciter}:${d.surahNumber}`, d);
        }
        return Array.from(map.values());
      })(),
      musicPrefs: incoming.mediaCenter?.musicPrefs ?? current.mediaCenter.musicPrefs,
      videoPrefs: incoming.mediaCenter?.videoPrefs ?? current.mediaCenter.videoPrefs,
      quranPrefs: incoming.mediaCenter?.quranPrefs ?? current.mediaCenter.quranPrefs,
      syncedAt: incoming.mediaCenter?.syncedAt ?? current.mediaCenter.syncedAt,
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

const GUEST_SCOPE_ID = 'guest';
const LEGACY_MIGRATION_STATE_KEY = 'my_life_os_legacy_state_migration_v1';
const SCOPED_LS_PREFIX = 'my_life_os_state_v2';
const VALID_UID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function resolveStateStorageScope(uid?: string | null): string {
  if (uid && VALID_UID_REGEX.test(uid)) {
    return `uid:${uid}`;
  }
  return GUEST_SCOPE_ID;
}

function getIdbStateKey(uid?: string | null): string {
  return `state:${resolveStateStorageScope(uid)}`;
}

function getLsStateKey(uid?: string | null): string {
  return `${SCOPED_LS_PREFIX}:${resolveStateStorageScope(uid)}`;
}

function assertValidUidForAccountOp(uid: string): void {
  if (!uid || !VALID_UID_REGEX.test(uid)) {
    throw new Error('Invalid authenticated UID for account-scoped storage operation.');
  }
}

export type LegacyMigrationStatus = 'idle' | 'in_progress' | 'completed';

export function getLegacyStateMigrationStatus(): LegacyMigrationStatus {
  try {
    const val = localStorage.getItem(LEGACY_MIGRATION_STATE_KEY);
    if (val === 'in_progress' || val === 'completed') return val;
    return 'idle';
  } catch {
    return 'idle';
  }
}

async function readIdbRecord(key: string): Promise<Partial<AppDataState> | undefined> {
  try {
    const db = await openDB();
    const record = await new Promise<Partial<AppDataState> | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result as Partial<AppDataState> | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return record && typeof record === 'object' ? record : undefined;
  } catch {
    return undefined;
  }
}

async function writeIdbRecord(key: string, value: AppDataState): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const req = tx.objectStore(STORE_NAME).put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
  db.close();
}

async function deleteIdbRecord(key: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const req = tx.objectStore(STORE_NAME).delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
  db.close();
}

function readLsJson(key: string): Partial<AppDataState> | undefined {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Partial<AppDataState>) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Checks whether unscoped legacy AppDataState exists without modifying or assigning it.
 */
export async function hasLegacyAppState(): Promise<boolean> {
  const idbLegacy = await readIdbRecord(STATE_KEY);
  if (idbLegacy) return true;
  return Boolean(readLsJson(LS_FALLBACK_KEY));
}

/**
 * Idempotent, resumable migration of legacy unscoped local data into the signed-out guest slot ONLY.
 * - Never assigns ambiguous legacy data to any authenticated account.
 * - Never deletes the original legacy keys (`primary_state` / `my_life_os_state_v1`).
 * - Safe to retry if interrupted mid-flight (`in_progress` checkpoint).
 */
export async function migrateLegacyStateToGuest(): Promise<{
  status: 'already_completed' | 'migrated' | 'skipped_existing_guest' | 'no_legacy_data';
}> {
  if (getLegacyStateMigrationStatus() === 'completed') {
    return {status: 'already_completed'};
  }

  const guestIdbKey = getIdbStateKey(null);
  const guestLsKey = getLsStateKey(null);
  const existingGuest = (await readIdbRecord(guestIdbKey)) ?? readLsJson(guestLsKey);
  if (existingGuest) {
    try {
      localStorage.setItem(LEGACY_MIGRATION_STATE_KEY, 'completed');
    } catch {
      // Non-fatal
    }
    return {status: 'skipped_existing_guest'};
  }

  const legacy = (await readIdbRecord(STATE_KEY)) ?? readLsJson(LS_FALLBACK_KEY);
  if (!legacy) {
    try {
      localStorage.setItem(LEGACY_MIGRATION_STATE_KEY, 'completed');
    } catch {
      // Non-fatal
    }
    return {status: 'no_legacy_data'};
  }

  try {
    localStorage.setItem(LEGACY_MIGRATION_STATE_KEY, 'in_progress');
  } catch {
    // Non-fatal
  }

  const mergedLegacy = mergeWithDefaults(legacy);
  try {
    await writeIdbRecord(guestIdbKey, mergedLegacy);
  } catch {
    // Fallback ensures localStorage copy persists even if IndexedDB is unavailable
  }
  try {
    localStorage.setItem(guestLsKey, JSON.stringify(mergedLegacy));
  } catch {
    // Quota reached
  }

  try {
    localStorage.setItem(LEGACY_MIGRATION_STATE_KEY, 'completed');
  } catch {
    // Non-fatal
  }
  return {status: 'migrated'};
}

/**
 * Loads AppDataState strictly for the given account scope (`uid` for authenticated user,
 * `null`/`undefined` for signed-out guest mode).
 * Authenticated accounts never fall back to guest or unscoped legacy data.
 */
export async function loadAppState(uid?: string | null): Promise<AppDataState> {
  if (uid === null || uid === undefined) {
    await migrateLegacyStateToGuest();
  }
  const idbKey = getIdbStateKey(uid);
  const lsKey = getLsStateKey(uid);

  const idbRecord = await readIdbRecord(idbKey);
  if (idbRecord) {
    return mergeWithDefaults(idbRecord);
  }
  const lsRecord = readLsJson(lsKey);
  if (lsRecord) {
    return mergeWithDefaults(lsRecord);
  }
  return createInitialState();
}

const STATE_REV_PREFIX = 'my_life_os_state_rev_v1';

function getStateRevKey(uid?: string | null): string {
  return `${STATE_REV_PREFIX}:${resolveStateStorageScope(uid)}`;
}

export function getLocalStateRevision(uid?: string | null): number {
  try {
    const raw = localStorage.getItem(getStateRevKey(uid));
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function setLocalStateRevision(uid: string | null | undefined, rev: number): void {
  try {
    localStorage.setItem(getStateRevKey(uid), String(rev));
  } catch {
    // Non-fatal storage error
  }
}

export interface SaveAppStateResult {
  saved: boolean;
  revision: number;
  skippedAsStale?: boolean;
}

export async function saveAppState(
  state: AppDataState,
  uid?: string | null,
  options?: {expectedRevision?: number},
): Promise<SaveAppStateResult> {
  const currentRev = getLocalStateRevision(uid);
  if (
    typeof options?.expectedRevision === 'number' &&
    currentRev > options.expectedRevision
  ) {
    // Another tab saved a strictly newer snapshot; refuse to overwrite newer data
    return {saved: false, revision: currentRev, skippedAsStale: true};
  }

  const idbKey = getIdbStateKey(uid);
  const lsKey = getLsStateKey(uid);

  try {
    await writeIdbRecord(idbKey, state);
  } catch {
    // Fallback ensures local copy
  }
  try {
    localStorage.setItem(lsKey, JSON.stringify(state));
  } catch {
    // Quota reached (archive binaries are in separate IndexedDB blob DB)
  }

  const nextRev = currentRev + 1;
  setLocalStateRevision(uid, nextRev);
  return {saved: true, revision: nextRev};
}

/**
 * Removes ONLY the specified authenticated user's local AppDataState without touching
 * any other user, guest mode, or preserved legacy data.
 */
export async function deleteUserAppState(uid: string): Promise<void> {
  assertValidUidForAccountOp(uid);
  const idbKey = getIdbStateKey(uid);
  const lsKey = getLsStateKey(uid);
  try {
    await deleteIdbRecord(idbKey);
  } catch {
    // Ignore
  }
  try {
    localStorage.removeItem(lsKey);
    localStorage.removeItem(getStateRevKey(uid));
  } catch {
    // Ignore
  }
}

export async function clearAllAppData(uid?: string | null): Promise<AppDataState> {
  const idbKey = getIdbStateKey(uid);
  const lsKey = getLsStateKey(uid);
  try {
    await deleteIdbRecord(idbKey);
  } catch {
    // Ignore
  }
  try {
    localStorage.removeItem(lsKey);
  } catch {
    // Ignore
  }
  const fresh = createInitialState();
  await saveAppState(fresh, uid);
  return fresh;
}

export function validateImportedState(parsed: unknown): AppDataState | null {
  return parseBackupWithPreview(parsed)?.state ?? null;
}
