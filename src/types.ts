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
  | 'safeMode'
  | 'wellbeing'
  | 'qaza'
  | 'settings'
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
  | 'neck'
  | 'calisthenics'
  | 'cardio';

export interface ExerciseItem {
  id: string;
  name: string;
  category: ExerciseCategory;
  defaultSets: number;
  defaultReps: string;
  defaultRestSec: number;
  notes?: string;
  isCustom?: boolean;
}

export interface WorkoutPlanExercise {
  exerciseId: string;
  sets: number;
  reps: string;
  restSec: number;
}

export interface WorkoutPlan {
  id: string;
  name: string;
  daysOfWeek: number[];
  exercises: WorkoutPlanExercise[];
  notes?: string;
  createdAt: string;
}

export interface LoggedSet {
  reps: number;
  weightKg: number;
  completed: boolean;
}

export interface WorkoutLogExercise {
  exerciseId: string;
  exerciseName: string;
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
}

export interface BodyWeightEntry {
  id: string;
  date: string;
  weightKg: number;
  notes?: string;
}

export interface MealEntry {
  id: string;
  date: string;
  time: string;
  mealName: string;
  foods: string;
  portion: string;
  notes?: string;
  createdAt: string;
}

export interface WaterDayLog {
  date: string;
  ml: number;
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
  | 'learning'
  | 'vocabulary'
  | 'schedule'
  | 'fitness'
  | 'notes';

export interface GeminiMessage {
  id: string;
  role: 'user' | 'assistant';
  taskType: AITaskType;
  text: string;
  model?: string;
  errorCode?: string;
  retryable?: boolean;
  latencyMs?: number;
  source: 'gemini' | 'local' | 'error';
  createdAt: string;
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
  messages: GeminiMessage[];
  usageLog: GeminiUsageLogEntry[];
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
}
