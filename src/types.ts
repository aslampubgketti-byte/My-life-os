export type Language = 'uz' | 'en';
export type ThemeMode = 'light' | 'dark' | 'system';

export type NavSection =
  | 'dashboard'
  | 'tasks'
  | 'habits'
  | 'fitness'
  | 'nutrition'
  | 'learning'
  | 'brain'
  | 'reading'
  | 'media'
  | 'skills'
  | 'projects'
  | 'decisions'
  | 'timeAudit'
  | 'archive'
  | 'timeline'
  | 'antiProcrastination'
  | 'focus'
  | 'review'
  | 'reminders'
  | 'journal'
  | 'finance'
  | 'goals'
  | 'stats'
  | 'coach'
  | 'englishAcademy'
  | 'arabicAcademy'
  | 'ilmAcademy'
  | 'safeMode'
  | 'wellbeing'
  | 'qaza'
  | 'settings'
  | 'account'
  | 'more';

export type LearningTab = 'english' | 'arabic' | 'general' | 'islamic';

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskTier = 'critical' | 'important' | 'normal' | 'optional';
export type TaskCategory =
  | 'education'
  | 'fitness'
  | 'finance'
  | 'discipline'
  | 'worship'
  | 'personal';

export interface TaskItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:MM
  deadline?: string; // YYYY-MM-DD
  estimatedMin?: number;
  priority: TaskPriority;
  tier?: TaskTier;
  category: TaskCategory;
  notes?: string;
  isRecurringDaily?: boolean;
  projectId?: string;
  goalId?: string;
  completed: boolean;
  completedAt?: string;
  createdAt: string;
}

export type HabitScheduleType = 'daily' | 'weekly' | 'selected_days';
export type HabitCategory =
  | 'worship'
  | 'education'
  | 'fitness'
  | 'discipline'
  | 'personal';

export interface HabitItem {
  id: string;
  title: string;
  category: HabitCategory;
  scheduleType: HabitScheduleType;
  selectedDays: number[]; // 0=Sun..6=Sat
  weeklyTarget: number;
  notes?: string;
  completedDates: string[]; // YYYY-MM-DD[]
  createdAt: string;
}

export type ExerciseCategory =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'arms'
  | 'legs'
  | 'core'
  | 'full_body'
  | 'mobility'
  | 'neck'
  | 'calisthenics'
  | 'bodyweight'
  | 'cardio';

export type ExerciseDifficulty = 'beginner' | 'intermediate' | 'advanced';

export interface ExerciseItem {
  id: string;
  name: string;
  category: ExerciseCategory;
  defaultSets: number;
  defaultReps: string;
  defaultRestSec: number;
  notes?: string;
  isCustom?: boolean;
  // Extended library metadata (optional for backwards compatibility)
  muscleGroups?: string[];
  equipment?: string;
  difficulty?: ExerciseDifficulty;
  instructions?: string;
  technique?: string;
  commonMistakes?: string;
  safety?: string;
  mediaUrl?: string;
  updatedAt?: string;
}

export interface WorkoutPlanExercise {
  exerciseId: string;
  sets: number;
  reps: string;
  restSec: number;
  targetWeightKg?: number;
  notes?: string;
}

export interface WorkoutPlan {
  id: string;
  name: string;
  description?: string;
  daysOfWeek: number[];
  isRestDay?: boolean;
  exercises: WorkoutPlanExercise[];
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface LoggedSet {
  reps: number;
  weightKg: number;
  completed: boolean;
  skipped?: boolean;
}

export interface WorkoutLogExercise {
  exerciseId: string;
  exerciseName: string;
  restSec?: number;
  notes?: string;
  sets: LoggedSet[];
}

export interface WorkoutLog {
  id: string;
  date: string;
  planId?: string;
  title: string;
  durationMin: number;
  exercises: WorkoutLogExercise[];
  notes?: string;
  completed: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface BodyWeightEntry {
  id: string;
  date: string;
  weightKg: number;
  notes?: string;
}

export type MealSlotType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface MealFoodItem {
  id: string;
  name: string;
  quantity: number;
  unit: 'g' | 'portion' | 'ml' | 'piece';
  kcal?: number;
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
  isEstimate?: boolean;
}

export interface MealEntry {
  id: string;
  date: string;
  time: string;
  mealName: string;
  mealType?: MealSlotType;
  foods: string;
  portion: string;
  items?: MealFoodItem[];
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface SavedMealTemplate {
  id: string;
  name: string;
  mealType: MealSlotType;
  foods: string;
  portion: string;
  items: MealFoodItem[];
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface WaterIntakeEntry {
  id: string;
  date: string;
  time: string;
  ml: number;
  label?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface WaterDayLog {
  date: string;
  ml: number;
}

export interface ActiveWorkoutSession {
  id: string;
  planId?: string;
  title: string;
  date: string;
  startedAt: string;
  pausedAt?: string;
  totalPausedSec: number;
  exercises: WorkoutLogExercise[];
  notes: string;
  restTimerEndAt?: number;
  restDurationSec: number;
  restPausedRemainingSec?: number;
  updatedAt: string;
}

export interface RecoveryLogEntry {
  id: string;
  date: string;
  isRestDay: boolean;
  sleepHours?: number;
  energyLevel?: number; // 1..5
  sorenessNote?: string;
  mobilityDone: boolean;
  painFlag: boolean;
  notes?: string;
  updatedAt: string;
}

export interface FitnessCoachMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  model?: string;
  errorCode?: string;
  retryable?: boolean;
  latencyMs?: number;
  source: 'gemini' | 'local' | 'error';
  createdAt: string;
}

export interface FitnessSettings {
  unit: 'kg' | 'lb';
  defaultRestSec: number;
  waterServingPresetsMl: number[];
  showEstimatedNutrition: boolean;
  aiDataPermission: boolean;
  workoutRemindersEnabled: boolean;
  restRemindersEnabled: boolean;
  hydrationRemindersEnabled: boolean;
  reviewRemindersEnabled: boolean;
  activityRemindersEnabled: boolean;
  updatedAt?: string;
}

export interface FitnessModuleState {
  activeSession: ActiveWorkoutSession | null;
  restDays: number[]; // 0=Sun..6=Sat
  savedMeals: SavedMealTemplate[];
  waterEntries: WaterIntakeEntry[];
  recoveryLogs: RecoveryLogEntry[];
  coachMessages: FitnessCoachMessage[];
  settings: FitnessSettings;
  syncedAt?: string;
}

export type CEFRLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export interface VocabItem {
  id: string;
  word: string;
  translation: string;
  synonyms: string;
  example: string;
  level: CEFRLevel;
  listName: string;
  nextReviewDate: string;
  mastered: boolean;
  createdAt: string;
}

export interface GrammarTopic {
  id: string;
  title: string;
  level: CEFRLevel;
  status: 'learning' | 'practiced' | 'mastered';
  notes: string;
  updatedAt: string;
}

export type PracticeSkill = 'listening' | 'reading' | 'speaking' | 'writing';

export interface EnglishPracticeLog {
  id: string;
  date: string;
  skill: PracticeSkill;
  minutes: number;
  topic: string;
  notes: string;
}

export interface ArabicVocabItem {
  id: string;
  arabic: string;
  transliteration: string;
  translation: string;
  notes: string;
  createdAt: string;
}

export interface ArabicProgressLog {
  id: string;
  date: string;
  type: 'alphabet' | 'reading' | 'vocabulary';
  minutes: number;
  topic: string;
  notes: string;
}

export interface GeneralTopic {
  id: string;
  title: string;
  category: string;
  goal: string;
  notes: string;
  minutesLogged: number;
  completed: boolean;
  createdAt: string;
}

export type BookStatus = 'want_to_read' | 'reading' | 'paused' | 'completed' | 'abandoned';

export interface ReadingBook {
  id: string;
  title: string;
  author: string;
  pagesRead: number;
  totalPages: number;
  section: 'general' | 'islamic';
  notes: string;
  updatedAt: string;
  // Module 3 extended fields (optional for backwards compatibility)
  coverDataUrl?: string;
  category?: string;
  status?: BookStatus;
  startDate?: string;
  targetDate?: string;
  completedDate?: string;
  rating?: number; // 1..5 optional
  importantIdeas?: string;
  chapterSummaries?: string;
  keyLessons?: string;
  reflections?: string;
  references?: string;
  linkedNoteIds?: string[];
  // Digital Library & Audiobook extended fields (optional for backwards compatibility)
  description?: string;
  categoryKey?: BookCategoryKey;
  language?: string; // e.g. 'uz', 'en', 'ar', 'ru'
  publicationYear?: string;
  publisher?: string;
  isbn?: string;
  format?: BookFormat;
  hasEbook?: boolean;
  hasAudio?: boolean;
  estimatedMin?: number;
  favorite?: boolean;
  inLibrary?: boolean; // false preserves reading history when removed from active shelf
  removedFromActiveAt?: string;
  source?: 'manual' | 'imported_epub' | 'imported_pdf' | 'imported_audio' | 'catalog';
  importedFileId?: string;
  importedFileName?: string;
  importedFileSize?: number;
  importedMimeType?: string;
  audioFileId?: string;
  audioUrl?: string; // Only authorized external stream URLs
  audioDurationSec?: number;
  audioChapters?: AudioChapter[];
  readingPosition?: BookReadingPosition;
  listeningPosition?: BookListeningPosition;
  chapterSyncMapped?: boolean; // Only sync ebook & audio when true
  collections?: string[];
  addedAt?: string;
  openCount?: number;
  readingTimeMin?: number;
  listeningTimeMin?: number;
}

export interface ReadingSession {
  id: string;
  bookId: string;
  date: string; // YYYY-MM-DD
  durationMin: number;
  pagesRead: number;
  startPage: number;
  endPage: number;
  notes?: string;
  createdAt: string;
}

export interface ReadingGoals {
  annualBooksGoal: number;
  monthlyBooksGoal: number;
  dailyPagesGoal: number;
  dailyMinutesGoal?: number;
  dailySessionsGoal?: number;
  reminderEnabled?: boolean;
  reminderTime?: string;
  listeningReminderEnabled?: boolean;
  listeningReminderTime?: string;
}

export interface StudySessionLog {
  id: string;
  date: string;
  section: 'english' | 'arabic' | 'general' | 'islamic';
  topic: string;
  minutes: number;
  notes: string;
}

export type IslamicNoteType = 'quran' | 'hadith' | 'reflection';
export type SourceStatus = 'verified_source' | 'needs_verification' | 'personal_note';

export interface IslamicNote {
  id: string;
  type: IslamicNoteType;
  date: string;
  title: string;
  reference: string;
  sourceStatus: SourceStatus;
  schoolNote?: string;
  content: string;
  reflection: string;
  createdAt: string;
}

export interface WorshipItem {
  id: string;
  label: string;
  labelEn: string;
  completedDates: string[];
}

export type MoodType = 'calm' | 'focused' | 'tired' | 'grateful' | 'stressed' | '';

export interface JournalEntry {
  id: string;
  date: string;
  mood: MoodType;
  accomplished: string;
  failedToComplete: string;
  learned: string;
  improveTomorrow: string;
  difficulties: string;
  freeNote: string;
  updatedAt: string;
}

export type FinanceTxType = 'income' | 'expense' | 'saving' | 'withdrawal';

export interface FinanceTransaction {
  id: string;
  date: string;
  type: FinanceTxType;
  amount: number;
  currency?: string; // defaults to UZS
  category: string;
  description: string;
  savingsGoalId?: string;
  createdAt: string;
}

export interface FinancialGoal {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  currency?: string; // defaults to UZS
  deadline?: string;
  purpose?: string;
  notes: string;
  createdAt: string;
}

export type AssetCategory = 'cash' | 'savings' | 'property' | 'other';

export interface AssetRecord {
  id: string;
  name: string;
  category: AssetCategory;
  estimatedValue: number;
  currency: string; // default UZS
  recordedDate: string; // YYYY-MM-DD
  notes?: string;
  createdAt: string;
}

export interface WorkSkillLog {
  id: string;
  date: string;
  kind: 'skill' | 'project' | 'work_hours';
  title: string;
  hours: number;
  completed: boolean;
  notes: string;
}

export type GoalHorizon = 'annual' | 'quarterly' | 'monthly';

export interface GoalMilestone {
  id: string;
  title: string;
  completed: boolean;
  dueDate?: string;
}

export interface LifeGoal {
  id: string;
  title: string;
  area: 'education' | 'fitness' | 'finance' | 'discipline' | 'personal';
  horizon?: GoalHorizon;
  deadline?: string;
  notes: string;
  milestones: GoalMilestone[];
  linkedSkillIds?: string[];
  createdAt: string;
}

export interface CoachMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source: 'ai' | 'local' | 'error';
  createdAt: string;
}

export interface FocusSession {
  id: string;
  date: string; // YYYY-MM-DD
  startedAt: string;
  durationMin: number;
  completedMin: number;
  label: string;
  completed: boolean;
}

export type QuickCaptureType = 'note' | 'idea' | 'learning';

export interface QuickCaptureItem {
  id: string;
  type: QuickCaptureType;
  title: string;
  content: string;
  category: string;
  pinned: boolean;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  createdAt: string;
}

export type ReminderCategory =
  | 'prayer'
  | 'qaza'
  | 'task'
  | 'habit'
  | 'english'
  | 'arabic'
  | 'workout'
  | 'reading'
  | 'focus'
  | 'dailyPlan'
  | 'weeklyReview'
  | 'goals'
  | 'wellbeing'
  | 'safeMode'
  // Legacy backwards-compatible categories preserved
  | 'study'
  | 'goal'
  | 'journal'
  | 'custom';
export type ReminderRepeat = 'once' | 'daily' | 'weekdays';
export type ReminderPriority = 'low' | 'normal' | 'high';

export interface ReminderItem {
  id: string;
  title: string;
  message: string;
  category: ReminderCategory;
  time: string; // HH:MM
  date?: string; // YYYY-MM-DD for 'once'
  repeat: ReminderRepeat;
  weekdays: number[]; // 0=Sun..6=Sat
  priority?: ReminderPriority;
  sound?: boolean;
  enabled: boolean;
  lastTriggeredKey?: string; // YYYY-MM-DD-HH:MM to prevent duplicate firing
  createdAt: string;
}

export interface WeeklyReviewReport {
  id: string;
  periodType: 'weekly' | 'monthly' | 'yearly';
  periodKey: string; // e.g. 2026-W52, 2026-12, 2026
  startDate: string;
  endDate: string;
  wentWell: string;
  notCompleted: string;
  consistentHabits: string;
  needsAttention: string;
  nextPriorities: string;
  nextGoals: string;
  snapshot: {
    tasksTotal: number;
    tasksDone: number;
    habitRate: number;
    studyMinutes: number;
    focusMinutes: number;
    workouts: number;
    income: number;
    expense: number;
    saving: number;
  };
  createdAt: string;
}

// =========================================================================
// MODULE 1: LIFE DASHBOARD PREFERENCES
// =========================================================================
export type DashboardWidgetId =
  | 'overviewStats'
  | 'lifeAreas'
  | 'smartInsights'
  | 'priorityOverview'
  | 'weeklyChart'
  | 'checklist'
  | 'disciplineSummary'
  | 'quickNotes'
  | 'shortcuts';

export interface DashboardPreferences {
  widgetOrder: DashboardWidgetId[];
  hiddenWidgets: DashboardWidgetId[];
  layout: 'standard' | 'compact';
  visibleAreas: string[];
}

// =========================================================================
// MODULE 2: SECOND BRAIN (Personal Knowledge Management)
// =========================================================================
export type BrainNoteType =
  | 'general'
  | 'study'
  | 'book'
  | 'research'
  | 'islamic'
  | 'idea'
  | 'reference'
  | 'observation';

export interface BrainNote {
  id: string;
  title: string;
  content: string; // Markdown-like rich text rendered safely via React
  type: BrainNoteType;
  category: string;
  tags: string[];
  linkedNoteIds: string[];
  linkedBookId?: string;
  needsReview: boolean;
  reviewDate?: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
}

// =========================================================================
// MODULE 4: SKILL TREE
// =========================================================================
export type SkillLevel = 'beginner' | 'elementary' | 'intermediate' | 'advanced' | 'proficient' | string;

export interface SkillStage {
  id: string;
  title: string;
  kind: 'topic' | 'exercise' | 'project' | 'assessment';
  criteria?: string;
  dependsOnStageIds?: string[];
  completed: boolean;
  completedAt?: string;
}

export interface SkillNode {
  id: string;
  name: string;
  description: string;
  parentSkillId?: string; // supports subskills
  dependsOnSkillIds: string[]; // visual prerequisite dependencies
  level: SkillLevel;
  customLevelLabel?: string;
  linkedGoalId?: string;
  linkedProjectId?: string;
  stages: SkillStage[];
  createdAt: string;
  updatedAt: string;
}

export interface SkillPracticeLog {
  id: string;
  skillId: string;
  date: string; // YYYY-MM-DD
  durationMin: number;
  practiced: string;
  difficulties?: string;
  lessons?: string;
  nextAction?: string;
  createdAt: string;
}

// =========================================================================
// MODULE 5: PROJECT MANAGER
// =========================================================================
export type ProjectStatus =
  | 'planning'
  | 'not_started'
  | 'in_progress'
  | 'on_hold'
  | 'completed'
  | 'archived';

export type KanbanColumn = 'todo' | 'in_progress' | 'done';

export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  category: string;
  startDate: string;
  deadline?: string;
  importance: TaskPriority;
  expectedOutcome: string;
  status: ProjectStatus;
  linkedGoalId?: string;
  linkedSkillId?: string;
  history: {date: string; note: string}[];
  createdAt: string;
  updatedAt: string;
}

export interface ProjectSubtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface ProjectTask {
  id: string;
  projectId: string;
  title: string;
  description?: string;
  column: KanbanColumn;
  priority: TaskPriority;
  deadline?: string;
  estimatedMin: number;
  spentMin: number;
  milestoneId?: string;
  subtasks: ProjectSubtask[];
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMilestone {
  id: string;
  projectId: string;
  title: string;
  deadline?: string;
  completed: boolean;
  completedAt?: string;
}

export interface ProjectTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  defaultTasks: {title: string; priority: TaskPriority; estimatedMin: number}[];
  defaultMilestones: string[];
  createdAt: string;
}

// =========================================================================
// MODULE 6: DECISION JOURNAL
// =========================================================================
export interface DecisionOption {
  id: string;
  label: string;
  pros: string;
  cons: string;
}

export interface DecisionEntry {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  context: string;
  problem: string;
  options: DecisionOption[];
  expectedOutcome: string;
  chosenOptionId?: string;
  chosenOptionLabel: string;
  reason: string;
  confidence: number; // 1..10
  reviewDate?: string; // YYYY-MM-DD
  linkedGoalId?: string;
  linkedProjectId?: string;
  review?: {
    reviewedAt: string;
    actualOutcome: string;
    wentWell: string;
    wentWrong: string;
    unexpectedFactors: string;
    lessonsLearned: string;
    improvements: string;
  };
  createdAt: string;
  updatedAt: string;
}

// =========================================================================
// MODULE 7: TIME AUDIT
// =========================================================================
export interface TimeRecord {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  durationMin: number;
  category: string;
  activity: string;
  description?: string;
  linkedTaskId?: string;
  linkedProjectId?: string;
  createdAt: string;
}

// =========================================================================
// MODULE 9: PERSONAL ARCHIVE
// =========================================================================
export type ArchiveCategory =
  | 'documents'
  | 'certificates'
  | 'study'
  | 'images'
  | 'personal'
  | 'references'
  | 'other';

export interface ArchiveFileRecord {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  category: ArchiveCategory;
  folder: string;
  description: string;
  tags: string[];
  storageKind: 'indexeddb_blob' | 'metadata_only';
  importedAt: string;
  updatedAt: string;
}

// =========================================================================
// MODULE 10: LIFE TIMELINE
// =========================================================================
export type TimelineCategory =
  | 'event'
  | 'achievement'
  | 'goal'
  | 'project'
  | 'skill'
  | 'book'
  | 'lesson'
  | 'milestone'
  | 'memory';

export interface TimelineEntry {
  id: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  category: TimelineCategory;
  imageDataUrl?: string;
  relatedGoalId?: string;
  relatedProjectId?: string;
  tags: string[];
  sourceKey?: string; // deduplication key when imported from completed goals/projects/books/skills
  createdAt: string;
}

// =========================================================================
// MODULE 11: ANTI-PROCRASTINATION MODE
// =========================================================================
export interface MicroStep {
  id: string;
  title: string;
  estimatedMin: number;
  completed: boolean;
  skipped: boolean;
}

export interface AntiProcrastinationTask {
  id: string;
  title: string;
  sourceTaskId?: string;
  sourceProjectTaskId?: string;
  estimatedMin: number;
  scheduledDate: string; // YYYY-MM-DD
  steps: MicroStep[];
  startedCount: number;
  resumedCount: number;
  wasPostponed: boolean;
  timeSpentMin: number;
  status: 'active' | 'completed' | 'postponed';
  createdAt: string;
  updatedAt: string;
}

// =========================================================================
// MODULE 12: SAFE MODE (Inappropriate Content Protection)
// =========================================================================
export type SafeSensitivity = 'low' | 'medium' | 'high';

export interface SafeKeyword {
  id: string;
  term: string;
  enabled: boolean;
  isDefault?: boolean;
  createdAt: string;
}

/**
 * Privacy-safe metadata record only.
 * NEVER stores triggering private text, passwords, messages, or screenshots.
 */
export interface SafeModeEvent {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  source: 'in_app_guard' | 'accessibility_service';
  matchedRuleLabel: string; // configured keyword label, NOT user text
  sensitivity: SafeSensitivity;
  falsePositive: boolean;
  actionTaken: 'warning_shown';
  createdAt: string;
}

export interface SafeModeState {
  enabled: boolean;
  sensitivity: SafeSensitivity;
  keywords: SafeKeyword[];
  excludedKeywords: string[];
  excludedApps: string[];
  events: SafeModeEvent[];
  accessibilityConnected: boolean;
}

// =========================================================================
// MODULE 13: DIGITAL WELLBEING (Phone Usage Monitoring)
// =========================================================================
export interface TrackedAppUsage {
  id: string;
  appName: string;
  packageName?: string;
  category?: string;
  dailyLimitMin?: number;
  limitPaused?: boolean;
  isSelfApp?: boolean;
  createdAt: string;
}

export interface AppDailyUsageLog {
  id: string;
  appId: string;
  date: string; // YYYY-MM-DD
  minutes: number;
  launches: number;
  source: 'in_app_auto' | 'manual' | 'imported';
  updatedAt: string;
}

export interface WellbeingLimitEvent {
  id: string;
  date: string;
  time: string;
  appId?: string;
  appName: string;
  thresholdPct: number;
  minutesUsed: number;
  limitMin: number;
  createdAt: string;
}

export interface DigitalWellbeingState {
  dailyPhoneLimitMin: number;
  alertsEnabled: boolean;
  lastAlertDate: string;
  alertThresholdsFired: number[]; // e.g. [75, 90, 100] reset each day
  apps: TrackedAppUsage[];
  logs: AppDailyUsageLog[];
  limitEvents: WellbeingLimitEvent[];
}

// =========================================================================
// MODULE 14: QAZA PRAYER TRACKER
// =========================================================================
export type QazaPrayerKey = 'bomdod' | 'peshin' | 'asr' | 'shom' | 'xufton';

export interface QazaLogEntry {
  id: string;
  prayer: QazaPrayerKey;
  count: number;
  date: string; // YYYY-MM-DD
  notes?: string;
  createdAt: string;
}

export interface QazaGoals {
  dailyGoal: number;
  weeklyGoal: number;
  monthlyGoal: number;
  remindersPaused: boolean;
}

export interface QazaState {
  initialEstimates: Record<QazaPrayerKey, number>;
  logs: QazaLogEntry[];
  goals: QazaGoals;
}

// =========================================================================
// MODULE 15: NOTIFICATION CENTER SETTINGS & LOGS
// =========================================================================
export type NotificationCategoryKey =
  | 'prayer'
  | 'qaza'
  | 'task'
  | 'habit'
  | 'english'
  | 'arabic'
  | 'workout'
  | 'reading'
  | 'focus'
  | 'dailyPlan'
  | 'weeklyReview'
  | 'goals'
  | 'wellbeing'
  | 'safeMode';

export interface NotificationCategorySetting {
  enabled: boolean;
  sound: boolean;
  priority: ReminderPriority;
}

export interface NotificationLogItem {
  id: string;
  reminderId?: string;
  category: ReminderCategory;
  title: string;
  message: string;
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime: string; // HH:MM
  status: 'fired' | 'completed' | 'dismissed' | 'missed';
  priority: ReminderPriority;
  createdAt: string;
}

export interface NotificationCenterState {
  categorySettings: Record<NotificationCategoryKey, NotificationCategorySetting>;
  quietHoursEnabled: boolean;
  quietStart: string; // HH:MM
  quietEnd: string; // HH:MM
  logs: NotificationLogItem[];
}

export type AITaskType =
  | 'coach'
  | 'fitness'
  | 'arabic'
  | 'ilm'
  | 'speaking'
  | 'writing'
  | 'grammar'
  | 'vocabulary'
  | 'listening'
  | 'reading'
  | 'shadowing'
  | 'study_plan'
  | 'progress_analysis';

export type ContextAreaKey =
  | 'goals'
  | 'tasks'
  | 'habits'
  | 'learning'
  | 'arabic'
  | 'ilm'
  | 'vocabulary'
  | 'books'
  | 'schedule'
  | 'fitness'
  | 'finance'
  | 'journal'
  | 'qaza'
  | 'projects'
  | 'statistics'
  | 'notes';

export type AIAssistantMode = 'general' | 'coach' | 'learning';

export type AIMemoryCategory =
  | 'goal'
  | 'preference'
  | 'project'
  | 'routine'
  | 'progress'
  | 'fact';

export interface AIMemoryItem {
  id: string;
  category: AIMemoryCategory;
  content: string;
  approved: boolean;
  source: 'user' | 'assistant_proposed';
  createdAt: string;
  updatedAt: string;
}

export type AIToolName =
  | 'get_today_tasks'
  | 'get_habits_summary'
  | 'get_goals_summary'
  | 'get_weekly_progress'
  | 'get_learning_progress'
  | 'get_fitness_summary'
  | 'get_qaza_remaining'
  | 'get_books_summary'
  | 'get_projects_summary'
  | 'get_finance_summary'
  | 'get_journal_summary'
  | 'search_notes'
  | 'get_statistics'
  | 'create_task'
  | 'complete_task'
  | 'delete_task'
  | 'create_reminder'
  | 'create_habit'
  | 'create_goal'
  | 'add_note'
  | 'log_qaza'
  | 'save_memory';

export interface AIToolActionProposal {
  id: string;
  tool: AIToolName;
  label: string;
  summary: string;
  args: Record<string, unknown>;
  requiresConfirmation: boolean;
  status: 'pending' | 'executed' | 'cancelled' | 'failed';
  resultMessage?: string;
  executedAt?: string;
}

export interface GeminiAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'text' | 'note_ref' | 'book_ref';
  previewText: string;
}

export interface GeminiMessage {
  id: string;
  role: 'user' | 'assistant';
  taskType: AITaskType;
  mode?: AIAssistantMode;
  intentKind?: 'answer' | 'retrieve' | 'propose' | 'execute';
  text: string;
  model?: string;
  errorCode?: string;
  retryable?: boolean;
  latencyMs?: number;
  source: 'gemini' | 'local' | 'error';
  toolProposal?: AIToolActionProposal;
  attachments?: GeminiAttachment[];
  createdAt: string;
}

export interface AiConversation {
  id: string;
  title: string;
  mode: AIAssistantMode;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  messages: GeminiMessage[];
}

export interface GeminiUsageLogEntry {
  id: string;
  date: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  taskType: AITaskType;
}

export interface GeminiAIState {
  enabled: boolean;
  contextSharing: boolean;
  dailyLimit: number;
  approvedContextAreas: Record<ContextAreaKey, boolean>;
  messages: GeminiMessage[]; // Legacy mirror kept for backwards compatibility
  conversations: AiConversation[];
  activeConversationId: string | null;
  memories: AIMemoryItem[];
  usageLog: GeminiUsageLogEntry[];
  streamEnabled: boolean;
  fastMode: boolean;
  voiceLang: 'uz-UZ' | 'en-US' | 'ar-SA';
  autoSpeak: boolean;
  responseStyle: 'concise' | 'balanced' | 'detailed';
}

// =========================================================================
// MODULE 17: MULTILEVEL ENGLISH ACADEMY
// =========================================================================
export type AcademyLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
export type AcademySkill = 'speaking' | 'listening' | 'writing' | 'reading' | 'vocabulary' | 'shadowing';

export interface SpeakingSessionRecord {
  id: string;
  date: string;
  level: AcademyLevel;
  mode: 'conversation' | 'picture' | 'opinion' | 'daily';
  topic: string;
  transcript: string;
  hasAudio: boolean;
  audioDurationSec: number;
  aiFeedback?: string;
  createdAt: string;
}

export interface WritingDraftVersion {
  id: string;
  savedAt: string;
  text: string;
  wordCount: number;
  aiFeedback?: string;
}

export interface WritingDraftRecord {
  id: string;
  taskId: string;
  title: string;
  kind: 'essay' | 'letter' | 'report' | 'opinion';
  level: AcademyLevel;
  currentText: string;
  versions: WritingDraftVersion[];
  updatedAt: string;
}

export interface ListeningAttemptRecord {
  id: string;
  missionId: string;
  level: AcademyLevel;
  score: number;
  total: number;
  date: string;
}

export interface ReadingAttemptRecord {
  id: string;
  passageId: string;
  level: AcademyLevel;
  score: number;
  total: number;
  timedSec?: number;
  date: string;
}

export interface ShadowingSessionRecord {
  id: string;
  scriptId: string;
  level: AcademyLevel;
  accent: string;
  repetitions: number;
  hasAudio: boolean;
  date: string;
  createdAt: string;
}

export interface VocabCardMeta {
  box: number;
  intervalDays: number;
  ease: number;
  lapses: number;
  nextReviewDate: string;
  definitionEn?: string;
  antonyms?: string;
  collocations?: string;
  wordFamily?: string;
  topic?: string;
}

export interface AcademySkillStats {
  sessions: number;
  minutes: number;
  xp: number;
}

export interface EnglishAcademyState {
  currentLevel: AcademyLevel;
  targetLevel: AcademyLevel;
  targetExamDate: string;
  dailyStudyMin: number;
  preferredActivities: AcademySkill[];
  placementCompleted: boolean;
  placementScore?: number;
  xp: number;
  streakDays: number;
  lastStudyDate?: string;
  completedMissionIds: string[];
  completedLessonIds: string[];
  unlockedBadges: string[];
  skillStats: Record<AcademySkill, AcademySkillStats>;
  speakingSessions: SpeakingSessionRecord[];
  writingDrafts: WritingDraftRecord[];
  listeningAttempts: ListeningAttemptRecord[];
  readingAttempts: ReadingAttemptRecord[];
  shadowingSessions: ShadowingSessionRecord[];
  vocabMeta: Record<string, VocabCardMeta>;
}

export interface AppSettings {
  language: Language;
  theme: ThemeMode;
  dailyWaterGoalMl: number;
  dailyEnglishGoalMin: number;
  dailyLearningGoalMin: number;
  dailyAvailableMinutes: number;
  timeFormat: '24h' | '12h';
  weekStartDay: 'mon' | 'sun';
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  notificationsEnabled: boolean;
  lockEnabled: boolean;
  lockPinHash?: string;
  lockTimeoutMin: number;
  userAge?: number;
  aiPrivacyAccepted: boolean;
  lastBackupDate?: string;
  defaultCurrency?: string;
}

export interface AppDataState {
  version: number;
  lastResetDate?: string;
  settings: AppSettings;
  tasks: TaskItem[];
  habits: HabitItem[];
  exercises: ExerciseItem[];
  workoutPlans: WorkoutPlan[];
  workoutLogs: WorkoutLog[];
  bodyWeights: BodyWeightEntry[];
  meals: MealEntry[];
  waterLogs: WaterDayLog[];
  englishVocab: VocabItem[];
  englishGrammar: GrammarTopic[];
  englishPractice: EnglishPracticeLog[];
  arabicLearnedLetters: string[];
  arabicVocab: ArabicVocabItem[];
  arabicLogs: ArabicProgressLog[];
  generalTopics: GeneralTopic[];
  books: ReadingBook[];
  readingSessions: ReadingSession[];
  readingGoals: ReadingGoals;
  studySessions: StudySessionLog[];
  islamicNotes: IslamicNote[];
  worshipItems: WorshipItem[];
  journalEntries: JournalEntry[];
  transactions: FinanceTransaction[];
  financialGoals: FinancialGoal[];
  assets: AssetRecord[];
  workSkillLogs: WorkSkillLog[];
  goals: LifeGoal[];
  coachMessages: CoachMessage[];
  focusSessions: FocusSession[];
  quickCaptures: QuickCaptureItem[];
  reminders: ReminderItem[];
  weeklyReviews: WeeklyReviewReport[];
  recentSearches: string[];
  // Advanced Modules State
  dashboardPrefs: DashboardPreferences;
  brainNotes: BrainNote[];
  skills: SkillNode[];
  skillPracticeLogs: SkillPracticeLog[];
  projects: ProjectItem[];
  projectTasks: ProjectTask[];
  projectMilestones: ProjectMilestone[];
  projectTemplates: ProjectTemplate[];
  decisions: DecisionEntry[];
  timeRecords: TimeRecord[];
  timeCategories: string[];
  archiveFiles: ArchiveFileRecord[];
  timelineEntries: TimelineEntry[];
  antiProcrastinationTasks: AntiProcrastinationTask[];
  // Digital Discipline & Islamic Productivity Modules
  safeMode: SafeModeState;
  digitalWellbeing: DigitalWellbeingState;
  qaza: QazaState;
  notificationCenter: NotificationCenterState;
  // Gemini AI Hub & Multilevel English Academy
  geminiAI: GeminiAIState;
  englishAcademy: EnglishAcademyState;
  // Extended Fitness & Recovery Module
  fitness: FitnessModuleState;
  // Arabic Academy Module (MSA / الفصحى A1-C2)
  arabicAcademy: ArabicAcademyState;
  // ILM Education Academy Module
  ilmAcademy: IlmAcademyState;
  // Digital Library & Audiobook Module (Books)
  library: LibraryModuleState;
  // Media Center Module (Video, Music, Quran)
  mediaCenter: MediaCenterState;
}

// =========================================================================
// MODULE 18: ARABIC ACADEMY (MSA / الفصحى, A1–C2, Uzbek Explanations)
// =========================================================================
export type ArabicLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type ArabicSkill =
  | 'alphabet'
  | 'vocabulary'
  | 'grammar'
  | 'reading'
  | 'listening'
  | 'speaking'
  | 'writing';

export interface ArabicVocabCardMeta {
  level: ArabicLevel;
  topic: string;
  collection?: string;
  favorite?: boolean;
  exampleAr?: string;
  exampleTranslit?: string;
  exampleUz?: string;
  synonyms?: string;
  antonyms?: string;
  box: number; // Leitner box 1..5
  ease: number;
  intervalDays: number;
  nextReviewDate: string; // YYYY-MM-DD
  reviews: number;
  correct: number;
  lapses: number;
  mastered?: boolean;
}

export interface ArabicSkillStats {
  level: ArabicLevel;
  sessions: number;
  minutes: number;
  correct: number;
  total: number;
  xp: number;
}

export interface ArabicReadingHighlight {
  id: string;
  passageId: string;
  text: string;
  note?: string;
  createdAt: string;
}

export interface ArabicSpeakingRecord {
  id: string;
  taskId: string;
  level: ArabicLevel;
  mode: 'pronunciation' | 'dialogue' | 'roleplay' | 'discussion';
  promptAr: string;
  transcript: string;
  inputKind: 'speech_api' | 'text_fallback';
  aiFeedback?: string;
  date: string;
  createdAt: string;
}

export interface ArabicWritingSubmission {
  id: string;
  taskId: string;
  title: string;
  level: ArabicLevel;
  originalText: string;
  wordCount: number;
  aiCorrection?: string;
  aiExplanation?: string;
  date: string;
  createdAt: string;
}

export interface ArabicExerciseAttempt {
  id: string;
  exerciseId: string;
  type:
    | 'mcq'
    | 'fill_blank'
    | 'matching'
    | 'ordering'
    | 'translation'
    | 'grammar_fix'
    | 'vocab_recall'
    | 'reading'
    | 'listening';
  level: ArabicLevel;
  skill: ArabicSkill;
  correct: boolean;
  date: string;
  createdAt: string;
}

export interface ArabicAssessmentResult {
  id: string;
  assessmentId: string;
  kind: 'placement' | 'unit' | 'skill' | 'level_exam' | 'weekly';
  level: ArabicLevel;
  skill?: ArabicSkill;
  score: number;
  total: number;
  pct: number;
  passed: boolean;
  recommendedLevel?: ArabicLevel;
  date: string;
  createdAt: string;
}

export interface ArabicCoachMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  lessonContext?: string;
  model?: string;
  errorCode?: string;
  retryable?: boolean;
  source: 'gemini' | 'local' | 'error';
  createdAt: string;
}

export interface ArabicCertificateRecord {
  id: string;
  level: ArabicLevel;
  issuedAt: string;
  assessmentIds: string[];
  note: string;
}

export interface ArabicStudyPlanSettings {
  targetLevel: ArabicLevel;
  dailyStudyMin: number;
  priorities: ArabicSkill[];
  studyDays: number[]; // 0=Sun..6=Sat
  preferredTime: string; // HH:MM
}

export interface ArabicAcademyState {
  currentLevel: ArabicLevel;
  placementCompleted: boolean;
  placementScore?: number;
  currentLessonId: string;
  xp: number;
  streakDays: number;
  lastStudyDate?: string;
  totalStudyMin: number;
  dailyActivity: Record<string, {minutes: number; xp: number; exercises: number}>;
  completedRuleIds: string[]; // harakat / reading rule lessons
  completedGrammarIds: string[];
  completedLessonIds: string[];
  completedReadingIds: string[];
  bookmarkedReadingIds: string[];
  completedListeningIds: string[];
  readingHighlights: ArabicReadingHighlight[];
  vocabMeta: Record<string, ArabicVocabCardMeta>; // keyed by ArabicVocabItem.id or bank id
  vocabCollections: string[];
  personalNotes: Record<string, string>;
  speakingRecords: ArabicSpeakingRecord[];
  writingSubmissions: ArabicWritingSubmission[];
  exerciseAttempts: ArabicExerciseAttempt[];
  assessmentResults: ArabicAssessmentResult[];
  certificates: ArabicCertificateRecord[];
  achievements: string[];
  coachMessages: ArabicCoachMessage[];
  aiDataPermission: boolean;
  plan: ArabicStudyPlanSettings;
  skillStats: Record<ArabicSkill, ArabicSkillStats>;
  syncedAt?: string;
}

// =========================================================================
// MODULE 19: ILM EDUCATION ACADEMY (Multi-Subject Learning Platform)
// =========================================================================
export type IlmCategory =
  | 'languages'
  | 'islamic_studies'
  | 'mathematics'
  | 'science'
  | 'history'
  | 'geography'
  | 'technology'
  | 'programming'
  | 'general_knowledge'
  | 'personal_development'
  | 'other';

export type IlmDifficulty = 'beginner' | 'elementary' | 'intermediate' | 'upper_intermediate' | 'advanced';

export type IlmExerciseType =
  | 'mcq'
  | 'true_false'
  | 'fill_blank'
  | 'matching'
  | 'ordering'
  | 'short_answer'
  | 'translation'
  | 'flashcard'
  | 'listening'
  | 'reading'
  | 'problem_solving';

export interface IlmResourceRef {
  id: string;
  kind: 'book' | 'archive_file' | 'external_link' | 'download_note';
  title: string;
  refId?: string; // ReadingBook.id or ArchiveFileRecord.id (no file duplication)
  url?: string;
  format?: 'pdf' | 'epub' | 'video' | 'audio' | 'doc' | 'link';
  permissionNote?: string;
  createdAt: string;
}

export interface IlmExercise {
  id: string;
  courseId?: string;
  lessonId?: string;
  topic: string;
  category: IlmCategory;
  difficulty: IlmDifficulty;
  type: IlmExerciseType;
  prompt: string;
  passage?: string; // for reading / listening transcript
  mediaUrl?: string; // optional safe audio/image URL
  options?: string[];
  pairs?: {left: string; right: string}[]; // matching
  tokens?: string[]; // ordering
  correctAnswer: string; // required for auto-validation (except flashcard self-grade)
  acceptableAnswers?: string[]; // aliases for fill_blank / short_answer / translation
  explanation: string;
  createdAt: string;
}

export interface IlmLesson {
  id: string;
  title: string;
  estimatedMin: number;
  explanation: string;
  videoUrl?: string;
  audioUrl?: string;
  illustrationUrl?: string;
  examples: string[];
  resources: IlmResourceRef[];
  exerciseIds: string[];
  order: number;
}

export interface IlmUnit {
  id: string;
  title: string;
  lessons: IlmLesson[];
}

export interface IlmModule {
  id: string;
  title: string;
  units: IlmUnit[];
}

export interface IlmCourse {
  id: string;
  title: string;
  description: string;
  category: IlmCategory;
  difficulty: IlmDifficulty;
  objectives: string[];
  estimatedMin: number;
  status: 'draft' | 'published';
  enrolled: boolean;
  bookmarked: boolean;
  isUserCreated: boolean;
  sourceNote?: string; // e.g. user-authored or external syllabus reference
  linkedAcademy?: 'english' | 'arabic'; // bridge to specialized academy without duplicating content
  modules: IlmModule[];
  resources: IlmResourceRef[];
  lastLessonId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IlmExerciseAttempt {
  id: string;
  exerciseId: string;
  courseId?: string;
  lessonId?: string;
  topic: string;
  category: IlmCategory;
  difficulty: IlmDifficulty;
  type: IlmExerciseType;
  userAnswer: string;
  correct: boolean;
  date: string;
  createdAt: string;
}

export type IlmAssessmentKind =
  | 'lesson_quiz'
  | 'module_assessment'
  | 'course_exam'
  | 'weekly_test'
  | 'final_assessment'
  | 'custom_practice';

export interface IlmAssessmentQuestionResult {
  exerciseId: string;
  prompt: string;
  userAnswer: string;
  correctAnswer: string;
  correct: boolean;
  explanation: string;
}

export interface IlmAssessmentResult {
  id: string;
  kind: IlmAssessmentKind;
  title: string;
  courseId?: string;
  category?: IlmCategory;
  timeLimitMin?: number;
  elapsedSec?: number;
  passPct: number;
  score: number;
  total: number;
  pct: number;
  passed: boolean;
  details: IlmAssessmentQuestionResult[];
  date: string;
  createdAt: string;
}

export interface IlmLearningPathMilestone {
  id: string;
  title: string;
  courseId?: string;
  linkedAcademy?: 'english' | 'arabic';
  requiredLessons?: number;
  targetAssessmentPct?: number;
}

export interface IlmLearningPath {
  id: string;
  title: string;
  description: string;
  startLevel: IlmDifficulty;
  targetLevel: IlmDifficulty;
  objectives: string[];
  orderedCourseIds: string[];
  linkedAcademies: ('english' | 'arabic')[];
  milestones: IlmLearningPathMilestone[];
  isCustom: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IlmSRSCard {
  id: string;
  front: string;
  back: string;
  topic: string;
  category: IlmCategory;
  courseId?: string;
  lessonId?: string;
  sourceKind: 'concept' | 'difficult_question' | 'flashcard' | 'review';
  box: number; // Leitner 1..5
  ease: number; // SM-2 ease >= 1.3
  intervalDays: number;
  nextReviewDate: string; // YYYY-MM-DD
  reviews: number;
  correct: number;
  lapses: number;
  createdAt: string;
}

export interface IlmLessonNote {
  id: string;
  courseId?: string;
  lessonId?: string;
  bookId?: string;
  title: string;
  content: string;
  updatedAt: string;
  createdAt: string;
}

export interface IlmCoachMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  contextLabel?: string;
  model?: string;
  errorCode?: string;
  retryable?: boolean;
  source: 'gemini' | 'local' | 'error';
  createdAt: string;
}

export interface IlmReminderConfig {
  dailyLearningEnabled: boolean;
  dailyLearningTime: string; // HH:MM
  unfinishedLessonEnabled: boolean;
  revisionEnabled: boolean;
  revisionTime: string; // HH:MM
  assessmentEnabled: boolean;
  weeklyReviewEnabled: boolean;
  weeklyReviewDay: number; // 0=Sun..6=Sat
}

export interface IlmGamificationPrefs {
  leaderboardOptIn: boolean;
  displayName: string;
  dailyGoalMin: number;
}

export interface IlmDailyActivity {
  minutes: number;
  xp: number;
  lessons: number;
  exercises: number;
  byCategory?: Partial<Record<IlmCategory, number>>;
}

export interface IlmAcademyState {
  courses: IlmCourse[];
  exercises: IlmExercise[];
  completedLessonIds: string[];
  exerciseAttempts: IlmExerciseAttempt[];
  assessmentResults: IlmAssessmentResult[];
  learningPaths: IlmLearningPath[];
  srsCards: IlmSRSCard[];
  lessonNotes: IlmLessonNote[];
  bookmarkedResourceIds: string[];
  dailyActivity: Record<string, IlmDailyActivity>;
  xp: number;
  streakDays: number;
  lastStudyDate?: string;
  totalStudyMin: number;
  lastCourseId?: string;
  lastLessonId?: string;
  achievements: string[];
  coachMessages: IlmCoachMessage[];
  aiDataPermission: boolean;
  reminders: IlmReminderConfig;
  gamification: IlmGamificationPrefs;
  syncedAt?: string;
}

// =========================================================================
// MODULE 20: DIGITAL LIBRARY & AUDIOBOOKS (BOOKS)
// =========================================================================
export type BookCategoryKey =
  | 'fiction'
  | 'nonfiction'
  | 'history'
  | 'science'
  | 'psychology'
  | 'philosophy'
  | 'islamic'
  | 'education'
  | 'personal_dev'
  | 'biography'
  | 'literature'
  | 'other';

export type BookFormat = 'physical' | 'epub' | 'pdf' | 'audiobook' | 'ebook_audio';

export interface AudioChapter {
  id: string;
  title: string;
  startSec: number;
  durationSec?: number;
  fileId?: string; // If user imported separate chapter audio files
  mappedEbookChapterIdx?: number; // Enables reliable cross-format sync
}

export interface BookReadingPosition {
  chapterIndex: number;
  chapterTitle?: string;
  pageNumber: number; // 1-indexed for PDF / virtual page for EPUB
  scrollFraction: number; // 0..1 inside chapter
  percent: number; // 0..100 overall
  updatedAt: string;
}

export interface BookListeningPosition {
  chapterIndex: number;
  seconds: number;
  durationSec: number;
  percent: number; // 0..100
  playbackRate: number;
  updatedAt: string;
}

export interface BookCollection {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BookBookmark {
  id: string;
  bookId: string;
  kind: 'reading' | 'listening';
  label: string;
  chapterIndex?: number;
  pageNumber?: number;
  positionSec?: number;
  snippet?: string;
  createdAt: string;
}

export interface BookHighlight {
  id: string;
  bookId: string;
  chapterIndex: number;
  pageNumber?: number;
  quote: string;
  note?: string;
  color: 'amber' | 'emerald' | 'sky' | 'rose';
  createdAt: string;
}

export interface BookNoteItem {
  id: string;
  bookId: string;
  kind: 'note' | 'quote';
  content: string;
  sourceRef?: string; // e.g. "Ch. 3 · p. 42"
  tags: string[];
  linkedBrainNoteId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ListeningSession {
  id: string;
  bookId: string;
  date: string; // YYYY-MM-DD
  durationSec: number;
  startSec: number;
  endSec: number;
  chapterTitle?: string;
  createdAt: string;
}

export interface ReaderPreferences {
  fontSize: number; // 14..26
  fontFamily: 'sans' | 'serif' | 'mono';
  lineHeight: number; // 1.4..2.2
  textAlign: 'left' | 'justify';
  theme: 'light' | 'sepia' | 'dark';
  fullscreenDefault: boolean;
}

export interface LibraryRecommendationPrefs {
  enabled: boolean;
  interests: BookCategoryKey[];
}

export interface LibraryModuleState {
  collections: BookCollection[];
  bookmarks: BookBookmark[];
  highlights: BookHighlight[];
  bookNotes: BookNoteItem[];
  listeningSessions: ListeningSession[];
  archivedBookHistory: {
    bookId: string;
    title: string;
    author: string;
    status: BookStatus;
    pagesRead: number;
    totalPages: number;
    readingTimeMin: number;
    listeningTimeMin: number;
    removedAt: string;
  }[];
  readerPrefs: ReaderPreferences;
  recommendationPrefs: LibraryRecommendationPrefs;
  lastReadBookId?: string;
  lastListenedBookId?: string;
  syncedAt?: string;
}

// =========================================================================
// MODULE 21: MEDIA CENTER (VIDEO, MUSIC, QURAN)
// =========================================================================
export type MediaKind = 'video' | 'music' | 'quran';

export interface MediaItem {
  id: string;
  kind: 'video' | 'music';
  title: string;
  artist?: string;
  album?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number;
  fileId: string; // Stored strictly in local IndexedDB (my_life_os_media_files)
  artworkDataUrl?: string;
  subtitleFileId?: string;
  subtitleLabel?: string;
  favorite: boolean;
  playCount: number;
  lastPositionSec: number;
  lastPlayedAt?: string;
  addedAt: string;
}

export interface MediaPlaylist {
  id: string;
  kind: 'video' | 'music';
  name: string;
  itemIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface MediaHistoryEntry {
  id: string;
  kind: MediaKind;
  itemId: string; // media item id OR "surah:N:ayah:M"
  title: string;
  subtitle?: string;
  positionSec: number;
  playedAt: string;
}

export type QuranReciterId =
  | 'ar.alafasy'
  | 'ar.husary'
  | 'ar.abdulbasitmurattal'
  | 'ar.abdullahbasfar';

export type QuranTranslationId = 'uz.sodik' | 'en.sahih' | 'none';

export interface QuranBookmark {
  id: string;
  surahNumber: number;
  ayahNumberInSurah: number;
  surahName: string;
  note?: string;
  createdAt: string;
}

export interface QuranNote {
  id: string;
  surahNumber: number;
  ayahNumberInSurah: number;
  surahName: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface QuranMemorizationItem {
  id: string;
  surahNumber: number;
  surahName: string;
  fromAyah: number;
  toAyah: number;
  targetRepeats: number;
  completedRepeats: number;
  memorized: boolean;
  updatedAt: string;
}

export interface MediaCenterState {
  items: MediaItem[];
  playlists: MediaPlaylist[];
  history: MediaHistoryEntry[];
  musicQueue: string[];
  musicPrefs: {
    shuffle: boolean;
    repeat: 'off' | 'all' | 'one';
    playbackRate: number;
    sleepMin: number;
    lastItemId?: string;
    eqEnabled: boolean;
    eqBass: number; // -10..10 dB
    eqMid: number; // -10..10 dB
    eqTreble: number; // -10..10 dB
  };
  videoPrefs: {
    playbackRate: number;
    subtitleSyncOffsetSec: number;
    subtitleEnabled: boolean;
    lastItemId?: string;
  };
  quranPrefs: {
    reciter: QuranReciterId;
    translation: QuranTranslationId;
    showTranslation: boolean;
    repeatMode: 'off' | 'ayah' | 'range' | 'surah';
    rangeFrom: number;
    rangeTo: number;
    playbackRate: number;
    sleepMin: number;
    arabicFontSize: number; // 22..40
    lastSurah: number;
    lastAyah: number;
  };
  quranBookmarks: QuranBookmark[];
  quranNotes: QuranNote[];
  quranMemorization: QuranMemorizationItem[];
  downloadedSurahs: {
    surahNumber: number;
    reciter: QuranReciterId;
    ayahCount: number;
    savedAt: string;
    sizeBytes?: number;
    mode?: 'chapter' | 'per_ayah';
    hasTimings?: boolean;
    fileVerified?: boolean;
  }[];
  syncedAt?: string;
}

// =========================================================================
// MODULE 22: ACCOUNT SYSTEM & CLOUD SYNCHRONIZATION (Firebase)
// =========================================================================
export type SyncStatus =
  | 'unauthenticated'
  | 'offline'
  | 'pending'
  | 'syncing'
  | 'synced'
  | 'failed'
  | 'conflict'
  | 'verification_required';

export type SyncModuleKey =
  | 'settings'
  | 'goals'
  | 'fitness'
  | 'learning'
  | 'books'
  | 'finance'
  | 'projects'
  | 'qaza'
  | 'aiChats'
  | 'mediaPreferences'
  | 'statistics';

export type SyncCollectionKey =
  | 'tasks'
  | 'habits'
  | 'journal'
  | 'notes'
  | 'transactions'
  | SyncModuleKey;

export type SyncModuleToggles = Record<SyncCollectionKey, boolean>;

export interface UserProfileDoc {
  uid: string;
  displayName: string;
  username?: string;
  photoUrl?: string;
  preferredLanguage: Language;
  themePreference: ThemeMode;
  timeZone: string;
  onboardingCompleted: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserPrivateAccountDoc {
  uid: string;
  email: string;
  emailVerified: boolean;
  providerIds: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface SyncMetaDoc {
  uid: string;
  schemaVersion: number;
  migrationStatus: 'pending' | 'in_progress' | 'completed' | 'skipped';
  lastDeviceId?: string;
  enabledModules: SyncModuleToggles;
  createdAt?: string;
  updatedAt?: string;
}

export type SyncConflictDomain = 'journal' | 'transactions' | 'tasks' | 'notes' | 'habits';

export type SyncConflictKind =
  | 'edit_vs_edit'
  | 'delete_vs_edit'
  | 'local_delete_vs_cloud_edit';

export interface SyncConflict {
  id: string;
  domain: SyncConflictDomain;
  conflictKind?: SyncConflictKind;
  recordId: string;
  label: string;
  localPreview: string;
  cloudPreview: string;
  localValue: Record<string, unknown>;
  cloudValue: Record<string, unknown>;
  detectedAt: string;
  cloudDeletedAt?: string;
  localDeletedAt?: string;
}

export interface LocalDataSummary {
  tasksCount: number;
  habitsCount: number;
  journalCount: number;
  notesCount: number;
  transactionsCount: number;
  workoutsCount: number;
  goalsCount: number;
  booksCount: number;
  projectsCount: number;
  aiConversationsCount: number;
  qazaLogsCount: number;
  learningRecordsCount: number;
  totalRecords: number;
}

export type MigrationMode = 'upload_local' | 'merge_both' | 'use_cloud';

export type MigrationProgressStatus =
  | 'idle'
  | 'running'
  | 'verifying'
  | 'completed'
  | 'partial'
  | 'blocked_by_conflicts'
  | 'interrupted'
  | 'failed';

export interface MigrationProgress {
  status: MigrationProgressStatus;
  stepLabel: string;
  completedUnits: number;
  totalUnits: number;
  error?: string;
  skippedModules?: string[];
  unresolvedConflictCount?: number;
}

export interface TombstoneMap {
  tasks: Record<string, string>;
  habits: Record<string, string>;
  journal: Record<string, string>;
  notes: Record<string, string>;
  transactions: Record<string, string>;
}
