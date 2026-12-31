import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Headphones,
  Heart,
  ListMusic,
  Moon,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  X,
} from 'lucide-react';
import {AudioChapter, BookListeningPosition, ReadingBook} from '../../types';
import {getLibraryFile} from '../../lib/libraryFiles';
import {formatDurationClock, isSafeHttpUrl} from '../../lib/libraryUtils';
import {registerMediaChannel, releaseAudioFocus, requestAudioFocus} from '../../lib/mediaCoordinator';
import {BookCover} from './BookCover';
import {GlassCollapsible, GlassPlayer} from '../glass';

interface AudioPlayerDockProps {
  book: ReadingBook;
  lang: 'uz' | 'en';
  expanded: boolean;
  onToggleExpand: () => void;
  onClose: () => void;
  onToggleFavorite: (bookId: string) => void;
  onSavePosition: (bookId: string, pos: BookListeningPosition, sessionDeltaSec?: number, chapterTitle?: string) => void;
  onAddBookmark: (bookId: string, positionSec: number, label: string, chapterIndex: number) => void;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 1.75, 2, 2.5];
const SLEEP_OPTIONS = [0, 5, 10, 15, 30, 45, 60];

export const AudioPlayerDock: React.FC<AudioPlayerDockProps> = ({
  book,
  lang,
  expanded,
  onToggleExpand,
  onClose,
  onToggleFavorite,
  onSavePosition,
  onAddBookmark,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const lastSavedAtRef = useRef<number>(0);
  const sessionStartRef = useRef<number | null>(null);
  const sessionStartSecRef = useRef<number>(0);

  const [audioSrc, setAudioSrc] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(book.listeningPosition?.seconds ?? 0);
  const [durationSec, setDurationSec] = useState(
    book.listeningPosition?.durationSec || book.audioDurationSec || 0,
  );
  const [rate, setRate] = useState(book.listeningPosition?.playbackRate || 1);
  const [chapterIdx, setChapterIdx] = useState(book.listeningPosition?.chapterIndex ?? 0);
  const [sleepMin, setSleepMin] = useState(0);
  const [sleepEndsAt, setSleepEndsAt] = useState<number | null>(null);
  const [showChapters, setShowChapters] = useState(false);
  const [bookmarkFeedback, setBookmarkFeedback] = useState<string | null>(null);

  const chapters: AudioChapter[] = book.audioChapters ?? [];
  const activeChapter = chapters[chapterIdx];

  // Flush listening session progress helper
  const flushSession = useCallback(
    (endSec: number, dur: number, force = false) => {
      const pct = dur > 0 ? Math.min(100, Math.round((endSec / dur) * 100)) : 0;
      const now = Date.now();
      let deltaSec = 0;
      if (sessionStartRef.current !== null) {
        const elapsedWall = Math.round((now - sessionStartRef.current) / 1000);
        if (elapsedWall >= 15 || force) {
          deltaSec = Math.min(elapsedWall, 3600);
          sessionStartRef.current = playing ? now : null;
        }
      }
      onSavePosition(
        book.id,
        {
          chapterIndex: chapterIdx,
          seconds: Math.max(0, Math.floor(endSec)),
          durationSec: Math.max(0, Math.floor(dur)),
          percent: pct,
          playbackRate: rate,
          updatedAt: new Date().toISOString(),
        },
        deltaSec >= 10 ? deltaSec : undefined,
        activeChapter?.title,
      );
      lastSavedAtRef.current = now;
    },
    [activeChapter?.title, book.id, chapterIdx, onSavePosition, playing, rate],
  );

  // Load local IndexedDB blob or authorized URL
  useEffect(() => {
    let cancelled = false;
    const loadSource = async () => {
      setLoading(true);
      setErrorMsg(null);
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }

      const fileId = activeChapter?.fileId || book.audioFileId;
      try {
        if (fileId) {
          const rec = await getLibraryFile(fileId);
          if (cancelled) return;
          if (!rec) {
            setErrorMsg(
              lang === 'uz'
                ? 'Mahalliy audio fayl qurilmada topilmadi.'
                : 'Local audio file not found on this device.',
            );
            setAudioSrc(null);
            setLoading(false);
            return;
          }
          const url = URL.createObjectURL(rec.blob);
          objectUrlRef.current = url;
          setAudioSrc(url);
        } else if (book.audioUrl && isSafeHttpUrl(book.audioUrl)) {
          setAudioSrc(book.audioUrl);
        } else {
          setErrorMsg(
            lang === 'uz'
              ? 'Ushbu kitob uchun audio fayl biriktirilmagan.'
              : 'No audio file or authorized URL attached to this book.',
          );
          setAudioSrc(null);
        }
      } catch {
        if (!cancelled) {
          setErrorMsg(
            lang === 'uz'
              ? 'Audio faylni ochishda xatolik yuz berdi.'
              : 'Could not open audio file.',
          );
          setAudioSrc(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void loadSource();
    return () => {
      cancelled = true;
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, [activeChapter?.fileId, book.audioFileId, book.audioUrl, lang]);

  // Configure MediaSession lock-screen & notification controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: activeChapter ? `${book.title} — ${activeChapter.title}` : book.title,
        artist: book.author || 'MY LIFE OS',
        album: lang === 'uz' ? 'Audiokitoblar' : 'Audiobooks',
        artwork: book.coverDataUrl ? [{src: book.coverDataUrl, sizes: '256x256'}] : [],
      });
      navigator.mediaSession.setActionHandler('play', () => void audioRef.current?.play());
      navigator.mediaSession.setActionHandler('pause', () => audioRef.current?.pause());
      navigator.mediaSession.setActionHandler('seekbackward', () => {
        if (audioRef.current) audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 15);
      });
      navigator.mediaSession.setActionHandler('seekforward', () => {
        if (audioRef.current) {
          audioRef.current.currentTime = Math.min(
            audioRef.current.duration || 0,
            audioRef.current.currentTime + 30,
          );
        }
      });
    } catch {
      // Browser may restrict MediaSession
    }
    return () => {
      if ('mediaSession' in navigator) {
        try {
          navigator.mediaSession.setActionHandler('play', null);
          navigator.mediaSession.setActionHandler('pause', null);
          navigator.mediaSession.setActionHandler('seekbackward', null);
          navigator.mediaSession.setActionHandler('seekforward', null);
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, [activeChapter, book.author, book.coverDataUrl, book.title, lang]);

  // Sleep timer tick
  useEffect(() => {
    if (!sleepEndsAt) return;
    const id = window.setInterval(() => {
      if (Date.now() >= sleepEndsAt) {
        audioRef.current?.pause();
        setSleepEndsAt(null);
        setSleepMin(0);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [sleepEndsAt]);

  // Apply playbackRate
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  }, [rate, audioSrc]);

  // Register audiobook player with shared audio focus coordinator
  useEffect(() => {
    return registerMediaChannel('audiobook', () => {
      audioRef.current?.pause();
    });
  }, []);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el || !audioSrc) return;
    if (el.paused) {
      void el.play().catch(() => {
        setErrorMsg(
          lang === 'uz'
            ? 'Brauzer audioni ishga tushirishga ruxsat bermadi.'
            : 'Playback blocked by browser.',
        );
      });
    } else {
      el.pause();
    }
  };

  const skip = (delta: number) => {
    const el = audioRef.current;
    if (!el) return;
    const next = Math.max(0, Math.min(el.duration || durationSec, el.currentTime + delta));
    el.currentTime = next;
    setCurrentSec(next);
    flushSession(next, el.duration || durationSec, true);
  };

  const handleSeek = (val: number) => {
    const el = audioRef.current;
    setCurrentSec(val);
    if (el) el.currentTime = val;
  };

  const selectSleep = (mins: number) => {
    setSleepMin(mins);
    setSleepEndsAt(mins > 0 ? Date.now() + mins * 60_000 : null);
  };

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(rate);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    setRate(next);
    flushSession(currentSec, durationSec, false);
  };

  const handleBookmarkNow = () => {
    const label = activeChapter
      ? `${activeChapter.title} · ${formatDurationClock(currentSec)}`
      : formatDurationClock(currentSec);
    onAddBookmark(book.id, Math.floor(currentSec), label, chapterIdx);
    setBookmarkFeedback(lang === 'uz' ? 'Saqlandi' : 'Saved');
    setTimeout(() => setBookmarkFeedback(null), 1500);
  };

  const jumpToChapter = (idx: number) => {
    const ch = chapters[idx];
    if (!ch) return;
    setChapterIdx(idx);
    if (!ch.fileId && audioRef.current) {
      audioRef.current.currentTime = ch.startSec;
      setCurrentSec(ch.startSec);
    }
    setShowChapters(false);
  };

  const pct = durationSec > 0 ? Math.min(100, (currentSec / durationSec) * 100) : 0;

  return (
    <div
      className={`fixed transition-all duration-250 ease-[var(--lg-ease)] ${
        expanded
          ? 'inset-0 z-[65] glass-elevated rounded-none flex flex-col px-5 pt-[calc(var(--os-safe-top)+1.25rem)] pb-[calc(var(--os-safe-bottom)+1.25rem)] animate-sheet-up'
          : 'bottom-[calc(var(--os-dock-bottom)+var(--os-fab-size)+var(--os-chrome-gap))] left-3 right-3 lg:bottom-[calc(var(--os-desktop-dock-bottom)+var(--os-fab-size)+var(--os-chrome-gap))] lg:left-auto lg:right-6 lg:w-[420px] z-[38] animate-sheet-up'
      }`}
    >
      {/* Hidden/persistent audio engine */}
      {audioSrc && (
        <audio
          ref={audioRef}
          src={audioSrc}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const el = e.currentTarget;
            if (Number.isFinite(el.duration) && el.duration > 0) {
              setDurationSec(el.duration);
              const resumeAt = book.listeningPosition?.seconds ?? 0;
              if (resumeAt > 0 && resumeAt < el.duration - 2 && !activeChapter?.fileId) {
                el.currentTime = resumeAt;
                setCurrentSec(resumeAt);
              }
            }
            el.playbackRate = rate;
          }}
          onPlay={() => {
            requestAudioFocus('audiobook');
            setPlaying(true);
            sessionStartRef.current = Date.now();
            sessionStartSecRef.current = audioRef.current?.currentTime ?? 0;
          }}
          onPause={() => {
            releaseAudioFocus('audiobook');
            setPlaying(false);
            if (audioRef.current) {
              flushSession(audioRef.current.currentTime, audioRef.current.duration || durationSec, true);
            }
          }}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            setCurrentSec(el.currentTime);
            if (Date.now() - lastSavedAtRef.current > 10_000) {
              flushSession(el.currentTime, el.duration || durationSec, false);
            }
          }}
          onEnded={() => {
            releaseAudioFocus('audiobook');
            setPlaying(false);
            if (chapterIdx + 1 < chapters.length) {
              jumpToChapter(chapterIdx + 1);
            } else {
              flushSession(durationSec, durationSec, true);
            }
          }}
          onError={() => {
            setErrorMsg(
              lang === 'uz'
                ? 'Audio format qoʻllab-quvvatlanmadi yoki fayl shikastlangan.'
                : 'Audio format unsupported or file corrupted.',
            );
            setPlaying(false);
          }}
        />
      )}

      {!expanded ? (
        /* Compact Floating GlassPlayer Dock */
        <GlassPlayer progress={pct} max={100} variant="dock">
          <div className="flex items-center gap-3 px-3.5 py-2.5">
            <button
              type="button"
              onClick={onToggleExpand}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
            >
              <BookCover book={book} size="xs" className="w-9 h-12" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[var(--lg-text)] truncate">{book.title}</p>
                <p className="text-[11px] text-[var(--lg-text-secondary)] truncate tabular-nums">
                  {activeChapter?.title || book.author || (lang === 'uz' ? 'Audiokitob' : 'Audiobook')} ·{' '}
                  {formatDurationClock(currentSec)} / {formatDurationClock(durationSec)}
                </p>
              </div>
            </button>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={togglePlay}
                disabled={loading || !audioSrc}
                aria-label={playing ? (lang === 'uz' ? 'Toʻxtatish' : 'Pause') : lang === 'uz' ? 'Ijro etish' : 'Play'}
                className="w-10 h-10 rounded-full glass-btn-primary flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
              </button>
              <button
                type="button"
                onClick={onToggleExpand}
                aria-label={lang === 'uz' ? 'Pleyerni kengaytirish' : 'Expand player'}
                className="p-2 rounded-xl text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)] hover:bg-[var(--lg-surface-subtle)] transition-colors cursor-pointer"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  flushSession(currentSec, durationSec, true);
                  onClose();
                }}
                aria-label={lang === 'uz' ? 'Pleyerni yopish' : 'Close player'}
                className="p-2 rounded-xl text-[var(--lg-text-secondary)] hover:text-[var(--lg-danger)] hover:bg-[var(--lg-danger-soft)] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </GlassPlayer>
      ) : (
        /* Expanded Full Glass Audiobook Player */
        <div className="max-w-lg w-full mx-auto flex-1 flex flex-col justify-between min-h-0">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onToggleExpand}
              aria-label={lang === 'uz' ? 'Yigʻish' : 'Collapse'}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)] hover:bg-[var(--lg-surface-subtle)] transition-colors cursor-pointer"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--lg-text-secondary)]">
              <Headphones className="w-3.5 h-3.5 text-[var(--lg-accent)]" />
              <span>{lang === 'uz' ? 'Audiokitob pleyeri' : 'Audiobook Player'}</span>
            </div>
            <button
              type="button"
              onClick={() => onToggleFavorite(book.id)}
              aria-label={lang === 'uz' ? 'Sevimli' : 'Favorite'}
              className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-[var(--lg-surface-subtle)] transition-transform active:scale-90 cursor-pointer ${
                book.favorite ? 'text-rose-500' : 'text-[var(--lg-text-secondary)]'
              }`}
            >
              <Heart className={`w-5 h-5 ${book.favorite ? 'fill-current animate-pop-in' : ''}`} />
            </button>
          </div>

          <div className="flex flex-col items-center text-center space-y-5 my-auto py-4">
            <BookCover book={book} size="lg" className="w-44 h-60 shadow-2xl" />
            <div className="space-y-1 max-w-sm">
              <h2 className="text-xl font-bold text-[var(--lg-text)] leading-snug">{book.title}</h2>
              <p className="text-sm text-[var(--lg-text-secondary)]">
                {book.author || (lang === 'uz' ? 'Muallif koʻrsatilmagan' : 'Author not specified')}
              </p>
              {activeChapter && (
                <p className="text-xs text-[var(--lg-accent)] font-medium pt-1">{activeChapter.title}</p>
              )}
            </div>

            {errorMsg && (
              <div className="w-full rounded-2xl bg-[var(--lg-danger-soft)] border border-red-500/30 p-3 text-xs text-[var(--lg-danger)] animate-shake-soft">
                {errorMsg}
              </div>
            )}

            {/* Progress Scrubber */}
            <div className="w-full space-y-1.5">
              <input
                type="range"
                min={0}
                max={Math.max(1, durationSec)}
                value={currentSec}
                onChange={(e) => handleSeek(Number(e.target.value))}
                disabled={!audioSrc || durationSec <= 0}
                className="w-full glass-range accent-[var(--lg-accent)] cursor-pointer"
              />
              <div className="flex items-center justify-between text-xs text-[var(--lg-text-secondary)] tabular-nums">
                <span>{formatDurationClock(currentSec)}</span>
                <span>{formatDurationClock(Math.max(0, durationSec - currentSec))}</span>
              </div>
            </div>

            {/* Main Transport */}
            <div className="flex items-center justify-center gap-6">
              <button
                type="button"
                onClick={() => skip(-15)}
                disabled={!audioSrc}
                className="flex flex-col items-center gap-0.5 text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)] disabled:opacity-40 min-w-[48px] transition-transform active:scale-90 cursor-pointer"
              >
                <RotateCcw className="w-6 h-6" />
                <span className="text-[10px] tabular-nums">-15s</span>
              </button>
              <button
                type="button"
                onClick={togglePlay}
                disabled={loading || !audioSrc}
                aria-label={playing ? (lang === 'uz' ? 'Toʻxtatish' : 'Pause') : lang === 'uz' ? 'Ijro etish' : 'Play'}
                className="w-16 h-16 rounded-full glass-btn-primary flex items-center justify-center shadow-xl disabled:opacity-40 cursor-pointer"
              >
                {playing ? (
                  <Pause className="w-7 h-7 fill-current" />
                ) : (
                  <Play className="w-7 h-7 fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => skip(30)}
                disabled={!audioSrc}
                className="flex flex-col items-center gap-0.5 text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)] disabled:opacity-40 min-w-[48px] transition-transform active:scale-90 cursor-pointer"
              >
                <RotateCw className="w-6 h-6" />
                <span className="text-[10px] tabular-nums">+30s</span>
              </button>
            </div>
          </div>

          {/* Secondary Utility Row */}
          <div className="space-y-3">
            <div className="grid grid-cols-4 gap-2 text-xs">
              <button
                type="button"
                onClick={cycleSpeed}
                className="min-h-[44px] rounded-xl glass-btn-secondary font-semibold tabular-nums cursor-pointer"
              >
                {rate}×
              </button>
              <button
                type="button"
                onClick={() => {
                  const idx = SLEEP_OPTIONS.indexOf(sleepMin);
                  selectSleep(SLEEP_OPTIONS[(idx + 1) % SLEEP_OPTIONS.length]);
                }}
                className={`min-h-[44px] rounded-xl flex items-center justify-center gap-1 font-medium cursor-pointer transition-all ${
                  sleepMin > 0
                    ? 'bg-[var(--lg-accent-soft)] text-[var(--lg-accent)] border border-[var(--lg-accent-border)]'
                    : 'glass-btn-secondary'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span className="tabular-nums">{sleepMin > 0 ? `${sleepMin}m` : lang === 'uz' ? 'Taymer' : 'Sleep'}</span>
              </button>
              <button
                type="button"
                onClick={handleBookmarkNow}
                className="min-h-[44px] rounded-xl glass-btn-secondary flex items-center justify-center gap-1 cursor-pointer"
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>{bookmarkFeedback || (lang === 'uz' ? 'Belgi' : 'Mark')}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowChapters((v) => !v)}
                disabled={chapters.length === 0}
                className={`min-h-[44px] rounded-xl flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer ${
                  showChapters
                    ? 'bg-[var(--lg-accent-soft)] text-[var(--lg-accent)] border border-[var(--lg-accent-border)]'
                    : 'glass-btn-secondary'
                }`}
              >
                <ListMusic className="w-3.5 h-3.5" />
                <span>{lang === 'uz' ? 'Boblar' : 'Ch.'}</span>
              </button>
            </div>

            <GlassCollapsible open={showChapters && chapters.length > 0}>
              <div className="max-h-44 overflow-y-auto rounded-2xl glass-surface-subtle divide-y divide-[var(--lg-border)]">
                {chapters.map((ch, i) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => jumpToChapter(i)}
                    className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between transition-colors cursor-pointer ${
                      i === chapterIdx
                        ? 'bg-[var(--lg-accent-soft)] text-[var(--lg-accent)] font-semibold'
                        : 'text-[var(--lg-text)] hover:bg-[var(--lg-surface-hover)]'
                    }`}
                  >
                    <span className="truncate">{ch.title}</span>
                    <span className="text-[11px] text-[var(--lg-text-secondary)] tabular-nums shrink-0 ml-2">
                      {formatDurationClock(ch.startSec)}
                    </span>
                  </button>
                ))}
              </div>
            </GlassCollapsible>

            <p className="text-[11px] text-center text-[var(--lg-text-muted)]">
              {lang === 'uz'
                ? 'Qulf ekranida boshqaruv (MediaSession) faol · Pozitsiya avtomatik saqlanadi'
                : 'Lock-screen controls active (MediaSession) · Position auto-saved'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
