import 'dotenv/config';
import express, {type Request, type Response} from 'express';
import path from 'path';
import fs from 'fs';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

type AITaskType =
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

function buildSystemInstruction(language: string, taskType: AITaskType, contextSummary: string): string {
  const langLabel = language === 'en' ? 'English' : 'Uzbek (Latin script, natural and grammatically correct)';
  const taskGuide: Record<AITaskType, string> = {
    coach:
      'Role: Personal discipline and productivity coach inside MY LIFE OS. Give concise, structured, honest, practical guidance grounded in the provided user context.',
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

  return `You are Gemini AI inside MY LIFE OS.
${taskGuide[taskType]}
Primary response language: ${langLabel}. (Keep English learning texts, prompts, and examples in natural English; write explanations in ${langLabel}.)
Keep responses well-structured, concise (under ~350 words unless a full exercise requires slightly more), and directly actionable.

Strict accuracy & safety rules:
- Admit uncertainty plainly when information is missing.
- Never fabricate facts, citations, official Multilevel/CEFR exam scores, streaks, or task counts.
- Clearly distinguish informal learning estimates from official examination results.
- Avoid empty motivation or filler.
- Respect health, age, and safety: no extreme workouts, restrictive diets, gambling, speculative trading, or medical/religious rulings (fatwas).

USER-APPROVED CONTEXT (do not invent anything beyond this):
${contextSummary}`;
}

function sanitizeHistory(history: unknown): {role: 'user' | 'assistant'; text: string}[] {
  if (!Array.isArray(history)) return [];
  return history
    .slice(-8)
    .filter(
      (m): m is {role: 'user' | 'assistant'; text: string} =>
        Boolean(m) &&
        typeof m === 'object' &&
        'role' in m &&
        ((m as {role?: string}).role === 'user' || (m as {role?: string}).role === 'assistant') &&
        typeof (m as {text?: unknown}).text === 'string' &&
        (m as {text: string}).text.trim().length > 0,
    )
    .map((m) => ({role: m.role, text: m.text.slice(0, 1400)}));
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

  const thinkingLevel = taskType === 'writing' ? 'medium' : 'low';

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

  // Unified Gemini AI endpoint
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    const body = req.body ?? {};
    const question = typeof body.question === 'string' ? body.question.trim().slice(0, 4000) : '';
    if (!question) {
      res.status(400).json({error: 'INVALID_REQUEST', message: 'Savol kiritilmadi.'});
      return;
    }

    const language = body.language === 'en' ? 'en' : 'uz';
    const taskType: AITaskType =
      typeof body.taskType === 'string' && VALID_TASKS.has(body.taskType)
        ? (body.taskType as AITaskType)
        : 'coach';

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
        ? body.contextSummary.slice(0, 2000)
        : 'No context shared.';

    if (!getGeminiConfig().configured) {
      res.status(503).json({
        provider: 'gemini',
        error: 'NOT_CONFIGURED',
        retryable: false,
        message:
          language === 'en'
            ? 'GEMINI_API_KEY is not configured on the server.'
            : 'Serverda GEMINI_API_KEY sozlanmagan.',
      });
      return;
    }

    recordRequest();
    const sys = buildSystemInstruction(language, taskType, contextSummary);
    const {result, httpStatus} = await callGemini(sys, question, history, taskType, language);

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
