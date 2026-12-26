import {
  AppDataState,
  BookCategoryKey,
  BookFormat,
  BookStatus,
  BrainNote,
  ReadingBook,
} from '../types';
import {dateOffsetISO, genId, todayISO} from './utils';

export const BOOK_CATEGORIES: {key: BookCategoryKey; uz: string; en: string; gradient: string}[] = [
  {key: 'fiction', uz: 'Badiiy adabiyot', en: 'Fiction', gradient: 'from-[#15201B] via-[#101613] to-[#080B0A]'},
  {key: 'nonfiction', uz: 'Ilmiy-ommabop', en: 'Nonfiction', gradient: 'from-[#1B2520] via-[#151D19] to-[#080B0A]'},
  {key: 'history', uz: 'Tarix', en: 'History', gradient: 'from-[#242018] via-[#151D19] to-[#080B0A]'},
  {key: 'science', uz: 'Fan va texnologiya', en: 'Science', gradient: 'from-[#064E3B] via-[#101613] to-[#080B0A]'},
  {key: 'psychology', uz: 'Psixologiya', en: 'Psychology', gradient: 'from-[#1B2520] via-[#101613] to-[#080B0A]'},
  {key: 'philosophy', uz: 'Falsafa', en: 'Philosophy', gradient: 'from-[#151D19] via-[#101613] to-[#080B0A]'},
  {key: 'islamic', uz: 'Din va islomiy ilmlar', en: 'Religion & Islamic Studies', gradient: 'from-[#064E3B] via-[#151D19] to-[#080B0A]'},
  {key: 'education', uz: 'Taʼlim', en: 'Education', gradient: 'from-[#14231D] via-[#101613] to-[#080B0A]'},
  {key: 'personal_dev', uz: 'Shaxsiy rivojlanish', en: 'Personal Development', gradient: 'from-[#0F3328] via-[#101613] to-[#080B0A]'},
  {key: 'biography', uz: 'Biografiya', en: 'Biography', gradient: 'from-[#231F1E] via-[#151D19] to-[#080B0A]'},
  {key: 'literature', uz: 'Adabiyot', en: 'Literature', gradient: 'from-[#1F241D] via-[#101613] to-[#080B0A]'},
  {key: 'other', uz: 'Boshqa', en: 'Other', gradient: 'from-[#1B2520] via-[#101613] to-[#080B0A]'},
];

export const BOOK_STATUS_META: {id: BookStatus; uz: string; en: string}[] = [
  {id: 'want_to_read', uz: 'Oʻqimoqchiman', en: 'Want to Read'},
  {id: 'reading', uz: 'Oʻqiyapman', en: 'Currently Reading'},
  {id: 'paused', uz: 'Toʻxtatilgan', en: 'Paused'},
  {id: 'completed', uz: 'Tugatilgan', en: 'Completed'},
  {id: 'abandoned', uz: 'Tark etilgan', en: 'Abandoned'},
];

export function categoryLabel(key: BookCategoryKey | undefined, lang: 'uz' | 'en'): string {
  const found = BOOK_CATEGORIES.find((c) => c.key === key);
  return found ? (lang === 'uz' ? found.uz : found.en) : lang === 'uz' ? 'Boshqa' : 'Other';
}

export function categoryGradient(key: BookCategoryKey | undefined): string {
  return BOOK_CATEGORIES.find((c) => c.key === key)?.gradient ?? 'from-slate-800 via-slate-900 to-black';
}

export function formatLabel(fmt: BookFormat | undefined, lang: 'uz' | 'en'): string {
  switch (fmt) {
    case 'epub':
      return 'EPUB';
    case 'pdf':
      return 'PDF';
    case 'audiobook':
      return lang === 'uz' ? 'Audio' : 'Audio';
    case 'ebook_audio':
      return lang === 'uz' ? 'E-kitob + Audio' : 'Ebook + Audio';
    default:
      return lang === 'uz' ? 'Bosma / Qayd' : 'Print / Tracked';
  }
}

export function inferBookStatus(b: ReadingBook): BookStatus {
  if (b.status) return b.status;
  if (b.totalPages > 0 && b.pagesRead >= b.totalPages) return 'completed';
  if (b.pagesRead > 0) return 'reading';
  return 'want_to_read';
}

export function isBookInActiveLibrary(b: ReadingBook): boolean {
  return b.inLibrary !== false;
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatDurationClock(totalSec: number): string {
  if (!Number.isFinite(totalSec) || totalSec <= 0) return '0:00';
  const sec = Math.floor(totalSec);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function computeBookProgressPct(b: ReadingBook): number {
  if (b.readingPosition && Number.isFinite(b.readingPosition.percent) && b.readingPosition.percent > 0) {
    return Math.min(100, Math.round(b.readingPosition.percent));
  }
  if (b.totalPages > 0) {
    return Math.min(100, Math.round((b.pagesRead / b.totalPages) * 100));
  }
  return 0;
}

export function computeBookListenPct(b: ReadingBook): number {
  if (b.listeningPosition && Number.isFinite(b.listeningPosition.percent)) {
    return Math.min(100, Math.round(b.listeningPosition.percent));
  }
  return 0;
}

export function computeReadingStreak(state: AppDataState): number {
  const activeDates = new Set<string>();
  for (const rs of state.readingSessions) activeDates.add(rs.date);
  for (const ls of state.library.listeningSessions) activeDates.add(ls.date);
  if (activeDates.size === 0) return 0;

  const today = todayISO();
  let cursor = activeDates.has(today) ? today : dateOffsetISO(-1, today);
  let streak = 0;
  while (activeDates.has(cursor) && streak < 3650) {
    streak++;
    cursor = dateOffsetISO(-1, cursor);
  }
  return streak;
}

export interface LibraryStatsSummary {
  totalActiveBooks: number;
  completedCount: number;
  readingNowCount: number;
  listeningNowCount: number;
  favoritesCount: number;
  totalPagesRead: number;
  totalReadingMin: number;
  totalListeningMin: number;
  todayPages: number;
  todayMinutes: number;
  todaySessions: number;
  streakDays: number;
  weeklyDaysActive: number;
  dailyActivity7: {date: string; label: string; pages: number; readMin: number; listenMin: number}[];
  monthlyActivity6: {ym: string; label: string; pages: number; totalMin: number}[];
}

export function computeLibraryStats(state: AppDataState): LibraryStatsSummary {
  const today = todayISO();
  const activeBooks = state.books.filter(isBookInActiveLibrary);
  const completedCount =
    activeBooks.filter((b) => inferBookStatus(b) === 'completed').length +
    state.library.archivedBookHistory.filter((h) => h.status === 'completed').length;
  const readingNowCount = activeBooks.filter(
    (b) => inferBookStatus(b) === 'reading' && !b.audioFileId && !b.audioUrl ? true : inferBookStatus(b) === 'reading',
  ).length;
  const listeningNowCount = activeBooks.filter(
    (b) => (b.hasAudio || b.audioFileId || b.audioUrl) && (b.listeningPosition?.seconds ?? 0) > 0 && (b.listeningPosition?.percent ?? 0) < 100,
  ).length;
  const favoritesCount = activeBooks.filter((b) => b.favorite).length;

  const totalPagesRead =
    state.books.reduce((s, b) => s + (b.pagesRead || 0), 0) +
    state.library.archivedBookHistory.reduce((s, h) => s + (h.pagesRead || 0), 0);
  const totalReadingMin = state.readingSessions.reduce((s, rs) => s + rs.durationMin, 0);
  const totalListeningMin = Math.round(
    state.library.listeningSessions.reduce((s, ls) => s + ls.durationSec, 0) / 60,
  );

  const todayReadSessions = state.readingSessions.filter((rs) => rs.date === today);
  const todayListenSessions = state.library.listeningSessions.filter((ls) => ls.date === today);
  const todayPages = todayReadSessions.reduce((s, rs) => s + rs.pagesRead, 0);
  const todayMinutes =
    todayReadSessions.reduce((s, rs) => s + rs.durationMin, 0) +
    Math.round(todayListenSessions.reduce((s, ls) => s + ls.durationSec, 0) / 60);
  const todaySessions = todayReadSessions.length + todayListenSessions.length;

  // Last 7 days
  const dailyActivity7 = Array.from({length: 7}, (_, idx) => {
    const d = dateOffsetISO(idx - 6, today);
    const rs = state.readingSessions.filter((x) => x.date === d);
    const ls = state.library.listeningSessions.filter((x) => x.date === d);
    return {
      date: d,
      label: d.slice(5),
      pages: rs.reduce((s, x) => s + x.pagesRead, 0),
      readMin: rs.reduce((s, x) => s + x.durationMin, 0),
      listenMin: Math.round(ls.reduce((s, x) => s + x.durationSec, 0) / 60),
    };
  });
  const weeklyDaysActive = dailyActivity7.filter((d) => d.pages > 0 || d.readMin > 0 || d.listenMin > 0).length;

  // Last 6 months
  const now = new Date();
  const monthlyActivity6 = Array.from({length: 6}, (_, idx) => {
    const dt = new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1);
    const ym = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    const rs = state.readingSessions.filter((x) => x.date.startsWith(ym));
    const ls = state.library.listeningSessions.filter((x) => x.date.startsWith(ym));
    return {
      ym,
      label: ym.slice(5),
      pages: rs.reduce((s, x) => s + x.pagesRead, 0),
      totalMin:
        rs.reduce((s, x) => s + x.durationMin, 0) +
        Math.round(ls.reduce((s, x) => s + x.durationSec, 0) / 60),
    };
  });

  return {
    totalActiveBooks: activeBooks.length,
    completedCount,
    readingNowCount,
    listeningNowCount,
    favoritesCount,
    totalPagesRead,
    totalReadingMin,
    totalListeningMin,
    todayPages,
    todayMinutes,
    todaySessions,
    streakDays: computeReadingStreak(state),
    weeklyDaysActive,
    dailyActivity7,
    monthlyActivity6,
  };
}

/**
 * Computes transparent, strictly user-data-driven recommendations inside the user's own library
 * (unread/paused books matching user-selected interests or favorite categories).
 * Never fabricates external books, authors, or ratings.
 */
export function computeLibraryRecommendations(
  state: AppDataState,
): {books: ReadingBook[]; reasonUz: string; reasonEn: string} {
  if (!state.library.recommendationPrefs.enabled) {
    return {books: [], reasonUz: '', reasonEn: ''};
  }
  const active = state.books.filter(isBookInActiveLibrary);
  const candidates = active.filter((b) => inferBookStatus(b) === 'want_to_read' || inferBookStatus(b) === 'paused');
  if (candidates.length === 0) {
    return {books: [], reasonUz: '', reasonEn: ''};
  }

  const favCats = new Set<BookCategoryKey>(state.library.recommendationPrefs.interests);
  for (const b of active) {
    if ((b.favorite || inferBookStatus(b) === 'completed') && b.categoryKey) {
      favCats.add(b.categoryKey);
    }
  }

  const scored = candidates
    .map((b) => {
      let score = 0;
      if (b.categoryKey && favCats.has(b.categoryKey)) score += 3;
      if (b.favorite) score += 2;
      if (inferBookStatus(b) === 'paused') score += 1;
      if (b.hasEbook || b.importedFileId || b.audioFileId) score += 1;
      return {book: b, score};
    })
    .filter((x) => x.score > 0 || favCats.size === 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((x) => x.book);

  return {
    books: scored,
    reasonUz:
      favCats.size > 0
        ? 'Tanlangan qiziqishlaringiz, sevimli va tugatilgan kitob toifalaringiz asosida'
        : 'Kutubxonangizdagi hali tugatilmagan kitoblar asosida',
    reasonEn:
      favCats.size > 0
        ? 'Based on your selected interests, favorites, and completed categories'
        : 'Based on unread and paused books in your library',
  };
}

export function createBrainNoteFromBook(
  book: ReadingBook,
  kind: 'note' | 'quote',
  content: string,
  sourceRef: string | undefined,
  tags: string[],
): BrainNote {
  const now = new Date().toISOString();
  const prefix = kind === 'quote' ? `> ${content}\n\n` : `${content}\n\n`;
  const attribution = `— ${book.title}${book.author ? `, ${book.author}` : ''}${sourceRef ? ` (${sourceRef})` : ''}`;
  return {
    id: genId('note'),
    title: `${book.title.slice(0, 40)} · ${kind === 'quote' ? 'Iqtibos' : 'Qayd'}`,
    content: `${prefix}${attribution}`,
    type: 'book',
    category: 'Books',
    tags: Array.from(new Set(['kitob', kind === 'quote' ? 'iqtibos' : 'qayd', ...tags])).slice(0, 8),
    linkedNoteIds: [],
    linkedBookId: book.id,
    needsReview: false,
    createdAt: now,
    updatedAt: now,
  };
}
