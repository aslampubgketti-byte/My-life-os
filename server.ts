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
