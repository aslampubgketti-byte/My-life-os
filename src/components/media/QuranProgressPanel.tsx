import React from 'react';
import {AlertTriangle, CheckCircle2, Radio, WifiOff} from 'lucide-react';
import {formatMediaClock} from '../../lib/mediaFiles';
import {AyahTiming} from '../../lib/quranClient';

interface QuranProgressPanelProps {
  lang: 'uz' | 'en';
  surahNameEn: string;
  surahNumber: number;
  activeAyahNum: number;
  ayahCount: number;
  isActiveThisSurah: boolean;
  isOfflineAudio: boolean;
  isChapterMode: boolean;
  syncMode: 'chapter_exact' | 'per_ayah_discrete' | 'none';
  reciterSupportsChapterTiming: boolean;
  surahCurrentSec: number;
  surahDurationSec: number;
  ayahCurrentSec: number;
  ayahDurationSec: number;
  ayahPct: number;
  timings: AyahTiming[];
  onSeekSurah: (seconds: number) => void;
  onSeekAyah: (seconds: number) => void;
}

export const QuranProgressPanel: React.FC<QuranProgressPanelProps> = ({
  lang,
  surahNameEn,
  surahNumber,
  activeAyahNum,
  ayahCount,
  isActiveThisSurah,
  isOfflineAudio,
  isChapterMode,
  syncMode,
  reciterSupportsChapterTiming,
  surahCurrentSec,
  surahDurationSec,
  ayahCurrentSec,
  ayahDurationSec,
  ayahPct,
  timings,
  onSeekSurah,
  onSeekAyah,
}) => {
  const showExactSurahSeek =
    (isActiveThisSurah && isChapterMode && surahDurationSec > 0) ||
    (!isActiveThisSurah && timings.length > 0 && timings[timings.length - 1].endMs > 0);

  const effectiveSurahDur =
    isActiveThisSurah && isChapterMode && surahDurationSec > 0
      ? surahDurationSec
      : timings.length > 0
      ? timings[timings.length - 1].endMs / 1000
      : 0;

  const effectiveSurahCur = isActiveThisSurah && isChapterMode ? surahCurrentSec : 0;
  const surahPct =
    effectiveSurahDur > 0 ? Math.min(100, Math.max(0, (effectiveSurahCur / effectiveSurahDur) * 100)) : 0;

  const activeTiming = timings.find((t) => t.ayahNumber === activeAyahNum);
  const effectiveAyahDur = isActiveThisSurah && ayahDurationSec > 0
    ? ayahDurationSec
    : activeTiming
    ? activeTiming.durationMs / 1000
    : 0;
  const effectiveAyahCur = isActiveThisSurah ? ayahCurrentSec : 0;
  const effectiveAyahPct = isActiveThisSurah
    ? ayahPct
    : 0;

  const isExactSynced =
    (isActiveThisSurah && syncMode === 'chapter_exact') ||
    (!isActiveThisSurah && reciterSupportsChapterTiming && timings.length === ayahCount);

  return (
    <div className="relative z-10 rounded-2xl bg-black/35 backdrop-blur-md border border-white/10 p-3.5 space-y-3">
      {/* Top Info & Sync Status Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 font-semibold tabular-nums shrink-0">
            {surahNumber}:{activeAyahNum} / {ayahCount}
          </span>
          <span className="text-[#F5F7F5] font-medium truncate">
            {surahNameEn}
          </span>
          {isOfflineAudio && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 text-[10px] font-medium shrink-0">
              <WifiOff className="w-3 h-3" />
              {lang === 'uz' ? 'Oflayn' : 'Offline'}
            </span>
          )}
        </div>

        {/* Honest Timing Sync Status Indicator */}
        {isExactSynced ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-300/90">
            <CheckCircle2 className="w-3 h-3" />
            {lang === 'uz' ? 'Aniq sinxron (Quran.com)' : 'Exact sync (Quran.com)'}
          </span>
        ) : reciterSupportsChapterTiming && isActiveThisSurah && syncMode === 'per_ayah_discrete' ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-200/90">
            <Radio className="w-3 h-3" />
            {lang === 'uz' ? 'Oyatma-oyat rejim' : 'Per-ayah mode'}
          </span>
        ) : !reciterSupportsChapterTiming ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-200/90">
            <AlertTriangle className="w-3 h-3" />
            {lang === 'uz'
              ? 'Aniq sura taymingi qoʻllab-quvvatlanmaydi'
              : 'Exact chapter timing unavailable'}
          </span>
        ) : null}
      </div>

      {/* Overall Surah Playback Progress (only shown when verified chapter timings exist) */}
      {showExactSurahSeek ? (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[#A7B3AC] tabular-nums">
            <span>
              {lang === 'uz' ? 'Sura boʻyicha umumiy' : 'Surah timeline'} · {Math.round(surahPct)}%
            </span>
            <span>
              {formatMediaClock(effectiveSurahCur)} / {formatMediaClock(effectiveSurahDur)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(1, effectiveSurahDur)}
            step={0.1}
            value={Math.min(effectiveSurahCur, Math.max(1, effectiveSurahDur))}
            onChange={(e) => onSeekSurah(Number(e.target.value))}
            aria-label={lang === 'uz' ? 'Sura ijro pozitsiyasi' : 'Surah playback position'}
            className="w-full h-1.5 accent-emerald-400 cursor-pointer"
          />
        </div>
      ) : null}

      {/* Separate Ayah-Level Progress Bar (never confused with Surah progress) */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px] text-[#A7B3AC] tabular-nums">
          <span className="text-emerald-300/90 font-medium">
            {activeAyahNum}-{lang === 'uz' ? 'oyat' : 'ayah'}
            {effectiveAyahDur > 0 ? ` · ${Math.round(effectiveAyahPct)}%` : ''}
          </span>
          <span>
            {formatMediaClock(effectiveAyahCur)} / {formatMediaClock(effectiveAyahDur)}
          </span>
        </div>

        {!isChapterMode && isActiveThisSurah && effectiveAyahDur > 0 ? (
          <input
            type="range"
            min={0}
            max={Math.max(1, effectiveAyahDur)}
            step={0.1}
            value={Math.min(effectiveAyahCur, Math.max(1, effectiveAyahDur))}
            onChange={(e) => onSeekAyah(Number(e.target.value))}
            aria-label={lang === 'uz' ? 'Oyat ijro pozitsiyasi' : 'Ayah playback position'}
            className="w-full h-1.5 accent-emerald-400 cursor-pointer"
          />
        ) : (
          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-400/90 transition-[width] duration-150 ease-linear"
              style={{width: `${effectiveAyahPct}%`}}
            />
          </div>
        )}
      </div>
    </div>
  );
};
