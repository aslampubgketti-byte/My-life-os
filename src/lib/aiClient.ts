import {
  AITaskType,
  AppDataState,
  GeminiAIState,
  GeminiUsageLogEntry,
} from '../types';
import {genId, todayISO} from './utils';

export interface GeminiStatusResponse {
  provider: 'gemini';
  configured: boolean;
  model: string;
  envVar: string;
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

export async function fetchGeminiStatus(): Promise<GeminiStatusResponse | null> {
  try {
    const res = await fetch('/api/ai/status');
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.provider !== 'gemini') return null;
    return data as GeminiStatusResponse;
  } catch {
    return null;
  }
}

/**
 * Builds minimum-necessary context strictly respecting the user's approved areas
 * and Gemini context sharing toggle. Never includes passwords, PINs, Safe Mode logs,
 * or private archive files.
 */
export function buildMinimizedContext(state: AppDataState, taskType: AITaskType): string {
  const ai = state.geminiAI;
  if (!ai.contextSharing) return '';

  const areas = ai.approvedContextAreas;
  const today = todayISO();
  const ea = state.englishAcademy;
  const lines: string[] = [`Language: ${state.settings.language}`, `TaskType: ${taskType}`];

  if (areas.learning) {
    lines.push(
      `English Academy: level=${ea.currentLevel}, target=${ea.targetLevel}, streak=${ea.streakDays}d, xp=${ea.xp}`,
    );
    if (taskType === 'progress_analysis' || taskType === 'study_plan') {
      const statsLine = Object.entries(ea.skillStats)
        .map(([sk, v]) => `${sk}(${v.sessions}s/${v.minutes}m/${v.xp}xp)`)
        .join(', ');
      lines.push(`SkillStats: ${statsLine}`);
    }
  }
  if (areas.vocabulary && (taskType === 'vocabulary' || taskType === 'writing' || taskType === 'speaking' || taskType === 'coach' || taskType === 'progress_analysis')) {
    const due = state.englishVocab.filter((v) => !v.mastered && v.nextReviewDate <= today).length;
    const sample = state.englishVocab.slice(0, 6).map((v) => v.word).join(', ');
    lines.push(`Vocab: total=${state.englishVocab.length}, dueToday=${due}${sample ? `, recent=[${sample}]` : ''}`);
  }
  if (areas.tasks && taskType === 'coach') {
    const open = state.tasks.filter((t) => !t.completed && t.date === today);
    const topTitles = open.slice(0, 5).map((t) => t.title.slice(0, 60)).join('; ');
    lines.push(`Today tasks: ${open.length} remaining${topTitles ? ` (${topTitles})` : ''}`);
  }
  if (areas.goals && (taskType === 'coach' || taskType === 'study_plan')) {
    const g = state.goals.slice(0, 4).map((x) => x.title.slice(0, 60)).join('; ');
    if (g) lines.push(`Active goals: ${g}`);
  }
  if (areas.schedule && (taskType === 'coach' || taskType === 'study_plan' || taskType === 'progress_analysis')) {
    lines.push(
      `Study time: dailyGoal=${ea.dailyStudyMin}m, targetExam=${ea.targetExamDate || 'not set'}`,
    );
  }
  if (areas.fitness && taskType === 'coach') {
    lines.push(`Workouts logged: ${state.workoutLogs.length}`);
  }
  if (areas.notes && taskType === 'coach') {
    lines.push(`Brain notes count: ${state.brainNotes.length}, journal entries: ${state.journalEntries.length}`);
  }

  return lines.join('\n').slice(0, 1400);
}

export async function sendGeminiRequest(params: {
  state: AppDataState;
  taskType: AITaskType;
  question: string;
  history?: {role: 'user' | 'assistant'; text: string}[];
  language?: 'uz' | 'en';
  skipContext?: boolean;
}): Promise<{ok: boolean; status: number; data: GeminiChatResponse}> {
  const {state, taskType, question, history = [], skipContext = false} = params;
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
            ? 'Gemini AI sozlamalarda vaqtincha oʻchirilgan. Gemini AI boʻlimidan qayta yoqing.'
            : 'Gemini AI is currently paused in settings. Enable it in the Gemini AI hub.',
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
            ? `Kunlik shaxsiy limitingizga yetdingiz (${usedToday}/${state.geminiAI.dailyLimit}). Oflayn mashqlardan foydalanishingiz yoki limitni Gemini AI > Kvota boʻlimida oʻzgartirishingiz mumkin.`
            : `Daily personal limit reached (${usedToday}/${state.geminiAI.dailyLimit}). Continue offline or adjust your daily limit in Gemini AI > Quota.`,
      },
    };
  }

  const contextSummary = skipContext ? '' : buildMinimizedContext(state, taskType);

  try {
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        taskType,
        language: lang,
        question: question.slice(0, 4000),
        history: history.slice(-8).map((m) => ({role: m.role, text: m.text.slice(0, 1200)})),
        contextSummary,
      }),
    });
    const json = (await res.json()) as GeminiChatResponse;
    return {ok: res.ok && Boolean(json.ok), status: res.status, data: json};
  } catch {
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
            ? 'Internet yoki server bilan aloqa yoʻq. Oflayn mashqlardan foydalanishda davom eting.'
            : 'Network or server unreachable. You can continue using offline features.',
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
