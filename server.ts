import 'dotenv/config';
import express, {type Request, type Response} from 'express';
import path from 'path';
import fs from 'fs';
import {fileURLToPath} from 'url';
import {Readable} from 'stream';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

type AITaskType =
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

interface GeminiResult {
  provider: 'gemini';
  model: string;
  ok: boolean;
  reply?: string;
  error?: string;
  errorCode?: string;
  retryable?: boolean;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs: number;
}

const REQUEST_TIMEOUT_MS = 45_000;
const MAX_REQUESTS_PER_MINUTE = 12;
const DAILY_SOFT_LIMIT = 80;
const VALID_TASKS = new Set<string>([
  'coach',
  'fitness',
  'arabic',
  'ilm',
  'speaking',
  'writing',
  'grammar',
  'vocabulary',
  'listening',
  'reading',
  'shadowing',
  'study_plan',
  'progress_analysis',
]);

// Lightweight server-side quota guard (resets automatically by minute/day)
let minuteTimestamps: number[] = [];
let dailyUsage = {date: new Date().toISOString().slice(0, 10), count: 0};

function syncDailyCounter() {
  const today = new Date().toISOString().slice(0, 10);
  if (dailyUsage.date !== today) {
    dailyUsage = {date: today, count: 0};
  }
}

function checkRateLimit(): {allowed: boolean; errorCode?: string; message?: string; retryAfterSec?: number} {
  syncDailyCounter();
  const now = Date.now();
  minuteTimestamps = minuteTimestamps.filter((ts) => now - ts < 60_000);
  if (minuteTimestamps.length >= MAX_REQUESTS_PER_MINUTE) {
    const oldest = minuteTimestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((60_000 - (now - oldest)) / 1000));
    return {
      allowed: false,
      errorCode: 'RATE_LIMIT_LOCAL',
      retryAfterSec,
      message: `Daqiqasiga maksimal ${MAX_REQUESTS_PER_MINUTE} ta soʻrov. ${retryAfterSec} soniyadan keyin qayta urinib koʻring.`,
    };
  }
  if (dailyUsage.count >= DAILY_SOFT_LIMIT) {
    return {
      allowed: false,
      errorCode: 'DAILY_LIMIT_REACHED',
      message: `Kunlik server chegarasi (${DAILY_SOFT_LIMIT} ta soʻrov) tugadi. Oflayn mashqlardan foydalanishingiz mumkin.`,
    };
  }
  return {allowed: true};
}

function recordRequest() {
  syncDailyCounter();
  minuteTimestamps.push(Date.now());
  dailyUsage.count += 1;
}

function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  const model = 'gemini-helium';
  const configured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
  return {apiKey, model, configured};
}

let cachedClientKey = '';
let cachedClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const {apiKey, configured} = getGeminiConfig();
  if (!configured) return null;
  if (cachedClient && cachedClientKey === apiKey) return cachedClient;
  cachedClientKey = apiKey;
  cachedClient = new GoogleGenAI({
    apiKey,
    httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
  });
  return cachedClient;
}

function approxTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function buildSystemInstruction(
  language: string,
  taskType: AITaskType,
  contextSummary: string,
  opts?: {
    mode?: 'general' | 'coach' | 'learning';
    memoriesSummary?: string;
    responseStyle?: 'concise' | 'balanced' | 'detailed';
    allowTools?: boolean;
  },
): string {
  const langLabel =
    language === 'en'
      ? 'English (respond in Uzbek/Arabic/other language automatically if the user writes in it)'
      : 'Uzbek (Latin script, natural everyday conversational Uzbek; understand informal spelling variations like o\'qish/oʻqish, g\'oya/gʻoya, qivordim, kk, etc., and mirror English/other languages if the user asks in them)';

  const styleGuide =
    opts?.responseStyle === 'concise'
      ? 'Keep answers short, crisp, and directly to the point.'
      : opts?.responseStyle === 'detailed'
      ? 'Give thorough, structured, step-by-step explanations when helpful.'
      : 'Adapt response length naturally to the question: short for quick questions, step-by-step for complex topics.';

  const modeGuide =
    opts?.mode === 'learning'
      ? 'ACTIVE MODE: Learning Assistant. Adapt explanations to the user\'s actual English/Arabic/ILM level in context. Teach grammar, translate naturally, show original vs corrected writing separately, generate practical exercises, explain wrong answers, and create revision questions. Never invent academic citations or official CEFR certificates.'
      : opts?.mode === 'coach'
      ? 'ACTIVE MODE: Personal Coach. Analyze the user\'s real approved progress honestly for daily planning, productivity, habits, fitness, goals, weekly reviews, and projects. Give practical, realistic, concrete recommendations—zero empty motivational speeches.'
      : 'ACTIVE MODE: General Personal Assistant. Answer naturally like a smart, calm human assistant who knows MY LIFE OS. Handle short or context-dependent follow-ups smoothly using the conversation history.';

  const taskGuide: Record<AITaskType, string> = {
    coach:
      'Role: Natural personal assistant and life coach inside MY LIFE OS.',
    fitness:
      'Role: Safe, practical Fitness & Recovery Coach inside MY LIFE OS. Help explain exercise techniques, basic fitness concepts, balanced weekly plans, progressive overload, recovery/rest importance, and balanced everyday nutrition using ONLY the provided user records (never invent PRs, workouts, or health data). STRICT SAFETY: Never give medical diagnoses, never advise training through pain or injury, never recommend calorie deficits, weight-loss targets, restrictive eating, or skipping meals, and never criticize body weight or appearance.',
    arabic:
      'Role: Senior Arabic Language Educator specializing in Modern Standard Arabic (MSA / الفصحى) inside MY LIFE OS Arabic Academy (CEFR A1-C2). Write explanations in clear Uzbek (Latin) unless English is requested, and always use accurate Arabic script with diacritics (tashkil/harakat) for beginners or when clarifying grammar/i\'rab. STRICT ACCURACY: Never invent Nahw or Sarf rules; clearly distinguish established grammatical consensus from disputed scholarly views (khilaf); explicitly label any regional dialect word if mentioned (default strictly to MSA/الفصحى); never claim official CEFR certification or invent learner scores. When correcting Arabic writing or speaking, ALWAYS show the learner\'s original text and the corrected version separately with step-by-step explanations.',
    ilm:
      'Role: Personal Education Tutor inside MY LIFE OS ILM Academy. Explain difficult concepts clearly in Uzbek (Latin) unless English is requested, answer questions about provided lesson material, generate practice exercises, explain wrong answers, summarize study notes, identify knowledge gaps, and build realistic study plans. STRICT GROUNDING: Base lesson-specific answers ONLY on the actual course/lesson content provided in context; NEVER invent facts, citations, books, teachers, certificates, or exam scores. ALWAYS clearly label [TASDIQLANGAN DARS MAʼLUMOTI] vs [AI TUSHUNTIRISHI] when discussing lesson material.',
    speaking:
      'Role: Interactive English speaking partner for Uzbekistan Multilevel (CEFR A1-C1). Give natural conversational feedback, highlight grammar/vocabulary/fluency improvements, and ask 1 follow-up question when appropriate. NEVER invent an official exam score.',
    writing:
      'Role: English writing tutor for Uzbekistan Multilevel (CEFR). Explain specific grammar mistakes and why they are wrong instead of simply rewriting the essay. Give concrete coherence, cohesion, and vocabulary suggestions. NEVER invent an official exam score.',
    grammar:
      'Role: English grammar teacher. Explain rules clearly with Uzbek clarifications if requested, accurate examples, and common learner mistakes.',
    vocabulary:
      'Role: English vocabulary coach. Create accurate definitions, Uzbek translations, collocations, synonyms, antonyms, word families, and active-recall exercises.',
    listening:
      'Role: Listening comprehension exercise generator. Create original, copyright-free short dialogues/lectures with MCQ or gap-fill questions, answer keys, and brief explanations.',
    reading:
      'Role: Reading comprehension tutor. Explain answers clearly using textual evidence from the passage; never fabricate quotes.',
    shadowing:
      'Role: Shadowing & pronunciation coach. Generate short, natural, level-graded English scripts ideal for sentence-by-sentence repetition, noting stress, linking, and rhythm tips.',
    study_plan:
      'Role: Personalized English study planner for Uzbekistan Multilevel (CEFR A1-C1). Build a balanced, realistic weekly schedule across Speaking, Listening, Writing, Reading, Vocabulary, and Shadowing tailored to the user level, exam date, and daily minutes.',
    progress_analysis:
      'Role: Learning progress analyst. Review the learner stats honestly, identify the weakest skill, highlight consistent strengths, and recommend 3 concrete next actions without empty praise or fake exam scores.',
  };

  const toolGuide = opts?.allowTools
    ? `
OPTIONAL ACTION PROPOSALS:
If the user explicitly asks to create a task, complete a task, delete a task, create a reminder, create a habit, create a goal, add a note, log qaza prayers, or save something to long-term memory, DO NOT claim it is already done! Instead, briefly explain what you propose and append EXACTLY ONE tag at the very end:
<tool_proposal>{"tool":"<tool_name>","label":"<short Uzbek title>","summary":"<1-sentence summary of what will happen>","args":{...}}</tool_proposal>
Allowed tool_name & args:
- "create_task": {"title": string, "date": "YYYY-MM-DD", "time": "HH:MM" (optional), "priority": "high"|"medium"|"low", "category": string, "notes": string}
- "complete_task": {"titleMatch": string}
- "delete_task": {"titleMatch": string}
- "create_reminder": {"title": string, "message": string, "date": "YYYY-MM-DD", "time": "HH:MM", "repeat": "once"|"daily"|"weekdays", "category": "study"|"english"|"arabic"|"task"|"habit"|"workout"|"reading"|"qaza"|"custom"}
- "create_habit": {"title": string, "scheduleType": "daily"|"weekly", "weeklyTarget": number}
- "create_goal": {"title": string, "category": string, "description": string}
- "add_note": {"title": string, "content": string, "tags": string[]}
- "log_qaza": {"prayer": "bomdod"|"peshin"|"asr"|"shom"|"xufton", "count": number}
- "save_memory": {"category": "goal"|"preference"|"project"|"routine"|"progress"|"fact", "content": string}
Only emit <tool_proposal> when the user genuinely asks for an action.`
    : '';

  const memBlock =
    opts?.memoriesSummary && opts.memoriesSummary.trim()
      ? `\nUSER-APPROVED LONG-TERM MEMORY (use only when relevant; never bring up randomly):\n${opts.memoriesSummary.slice(0, 1200)}`
      : '';

  return `You are the personal AI assistant inside MY LIFE OS (powered by Google Gemini).
${taskGuide[taskType]}
${modeGuide}
Primary response language: ${langLabel}.
Style: ${styleGuide}

Natural conversation rules:
- Jump straight into the helpful answer. Avoid robotic greetings, generic intros ("Albatta! Sizga yordam berishdan xursandman"), repeating the user's question, unnecessary disclaimers, or empty motivation.
- Use clean Markdown when it genuinely improves clarity (headings, lists, tables, code blocks, math notation). Don't over-format casual 1-line replies.
- Ask a clarifying question only when truly necessary to proceed accurately.
- Never fabricate personal tasks, scores, streaks, citations, finances, qaza counts, or completed actions. Admit uncertainty plainly if data is missing.
- Never claim an internal app action succeeded before the user executes/confirms it.
- Safety: no extreme workouts, restrictive diets, medical diagnoses, fatwas, gambling, or speculative trading advice.
${toolGuide}${memBlock}

CURRENT USER-APPROVED MODULE CONTEXT (minimum necessary; do not invent anything beyond this):
${contextSummary}`;
}

function sanitizeHistory(history: unknown): {role: 'user' | 'assistant'; text: string}[] {
  if (!Array.isArray(history)) return [];
  return history
    .slice(-14)
    .filter(
      (m): m is {role: 'user' | 'assistant'; text: string} =>
        Boolean(m) &&
        typeof m === 'object' &&
        'role' in m &&
        ((m as {role?: string}).role === 'user' || (m as {role?: string}).role === 'assistant') &&
        typeof (m as {text?: unknown}).text === 'string' &&
        (m as {text: string}).text.trim().length > 0,
    )
    .map((m) => ({role: m.role, text: m.text.slice(0, 1800)}));
}

function classifyGeminiError(err: unknown, language: string): {
  errorCode: string;
  message: string;
  retryable: boolean;
  httpStatus: number;
} {
  const raw = err instanceof Error ? err.message : String(err || 'Gemini request failed.');
  const lower = raw.toLowerCase();
  if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('abort')) {
    return {
      errorCode: 'TIMEOUT',
      message:
        language === 'en'
          ? 'Gemini request timed out after 45 seconds. Please retry.'
          : 'Gemini javobi 45 soniyada kelmadi (vaqt tugadi). Qayta urinib koʻring.',
      retryable: true,
      httpStatus: 504,
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota') || lower.includes('rate limit')) {
    return {
      errorCode: 'RESOURCE_EXHAUSTED',
      message:
        language === 'en'
          ? 'Gemini API rate limit or quota reached. Please wait briefly before retrying or check your plan quota in Settings > Secrets.'
          : 'Gemini API kvotasi yoki tezlik chegarasiga yetildi. Biroz kutib qayta urinib koʻring yoki Settings > Secrets boʻlimidan API rejangizni tekshiring.',
      retryable: true,
      httpStatus: 429,
    };
  }
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      errorCode: 'API_KEY_INVALID',
      message:
        language === 'en'
          ? 'Gemini API key was rejected or lacks permission. Please verify GEMINI_API_KEY in Settings > Secrets.'
          : 'Gemini API kaliti rad etildi yoki ruxsat yetarli emas. Settings > Secrets boʻlimida GEMINI_API_KEY ni tekshiring.',
      retryable: false,
      httpStatus: 403,
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      errorCode: 'MODEL_NOT_FOUND',
      message:
        language === 'en'
          ? 'Configured Gemini model was not found on the server.'
          : 'Serverda belgilangan Gemini modeli topilmadi.',
      retryable: false,
      httpStatus: 404,
    };
  }
  return {
    errorCode: 'UPSTREAM_ERROR',
    message: raw.slice(0, 300),
    retryable: true,
    httpStatus: 502,
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('REQUEST_TIMEOUT')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

async function callGemini(
  systemInstruction: string,
  question: string,
  history: {role: 'user' | 'assistant'; text: string}[],
  taskType: AITaskType,
  language: string,
  fastMode: boolean = false,
): Promise<{result: GeminiResult; httpStatus: number}> {
  const ai = getGeminiClient();
  const {model} = getGeminiConfig();
  const started = Date.now();
  if (!ai) {
    return {
      httpStatus: 503,
      result: {
        provider: 'gemini',
        model,
        ok: false,
        errorCode: 'NOT_CONFIGURED',
        error:
          language === 'en'
            ? 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.'
            : 'Serverda GEMINI_API_KEY sozlanmagan. Settings > Secrets boʻlimida kalitni qoʻshing.',
        retryable: false,
        latencyMs: 0,
      },
    };
  }

  const conversationText =
    history.length > 0
      ? [...history.map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`), `User: ${question}`].join('\n\n')
      : question;

  const thinkingLevel = fastMode ? 'minimal' : taskType === 'writing' ? 'medium' : 'low';

  try {
    const interaction = await withTimeout(
      ai.interactions.create({
        model,
        input: conversationText,
        system_instruction: systemInstruction,
        generation_config: {thinking_level: thinkingLevel},
        store: false,
      }),
      REQUEST_TIMEOUT_MS,
    );

    const reply = interaction.output_text?.trim();
    if (!reply) {
      return {
        httpStatus: 502,
        result: {
          provider: 'gemini',
          model,
          ok: false,
          errorCode: 'EMPTY_RESPONSE',
          error:
            language === 'en'
              ? 'Gemini returned an empty response. Please retry.'
              : 'Gemini boʻsh javob qaytardi. Qayta urinib koʻring.',
          retryable: true,
          latencyMs: Date.now() - started,
        },
      };
    }

    const inputTokens = approxTokens(systemInstruction + conversationText);
    const outputTokens = approxTokens(reply);
    return {
      httpStatus: 200,
      result: {
        provider: 'gemini',
        model,
        ok: true,
        reply,
        inputTokens,
        outputTokens,
        latencyMs: Date.now() - started,
      },
    };
  } catch (err: unknown) {
    const classified = classifyGeminiError(err, language);
    return {
      httpStatus: classified.httpStatus,
      result: {
        provider: 'gemini',
        model,
        ok: false,
        errorCode: classified.errorCode,
        error: classified.message,
        retryable: classified.retryable,
        latencyMs: Date.now() - started,
      },
    };
  }
}

async function createServer() {
  const app = express();
  app.use(express.json({limit: '1mb'}));

  // Public Gemini connection status & usage counters (never returns API keys)
  app.get('/api/ai/status', (_req: Request, res: Response) => {
    syncDailyCounter();
    const now = Date.now();
    minuteTimestamps = minuteTimestamps.filter((ts) => now - ts < 60_000);
    const gemini = getGeminiConfig();
    res.json({
      provider: 'gemini',
      configured: gemini.configured,
      model: gemini.model,
      envVar: 'GEMINI_API_KEY',
      limits: {
        timeoutMs: REQUEST_TIMEOUT_MS,
        maxPerMinute: MAX_REQUESTS_PER_MINUTE,
        dailySoftLimit: DAILY_SOFT_LIMIT,
        usedLastMinute: minuteTimestamps.length,
        usedToday: dailyUsage.count,
      },
    });
  });

  // Backwards-compatible status route
  app.get('/api/coach/status', (_req: Request, res: Response) => {
    const gemini = getGeminiConfig();
    res.json({
      configured: gemini.configured,
      provider: 'gemini',
      model: gemini.model,
    });
  });

  // Unified Gemini AI endpoint (non-streaming)
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    const body = req.body ?? {};
    const question = typeof body.question === 'string' ? body.question.trim().slice(0, 6000) : '';
    if (!question) {
      res.status(400).json({error: 'INVALID_REQUEST', message: 'Savol kiritilmadi.'});
      return;
    }

    const language = body.language === 'en' ? 'en' : 'uz';
    const taskType: AITaskType =
      typeof body.taskType === 'string' && VALID_TASKS.has(body.taskType)
        ? (body.taskType as AITaskType)
        : 'coach';
    const mode =
      body.mode === 'learning' || body.mode === 'coach' || body.mode === 'general'
        ? body.mode
        : undefined;
    const responseStyle =
      body.responseStyle === 'concise' || body.responseStyle === 'detailed'
        ? body.responseStyle
        : 'balanced';
    const fastMode = Boolean(body.fastMode);

    const limitCheck = checkRateLimit();
    if (!limitCheck.allowed) {
      res.status(429).json({
        error: limitCheck.errorCode,
        retryable: limitCheck.errorCode === 'RATE_LIMIT_LOCAL',
        retryAfterSec: limitCheck.retryAfterSec,
        message: limitCheck.message,
      });
      return;
    }

    const history = sanitizeHistory(body.history);
    const contextSummary =
      typeof body.contextSummary === 'string' && body.contextSummary.trim()
        ? body.contextSummary.slice(0, 3500)
        : 'No context shared.';
    const memoriesSummary =
      typeof body.memoriesSummary === 'string' ? body.memoriesSummary.slice(0, 1200) : '';

    if (!getGeminiConfig().configured) {
      res.status(503).json({
        provider: 'gemini',
        error: 'NOT_CONFIGURED',
        retryable: false,
        message:
          language === 'en'
            ? 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to connect Gemini.'
            : 'Serverda GEMINI_API_KEY sozlanmagan. Gemini bilan ulanish uchun Settings > Secrets boʻlimida kalitni qoʻshing.',
      });
      return;
    }

    recordRequest();
    const sys = buildSystemInstruction(language, taskType, contextSummary, {
      mode,
      memoriesSummary,
      responseStyle,
      allowTools: Boolean(body.allowTools),
    });
    const {result, httpStatus} = await callGemini(sys, question, history, taskType, language, fastMode);

    if (!result.ok) {
      res.status(httpStatus).json({
        provider: 'gemini',
        model: result.model,
        ok: false,
        error: result.errorCode,
        retryable: result.retryable,
        message: result.error,
        latencyMs: result.latencyMs,
      });
      return;
    }

    res.json({
      provider: 'gemini',
      model: result.model,
      ok: true,
      reply: result.reply,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      latencyMs: result.latencyMs,
      usage: {
        usedToday: dailyUsage.count,
        dailySoftLimit: DAILY_SOFT_LIMIT,
      },
    });
  });

  // Streaming SSE endpoint for natural real-time responses
  app.post('/api/ai/stream', async (req: Request, res: Response) => {
    const body = req.body ?? {};
    const question = typeof body.question === 'string' ? body.question.trim().slice(0, 6000) : '';
    const language = body.language === 'en' ? 'en' : 'uz';
    if (!question) {
      res.status(400).json({error: 'INVALID_REQUEST', message: 'Savol kiritilmadi.'});
      return;
    }

    const limitCheck = checkRateLimit();
    if (!limitCheck.allowed) {
      res.status(429).json({
        error: limitCheck.errorCode,
        retryable: limitCheck.errorCode === 'RATE_LIMIT_LOCAL',
        retryAfterSec: limitCheck.retryAfterSec,
        message: limitCheck.message,
      });
      return;
    }

    const ai = getGeminiClient();
    const {model, configured} = getGeminiConfig();
    if (!configured || !ai) {
      res.status(503).json({
        provider: 'gemini',
        error: 'NOT_CONFIGURED',
        retryable: false,
        message:
          language === 'en'
            ? 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.'
            : 'Serverda GEMINI_API_KEY sozlanmagan. Settings > Secrets boʻlimida kalitni qoʻshing.',
      });
      return;
    }

    const taskType: AITaskType =
      typeof body.taskType === 'string' && VALID_TASKS.has(body.taskType)
        ? (body.taskType as AITaskType)
        : 'coach';
    const mode =
      body.mode === 'learning' || body.mode === 'coach' || body.mode === 'general'
        ? body.mode
        : undefined;
    const responseStyle =
      body.responseStyle === 'concise' || body.responseStyle === 'detailed'
        ? body.responseStyle
        : 'balanced';
    const fastMode = body.fastMode !== false; // default fast conversational streaming
    const history = sanitizeHistory(body.history);
    const contextSummary =
      typeof body.contextSummary === 'string' && body.contextSummary.trim()
        ? body.contextSummary.slice(0, 3500)
        : 'No context shared.';
    const memoriesSummary =
      typeof body.memoriesSummary === 'string' ? body.memoriesSummary.slice(0, 1200) : '';

    recordRequest();
    const started = Date.now();
    const sys = buildSystemInstruction(language, taskType, contextSummary, {
      mode,
      memoriesSummary,
      responseStyle,
      allowTools: Boolean(body.allowTools),
    });
    const conversationText =
      history.length > 0
        ? [...history.map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`), `User: ${question}`].join('\n\n')
        : question;

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeEvent = (event: string, data: unknown) => {
      if (res.writableEnded) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) clientClosed = true;
    });

    const timer = setTimeout(() => {
      if (!clientClosed && !res.writableEnded) {
        writeEvent('error', {
          error: 'TIMEOUT',
          retryable: true,
          message:
            language === 'en'
              ? 'Gemini stream timed out after 45 seconds. Please retry.'
              : 'Gemini javobi 45 soniyada kelmadi (vaqt tugadi). Qayta urinib koʻring.',
        });
        res.end();
      }
    }, REQUEST_TIMEOUT_MS);

    writeEvent('meta', {provider: 'gemini', model});

    let fullReply = '';
    try {
      const thinkingLevel = fastMode ? 'minimal' : taskType === 'writing' ? 'medium' : 'low';
      const stream = await ai.interactions.create({
        model,
        input: conversationText,
        system_instruction: sys,
        generation_config: {thinking_level: thinkingLevel},
        stream: true,
        store: false,
      });

      for await (const event of stream) {
        if (clientClosed || res.writableEnded) break;
        const ev = event as {event_type?: string; delta?: {type?: string; text?: string}};
        if (
          (ev.event_type === 'content.delta' || ev.event_type === 'step.delta') &&
          ev.delta?.type === 'text' &&
          typeof ev.delta.text === 'string' &&
          ev.delta.text.length > 0
        ) {
          fullReply += ev.delta.text;
          writeEvent('delta', {text: ev.delta.text});
        }
      }

      clearTimeout(timer);
      if (clientClosed || res.writableEnded) return;

      if (!fullReply.trim()) {
        writeEvent('error', {
          error: 'EMPTY_RESPONSE',
          retryable: true,
          message:
            language === 'en'
              ? 'Gemini returned an empty response. Please retry.'
              : 'Gemini boʻsh javob qaytardi. Qayta urinib koʻring.',
        });
      } else {
        writeEvent('done', {
          provider: 'gemini',
          model,
          reply: fullReply.trim(),
          inputTokens: approxTokens(sys + conversationText),
          outputTokens: approxTokens(fullReply),
          latencyMs: Date.now() - started,
          usage: {
            usedToday: dailyUsage.count,
            dailySoftLimit: DAILY_SOFT_LIMIT,
          },
        });
      }
      res.end();
    } catch (err: unknown) {
      clearTimeout(timer);
      if (clientClosed || res.writableEnded) return;
      const classified = classifyGeminiError(err, language);
      writeEvent('error', {
        provider: 'gemini',
        model,
        error: classified.errorCode,
        retryable: classified.retryable,
        message: classified.message,
        latencyMs: Date.now() - started,
      });
      res.end();
    }
  });

  // Backwards-compatible legacy /api/coach endpoint (Gemini-only)
  app.post('/api/coach', async (req: Request, res: Response) => {
    const {question, language, contextSummary, history} = req.body ?? {};
    if (typeof question !== 'string' || !question.trim()) {
      res.status(400).json({error: 'INVALID_REQUEST', message: 'Savol kiritilmadi.'});
      return;
    }
    const limitCheck = checkRateLimit();
    if (!limitCheck.allowed) {
      res.status(429).json({error: limitCheck.errorCode, message: limitCheck.message});
      return;
    }
    if (!getGeminiConfig().configured) {
      res.status(503).json({
        error: 'NOT_CONFIGURED',
        message: 'Serverda GEMINI_API_KEY sozlanmagan.',
      });
      return;
    }
    const lang = language === 'en' ? 'en' : 'uz';
    recordRequest();
    const sys = buildSystemInstruction(
      lang,
      'coach',
      typeof contextSummary === 'string' ? contextSummary.slice(0, 2000) : 'No user summary provided.',
    );
    const {result, httpStatus} = await callGemini(sys, question.trim().slice(0, 2000), sanitizeHistory(history), 'coach', lang);
    if (!result.ok) {
      res.status(httpStatus).json({error: result.errorCode ?? 'UPSTREAM_ERROR', message: result.error});
      return;
    }
    res.json({reply: result.reply, model: result.model, provider: 'gemini'});
  });

  // Strict allowlist for public read-only Quran chapter audio & exact Ayah timings.
  // Eliminates browser CORS preflight failures (download.quranicaudio.com omits
  // Access-Control-Allow-Methods on OPTIONS for Range requests) and hides zero secrets.
  const QURAN_AUDIO_PATHS: Record<string, string> = Object.freeze({
    'ar.alafasy': 'mishari_al_afasy/murattal',
    'ar.husary': 'khalil_al_husary/murattal',
    'ar.abdulbasitmurattal': 'abdul_baset/murattal',
  });
  const QURAN_RECITER_IDS: Record<string, number> = Object.freeze({
    'ar.alafasy': 7,
    'ar.husary': 6,
    'ar.abdulbasitmurattal': 2,
  });

  app.get('/api/quran/timings/:reciter/:surahNumber', async (req: Request, res: Response) => {
    const reciter = String(req.params.reciter || '');
    const surahNumber = Number(req.params.surahNumber);
    if (
      !Object.prototype.hasOwnProperty.call(QURAN_RECITER_IDS, reciter) ||
      !Number.isInteger(surahNumber) ||
      surahNumber < 1 ||
      surahNumber > 114
    ) {
      res.status(400).json({error: 'INVALID_REQUEST', message: 'Invalid reciter or surah number.'});
      return;
    }

    const quranComId = QURAN_RECITER_IDS[reciter];
    const upstreamUrl = `https://api.quran.com/api/v4/chapter_recitations/${quranComId}/${surahNumber}?segments=true`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);

    try {
      const upstream = await fetch(upstreamUrl, {
        signal: controller.signal,
        headers: {Accept: 'application/json'},
      });
      clearTimeout(timer);
      if (!upstream.ok) {
        res.status(upstream.status).json({error: 'UPSTREAM_ERROR', status: upstream.status});
        return;
      }
      const data = await upstream.json();
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.json(data);
    } catch {
      clearTimeout(timer);
      res.status(502).json({error: 'UPSTREAM_UNAVAILABLE', message: 'Quran timings server unreachable.'});
    }
  });

  app.get('/api/quran/audio/:reciter/:surahNumber', async (req: Request, res: Response) => {
    const reciter = String(req.params.reciter || '');
    const surahNumber = Number(req.params.surahNumber);
    if (
      !Object.prototype.hasOwnProperty.call(QURAN_AUDIO_PATHS, reciter) ||
      !Number.isInteger(surahNumber) ||
      surahNumber < 1 ||
      surahNumber > 114
    ) {
      res.status(400).json({error: 'INVALID_REQUEST', message: 'Invalid reciter or surah number.'});
      return;
    }

    const audioPath = QURAN_AUDIO_PATHS[reciter];
    const upstreamUrl = `https://download.quranicaudio.com/qdc/${audioPath}/${surahNumber}.mp3`;
    const headers: Record<string, string> = {};
    const rawRange = typeof req.headers.range === 'string' ? req.headers.range.trim() : '';
    if (rawRange && /^bytes=\d+-\d*$/.test(rawRange)) {
      headers.Range = rawRange;
    }

    const controller = new AbortController();
    const onClose = () => {
      if (!res.writableEnded) controller.abort();
    };
    req.on('close', onClose);
    const timer = setTimeout(() => controller.abort(), 30_000);

    try {
      const upstream = await fetch(upstreamUrl, {
        headers,
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (upstream.status === 416) {
        const cr = upstream.headers.get('content-range');
        if (cr) res.setHeader('Content-Range', cr);
        res.status(416).end();
        return;
      }

      if (!upstream.ok && upstream.status !== 206) {
        res.status(upstream.status).json({error: 'UPSTREAM_ERROR', status: upstream.status});
        return;
      }

      const rawCt = upstream.headers.get('content-type') || '';
      const contentType = rawCt.startsWith('audio/') ? rawCt : 'audio/mpeg';
      res.setHeader('Content-Type', contentType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.setHeader('X-Content-Type-Options', 'nosniff');

      const contentLength = upstream.headers.get('content-length');
      if (contentLength) res.setHeader('Content-Length', contentLength);
      const contentRange = upstream.headers.get('content-range');
      if (contentRange) res.setHeader('Content-Range', contentRange);

      res.status(upstream.status === 206 ? 206 : 200);

      if (!upstream.body) {
        res.end();
        return;
      }

      const nodeStream = Readable.fromWeb(upstream.body as never);
      nodeStream.on('error', () => {
        if (!res.headersSent) {
          res.status(502).end();
        } else {
          res.destroy();
        }
      });
      nodeStream.pipe(res);
    } catch {
      clearTimeout(timer);
      if (!res.headersSent) {
        res.status(502).json({error: 'UPSTREAM_UNAVAILABLE', message: 'Quran audio server unreachable.'});
      } else {
        res.destroy();
      }
    } finally {
      req.off('close', onClose);
    }
  });

  if (!isProd) {
    // Serve a WebSocket-free /@vite/client shim because HMR is disabled behind the proxy
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
let lastInsertedStyle;
function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = void 0; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}
function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const {search, hash} = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
class ErrorOverlay extends HTMLElement {}
export { ErrorOverlay, createHotContext, injectQuery, removeStyle, updateStyle };
`);
    });

    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, '../dist');
    const staticDir = fs.existsSync(path.join(__dirname, 'index.html')) ? __dirname : distDir;
    app.use(express.static(staticDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MY LIFE OS server running at http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
