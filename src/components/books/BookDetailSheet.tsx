import React, {useRef, useState} from 'react';
import {
  Archive,
  BookOpen,
  Edit3,
  FileAudio,
  Headphones,
  Heart,
  Link2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  AppDataState,
  BookStatus,
  ReadingBook,
} from '../../types';
import {
  BOOK_STATUS_META,
  categoryLabel,
  computeBookListenPct,
  computeBookProgressPct,
  formatDurationClock,
  formatLabel,
  inferBookStatus,
} from '../../lib/libraryUtils';
import {formatFileSize, saveLibraryFile} from '../../lib/libraryFiles';
import {genId} from '../../lib/utils';
import {ConfirmDialog, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from '../ui';
import {BookCover} from './BookCover';

interface BookDetailSheetProps {
  book: ReadingBook | null;
  state: AppDataState;
  onClose: () => void;
  onOpenReader: (book: ReadingBook) => void;
  onOpenAudio: (book: ReadingBook) => void;
  onOpenAI: (book: ReadingBook) => void;
  onEdit: (book: ReadingBook) => void;
  onToggleFavorite: (bookId: string) => void;
  onChangeStatus: (bookId: string, status: BookStatus) => void;
  onToggleCollection: (bookId: string, colId: string) => void;
  onLogSession: (book: ReadingBook) => void;
  onAttachAudio: (bookId: string, fileId: string, fileName: string) => void;
  onRemoveFromLibrary: (bookId: string) => void;
  onDeleteForever: (bookId: string) => void;
  onToggleChapterSync: (bookId: string, mapped: boolean) => void;
}

export const BookDetailSheet: React.FC<BookDetailSheetProps> = ({
  book,
  state,
  onClose,
  onOpenReader,
  onOpenAudio,
  onOpenAI,
  onEdit,
  onToggleFavorite,
  onChangeStatus,
  onToggleCollection,
  onLogSession,
  onAttachAudio,
  onRemoveFromLibrary,
  onDeleteForever,
  onToggleChapterSync,
}) => {
  const lang = state.settings.language;
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [audioErr, setAudioErr] = useState<string | null>(null);

  if (!book) return null;

  const status = inferBookStatus(book);
  const readPct = computeBookProgressPct(book);
  const listenPct = computeBookListenPct(book);
  const sessions = state.readingSessions
    .filter((s) => s.bookId === book.id)
    .sort((a, b) => b.date.localeCompare(a.date));

  const handleAttachAudioFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setAudioErr(null);
    if (!file) return;
    if (!file.type.startsWith('audio/') && !/\.(mp3|m4a|m4b|ogg|wav)$/i.test(file.name)) {
      setAudioErr(lang === 'uz' ? 'Faqat audio fayl tanlang.' : 'Please select an audio file.');
      return;
    }
    try {
      const id = genId('lfile');
      await saveLibraryFile({
        id,
        name: file.name,
        mimeType: file.type || 'audio/mpeg',
        sizeBytes: file.size,
        kind: 'audio',
        blob: file,
        savedAt: new Date().toISOString(),
      });
      onAttachAudio(book.id, id, file.name);
    } catch {
      setAudioErr(lang === 'uz' ? 'Audio faylni saqlab boʻlmadi.' : 'Could not store audio file.');
    }
  };

  return (
    <Sheet open={Boolean(book)} title={book.title} onClose={onClose}>
      <div className="space-y-5">
        <div className="flex gap-4">
          <BookCover book={book} size="lg" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
              {book.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {book.author || (lang === 'uz' ? 'Muallif koʻrsatilmagan' : 'Author not specified')}
            </p>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-1.5 gap-y-0.5">
              <span>{categoryLabel(book.categoryKey, lang)}</span>
              <span aria-hidden="true">·</span>
              <span>{formatLabel(book.format, lang)}</span>
              {book.language && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="uppercase">{book.language}</span>
                </>
              )}
              {book.publicationYear && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{book.publicationYear}</span>
                </>
              )}
            </div>
            {book.publisher && (
              <p className="text-[11px] text-slate-400">{book.publisher}</p>
            )}
            {book.importedFileSize ? (
              <p className="text-[11px] text-slate-400 tabular-nums">
                {book.importedFileName} ({formatFileSize(book.importedFileSize)})
              </p>
            ) : null}

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => onToggleFavorite(book.id)}
                className={`p-2 rounded-xl border ${
                  book.favorite
                    ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                    : 'border-slate-200 dark:border-white/10 text-slate-500'
                }`}
                aria-label="Favorite"
              >
                <Heart className={`w-4 h-4 ${book.favorite ? 'fill-current' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => onEdit(book)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1"
              >
                <Edit3 className="w-3.5 h-3.5" />
                {lang === 'uz' ? 'Tahrirlash' : 'Edit'}
              </button>
              <button
                type="button"
                onClick={() => onOpenAI(book)}
                className="px-3 py-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 text-xs font-semibold flex items-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5" />
                AI
              </button>
            </div>
          </div>
        </div>

        {book.description && (
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {book.description}
          </p>
        )}

        {/* Primary Action Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {book.importedFileId && (
            <button
              type="button"
              onClick={() => onOpenReader(book)}
              className={`${primaryBtnCls} min-h-[46px] flex items-center justify-center gap-2`}
            >
              <BookOpen className="w-4 h-4" />
              {readPct > 0
                ? lang === 'uz'
                  ? `Davom ettirish (${readPct}%)`
                  : `Continue Reading (${readPct}%)`
                : lang === 'uz'
                ? 'Oʻqishni boshlash'
                : 'Read Ebook'}
            </button>
          )}
          {book.audioFileId || book.audioUrl ? (
            <button
              type="button"
              onClick={() => onOpenAudio(book)}
              className="min-h-[46px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-2"
            >
              <Headphones className="w-4 h-4" />
              {listenPct > 0
                ? lang === 'uz'
                  ? `Tinglashni davom ettirish (${listenPct}%)`
                  : `Continue Listening (${listenPct}%)`
                : lang === 'uz'
                ? 'Audiokitobni tinglash'
                : 'Play Audiobook'}
            </button>
          ) : (
            <>
              <input
                ref={audioInputRef}
                type="file"
                accept=".mp3,.m4a,.m4b,.ogg,.wav,audio/*"
                className="hidden"
                onChange={(e) => void handleAttachAudioFile(e)}
              />
              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                className={`${secondaryBtnCls} min-h-[46px] flex items-center justify-center gap-2`}
              >
                <FileAudio className="w-4 h-4" />
                {lang === 'uz' ? 'Audio fayl biriktirish' : 'Attach Local Audio'}
              </button>
            </>
          )}
        </div>

        {audioErr && <p className="text-xs text-rose-500">{audioErr}</p>}

        {/* Separate Reading & Listening Progress */}
        <div className="space-y-2.5 p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/10 text-xs">
          <div className="space-y-1">
            <div className="flex justify-between tabular-nums">
              <span className="text-slate-500">{lang === 'uz' ? 'Oʻqish jarayoni' : 'Reading progress'}</span>
              <span className="font-semibold">
                {book.pagesRead}/{book.totalPages} {lang === 'uz' ? 'bet' : 'p'} · {readPct}%
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
              <div className="h-full bg-emerald-500" style={{width: `${readPct}%`}} />
            </div>
          </div>

          {(book.hasAudio || book.audioFileId || book.audioUrl) && (
            <div className="space-y-1 pt-1">
              <div className="flex justify-between tabular-nums">
                <span className="text-slate-500">{lang === 'uz' ? 'Tinglash jarayoni' : 'Listening progress'}</span>
                <span className="font-semibold">
                  {formatDurationClock(book.listeningPosition?.seconds ?? 0)} · {listenPct}%
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div className="h-full bg-emerald-500" style={{width: `${listenPct}%`}} />
              </div>
              <label className="flex items-center gap-2 pt-1.5 text-[11px] text-slate-500 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(book.chapterSyncMapped)}
                  onChange={(e) => onToggleChapterSync(book.id, e.target.checked)}
                  className="rounded"
                />
                <Link2 className="w-3 h-3" />
                {lang === 'uz'
                  ? 'Bob mosligi bor (e-kitob va audio progressini bogʻlash)'
                  : 'Verified chapter mapping (sync ebook & audio)'}
              </label>
            </div>
          )}

          <button
            type="button"
            onClick={() => onLogSession(book)}
            className="text-xs font-medium text-emerald-500 hover:underline flex items-center gap-1 pt-1"
          >
            <Plus className="w-3.5 h-3.5" />
            {lang === 'uz' ? 'Qoʻlda oʻqish sessiyasi qoʻshish' : 'Log manual reading session'}
          </button>
        </div>

        {/* Status Selector */}
        <div>
          <label className={labelCls}>{lang === 'uz' ? 'Kutubxona holati' : 'Reading status'}</label>
          <select
            value={status}
            onChange={(e) => onChangeStatus(book.id, e.target.value as BookStatus)}
            className={inputCls}
          >
            {BOOK_STATUS_META.map((st) => (
              <option key={st.id} value={st.id}>
                {lang === 'uz' ? st.uz : st.en}
              </option>
            ))}
          </select>
        </div>

        {/* Collections */}
        {state.library.collections.length > 0 && (
          <div className="space-y-1.5">
            <label className={labelCls}>{lang === 'uz' ? 'Toʻplamlar' : 'Collections'}</label>
            <div className="flex flex-wrap gap-1.5">
              {state.library.collections.map((col) => {
                const active = Boolean(book.collections?.includes(col.id));
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => onToggleCollection(book.id, col.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {col.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Recent reading sessions */}
        {sessions.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-500">
              {lang === 'uz' ? 'Oxirgi sessiyalar' : 'Recent sessions'} ({sessions.length})
            </h4>
            <ul className="divide-y divide-slate-200/60 dark:divide-white/10 text-xs">
              {sessions.slice(0, 5).map((rs) => (
                <li key={rs.id} className="py-1.5 flex justify-between tabular-nums">
                  <span>
                    {rs.date} · {rs.startPage}–{rs.endPage} ({rs.pagesRead} {lang === 'uz' ? 'bet' : 'p'})
                  </span>
                  <span className="text-slate-400">{rs.durationMin}m</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Remove (preserves history) vs Delete */}
        <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setConfirmRemove(true)}
            className="flex-1 py-2.5 px-3 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5"
          >
            <Archive className="w-3.5 h-3.5" />
            {lang === 'uz' ? 'Kutubxonadan olish (tarix saqlanadi)' : 'Remove (keep history)'}
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="py-2.5 px-3 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-medium flex items-center justify-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {lang === 'uz' ? 'Oʻchirish' : 'Delete'}
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmRemove}
        title={lang === 'uz' ? 'Faol kutubxonadan olish?' : 'Remove from active library?'}
        description={
          lang === 'uz'
            ? 'Kitob faol roʻyxatdan olinadi, biroq oʻqish tarixi va qaydlar saqlanib qoladi.'
            : 'The book will be removed from your active shelf, while preserving your reading history and notes.'
        }
        confirmLabel={lang === 'uz' ? 'Olish' : 'Remove'}
        cancelLabel={lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => {
          onRemoveFromLibrary(book.id);
          setConfirmRemove(false);
          onClose();
        }}
      />

      <ConfirmDialog
        open={confirmDelete}
        title={lang === 'uz' ? 'Kitobni butunlay oʻchirish?' : 'Delete book permanently?'}
        description={
          lang === 'uz'
            ? 'Kitob yozuvi va unga biriktirilgan mahalliy fayl oʻchiriladi.'
            : 'The book record and its local imported file will be deleted.'
        }
        confirmLabel={lang === 'uz' ? 'Oʻchirish' : 'Delete'}
        cancelLabel={lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          onDeleteForever(book.id);
          setConfirmDelete(false);
          onClose();
        }}
      />
    </Sheet>
  );
};
