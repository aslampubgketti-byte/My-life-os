import 'dotenv/config';
import express, {type Request, type Response} from 'express';
import path from 'path';
import fs from 'fs';
import {fileURLToPath} from 'url';
import {Readable} from 'stream';
import {registerAiRoutes} from './server/aiRoutes';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function createServer() {
  const app = express();
  app.use(express.json({limit: '1mb'}));

  registerAiRoutes(app);

  // Strict allowlist for public read-only Quran chapter audio, per-ayah audio, surah text & Ayah timings.
  // Eliminates browser CORS preflight failures and third-party CDN/ISP blocks while hiding zero secrets.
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
  const QURAN_AYAH_BITRATES: Record<string, number[]> = Object.freeze({
    'ar.alafasy': [128, 64],
    'ar.husary': [128, 64],
    'ar.abdulbasitmurattal': [192, 64],
    'ar.abdullahbasfar': [192, 64],
  });
  const ALLOWED_TRANSLATIONS = new Set(['uz.sodik', 'en.sahih', 'none']);

  const MAX_STREAM_RANGE_BYTES = 4 * 1024 * 1024; // 4 MiB per Range response (safely below Cloud Run 32 MiB cap)

  const streamRemoteAudio = async (
    req: Request,
    res: Response,
    candidateUrls: string[],
  ): Promise<void> => {
    const headers: Record<string, string> = {};
    const rawRange = typeof req.headers.range === 'string' ? req.headers.range.trim() : '';
    const rangeMatch = rawRange.match(/^bytes=(\d+)-(\d*)$/);
    const isStreamMode = req.query.stream === '1';

    if (rangeMatch && req.method === 'GET') {
      const start = Number(rangeMatch[1]);
      if (isStreamMode) {
        const requestedEnd = rangeMatch[2] ? Number(rangeMatch[2]) : Number.POSITIVE_INFINITY;
        const cappedEnd = Math.min(requestedEnd, start + MAX_STREAM_RANGE_BYTES - 1);
        headers.Range = `bytes=${start}-${cappedEnd}`;
      } else {
        headers.Range = rawRange;
      }
    } else if (rangeMatch) {
      headers.Range = rawRange;
    }

    const controller = new AbortController();
    let cleaned = false;
    const onClose = () => {
      if (!res.writableFinished) controller.abort();
      cleanup();
    };
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      res.off('close', onClose);
      res.off('finish', cleanup);
    };
    res.on('close', onClose);
    res.on('finish', cleanup);

    const timer = setTimeout(() => controller.abort(), 25_000);
    let upstream: globalThis.Response | null = null;

    try {
      for (const upstreamUrl of candidateUrls) {
        try {
          const attempt = await fetch(upstreamUrl, {
            method: req.method === 'HEAD' ? 'HEAD' : 'GET',
            headers,
            signal: controller.signal,
          });
          if (attempt.ok || attempt.status === 206 || attempt.status === 416) {
            upstream = attempt;
            break;
          }
          // Consume/cancel body before trying next candidate
          await attempt.body?.cancel().catch(() => {});
        } catch (err) {
          if (controller.signal.aborted) throw err;
        }
      }
      clearTimeout(timer);

      if (!upstream) {
        cleanup();
        if (!res.headersSent) {
          res.status(502).json({error: 'UPSTREAM_UNAVAILABLE', message: 'Quran audio server unreachable.'});
        }
        return;
      }

      if (upstream.status === 416) {
        const cr = upstream.headers.get('content-range');
        if (cr) res.setHeader('Content-Range', cr);
        res.status(416).end();
        cleanup();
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

      if (req.method === 'HEAD' || !upstream.body) {
        res.end();
        cleanup();
        return;
      }

      const nodeStream = Readable.fromWeb(upstream.body as never);
      nodeStream.on('error', () => {
        cleanup();
        if (!res.headersSent) {
          res.status(502).end();
        } else {
          res.destroy();
        }
      });
      nodeStream.pipe(res);
    } catch {
      clearTimeout(timer);
      cleanup();
      if (!res.headersSent) {
        res.status(502).json({error: 'UPSTREAM_UNAVAILABLE', message: 'Quran audio server unreachable.'});
      } else {
        res.destroy();
      }
    }
  };

  app.get('/api/quran/surah/:surahNumber', async (req: Request, res: Response) => {
    const surahNumber = Number(req.params.surahNumber);
    const reciter = typeof req.query.reciter === 'string' ? req.query.reciter : 'ar.alafasy';
    const translation = typeof req.query.translation === 'string' ? req.query.translation : 'uz.sodik';

    if (
      !Number.isInteger(surahNumber) ||
      surahNumber < 1 ||
      surahNumber > 114 ||
      !Object.prototype.hasOwnProperty.call(QURAN_AYAH_BITRATES, reciter) ||
      !ALLOWED_TRANSLATIONS.has(translation)
    ) {
      res.status(400).json({error: 'INVALID_REQUEST', message: 'Invalid surah, reciter, or translation.'});
      return;
    }

    const fullEditions = ['quran-uthmani', reciter, 'en.transliteration'];
    if (translation !== 'none') fullEditions.push(translation);
    const minEditions = ['quran-uthmani', reciter];

    for (const editions of [fullEditions, minEditions]) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15_000);
      try {
        const upstream = await fetch(
          `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/${editions.join(',')}`,
          {signal: controller.signal, headers: {Accept: 'application/json'}},
        );
        clearTimeout(timer);
        if (upstream.ok) {
          const data = await upstream.json();
          res.setHeader('Cache-Control', 'public, max-age=86400');
          res.json(data);
          return;
        }
      } catch {
        clearTimeout(timer);
      }
    }

    res.status(502).json({error: 'UPSTREAM_UNAVAILABLE', message: 'Quran surah API unreachable.'});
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

  const handleChapterAudio = async (req: Request, res: Response) => {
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
    await streamRemoteAudio(req, res, [upstreamUrl]);
  };

  app.get('/api/quran/audio/:reciter/:surahNumber', handleChapterAudio);
  app.head('/api/quran/audio/:reciter/:surahNumber', handleChapterAudio);

  const handleAyahAudio = async (req: Request, res: Response) => {
    const reciter = String(req.params.reciter || '');
    const globalNumber = Number(req.params.globalNumber);
    if (
      !Object.prototype.hasOwnProperty.call(QURAN_AYAH_BITRATES, reciter) ||
      !Number.isInteger(globalNumber) ||
      globalNumber < 1 ||
      globalNumber > 6236
    ) {
      res.status(400).json({error: 'INVALID_REQUEST', message: 'Invalid reciter or global ayah number.'});
      return;
    }

    const bitrates = QURAN_AYAH_BITRATES[reciter];
    const candidates = bitrates.map(
      (br) => `https://cdn.islamic.network/quran/audio/${br}/${reciter}/${globalNumber}.mp3`,
    );
    await streamRemoteAudio(req, res, candidates);
  };

  app.get('/api/quran/ayah/:reciter/:globalNumber', handleAyahAudio);
  app.head('/api/quran/ayah/:reciter/:globalNumber', handleAyahAudio);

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
