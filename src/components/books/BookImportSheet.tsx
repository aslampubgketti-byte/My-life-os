import React, {useRef, useState} from 'react';
import {AlertTriangle, CheckCircle2, FileAudio, FileText, Loader2, Upload} from 'lucide-react';
import {BookCategoryKey, BookFormat, ReadingBook} from '../../types';
import {inspectPdfBlob, parseEpubBlob} from '../../lib/bookParsers';
import {formatFileSize, saveLibraryFile} from '../../lib/libraryFiles';
import {BOOK_CATEGORIES} from '../../lib/libraryUtils';
import {genId, todayISO} from '../../lib/utils';
import {Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from '../ui';

interface BookImportSheetProps {
  open: boolean;
  onClose: () => void;
  lang: 'uz' | 'en';
  onImported: (book: ReadingBook) => void;
}

const MAX_DOC_BYTES = 60 * 1024 * 1024; // 60 MB local IndexedDB budget
const MAX_AUDIO_BYTES = 120 * 1024 * 1024; // 120 MB

export const BookImportSheet: React.FC<BookImportSheetProps> = ({
  open,
  onClose,
  lang,
  onImported,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<BookCategoryKey>('other');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successBook, setSuccessBook] = useState<ReadingBook | null>(null);

  const reset = () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setSuccessBook(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    reset();

    const lower = file.name.toLowerCase();
    const isEpub = lower.endsWith('.epub') || file.type === 'application/epub+zip';
    const isPdf = lower.endsWith('.pdf') || file.type === 'application/pdf';
    const isAudio =
      /\.(mp3|m4a|m4b|ogg|wav|aac|webm)$/i.test(lower) || file.type.startsWith('audio/');

    if (!isEpub && !isPdf && !isAudio) {
      setErrorMsg(
        lang === 'uz'
          ? 'Qoʻllab-quvvatlanmaydigan format. Faqat EPUB, PDF yoki audio (MP3/M4A/OGG/WAV) fayllarni tanlang.'
          : 'Unsupported file format. Please choose an EPUB, PDF, or audio file (MP3/M4A/OGG/WAV).',
      );
      return;
    }

    const limit = isAudio ? MAX_AUDIO_BYTES : MAX_DOC_BYTES;
    if (file.size > limit) {
      setErrorMsg(
        lang === 'uz'
          ? `Fayl hajmi juda katta (${formatFileSize(file.size)}). Maksimal: ${formatFileSize(limit)}.`
          : `File is too large (${formatFileSize(file.size)}). Maximum allowed: ${formatFileSize(limit)}.`,
      );
      return;
    }

    setBusy(true);
    const nowIso = new Date().toISOString();
    const fileId = genId('lfile');
    const cleanFallbackTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();

    try {
      let title = cleanFallbackTitle || file.name;
      let author = '';
      let description: string | undefined;
      let language: string | undefined;
      let publisher: string | undefined;
      let coverDataUrl: string | undefined;
      let totalPages = 1;
      let format: BookFormat = 'epub';
      let source: ReadingBook['source'] = 'imported_epub';

      if (isEpub) {
        setStatusMsg(lang === 'uz' ? 'EPUB metamaʼlumotlari oʻqilmoqda…' : 'Reading EPUB metadata…');
        const parsed = await parseEpubBlob(file);
        title = parsed.title || title;
        author = parsed.author || '';
        description = parsed.description;
        language = parsed.language;
        publisher = parsed.publisher;
        coverDataUrl = parsed.coverDataUrl;
        totalPages = parsed.estimatedPages;
        format = 'epub';
        source = 'imported_epub';
      } else if (isPdf) {
        setStatusMsg(lang === 'uz' ? 'PDF sahifalari tekshirilmoqda…' : 'Inspecting PDF document…');
        const meta = await inspectPdfBlob(file);
        title = meta.title || title;
        author = meta.author || '';
        totalPages = Math.max(1, meta.numPages);
        format = 'pdf';
        source = 'imported_pdf';
      } else {
        setStatusMsg(lang === 'uz' ? 'Audio fayl saqlanmoqda…' : 'Saving audio file locally…');
        format = 'audiobook';
        source = 'imported_audio';
        totalPages = 1;
      }

      await saveLibraryFile({
        id: fileId,
        name: file.name,
        mimeType: file.type || (isEpub ? 'application/epub+zip' : isPdf ? 'application/pdf' : 'audio/mpeg'),
        sizeBytes: file.size,
        kind: isEpub ? 'epub' : isPdf ? 'pdf' : 'audio',
        blob: file,
        savedAt: nowIso,
      });

      const book: ReadingBook = {
        id: genId('book'),
        title,
        author,
        description,
        categoryKey: selectedCategory,
        section: selectedCategory === 'islamic' ? 'islamic' : 'general',
        language,
        publisher,
        coverDataUrl,
        totalPages,
        pagesRead: 0,
        status: 'want_to_read',
        format,
        hasEbook: isEpub || isPdf,
        hasAudio: isAudio,
        favorite: false,
        inLibrary: true,
        source,
        importedFileId: isEpub || isPdf ? fileId : undefined,
        importedFileName: file.name,
        importedFileSize: file.size,
        importedMimeType: file.type || undefined,
        audioFileId: isAudio ? fileId : undefined,
        notes: '',
        addedAt: todayISO(),
        updatedAt: nowIso,
        collections: [],
      };

      onImported(book);
      setSuccessBook(book);
      setStatusMsg(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'uz'
          ? 'Fayl shikastlangan yoki oʻqib boʻlmadi.'
          : 'The file appears damaged or unreadable.',
      );
      setStatusMsg(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      title={lang === 'uz' ? 'Shaxsiy kitob yoki audio import qilish' : 'Import Personal Book or Audio'}
      onClose={() => {
        reset();
        onClose();
      }}
    >
      <div className="space-y-4">
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          {lang === 'uz'
            ? 'Fayllar faqat sizning qurilmangizda (IndexedDB) saqlanadi va roziligingizsiz hech qanday tashqi serverga yuklanmaydi.'
            : 'Files are stored strictly on your device (IndexedDB) and are never uploaded to external servers without your consent.'}
        </p>

        <div>
          <label className={labelCls}>
            {lang === 'uz' ? 'Toifa (importdan keyin oʻzgartirish mumkin)' : 'Category'}
          </label>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value as BookCategoryKey)}
            className={inputCls}
          >
            {BOOK_CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {lang === 'uz' ? c.uz : c.en}
              </option>
            ))}
          </select>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".epub,.pdf,.mp3,.m4a,.m4b,.ogg,.wav,application/epub+zip,application/pdf,audio/*"
          className="hidden"
          onChange={(e) => void handleFileChange(e)}
        />

        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className={`${primaryBtnCls} w-full min-h-[48px] flex items-center justify-center gap-2`}
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          {busy
            ? statusMsg || (lang === 'uz' ? 'Yuklanmoqda…' : 'Importing…')
            : lang === 'uz'
            ? 'Fayl tanlash (EPUB / PDF / Audio)'
            : 'Choose File (EPUB / PDF / Audio)'}
        </button>

        <div className="grid grid-cols-2 gap-2.5 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="rounded-xl bg-slate-100 dark:bg-white/[0.04] p-3 flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>EPUB, PDF (max 60 MB)</span>
          </div>
          <div className="rounded-xl bg-slate-100 dark:bg-white/[0.04] p-3 flex items-center gap-2">
            <FileAudio className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>MP3, M4A, OGG, WAV</span>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 p-3 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successBook && (
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 p-3 flex items-start gap-2 text-xs text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                {lang === 'uz' ? 'Kutubxonaga qoʻshildi!' : 'Added to My Library!'}
              </p>
              <p className="mt-0.5 opacity-90">{successBook.title}</p>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            reset();
            onClose();
          }}
          className={`${secondaryBtnCls} w-full`}
        >
          {lang === 'uz' ? 'Yopish' : 'Close'}
        </button>
      </div>
    </Sheet>
  );
};
