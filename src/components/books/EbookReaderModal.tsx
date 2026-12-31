import React, {useCallback, useEffect, useId, useMemo, useRef, useState} from 'react';
import {
  AlignJustify,
  AlignLeft,
  ArrowLeft,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Highlighter,
  List,
  Loader2,
  Maximize2,
  Minimize2,
  Search,
  Sparkles,
  Type,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AppDataState,
  BookBookmark,
  BookHighlight,
  BookNoteItem,
  BookReadingPosition,
  ReaderPreferences,
  ReadingBook,
} from '../../types';
import {getLibraryFile} from '../../lib/libraryFiles';
import {ParsedEpubBook, loadPdfJs, parseEpubBlob} from '../../lib/bookParsers';
import {genId} from '../../lib/utils';
import {LibraryAIModal} from './LibraryAIModal';
import {useDialogA11y} from '../ui';

interface EbookReaderModalProps {
  book: ReadingBook;
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  onClose: (sessionMinutes: number) => void;
  onSavePosition: (bookId: string, pos: BookReadingPosition) => void;
  onAddBookmark: (bm: BookBookmark) => void;
  onAddHighlight: (hl: BookHighlight) => void;
  onAddNote: (note: BookNoteItem, linkToBrain: boolean) => void;
  onUpdatePrefs: (patch: Partial<ReaderPreferences>) => void;
}

type PdfDocProxy = {
  numPages: number;
  getPage: (n: number) => Promise<{
    getViewport: (o: {scale: number}) => {width: number; height: number};
    render: (o: {canvasContext: CanvasRenderingContext2D; viewport: {width: number; height: number}}) => {promise: Promise<void>; cancel: () => void};
    getTextContent: () => Promise<{items: Array<{str?: string}>}>;
  }>;
  getOutline: () => Promise<Array<{title?: string; dest?: unknown}> | null>;
  getDestination: (dest: string) => Promise<unknown[] | null>;
  getPageIndex: (ref: unknown) => Promise<number>;
  destroy: () => Promise<void>;
};

export const EbookReaderModal: React.FC<EbookReaderModalProps> = ({
  book,
  state,
  onUpdate,
  onClose,
  onSavePosition,
  onAddBookmark,
  onAddHighlight,
  onAddNote,
  onUpdatePrefs,
}) => {
  const lang = state.settings.language;
  const prefs = state.library.readerPrefs;
  const openTimeRef = useRef<number>(Date.now());
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<PdfDocProxy | null>(null);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [epub, setEpub] = useState<ParsedEpubBook | null>(null);
  const [pdfPageCount, setPdfPageCount] = useState(0);
  const [pdfOutline, setPdfOutline] = useState<{title: string; pageNumber: number}[]>([]);
  const [pdfZoom, setPdfZoom] = useState(1.2);
  const [pdfCurrentText, setPdfCurrentText] = useState('');

  const [chapterIdx, setChapterIdx] = useState(book.readingPosition?.chapterIndex ?? 0);
  const [pageNumber, setPageNumber] = useState(
    Math.max(1, book.readingPosition?.pageNumber || book.pagesRead || 1),
  );
  const [fullscreen, setFullscreen] = useState(prefs.fullscreenDefault);

  const [drawer, setDrawer] = useState<'none' | 'toc' | 'settings' | 'search' | 'bookmarks'>('none');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHits, setSearchHits] = useState<{label: string; snippet: string; chapterIdx?: number; pageNumber?: number}[]>([]);
  const [searching, setSearching] = useState(false);

  const [selectedParagraph, setSelectedParagraph] = useState<string | null>(null);
  const [hlColor, setHlColor] = useState<BookHighlight['color']>('amber');
  const [noteDraft, setNoteDraft] = useState('');
  const [linkBrain, setLinkBrain] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const readerRef = useRef<HTMLDivElement | null>(null);
  const highlightRef = useRef<HTMLDivElement | null>(null);
  const readerTitleId = useId();
  const highlightTitleId = useId();

  const isPdf = book.format === 'pdf' || book.importedMimeType === 'application/pdf';
  const bookBookmarks = useMemo(
    () => state.library.bookmarks.filter((b) => b.bookId === book.id && b.kind === 'reading'),
    [book.id, state.library.bookmarks],
  );
  const bookHighlights = useMemo(
    () => state.library.highlights.filter((h) => h.bookId === book.id),
    [book.id, state.library.highlights],
  );

  const flashToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? null : c)), 1800);
  };

  // Load EPUB or PDF file from IndexedDB
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setErrorMsg(null);
      if (!book.importedFileId) {
        setErrorMsg(
          lang === 'uz'
            ? 'Bu kitobga mahalliy EPUB/PDF fayl biriktirilmagan. Avval faylni import qiling.'
            : 'No local EPUB or PDF file is attached to this book yet.',
        );
        setLoading(false);
        return;
      }
      try {
        const stored = await getLibraryFile(book.importedFileId);
        if (cancelled) return;
        if (!stored) {
          setErrorMsg(
            lang === 'uz'
              ? 'Import qilingan fayl qurilmada topilmadi. Qaytadan import qiling.'
              : 'The imported file could not be found on this device.',
          );
          setLoading(false);
          return;
        }
        if (stored.kind === 'pdf' || isPdf) {
          const pdfjs = await loadPdfJs();
          const data = new Uint8Array(await stored.blob.arrayBuffer());
          const doc = (await pdfjs.getDocument({data}).promise) as unknown as PdfDocProxy;
          if (cancelled) {
            await doc.destroy();
            return;
          }
          pdfDocRef.current = doc;
          setPdfPageCount(doc.numPages);
          setPageNumber((p) => Math.max(1, Math.min(doc.numPages, p)));
          try {
            const rawOutline = await doc.getOutline();
            if (Array.isArray(rawOutline)) {
              const items: {title: string; pageNumber: number}[] = [];
              for (const entry of rawOutline.slice(0, 60)) {
                let pNum = 1;
                if (typeof entry.dest === 'string') {
                  const dest = await doc.getDestination(entry.dest);
                  if (dest?.[0]) pNum = (await doc.getPageIndex(dest[0])) + 1;
                } else if (Array.isArray(entry.dest) && entry.dest[0]) {
                  pNum = (await doc.getPageIndex(entry.dest[0])) + 1;
                }
                if (entry.title) items.push({title: entry.title, pageNumber: pNum});
              }
              setPdfOutline(items);
            }
          } catch {
            // Outline optional
          }
        } else {
          const parsed = await parseEpubBlob(stored.blob);
          if (cancelled) return;
          setEpub(parsed);
          setChapterIdx((c) => Math.max(0, Math.min(parsed.chapters.length - 1, c)));
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : lang === 'uz'
              ? 'Kitobni ochib boʻlmadi. Fayl shikastlangan boʻlishi mumkin.'
              : 'Unable to open book file. It may be damaged or unsupported.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
      if (pdfDocRef.current) {
        void pdfDocRef.current.destroy();
        pdfDocRef.current = null;
      }
    };
  }, [book.importedFileId, isPdf, lang]);

  // Render active PDF page onto canvas
  useEffect(() => {
    const doc = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!doc || !canvas || !isPdf || loading) return;
    let renderTask: {promise: Promise<void>; cancel: () => void} | null = null;
    let cancelled = false;

    const renderPage = async () => {
      try {
        const page = await doc.getPage(pageNumber);
        if (cancelled) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const vp = page.getViewport({scale: pdfZoom * dpr});
        canvas.width = Math.round(vp.width);
        canvas.height = Math.round(vp.height);
        canvas.style.width = `${Math.round(vp.width / dpr)}px`;
        canvas.style.height = `${Math.round(vp.height / dpr)}px`;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        renderTask = page.render({canvasContext: ctx, viewport: vp});
        await renderTask.promise;

        // Extract text for AI assistant & accessibility
        try {
          const tc = await page.getTextContent();
          if (!cancelled) {
            const txt = tc.items.map((it) => it.str ?? '').join(' ').replace(/\s+/g, ' ').trim();
            setPdfCurrentText(txt);
          }
        } catch {
          // Optional
        }
      } catch {
        // Cancelled or interrupted render
      }
    };

    void renderPage();
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [isPdf, loading, pageNumber, pdfZoom]);

  // Persist reading position on chapter/page change
  const saveCurrentPosition = useCallback(
    (scrollFraction = 0) => {
      const now = new Date().toISOString();
      if (isPdf && pdfPageCount > 0) {
        const pct = Math.min(100, Math.round((pageNumber / pdfPageCount) * 100));
        onSavePosition(book.id, {
          chapterIndex: 0,
          chapterTitle: `${lang === 'uz' ? 'Sahifa' : 'Page'} ${pageNumber}`,
          pageNumber,
          scrollFraction: 0,
          percent: pct,
          updatedAt: now,
        });
      } else if (epub && epub.chapters.length > 0) {
        const ch = epub.chapters[chapterIdx];
        const virtualPage = Math.max(
          1,
          Math.round(((chapterIdx + scrollFraction) / Math.max(1, epub.chapters.length)) * epub.estimatedPages),
        );
        const pct = Math.min(
          100,
          Math.round(((chapterIdx + scrollFraction) / Math.max(1, epub.chapters.length)) * 100),
        );
        onSavePosition(book.id, {
          chapterIndex: chapterIdx,
          chapterTitle: ch?.title,
          pageNumber: virtualPage,
          scrollFraction,
          percent: Math.max(pct, 1),
          updatedAt: now,
        });
      }
    },
    [book.id, chapterIdx, epub, isPdf, lang, onSavePosition, pageNumber, pdfPageCount],
  );

  useEffect(() => {
    if (!loading && !errorMsg && (epub || pdfPageCount > 0)) {
      saveCurrentPosition(0);
    }
  }, [chapterIdx, pageNumber, loading, errorMsg, epub, pdfPageCount, saveCurrentPosition]);

  // Restore scroll position inside EPUB chapter once loaded
  useEffect(() => {
    if (epub && scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [chapterIdx, epub]);

  const handleClose = useCallback(() => {
    saveCurrentPosition(
      scrollRef.current
        ? Math.min(
            1,
            scrollRef.current.scrollTop /
              Math.max(1, scrollRef.current.scrollHeight - scrollRef.current.clientHeight),
          )
        : 0,
    );
    const elapsedMin = Math.max(0, Math.round((Date.now() - openTimeRef.current) / 60_000));
    onClose(elapsedMin);
  }, [onClose, saveCurrentPosition]);

  useDialogA11y({open: true, onClose: handleClose, containerRef: readerRef});
  useDialogA11y({
    open: Boolean(selectedParagraph),
    onClose: () => setSelectedParagraph(null),
    containerRef: highlightRef,
  });

  const handleBookmark = () => {
    const ch = epub?.chapters[chapterIdx];
    const label = isPdf
      ? `${lang === 'uz' ? 'Sahifa' : 'Page'} ${pageNumber}`
      : ch?.title || `${chapterIdx + 1}-bob`;
    onAddBookmark({
      id: genId('bm'),
      bookId: book.id,
      kind: 'reading',
      label,
      chapterIndex: isPdf ? undefined : chapterIdx,
      pageNumber: isPdf ? pageNumber : Math.max(1, Math.round(((chapterIdx + 1) / Math.max(1, epub?.chapters.length || 1)) * (epub?.estimatedPages || 1))),
      createdAt: new Date().toISOString(),
    });
    flashToast(lang === 'uz' ? 'Xatchoʻp saqlandi' : 'Bookmark saved');
  };

  const runSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    setSearching(true);
    const hits: typeof searchHits = [];
    if (epub) {
      for (const ch of epub.chapters) {
        const idx = ch.plainText.toLowerCase().indexOf(q);
        if (idx >= 0) {
          hits.push({
            label: ch.title,
            snippet: ch.plainText.slice(Math.max(0, idx - 35), idx + 95),
            chapterIdx: ch.index,
          });
          if (hits.length >= 25) break;
        }
      }
    } else if (pdfDocRef.current) {
      const doc = pdfDocRef.current;
      const maxScan = Math.min(doc.numPages, 80);
      for (let p = 1; p <= maxScan; p++) {
        try {
          const pg = await doc.getPage(p);
          const tc = await pg.getTextContent();
          const txt = tc.items.map((it) => it.str ?? '').join(' ');
          const idx = txt.toLowerCase().indexOf(q);
          if (idx >= 0) {
            hits.push({
              label: `${lang === 'uz' ? 'Sahifa' : 'Page'} ${p}`,
              snippet: txt.slice(Math.max(0, idx - 35), idx + 95),
              pageNumber: p,
            });
            if (hits.length >= 20) break;
          }
        } catch {
          // Skip unreadable page
        }
      }
    }
    setSearchHits(hits);
    setSearching(false);
  };

  const saveHighlightAndNote = () => {
    if (!selectedParagraph) return;
    onAddHighlight({
      id: genId('hl'),
      bookId: book.id,
      chapterIndex: chapterIdx,
      quote: selectedParagraph.slice(0, 600),
      note: noteDraft.trim() || undefined,
      color: hlColor,
      createdAt: new Date().toISOString(),
    });
    if (noteDraft.trim()) {
      onAddNote(
        {
          id: genId('bn'),
          bookId: book.id,
          kind: 'note',
          content: noteDraft.trim(),
          sourceRef: epub?.chapters[chapterIdx]?.title || `${chapterIdx + 1}-bob`,
          tags: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        linkBrain,
      );
    }
    onAddNote(
      {
        id: genId('bq'),
        bookId: book.id,
        kind: 'quote',
        content: selectedParagraph.slice(0, 600),
        sourceRef: epub?.chapters[chapterIdx]?.title || `${chapterIdx + 1}-bob`,
        tags: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      linkBrain,
    );
    setSelectedParagraph(null);
    setNoteDraft('');
    flashToast(lang === 'uz' ? 'Ajratib belgilandi va saqlandi' : 'Highlighted & saved');
  };

  const themeBg =
    prefs.theme === 'light'
      ? 'bg-[#FAF9F6] text-slate-900'
      : prefs.theme === 'sepia'
      ? 'bg-[#F4ECD8] text-[#3B2F23]'
      : 'bg-[var(--color-os-bg-dark)] text-slate-100';

  const chromeBg =
    prefs.theme === 'light'
      ? 'bg-white/90 border-slate-200 text-slate-800'
      : prefs.theme === 'sepia'
      ? 'bg-[#EAE0C8]/95 border-[#D5C6A5] text-[#3B2F23]'
      : 'bg-[var(--color-os-bg-secondary-dark)]/90 border-white/10 text-slate-100';

  const fontClass =
    prefs.fontFamily === 'serif'
      ? 'font-serif'
      : prefs.fontFamily === 'mono'
      ? 'font-mono'
      : 'font-sans';

  const activeChapter = epub?.chapters[chapterIdx];
  const activeExcerpt = isPdf ? pdfCurrentText : activeChapter?.plainText.slice(0, 3500) ?? '';
  const progressPct = isPdf
    ? pdfPageCount > 0
      ? Math.round((pageNumber / pdfPageCount) * 100)
      : 0
    : epub
    ? Math.round(((chapterIdx + 1) / Math.max(1, epub.chapters.length)) * 100)
    : 0;

  return (
    <div
      ref={readerRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby={readerTitleId}
      className={`fixed inset-0 z-50 flex flex-col ${themeBg}`}
    >
      {/* Top Toolbar */}
      {!fullscreen && (
        <div className={`px-3 py-2 border-b backdrop-blur-xl flex items-center justify-between gap-2 shrink-0 ${chromeBg}`}>
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleClose}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
              aria-label={lang === 'uz' ? 'Kutubxonaga qaytish' : 'Back to library'}
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p id={readerTitleId} className="text-xs font-semibold truncate">{book.title}</p>
              <p className="text-[10px] opacity-70 truncate tabular-nums">
                {isPdf
                  ? `${lang === 'uz' ? 'Sahifa' : 'Page'} ${pageNumber}/${pdfPageCount || '?'}`
                  : activeChapter?.title || ''}
                {progressPct > 0 ? ` · ${progressPct}%` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setDrawer((d) => (d === 'toc' ? 'none' : 'toc'))}
              title={lang === 'uz' ? 'Mundarija' : 'Contents'}
              className="p-2 rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setDrawer((d) => (d === 'search' ? 'none' : 'search'))}
              title={lang === 'uz' ? 'Qidirish' : 'Search'}
              className="p-2 rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleBookmark}
              title={lang === 'uz' ? 'Xatchoʻp qoʻshish' : 'Bookmark'}
              className="p-2 rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
            >
              <Bookmark className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setAiOpen(true)}
              title={lang === 'uz' ? 'AI yordamchi' : 'AI assistant'}
              className="p-2 rounded-lg text-[var(--lg-accent-text)] hover:bg-emerald-500/15"
            >
              <Sparkles className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setDrawer((d) => (d === 'settings' ? 'none' : 'settings'))}
              title={lang === 'uz' ? 'Oʻqish sozlamalari' : 'Display settings'}
              className="p-2 rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
            >
              <Type className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setFullscreen(true)}
              title={lang === 'uz' ? 'Toʻliq ekran' : 'Fullscreen'}
              className="p-2 rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {fullscreen && (
        <button
          type="button"
          onClick={() => setFullscreen(false)}
          className="fixed top-3 right-3 z-50 p-2.5 rounded-full bg-black/50 text-white backdrop-blur-md"
          title={lang === 'uz' ? 'Asosiy koʻrinish' : 'Exit fullscreen'}
        >
          <Minimize2 className="w-4 h-4" />
        </button>
      )}

      {/* Drawers (TOC / Settings / Search / Bookmarks) */}
      {drawer !== 'none' && !fullscreen && (
        <div className={`border-b px-4 py-3 max-h-64 overflow-y-auto shrink-0 ${chromeBg}`}>
          <div className="max-w-3xl mx-auto space-y-3">
            {drawer === 'settings' && (
              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center gap-2 justify-between">
                  <span className="font-semibold">{lang === 'uz' ? 'Mavzu' : 'Theme'}</span>
                  <div className="flex gap-1.5">
                    {(['light', 'sepia', 'dark'] as const).map((th) => (
                      <button
                        key={th}
                        type="button"
                        onClick={() => onUpdatePrefs({theme: th})}
                        className={`px-3 py-1.5 rounded-lg border font-medium ${
                          prefs.theme === th
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'border-current/20 opacity-80'
                        }`}
                      >
                        {th === 'light'
                          ? lang === 'uz'
                            ? 'Yorugʻ'
                            : 'Light'
                          : th === 'sepia'
                          ? 'Sepiya'
                          : lang === 'uz'
                          ? 'Tungi'
                          : 'Dark'}
                      </button>
                    ))}
                  </div>
                </div>

                {!isPdf && (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <span>
                        {lang === 'uz' ? 'Shrift hajmi' : 'Font size'}: <strong className="tabular-nums">{prefs.fontSize}px</strong>
                      </span>
                      <input
                        type="range"
                        aria-label={lang === 'uz' ? 'Shrift hajmi' : 'Font size'}
                        min={14}
                        max={26}
                        value={prefs.fontSize}
                        onChange={(e) => onUpdatePrefs({fontSize: Number(e.target.value)})}
                        className="w-44 accent-emerald-500"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span>
                        {lang === 'uz' ? 'Qator oraligʻi' : 'Line spacing'}: <strong className="tabular-nums">{prefs.lineHeight.toFixed(2)}</strong>
                      </span>
                      <input
                        type="range"
                        aria-label={lang === 'uz' ? 'Qator oraligʻi' : 'Line spacing'}
                        min={1.4}
                        max={2.2}
                        step={0.05}
                        value={prefs.lineHeight}
                        onChange={(e) => onUpdatePrefs({lineHeight: Number(e.target.value)})}
                        className="w-44 accent-emerald-500"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex gap-1.5">
                        {(['serif', 'sans', 'mono'] as const).map((ff) => (
                          <button
                            key={ff}
                            type="button"
                            aria-pressed={prefs.fontFamily === ff}
                            onClick={() => onUpdatePrefs({fontFamily: ff})}
                            className={`px-3 py-1 rounded-lg border ${
                              prefs.fontFamily === ff ? 'bg-emerald-600 text-white border-emerald-600' : 'border-current/20'
                            }`}
                          >
                            {ff === 'serif' ? 'Serif' : ff === 'sans' ? 'Sans' : 'Mono'}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          aria-label={lang === 'uz' ? 'Chapga tekislash' : 'Align left'}
                          aria-pressed={prefs.textAlign === 'left'}
                          onClick={() => onUpdatePrefs({textAlign: 'left'})}
                          className={`p-1.5 rounded-lg border cursor-pointer ${prefs.textAlign === 'left' ? 'bg-emerald-600 text-white border-emerald-600' : 'border-current/20'}`}
                        >
                          <AlignLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={lang === 'uz' ? 'Ikki chetga tekislash' : 'Justify text'}
                          aria-pressed={prefs.textAlign === 'justify'}
                          onClick={() => onUpdatePrefs({textAlign: 'justify'})}
                          className={`p-1.5 rounded-lg border cursor-pointer ${prefs.textAlign === 'justify' ? 'bg-emerald-600 text-white border-emerald-600' : 'border-current/20'}`}
                        >
                          <AlignJustify className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {isPdf && (
                  <div className="flex items-center justify-between">
                    <span>{lang === 'uz' ? 'Masshtab (Zoom)' : 'Zoom'}: {Math.round(pdfZoom * 100)}%</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={lang === 'uz' ? 'Kichraytirish' : 'Zoom out'}
                        onClick={() => setPdfZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}
                        className="p-2 rounded-lg border border-current/20 cursor-pointer"
                      >
                        <ZoomOut className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={lang === 'uz' ? 'Kattalashtirish' : 'Zoom in'}
                        onClick={() => setPdfZoom((z) => Math.min(2.6, +(z + 0.15).toFixed(2)))}
                        className="p-2 rounded-lg border border-current/20 cursor-pointer"
                      >
                        <ZoomIn className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {drawer === 'toc' && (
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{lang === 'uz' ? 'Mundarija' : 'Table of Contents'}</span>
                  <button
                    type="button"
                    onClick={() => setDrawer('bookmarks')}
                    className="text-[var(--lg-accent-text)] hover:underline"
                  >
                    {lang === 'uz' ? `Xatchoʻplar (${bookBookmarks.length})` : `Bookmarks (${bookBookmarks.length})`}
                  </button>
                </div>
                {epub ? (
                  <ul className="divide-y divide-current/10">
                    {epub.chapters.map((ch) => (
                      <li key={ch.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setChapterIdx(ch.index);
                            setDrawer('none');
                          }}
                          className={`w-full text-left py-2 px-2 rounded-lg ${
                            ch.index === chapterIdx ? 'bg-emerald-500/20 font-semibold' : 'hover:bg-current/5'
                          }`}
                        >
                          {ch.title}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : pdfOutline.length > 0 ? (
                  <ul className="divide-y divide-current/10">
                    {pdfOutline.map((item, i) => (
                      <li key={`${item.title}-${i}`}>
                        <button
                          type="button"
                          onClick={() => {
                            setPageNumber(item.pageNumber);
                            setDrawer('none');
                          }}
                          className="w-full text-left py-2 px-2 flex justify-between hover:bg-current/5 rounded-lg"
                        >
                          <span className="truncate">{item.title}</span>
                          <span className="opacity-60 tabular-nums ml-2">{item.pageNumber}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="opacity-60">{lang === 'uz' ? 'Mundarija topilmadi.' : 'No embedded table of contents.'}</p>
                )}
              </div>
            )}

            {drawer === 'bookmarks' && (
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{lang === 'uz' ? 'Xatchoʻplar' : 'Bookmarks'}</span>
                  <button type="button" onClick={() => setDrawer('toc')} className="text-[var(--lg-accent-text)] hover:underline">
                    {lang === 'uz' ? 'Mundarija' : 'Contents'}
                  </button>
                </div>
                {bookBookmarks.length === 0 ? (
                  <p className="opacity-60">{lang === 'uz' ? 'Hozircha xatchoʻp yoʻq.' : 'No bookmarks yet.'}</p>
                ) : (
                  <ul className="divide-y divide-current/10">
                    {bookBookmarks.map((bm) => (
                      <li key={bm.id}>
                        <button
                          type="button"
                          onClick={() => {
                            if (isPdf && bm.pageNumber) setPageNumber(bm.pageNumber);
                            else if (bm.chapterIndex !== undefined) setChapterIdx(bm.chapterIndex);
                            setDrawer('none');
                          }}
                          className="w-full text-left py-2 px-2 hover:bg-current/5 rounded-lg flex justify-between"
                        >
                          <span className="truncate">{bm.label}</span>
                          <span className="opacity-60 tabular-nums">{bm.createdAt.slice(0, 10)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {drawer === 'search' && (
              <div className="space-y-2 text-xs">
                <form onSubmit={(e) => void runSearch(e)} className="flex gap-2">
                  <input
                    type="text"
                    aria-label={lang === 'uz' ? 'Kitob ichidan qidirish' : 'Search inside book'}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={lang === 'uz' ? 'Kitob ichidan qidirish…' : 'Search inside book…'}
                    className="flex-1 px-3 py-2 rounded-xl bg-black/10 dark:bg-white/10 border border-current/15 focus-visible:outline-2 focus-visible:outline-[var(--lg-state-focus)]"
                  />
                  <button type="submit" disabled={searching} className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-medium">
                    {searching ? '…' : lang === 'uz' ? 'Top' : 'Find'}
                  </button>
                </form>
                {searchHits.length > 0 && (
                  <ul className="divide-y divide-current/10 max-h-36 overflow-y-auto">
                    {searchHits.map((h, i) => (
                      <li key={i}>
                        <button
                          type="button"
                          onClick={() => {
                            if (h.chapterIdx !== undefined) setChapterIdx(h.chapterIdx);
                            if (h.pageNumber !== undefined) setPageNumber(h.pageNumber);
                            setDrawer('none');
                          }}
                          className="w-full text-left py-2 px-2 hover:bg-current/5 rounded-lg"
                        >
                          <p className="font-semibold">{h.label}</p>
                          <p className="opacity-70 line-clamp-2 mt-0.5">…{h.snippet}…</p>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Reading Area */}
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-6">
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center gap-3 opacity-70 text-sm">
            <Loader2 className="w-6 h-6 animate-spin" />
            <span>{lang === 'uz' ? 'Kitob ochilmoqda…' : 'Opening book…'}</span>
          </div>
        ) : errorMsg ? (
          <div className="max-w-md mx-auto mt-16 p-5 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-center space-y-3 text-sm">
            <p className="font-semibold">{lang === 'uz' ? 'Kitobni ochib boʻlmadi' : 'Could not open book'}</p>
            <p className="text-xs opacity-85">{errorMsg}</p>
            <button type="button" onClick={handleClose} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-medium">
              {lang === 'uz' ? 'Kutubxonaga qaytish' : 'Return to Library'}
            </button>
          </div>
        ) : isPdf ? (
          <div className="flex justify-center">
            <canvas
              ref={canvasRef}
              className={`rounded-lg shadow-lg max-w-full ${
                prefs.theme === 'dark' ? 'invert hue-rotate-180 brightness-90' : ''
              }`}
            />
          </div>
        ) : (
          <article
            className={`max-w-2xl mx-auto pb-12 ${fontClass} ${prefs.textAlign === 'justify' ? 'text-justify' : 'text-left'}`}
            style={{fontSize: `${prefs.fontSize}px`, lineHeight: prefs.lineHeight}}
          >
            {activeChapter && (
              <>
                <h1 className="text-2xl font-bold mb-6 leading-tight">{activeChapter.title}</h1>
                <div className="space-y-4">
                  {activeChapter.blocks.map((block, bIdx) => {
                    const matchedHl = bookHighlights.find(
                      (h) => h.chapterIndex === chapterIdx && block.text.includes(h.quote.slice(0, 60)),
                    );
                    const hlCls =
                      matchedHl?.color === 'emerald'
                        ? 'bg-emerald-500/20 px-2 py-1 rounded-lg'
                        : matchedHl?.color === 'sky'
                        ? 'bg-emerald-500/20 px-2 py-1 rounded-lg'
                        : matchedHl?.color === 'rose'
                        ? 'bg-rose-500/20 px-2 py-1 rounded-lg'
                        : matchedHl
                        ? 'bg-amber-400/25 px-2 py-1 rounded-lg'
                        : '';
                    if (block.kind === 'heading') {
                      return (
                        <h2 key={bIdx} className="text-lg font-semibold pt-4">
                          {block.text}
                        </h2>
                      );
                    }
                    if (block.kind === 'quote') {
                      return (
                        <blockquote
                          key={bIdx}
                          onClick={() => setSelectedParagraph(block.text)}
                          className={`italic opacity-90 px-4 py-2 rounded-xl bg-current/[0.04] cursor-pointer hover:bg-current/[0.08] transition-colors ${hlCls}`}
                        >
                          {block.text}
                        </blockquote>
                      );
                    }
                    return (
                      <p
                        key={bIdx}
                        onClick={() => setSelectedParagraph(block.text)}
                        className={`cursor-pointer rounded-lg hover:bg-current/[0.04] transition-colors ${hlCls}`}
                      >
                        {block.text}
                      </p>
                    );
                  })}
                </div>
              </>
            )}
          </article>
        )}
      </div>

      {/* Bottom Navigation Bar */}
      {!fullscreen && !loading && !errorMsg && (
        <div className={`px-4 py-2.5 border-t backdrop-blur-xl flex items-center justify-between gap-3 shrink-0 ${chromeBg}`}>
          <button
            type="button"
            disabled={isPdf ? pageNumber <= 1 : chapterIdx <= 0}
            onClick={() => {
              if (isPdf) setPageNumber((p) => Math.max(1, p - 1));
              else setChapterIdx((c) => Math.max(0, c - 1));
            }}
            className="min-h-[40px] px-3 rounded-xl border border-current/15 flex items-center gap-1 text-xs font-medium disabled:opacity-35"
          >
            <ChevronLeft className="w-4 h-4" />
            {lang === 'uz' ? 'Oldingi' : 'Prev'}
          </button>

          <div className="flex items-center gap-2 text-xs tabular-nums">
            {isPdf ? (
              <>
                <input
                  type="number"
                  aria-label={lang === 'uz' ? 'Sahifa raqami' : 'Page number'}
                  min={1}
                  max={pdfPageCount || 1}
                  value={pageNumber}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (n >= 1 && n <= pdfPageCount) setPageNumber(n);
                  }}
                  className="w-14 px-2 py-1 text-center rounded-lg bg-black/10 dark:bg-white/10 border border-current/15"
                />
                <span className="opacity-70">/ {pdfPageCount}</span>
              </>
            ) : (
              <span>
                {chapterIdx + 1} / {epub?.chapters.length ?? 0} · {progressPct}%
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={isPdf ? pageNumber >= pdfPageCount : !epub || chapterIdx >= epub.chapters.length - 1}
            onClick={() => {
              if (isPdf) setPageNumber((p) => Math.min(pdfPageCount, p + 1));
              else if (epub) setChapterIdx((c) => Math.min(epub.chapters.length - 1, c + 1));
            }}
            className="min-h-[40px] px-3 rounded-xl border border-current/15 flex items-center gap-1 text-xs font-medium disabled:opacity-35"
          >
            {lang === 'uz' ? 'Keyingi' : 'Next'}
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Highlight / Quote / Note Action Bar */}
      {selectedParagraph && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={highlightTitleId}
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 backdrop-blur-xs p-3"
          onClick={() => setSelectedParagraph(null)}
        >
          <div
            ref={highlightRef}
            tabIndex={-1}
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-[var(--lg-surface-base)] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-white/15 p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div id={highlightTitleId} className="flex items-center gap-1.5 text-xs font-semibold">
                <Highlighter className="w-4 h-4 text-amber-500" aria-hidden="true" />
                {lang === 'uz' ? 'Ajratib belgilash va qayd' : 'Highlight & Note'}
              </div>
              <button
                type="button"
                aria-label={lang === 'uz' ? 'Yopish' : 'Close'}
                onClick={() => setSelectedParagraph(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs italic text-slate-600 dark:text-slate-300 line-clamp-3 bg-slate-100 dark:bg-white/5 p-2.5 rounded-xl">
              “{selectedParagraph}”
            </p>
            <div className="flex items-center gap-2" role="group" aria-label={lang === 'uz' ? 'Belgilash rangi' : 'Highlight color'}>
              {(['amber', 'emerald', 'sky', 'rose'] as const).map((col) => {
                const colorLabel =
                  col === 'amber'
                    ? lang === 'uz' ? 'Sariq' : 'Amber'
                    : col === 'emerald'
                    ? lang === 'uz' ? 'Zumrad' : 'Emerald'
                    : col === 'sky'
                    ? lang === 'uz' ? 'Moviy' : 'Sky'
                    : lang === 'uz' ? 'Pushti' : 'Rose';
                return (
                  <button
                    key={col}
                    type="button"
                    aria-label={colorLabel}
                    aria-pressed={hlColor === col}
                    onClick={() => setHlColor(col)}
                    className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                      col === 'amber'
                        ? 'bg-amber-400'
                        : col === 'emerald'
                        ? 'bg-emerald-400'
                        : col === 'sky'
                        ? 'bg-emerald-400'
                        : 'bg-rose-400'
                    } ${hlColor === col ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'}`}
                  />
                );
              })}
            </div>
            <textarea
              aria-label={lang === 'uz' ? 'Shaxsiy fikr yoki qayd' : 'Personal note'}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              rows={2}
              placeholder={lang === 'uz' ? 'Shaxsiy fikr yoki qayd (ixtiyoriy)…' : 'Personal note (optional)…'}
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs focus-visible:outline-2 focus-visible:outline-[var(--lg-state-focus)]"
            />
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={linkBrain}
                onChange={(e) => setLinkBrain(e.target.checked)}
                className="rounded"
              />
              {lang === 'uz' ? 'Ikkinchi miya (Second Brain) ga ham saqlash' : 'Also link to Second Brain'}
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={saveHighlightAndNote}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
              >
                {lang === 'uz' ? 'Saqlash' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAiOpen(true);
                }}
                className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                AI
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(var(--os-safe-bottom)+4.75rem)] left-1/2 -translate-x-1/2 z-[70] px-4 py-2 rounded-full bg-slate-900 text-white text-xs font-medium shadow-lg"
        >
          {toast}
        </div>
      )}

      <LibraryAIModal
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        book={book}
        state={state}
        onUpdate={onUpdate}
        initialExcerpt={selectedParagraph || activeExcerpt}
        sourceLabel={isPdf ? `p. ${pageNumber}` : activeChapter?.title}
      />
    </div>
  );
};
