import {
  AIAssistantMode,
  AITaskType,
  AppDataState,
  GeminiAIState,
  GeminiUsageLogEntry,
} from '../types';
import {auth} from './firebase';
import {computeDailyProgress, computeOverallStreak, genId, todayISO} from './utils';

export interface GeminiStatusResponse {
  provider: 'gemini';
  configured: boolean;
  model: string;
  envVar?: string;
  limits: {
    timeoutMs: number;
    maxPerMinute: number;
    dailySoftLimit: number;
    usedLastMinute: number;
    usedToday: number;
  };
}

export interface GeminiChatResponse {
  provider: 'gemini';
  model?: string;
  ok: boolean;
  reply?: string;
  error?: string;
  retryable?: boolean;
  message?: string;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs?: number;
  usage?: {
    usedToday: number;
    dailySoftLimit: number;
  };
}

export function getTodayUsageCount(geminiAI: GeminiAIState, today: string = todayISO()): number {
  return geminiAI.usageLog.filter((entry) => entry.date === today).length;
}

function getAIAuthErrorMessage(code: string | undefined, lang: 'uz' | 'en'): string | null {
  switch (code) {
    case 'AUTH_REQUIRED':
      return lang === 'uz'
        ? 'AI funksiyalaridan foydalanish uchun tizimga kiring (Email tasdiqlangan hisob kerak). Barcha oflayn boʻlimlar Mehmon rejimida ishlayveradi.'
        : 'Sign in with a verified email account to use AI features. All offline modules continue working in Guest Mode.';
    case 'EMAIL_NOT_VERIFIED':
      return lang === 'uz'
        ? 'AI funksiyalaridan foydalanish uchun avval email manzilingizni tasdiqlang.'
        : 'Please verify your email address before using AI features.';
    case 'AUTH_TOKEN_EXPIRED':
    case 'AUTH_TOKEN_REVOKED':
    case 'AUTH_TOKEN_INVALID':
    case 'AUTH_TOKEN_MALFORMED':
      return lang === 'uz'
        ? 'Sessiya yaroqsiz yoki muddati tugagan. Iltimos, qayta tizimga kiring.'
        : 'Your session is invalid or expired. Please sign in again.';
    case 'AUTH_USER_DISABLED':
      return lang === 'uz'
        ? 'Ushbu hisob vaqtincha bloklangan.'
        : 'This account has been disabled.';
    case 'OWNER_ACCESS_DENIED':
      return lang === 'uz'
        ? 'AI funksiyalaridan faqat ilova egasi foydalanishi mumkin. Barcha oflayn boʻlimlar ishlashda davom etadi.'
        : 'AI features are restricted to the application owner. All offline modules remain available.';
    case 'OWNER_CONFIG_UNAVAILABLE':
      return lang === 'uz'
        ? 'AI xizmati hozircha sozlanmagan. Barcha oflayn boʻlimlar ishlashda davom etadi.'
        : 'The AI service is not currently configured. All offline modules remain available.';
    case 'AUTH_VERIFICATION_UNAVAILABLE':
      return lang === 'uz'
        ? 'Autentifikatsiya tekshiruvi vaqtincha mavjud emas. Keyinroq qayta urinib koʻring.'
        : 'Authentication verification is temporarily unavailable. Please try again later.';
    default:
      return null;
  }
}

async function getVerifiedAuthHeaders(
  lang: 'uz' | 'en',
): Promise<
  | {ok: true; headers: Record<string, string>}
  | {ok: false; status: number; data: GeminiChatResponse}
> {
  const user = auth.currentUser;
  if (!user) {
    return {
      ok: false,
      status: 401,
      data: {
        provider: 'gemini',
        ok: false,
        error: 'AUTH_REQUIRED',
        retryable: false,
        message: getAIAuthErrorMessage('AUTH_REQUIRED', lang) ?? '',
      },
    };
  }
  if (!user.emailVerified) {
    return {
      ok: false,
      status: 403,
      data: {
        provider: 'gemini',
        ok: false,
        error: 'EMAIL_NOT_VERIFIED',
        retryable: false,
        message: getAIAuthErrorMessage('EMAIL_NOT_VERIFIED', lang) ?? '',
      },
    };
  }
  try {
    // Kept strictly in memory for this single request; never persisted to localStorage or IndexedDB.
    const idToken = await user.getIdToken();
    return {
      ok: true,
      headers: {Authorization: `Bearer ${idToken}`},
    };
  } catch {
    return {
      ok: false,
      status: 401,
      data: {
        provider: 'gemini',
        ok: false,
        error: 'AUTH_TOKEN_INVALID',
        retryable: false,
        message: getAIAuthErrorMessage('AUTH_TOKEN_INVALID', lang) ?? '',
      },
    };
  }
}

export async function fetchGeminiStatus(): Promise<GeminiStatusResponse | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return null;
  }
  try {
    const idToken = await user.getIdToken();
    const res = await fetch('/api/ai/status', {
      headers: {Authorization: `Bearer ${idToken}`},
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.provider !== 'gemini') return null;
    return data as GeminiStatusResponse;
  } catch {
    return null;
  }
}

export function buildMemoriesSummary(state: AppDataState, maxChars = 1000): string {
  const approved = state.geminiAI.memories.filter((m) => m.approved);
  if (approved.length === 0) return '';
  const lines = approved.slice(0, 18).map((m) => `- [${m.category}] ${m.content.slice(0, 180)}`);
  return lines.join('\n').slice(0, maxChars);
}

/**
 * Builds minimum-necessary context strictly respecting the user's approved areas
 * and Gemini context sharing toggle. Never includes passwords, PINs, Safe Mode logs,
 * or private archive files.
 */
export function buildMinimizedContext(state: AppDataState, taskType: AITaskType): string {
  const ai = state.geminiAI;
  if (taskType === 'fitness') {
    if (!state.fitness.settings.aiDataPermission)
      return `Language: ${state.settings.language}\nTaskType: fitness\nNote: User did not grant Fitness data access. Answer generally without assuming saved records.`;
    const today = todayISO();
    const recentLogs = state.workoutLogs
      .filter((w) => w.completed)
      .slice(0, 8)
      .map((w) => `${w.date}:${w.title}(${w.durationMin}m,${w.exercises.length}ex)`)
      .join('; ');
    const plans = state.workoutPlans
      .slice(0, 6)
      .map((p) => `${p.name}[${p.exercises.length}ex,days:${p.daysOfWeek.join(',')}]`)
      .join('; ');
    const rec = state.fitness.recoveryLogs.find((r) => r.date === today);
    const todayWater = state.waterLogs.find((w) => w.date === today)?.ml ?? 0;
    const lines = [
      `Language: ${state.settings.language}`,
      `TaskType: fitness`,
      `Completed workouts total: ${state.workoutLogs.filter((w) => w.completed).length}`,
      `Recent sessions: ${recentLogs || 'none logged yet'}`,
      `User plans: ${plans || 'none created yet'}`,
      `Rest days configured: ${state.fitness.restDays.join(',') || 'none'}`,
      `Today water logged: ${todayWater} ml`,
    ];
    if (rec) {
      lines.push(
        `Today recovery: sleep=${rec.sleepHours ?? 'n/a'}h, energy=${rec.energyLevel ?? 'n/a'}/5, restDay=${rec.isRestDay}, painFlag=${rec.painFlag}${rec.sorenessNote ? `, soreness=${rec.sorenessNote.slice(0, 60)}` : ''}`,
      );
    }
    return lines.join('\n').slice(0, 1400);
  }
  if (taskType === 'arabic') {
    const ar = state.arabicAcademy;
    if (!ar.aiDataPermission) {
      return `Language: ${state.settings.language}\nTaskType: arabic\nNote: User did not grant Arabic progress access. Answer in MSA (الفصحى) with Uzbek explanations generally without assuming saved progress.`;
    }
    const skillSummary = Object.entries(ar.skillStats)
      .map(([sk, v]) => `${sk}(${v.level}, ${v.correct}/${v.total})`)
      .join(', ');
    const lines = [
      `Language: ${state.settings.language}`,
      `TaskType: arabic`,
      `Current Arabic CEFR level: ${ar.currentLevel} (target: ${ar.plan.targetLevel})`,
      `Learned letters: ${state.arabicLearnedLetters.length}/28`,
      `Completed grammar topics: ${ar.completedGrammarIds.length}`,
      `Completed readings: ${ar.completedReadingIds.length}`,
      `Saved Arabic vocab: ${state.arabicVocab.length}`,
      `Skills: ${skillSummary}`,
    ];
    return lines.join('\n').slice(0, 1400);
  }
  if (taskType === 'ilm') {
    const ilm = state.ilmAcademy;
    if (!ilm.aiDataPermission) {
      return `Language: ${state.settings.language}\nTaskType: ilm\nNote: User did not grant ILM course/progress access. Give general educational explanations in Uzbek without assuming enrolled courses or scores.`;
    }
    const enrolled = ilm.courses.filter((c) => c.enrolled || c.isUserCreated).slice(0, 6);
    const courseSummary = enrolled
      .map((c) => `${c.title}(${c.category},${c.difficulty},${c.modules.length}mod)`)
      .join('; ');
    const attempts = ilm.exerciseAttempts.slice(-20);
    const accPct =
      attempts.length > 0
        ? Math.round((attempts.filter((a) => a.correct).length / attempts.length) * 100)
        : 0;
    const lines = [
      `Language: ${state.settings.language}`,
      `TaskType: ilm`,
      `Courses: ${courseSummary || 'none created yet'}`,
      `Completed lessons: ${ilm.completedLessonIds.length}`,
      `Recent exercise accuracy: ${attempts.length > 0 ? `${accPct}% (${attempts.length} attempts)` : 'no attempts yet'}`,
      `Assessments taken: ${ilm.assessmentResults.length}`,
      `SRS cards due: ${ilm.srsCards.filter((s) => s.nextReviewDate <= todayISO()).length}`,
      `English Academy level: ${state.englishAcademy.currentLevel}`,
      `Arabic Academy level: ${state.arabicAcademy.currentLevel}`,
    ];
    return lines.join('\n').slice(0, 1400);
  }
  if (!ai.contextSharing) return '';

  const areas = ai.approvedContextAreas;
  const today = todayISO();
  const ea = state.englishAcademy;
  const lines: string[] = [`Today: ${today}`, `Language: ${state.settings.language}`, `TaskType: ${taskType}`];

  if (areas.tasks && taskType === 'coach') {
    const todayList = state.tasks.filter((t) => t.date === today);
    const open = todayList.filter((t) => !t.completed);
    const titles = open.slice(0, 6).map((t) => `${t.title.slice(0, 50)}${t.time ? `@${t.time}` : ''}`).join('; ');
    lines.push(`Tasks today: ${todayList.length - open.length}/${todayList.length} done${titles ? ` | open: ${titles}` : ''}`);
  }
  if (areas.habits && taskType === 'coach') {
    const doneCount = state.habits.filter((h) => h.completedDates.includes(today)).length;
    lines.push(`Habits today: ${doneCount}/${state.habits.length} done`);
  }
  if (areas.goals && (taskType === 'coach' || taskType === 'study_plan')) {
    const g = state.goals.slice(0, 5).map((x) => x.title.slice(0, 60)).join('; ');
    if (g) lines.push(`Active goals: ${g}`);
  }
  if (areas.learning) {
    lines.push(`English Academy: level=${ea.currentLevel}, target=${ea.targetLevel}, streak=${ea.streakDays}d, xp=${ea.xp}`);
    if (taskType === 'progress_analysis' || taskType === 'study_plan') {
      const statsLine = Object.entries(ea.skillStats)
        .map(([sk, v]) => `${sk}(${v.sessions}s/${v.minutes}m/${v.xp}xp)`)
        .join(', ');
      lines.push(`SkillStats: ${statsLine}`);
    }
  }
  if (areas.arabic && taskType === 'coach') {
    lines.push(`Arabic Academy: level=${state.arabicAcademy.currentLevel}, letters=${state.arabicLearnedLetters.length}/28, xp=${state.arabicAcademy.xp}`);
  }
  if (areas.ilm && taskType === 'coach') {
    lines.push(`ILM Academy: lessonsDone=${state.ilmAcademy.completedLessonIds.length}, totalMin=${state.ilmAcademy.totalStudyMin}, xp=${state.ilmAcademy.xp}`);
  }
  if (areas.vocabulary && (taskType === 'vocabulary' || taskType === 'writing' || taskType === 'speaking' || taskType === 'coach' || taskType === 'progress_analysis')) {
    const due = state.englishVocab.filter((v) => !v.mastered && v.nextReviewDate <= today).length;
    const sample = state.englishVocab.slice(0, 6).map((v) => v.word).join(', ');
    lines.push(`Vocab: total=${state.englishVocab.length}, dueToday=${due}${sample ? `, recent=[${sample}]` : ''}`);
  }
  if (areas.books && taskType === 'coach') {
    lines.push(`Books tracked: ${state.books.length}`);
  }
  if (areas.projects && taskType === 'coach') {
    const active = state.projects.filter((p) => p.status === 'in_progress').slice(0, 4).map((p) => p.name.slice(0, 40)).join('; ');
    lines.push(`Projects: ${state.projects.length}${active ? ` (${active})` : ''}`);
  }
  if (areas.schedule && (taskType === 'coach' || taskType === 'study_plan' || taskType === 'progress_analysis')) {
    lines.push(`Study goal: ${ea.dailyStudyMin}m/d, targetExam=${ea.targetExamDate || 'not set'}`);
  }
  if (areas.fitness && taskType === 'coach') {
    lines.push(`Workouts completed: ${state.workoutLogs.filter((w) => w.completed).length}`);
  }
  if (areas.qaza && taskType === 'coach') {
    const totalLeft = (['bomdod', 'peshin', 'asr', 'shom', 'xufton'] as const).reduce((acc, k) => {
      const init = state.qaza.initialEstimates[k] ?? 0;
      const done = state.qaza.logs.filter((l) => l.prayer === k).reduce((s, l) => s + l.count, 0);
      return acc + Math.max(0, init - done);
    }, 0);
    lines.push(`Qaza prayers remaining total: ${totalLeft}`);
  }
  if (areas.statistics && taskType === 'coach') {
    const dp = computeDailyProgress(state, today);
    lines.push(`Overall stats today: ${dp.percent}%, focus=${dp.focusMin}m, learning=${dp.learningMin}m, streak=${computeOverallStreak(state)}d`);
  }
  if (areas.finance && taskType === 'coach') {
    const month = today.slice(0, 7);
    const inc = state.transactions.filter((t) => t.date.startsWith(month) && t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const exp = state.transactions.filter((t) => t.date.startsWith(month) && t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    lines.push(`Finance ${month}: income=${inc} UZS, expense=${exp} UZS`);
  }
  if (areas.journal && taskType === 'coach') {
    lines.push(`Journal entries count: ${state.journalEntries.length}`);
  }
  if (areas.notes && taskType === 'coach') {
    lines.push(`Brain notes count: ${state.brainNotes.length}`);
  }

  return lines.join('\n').slice(0, 2600);
}

export async function sendGeminiRequest(params: {
  state: AppDataState;
  taskType: AITaskType;
  question: string;
  history?: {role: 'user' | 'assistant'; text: string}[];
  language?: 'uz' | 'en';
  skipContext?: boolean;
  mode?: AIAssistantMode;
  allowTools?: boolean;
  signal?: AbortSignal;
}): Promise<{ok: boolean; status: number; data: GeminiChatResponse}> {
  const {state, taskType, question, history = [], skipContext = false, mode, allowTools, signal} = params;
  const lang = params.language ?? state.settings.language;

  if (!state.geminiAI.enabled) {
    return {
      ok: false,
      status: 403,
      data: {
        provider: 'gemini',
        ok: false,
        error: 'DISABLED_BY_USER',
        retryable: false,
        message:
          lang === 'uz'
            ? 'Gemini AI sozlamalarda vaqtincha oʻchirilgan. Sozlamalar boʻlimidan qayta yoqing.'
            : 'Gemini AI is currently paused in settings.',
      },
    };
  }

  const usedToday = getTodayUsageCount(state.geminiAI);
  if (usedToday >= state.geminiAI.dailyLimit) {
    return {
      ok: false,
      status: 429,
      data: {
        provider: 'gemini',
        ok: false,
        error: 'USER_DAILY_LIMIT',
        retryable: false,
        message:
          lang === 'uz'
            ? `Kunlik shaxsiy limitingizga yetdingiz (${usedToday}/${state.geminiAI.dailyLimit}). Oflayn funksiyalar ishlaydi.`
            : `Daily personal limit reached (${usedToday}/${state.geminiAI.dailyLimit}).`,
      },
    };
  }

  const authHeaders = await getVerifiedAuthHeaders(lang);
  if (!authHeaders.ok) {
    return {ok: false, status: authHeaders.status, data: authHeaders.data};
  }

  const contextSummary = skipContext ? '' : buildMinimizedContext(state, taskType);
  const memoriesSummary = skipContext ? '' : buildMemoriesSummary(state);

  try {
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: {'Content-Type': 'application/json', ...authHeaders.headers},
      signal,
      body: JSON.stringify({
        taskType,
        mode,
        allowTools,
        fastMode: state.geminiAI.fastMode,
        responseStyle: state.geminiAI.responseStyle,
        language: lang,
        question: question.slice(0, 6000),
        history: history.slice(-14).map((m) => ({role: m.role, text: m.text.slice(0, 1600)})),
        contextSummary,
        memoriesSummary,
      }),
    });
    const json = (await res.json()) as GeminiChatResponse;
    const localizedAuthMsg = getAIAuthErrorMessage(json.error, lang);
    if (localizedAuthMsg) {
      return {
        ok: false,
        status: res.status,
        data: {...json, ok: false, retryable: false, message: localizedAuthMsg},
      };
    }
    return {ok: res.ok && Boolean(json.ok), status: res.status, data: json};
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        ok: false,
        status: 499,
        data: {
          provider: 'gemini',
          ok: false,
          error: 'ABORTED',
          retryable: true,
          message: lang === 'uz' ? 'Javob yaratish toʻxtatildi.' : 'Generation stopped.',
        },
      };
    }
    return {
      ok: false,
      status: 0,
      data: {
        provider: 'gemini',
        ok: false,
        error: 'NETWORK_OFFLINE',
        retryable: true,
        message:
          lang === 'uz'
            ? 'Internet yoki server bilan aloqa yoʻq. Oflayn buyruqlar ishlashda davom etadi.'
            : 'Network or server unreachable. Offline commands remain available.',
      },
    };
  }
}

export async function streamGeminiRequest(params: {
  state: AppDataState;
  taskType: AITaskType;
  question: string;
  history?: {role: 'user' | 'assistant'; text: string}[];
  language?: 'uz' | 'en';
  mode?: AIAssistantMode;
  allowTools?: boolean;
  signal?: AbortSignal;
  onDelta: (chunk: string, accumulated: string) => void;
}): Promise<{ok: boolean; data: GeminiChatResponse}> {
  const {state, taskType, question, history = [], mode, allowTools, signal, onDelta} = params;
  const lang = params.language ?? state.settings.language;

  if (!state.geminiAI.enabled) {
    return {
      ok: false,
      data: {
        provider: 'gemini',
        ok: false,
        error: 'DISABLED_BY_USER',
        retryable: false,
        message:
          lang === 'uz'
            ? 'Gemini AI vaqtincha oʻchirilgan. Maxfiylik va kvota boʻlimidan yoqing.'
            : 'Gemini AI is currently paused in settings.',
      },
    };
  }

  const usedToday = getTodayUsageCount(state.geminiAI);
  if (usedToday >= state.geminiAI.dailyLimit) {
    return {
      ok: false,
      data: {
        provider: 'gemini',
        ok: false,
        error: 'USER_DAILY_LIMIT',
        retryable: false,
        message:
          lang === 'uz'
            ? `Kunlik shaxsiy limitingizga yetdingiz (${usedToday}/${state.geminiAI.dailyLimit}).`
            : `Daily personal limit reached (${usedToday}/${state.geminiAI.dailyLimit}).`,
      },
    };
  }

  const authHeaders = await getVerifiedAuthHeaders(lang);
  if (!authHeaders.ok) {
    return {ok: false, data: authHeaders.data};
  }

  const contextSummary = buildMinimizedContext(state, taskType);
  const memoriesSummary = buildMemoriesSummary(state);

  try {
    const res = await fetch('/api/ai/stream', {
      method: 'POST',
      headers: {'Content-Type': 'application/json', ...authHeaders.headers},
      signal,
      body: JSON.stringify({
        taskType,
        mode,
        allowTools,
        fastMode: state.geminiAI.fastMode,
        responseStyle: state.geminiAI.responseStyle,
        language: lang,
        question: question.slice(0, 6000),
        history: history.slice(-14).map((m) => ({role: m.role, text: m.text.slice(0, 1600)})),
        contextSummary,
        memoriesSummary,
      }),
    });

    if (!res.ok || !res.body) {
      const json = (await res.json().catch(() => ({}))) as GeminiChatResponse;
      const localizedAuthMsg = getAIAuthErrorMessage(json.error, lang);
      return {
        ok: false,
        data: {
          provider: 'gemini',
          ok: false,
          error: json.error || `HTTP_${res.status}`,
          retryable: localizedAuthMsg ? false : (json.retryable ?? res.status >= 500),
          message:
            localizedAuthMsg ||
            json.message ||
            (lang === 'uz'
              ? 'Serverdan javob olib boʻlmadi.'
              : 'Could not connect to AI stream.'),
        },
      };
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let accumulated = '';
    let finalData: GeminiChatResponse | null = null;
    let streamError: GeminiChatResponse | null = null;

    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, {stream: true});

      const frames = buffer.split('\n\n');
      buffer = frames.pop() ?? '';

      for (const frame of frames) {
        const lines = frame.split('\n');
        let ev = 'message';
        let dataLine = '';
        for (const line of lines) {
          if (line.startsWith('event:')) ev = line.slice(6).trim();
          else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
        }
        if (!dataLine) continue;
        try {
          const payload = JSON.parse(dataLine) as Record<string, unknown>;
          if (ev === 'delta' && typeof payload.text === 'string') {
            accumulated += payload.text;
            onDelta(payload.text, accumulated);
          } else if (ev === 'done') {
            finalData = {
              provider: 'gemini',
              ok: true,
              model: typeof payload.model === 'string' ? payload.model : 'gemini-helium',
              reply: typeof payload.reply === 'string' ? payload.reply : accumulated,
              inputTokens: Number(payload.inputTokens) || 0,
              outputTokens: Number(payload.outputTokens) || 0,
              latencyMs: Number(payload.latencyMs) || 0,
              usage: payload.usage as GeminiChatResponse['usage'],
            };
          } else if (ev === 'error') {
            streamError = {
              provider: 'gemini',
              ok: false,
              model: typeof payload.model === 'string' ? payload.model : 'gemini-helium',
              error: typeof payload.error === 'string' ? payload.error : 'STREAM_ERROR',
              retryable: Boolean(payload.retryable ?? true),
              message: typeof payload.message === 'string' ? payload.message : 'Xatolik yuz berdi.',
              latencyMs: Number(payload.latencyMs) || 0,
            };
          }
        } catch {
          // Ignore malformed partial frame
        }
      }
    }

    if (streamError) return {ok: false, data: streamError};
    if (finalData) return {ok: true, data: finalData};
    if (accumulated.trim()) {
      return {
        ok: true,
        data: {provider: 'gemini', ok: true, model: 'gemini-helium', reply: accumulated.trim()},
      };
    }
    return {
      ok: false,
      data: {
        provider: 'gemini',
        ok: false,
        error: 'EMPTY_STREAM',
        retryable: true,
        message: lang === 'uz' ? 'Javob boʻsh qaytdi. Qayta urinib koʻring.' : 'Empty stream received.',
      },
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        ok: false,
        data: {
          provider: 'gemini',
          ok: false,
          error: 'ABORTED',
          retryable: true,
          message: lang === 'uz' ? 'Javob yaratish toʻxtatildi.' : 'Generation stopped.',
        },
      };
    }
    return {
      ok: false,
      data: {
        provider: 'gemini',
        ok: false,
        error: 'NETWORK_OFFLINE',
        retryable: true,
        message:
          lang === 'uz'
            ? 'Internet yoki server bilan aloqa yoʻq.'
            : 'Network or server unreachable.',
      },
    };
  }
}

export function appendGeminiUsage(
  prev: GeminiAIState,
  resp: GeminiChatResponse,
  taskType: AITaskType,
): GeminiUsageLogEntry[] {
  if (!resp.ok) return prev.usageLog;
  const entry: GeminiUsageLogEntry = {
    id: genId('gu'),
    date: todayISO(),
    model: resp.model || 'gemini-helium',
    inputTokens: resp.inputTokens ?? 0,
    outputTokens: resp.outputTokens ?? 0,
    taskType,
  };
  return [entry, ...prev.usageLog].slice(0, 200);
}
