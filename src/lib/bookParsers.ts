import JSZip from 'jszip';

export interface ParsedEpubBlock {
  kind: 'heading' | 'paragraph' | 'quote';
  text: string;
}

export interface ParsedEpubChapter {
  index: number;
  id: string;
  title: string;
  href: string;
  blocks: ParsedEpubBlock[];
  plainText: string;
}

export interface ParsedEpubBook {
  title: string;
  author: string;
  language?: string;
  publisher?: string;
  description?: string;
  coverDataUrl?: string;
  chapters: ParsedEpubChapter[];
  estimatedPages: number;
}

function resolveZipPath(baseDir: string, relativeHref: string): string {
  const cleanHref = relativeHref.split('#')[0].replace(/^\/+/, '');
  const parts = (baseDir ? `${baseDir}/${cleanHref}` : cleanHref).split('/');
  const out: string[] = [];
  for (const p of parts) {
    if (!p || p === '.') continue;
    if (p === '..') out.pop();
    else out.push(p);
  }
  return out.join('/');
}

function dirOf(path: string): string {
  const i = path.lastIndexOf('/');
  return i >= 0 ? path.slice(0, i) : '';
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, n) => {
      const code = Number(n);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, h) => {
      const code = parseInt(h, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

function extractBlocksFromXhtml(xhtml: string): {title?: string; blocks: ParsedEpubBlock[]; plainText: string} {
  // Parse safely using DOMParser when in browser (never injects into live DOM / no script execution)
  if (typeof DOMParser !== 'undefined') {
    try {
      const doc = new DOMParser().parseFromString(xhtml, 'text/html');
      const heading = doc.querySelector('h1, h2, h3');
      const title = heading?.textContent?.trim() || doc.title?.trim() || undefined;
      const blocks: ParsedEpubBlock[] = [];
      const nodes = doc.body?.querySelectorAll('h1, h2, h3, h4, p, blockquote, li') ?? [];
      nodes.forEach((node) => {
        const raw = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (!raw) return;
        const tag = node.tagName.toLowerCase();
        if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
          blocks.push({kind: 'heading', text: raw});
        } else if (tag === 'blockquote') {
          blocks.push({kind: 'quote', text: raw});
        } else {
          blocks.push({kind: 'paragraph', text: raw});
        }
      });
      if (blocks.length === 0) {
        const fallback = (doc.body?.textContent ?? '').replace(/\s+/g, ' ').trim();
        if (fallback) blocks.push({kind: 'paragraph', text: fallback});
      }
      return {
        title,
        blocks,
        plainText: blocks.map((b) => b.text).join('\n\n'),
      };
    } catch {
      // Fallback to regex extraction below
    }
  }

  // Regex fallback (also used in headless Node tests)
  const stripped = xhtml
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  const cleaned = decodeHtmlEntities(stripped)
    .split(/\n{2,}/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  return {
    blocks: cleaned.map((text) => ({kind: 'paragraph', text})),
    plainText: cleaned.join('\n\n'),
  };
}

function matchTagText(xml: string, localTag: string): string | undefined {
  const re = new RegExp(`<(?:\\w+:)?${localTag}[^>]*>([\\s\\S]*?)<\\/(?:\\w+:)?${localTag}>`, 'i');
  const m = xml.match(re);
  if (!m) return undefined;
  const text = decodeHtmlEntities(m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
  return text || undefined;
}

/**
 * Parses an EPUB archive locally into pure-text safe chapters and metadata.
 * Never executes scripts or outputs raw HTML for rendering.
 */
export async function parseEpubBlob(blob: Blob | ArrayBuffer | Uint8Array): Promise<ParsedEpubBook> {
  const input = blob instanceof Blob ? await blob.arrayBuffer() : blob;
  const zip = await JSZip.loadAsync(input);

  const containerEntry = zip.file('META-INF/container.xml');
  if (!containerEntry) {
    throw new Error('EPUB container.xml topilmadi. Fayl shikastlangan yoki haqiqiy EPUB emas.');
  }
  const containerXml = await containerEntry.async('text');
  const rootMatch = containerXml.match(/full-path=["']([^"']+)["']/i);
  if (!rootMatch) {
    throw new Error('EPUB rootfile manzili topilmadi.');
  }
  const opfPath = rootMatch[1];
  const opfDir = dirOf(opfPath);
  const opfFile = zip.file(opfPath);
  if (!opfFile) {
    throw new Error('EPUB content.opf fayli topilmadi.');
  }
  const opfXml = await opfFile.async('text');

  const title = matchTagText(opfXml, 'title') || 'Nomsiz EPUB kitob';
  const author = matchTagText(opfXml, 'creator') || '';
  const language = matchTagText(opfXml, 'language');
  const publisher = matchTagText(opfXml, 'publisher');
  const description = matchTagText(opfXml, 'description')?.slice(0, 600);

  // Parse manifest items
  const manifest = new Map<string, {href: string; mediaType: string; properties?: string}>();
  const itemRegex = /<item\s+([^>]+?)\/?>/gi;
  let im: RegExpExecArray | null;
  while ((im = itemRegex.exec(opfXml)) !== null) {
    const attrs = im[1];
    const id = attrs.match(/id=["']([^"']+)["']/i)?.[1];
    const href = attrs.match(/href=["']([^"']+)["']/i)?.[1];
    const mediaType = attrs.match(/media-type=["']([^"']+)["']/i)?.[1] || '';
    const properties = attrs.match(/properties=["']([^"']+)["']/i)?.[1];
    if (id && href) manifest.set(id, {href: decodeHtmlEntities(href), mediaType, properties});
  }

  // Optional cover extraction (small inline data URL, safe raster types only)
  let coverDataUrl: string | undefined;
  const coverMetaId = opfXml.match(/<meta[^>]*name=["']cover["'][^>]*content=["']([^"']+)["']/i)?.[1];
  const coverItem =
    (coverMetaId ? manifest.get(coverMetaId) : undefined) ||
    Array.from(manifest.values()).find((v) => v.properties?.includes('cover-image'));
  if (coverItem && /^image\/(jpeg|jpg|png|webp)$/i.test(coverItem.mediaType)) {
    const coverPath = resolveZipPath(opfDir, coverItem.href);
    const cf = zip.file(coverPath);
    if (cf) {
      const b64 = await cf.async('base64');
      if (b64.length < 320_000) {
        coverDataUrl = `data:${coverItem.mediaType};base64,${b64}`;
      }
    }
  }

  // Parse spine order
  const spineIds: string[] = [];
  const itemrefRegex = /<itemref\s+([^>]+?)\/?>/gi;
  let sr: RegExpExecArray | null;
  while ((sr = itemrefRegex.exec(opfXml)) !== null) {
    const idref = sr[1].match(/idref=["']([^"']+)["']/i)?.[1];
    if (idref) spineIds.push(idref);
  }

  const chapters: ParsedEpubChapter[] = [];
  let totalWords = 0;

  for (const id of spineIds) {
    const item = manifest.get(id);
    if (!item) continue;
    if (!/xhtml|html|xml/i.test(item.mediaType) && !/\.x?html?$/i.test(item.href)) continue;
    const entryPath = resolveZipPath(opfDir, item.href);
    const entry = zip.file(entryPath) || zip.file(decodeURIComponent(entryPath));
    if (!entry) continue;
    const xhtml = await entry.async('text');
    const extracted = extractBlocksFromXhtml(xhtml);
    if (extracted.blocks.length === 0) continue;
    totalWords += extracted.plainText.split(/\s+/).filter(Boolean).length;
    chapters.push({
      index: chapters.length,
      id,
      title: extracted.title || `${chapters.length + 1}-bob`,
      href: item.href,
      blocks: extracted.blocks,
      plainText: extracted.plainText,
    });
  }

  if (chapters.length === 0) {
    throw new Error('EPUB ichida oʻqiladigan matnli boblar topilmadi.');
  }

  const estimatedPages = Math.max(chapters.length, Math.round(totalWords / 260));
  return {
    title,
    author,
    language,
    publisher,
    description,
    coverDataUrl,
    chapters,
    estimatedPages,
  };
}

export interface PdfMetadataResult {
  numPages: number;
  title?: string;
  author?: string;
  outline: {title: string; pageNumber: number}[];
}

let pdfWorkerConfigured = false;

export async function loadPdfJs() {
  const pdfjs = await import('pdfjs-dist/build/pdf.mjs');
  if (!pdfWorkerConfigured && typeof window !== 'undefined') {
    const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;
    pdfWorkerConfigured = true;
  }
  return pdfjs;
}

export async function inspectPdfBlob(blob: Blob): Promise<PdfMetadataResult> {
  const pdfjs = await loadPdfJs();
  const data = new Uint8Array(await blob.arrayBuffer());
  const task = pdfjs.getDocument({data});
  const doc = await task.promise;
  let title: string | undefined;
  let author: string | undefined;
  const outline: {title: string; pageNumber: number}[] = [];

  try {
    const meta = await doc.getMetadata();
    const info = (meta.info ?? {}) as Record<string, unknown>;
    if (typeof info.Title === 'string' && info.Title.trim()) title = info.Title.trim();
    if (typeof info.Author === 'string' && info.Author.trim()) author = info.Author.trim();
  } catch {
    // Metadata optional
  }

  try {
    const rawOutline = await doc.getOutline();
    if (Array.isArray(rawOutline)) {
      for (const item of rawOutline.slice(0, 60)) {
        let pageNumber = 1;
        if (typeof item.dest === 'string') {
          const dest = await doc.getDestination(item.dest);
          if (dest?.[0]) {
            const idx = await doc.getPageIndex(dest[0] as Parameters<typeof doc.getPageIndex>[0]);
            pageNumber = idx + 1;
          }
        } else if (Array.isArray(item.dest) && item.dest[0]) {
          const idx = await doc.getPageIndex(item.dest[0] as Parameters<typeof doc.getPageIndex>[0]);
          pageNumber = idx + 1;
        }
        if (item.title) outline.push({title: item.title, pageNumber});
      }
    }
  } catch {
    // Outline optional
  }

  const numPages = doc.numPages;
  await doc.destroy();
  return {numPages, title, author, outline};
}
