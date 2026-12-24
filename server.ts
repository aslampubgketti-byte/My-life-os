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

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
  });
}

async function createServer() {
  const app = express();
  app.use(express.json({limit: '1mb'}));

  app.get('/api/coach/status', (_req: Request, res: Response) => {
    const configured = Boolean(getGeminiClient());
    res.json({configured, model: 'gemini-helium'});
  });

  app.post('/api/coach', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'NOT_CONFIGURED',
        message: 'AI xizmati serverda sozlanmagan (GEMINI_API_KEY mavjud emas). Mahalliy tahlildan foydalanishingiz mumkin.',
      });
      return;
    }

    const {question, language, contextSummary, history} = req.body ?? {};
    if (typeof question !== 'string' || !question.trim()) {
      res.status(400).json({error: 'INVALID_REQUEST', message: 'Savol kiritilmadi.'});
      return;
    }

    const lang = language === 'en' ? 'English' : 'Uzbek (Latin script, natural and correct)';
    const safeSummary =
      typeof contextSummary === 'string' ? contextSummary.slice(0, 6000) : 'No user summary provided.';

    const systemInstruction = `You are the personal discipline and development coach inside MY LIFE OS.
Reply strictly in ${lang}.
Core rules:
- Be honest, direct, grounded, and practical.
- Never give empty motivational speeches or flattery.
- Never invent or fabricate statistics, streaks, or task counts. Only reference facts present in the provided summary below.
- If a metric is 0 or missing, say so plainly and suggest the smallest realistic first step.
- Focus on consistency over perfection, and less planning with more execution.
- Keep responses concise, structured, and actionable (short paragraphs or bullet points).
- Respect the user's health, age, and safety: never recommend extreme workouts, restrictive diets, gambling, speculative trading, or medical/religious rulings (fatwas).
- For Islamic learning questions, remind the user to verify verses, hadith, and rulings with authentic scholars (noting Hanafi fiqh where relevant).

ACTUAL USER DATA SUMMARY (do not invent anything beyond this):
${safeSummary}`;

    const sanitizedHistory = Array.isArray(history)
      ? history
          .slice(-6)
          .filter(
            (m): m is {role: 'user' | 'assistant'; text: string} =>
              m &&
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.text === 'string' &&
              m.text.trim().length > 0,
          )
      : [];

    const conversationText =
      sanitizedHistory.length > 0
        ? [
            ...sanitizedHistory.map((m) => `${m.role === 'user' ? 'User' : 'Coach'}: ${m.text.slice(0, 1200)}`),
            `User: ${question.trim().slice(0, 2000)}`,
          ].join('\n\n')
        : question.trim().slice(0, 2000);

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: conversationText,
        system_instruction: systemInstruction,
        generation_config: {thinking_level: 'low'},
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({
          error: 'EMPTY_RESPONSE',
          message: 'AI javob qaytarmadi. Qaytadan urinib koʻring.',
        });
        return;
      }

      res.json({reply, model: 'gemini-helium'});
    } catch (err: unknown) {
      const statusCode =
        typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
          ? err.status
          : 500;
      const errMessage = err instanceof Error ? err.message : 'AI xizmati bilan aloqa uzildi.';
      res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 500).json({
        error: 'UPSTREAM_ERROR',
        message: errMessage,
      });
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
