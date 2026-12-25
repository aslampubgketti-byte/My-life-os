import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Moon,
  NotebookPen,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  Search,
  SkipBack,
  SkipForward,
  Trash2,
  WifiOff,
} from 'lucide-react';
import {
  AppDataState,
  QuranBookmark,
  QuranMemorizationItem,
  QuranNote,
  QuranReciterId,
  QuranTranslationId,
} from '../../types';
import {SURAH_INDEX} from '../../data/surahIndex';
import {
  downloadSurahOffline,
  fetchSurahVerified,
  LoadedSurah,
  QURAN_RECITERS,
  QURAN_TRANSLATIONS,
  removeOfflineSurahAudio,
  resolveAyahAudioSource,
} from '../../lib/quranClient';
import {formatMediaClock} from '../../lib/mediaFiles';
import {registerMediaChannel, releaseAudioFocus, requestAudioFocus} from '../../lib/mediaCoordinator';
import {genId} from '../../lib/utils';
import {Card, inputCls, labelCls, primaryBtnCls, secondaryBtnCls, Sheet} from '../ui';

interface QuranPlayerViewProps {
  state: AppDataState;
  onUpdate: (updater: (prev: AppDataState) => AppDataState) => void;
  jumpTarget?: {surahNumber: number; ayahNumber: number} | null;
  onClearJumpTarget?: () => void;
}

type QuranSubTab = 'read' | 'surahs' | 'bookmarks' | 'memorize';

const SPEEDS = [0.75, 1, 1.25, 1.5];
const SLEEP_OPTIONS = [0, 5, 10, 15, 30, 45, 60];

export const QuranPlayerView: React.FC<QuranPlayerViewProps> = ({
  state,
  onUpdate,
  jumpTarget,
  onClearJumpTarget,
}) => {
  const lang = state.settings.language;
  const mc = state.mediaCenter;
  const prefs = mc.quranPrefs;

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const downloadAbortRef = useRef<AbortController | null>(null);
  const ayahRepeatCounterRef = useRef<number>(0);

  const [subTab, setSubTab] = useState<QuranSubTab>('read');
  const [surahNumber, setSurahNumber] = useState<number>(prefs.lastSurah || 1);
  const [activeAyahNum, setActiveAyahNum] = useState<number>(prefs.lastAyah || 1);
  const [surahSearch, setSurahSearch] = useState('');
  const [surahData, setSurahData] = useState<LoadedSurah | null>(null);
  const [loadingSurah, setLoadingSurah] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [autoAdvancePlay, setAutoAdvancePlay] = useState(false);
  const [isOfflineAudio, setIsOfflineAudio] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [sleepEndsAt, setSleepEndsAt] = useState<number | null>(null);
  const [sleepRemainingSec, setSleepRemainingSec] = useState(0);

  // Offline download state
  const [downloading, setDownloading] = useState(false);
  const [dlDone, setDlDone] = useState(0);
  const [dlTotal, setDlTotal] = useState(0);

  // Note modal state
  const [noteAyahNum, setNoteAyahNum] = useState<number | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // Memorization mode session state
  const [memFrom, setMemFrom] = useState<number>(prefs.rangeFrom || 1);
  const [memTo, setMemTo] = useState<number>(Math.min(7, prefs.rangeTo || 7));
  const [memTargetRepeats, setMemTargetRepeats] = useState<number>(5);
  const [activeMemId, setActiveMemId] = useState<string | null>(null);
  const [memLoopCount, setMemLoopCount] = useState<number>(0);

  const surahMeta = useMemo(
    () => SURAH_INDEX.find((s) => s.number === surahNumber) ?? SURAH_INDEX[0],
    [surahNumber],
  );
  const activeAyah = useMemo(
    () => surahData?.ayahs.find((a) => a.numberInSurah === activeAyahNum) ?? surahData?.ayahs[0] ?? null,
    [activeAyahNum, surahData],
  );
  const translationMeta = useMemo(
    () => QURAN_TRANSLATIONS.find((t) => t.id === prefs.translation) ?? QURAN_TRANSLATIONS[0],
    [prefs.translation],
  );
  const reciterMeta = useMemo(
    () => QURAN_RECITERS.find((r) => r.id === prefs.reciter) ?? QURAN_RECITERS[0],
    [prefs.reciter],
  );
  const isCurrentSurahDownloaded = useMemo(
    () => mc.downloadedSurahs.some((d) => d.surahNumber === surahNumber && d.reciter === prefs.reciter),
    [mc.downloadedSurahs, prefs.reciter, surahNumber],
  );

  // Register Quran player with shared audio focus coordinator
  useEffect(() => {
    return registerMediaChannel('quran', () => {
      audioRef.current?.pause();
    });
  }, []);

  // Consume external jump target (e.g. from Dashboard bookmark/continue listening)
  useEffect(() => {
    if (!jumpTarget) return;
    setSurahNumber(jumpTarget.surahNumber);
    setActiveAyahNum(jumpTarget.ayahNumber);
    setSubTab('read');
    onClearJumpTarget?.();
  }, [jumpTarget, onClearJumpTarget]);

  // Fetch verified surah text + translation + audio URLs (with IndexedDB offline cache)
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoadingSurah(true);
      setErrorMsg(null);
      try {
        const data = await fetchSurahVerified(surahNumber, prefs.reciter, prefs.translation);
        if (cancelled) return;
        setSurahData(data);
        setActiveAyahNum((prev) => (prev >= 1 && prev <= data.ayahCount ? prev : 1));
        setMemFrom((prev) => Math.max(1, Math.min(prev, data.ayahCount)));
        setMemTo((prev) => Math.max(1, Math.min(prev || data.ayahCount, data.ayahCount)));
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : lang === 'uz'
              ? 'Surani yuklab boʻlmadi. Internet aloqasini tekshiring.'
              : 'Could not load surah. Check your connection.',
          );
        }
      } finally {
        if (!cancelled) setLoadingSurah(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [lang, prefs.reciter, prefs.translation, surahNumber]);

  // Save last position + history
  const persistQuranPosition = useCallback(
    (sNum: number, aNum: number, recordHistory = false) => {
      const meta = SURAH_INDEX.find((s) => s.number === sNum);
      const nowIso = new Date().toISOString();
      onUpdate((prev) => ({
        ...prev,
        mediaCenter: {
          ...prev.mediaCenter,
          quranPrefs: {...prev.mediaCenter.quranPrefs, lastSurah: sNum, lastAyah: aNum},
          history: recordHistory
            ? [
                {
                  id: genId('mh'),
                  kind: 'quran' as const,
                  itemId: `surah:${sNum}:ayah:${aNum}`,
                  title: meta ? `${meta.number}. ${meta.nameEn} (${aNum}-oyat)` : `Surah ${sNum}:${aNum}`,
                  subtitle: meta?.nameAr,
                  positionSec: aNum,
                  playedAt: nowIso,
                },
                ...prev.mediaCenter.history.filter((h) => !(h.kind === 'quran' && h.itemId.startsWith(`surah:${sNum}:`))),
              ].slice(0, 60)
            : prev.mediaCenter.history,
        },
      }));
    },
    [onUpdate],
  );

  // Resolve and load active ayah audio source (prefer offline IndexedDB blob)
  useEffect(() => {
    let cancelled = false;
    const loadAudio = async () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      if (!activeAyah || !surahData) return;
      const resolved = await resolveAyahAudioSource(prefs.reciter, surahData.number, activeAyah);
      if (cancelled) {
        if (resolved.isObjectUrl) URL.revokeObjectURL(resolved.src);
        return;
      }
      if (resolved.isObjectUrl) objectUrlRef.current = resolved.src;
      setIsOfflineAudio(resolved.isOffline);
      const el = audioRef.current;
      if (el) {
        el.src = resolved.src;
        el.playbackRate = prefs.playbackRate || 1;
        if (autoAdvancePlay) {
          setAutoAdvancePlay(false);
          void el.play().catch(() => {
            setPlaying(false);
            setErrorMsg(
              lang === 'uz'
                ? 'Audio ijro etilmadi. Internet yoki oflayn yuklamani tekshiring.'
                : 'Audio playback failed. Check connection or offline download.',
            );
          });
        }
      }
    };
    void loadAudio();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAyah?.globalNumber, prefs.reciter, surahData?.number]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      downloadAbortRef.current?.abort();
    };
  }, []);

  // Playback rate
  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = prefs.playbackRate || 1;
  }, [prefs.playbackRate]);

  // Sleep timer
  useEffect(() => {
    if (!sleepEndsAt) {
      setSleepRemainingSec(0);
      return;
    }
    const id = window.setInterval(() => {
      const rem = Math.max(0, Math.round((sleepEndsAt - Date.now()) / 1000));
      setSleepRemainingSec(rem);
      if (rem <= 0) {
        audioRef.current?.pause();
        setSleepEndsAt(null);
        onUpdate((prev) => ({
          ...prev,
          mediaCenter: {...prev.mediaCenter, quranPrefs: {...prev.mediaCenter.quranPrefs, sleepMin: 0}},
        }));
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [onUpdate, sleepEndsAt]);

  const goToAyah = useCallback(
    (num: number, playImmediately = false) => {
      const clamped = Math.max(1, Math.min(surahMeta.ayahCount, num));
      setActiveAyahNum(clamped);
      setAutoAdvancePlay(playImmediately);
      persistQuranPosition(surahNumber, clamped, playImmediately);
    },
    [persistQuranPosition, surahMeta.ayahCount, surahNumber],
  );

  const goNextAyah = useCallback(
    (auto = false) => {
      const memSession = activeMemId ? mc.quranMemorization.find((m) => m.id === activeMemId) : null;
      if (auto && memSession) {
        if (activeAyahNum < memSession.toAyah) {
          goToAyah(activeAyahNum + 1, true);
        } else {
          const nextCount = memLoopCount + 1;
          setMemLoopCount(nextCount);
          onUpdate((prev) => ({
            ...prev,
            mediaCenter: {
              ...prev.mediaCenter,
              quranMemorization: prev.mediaCenter.quranMemorization.map((m) =>
                m.id === memSession.id
                  ? {
                      ...m,
                      completedRepeats: Math.max(m.completedRepeats + 1, nextCount),
                      updatedAt: new Date().toISOString(),
                    }
                  : m,
              ),
            },
          }));
          if (nextCount < memSession.targetRepeats) {
            goToAyah(memSession.fromAyah, true);
          } else {
            setActiveMemId(null);
            setPlaying(false);
          }
        }
        return;
      }

      if (auto && prefs.repeatMode === 'ayah') {
        if (audioRef.current) {
          audioRef.current.currentTime = 0;
          void audioRef.current.play().catch(() => {});
        }
        return;
      }

      if (auto && prefs.repeatMode === 'range') {
        const from = Math.max(1, Math.min(prefs.rangeFrom, surahMeta.ayahCount));
        const to = Math.max(from, Math.min(prefs.rangeTo, surahMeta.ayahCount));
        if (activeAyahNum < to) {
          goToAyah(activeAyahNum + 1, true);
        } else {
          ayahRepeatCounterRef.current += 1;
          goToAyah(from, true);
        }
        return;
      }

      if (activeAyahNum < surahMeta.ayahCount) {
        goToAyah(activeAyahNum + 1, auto || playing);
      } else if (auto && prefs.repeatMode === 'surah') {
        goToAyah(1, true);
      } else if (auto && surahNumber < 114) {
        setSurahNumber((s) => s + 1);
        setActiveAyahNum(1);
        setAutoAdvancePlay(true);
      } else {
        setPlaying(false);
      }
    },
    [
      activeAyahNum,
      activeMemId,
      goToAyah,
      mc.quranMemorization,
      memLoopCount,
      onUpdate,
      playing,
      prefs.rangeFrom,
      prefs.rangeTo,
      prefs.repeatMode,
      surahMeta.ayahCount,
      surahNumber,
    ],
  );

  const goPrevAyah = useCallback(() => {
    if (activeAyahNum > 1) {
      goToAyah(activeAyahNum - 1, playing);
    } else if (surahNumber > 1) {
      setSurahNumber((s) => s - 1);
      setActiveAyahNum(1);
      setAutoAdvancePlay(playing);
    }
  }, [activeAyahNum, goToAyah, playing, surahNumber]);

  // Configure MediaSession lock-screen controls
  useEffect(() => {
    if (!activeAyah || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `${surahMeta.nameEn} · ${activeAyah.numberInSurah}-oyat`,
        artist: reciterMeta.name,
        album: 'Al-Qurʼon al-Karim',
      });
      navigator.mediaSession.setActionHandler('play', () => void audioRef.current?.play());
      navigator.mediaSession.setActionHandler('pause', () => audioRef.current?.pause());
      navigator.mediaSession.setActionHandler('previoustrack', () => goPrevAyah());
      navigator.mediaSession.setActionHandler('nexttrack', () => goNextAyah(false));
    } catch {
      // Safe ignore
    }
  }, [activeAyah, goNextAyah, goPrevAyah, reciterMeta.name, surahMeta.nameEn]);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el || !activeAyah) return;
    if (el.paused) {
      void el.play().catch(() => {
        setErrorMsg(
          lang === 'uz'
            ? 'Audio ijro etilmadi. Internet aloqasini yoki oflayn yuklamani tekshiring.'
            : 'Audio could not play. Check your network or offline download.',
        );
      });
    } else {
      el.pause();
    }
  };

  const handleDownloadOffline = async () => {
    if (!surahData || downloading) return;
    const ctrl = new AbortController();
    downloadAbortRef.current = ctrl;
    setDownloading(true);
    setDlDone(0);
    setDlTotal(surahData.ayahs.length);
    setErrorMsg(null);
    try {
      await downloadSurahOffline(
        surahData,
        (done, total) => {
          setDlDone(done);
          setDlTotal(total);
        },
        ctrl.signal,
      );
      if (!ctrl.signal.aborted) {
        onUpdate((prev) => {
          const exists = prev.mediaCenter.downloadedSurahs.some(
            (d) => d.surahNumber === surahData.number && d.reciter === surahData.reciter,
          );
          if (exists) return prev;
          return {
            ...prev,
            mediaCenter: {
              ...prev.mediaCenter,
              downloadedSurahs: [
                ...prev.mediaCenter.downloadedSurahs,
                {
                  surahNumber: surahData.number,
                  reciter: surahData.reciter,
                  ayahCount: surahData.ayahCount,
                  savedAt: new Date().toISOString(),
                },
              ],
            },
          };
        });
      }
    } catch (err) {
      if (!ctrl.signal.aborted) {
        setErrorMsg(err instanceof Error ? err.message : lang === 'uz' ? 'Yuklashda xatolik.' : 'Download failed.');
      }
    } finally {
      setDownloading(false);
      downloadAbortRef.current = null;
    }
  };

  const handleRemoveOffline = async () => {
    await removeOfflineSurahAudio(prefs.reciter, surahNumber);
    onUpdate((prev) => ({
      ...prev,
      mediaCenter: {
        ...prev.mediaCenter,
        downloadedSurahs: prev.mediaCenter.downloadedSurahs.filter(
          (d) => !(d.surahNumber === surahNumber && d.reciter === prefs.reciter),
        ),
      },
    }));
    setIsOfflineAudio(false);
  };

  const toggleBookmark = (ayahNum: number) => {
    const existing = mc.quranBookmarks.find(
      (b) => b.surahNumber === surahNumber && b.ayahNumberInSurah === ayahNum,
    );
    if (existing) {
      onUpdate((prev) => ({
        ...prev,
        mediaCenter: {
          ...prev.mediaCenter,
          quranBookmarks: prev.mediaCenter.quranBookmarks.filter((b) => b.id !== existing.id),
        },
      }));
    } else {
      const bm: QuranBookmark = {
        id: genId('qbm'),
        surahNumber,
        ayahNumberInSurah: ayahNum,
        surahName: surahMeta.nameEn,
        createdAt: new Date().toISOString(),
      };
      onUpdate((prev) => ({
        ...prev,
        mediaCenter: {...prev.mediaCenter, quranBookmarks: [bm, ...prev.mediaCenter.quranBookmarks]},
      }));
    }
  };

  const openNoteEditor = (ayahNum: number) => {
    const existing = mc.quranNotes.find(
      (n) => n.surahNumber === surahNumber && n.ayahNumberInSurah === ayahNum,
    );
    setNoteAyahNum(ayahNum);
    setNoteDraft(existing?.content ?? '');
  };

  const saveNote = () => {
    if (noteAyahNum === null) return;
    const content = noteDraft.trim();
    const nowIso = new Date().toISOString();
    onUpdate((prev) => {
      const existing = prev.mediaCenter.quranNotes.find(
        (n) => n.surahNumber === surahNumber && n.ayahNumberInSurah === noteAyahNum,
      );
      if (!content) {
        return {
          ...prev,
          mediaCenter: {
            ...prev.mediaCenter,
            quranNotes: existing
              ? prev.mediaCenter.quranNotes.filter((n) => n.id !== existing.id)
              : prev.mediaCenter.quranNotes,
          },
        };
      }
      if (existing) {
        return {
          ...prev,
          mediaCenter: {
            ...prev.mediaCenter,
            quranNotes: prev.mediaCenter.quranNotes.map((n) =>
              n.id === existing.id ? {...n, content, updatedAt: nowIso} : n,
            ),
          },
        };
      }
      const next: QuranNote = {
        id: genId('qn'),
        surahNumber,
        ayahNumberInSurah: noteAyahNum,
        surahName: surahMeta.nameEn,
        content,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      return {...prev, mediaCenter: {...prev.mediaCenter, quranNotes: [next, ...prev.mediaCenter.quranNotes]}};
    });
    setNoteAyahNum(null);
    setNoteDraft('');
  };

  const startMemorization = () => {
    const from = Math.max(1, Math.min(memFrom, surahMeta.ayahCount));
    const to = Math.max(from, Math.min(memTo, surahMeta.ayahCount));
    const existing = mc.quranMemorization.find(
      (m) => m.surahNumber === surahNumber && m.fromAyah === from && m.toAyah === to,
    );
    const id = existing?.id || genId('qmem');
    if (!existing) {
      const item: QuranMemorizationItem = {
        id,
        surahNumber,
        surahName: surahMeta.nameEn,
        fromAyah: from,
        toAyah: to,
        targetRepeats: memTargetRepeats,
        completedRepeats: 0,
        memorized: false,
        updatedAt: new Date().toISOString(),
      };
      onUpdate((prev) => ({
        ...prev,
        mediaCenter: {...prev.mediaCenter, quranMemorization: [item, ...prev.mediaCenter.quranMemorization]},
      }));
    }
    setActiveMemId(id);
    setMemLoopCount(0);
    setSubTab('read');
    goToAyah(from, true);
  };

  const cycleSleep = () => {
    const idx = SLEEP_OPTIONS.indexOf(prefs.sleepMin);
    const next = SLEEP_OPTIONS[(idx + 1) % SLEEP_OPTIONS.length];
    onUpdate((prev) => ({
      ...prev,
      mediaCenter: {...prev.mediaCenter, quranPrefs: {...prev.mediaCenter.quranPrefs, sleepMin: next}},
    }));
    setSleepEndsAt(next > 0 ? Date.now() + next * 60_000 : null);
  };

  const filteredSurahs = useMemo(() => {
    const q = surahSearch.trim().toLowerCase();
    if (!q) return SURAH_INDEX;
    return SURAH_INDEX.filter(
      (s) =>
        String(s.number) === q ||
        s.nameEn.toLowerCase().includes(q) ||
        s.translationEn.toLowerCase().includes(q) ||
        s.nameAr.includes(q),
    );
  }, [surahSearch]);

  return (
    <div className="space-y-4">
      <audio
        ref={audioRef}
        preload="none"
        onPlay={() => {
          requestAudioFocus('quran');
          setPlaying(true);
          persistQuranPosition(surahNumber, activeAyahNum, true);
        }}
        onPause={() => {
          releaseAudioFocus('quran');
          setPlaying(false);
        }}
        onTimeUpdate={(e) => {
          setCurrentSec(e.currentTarget.currentTime);
          if (Number.isFinite(e.currentTarget.duration)) setDurationSec(e.currentTarget.duration);
        }}
        onEnded={() => {
          goNextAyah(true);
        }}
        onError={() => {
          setPlaying(false);
          setErrorMsg(
            lang === 'uz'
              ? 'Oyat audiosini yuklab boʻlmadi. Internet aloqasini tekshiring yoki surani oflayn yuklab oling.'
              : 'Could not play ayah audio. Check your connection or download this surah for offline use.',
          );
        }}
      />

      {/* Top Respectful Header Card */}
      <Card className="p-5 bg-gradient-to-br from-[#0E241C] via-[#0F1B1D] to-[#0C1118] border-emerald-500/20 text-white space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-emerald-300/90 font-semibold">
              {surahMeta.revelationType === 'Meccan'
                ? lang === 'uz'
                  ? 'Makkiy sura'
                  : 'Meccan'
                : lang === 'uz'
                ? 'Madaniy sura'
                : 'Medinan'}{' '}
              · {surahMeta.ayahCount} {lang === 'uz' ? 'oyat' : 'ayahs'}
              {isOfflineAudio ? (lang === 'uz' ? ' · Oflayn' : ' · Offline') : ''}
            </p>
            <h2 className="text-xl font-bold mt-0.5 flex items-center gap-3">
              <span>
                {surahMeta.number}. {surahMeta.nameEn}
              </span>
              <span className="font-arabic text-2xl text-emerald-200 font-normal" dir="rtl">
                {surahMeta.nameAr}
              </span>
            </h2>
            <p className="text-xs text-slate-300">{reciterMeta.name}</p>
          </div>

          <div className="flex items-center gap-2">
            {downloading ? (
              <button
                type="button"
                onClick={() => downloadAbortRef.current?.abort()}
                className="min-h-[40px] px-3 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-200 text-xs font-medium flex items-center gap-1.5"
              >
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                {dlDone}/{dlTotal} · {lang === 'uz' ? 'Bekor' : 'Cancel'}
              </button>
            ) : isCurrentSurahDownloaded ? (
              <button
                type="button"
                onClick={() => void handleRemoveOffline()}
                className="min-h-[40px] px-3 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-medium flex items-center gap-1.5"
              >
                <WifiOff className="w-3.5 h-3.5" />
                {lang === 'uz' ? 'Oflayn tayyor' : 'Saved offline'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleDownloadOffline()}
                disabled={!surahData}
                className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center gap-1.5 disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" />
                {lang === 'uz' ? 'Oflayn yuklash' : 'Download'}
              </button>
            )}
          </div>
        </div>

        {/* Active Audio Controls */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-emerald-200/90 tabular-nums">
            <span>
              {activeAyah ? `${surahMeta.nameEn} · ${activeAyah.numberInSurah}-oyat` : '—'}
              {activeMemId ? ` · Yodlash (${memLoopCount + 1})` : ''}
            </span>
            <span>
              {formatMediaClock(currentSec)} / {formatMediaClock(durationSec)}
            </span>
          </div>

          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={goPrevAyah}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center"
              aria-label="Previous ayah"
            >
              <SkipBack className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              disabled={!activeAyah || loadingSurah}
              className="w-16 h-16 rounded-full bg-emerald-400 hover:bg-emerald-300 text-slate-950 flex items-center justify-center shadow-xl active:scale-95 transition-transform disabled:opacity-40"
              aria-label={playing ? 'Pause' : 'Play'}
            >
              {playing ? <Pause className="w-7 h-7 fill-current" /> : <Play className="w-7 h-7 fill-current ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={() => goNextAyah(false)}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center"
              aria-label="Next ayah"
            >
              <SkipForward className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                const order: Array<'off' | 'ayah' | 'range' | 'surah'> = ['off', 'ayah', 'range', 'surah'];
                const next = order[(order.indexOf(prefs.repeatMode) + 1) % order.length];
                onUpdate((prev) => ({
                  ...prev,
                  mediaCenter: {...prev.mediaCenter, quranPrefs: {...prev.mediaCenter.quranPrefs, repeatMode: next}},
                }));
              }}
              className={`min-h-[42px] rounded-xl flex items-center justify-center gap-1 font-medium ${
                prefs.repeatMode !== 'off' ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/30' : 'bg-white/10'
              }`}
            >
              {prefs.repeatMode === 'ayah' ? <Repeat1 className="w-3.5 h-3.5" /> : <Repeat className="w-3.5 h-3.5" />}
              <span className="capitalize">
                {prefs.repeatMode === 'off'
                  ? lang === 'uz'
                    ? 'Takror'
                    : 'Repeat'
                  : prefs.repeatMode}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                const idx = SPEEDS.indexOf(prefs.playbackRate || 1);
                const next = SPEEDS[(idx + 1) % SPEEDS.length];
                onUpdate((prev) => ({
                  ...prev,
                  mediaCenter: {...prev.mediaCenter, quranPrefs: {...prev.mediaCenter.quranPrefs, playbackRate: next}},
                }));
              }}
              className="min-h-[42px] rounded-xl bg-white/10 hover:bg-white/15 font-semibold tabular-nums"
            >
              {prefs.playbackRate || 1}×
            </button>
            <button
              type="button"
              onClick={cycleSleep}
              className={`min-h-[42px] rounded-xl flex items-center justify-center gap-1 ${
                sleepRemainingSec > 0 ? 'bg-emerald-500/25 text-emerald-200' : 'bg-white/10'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                {sleepRemainingSec > 0 ? formatMediaClock(sleepRemainingSec) : lang === 'uz' ? 'Taymer' : 'Sleep'}
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdate((prev) => ({
                  ...prev,
                  mediaCenter: {
                    ...prev.mediaCenter,
                    quranPrefs: {...prev.mediaCenter.quranPrefs, showTranslation: !prev.mediaCenter.quranPrefs.showTranslation},
                  },
                }))
              }
              className="min-h-[42px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center gap-1"
            >
              {prefs.showTranslation ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{lang === 'uz' ? 'Tarjima' : 'Trans.'}</span>
            </button>
          </div>
        </div>
      </Card>

      {/* Selectors Row: Reciter, Translation, Font Size */}
      <div className="grid sm:grid-cols-3 gap-2">
        <select
          value={prefs.reciter}
          onChange={(e) =>
            onUpdate((prev) => ({
              ...prev,
              mediaCenter: {
                ...prev.mediaCenter,
                quranPrefs: {...prev.mediaCenter.quranPrefs, reciter: e.target.value as QuranReciterId},
              },
            }))
          }
          className="min-h-[42px] rounded-xl border border-slate-200 dark:border-white/[0.09] glass-surface px-3 text-xs"
        >
          {QURAN_RECITERS.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <select
          value={prefs.translation}
          onChange={(e) =>
            onUpdate((prev) => ({
              ...prev,
              mediaCenter: {
                ...prev.mediaCenter,
                quranPrefs: {...prev.mediaCenter.quranPrefs, translation: e.target.value as QuranTranslationId},
              },
            }))
          }
          className="min-h-[42px] rounded-xl border border-slate-200 dark:border-white/[0.09] glass-surface px-3 text-xs"
        >
          {QURAN_TRANSLATIONS.map((t) => (
            <option key={t.id} value={t.id}>
              {lang === 'uz' ? t.labelUz : t.labelEn}
            </option>
          ))}
        </select>
        <div className="min-h-[42px] rounded-xl border border-slate-200 dark:border-white/[0.09] glass-surface px-3 flex items-center gap-2 text-xs">
          <span className="text-slate-500 whitespace-nowrap">{lang === 'uz' ? 'Shrift:' : 'Font:'}</span>
          <input
            type="range"
            min={22}
            max={40}
            value={prefs.arabicFontSize || 28}
            onChange={(e) =>
              onUpdate((prev) => ({
                ...prev,
                mediaCenter: {
                  ...prev.mediaCenter,
                  quranPrefs: {...prev.mediaCenter.quranPrefs, arabicFontSize: Number(e.target.value)},
                },
              }))
            }
            className="flex-1 accent-emerald-500"
          />
          <span className="tabular-nums w-7 text-right">{prefs.arabicFontSize || 28}</span>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            {id: 'read', uz: 'Oʻqish / Tinglash', en: 'Read & Listen'},
            {id: 'surahs', uz: '114 Sura', en: '114 Surahs'},
            {id: 'bookmarks', uz: `Belgi & Izoh (${mc.quranBookmarks.length + mc.quranNotes.length})`, en: `Marks & Notes (${mc.quranBookmarks.length + mc.quranNotes.length})`},
            {id: 'memorize', uz: 'Yodlash rejimi', en: 'Memorize'},
          ] as {id: QuranSubTab; uz: string; en: string}[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap ${
              subTab === tab.id
                ? 'bg-emerald-600 text-white'
                : 'glass-card text-slate-600 dark:text-slate-300'
            }`}
          >
            {lang === 'uz' ? tab.uz : tab.en}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 p-3 flex items-start gap-2 text-xs text-rose-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* TAB: Read / Listen */}
      {subTab === 'read' && (
        <div className="space-y-3">
          {loadingSurah ? (
            <Card className="p-10 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
              <p className="text-xs">{lang === 'uz' ? 'Tasdiqlangan matn yuklanmoqda...' : 'Loading verified Quran text...'}</p>
            </Card>
          ) : surahData ? (
            <>
              <div className="space-y-2.5">
                {surahData.ayahs.map((ayah) => {
                  const isActive = activeAyahNum === ayah.numberInSurah;
                  const isBookmarked = mc.quranBookmarks.some(
                    (b) => b.surahNumber === surahNumber && b.ayahNumberInSurah === ayah.numberInSurah,
                  );
                  const note = mc.quranNotes.find(
                    (n) => n.surahNumber === surahNumber && n.ayahNumberInSurah === ayah.numberInSurah,
                  );
                  return (
                    <Card
                      key={ayah.globalNumber}
                      className={`p-4 space-y-3 transition-colors ${
                        isActive ? 'border-emerald-500/60 bg-emerald-500/[0.06]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-emerald-500 dark:text-emerald-400 tabular-nums">
                          {surahData.number}:{ayah.numberInSurah} · Juz {ayah.juz}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => goToAyah(ayah.numberInSurah, true)}
                            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-emerald-500 hover:bg-emerald-500/10"
                            aria-label="Play ayah"
                          >
                            <Play className="w-4 h-4 fill-current" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleBookmark(ayah.numberInSurah)}
                            className={`min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center hover:bg-white/5 ${
                              isBookmarked ? 'text-amber-400' : 'text-slate-400'
                            }`}
                            aria-label="Bookmark ayah"
                          >
                            <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openNoteEditor(ayah.numberInSurah)}
                            className={`min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center hover:bg-white/5 ${
                              note ? 'text-sky-400' : 'text-slate-400'
                            }`}
                            aria-label="Personal note"
                          >
                            <NotebookPen className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Unmodified Original Arabic Uthmani Text */}
                      <p
                        dir="rtl"
                        className="font-arabic text-right leading-[2.1] text-slate-900 dark:text-slate-50 select-text"
                        style={{fontSize: `${prefs.arabicFontSize || 28}px`}}
                      >
                        {ayah.textAr}
                      </p>

                      {prefs.showTranslation && ayah.translation && (
                        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-white/10 pt-2.5">
                          {ayah.translation}
                        </p>
                      )}

                      {note && (
                        <div className="rounded-xl bg-sky-500/10 border border-sky-500/20 p-2.5 text-xs text-sky-800 dark:text-sky-200">
                          <span className="font-semibold">{lang === 'uz' ? 'Shaxsiy izoh: ' : 'Note: '}</span>
                          {note.content}
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>

              {/* Verified Source Attribution & Tafsir Transparency */}
              <Card className="p-3.5 text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
                <p>
                  <strong className="text-slate-700 dark:text-slate-200">{lang === 'uz' ? 'Manba:' : 'Source:'}</strong>{' '}
                  Al-Qurʼon al-Karim (quran-uthmani, oʻzgartirilmagan asl arabcha matn) · {reciterMeta.name} ({reciterMeta.sourceLabel})
                </p>
                {prefs.translation !== 'none' && (
                  <p>
                    <strong className="text-slate-700 dark:text-slate-200">{lang === 'uz' ? 'Tarjima:' : 'Translation:'}</strong>{' '}
                    {translationMeta.attribution}
                  </p>
                )}
                <p className="flex items-start gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-500" />
                  <span>
                    {lang === 'uz'
                      ? 'Tafsir izohlari sunʼiy ravishda yaratilmaydi. Kengroq tafsir uchun tasdiqlangan manbalarga (masalan, Shayx Muhammad Sodiq Muhammad Yusufning "Tafsiri Hilol" asariga) murojaat qiling.'
                      : 'Tafsir commentary is never fabricated here. For detailed exegesis, consult verified scholarly works (such as Tafsir Ibn Kathir or Tafsiri Hilol).'}
                  </span>
                </p>
              </Card>
            </>
          ) : null}
        </div>
      )}

      {/* TAB: All 114 Surahs */}
      {subTab === 'surahs' && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={surahSearch}
              onChange={(e) => setSurahSearch(e.target.value)}
              placeholder={lang === 'uz' ? 'Sura nomi yoki raqami (1–114)...' : 'Search surah name or number (1–114)...'}
              className={`${inputCls} pl-9`}
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-2">
            {filteredSurahs.map((s) => {
              const downloaded = mc.downloadedSurahs.some(
                (d) => d.surahNumber === s.number && d.reciter === prefs.reciter,
              );
              const active = s.number === surahNumber;
              return (
                <button
                  key={s.number}
                  type="button"
                  onClick={() => {
                    setSurahNumber(s.number);
                    setActiveAyahNum(1);
                    setSubTab('read');
                  }}
                  className={`p-3 rounded-2xl border text-left flex items-center justify-between gap-3 transition-colors ${
                    active
                      ? 'border-emerald-500 bg-emerald-500/10'
                      : 'border-slate-200 dark:border-white/[0.09] glass-surface hover:border-emerald-500/40'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-500 text-xs font-bold flex items-center justify-center tabular-nums shrink-0">
                      {s.number}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{s.nameEn}</p>
                      <p className="text-[11px] text-slate-500 truncate tabular-nums">
                        {s.ayahCount} {lang === 'uz' ? 'oyat' : 'ayahs'} · {s.revelationType === 'Meccan' ? 'Makkiy' : 'Madaniy'}
                        {downloaded ? ' · Oflayn' : ''}
                      </p>
                    </div>
                  </div>
                  <span className="font-arabic text-lg text-emerald-600 dark:text-emerald-300 shrink-0" dir="rtl">
                    {s.nameAr}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB: Bookmarks & Personal Notes */}
      {subTab === 'bookmarks' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {lang === 'uz' ? 'Xatchoʻplar' : 'Bookmarks'} ({mc.quranBookmarks.length})
            </h3>
            {mc.quranBookmarks.length === 0 ? (
              <p className="text-xs text-slate-500">{lang === 'uz' ? 'Hali xatchoʻp qoʻshilmagan.' : 'No bookmarks yet.'}</p>
            ) : (
              <Card className="divide-y divide-slate-100 dark:divide-white/[0.08]">
                {mc.quranBookmarks.map((b) => (
                  <div key={b.id} className="p-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSurahNumber(b.surahNumber);
                        setActiveAyahNum(b.ayahNumberInSurah);
                        setSubTab('read');
                      }}
                      className="flex-1 text-left"
                    >
                      <p className="text-sm font-semibold">
                        {b.surahNumber}. {b.surahName} — {b.ayahNumberInSurah}-oyat
                      </p>
                      <p className="text-[11px] text-slate-500">{new Date(b.createdAt).toLocaleDateString()}</p>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          mediaCenter: {
                            ...prev.mediaCenter,
                            quranBookmarks: prev.mediaCenter.quranBookmarks.filter((x) => x.id !== b.id),
                          },
                        }))
                      }
                      className="p-2 text-slate-400 hover:text-rose-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </Card>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {lang === 'uz' ? 'Shaxsiy oyat izohlari' : 'Personal Ayah Notes'} ({mc.quranNotes.length})
            </h3>
            {mc.quranNotes.length === 0 ? (
              <p className="text-xs text-slate-500">{lang === 'uz' ? 'Hali shaxsiy izoh yozilmagan.' : 'No personal notes yet.'}</p>
            ) : (
              <Card className="divide-y divide-slate-100 dark:divide-white/[0.08]">
                {mc.quranNotes.map((n) => (
                  <div key={n.id} className="p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSurahNumber(n.surahNumber);
                          setActiveAyahNum(n.ayahNumberInSurah);
                          setSubTab('read');
                        }}
                        className="text-sm font-semibold text-emerald-500"
                      >
                        {n.surahNumber}. {n.surahName} — {n.ayahNumberInSurah}-oyat
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            mediaCenter: {
                              ...prev.mediaCenter,
                              quranNotes: prev.mediaCenter.quranNotes.filter((x) => x.id !== n.id),
                            },
                          }))
                        }
                        className="p-1.5 text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{n.content}</p>
                  </div>
                ))}
              </Card>
            )}
          </div>
        </div>
      )}

      {/* TAB: Memorization Mode */}
      {subTab === 'memorize' && (
        <div className="space-y-4">
          <Card className="p-4 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {lang === 'uz' ? 'Yodlash sessiyasini boshlash' : 'Start Memorization Session'}
              </h3>
              <p className="text-xs text-slate-500">
                {surahMeta.number}. {surahMeta.nameEn} ({surahMeta.ayahCount} {lang === 'uz' ? 'oyat' : 'ayahs'})
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>{lang === 'uz' ? 'Bosh oyat' : 'From ayah'}</label>
                <input
                  type="number"
                  min={1}
                  max={surahMeta.ayahCount}
                  value={memFrom}
                  onChange={(e) => setMemFrom(Math.max(1, Number(e.target.value) || 1))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>{lang === 'uz' ? 'Tugash' : 'To ayah'}</label>
                <input
                  type="number"
                  min={memFrom}
                  max={surahMeta.ayahCount}
                  value={memTo}
                  onChange={(e) => setMemTo(Math.max(memFrom, Number(e.target.value) || memFrom))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>{lang === 'uz' ? 'Takror soni' : 'Repeats'}</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={memTargetRepeats}
                  onChange={(e) => setMemTargetRepeats(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                  className={inputCls}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={startMemorization} className={primaryBtnCls}>
                <RotateCcw className="w-4 h-4" />
                {lang === 'uz' ? 'Takrorlab yodlashni boshlash' : 'Start loop practice'}
              </button>
              {activeMemId && (
                <button type="button" onClick={() => setActiveMemId(null)} className={secondaryBtnCls}>
                  {lang === 'uz' ? 'Toʻxtatish' : 'Stop loop'}
                </button>
              )}
            </div>
          </Card>

          {mc.quranMemorization.length > 0 && (
            <Card className="divide-y divide-slate-100 dark:divide-white/[0.08]">
              {mc.quranMemorization.map((m) => (
                <div key={m.id} className="p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      {m.surahNumber}. {m.surahName} ({m.fromAyah}–{m.toAyah})
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {m.completedRepeats} / {m.targetRepeats} {lang === 'uz' ? 'takror' : 'repeats'}
                      {m.memorized ? (lang === 'uz' ? ' · Yodlangan' : ' · Memorized') : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setSurahNumber(m.surahNumber);
                        setMemFrom(m.fromAyah);
                        setMemTo(m.toAyah);
                        setActiveMemId(m.id);
                        setMemLoopCount(0);
                        setSubTab('read');
                        goToAyah(m.fromAyah, true);
                      }}
                      className="min-w-[36px] min-h-[36px] rounded-lg bg-emerald-500/15 text-emerald-500 flex items-center justify-center"
                      title={lang === 'uz' ? 'Davom ettirish' : 'Resume'}
                    >
                      <Play className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          mediaCenter: {
                            ...prev.mediaCenter,
                            quranMemorization: prev.mediaCenter.quranMemorization.map((x) =>
                              x.id === m.id ? {...x, memorized: !x.memorized, updatedAt: new Date().toISOString()} : x,
                            ),
                          },
                        }))
                      }
                      className={`min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center ${
                        m.memorized ? 'bg-emerald-500 text-white' : 'bg-white/10 text-slate-400'
                      }`}
                      title={lang === 'uz' ? 'Yodlangan deb belgilash' : 'Mark memorized'}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          mediaCenter: {
                            ...prev.mediaCenter,
                            quranMemorization: prev.mediaCenter.quranMemorization.filter((x) => x.id !== m.id),
                          },
                        }))
                      }
                      className="min-w-[36px] min-h-[36px] rounded-lg text-slate-400 hover:text-rose-400 flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </Card>
          )}
        </div>
      )}

      {/* Personal Note Editor Sheet */}
      <Sheet
        open={noteAyahNum !== null}
        title={
          noteAyahNum !== null
            ? `${surahMeta.nameEn} · ${noteAyahNum}-oyat — ${lang === 'uz' ? 'Shaxsiy izoh' : 'Personal Note'}`
            : ''
        }
        onClose={() => setNoteAyahNum(null)}
      >
        <div className="space-y-3">
          <textarea
            rows={4}
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder={lang === 'uz' ? 'Shaxsiy mulohaza yoki eslatmangizni yozing...' : 'Write your personal reflection or note...'}
            className={inputCls}
          />
          <button type="button" onClick={saveNote} className={`${primaryBtnCls} w-full justify-center`}>
            {lang === 'uz' ? 'Saqlash' : 'Save note'}
          </button>
        </div>
      </Sheet>
    </div>
  );
};
