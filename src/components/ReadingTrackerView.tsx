import React, {useMemo, useState} from 'react';
import {BookOpen, Plus, Trash2, Upload} from 'lucide-react';
import {AppDataState, BookStatus, NavSection, ReadingBook, ReadingSession} from '../types';
import {genId, todayISO} from '../lib/utils';
import {copy} from '../lib/i18n';
import {Card, ConfirmDialog, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  onNavigate?: (section: NavSection) => void;
}

const STATUS_META: {id: BookStatus; uz: string; en: string}[] = [
  {id: 'want_to_read', uz: 'Oʻqimoqchiman', en: 'Want to Read'},
  {id: 'reading', uz: 'Oʻqiyapman', en: 'Currently Reading'},
  {id: 'paused', uz: 'Toʻxtatilgan', en: 'Paused'},
  {id: 'completed', uz: 'Tugatilgan', en: 'Completed'},
  {id: 'abandoned', uz: 'Tashlab qoʻyilgan', en: 'Abandoned'},
];

function inferStatus(b: ReadingBook): BookStatus {
  if (b.status) return b.status;
  if (b.totalPages > 0 && b.pagesRead >= b.totalPages) return 'completed';
  if (b.pagesRead > 0) return 'reading';
  return 'want_to_read';
}

export const ReadingTrackerView: React.FC<Props> = ({state, onUpdate, onNavigate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const today = todayISO();
  const thisYear = today.slice(0, 4);
  const thisMonth = today.slice(0, 7);

  const [statusFilter, setStatusFilter] = useState<'all' | BookStatus>('all');
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [bookSheet, setBookSheet] = useState(false);
  const [sessionSheet, setSessionSheet] = useState(false);
  const [goalSheet, setGoalSheet] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Add/Edit Book form
  const [editingBook, setEditingBook] = useState<ReadingBook | null>(null);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState('');
  const [section, setSection] = useState<'general' | 'islamic'>('general');
  const [totalPages, setTotalPages] = useState('250');
  const [pagesRead, setPagesRead] = useState('0');
  const [status, setStatus] = useState<BookStatus>('want_to_read');
  const [startDate, setStartDate] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [rating, setRating] = useState('0');
  const [coverDataUrl, setCoverDataUrl] = useState<string | undefined>(undefined);
  const [notes, setNotes] = useState('');

  // Session form
  const [sDate, setSDate] = useState(today);
  const [sDuration, setSDuration] = useState('30');
  const [sStart, setSStart] = useState('0');
  const [sEnd, setSEnd] = useState('20');
  const [sNotes, setSNotes] = useState('');

  // Reading goals form
  const [annualGoal, setAnnualGoal] = useState(String(state.readingGoals.annualBooksGoal));
  const [monthlyGoal, setMonthlyGoal] = useState(String(state.readingGoals.monthlyBooksGoal));
  const [dailyPagesGoal, setDailyPagesGoal] = useState(String(state.readingGoals.dailyPagesGoal));

  const selectedBook = state.books.find((b) => b.id === selectedBookId) ?? null;

  const stats = useMemo(() => {
    const completed = state.books.filter((b) => inferStatus(b) === 'completed').length;
    const completedYear = state.books.filter(
      (b) => inferStatus(b) === 'completed' && (b.completedDate || b.updatedAt.slice(0, 10)).startsWith(thisYear),
    ).length;
    const reading = state.books.filter((b) => inferStatus(b) === 'reading').length;
    const totalPagesRead = state.books.reduce((s, b) => s + (b.pagesRead || 0), 0);
    const totalMinutes = state.readingSessions.reduce((s, rs) => s + rs.durationMin, 0);
    const todayPages = state.readingSessions.filter((rs) => rs.date === today).reduce((s, rs) => s + rs.pagesRead, 0);

    // Monthly activity (last 6 months)
    const now = new Date();
    const monthly = Array.from({length: 6}, (_, idx) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const pages = state.readingSessions.filter((rs) => rs.date.startsWith(ym)).reduce((s, rs) => s + rs.pagesRead, 0);
      return {ym, label: ym.slice(5), pages};
    });
    const maxP = Math.max(20, ...monthly.map((m) => m.pages));
    const completedMonth = state.books.filter(
      (b) => inferStatus(b) === 'completed' && (b.completedDate || b.updatedAt.slice(0, 10)).startsWith(thisMonth),
    ).length;

    return {completed, completedYear, completedMonth, reading, totalPagesRead, totalMinutes, todayPages, monthly, maxP};
  }, [state.books, state.readingSessions, today, thisYear, thisMonth]);

  const filteredBooks = useMemo(
    () => state.books.filter((b) => statusFilter === 'all' || inferStatus(b) === statusFilter),
    [state.books, statusFilter],
  );

  const openNewBook = () => {
    setEditingBook(null);
    setTitle('');
    setAuthor('');
    setCategory('');
    setSection('general');
    setTotalPages('250');
    setPagesRead('0');
    setStatus('want_to_read');
    setStartDate('');
    setTargetDate('');
    setRating('0');
    setCoverDataUrl(undefined);
    setNotes('');
    setBookSheet(true);
  };

  const openEditBook = (b: ReadingBook) => {
    setEditingBook(b);
    setTitle(b.title);
    setAuthor(b.author);
    setCategory(b.category ?? '');
    setSection(b.section);
    setTotalPages(String(b.totalPages));
    setPagesRead(String(b.pagesRead));
    setStatus(inferStatus(b));
    setStartDate(b.startDate ?? '');
    setTargetDate(b.targetDate ?? '');
    setRating(String(b.rating ?? 0));
    setCoverDataUrl(b.coverDataUrl);
    setNotes(b.notes ?? '');
    setBookSheet(true);
  };

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.length < 400_000) {
        setCoverDataUrl(reader.result);
      } else if (typeof reader.result === 'string') {
        // Compress on canvas
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const scale = Math.min(1, 240 / Math.max(img.width, img.height));
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
          setCoverDataUrl(canvas.toDataURL('image/jpeg', 0.72));
        };
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const saveBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const tot = Math.max(1, Number(totalPages) || 1);
    const read = Math.min(tot, Math.max(0, Number(pagesRead) || 0));
    const finalStatus: BookStatus = read >= tot ? 'completed' : status;
    const nowIso = new Date().toISOString();
    onUpdate((prev) => {
      if (editingBook) {
        return {
          ...prev,
          books: prev.books.map((b) =>
            b.id === editingBook.id
              ? {
                  ...b,
                  title: title.trim(),
                  author: author.trim(),
                  category: category.trim() || undefined,
                  section,
                  totalPages: tot,
                  pagesRead: read,
                  status: finalStatus,
                  startDate: startDate || undefined,
                  targetDate: targetDate || undefined,
                  completedDate: finalStatus === 'completed' ? b.completedDate || today : undefined,
                  rating: Number(rating) > 0 ? Number(rating) : undefined,
                  coverDataUrl,
                  notes: notes.trim(),
                  updatedAt: nowIso,
                }
              : b,
          ),
        };
      }
      const next: ReadingBook = {
        id: genId('book'),
        title: title.trim(),
        author: author.trim(),
        category: category.trim() || undefined,
        section,
        totalPages: tot,
        pagesRead: read,
        status: finalStatus,
        startDate: startDate || undefined,
        targetDate: targetDate || undefined,
        completedDate: finalStatus === 'completed' ? today : undefined,
        rating: Number(rating) > 0 ? Number(rating) : undefined,
        coverDataUrl,
        notes: notes.trim(),
        updatedAt: nowIso,
      };
      return {...prev, books: [next, ...prev.books]};
    });
    setBookSheet(false);
  };

  const logSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBook) return;
    const startP = Math.max(0, Number(sStart) || 0);
    const endP = Math.max(startP, Number(sEnd) || startP);
    const pages = Math.max(0, endP - startP);
    const duration = Math.max(1, Number(sDuration) || 1);
    const entry: ReadingSession = {
      id: genId('rs'),
      bookId: selectedBook.id,
      date: sDate,
      durationMin: duration,
      pagesRead: pages,
      startPage: startP,
      endPage: endP,
      notes: sNotes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({
      ...prev,
      readingSessions: [entry, ...prev.readingSessions],
      books: prev.books.map((b) => {
        if (b.id !== selectedBook.id) return b;
        const nextRead = Math.min(b.totalPages, Math.max(b.pagesRead, endP));
        const done = nextRead >= b.totalPages;
        return {
          ...b,
          pagesRead: nextRead,
          status: done ? 'completed' : 'reading',
          startDate: b.startDate || sDate,
          completedDate: done ? b.completedDate || sDate : b.completedDate,
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
    setSNotes('');
    setSessionSheet(false);
  };

  const patchBookNotes = (id: string, patch: Partial<ReadingBook>) => {
    onUpdate((prev) => ({
      ...prev,
      books: prev.books.map((b) => (b.id === id ? {...b, ...patch, updatedAt: new Date().toISOString()} : b)),
    }));
  };

  const saveGoals = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdate((prev) => ({
      ...prev,
      readingGoals: {
        annualBooksGoal: Math.max(1, Number(annualGoal) || 12),
        monthlyBooksGoal: Math.max(1, Number(monthlyGoal) || 1),
        dailyPagesGoal: Math.max(1, Number(dailyPagesGoal) || 20),
      },
    }));
    setGoalSheet(false);
  };

  const bookSessions = selectedBook
    ? state.readingSessions.filter((rs) => rs.bookId === selectedBook.id).sort((a, b) => b.date.localeCompare(a.date))
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Shaxsiy kutubxona va oʻqish sessiyalari' : 'Personal digital library & reading sessions'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
            {lang === 'uz' ? 'Kitoblar va mutolaa' : 'Reading Tracker'}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setGoalSheet(true)} className={secondaryBtnCls}>
            {lang === 'uz' ? 'Maqsadlar' : 'Goals'}
          </button>
          <button type="button" onClick={openNewBook} className={primaryBtnCls}>
            <Plus className="w-4 h-4" />
            {lang === 'uz' ? 'Kitob qoʻshish' : 'Add book'}
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4">
          <p className="text-xs text-slate-500">{lang === 'uz' ? 'Tugatilgan (yil)' : 'Completed (yr)'}</p>
          <p className="text-xl font-bold tabular-nums mt-1">{stats.completedYear} / {state.readingGoals.annualBooksGoal}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">{lang === 'uz' ? 'Hozir oʻqilmoqda' : 'Reading now'}</p>
          <p className="text-xl font-bold tabular-nums mt-1">{stats.reading}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">{lang === 'uz' ? 'Jami sahifalar' : 'Total pages'}</p>
          <p className="text-xl font-bold tabular-nums mt-1">{stats.totalPagesRead}</p>
          <p className="text-[11px] text-slate-400 tabular-nums">{lang === 'uz' ? 'Bugun' : 'Today'}: {stats.todayPages}/{state.readingGoals.dailyPagesGoal}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">{lang === 'uz' ? 'Oʻqish vaqti' : 'Reading time'}</p>
          <p className="text-xl font-bold tabular-nums mt-1">{(stats.totalMinutes / 60).toFixed(1)} {t.hoursShort}</p>
        </Card>
      </div>

      {/* Monthly Reading Bar Chart */}
      <Card className="p-4">
        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">
          {lang === 'uz' ? 'Oylik mutolaa faolligi (sahifa)' : 'Monthly reading activity (pages)'}
        </p>
        <div className="grid grid-cols-6 gap-2 items-end h-20">
          {stats.monthly.map((m) => (
            <div key={m.ym} className="flex flex-col items-center gap-1 h-full justify-end">
              <div className="w-full max-w-[28px] h-14 bg-slate-100 dark:bg-white/5 rounded-md overflow-hidden flex items-end">
                <div
                  className="w-full bg-[#14532D] dark:bg-emerald-500 rounded-md"
                  style={{height: `${Math.max(m.pages > 0 ? 12 : 4, Math.round((m.pages / stats.maxP) * 100))}%`}}
                  title={`${m.ym}: ${m.pages}`}
                />
              </div>
              <span className="text-[10px] text-slate-500 tabular-nums">{m.label}</span>
            </div>
          ))}
        </div>
      </Card>

      {/* Filter pills */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`min-h-[34px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
            statusFilter === 'all' ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#262C36] text-slate-600 dark:text-slate-400'
          }`}
        >
          {lang === 'uz' ? 'Barchasi' : 'All'} ({state.books.length})
        </button>
        {STATUS_META.map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => setStatusFilter(st.id)}
            className={`min-h-[34px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
              statusFilter === st.id ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#262C36] text-slate-600 dark:text-slate-400'
            }`}
          >
            {lang === 'uz' ? st.uz : st.en}
          </button>
        ))}
      </div>

      {/* Book Grid + Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className={`${selectedBook ? 'lg:col-span-5' : 'lg:col-span-12'} grid grid-cols-1 ${selectedBook ? '' : 'sm:grid-cols-2 lg:grid-cols-3'} gap-3`}>
          {filteredBooks.length === 0 ? (
            <Card className="col-span-full">
              <EmptyState
                title={lang === 'uz' ? 'Kutubxonangiz boʻsh' : 'No books in this view'}
                description={lang === 'uz' ? 'Oʻqiyotgan yoki rejadagi kitoblarni qoʻshib boring.' : 'Add books you plan to read or are currently reading.'}
              />
            </Card>
          ) : (
            filteredBooks.map((b) => {
              const st = inferStatus(b);
              const pct = Math.min(100, Math.round((b.pagesRead / Math.max(1, b.totalPages)) * 100));
              const stLabel = STATUS_META.find((x) => x.id === st);
              return (
                <Card
                  key={b.id}
                  className={`p-4 flex gap-3 cursor-pointer transition-colors ${
                    b.id === selectedBookId ? 'ring-2 ring-[#14532D] dark:ring-emerald-500' : 'hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedBookId(b.id)}
                    className="flex gap-3 w-full text-left cursor-pointer"
                  >
                    {b.coverDataUrl ? (
                      <img src={b.coverDataUrl} alt={b.title} className="w-12 h-16 rounded-lg object-cover shrink-0 bg-slate-100" />
                    ) : (
                      <div className="w-12 h-16 rounded-lg bg-slate-100 dark:bg-white/5 flex items-center justify-center shrink-0">
                        <BookOpen className="w-5 h-5 text-slate-400" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{b.title}</p>
                      <p className="text-xs text-slate-500 truncate">{b.author || '—'} · {lang === 'uz' ? stLabel?.uz : stLabel?.en}</p>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/5 overflow-hidden mt-1.5">
                        <div className="h-full rounded-full bg-[#14532D] dark:bg-emerald-500" style={{width: `${pct}%`}} />
                      </div>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        {b.pagesRead}/{b.totalPages} {lang === 'uz' ? 'bet' : 'p'} · {pct}%
                        {b.rating ? ` · ★ ${b.rating}` : ''}
                      </p>
                    </div>
                  </button>
                </Card>
              );
            })
          )}
        </div>

        {selectedBook && (
          <Card className="lg:col-span-7 p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{selectedBook.title}</h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {selectedBook.author || '—'} · {selectedBook.category || (selectedBook.section === 'islamic' ? (lang === 'uz' ? 'Islomiy' : 'Islamic') : (lang === 'uz' ? 'Umumiy' : 'General'))}
                  {selectedBook.targetDate ? ` · ${selectedBook.targetDate}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button type="button" onClick={() => openEditBook(selectedBook)} className={secondaryBtnCls}>{t.edit}</button>
                <button
                  type="button"
                  onClick={() => setDeleteId(selectedBook.id)}
                  aria-label={t.delete}
                  className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-[#262C36] text-slate-400 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setSStart(String(selectedBook.pagesRead));
                  setSEnd(String(Math.min(selectedBook.totalPages, selectedBook.pagesRead + 20)));
                  setSessionSheet(true);
                }}
                className={primaryBtnCls}
              >
                <Plus className="w-4 h-4" />
                {lang === 'uz' ? 'Oʻqish sessiyasi yozish' : 'Log reading session'}
              </button>
              {onNavigate && (
                <button type="button" onClick={() => onNavigate('brain')} className={secondaryBtnCls}>
                  {lang === 'uz' ? 'Ikkinchi miyada ochish' : 'Second Brain notes'}
                </button>
              )}
            </div>

            {/* Book Notes */}
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-[#262C36]">
              <div>
                <label className={labelCls}>{lang === 'uz' ? 'Muhim gʻoyalar' : 'Important ideas'}</label>
                <textarea className={`${inputCls} min-h-[68px]`} value={selectedBook.importantIdeas ?? ''} onChange={(e) => patchBookNotes(selectedBook.id, {importantIdeas: e.target.value})} />
              </div>
              <div>
                <label className={labelCls}>{lang === 'uz' ? 'Boblar xulosasi' : 'Chapter summaries'}</label>
                <textarea className={`${inputCls} min-h-[68px]`} value={selectedBook.chapterSummaries ?? ''} onChange={(e) => patchBookNotes(selectedBook.id, {chapterSummaries: e.target.value})} />
              </div>
              <div>
                <label className={labelCls}>{lang === 'uz' ? 'Asosiy saboqlar va shaxsiy fikrlar' : 'Key lessons & reflections'}</label>
                <textarea className={`${inputCls} min-h-[68px]`} value={selectedBook.keyLessons ?? ''} onChange={(e) => patchBookNotes(selectedBook.id, {keyLessons: e.target.value})} />
              </div>
              <div>
                <label className={labelCls}>{lang === 'uz' ? 'Muhim havolalar / iqtiboslar' : 'Important references'}</label>
                <textarea className={`${inputCls} min-h-[56px]`} value={selectedBook.references ?? ''} onChange={(e) => patchBookNotes(selectedBook.id, {references: e.target.value})} />
              </div>
            </div>

            {/* Session History */}
            <div className="pt-2 border-t border-slate-100 dark:border-[#262C36] space-y-2">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'uz' ? 'Oʻqish tarixi' : 'Session history'} ({bookSessions.length})
              </p>
              {bookSessions.length === 0 ? (
                <p className="text-xs text-slate-400">{t.noData}</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-[#262C36]">
                  {bookSessions.map((rs) => (
                    <li key={rs.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                          {rs.date} · {rs.startPage}–{rs.endPage} ({rs.pagesRead} {lang === 'uz' ? 'bet' : 'p'}) · {rs.durationMin} {t.minutesShort}
                        </p>
                        {rs.notes && <p className="text-slate-500 mt-0.5">{rs.notes}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => onUpdate((prev) => ({...prev, readingSessions: prev.readingSessions.filter((x) => x.id !== rs.id)}))}
                        className="text-slate-400 hover:text-red-700 cursor-pointer p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        )}
      </div>

      {/* Add/Edit Book Sheet */}
      <Sheet open={bookSheet} title={editingBook ? t.edit : lang === 'uz' ? 'Yangi kitob' : 'Add Book'} onClose={() => setBookSheet(false)}>
        <form onSubmit={saveBook} className="space-y-3.5">
          <div><label className={labelCls}>{lang === 'uz' ? 'Kitob nomi' : 'Title'} *</label><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Muallif' : 'Author'}</label><input className={inputCls} value={author} onChange={(e) => setAuthor(e.target.value)} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Kategoriya' : 'Category'}</label><input className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)} placeholder={lang === 'uz' ? 'Biznes, ilm...' : 'Business, study...'} /></div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div><label className={labelCls}>{lang === 'uz' ? 'Jami sahifa' : 'Total pages'}</label><input type="number" min={1} className={inputCls} value={totalPages} onChange={(e) => setTotalPages(e.target.value)} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Oʻqilgan' : 'Pages read'}</label><input type="number" min={0} className={inputCls} value={pagesRead} onChange={(e) => setPagesRead(e.target.value)} /></div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Baho (0-5)' : 'Rating'}</label>
              <select className={inputCls} value={rating} onChange={(e) => setRating(e.target.value)}>
                <option value="0">—</option>
                {[1, 2, 3, 4, 5].map((r) => <option key={r} value={String(r)}>{r} ★</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Holati' : 'Status'}</label>
              <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as BookStatus)}>
                {STATUS_META.map((st) => <option key={st.id} value={st.id}>{lang === 'uz' ? st.uz : st.en}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Boʻlim' : 'Section'}</label>
              <select className={inputCls} value={section} onChange={(e) => setSection(e.target.value as 'general' | 'islamic')}>
                <option value="general">{lang === 'uz' ? 'Umumiy' : 'General'}</option>
                <option value="islamic">{lang === 'uz' ? 'Islomiy' : 'Islamic'}</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Boshlangan sana' : 'Start date'}</label><input type="date" className={inputCls} value={startDate} onChange={(e) => setStartDate(e.target.value)} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Maqsad sana' : 'Target date'}</label><input type="date" className={inputCls} value={targetDate} onChange={(e) => setTargetDate(e.target.value)} /></div>
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Muqova rasmi (ixtiyoriy)' : 'Cover image (optional)'}</label>
            <label className={`${secondaryBtnCls} w-full cursor-pointer`}>
              <Upload className="w-4 h-4" />
              {coverDataUrl ? (lang === 'uz' ? 'Rasm yuklandi (almashtirish)' : 'Cover added (replace)') : (lang === 'uz' ? 'Rasm tanlash' : 'Upload cover')}
              <input type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} />
            </label>
          </div>
          <div><label className={labelCls}>{t.notes}</label><textarea className={`${inputCls} min-h-[68px]`} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setBookSheet(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>

      {/* Log Reading Session Sheet */}
      <Sheet open={sessionSheet} title={lang === 'uz' ? 'Oʻqish sessiyasi' : 'Log Reading Session'} onClose={() => setSessionSheet(false)}>
        <form onSubmit={logSession} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Sana' : 'Date'}</label><input type="date" className={inputCls} value={sDate} onChange={(e) => setSDate(e.target.value)} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Davomiyligi (daq)' : 'Duration (min)'}</label><input type="number" min={1} className={inputCls} value={sDuration} onChange={(e) => setSDuration(e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Bosh sahifa' : 'Start page'}</label><input type="number" min={0} className={inputCls} value={sStart} onChange={(e) => setSStart(e.target.value)} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Yakun sahifa' : 'End page'}</label><input type="number" min={0} className={inputCls} value={sEnd} onChange={(e) => setSEnd(e.target.value)} /></div>
          </div>
          <div><label className={labelCls}>{t.notes}</label><textarea className={`${inputCls} min-h-[68px]`} value={sNotes} onChange={(e) => setSNotes(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setSessionSheet(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>

      {/* Reading Goals Sheet */}
      <Sheet open={goalSheet} title={lang === 'uz' ? 'Mutolaa maqsadlari' : 'Reading Goals'} onClose={() => setGoalSheet(false)}>
        <form onSubmit={saveGoals} className="space-y-4">
          <p className="text-xs text-slate-500">
            {lang === 'uz' ? 'Oʻzingizga mos va real maqsadlar qoʻying.' : 'Keep targets gentle and realistic.'}
          </p>
          <div><label className={labelCls}>{lang === 'uz' ? 'Yillik kitob maqsadi' : 'Annual books goal'}</label><input type="number" min={1} className={inputCls} value={annualGoal} onChange={(e) => setAnnualGoal(e.target.value)} /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Oylik kitob maqsadi' : 'Monthly books goal'}</label><input type="number" min={1} className={inputCls} value={monthlyGoal} onChange={(e) => setMonthlyGoal(e.target.value)} /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Kunlik sahifa maqsadi' : 'Daily pages goal'}</label><input type="number" min={1} className={inputCls} value={dailyPagesGoal} onChange={(e) => setDailyPagesGoal(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setGoalSheet(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title={t.delete}
        description={t.confirmDelete}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        destructive
        onConfirm={() => {
          if (deleteId) {
            onUpdate((prev) => ({
              ...prev,
              books: prev.books.filter((b) => b.id !== deleteId),
              readingSessions: prev.readingSessions.filter((rs) => rs.bookId !== deleteId),
            }));
            if (selectedBookId === deleteId) setSelectedBookId(null);
            setDeleteId(null);
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
