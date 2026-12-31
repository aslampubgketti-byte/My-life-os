import React, {useMemo, useState} from 'react';
import {
  BookOpen,
  FolderPlus,
  Headphones,
  Heart,
  Home,
  Library,
  Plus,
  Search,
  Sparkles,
  StickyNote,
  BarChart3,
  Trash2,
  Upload,
  Edit3,
  Check,
  X,
} from 'lucide-react';
import {
  AppDataState,
  BookBookmark,
  BookCategoryKey,
  BookFormat,
  BookHighlight,
  BookListeningPosition,
  BookNoteItem,
  BookReadingPosition,
  BookStatus,
  NavSection,
  ReaderPreferences,
  ReadingBook,
  ReadingGoals,
  ReadingSession,
  ReminderItem,
} from '../types';
import {genId, todayISO} from '../lib/utils';
import {copy} from '../lib/i18n';
import {deleteLibraryFile} from '../lib/libraryFiles';
import {GlassVisualHero} from './visuals';
import {
  BOOK_CATEGORIES,
  BOOK_STATUS_META,
  categoryLabel,
  computeBookListenPct,
  computeBookProgressPct,
  computeLibraryRecommendations,
  computeLibraryStats,
  createBrainNoteFromBook,
  formatDurationClock,
  formatLabel,
  inferBookStatus,
  isBookInActiveLibrary,
  isSafeHttpUrl,
} from '../lib/libraryUtils';
import {Card, ConfirmDialog, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';
import {BookCover} from './books/BookCover';
import {BookImportSheet} from './books/BookImportSheet';
import {BookDetailSheet} from './books/BookDetailSheet';
import {EbookReaderModal} from './books/EbookReaderModal';
import {AudioPlayerDock} from './books/AudioPlayerDock';
import {BooksNotesPanel} from './books/BooksNotesPanel';
import {BooksStatsPanel} from './books/BooksStatsPanel';
import {LibraryAIModal} from './books/LibraryAIModal';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  onNavigate?: (section: NavSection) => void;
}

type BooksTab = 'home' | 'library' | 'notes' | 'stats';
type ShelfFilter = 'all' | 'reading' | 'listening' | 'completed' | 'want_to_read' | 'favorites';
type SortKey = 'updated' | 'title' | 'author' | 'progress';

export const ReadingTrackerView: React.FC<Props> = ({state, onUpdate, onNavigate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const today = todayISO();

  const [tab, setTab] = useState<BooksTab>('home');
  const [importOpen, setImportOpen] = useState(false);
  const [detailBookId, setDetailBookId] = useState<string | null>(null);
  const [readerBookId, setReaderBookId] = useState<string | null>(null);
  const [audioBookId, setAudioBookId] = useState<string | null>(null);
  const [audioExpanded, setAudioExpanded] = useState(false);
  const [aiBookId, setAiBookId] = useState<string | null>(null);

  // Catalog / Library filters
  const [searchQuery, setSearchQuery] = useState('');
  const [shelfFilter, setShelfFilter] = useState<ShelfFilter>('all');
  const [catFilter, setCatFilter] = useState<'all' | BookCategoryKey>('all');
  const [formatFilter, setFormatFilter] = useState<'all' | 'ebook' | 'audio' | 'physical'>('all');
  const [collectionFilter, setCollectionFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortKey>('updated');

  // Collection manager state
  const [newColName, setNewColName] = useState('');
  const [renamingColId, setRenamingColId] = useState<string | null>(null);
  const [renamingColText, setRenamingColText] = useState('');
  const [deleteColId, setDeleteColId] = useState<string | null>(null);
  const [showRecSettings, setShowRecSettings] = useState(false);

  // Add/Edit Book Sheet state
  const [bookSheet, setBookSheet] = useState(false);
  const [editingBook, setEditingBook] = useState<ReadingBook | null>(null);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [description, setDescription] = useState('');
  const [categoryKey, setCategoryKey] = useState<BookCategoryKey>('other');
  const [bookLang, setBookLang] = useState('uz');
  const [pubYear, setPubYear] = useState('');
  const [publisher, setPublisher] = useState('');
  const [isbn, setIsbn] = useState('');
  const [format, setFormat] = useState<BookFormat>('physical');
  const [audioUrl, setAudioUrl] = useState('');
  const [totalPages, setTotalPages] = useState('250');
  const [pagesRead, setPagesRead] = useState('0');
  const [status, setStatus] = useState<BookStatus>('want_to_read');
  const [rating, setRating] = useState('0');
  const [coverDataUrl, setCoverDataUrl] = useState<string | undefined>(undefined);
  const [notes, setNotes] = useState('');

  // Log reading session Sheet state
  const [sessionBook, setSessionBook] = useState<ReadingBook | null>(null);
  const [sDate, setSDate] = useState(today);
  const [sDuration, setSDuration] = useState('25');
  const [sStart, setSStart] = useState('0');
  const [sEnd, setSEnd] = useState('20');
  const [sNotes, setSNotes] = useState('');

  const activeBooks = useMemo(() => state.books.filter(isBookInActiveLibrary), [state.books]);
  const stats = useMemo(() => computeLibraryStats(state), [state]);
  const recs = useMemo(() => computeLibraryRecommendations(state), [state]);

  const detailBook = state.books.find((b) => b.id === detailBookId) ?? null;
  const readerBook = state.books.find((b) => b.id === readerBookId) ?? null;
  const audioBook = state.books.find((b) => b.id === audioBookId) ?? null;
  const aiBook = state.books.find((b) => b.id === aiBookId) ?? null;

  const continueReading = useMemo(
    () =>
      [...activeBooks]
        .filter((b) => inferBookStatus(b) === 'reading' || ((b.readingPosition?.percent ?? 0) > 0 && (b.readingPosition?.percent ?? 0) < 100))
        .sort((a, b) => (b.readingPosition?.updatedAt || b.updatedAt).localeCompare(a.readingPosition?.updatedAt || a.updatedAt))
        .slice(0, 6),
    [activeBooks],
  );

  const continueListening = useMemo(
    () =>
      [...activeBooks]
        .filter((b) => (b.hasAudio || b.audioFileId || b.audioUrl) && ((b.listeningPosition?.seconds ?? 0) > 0 || b.id === state.library.lastListenedBookId))
        .sort((a, b) => (b.listeningPosition?.updatedAt || b.updatedAt).localeCompare(a.listeningPosition?.updatedAt || a.updatedAt))
        .slice(0, 6),
    [activeBooks, state.library.lastListenedBookId],
  );

  const recentlyAdded = useMemo(
    () => [...activeBooks].sort((a, b) => (b.addedAt || b.updatedAt).localeCompare(a.addedAt || a.updatedAt)).slice(0, 6),
    [activeBooks],
  );

  const mostOpened = useMemo(
    () => [...activeBooks].filter((b) => (b.openCount ?? 0) > 0).sort((a, b) => (b.openCount ?? 0) - (a.openCount ?? 0)).slice(0, 6),
    [activeBooks],
  );

  const favorites = useMemo(() => activeBooks.filter((b) => b.favorite).slice(0, 6), [activeBooks]);

  const filteredLibrary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = activeBooks
      .filter((b) => {
        if (shelfFilter === 'favorites') return Boolean(b.favorite);
        if (shelfFilter === 'listening') return Boolean(b.hasAudio || b.audioFileId || b.audioUrl);
        if (shelfFilter !== 'all') return inferBookStatus(b) === shelfFilter;
        return true;
      })
      .filter((b) => (catFilter === 'all' ? true : (b.categoryKey ?? 'other') === catFilter))
      .filter((b) => {
        if (formatFilter === 'ebook') return Boolean(b.hasEbook || b.importedFileId || b.format === 'epub' || b.format === 'pdf');
        if (formatFilter === 'audio') return Boolean(b.hasAudio || b.audioFileId || b.audioUrl || b.format === 'audiobook');
        if (formatFilter === 'physical') return !b.importedFileId && !b.audioFileId && !b.audioUrl;
        return true;
      })
      .filter((b) => (collectionFilter === 'all' ? true : Boolean(b.collections?.includes(collectionFilter))))
      .filter((b) => {
        if (!q) return true;
        return (
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          (b.description ?? '').toLowerCase().includes(q) ||
          (b.category ?? '').toLowerCase().includes(q)
        );
      });

    return [...list].sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'author') return (a.author || '').localeCompare(b.author || '');
      if (sortBy === 'progress') return computeBookProgressPct(b) - computeBookProgressPct(a);
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [activeBooks, catFilter, collectionFilter, formatFilter, searchQuery, shelfFilter, sortBy]);

  // Handlers
  const openNewBook = () => {
    setEditingBook(null);
    setTitle('');
    setAuthor('');
    setDescription('');
    setCategoryKey('other');
    setBookLang('uz');
    setPubYear('');
    setPublisher('');
    setIsbn('');
    setFormat('physical');
    setAudioUrl('');
    setTotalPages('250');
    setPagesRead('0');
    setStatus('want_to_read');
    setRating('0');
    setCoverDataUrl(undefined);
    setNotes('');
    setBookSheet(true);
  };

  const openEditBook = (b: ReadingBook) => {
    setEditingBook(b);
    setTitle(b.title);
    setAuthor(b.author);
    setDescription(b.description ?? '');
    setCategoryKey(b.categoryKey ?? (b.section === 'islamic' ? 'islamic' : 'other'));
    setBookLang(b.language ?? 'uz');
    setPubYear(b.publicationYear ?? '');
    setPublisher(b.publisher ?? '');
    setIsbn(b.isbn ?? '');
    setFormat(b.format ?? 'physical');
    setAudioUrl(b.audioUrl ?? '');
    setTotalPages(String(b.totalPages));
    setPagesRead(String(b.pagesRead));
    setStatus(inferBookStatus(b));
    setRating(String(b.rating ?? 0));
    setCoverDataUrl(b.coverDataUrl);
    setNotes(b.notes ?? '');
    setDetailBookId(null);
    setBookSheet(true);
  };

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      if (reader.result.length < 360_000) {
        setCoverDataUrl(reader.result);
      } else {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const scale = Math.min(1, 280 / Math.max(img.width, img.height));
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
          setCoverDataUrl(canvas.toDataURL('image/jpeg', 0.75));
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
    const safeAudio = audioUrl.trim() && isSafeHttpUrl(audioUrl.trim()) ? audioUrl.trim() : undefined;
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
                  description: description.trim() || undefined,
                  categoryKey,
                  category: categoryLabel(categoryKey, lang),
                  section: categoryKey === 'islamic' ? 'islamic' : 'general',
                  language: bookLang.trim() || undefined,
                  publicationYear: pubYear.trim() || undefined,
                  publisher: publisher.trim() || undefined,
                  isbn: isbn.trim() || undefined,
                  format,
                  hasAudio: Boolean(b.audioFileId || safeAudio || format === 'audiobook' || format === 'ebook_audio'),
                  audioUrl: safeAudio,
                  totalPages: tot,
                  pagesRead: read,
                  status: finalStatus,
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
        description: description.trim() || undefined,
        categoryKey,
        category: categoryLabel(categoryKey, lang),
        section: categoryKey === 'islamic' ? 'islamic' : 'general',
        language: bookLang.trim() || undefined,
        publicationYear: pubYear.trim() || undefined,
        publisher: publisher.trim() || undefined,
        isbn: isbn.trim() || undefined,
        format,
        hasEbook: format === 'epub' || format === 'pdf' || format === 'ebook_audio',
        hasAudio: Boolean(safeAudio || format === 'audiobook' || format === 'ebook_audio'),
        audioUrl: safeAudio,
        totalPages: tot,
        pagesRead: read,
        status: finalStatus,
        completedDate: finalStatus === 'completed' ? today : undefined,
        rating: Number(rating) > 0 ? Number(rating) : undefined,
        coverDataUrl,
        notes: notes.trim(),
        favorite: false,
        inLibrary: true,
        source: 'manual',
        collections: [],
        addedAt: today,
        updatedAt: nowIso,
      };
      return {...prev, books: [next, ...prev.books]};
    });
    setBookSheet(false);
  };

  const handleOpenReader = (book: ReadingBook) => {
    setDetailBookId(null);
    setReaderBookId(book.id);
    onUpdate((prev) => ({
      ...prev,
      library: {...prev.library, lastReadBookId: book.id},
      books: prev.books.map((b) =>
        b.id === book.id ? {...b, openCount: (b.openCount ?? 0) + 1, updatedAt: new Date().toISOString()} : b,
      ),
    }));
  };

  const handleOpenAudio = (book: ReadingBook) => {
    setDetailBookId(null);
    setAudioBookId(book.id);
    setAudioExpanded(true);
    onUpdate((prev) => ({
      ...prev,
      library: {...prev.library, lastListenedBookId: book.id},
      books: prev.books.map((b) =>
        b.id === book.id ? {...b, openCount: (b.openCount ?? 0) + 1, updatedAt: new Date().toISOString()} : b,
      ),
    }));
  };

  const handleToggleFavorite = (bookId: string) => {
    onUpdate((prev) => ({
      ...prev,
      books: prev.books.map((b) =>
        b.id === bookId ? {...b, favorite: !b.favorite, updatedAt: new Date().toISOString()} : b,
      ),
    }));
  };

  const handleChangeStatus = (bookId: string, nextStatus: BookStatus) => {
    onUpdate((prev) => ({
      ...prev,
      books: prev.books.map((b) =>
        b.id === bookId
          ? {
              ...b,
              status: nextStatus,
              completedDate: nextStatus === 'completed' ? b.completedDate || today : undefined,
              pagesRead: nextStatus === 'completed' ? Math.max(b.pagesRead, b.totalPages) : b.pagesRead,
              updatedAt: new Date().toISOString(),
            }
          : b,
      ),
    }));
  };

  const handleSaveReadingPos = (bookId: string, pos: BookReadingPosition) => {
    onUpdate((prev) => ({
      ...prev,
      library: {...prev.library, lastReadBookId: bookId},
      books: prev.books.map((b) => {
        if (b.id !== bookId) return b;
        const nextPages = Math.min(b.totalPages, Math.max(b.pagesRead, pos.pageNumber));
        const done = pos.percent >= 99;
        return {
          ...b,
          readingPosition: pos,
          pagesRead: nextPages,
          status: done ? 'completed' : inferBookStatus(b) === 'want_to_read' ? 'reading' : b.status,
          completedDate: done ? b.completedDate || today : b.completedDate,
          updatedAt: pos.updatedAt,
        };
      }),
    }));
  };

  const handleSaveListeningPos = (
    bookId: string,
    pos: BookListeningPosition,
    sessionDeltaSec?: number,
    chapterTitle?: string,
  ) => {
    const nowIso = new Date().toISOString();
    onUpdate((prev) => ({
      ...prev,
      library: {
        ...prev.library,
        lastListenedBookId: bookId,
        listeningSessions:
          sessionDeltaSec && sessionDeltaSec >= 10
            ? [
                {
                  id: genId('ls'),
                  bookId,
                  date: today,
                  durationSec: sessionDeltaSec,
                  startSec: Math.max(0, pos.seconds - sessionDeltaSec),
                  endSec: pos.seconds,
                  chapterTitle,
                  createdAt: nowIso,
                },
                ...prev.library.listeningSessions,
              ].slice(0, 500)
            : prev.library.listeningSessions,
      },
      books: prev.books.map((b) =>
        b.id === bookId
          ? {
              ...b,
              listeningPosition: pos,
              audioDurationSec: pos.durationSec > 0 ? pos.durationSec : b.audioDurationSec,
              updatedAt: nowIso,
            }
          : b,
      ),
    }));
  };

  const handleReaderClose = (elapsedMin: number) => {
    const bk = readerBook;
    setReaderBookId(null);
    if (bk && elapsedMin >= 1) {
      onUpdate((prev) => ({
        ...prev,
        readingSessions: [
          {
            id: genId('rs'),
            bookId: bk.id,
            date: today,
            durationMin: Math.min(elapsedMin, 480),
            pagesRead: 0,
            startPage: bk.pagesRead,
            endPage: bk.readingPosition?.pageNumber ?? bk.pagesRead,
            createdAt: new Date().toISOString(),
          },
          ...prev.readingSessions,
        ],
      }));
    }
  };

  const handleAddBookmark = (bm: BookBookmark) => {
    onUpdate((prev) => ({
      ...prev,
      library: {...prev.library, bookmarks: [bm, ...prev.library.bookmarks]},
    }));
  };

  const handleAddHighlight = (hl: BookHighlight) => {
    onUpdate((prev) => ({
      ...prev,
      library: {...prev.library, highlights: [hl, ...prev.library.highlights]},
    }));
  };

  const handleAddBookNote = (note: BookNoteItem, linkToBrain: boolean) => {
    onUpdate((prev) => {
      const book = prev.books.find((b) => b.id === note.bookId);
      let brainNote = null;
      if (linkToBrain && book) {
        brainNote = createBrainNoteFromBook(book, note.kind, note.content, note.sourceRef, note.tags);
      }
      const savedNote: BookNoteItem = brainNote
        ? {...note, linkedBrainNoteId: brainNote.id}
        : note;
      return {
        ...prev,
        brainNotes: brainNote ? [brainNote, ...prev.brainNotes] : prev.brainNotes,
        library: {...prev.library, bookNotes: [savedNote, ...prev.library.bookNotes]},
      };
    });
  };

  const handleUpdateReaderPrefs = (patch: Partial<ReaderPreferences>) => {
    onUpdate((prev) => ({
      ...prev,
      library: {...prev.library, readerPrefs: {...prev.library.readerPrefs, ...patch}},
    }));
  };

  const handleRemoveFromLibrary = (bookId: string) => {
    onUpdate((prev) => {
      const bk = prev.books.find((b) => b.id === bookId);
      if (!bk) return prev;
      const readMin = prev.readingSessions.filter((s) => s.bookId === bookId).reduce((s, x) => s + x.durationMin, 0);
      const listenMin = Math.round(
        prev.library.listeningSessions.filter((s) => s.bookId === bookId).reduce((s, x) => s + x.durationSec, 0) / 60,
      );
      return {
        ...prev,
        books: prev.books.map((b) =>
          b.id === bookId ? {...b, inLibrary: false, removedFromActiveAt: new Date().toISOString()} : b,
        ),
        library: {
          ...prev.library,
          archivedBookHistory: [
            {
              bookId: bk.id,
              title: bk.title,
              author: bk.author,
              status: inferBookStatus(bk),
              pagesRead: bk.pagesRead,
              totalPages: bk.totalPages,
              readingTimeMin: readMin,
              listeningTimeMin: listenMin,
              removedAt: new Date().toISOString(),
            },
            ...prev.library.archivedBookHistory.filter((h) => h.bookId !== bookId),
          ],
        },
      };
    });
  };

  const handleDeleteForever = (bookId: string) => {
    const bk = state.books.find((b) => b.id === bookId);
    if (bk?.importedFileId) void deleteLibraryFile(bk.importedFileId).catch(() => {});
    if (bk?.audioFileId) void deleteLibraryFile(bk.audioFileId).catch(() => {});
    if (audioBookId === bookId) setAudioBookId(null);
    onUpdate((prev) => ({
      ...prev,
      books: prev.books.filter((b) => b.id !== bookId),
      readingSessions: prev.readingSessions.filter((rs) => rs.bookId !== bookId),
      library: {
        ...prev.library,
        bookmarks: prev.library.bookmarks.filter((x) => x.bookId !== bookId),
        highlights: prev.library.highlights.filter((x) => x.bookId !== bookId),
        bookNotes: prev.library.bookNotes.filter((x) => x.bookId !== bookId),
        listeningSessions: prev.library.listeningSessions.filter((x) => x.bookId !== bookId),
      },
    }));
  };

  const handleSaveGoals = (goals: ReadingGoals, syncReminders: boolean) => {
    onUpdate((prev) => {
      let nextReminders = prev.reminders;
      if (syncReminders) {
        const readId = 'rem_books_daily_read';
        const listenId = 'rem_books_daily_listen';
        nextReminders = nextReminders.filter((r) => r.id !== readId && r.id !== listenId);
        const nowIso = new Date().toISOString();
        if (goals.reminderEnabled) {
          const r: ReminderItem = {
            id: readId,
            title: lang === 'uz' ? 'Kunlik mutolaa' : 'Daily reading',
            message:
              lang === 'uz'
                ? `Bugungi maqsad: ${goals.dailyPagesGoal} bet / ${goals.dailyMinutesGoal ?? 30} daqiqa.`
                : `Today's goal: ${goals.dailyPagesGoal} pages / ${goals.dailyMinutesGoal ?? 30} min.`,
            category: 'reading',
            time: goals.reminderTime || '21:00',
            repeat: 'daily',
            weekdays: [0, 1, 2, 3, 4, 5, 6],
            priority: 'normal',
            sound: true,
            enabled: true,
            createdAt: nowIso,
          };
          nextReminders = [r, ...nextReminders];
        }
        if (goals.listeningReminderEnabled) {
          const r: ReminderItem = {
            id: listenId,
            title: lang === 'uz' ? 'Audiokitob tinglash' : 'Audiobook listening',
            message:
              lang === 'uz'
                ? 'Audiokitobingizdan bir necha daqiqa tinglash vaqti.'
                : 'Take a calm moment to continue your audiobook.',
            category: 'reading',
            time: goals.listeningReminderTime || '08:00',
            repeat: 'daily',
            weekdays: [0, 1, 2, 3, 4, 5, 6],
            priority: 'normal',
            sound: true,
            enabled: true,
            createdAt: nowIso,
          };
          nextReminders = [r, ...nextReminders];
        }
      }
      return {...prev, readingGoals: goals, reminders: nextReminders};
    });
  };

  const logSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionBook) return;
    const startP = Math.max(0, Number(sStart) || 0);
    const endP = Math.max(startP, Number(sEnd) || startP);
    const pages = Math.max(0, endP - startP);
    const duration = Math.max(1, Number(sDuration) || 1);
    const entry: ReadingSession = {
      id: genId('rs'),
      bookId: sessionBook.id,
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
        if (b.id !== sessionBook.id) return b;
        const nextRead = Math.min(b.totalPages, Math.max(b.pagesRead, endP));
        const done = nextRead >= b.totalPages;
        return {
          ...b,
          pagesRead: nextRead,
          status: done ? 'completed' : 'reading',
          completedDate: done ? b.completedDate || sDate : b.completedDate,
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
    setSessionBook(null);
    setSNotes('');
  };

  const createCollection = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newColName.trim();
    if (!cleaned) return;
    const now = new Date().toISOString();
    onUpdate((prev) => ({
      ...prev,
      library: {
        ...prev.library,
        collections: [
          ...prev.library.collections,
          {id: genId('col'), name: cleaned.slice(0, 48), createdAt: now, updatedAt: now},
        ],
      },
    }));
    setNewColName('');
  };

  const renderBookCard = (b: ReadingBook, showAudioAction = false) => {
    const pct = showAudioAction ? computeBookListenPct(b) : computeBookProgressPct(b);
    return (
      <div
        key={b.id}
        className="rounded-2xl bg-white/80 dark:bg-[var(--lg-surface-chrome-scrolled)] border border-slate-200/80 dark:border-white/[0.08] p-3.5 flex gap-3 hover:border-slate-300 dark:hover:border-white/20 transition-colors"
      >
        <button
          type="button"
          onClick={() => setDetailBookId(b.id)}
          className="flex gap-3 min-w-0 flex-1 text-left"
        >
          <BookCover book={b} size="sm" />
          <div className="min-w-0 flex-1 flex flex-col justify-between py-0.5">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{b.title}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {b.author || '—'} · {formatLabel(b.format, lang)}
              </p>
            </div>
            <div className="space-y-1">
              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div
                  className={`h-full rounded-full ${showAudioAction ? 'bg-emerald-500' : 'bg-emerald-500'}`}
                  style={{width: `${pct}%`}}
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {showAudioAction
                  ? `${formatDurationClock(b.listeningPosition?.seconds ?? 0)} · ${pct}%`
                  : `${b.pagesRead}/${b.totalPages} ${lang === 'uz' ? 'bet' : 'p'} · ${pct}%`}
              </p>
            </div>
          </div>
        </button>
        <div className="flex flex-col items-end justify-between shrink-0">
          <button
            type="button"
            onClick={() => handleToggleFavorite(b.id)}
            aria-label="Favorite"
            className={`p-1.5 rounded-lg ${b.favorite ? 'text-rose-500' : 'text-slate-400 hover:text-rose-400'}`}
          >
            <Heart className={`w-4 h-4 ${b.favorite ? 'fill-current' : ''}`} />
          </button>
          {showAudioAction && (b.audioFileId || b.audioUrl) ? (
            <button
              type="button"
              onClick={() => handleOpenAudio(b)}
              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-medium"
            >
              {lang === 'uz' ? 'Tinglash' : 'Listen'}
            </button>
          ) : b.importedFileId ? (
            <button
              type="button"
              onClick={() => handleOpenReader(b)}
              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-medium"
            >
              {lang === 'uz' ? 'Oʻqish' : 'Read'}
            </button>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <div className={`space-y-5 max-w-6xl mx-auto ${audioBook ? 'pb-28' : 'pb-6'}`}>
      {/* Hero Header */}
      <GlassVisualHero
        asset="library"
        lang={lang}
        eyebrow={
          lang === 'uz'
            ? 'Raqamli kutubxona · Elektron va audiokitoblar'
            : 'Digital library · Ebooks & audiobooks'
        }
        title={lang === 'uz' ? 'Kutubxona' : 'Books & Audio'}
        actions={
          <>
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="min-h-[42px] px-4 rounded-xl bg-[var(--lg-accent)] hover:opacity-95 text-[var(--lg-accent-contrast)] text-xs font-semibold flex items-center gap-2 transition-opacity cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              {lang === 'uz' ? 'EPUB / PDF / Audio import' : 'Import File'}
            </button>
            <button
              type="button"
              onClick={openNewBook}
              className="min-h-[42px] px-4 rounded-xl bg-white/[0.12] hover:bg-white/[0.2] backdrop-blur-md border border-white/[0.18] text-[#F5F7F5] text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {lang === 'uz' ? 'Kitob qoʻshish' : 'Add Book'}
            </button>
          </>
        }
        footer={
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 pt-1 no-scrollbar">
            {(
              [
                {k: 'home', uz: 'Bosh sahifa', en: 'Home', icon: Home},
                {k: 'library', uz: `Kutubxona (${activeBooks.length})`, en: `Library (${activeBooks.length})`, icon: Library},
                {k: 'notes', uz: `Qaydlar (${state.library.bookNotes.length + state.library.bookmarks.length})`, en: `Notes (${state.library.bookNotes.length + state.library.bookmarks.length})`, icon: StickyNote},
                {k: 'stats', uz: 'Statistika', en: 'Stats', icon: BarChart3},
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.k}
                  type="button"
                  onClick={() => setTab(item.k)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    tab === item.k
                      ? 'bg-[#F5F7F5] text-[#080B0A] shadow-sm'
                      : 'bg-white/[0.1] backdrop-blur-md text-[#DCE5DF] hover:bg-white/[0.18] border border-white/[0.1]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {lang === 'uz' ? item.uz : item.en}
                </button>
              );
            })}
          </div>
        }
      />

      {/* TAB: HOME */}
      {tab === 'home' && (
        <div className="space-y-6">
          {/* Compact Daily Goal & Stats Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Card className="p-4">
              <p className="text-xs text-slate-500">{lang === 'uz' ? 'Bugungi sahifalar' : 'Today pages'}</p>
              <p className="text-xl font-bold tabular-nums mt-1">
                {stats.todayPages} / {state.readingGoals.dailyPagesGoal}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">{lang === 'uz' ? 'Bugungi vaqt' : 'Today time'}</p>
              <p className="text-xl font-bold tabular-nums mt-1">
                {stats.todayMinutes} / {state.readingGoals.dailyMinutesGoal ?? 30} {lang === 'uz' ? 'daq' : 'm'}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">{lang === 'uz' ? 'Faol kitoblar' : 'In library'}</p>
              <p className="text-xl font-bold tabular-nums mt-1">{stats.totalActiveBooks}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">{lang === 'uz' ? 'Mutolaa seriyasi' : 'Streak'}</p>
              <p className="text-xl font-bold tabular-nums mt-1">
                {stats.streakDays} {lang === 'uz' ? 'kun' : 'd'}
              </p>
            </Card>
          </div>

          {activeBooks.length === 0 ? (
            <Card className="p-8 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 dark:bg-white/5 flex items-center justify-center text-slate-400">
                <BookOpen className="w-7 h-7" />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {lang === 'uz' ? 'Shaxsiy kutubxonangiz tayyor' : 'Your personal library is ready'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {lang === 'uz'
                    ? 'Bu ilovada soxta yoki mualliflik huquqi cheklangan kitoblar joylashtirilmagan. Oʻzingizning EPUB, PDF yoki audio fayllaringizni import qiling yoki kitobni qoʻlda qoʻshing.'
                    : 'No fictional or copyrighted books are preloaded. Import your own EPUB, PDF, or audio files from storage, or add a book entry manually.'}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2.5 pt-1">
                <button type="button" onClick={() => setImportOpen(true)} className={primaryBtnCls}>
                  <Upload className="w-4 h-4" />
                  {lang === 'uz' ? 'EPUB / PDF / Audio import' : 'Import EPUB / PDF / Audio'}
                </button>
                <button type="button" onClick={openNewBook} className={secondaryBtnCls}>
                  <Plus className="w-4 h-4" />
                  {lang === 'uz' ? 'Qoʻlda qoʻshish' : 'Add manually'}
                </button>
              </div>
            </Card>
          ) : (
            <>
              {continueReading.length > 0 && (
                <section className="space-y-3">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-emerald-500" />
                    {lang === 'uz' ? 'Oʻqishni davom ettirish' : 'Continue Reading'}
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {continueReading.map((b) => renderBookCard(b, false))}
                  </div>
                </section>
              )}

              {continueListening.length > 0 && (
                <section className="space-y-3">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Headphones className="w-4 h-4 text-emerald-500" />
                    {lang === 'uz' ? 'Tinglashni davom ettirish' : 'Continue Listening'}
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {continueListening.map((b) => renderBookCard(b, true))}
                  </div>
                </section>
              )}

              {/* Recommendations (strictly derived from user interests & history) */}
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[var(--lg-accent-text)]" />
                    {lang === 'uz' ? 'Sizga tavsiyalar' : 'Recommended for You'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowRecSettings((v) => !v)}
                    className="text-xs font-medium text-emerald-500 hover:underline"
                  >
                    {lang === 'uz' ? 'Sozlash' : 'Preferences'}
                  </button>
                </div>

                {showRecSettings && (
                  <Card className="p-4 space-y-3 text-xs">
                    <label className="flex items-center justify-between">
                      <span className="font-medium">
                        {lang === 'uz' ? 'Shaxsiy tavsiyalarni yoqish' : 'Enable personalized recommendations'}
                      </span>
                      <input
                        type="checkbox"
                        checked={state.library.recommendationPrefs.enabled}
                        onChange={(e) =>
                          onUpdate((prev) => ({
                            ...prev,
                            library: {
                              ...prev.library,
                              recommendationPrefs: {
                                ...prev.library.recommendationPrefs,
                                enabled: e.target.checked,
                              },
                            },
                          }))
                        }
                        className="rounded"
                      />
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {BOOK_CATEGORIES.map((c) => {
                        const active = state.library.recommendationPrefs.interests.includes(c.key);
                        return (
                          <button
                            key={c.key}
                            type="button"
                            onClick={() =>
                              onUpdate((prev) => {
                                const curr = prev.library.recommendationPrefs.interests;
                                const next = curr.includes(c.key)
                                  ? curr.filter((x) => x !== c.key)
                                  : [...curr, c.key];
                                return {
                                  ...prev,
                                  library: {
                                    ...prev.library,
                                    recommendationPrefs: {...prev.library.recommendationPrefs, interests: next},
                                  },
                                };
                              })
                            }
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium ${
                              active ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {lang === 'uz' ? c.uz : c.en}
                          </button>
                        );
                      })}
                    </div>
                  </Card>
                )}

                {state.library.recommendationPrefs.enabled && recs.books.length > 0 ? (
                  <>
                    <p className="text-[11px] text-slate-500">
                      {lang === 'uz' ? recs.reasonUz : recs.reasonEn}
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {recs.books.map((b) => renderBookCard(b, false))}
                    </div>
                  </>
                ) : (
                  !state.library.recommendationPrefs.enabled && (
                    <p className="text-xs text-slate-500">
                      {lang === 'uz' ? 'Shaxsiy tavsiyalar oʻchirilgan.' : 'Personalized recommendations are disabled.'}
                    </p>
                  )
                )}
              </section>

              {favorites.length > 0 && (
                <section className="space-y-3">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Heart className="w-4 h-4 text-rose-500" />
                    {lang === 'uz' ? 'Sevimli kitoblar' : 'Favorites'}
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {favorites.map((b) => renderBookCard(b, false))}
                  </div>
                </section>
              )}

              {mostOpened.length > 0 && (
                <section className="space-y-3">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    {lang === 'uz' ? 'Eng koʻp ochilganlar' : 'Most Opened'}
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {mostOpened.map((b) => renderBookCard(b, false))}
                  </div>
                </section>
              )}

              <section className="space-y-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'uz' ? 'Oxirgi qoʻshilganlar' : 'Recently Added'}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {recentlyAdded.map((b) => renderBookCard(b, false))}
                </div>
              </section>
            </>
          )}

          {/* Categories Explorer */}
          <section className="space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'uz' ? 'Toifalar' : 'Categories'}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {BOOK_CATEGORIES.map((c) => {
                const count = activeBooks.filter((b) => (b.categoryKey ?? 'other') === c.key).length;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => {
                      setCatFilter(c.key);
                      setTab('library');
                    }}
                    className="text-left p-3.5 rounded-2xl bg-white/80 dark:bg-[var(--lg-surface-chrome-scrolled)] border border-slate-200/80 dark:border-white/[0.08] hover:border-emerald-400/50 transition-colors"
                  >
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {lang === 'uz' ? c.uz : c.en}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                      {count} {lang === 'uz' ? 'kitob' : 'books'}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB: LIBRARY & CATALOG */}
      {tab === 'library' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === 'uz' ? 'Kitob, muallif yoki tavsif qidirish…' : 'Search title, author, description…'}
                className={`${inputCls} pl-8`}
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value as 'all' | BookCategoryKey)}
              className={`${inputCls} w-auto`}
            >
              <option value="all">{lang === 'uz' ? 'Barcha toifalar' : 'All categories'}</option>
              {BOOK_CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {lang === 'uz' ? c.uz : c.en}
                </option>
              ))}
            </select>
            <select
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value as typeof formatFilter)}
              className={`${inputCls} w-auto`}
            >
              <option value="all">{lang === 'uz' ? 'Barcha formatlar' : 'All formats'}</option>
              <option value="ebook">EPUB / PDF</option>
              <option value="audio">{lang === 'uz' ? 'Audiokitob' : 'Audiobook'}</option>
              <option value="physical">{lang === 'uz' ? 'Bosma / Qayd' : 'Print / Tracked'}</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className={`${inputCls} w-auto`}
            >
              <option value="updated">{lang === 'uz' ? 'Oxirgi yangilangan' : 'Recently updated'}</option>
              <option value="title">{lang === 'uz' ? 'Nomi boʻyicha' : 'Title A–Z'}</option>
              <option value="author">{lang === 'uz' ? 'Muallif boʻyicha' : 'Author A–Z'}</option>
              <option value="progress">{lang === 'uz' ? 'Progress boʻyicha' : 'Progress'}</option>
            </select>
          </div>

          {/* Shelf Filter Buttons */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {(
              [
                {k: 'all', uz: 'Barchasi', en: 'All'},
                {k: 'reading', uz: 'Oʻqilmoqda', en: 'Reading'},
                {k: 'listening', uz: 'Tinglanmoqda', en: 'Audio'},
                {k: 'completed', uz: 'Tugatilgan', en: 'Completed'},
                {k: 'want_to_read', uz: 'Rejada', en: 'Want to Read'},
                {k: 'favorites', uz: 'Sevimli', en: 'Favorites'},
              ] as const
            ).map((s) => (
              <button
                key={s.k}
                type="button"
                onClick={() => setShelfFilter(s.k)}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  shelfFilter === s.k
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-white dark:bg-[var(--lg-surface-base)] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                }`}
              >
                {lang === 'uz' ? s.uz : s.en}
              </button>
            ))}
          </div>

          {/* Custom Collections */}
          <Card className="p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setCollectionFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
                    collectionFilter === 'all' ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {lang === 'uz' ? 'Barcha toʻplamlar' : 'All collections'}
                </button>
                {state.library.collections.map((col) =>
                  renamingColId === col.id ? (
                    <span key={col.id} className="inline-flex items-center gap-1">
                      <input
                        type="text"
                        value={renamingColText}
                        onChange={(e) => setRenamingColText(e.target.value)}
                        className="px-2 py-1 rounded-lg border border-emerald-400 bg-white dark:bg-black/30 text-xs w-32"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (renamingColText.trim()) {
                            onUpdate((prev) => ({
                              ...prev,
                              library: {
                                ...prev.library,
                                collections: prev.library.collections.map((x) =>
                                  x.id === col.id ? {...x, name: renamingColText.trim(), updatedAt: new Date().toISOString()} : x,
                                ),
                              },
                            }));
                          }
                          setRenamingColId(null);
                        }}
                        aria-label={t.save}
                        className="p-1 text-emerald-500"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => setRenamingColId(null)} aria-label={t.cancel} className="p-1 text-slate-400">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ) : (
                    <span key={col.id} className="inline-flex items-center rounded-lg overflow-hidden border border-slate-200 dark:border-white/10">
                      <button
                        type="button"
                        onClick={() => setCollectionFilter(col.id)}
                        className={`px-2.5 py-1 text-xs font-medium ${
                          collectionFilter === col.id ? 'bg-emerald-600 text-white' : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {col.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingColId(col.id);
                          setRenamingColText(col.name);
                        }}
                        aria-label={lang === 'uz' ? `${col.name} toʻplamini qayta nomlash` : `Rename collection ${col.name}`}
                        className="px-1.5 py-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteColId(col.id)}
                        aria-label={lang === 'uz' ? `${col.name} toʻplamini oʻchirish` : `Delete collection ${col.name}`}
                        className="px-1.5 py-1 text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </span>
                  ),
                )}
              </div>
              <form onSubmit={createCollection} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  placeholder={lang === 'uz' ? 'Yangi toʻplam…' : 'New collection…'}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-xs w-36 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!newColName.trim()}
                  aria-label={lang === 'uz' ? 'Toʻplam yaratish' : 'Create collection'}
                  className="p-1.5 rounded-lg bg-emerald-600 text-white disabled:opacity-40 cursor-pointer"
                >
                  <FolderPlus className="w-4 h-4" />
                </button>
              </form>
            </div>
          </Card>

          {filteredLibrary.length === 0 ? (
            <Card>
              <EmptyState
                illustration="books"
                title={lang === 'uz' ? 'Bu filtrda kitob topilmadi' : 'No matching books'}
                description={lang === 'uz' ? 'Filtrlarni tozalang yoki yangi kitob qoʻshing.' : 'Adjust filters or import a book.'}
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredLibrary.map((b) => renderBookCard(b, shelfFilter === 'listening'))}
            </div>
          )}
        </div>
      )}

      {/* TAB: NOTES & BOOKMARKS */}
      {tab === 'notes' && (
        <BooksNotesPanel
          state={state}
          onAddNote={handleAddBookNote}
          onDeleteNote={(id) =>
            onUpdate((prev) => ({
              ...prev,
              library: {...prev.library, bookNotes: prev.library.bookNotes.filter((n) => n.id !== id)},
            }))
          }
          onDeleteBookmark={(id) =>
            onUpdate((prev) => ({
              ...prev,
              library: {...prev.library, bookmarks: prev.library.bookmarks.filter((bm) => bm.id !== id)},
            }))
          }
          onOpenBookmark={(bm) => {
            const bk = state.books.find((b) => b.id === bm.bookId);
            if (!bk) return;
            if (bm.kind === 'listening') handleOpenAudio(bk);
            else if (bk.importedFileId) handleOpenReader(bk);
            else setDetailBookId(bk.id);
          }}
          onNavigate={onNavigate}
        />
      )}

      {/* TAB: STATS & GOALS */}
      {tab === 'stats' && (
        <BooksStatsPanel state={state} stats={stats} onSaveGoals={handleSaveGoals} />
      )}

      {/* Overlays & Sheets */}
      <BookImportSheet
        open={importOpen}
        onClose={() => setImportOpen(false)}
        lang={lang}
        onImported={(book) => {
          onUpdate((prev) => ({...prev, books: [book, ...prev.books]}));
        }}
      />

      <BookDetailSheet
        book={detailBook}
        state={state}
        onClose={() => setDetailBookId(null)}
        onOpenReader={handleOpenReader}
        onOpenAudio={handleOpenAudio}
        onOpenAI={(bk) => {
          setDetailBookId(null);
          setAiBookId(bk.id);
        }}
        onEdit={openEditBook}
        onToggleFavorite={handleToggleFavorite}
        onChangeStatus={handleChangeStatus}
        onToggleCollection={(bookId, colId) =>
          onUpdate((prev) => ({
            ...prev,
            books: prev.books.map((b) => {
              if (b.id !== bookId) return b;
              const curr = b.collections ?? [];
              const next = curr.includes(colId) ? curr.filter((x) => x !== colId) : [...curr, colId];
              return {...b, collections: next};
            }),
          }))
        }
        onLogSession={(bk) => {
          setDetailBookId(null);
          setSessionBook(bk);
          setSStart(String(bk.pagesRead));
          setSEnd(String(Math.min(bk.totalPages, bk.pagesRead + 20)));
        }}
        onAttachAudio={(bookId, fileId, fileName) =>
          onUpdate((prev) => ({
            ...prev,
            books: prev.books.map((b) =>
              b.id === bookId
                ? {
                    ...b,
                    audioFileId: fileId,
                    hasAudio: true,
                    format: b.importedFileId ? 'ebook_audio' : 'audiobook',
                    notes: b.notes || fileName,
                    updatedAt: new Date().toISOString(),
                  }
                : b,
            ),
          }))
        }
        onRemoveFromLibrary={handleRemoveFromLibrary}
        onDeleteForever={handleDeleteForever}
        onToggleChapterSync={(bookId, mapped) =>
          onUpdate((prev) => ({
            ...prev,
            books: prev.books.map((b) => (b.id === bookId ? {...b, chapterSyncMapped: mapped} : b)),
          }))
        }
      />

      {readerBook && (
        <EbookReaderModal
          book={readerBook}
          state={state}
          onUpdate={onUpdate}
          onClose={handleReaderClose}
          onSavePosition={handleSaveReadingPos}
          onAddBookmark={handleAddBookmark}
          onAddHighlight={handleAddHighlight}
          onAddNote={handleAddBookNote}
          onUpdatePrefs={handleUpdateReaderPrefs}
        />
      )}

      {audioBook && (
        <AudioPlayerDock
          book={audioBook}
          lang={lang}
          expanded={audioExpanded}
          onToggleExpand={() => setAudioExpanded((v) => !v)}
          onClose={() => {
            setAudioBookId(null);
            setAudioExpanded(false);
          }}
          onToggleFavorite={handleToggleFavorite}
          onSavePosition={handleSaveListeningPos}
          onAddBookmark={(bookId, posSec, label, chIdx) =>
            handleAddBookmark({
              id: genId('bm'),
              bookId,
              kind: 'listening',
              label,
              chapterIndex: chIdx,
              positionSec: posSec,
              createdAt: new Date().toISOString(),
            })
          }
        />
      )}

      {aiBook && (
        <LibraryAIModal
          open={Boolean(aiBook)}
          onClose={() => setAiBookId(null)}
          book={aiBook}
          state={state}
          onUpdate={onUpdate}
          initialExcerpt={aiBook.importantIdeas || aiBook.notes || ''}
        />
      )}

      {/* Add / Edit Book Sheet */}
      <Sheet open={bookSheet} title={editingBook ? t.edit : lang === 'uz' ? 'Yangi kitob qoʻshish' : 'Add Book'} onClose={() => setBookSheet(false)}>
        <form onSubmit={saveBook} className="space-y-3">
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Kitob nomi' : 'Title'} *</label>
            <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Muallif' : 'Author'}</label>
              <input className={inputCls} value={author} onChange={(e) => setAuthor(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Toifa' : 'Category'}</label>
              <select className={inputCls} value={categoryKey} onChange={(e) => setCategoryKey(e.target.value as BookCategoryKey)}>
                {BOOK_CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {lang === 'uz' ? c.uz : c.en}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Tavsif' : 'Description'}</label>
            <textarea className={`${inputCls} min-h-[58px]`} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Format' : 'Format'}</label>
              <select className={inputCls} value={format} onChange={(e) => setFormat(e.target.value as BookFormat)}>
                <option value="physical">{lang === 'uz' ? 'Bosma' : 'Print'}</option>
                <option value="epub">EPUB</option>
                <option value="pdf">PDF</option>
                <option value="audiobook">{lang === 'uz' ? 'Audio' : 'Audio'}</option>
                <option value="ebook_audio">{lang === 'uz' ? 'Ikkalasi' : 'Both'}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Til' : 'Lang'}</label>
              <input className={inputCls} value={bookLang} onChange={(e) => setBookLang(e.target.value)} placeholder="uz / en / ar" />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Yil' : 'Year'}</label>
              <input className={inputCls} value={pubYear} onChange={(e) => setPubYear(e.target.value)} placeholder="2024" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Nashriyot' : 'Publisher'}</label>
              <input className={inputCls} value={publisher} onChange={(e) => setPublisher(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>ISBN</label>
              <input className={inputCls} value={isbn} onChange={(e) => setIsbn(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Jami bet' : 'Total pages'}</label>
              <input type="number" min={1} className={inputCls} value={totalPages} onChange={(e) => setTotalPages(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Oʻqilgan' : 'Read'}</label>
              <input type="number" min={0} className={inputCls} value={pagesRead} onChange={(e) => setPagesRead(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Baho' : 'Rating'}</label>
              <select className={inputCls} value={rating} onChange={(e) => setRating(e.target.value)}>
                <option value="0">—</option>
                {[1, 2, 3, 4, 5].map((r) => (
                  <option key={r} value={String(r)}>
                    {r} ★
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Holat' : 'Status'}</label>
            <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as BookStatus)}>
              {BOOK_STATUS_META.map((st) => (
                <option key={st.id} value={st.id}>
                  {lang === 'uz' ? st.uz : st.en}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Ruxsat etilgan audio havola (ixtiyoriy, https://)' : 'Authorized audio URL (optional)'}</label>
            <input type="url" className={inputCls} value={audioUrl} onChange={(e) => setAudioUrl(e.target.value)} placeholder="https://..." />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Muqova rasmi' : 'Cover image'}</label>
            <label className={`${secondaryBtnCls} w-full cursor-pointer`}>
              <Upload className="w-4 h-4" />
              {coverDataUrl ? (lang === 'uz' ? 'Yuklandi (almashtirish)' : 'Added (replace)') : lang === 'uz' ? 'Rasm tanlash' : 'Upload cover'}
              <input type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} />
            </label>
          </div>
          <div>
            <label className={labelCls}>{t.notes}</label>
            <textarea className={`${inputCls} min-h-[56px]`} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setBookSheet(false)} className={secondaryBtnCls}>{t.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.save}</button>
          </div>
        </form>
      </Sheet>

      {/* Log Reading Session Sheet */}
      <Sheet open={Boolean(sessionBook)} title={lang === 'uz' ? 'Oʻqish sessiyasi' : 'Log Reading Session'} onClose={() => setSessionBook(null)}>
        <form onSubmit={logSession} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Sana' : 'Date'}</label><input type="date" className={inputCls} value={sDate} onChange={(e) => setSDate(e.target.value)} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Davomiyligi (daq)' : 'Duration (min)'}</label><input type="number" min={1} className={inputCls} value={sDuration} onChange={(e) => setSDuration(e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Bosh bet' : 'Start page'}</label><input type="number" min={0} className={inputCls} value={sStart} onChange={(e) => setSStart(e.target.value)} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Yakun bet' : 'End page'}</label><input type="number" min={0} className={inputCls} value={sEnd} onChange={(e) => setSEnd(e.target.value)} /></div>
          </div>
          <div><label className={labelCls}>{t.notes}</label><textarea className={`${inputCls} min-h-[60px]`} value={sNotes} onChange={(e) => setSNotes(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setSessionBook(null)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteColId)}
        title={lang === 'uz' ? 'Toʻplamni oʻchirish?' : 'Delete collection?'}
        description={
          lang === 'uz'
            ? 'Faqat toʻplam oʻchiriladi, kitoblar kutubxonada qoladi.'
            : 'Only the collection will be removed; books stay in your library.'
        }
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        destructive
        onCancel={() => setDeleteColId(null)}
        onConfirm={() => {
          if (deleteColId) {
            onUpdate((prev) => ({
              ...prev,
              library: {
                ...prev.library,
                collections: prev.library.collections.filter((c) => c.id !== deleteColId),
              },
              books: prev.books.map((b) => ({
                ...b,
                collections: (b.collections ?? []).filter((cid) => cid !== deleteColId),
              })),
            }));
            if (collectionFilter === deleteColId) setCollectionFilter('all');
          }
          setDeleteColId(null);
        }}
      />
    </div>
  );
};
