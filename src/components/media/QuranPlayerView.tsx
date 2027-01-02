import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Crosshair,
  Download,
  Eye,
  EyeOff,
  FileText,
  HardDrive,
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
import {IslamicPatternOverlay, SmartImage} from '../visuals';
import {VISUAL_ASSETS} from '../../lib/visualAssets';
import {
  AyahTiming,
  fetchSurahTimingMetadata,
  fetchSurahVerified,
  findAyahAtTimeMs,
  getReciterMeta,
  LoadedSurah,
  QURAN_RECITERS,
  QURAN_TRANSLATIONS,
  quranDownloadId,
  SurahTimingMetadata,
} from '../../lib/quranClient';
import {quranDownloadManager, useQuranDownloads} from '../../lib/quranDownloadManager';
import {formatMediaClock, formatMediaSize} from '../../lib/mediaFiles';
import {playbackService} from '../../lib/playback/playbackService';
import {usePlayback} from '../../lib/playback/usePlayback';
import {genId} from '../../lib/utils';
import {Card, inputCls, labelCls, primaryBtnCls, secondaryBtnCls, Sheet} from '../ui';
import {QuranProgressPanel} from './QuranProgressPanel';
import {QuranDownloadsPanel} from './QuranDownloadsPanel';

interface QuranPlayerViewProps {
  state: AppDataState;
  onUpdate: (updater: (prev: AppDataState) => AppDataState) => void;
  jumpTarget?: {surahNumber: number; ayahNumber: number} | null;
  onClearJumpTarget?: () => void;
}

type QuranSubTab = 'read' | 'transcript' | 'surahs' | 'downloads' | 'bookmarks' | 'memorize';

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
  const pb = usePlayback();
  const {items: downloadItems} = useQuranDownloads();

  const ayahRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const userScrollingUntilRef = useRef<number>(0);

  const [subTab, setSubTab] = useState<QuranSubTab>('read');
  const [surahNumber, setSurahNumber] = useState<number>(prefs.lastSurah || 1);
  const [activeAyahNum, setActiveAyahNum] = useState<number>(prefs.lastAyah || 1);
  const [surahSearch, setSurahSearch] = useState('');
  const [offlineOnlyFilter, setOfflineOnlyFilter] = useState(false);
  const [surahData, setSurahData] = useState<LoadedSurah | null>(null);
  const [timingMeta, setTimingMeta] = useState<SurahTimingMetadata | null>(null);
  const [loadingSurah, setLoadingSurah] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [localErrorMsg, setLocalErrorMsg] = useState<string | null>(null);
  const [autoFollowPaused, setAutoFollowPaused] = useState(false);
  const [showTransliteration, setShowTransliteration] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('my_life_os_quran_show_translit');
      return saved !== '0';
    } catch {
      return true;
    }
  });

  const toggleTransliteration = () => {
    setShowTransliteration((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('my_life_os_quran_show_translit', next ? '1' : '0');
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  // Note modal state
  const [noteAyahNum, setNoteAyahNum] = useState<number | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // Memorization mode session state
  const [memFrom, setMemFrom] = useState<number>(prefs.rangeFrom || 1);
  const [memTo, setMemTo] = useState<number>(Math.min(7, prefs.rangeTo || 7));
  const [memTargetRepeats, setMemTargetRepeats] = useState<number>(5);

  const isQuranActive = pb.activeType === 'quran';
  const isActiveThisSurah =
    isQuranActive &&
    pb.quran.surahNumber === surahNumber &&
    pb.quran.reciter === prefs.reciter;
  const playing = isQuranActive && pb.isPlaying;
  const isOfflineAudio = isActiveThisSurah && pb.isOffline;
  const sleepRemainingSec = isQuranActive ? pb.sleepRemainingSec : 0;
  const activeMemId = pb.quran.activeMemLoop?.id ?? null;
  const memLoopCount = pb.quran.activeMemLoop?.completedRepeats ?? 0;
  const errorMsg = localErrorMsg || (isQuranActive ? pb.errorMsg : null);

  // Single unified active Ayah shared across Text, Transcript, Progress Panel, and Header
  const effectiveActiveAyah = isActiveThisSurah ? pb.quran.ayahNumber : activeAyahNum;

  const surahMeta = useMemo(
    () => SURAH_INDEX.find((s) => s.number === surahNumber) ?? SURAH_INDEX[0],
    [surahNumber],
  );
  const activeAyah = useMemo(
    () =>
      surahData?.ayahs.find((a) => a.numberInSurah === effectiveActiveAyah) ??
      surahData?.ayahs[0] ??
      null,
    [effectiveActiveAyah, surahData],
  );
  const translationMeta = useMemo(
    () => QURAN_TRANSLATIONS.find((t) => t.id === prefs.translation) ?? QURAN_TRANSLATIONS[0],
    [prefs.translation],
  );
  const reciterMeta = useMemo(() => getReciterMeta(prefs.reciter), [prefs.reciter]);
  const reciterSupportsChapterTiming = reciterMeta.quranComReciterId !== null;

  const activeTimings = useMemo(
    () => (isActiveThisSurah && pb.quran.timings.length > 0 ? pb.quran.timings : timingMeta?.timings ?? []),
    [isActiveThisSurah, pb.quran.timings, timingMeta],
  );
  const timingsByAyah = useMemo(() => {
    const map = new Map<number, AyahTiming>();
    for (const t of activeTimings) map.set(t.ayahNumber, t);
    return map;
  }, [activeTimings]);

  const currentDownload = useMemo(
    () => downloadItems.find((d) => d.id === quranDownloadId(prefs.reciter, surahNumber)) ?? null,
    [downloadItems, prefs.reciter, surahNumber],
  );
  const isCurrentSurahDownloaded = Boolean(
    currentDownload?.status === 'completed' && currentDownload.fileVerified,
  );
  const verifiedDownloadsCount = useMemo(
    () => downloadItems.filter((d) => d.status === 'completed' && d.fileVerified).length,
    [downloadItems],
  );
  const currentDownloadPct = useMemo(() => {
    if (!currentDownload) return 0;
    if (currentDownload.status === 'completed') return 100;
    if (currentDownload.mode === 'chapter' && currentDownload.totalBytes > 0) {
      return Math.min(99, Math.round((currentDownload.downloadedBytes / currentDownload.totalBytes) * 100));
    }
    if (currentDownload.mode === 'per_ayah' && currentDownload.totalAyahs > 0) {
      return Math.min(99, Math.round((currentDownload.completedAyahs / currentDownload.totalAyahs) * 100));
    }
    return 0;
  }, [currentDownload]);

  const displayedErrorMsg =
    errorMsg || (currentDownload?.status === 'failed' ? currentDownload.errorMsg ?? null : null);

  // Sync Quran preferences into centralized playbackService
  useEffect(() => {
    playbackService.syncQuranPrefs({
      reciter: prefs.reciter,
      translation: prefs.translation,
      repeatMode: prefs.repeatMode,
      rangeFrom: prefs.rangeFrom || 1,
      rangeTo: prefs.rangeTo || surahMeta.ayahCount,
      playbackRate: prefs.playbackRate || 1,
    });
  }, [
    prefs.playbackRate,
    prefs.rangeFrom,
    prefs.rangeTo,
    prefs.reciter,
    prefs.repeatMode,
    prefs.translation,
    surahMeta.ayahCount,
  ]);

  // Keep state.mediaCenter.downloadedSurahs synchronized with verified IndexedDB downloads
  useEffect(() => {
    if (!downloadItems.length && mc.downloadedSurahs.length === 0) return;
    const verified = downloadItems.filter((d) => d.status === 'completed' && d.fileVerified);
    const prevKey = mc.downloadedSurahs
      .map((d) => `${d.reciter}:${d.surahNumber}:${d.sizeBytes ?? 0}:${d.fileVerified ? 1 : 0}`)
      .sort()
      .join('|');
    const nextList = verified.map((d) => ({
      surahNumber: d.surahNumber,
      reciter: d.reciter as QuranReciterId,
      ayahCount: d.ayahCount,
      savedAt: d.savedAt,
      sizeBytes: d.totalBytes,
      mode: d.mode,
      hasTimings: d.hasTimings,
      fileVerified: d.fileVerified,
    }));
    const nextKey = nextList
      .map((d) => `${d.reciter}:${d.surahNumber}:${d.sizeBytes ?? 0}:${d.fileVerified ? 1 : 0}`)
      .sort()
      .join('|');
    if (prevKey !== nextKey && nextList.length > 0) {
      onUpdate((prev) => ({
        ...prev,
        mediaCenter: {
          ...prev.mediaCenter,
          downloadedSurahs: nextList,
        },
      }));
    } else if (verified.length === 0 && mc.downloadedSurahs.some((d) => d.fileVerified)) {
      onUpdate((prev) => ({
        ...prev,
        mediaCenter: {
          ...prev.mediaCenter,
          downloadedSurahs: [],
        },
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [downloadItems]);

  // Reflect live background transitions & seek jumps from playbackService
  useEffect(() => {
    if (!isQuranActive) return;
    if (pb.isPlaying && pb.quran.surahNumber !== surahNumber) {
      setSurahNumber(pb.quran.surahNumber);
    }
    if (pb.quran.surahNumber === surahNumber && pb.quran.ayahNumber !== activeAyahNum) {
      setActiveAyahNum(pb.quran.ayahNumber);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isQuranActive, pb.isPlaying, pb.quran.ayahNumber, pb.quran.surahNumber]);

  // Consume external jump target (e.g. from Dashboard bookmark/continue listening)
  useEffect(() => {
    if (!jumpTarget) return;
    setSurahNumber(jumpTarget.surahNumber);
    setActiveAyahNum(jumpTarget.ayahNumber);
    setSubTab('read');
    onClearJumpTarget?.();
  }, [jumpTarget, onClearJumpTarget]);

  // Fetch verified surah text + translation + exact ayah timing metadata (with offline IndexedDB cache)
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoadingSurah(true);
      setLocalErrorMsg(null);
      try {
        const data = await fetchSurahVerified(surahNumber, prefs.reciter, prefs.translation);
        if (cancelled) return;
        setSurahData(data);
        playbackService.primeQuranData(data, null);
        setActiveAyahNum((prev) => (prev >= 1 && prev <= data.ayahCount ? prev : 1));
        setMemFrom((prev) => Math.max(1, Math.min(prev, data.ayahCount)));
        setMemTo((prev) => Math.max(1, Math.min(prev || data.ayahCount, data.ayahCount)));

        // Non-blocking timing metadata fetch (cached permanently in IndexedDB for offline sync)
        const timings = await fetchSurahTimingMetadata(surahNumber, prefs.reciter, data.ayahCount);
        if (!cancelled) {
          setTimingMeta(timings);
          if (timings) playbackService.primeQuranData(data, timings);
        }
      } catch (err) {
        if (!cancelled) {
          setTimingMeta(null);
          setLocalErrorMsg(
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
  }, [lang, prefs.reciter, prefs.translation, reloadNonce, surahNumber]);

  // Detect manual user scroll to avoid fighting the user with auto-scroll
  useEffect(() => {
    if (!playing || (subTab !== 'read' && subTab !== 'transcript')) {
      setAutoFollowPaused(false);
      return;
    }
    const pauseAutoFollow = () => {
      userScrollingUntilRef.current = Date.now() + 8000;
      setAutoFollowPaused(true);
    };
    window.addEventListener('wheel', pauseAutoFollow, {passive: true});
    window.addEventListener('touchmove', pauseAutoFollow, {passive: true});
    return () => {
      window.removeEventListener('wheel', pauseAutoFollow);
      window.removeEventListener('touchmove', pauseAutoFollow);
    };
  }, [playing, subTab]);

  // Intelligent auto-scroll: smoothly bring active Ayah into view only when outside comfort zone
  useEffect(() => {
    if (!playing || (subTab !== 'read' && subTab !== 'transcript')) return;
    if (Date.now() < userScrollingUntilRef.current) return;
    const el = ayahRefs.current.get(effectiveActiveAyah);
    if (!el) return;
    setAutoFollowPaused(false);
    const rect = el.getBoundingClientRect();
    const topSafe = 96;
    const bottomSafe = window.innerHeight - 170;
    if (rect.top < topSafe || rect.bottom > bottomSafe) {
      el.scrollIntoView({behavior: 'smooth', block: 'center'});
    }
  }, [effectiveActiveAyah, playing, subTab]);

  const resumeAutoFollow = useCallback(() => {
    userScrollingUntilRef.current = 0;
    setAutoFollowPaused(false);
    const el = ayahRefs.current.get(effectiveActiveAyah);
    if (el) el.scrollIntoView({behavior: 'smooth', block: 'center'});
  }, [effectiveActiveAyah]);

  const setAyahRef = useCallback((ayahNum: number, el: HTMLDivElement | null) => {
    if (el) {
      ayahRefs.current.set(ayahNum, el);
    } else {
      ayahRefs.current.delete(ayahNum);
    }
  }, []);

  const goToAyah = useCallback(
    (num: number, playImmediately = false) => {
      const clamped = Math.max(1, Math.min(surahMeta.ayahCount, num));
      setLocalErrorMsg(null);
      setActiveAyahNum(clamped);
      void playbackService.loadQuranAyah(surahNumber, clamped, playImmediately, 0);
    },
    [surahMeta.ayahCount, surahNumber],
  );

  const goNextAyah = useCallback(
    (auto = false) => {
      if (isQuranActive && pb.quran.surahNumber === surahNumber) {
        void playbackService.next(auto);
        return;
      }
      if (activeAyahNum < surahMeta.ayahCount) {
        goToAyah(activeAyahNum + 1, auto || playing);
      } else if (surahNumber < 114) {
        setSurahNumber(surahNumber + 1);
        setActiveAyahNum(1);
        void playbackService.loadQuranAyah(surahNumber + 1, 1, auto || playing, 0);
      }
    },
    [activeAyahNum, goToAyah, isQuranActive, pb.quran.surahNumber, playing, surahMeta.ayahCount, surahNumber],
  );

  const goPrevAyah = useCallback(() => {
    if (isQuranActive && pb.quran.surahNumber === surahNumber) {
      void playbackService.previous();
      return;
    }
    if (activeAyahNum > 1) {
      goToAyah(activeAyahNum - 1, playing);
    } else if (surahNumber > 1) {
      const prevMeta = SURAH_INDEX.find((s) => s.number === surahNumber - 1);
      const prevCount = prevMeta ? prevMeta.ayahCount : 1;
      setSurahNumber(surahNumber - 1);
      setActiveAyahNum(prevCount);
      void playbackService.loadQuranAyah(surahNumber - 1, prevCount, playing, 0);
    }
  }, [activeAyahNum, goToAyah, isQuranActive, pb.quran.surahNumber, playing, surahNumber]);

  const togglePlay = () => {
    setLocalErrorMsg(null);
    if (
      isQuranActive &&
      pb.quran.surahNumber === surahNumber &&
      pb.quran.ayahNumber === activeAyahNum &&
      pb.quran.reciter === prefs.reciter &&
      !pb.errorMsg
    ) {
      void playbackService.togglePlay();
    } else {
      void playbackService.loadQuranAyah(surahNumber, activeAyahNum, true, 0);
    }
  };

  const handleStartDownload = () => {
    if (!surahData) return;
    setLocalErrorMsg(null);
    void quranDownloadManager.startDownload(surahData, timingMeta ?? undefined);
  };

  const handleSeekSurah = useCallback(
    (seconds: number) => {
      if (isActiveThisSurah && pb.quran.isChapterMode) {
        playbackService.seekSurahTo(seconds);
        return;
      }
      if (activeTimings.length > 0) {
        const hit = findAyahAtTimeMs(activeTimings, seconds * 1000);
        const targetAyah = hit?.ayahNumber ?? 1;
        const offsetInAyah = hit?.ayahCurrentSec ?? 0;
        setActiveAyahNum(targetAyah);
        void playbackService.loadQuranAyah(surahNumber, targetAyah, playing, offsetInAyah);
      }
    },
    [activeTimings, isActiveThisSurah, pb.quran.isChapterMode, playing, surahNumber],
  );

  const handlePlayDownloaded = useCallback(
    (targetSurah: number, targetReciter: QuranReciterId) => {
      setLocalErrorMsg(null);
      if (targetReciter !== prefs.reciter) {
        onUpdate((prev) => ({
          ...prev,
          mediaCenter: {
            ...prev.mediaCenter,
            quranPrefs: {...prev.mediaCenter.quranPrefs, reciter: targetReciter},
          },
        }));
      }
      playbackService.syncQuranPrefs({
        reciter: targetReciter,
        translation: prefs.translation,
        repeatMode: prefs.repeatMode,
        rangeFrom: prefs.rangeFrom || 1,
        rangeTo: prefs.rangeTo || surahMeta.ayahCount,
        playbackRate: prefs.playbackRate || 1,
      });
      setSurahNumber(targetSurah);
      setActiveAyahNum(1);
      setSubTab('read');
      void playbackService.loadQuranAyah(targetSurah, 1, true, 0);
    },
    [onUpdate, prefs.reciter],
  );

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
    playbackService.setMemorizationLoop({
      id,
      surahNumber,
      fromAyah: from,
      toAyah: to,
      targetRepeats: memTargetRepeats,
      completedRepeats: 0,
    });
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
    playbackService.setSleepMinutes(next);
  };

  const filteredSurahs = useMemo(() => {
    const q = surahSearch.trim().toLowerCase();
    return SURAH_INDEX.filter((s) => {
      if (offlineOnlyFilter) {
        const ready = downloadItems.some(
          (d) =>
            d.surahNumber === s.number &&
            d.reciter === prefs.reciter &&
            d.status === 'completed' &&
            d.fileVerified,
        );
        if (!ready) return false;
      }
      if (!q) return true;
      return (
        String(s.number) === q ||
        s.nameEn.toLowerCase().includes(q) ||
        s.translationEn.toLowerCase().includes(q) ||
        s.nameAr.includes(q)
      );
    });
  }, [downloadItems, offlineOnlyFilter, prefs.reciter, surahSearch]);

  return (
    <div className="space-y-4">
      {/* Top Respectful Header Card */}
      <Card className="relative overflow-hidden p-5 bg-[#080B0A] border border-[var(--lg-accent-border)] text-[#F5F7F5] space-y-4">
        <SmartImage
          src={VISUAL_ASSETS.mosque.src}
          alt={lang === 'uz' ? VISUAL_ASSETS.mosque.altUz : VISUAL_ASSETS.mosque.altEn}
          objectPosition="center 45%"
          priority
          className="!absolute inset-0 w-full h-full"
          imgClassName="scale-[1.03]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#064E3B]/80 via-[#0C1511]/86 to-[#080B0A]/94"
        />
        <IslamicPatternOverlay opacity={0.1} />
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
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
            {currentDownload?.status === 'downloading' ? (
              <button
                type="button"
                onClick={() => quranDownloadManager.pauseDownload(prefs.reciter, surahNumber)}
                className="min-h-[40px] px-3 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                {currentDownloadPct}% · {lang === 'uz' ? 'Pauza' : 'Pause'}
              </button>
            ) : currentDownload?.status === 'paused' ? (
              <button
                type="button"
                onClick={() =>
                  void quranDownloadManager.resumeDownload(surahNumber, prefs.reciter, prefs.translation)
                }
                className="min-h-[40px] px-3 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {currentDownloadPct}% · {lang === 'uz' ? 'Davom' : 'Resume'}
              </button>
            ) : isCurrentSurahDownloaded ? (
              <button
                type="button"
                onClick={() => setSubTab('downloads')}
                className="min-h-[40px] px-3 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <WifiOff className="w-3.5 h-3.5" />
                {lang === 'uz' ? 'Oflayn tayyor' : 'Saved offline'}
                {currentDownload?.totalBytes ? ` · ${formatMediaSize(currentDownload.totalBytes)}` : ''}
              </button>
            ) : currentDownload?.status === 'failed' ? (
              <button
                type="button"
                onClick={() =>
                  void quranDownloadManager.retryDownload(surahNumber, prefs.reciter, prefs.translation)
                }
                className="min-h-[40px] px-3 rounded-xl bg-rose-500/20 border border-rose-400/35 text-rose-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {lang === 'uz' ? 'Qayta urinish' : 'Retry'}
              </button>
            ) : !reciterMeta.supportsOfflineDownload ? (
              <button
                type="button"
                onClick={() => setSubTab('downloads')}
                className="min-h-[40px] px-3 rounded-xl bg-amber-500/15 border border-amber-400/25 text-amber-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                {lang === 'uz' ? 'Faqat onlayn' : 'Online only'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartDownload}
                disabled={!surahData}
                className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {lang === 'uz' ? 'Oflayn yuklash' : 'Download'}
              </button>
            )}
          </div>
        </div>

        {/* Dedicated Surah + Ayah Progress Panel */}
        <QuranProgressPanel
          lang={lang}
          surahNameEn={surahMeta.nameEn}
          surahNumber={surahMeta.number}
          activeAyahNum={effectiveActiveAyah}
          ayahCount={surahMeta.ayahCount}
          isActiveThisSurah={isActiveThisSurah}
          isOfflineAudio={isOfflineAudio || isCurrentSurahDownloaded}
          isChapterMode={isActiveThisSurah && pb.quran.isChapterMode}
          syncMode={isActiveThisSurah ? pb.quran.syncMode : activeTimings.length > 0 ? 'chapter_exact' : 'none'}
          reciterSupportsChapterTiming={reciterSupportsChapterTiming}
          surahCurrentSec={isActiveThisSurah ? pb.quran.surahCurrentSec : 0}
          surahDurationSec={isActiveThisSurah ? pb.quran.surahDurationSec : 0}
          ayahCurrentSec={isActiveThisSurah ? pb.quran.ayahCurrentSec : 0}
          ayahDurationSec={isActiveThisSurah ? pb.quran.ayahDurationSec : 0}
          ayahPct={isActiveThisSurah ? pb.quran.ayahPct : 0}
          timings={activeTimings}
          onSeekSurah={handleSeekSurah}
          onSeekAyah={(sec) => playbackService.seekTo(sec)}
        />

        {/* Active Audio Controls */}
        <div className="relative z-10 space-y-3">
          {activeMemId && (
            <div className="text-center text-[11px] font-medium text-emerald-300 tabular-nums">
              {lang === 'uz'
                ? `Yodlash takrori: ${memLoopCount + 1}`
                : `Memorization loop: ${memLoopCount + 1}`}
            </div>
          )}

          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={goPrevAyah}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
              aria-label={lang === 'uz' ? 'Oldingi oyat' : 'Previous ayah'}
            >
              <SkipBack className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              className="w-16 h-16 rounded-full glass-btn-primary flex items-center justify-center shadow-xl cursor-pointer active:scale-95 transition-transform"
              aria-label={playing ? (lang === 'uz' ? 'Toʻxtatish' : 'Pause') : lang === 'uz' ? 'Ijro etish' : 'Play'}
            >
              {isQuranActive && (pb.isLoading || pb.isBuffering) && !playing ? (
                <Loader2 className="w-7 h-7 animate-spin" />
              ) : playing ? (
                <Pause className="w-7 h-7 fill-current" />
              ) : (
                <Play className="w-7 h-7 fill-current ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => goNextAyah(false)}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
              aria-label={lang === 'uz' ? 'Keyingi oyat' : 'Next ayah'}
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
                playbackService.setQuranRepeatMode(next);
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
                playbackService.setPlaybackRate(next);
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
            {id: 'read', uz: 'Qurʼon matni', en: 'Quran Text'},
            {id: 'transcript', uz: 'Transkript', en: 'Transcript'},
            {id: 'surahs', uz: '114 Sura', en: '114 Surahs'},
            {
              id: 'downloads',
              uz: `Oflayn${verifiedDownloadsCount > 0 ? ` (${verifiedDownloadsCount})` : ''}`,
              en: `Offline${verifiedDownloadsCount > 0 ? ` (${verifiedDownloadsCount})` : ''}`,
            },
            {
              id: 'bookmarks',
              uz: `Belgi & Izoh (${mc.quranBookmarks.length + mc.quranNotes.length})`,
              en: `Marks & Notes (${mc.quranBookmarks.length + mc.quranNotes.length})`,
            },
            {id: 'memorize', uz: 'Yodlash', en: 'Memorize'},
          ] as {id: QuranSubTab; uz: string; en: string}[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap flex items-center gap-1.5 cursor-pointer transition-colors ${
              subTab === tab.id
                ? 'bg-emerald-600 text-white'
                : 'glass-card text-slate-600 dark:text-[#A7B3AC] hover:text-slate-900 dark:hover:text-[#F5F7F5]'
            }`}
          >
            {tab.id === 'transcript' && <FileText className="w-3.5 h-3.5" />}
            {tab.id === 'downloads' && <HardDrive className="w-3.5 h-3.5" />}
            <span>{lang === 'uz' ? tab.uz : tab.en}</span>
          </button>
        ))}
      </div>

      {displayedErrorMsg && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-200">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{displayedErrorMsg}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setLocalErrorMsg(null);
                playbackService.clearError();
                if (!surahData) {
                  setReloadNonce((n) => n + 1);
                } else {
                  void playbackService.loadQuranAyah(surahNumber, effectiveActiveAyah, true, 0);
                }
              }}
              className="min-h-[32px] px-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-white font-medium whitespace-nowrap inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {lang === 'uz' ? 'Qayta urinish' : 'Retry'}
            </button>
            {verifiedDownloadsCount > 0 && (
              <button
                type="button"
                onClick={() => setSubTab('downloads')}
                className="min-h-[32px] px-2.5 rounded-lg bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 font-medium whitespace-nowrap cursor-pointer"
              >
                {lang === 'uz' ? `Oflayn suralar (${verifiedDownloadsCount})` : `Offline surahs (${verifiedDownloadsCount})`}
              </button>
            )}
          </div>
        </div>
      )}

      {/* TAB: Quran Text (Read & Listen) */}
      {subTab === 'read' && (
        <div className="space-y-3">
          {!reciterSupportsChapterTiming && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200/90">
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
                <span>
                  {lang === 'uz'
                    ? `${reciterMeta.name} faqat onlayn oyatma-oyat rejimida ishlaydi. Oflayn yuklash va aniq transkript sinxronizatsiyasi uchun Alafasy, Husary yoki Abdul Basit qorisini tanlang.`
                    : `${reciterMeta.name} is online per-ayah only. Switch to Alafasy, Husary, or Abdul Basit for offline downloads and exact transcript sync.`}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    mediaCenter: {
                      ...prev.mediaCenter,
                      quranPrefs: {...prev.mediaCenter.quranPrefs, reciter: 'ar.alafasy'},
                    },
                  }))
                }
                className="min-h-[32px] px-2.5 rounded-lg bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 font-medium whitespace-nowrap cursor-pointer"
              >
                {lang === 'uz' ? 'Alafasy ga oʻtish' : 'Use Alafasy'}
              </button>
            </div>
          )}

          {loadingSurah ? (
            <Card className="p-10 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
              <p className="text-xs">{lang === 'uz' ? 'Tasdiqlangan matn yuklanmoqda...' : 'Loading verified Quran text...'}</p>
            </Card>
          ) : surahData ? (
            <>
              <div className="space-y-2.5">
                {surahData.ayahs.map((ayah) => {
                  const isActive = effectiveActiveAyah === ayah.numberInSurah;
                  const timing = timingsByAyah.get(ayah.numberInSurah);
                  const isBookmarked = mc.quranBookmarks.some(
                    (b) => b.surahNumber === surahNumber && b.ayahNumberInSurah === ayah.numberInSurah,
                  );
                  const note = mc.quranNotes.find(
                    (n) => n.surahNumber === surahNumber && n.ayahNumberInSurah === ayah.numberInSurah,
                  );
                  return (
                    <div
                      key={ayah.globalNumber}
                      ref={(el) => setAyahRef(ayah.numberInSurah, el)}
                      className={`rounded-2xl border p-4 space-y-3 transition-colors duration-300 ${
                        isActive
                          ? 'bg-emerald-500/[0.12] border-emerald-500/40 border-r-[3px] border-r-emerald-400'
                          : 'glass-card border-slate-200 dark:border-white/[0.08] hover:border-emerald-500/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold tabular-nums transition-colors ${
                              isActive
                                ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
                                : 'text-emerald-600 dark:text-emerald-400/90'
                            }`}
                          >
                            {surahData.number}:{ayah.numberInSurah}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-[#748078] tabular-nums">
                            {lang === 'uz' ? `Juz ${ayah.juz}` : `Juz ${ayah.juz}`}
                            {timing ? ` · ${formatMediaClock(timing.startMs / 1000)}` : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => goToAyah(ayah.numberInSurah, true)}
                            className={`min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                              isActive && playing
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'text-emerald-500 hover:bg-emerald-500/10'
                            }`}
                            aria-label={lang === 'uz' ? 'Oyatni ijro etish' : 'Play ayah'}
                          >
                            {isActive && playing ? (
                              <Pause className="w-4 h-4 fill-current" />
                            ) : (
                              <Play className="w-4 h-4 fill-current" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleBookmark(ayah.numberInSurah)}
                            className={`min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center hover:bg-white/5 cursor-pointer ${
                              isBookmarked ? 'text-amber-400' : 'text-slate-400'
                            }`}
                            aria-label="Bookmark ayah"
                          >
                            <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openNoteEditor(ayah.numberInSurah)}
                            className={`min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center hover:bg-white/5 cursor-pointer ${
                              note ? 'text-emerald-400' : 'text-slate-400'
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
                        onClick={() => goToAyah(ayah.numberInSurah, true)}
                        className={`font-arabic text-right leading-[2.15] select-text cursor-pointer transition-colors ${
                          isActive
                            ? 'text-slate-950 dark:text-[#F5F7F5]'
                            : 'text-slate-900 dark:text-[#DCE5DF]'
                        }`}
                        style={{fontSize: `${prefs.arabicFontSize || 28}px`}}
                      >
                        {ayah.textAr}
                      </p>

                      {prefs.showTranslation && ayah.translation && (
                        <p
                          className={`text-sm leading-relaxed border-t pt-2.5 ${
                            isActive
                              ? 'border-emerald-500/25 text-slate-800 dark:text-[#E6EEE9]'
                              : 'border-slate-100 dark:border-white/[0.08] text-slate-600 dark:text-[#A7B3AC]'
                          }`}
                        >
                          {ayah.translation}
                        </p>
                      )}

                      {note && (
                        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-2.5 text-xs text-emerald-800 dark:text-emerald-200">
                          <span className="font-semibold">{lang === 'uz' ? 'Shaxsiy izoh: ' : 'Note: '}</span>
                          {note.content}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Verified Source Attribution & Tafsir Transparency */}
              <Card className="p-3.5 text-[11px] text-slate-500 dark:text-[#A7B3AC] space-y-1">
                <p>
                  <strong className="text-slate-700 dark:text-[#F5F7F5]">{lang === 'uz' ? 'Manba:' : 'Source:'}</strong>{' '}
                  Al-Qurʼon al-Karim (quran-uthmani, oʻzgartirilmagan asl arabcha matn) · {reciterMeta.name} ({reciterMeta.sourceLabel})
                </p>
                {timingMeta && (
                  <p>
                    <strong className="text-slate-700 dark:text-[#F5F7F5]">{lang === 'uz' ? 'Tayming:' : 'Timings:'}</strong>{' '}
                    {reciterMeta.timingSourceLabel}
                  </p>
                )}
                {prefs.translation !== 'none' && (
                  <p>
                    <strong className="text-slate-700 dark:text-[#F5F7F5]">{lang === 'uz' ? 'Tarjima:' : 'Translation:'}</strong>{' '}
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

      {/* TAB: Synchronized Transcript View */}
      {subTab === 'transcript' && (
        <div className="space-y-3">
          {/* Transcript Display Controls */}
          <Card className="p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-[#F5F7F5]">
                {lang === 'uz' ? 'Sinxron transkript' : 'Synchronized Transcript'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-[#748078]">
                {lang === 'uz'
                  ? 'Istalgan oyatga bosib aynan oʻsha joyidan tinglang.'
                  : 'Tap any ayah row to jump directly to its timestamp.'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleTransliteration}
                className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                  showTransliteration
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                    : 'bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-[#A7B3AC]'
                }`}
              >
                {lang === 'uz' ? 'Talaffuz' : 'Translit.'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    mediaCenter: {
                      ...prev.mediaCenter,
                      quranPrefs: {
                        ...prev.mediaCenter.quranPrefs,
                        showTranslation: !prev.mediaCenter.quranPrefs.showTranslation,
                      },
                    },
                  }))
                }
                className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                  prefs.showTranslation
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                    : 'bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-[#A7B3AC]'
                }`}
              >
                {lang === 'uz' ? 'Tarjima' : 'Trans.'}
              </button>
            </div>
          </Card>

          {!reciterSupportsChapterTiming && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200/90">
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
                <span>
                  {lang === 'uz'
                    ? `${reciterMeta.name} uchun aniq millisekund tayming xaritasi yoʻq (faqat onlayn). Aniq sinxron va oflayn transkript uchun Alafasy, Husary yoki Abdul Basit qorisini tanlang.`
                    : `Exact millisecond timestamps are unavailable for ${reciterMeta.name}. Switch to Alafasy, Husary, or Abdul Basit for synced offline transcript.`}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    mediaCenter: {
                      ...prev.mediaCenter,
                      quranPrefs: {...prev.mediaCenter.quranPrefs, reciter: 'ar.alafasy'},
                    },
                  }))
                }
                className="min-h-[32px] px-2.5 rounded-lg bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 font-medium whitespace-nowrap cursor-pointer"
              >
                {lang === 'uz' ? 'Alafasy ga oʻtish' : 'Use Alafasy'}
              </button>
            </div>
          )}

          {loadingSurah ? (
            <Card className="p-10 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
              <p className="text-xs">{lang === 'uz' ? 'Transkript tayyorlanmoqda...' : 'Preparing synchronized transcript...'}</p>
            </Card>
          ) : surahData ? (
            <Card className="divide-y divide-slate-100 dark:divide-white/[0.06] overflow-hidden">
              {surahData.ayahs.map((ayah) => {
                const isActive = effectiveActiveAyah === ayah.numberInSurah;
                const timing = timingsByAyah.get(ayah.numberInSurah);
                return (
                  <div
                    key={ayah.globalNumber}
                    ref={(el) => setAyahRef(ayah.numberInSurah, el)}
                    role="button"
                    tabIndex={0}
                    onClick={() => goToAyah(ayah.numberInSurah, true)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        goToAyah(ayah.numberInSurah, true);
                      }
                    }}
                    className={`p-3.5 sm:p-4 flex items-start gap-3 cursor-pointer transition-colors duration-300 text-left ${
                      isActive
                        ? 'bg-emerald-500/[0.12] border-r-[3px] border-r-emerald-400'
                        : 'hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    {/* Ayah Number + Exact Timestamp Column */}
                    <div className="w-14 shrink-0 flex flex-col items-center gap-1 pt-1">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold tabular-nums ${
                          isActive
                            ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/40'
                            : 'bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-[#A7B3AC]'
                        }`}
                      >
                        {ayah.numberInSurah}
                      </span>
                      {timing && (
                        <span
                          className={`text-[10px] tabular-nums ${
                            isActive ? 'text-emerald-300 font-medium' : 'text-slate-400 dark:text-[#748078]'
                          }`}
                        >
                          {formatMediaClock(timing.startMs / 1000)}
                        </span>
                      )}
                    </div>

                    {/* Synchronized Arabic + Verified Transliteration + Optional Translation */}
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <p
                        dir="rtl"
                        className={`font-arabic text-right leading-[2] ${
                          isActive
                            ? 'text-slate-950 dark:text-[#F5F7F5]'
                            : 'text-slate-800 dark:text-[#DCE5DF]'
                        }`}
                        style={{fontSize: `${Math.max(20, (prefs.arabicFontSize || 28) - 4)}px`}}
                      >
                        {ayah.textAr}
                      </p>
                      {showTransliteration && ayah.transliteration && (
                        <p
                          className={`text-xs italic leading-relaxed ${
                            isActive
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-slate-500 dark:text-[#A7B3AC]'
                          }`}
                        >
                          {ayah.transliteration}
                        </p>
                      )}
                      {prefs.showTranslation && ayah.translation && (
                        <p
                          className={`text-xs leading-relaxed ${
                            isActive
                              ? 'text-slate-700 dark:text-[#DCE5DF]'
                              : 'text-slate-500 dark:text-[#748078]'
                          }`}
                        >
                          {ayah.translation}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </Card>
          ) : null}
        </div>
      )}

      {/* TAB: Offline Downloads */}
      {subTab === 'downloads' && (
        <QuranDownloadsPanel
          lang={lang}
          currentSurahNumber={surahNumber}
          currentReciter={prefs.reciter}
          currentTranslation={prefs.translation}
          canStartCurrent={Boolean(surahData)}
          onStartCurrentDownload={handleStartDownload}
          onPlayDownloaded={handlePlayDownloaded}
          onSwitchReciter={(rec) =>
            onUpdate((prev) => ({
              ...prev,
              mediaCenter: {
                ...prev.mediaCenter,
                quranPrefs: {...prev.mediaCenter.quranPrefs, reciter: rec},
              },
            }))
          }
        />
      )}

      {/* TAB: All 114 Surahs */}
      {subTab === 'surahs' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={surahSearch}
                onChange={(e) => setSurahSearch(e.target.value)}
                placeholder={lang === 'uz' ? 'Sura nomi yoki raqami (1–114)...' : 'Search surah name or number (1–114)...'}
                className={`${inputCls} pl-9`}
              />
            </div>
            <button
              type="button"
              onClick={() => setOfflineOnlyFilter((v) => !v)}
              className={`min-h-[42px] px-3 rounded-xl border text-xs font-medium whitespace-nowrap flex items-center gap-1.5 cursor-pointer transition-colors ${
                offlineOnlyFilter
                  ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                  : 'glass-surface border-slate-200 dark:border-white/[0.09] text-slate-600 dark:text-[#A7B3AC]'
              }`}
            >
              <WifiOff className="w-3.5 h-3.5" />
              <span>{lang === 'uz' ? 'Oflayn' : 'Offline'}</span>
            </button>
          </div>

          {filteredSurahs.length === 0 ? (
            <Card className="p-6 text-center space-y-2">
              <WifiOff className="w-6 h-6 mx-auto text-emerald-400/60" />
              <p className="text-xs text-slate-500 dark:text-[#A7B3AC]">
                {offlineOnlyFilter
                  ? lang === 'uz'
                    ? 'Hali bu qori uchun oflayn suralar yuklab olinmagan.'
                    : 'No offline surahs downloaded for this reciter yet.'
                  : lang === 'uz'
                  ? 'Hech qanday sura topilmadi.'
                  : 'No surahs matched your search.'}
              </p>
            </Card>
          ) : (
            <div className="grid sm:grid-cols-2 gap-2">
              {filteredSurahs.map((s) => {
                const dl = downloadItems.find(
                  (d) => d.id === quranDownloadId(prefs.reciter, s.number),
                );
                const downloaded = Boolean(dl?.status === 'completed' && dl.fileVerified);
                const isDownloading = dl?.status === 'downloading';
                const isPaused = dl?.status === 'paused';
                const isFailed = dl?.status === 'failed';
                const pct = dl
                  ? dl.status === 'completed'
                    ? 100
                    : dl.mode === 'chapter' && dl.totalBytes > 0
                    ? Math.min(99, Math.round((dl.downloadedBytes / dl.totalBytes) * 100))
                    : dl.mode === 'per_ayah' && dl.totalAyahs > 0
                    ? Math.min(99, Math.round((dl.completedAyahs / dl.totalAyahs) * 100))
                    : 0
                  : 0;
                const active = s.number === surahNumber;
                const statusLabel = downloaded
                  ? `${lang === 'uz' ? 'Yuklab olingan' : 'Downloaded'}${dl?.totalBytes ? ` · ${formatMediaSize(dl.totalBytes)}` : ''}`
                  : isDownloading
                  ? `${lang === 'uz' ? 'Yuklanmoqda' : 'Downloading'} ${pct}%`
                  : isPaused
                  ? `${lang === 'uz' ? 'Toʻxtatilgan' : 'Paused'} ${pct}%`
                  : isFailed
                  ? lang === 'uz'
                    ? 'Xatolik'
                    : 'Failed'
                  : lang === 'uz'
                  ? 'Yuklanmagan'
                  : 'Not Downloaded';

                return (
                  <div
                    key={s.number}
                    className={`p-3 rounded-2xl border space-y-2 transition-colors ${
                      active
                        ? 'border-emerald-500/60 bg-emerald-500/10'
                        : 'border-slate-200 dark:border-white/[0.09] glass-surface hover:border-emerald-500/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSurahNumber(s.number);
                          setActiveAyahNum(1);
                          setSubTab('read');
                        }}
                        className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                      >
                        <span className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-500 text-xs font-bold flex items-center justify-center tabular-nums shrink-0">
                          {s.number}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold truncate">{s.nameEn}</p>
                            <span
                              className="font-arabic text-base text-emerald-600 dark:text-emerald-300 shrink-0"
                              dir="rtl"
                            >
                              {s.nameAr}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-[#A7B3AC] truncate tabular-nums">
                            {s.ayahCount} {lang === 'uz' ? 'oyat' : 'ayahs'} ·{' '}
                            <span
                              className={
                                downloaded
                                  ? 'text-emerald-500 dark:text-emerald-400 font-medium'
                                  : isFailed
                                  ? 'text-rose-400 font-medium'
                                  : isDownloading || isPaused
                                  ? 'text-amber-400 font-medium'
                                  : 'text-slate-400 dark:text-[#748078]'
                              }
                            >
                              {statusLabel}
                            </span>
                          </p>
                        </div>
                      </button>

                      {/* Inline per-Surah Offline Download Controls */}
                      <div className="flex items-center gap-1 shrink-0">
                        {downloaded ? (
                          <button
                            type="button"
                            onClick={() => handlePlayDownloaded(s.number, prefs.reciter)}
                            aria-label={lang === 'uz' ? 'Oflayn ijro etish' : 'Play offline'}
                            className="min-w-[34px] min-h-[34px] rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 flex items-center justify-center cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        ) : isDownloading ? (
                          <>
                            <button
                              type="button"
                              onClick={() => quranDownloadManager.pauseDownload(prefs.reciter, s.number)}
                              aria-label={lang === 'uz' ? 'Pauza' : 'Pause download'}
                              className="min-w-[34px] min-h-[34px] rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 flex items-center justify-center cursor-pointer"
                            >
                              <Pause className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void quranDownloadManager.cancelDownload(prefs.reciter, s.number)
                              }
                              aria-label={lang === 'uz' ? 'Bekor qilish' : 'Cancel download'}
                              className="min-w-[34px] min-h-[34px] rounded-lg hover:bg-rose-500/15 text-slate-400 hover:text-rose-400 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : isPaused ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                void quranDownloadManager.resumeDownload(
                                  s.number,
                                  prefs.reciter,
                                  prefs.translation,
                                )
                              }
                              aria-label={lang === 'uz' ? 'Davom ettirish' : 'Resume download'}
                              className="min-w-[34px] min-h-[34px] rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 flex items-center justify-center cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void quranDownloadManager.cancelDownload(prefs.reciter, s.number)
                              }
                              aria-label={lang === 'uz' ? 'Bekor qilish' : 'Cancel download'}
                              className="min-w-[34px] min-h-[34px] rounded-lg hover:bg-rose-500/15 text-slate-400 hover:text-rose-400 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : isFailed ? (
                          <button
                            type="button"
                            onClick={() =>
                              void quranDownloadManager.retryDownload(
                                s.number,
                                prefs.reciter,
                                prefs.translation,
                              )
                            }
                            aria-label={lang === 'uz' ? 'Qayta urinish' : 'Retry download'}
                            className="min-w-[34px] min-h-[34px] rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 flex items-center justify-center cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        ) : reciterMeta.supportsOfflineDownload ? (
                          <button
                            type="button"
                            onClick={() =>
                              void quranDownloadManager
                                .startDownloadBySurah(s.number, prefs.reciter, prefs.translation)
                                .catch((err) =>
                                  setLocalErrorMsg(
                                    err instanceof Error
                                      ? err.message
                                      : lang === 'uz'
                                      ? 'Yuklashda xatolik.'
                                      : 'Download failed.',
                                  ),
                                )
                            }
                            aria-label={lang === 'uz' ? 'Surani yuklab olish' : 'Download surah'}
                            className="min-w-[34px] min-h-[34px] rounded-lg bg-white/5 hover:bg-emerald-500/15 text-slate-400 hover:text-emerald-400 flex items-center justify-center cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {(isDownloading || isPaused) && (
                      <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-[width] duration-200 ${
                            isPaused ? 'bg-amber-400' : 'bg-emerald-400'
                          }`}
                          style={{width: `${pct}%`}}
                        />
                      </div>
                    )}
                    {isFailed && dl?.errorMsg && (
                      <p className="text-[11px] text-rose-300 leading-snug">{dl.errorMsg}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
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
                      aria-label={lang === 'uz' ? 'Xatchoʻpni oʻchirish' : 'Delete bookmark'}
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
                        aria-label={lang === 'uz' ? 'Izohni oʻchirish' : 'Delete note'}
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
                <button
                  type="button"
                  onClick={() => playbackService.setMemorizationLoop(null)}
                  className={secondaryBtnCls}
                >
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
                        playbackService.setMemorizationLoop({
                          id: m.id,
                          surahNumber: m.surahNumber,
                          fromAyah: m.fromAyah,
                          toAyah: m.toAyah,
                          targetRepeats: m.targetRepeats,
                          completedRepeats: 0,
                        });
                        setActiveAyahNum(m.fromAyah);
                        setSubTab('read');
                        void playbackService.loadQuranAyah(m.surahNumber, m.fromAyah, true, 0);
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
                      aria-label={lang === 'uz' ? 'Yodlash sessiyasini oʻchirish' : 'Delete memorization session'}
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

      {/* Floating Resume Auto-Follow Button (shown only after manual scroll during playback) */}
      {autoFollowPaused && playing && (subTab === 'read' || subTab === 'transcript') && (
        <div className="fixed bottom-[calc(var(--os-dock-bottom)+var(--os-fab-size)+var(--os-chrome-gap))] lg:bottom-[calc(var(--os-desktop-dock-bottom)+var(--os-fab-size)+var(--os-chrome-gap))] right-4 lg:right-6 z-[41]">
          <button
            type="button"
            onClick={resumeAutoFollow}
            className="min-h-[38px] px-3.5 rounded-full glass-elevated border border-emerald-400/40 text-[var(--lg-accent-text)] text-xs font-medium shadow-lg flex items-center gap-1.5 cursor-pointer hover:bg-emerald-500/20 transition-colors"
          >
            <Crosshair className="w-3.5 h-3.5" />
            {lang === 'uz' ? 'Kuzatishni tiklash' : 'Follow active ayah'}
          </button>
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
