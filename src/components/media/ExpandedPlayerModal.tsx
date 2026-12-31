import React, {useRef, useState} from 'react';
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  ExternalLink,
  Headphones,
  ListMusic,
  Loader2,
  Moon,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  WifiOff,
} from 'lucide-react';
import {NavSection} from '../../types';
import {formatMediaClock} from '../../lib/mediaFiles';
import {playbackService} from '../../lib/playback/playbackService';
import {usePlayback} from '../../lib/playback/usePlayback';
import {VISUAL_ASSETS} from '../../lib/visualAssets';
import {IslamicPatternOverlay, SmartImage} from '../visuals';
import {useDialogA11y} from '../ui';

interface ExpandedPlayerModalProps {
  lang: 'uz' | 'en';
  onOpenMediaCenter: (target: NavSection) => void;
}

const QURAN_SPEEDS = [0.75, 1, 1.25, 1.5];
const MUSIC_SPEEDS = [0.75, 1, 1.25, 1.5, 2];
const SLEEP_OPTS = [0, 5, 10, 15, 30, 45, 60];

export const ExpandedPlayerModal: React.FC<ExpandedPlayerModalProps> = ({
  lang,
  onOpenMediaCenter,
}) => {
  const pb = usePlayback();
  const [showQueue, setShowQueue] = useState(false);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y({
    open: Boolean(pb.expandedOpen && pb.activeType),
    onClose: () => playbackService.setExpandedOpen(false),
    containerRef: panelRef,
  });

  if (!pb.expandedOpen || !pb.activeType) return null;

  const isQuran = pb.activeType === 'quran';
  const title = isQuran
    ? `${pb.quran.surahNumber}. ${pb.quran.surahNameEn}`
    : pb.music.currentTrack?.title ?? (lang === 'uz' ? 'Musiqa' : 'Music');
  const subtitle = isQuran
    ? `${pb.quran.ayahNumber}-${lang === 'uz' ? 'oyat' : 'ayah'} / ${pb.quran.ayahCount} · ${pb.quran.reciterName}`
    : `${pb.music.currentTrack?.artist || (lang === 'uz' ? 'Nomaʼlum ijrochi' : 'Unknown artist')}${pb.music.currentTrack?.album ? ` · ${pb.music.currentTrack.album}` : ''}`;
  const artwork = isQuran ? VISUAL_ASSETS.mosque.src : pb.music.currentTrack?.artworkDataUrl;
  const activeSpeed = isQuran ? pb.quran.playbackRate : pb.music.playbackRate;
  const speeds = isQuran ? QURAN_SPEEDS : MUSIC_SPEEDS;

  const cycleRepeat = () => {
    if (isQuran) {
      const order = ['off', 'ayah', 'range', 'surah'] as const;
      const next = order[(order.indexOf(pb.quran.repeatMode) + 1) % order.length];
      playbackService.setQuranRepeatMode(next);
    } else {
      const order = ['off', 'all', 'one'] as const;
      const next = order[(order.indexOf(pb.music.repeat) + 1) % order.length];
      playbackService.setMusicRepeat(next);
    }
  };

  const repeatLabel = isQuran
    ? pb.quran.repeatMode === 'ayah'
      ? lang === 'uz'
        ? 'Oyat'
        : 'Ayah'
      : pb.quran.repeatMode === 'range'
      ? lang === 'uz'
        ? 'Oraliq'
        : 'Range'
      : pb.quran.repeatMode === 'surah'
      ? lang === 'uz'
        ? 'Sura'
        : 'Surah'
      : lang === 'uz'
      ? 'Takror: Oʻchiq'
      : 'Repeat off'
    : pb.music.repeat === 'one'
    ? lang === 'uz'
      ? 'Bitta'
      : 'One'
    : pb.music.repeat === 'all'
    ? lang === 'uz'
      ? 'Hammasi'
      : 'All'
    : lang === 'uz'
    ? 'Takror: Oʻchiq'
    : 'Repeat off';

  const cycleSleep = () => {
    const currentMin = pb.sleepRemainingSec > 0 ? Math.ceil(pb.sleepRemainingSec / 60) : 0;
    const nextIdx = SLEEP_OPTS.findIndex((m) => m > currentMin);
    playbackService.setSleepMinutes(nextIdx >= 0 ? SLEEP_OPTS[nextIdx] : 0);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'uz' ? 'Kengaytirilgan media pleyer' : 'Expanded media player'}
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-md animate-view-enter"
      onClick={() => playbackService.setExpandedOpen(false)}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full sm:max-w-md max-h-dvh-92 overflow-y-auto rounded-t-[28px] sm:rounded-[28px] glass-elevated border border-[var(--lg-border-strong)] shadow-2xl"
      >
        {/* Top atmospheric visual header */}
        <div className="relative overflow-hidden h-56 bg-[#080B0A]">
          {artwork ? (
            <SmartImage
              src={artwork}
              alt={title}
              priority
              className="!absolute inset-0 w-full h-full"
              imgClassName="scale-[1.04]"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#064E3B] via-[#101613] to-[#080B0A]" />
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080B0A]/95 via-[#080B0A]/45 to-[#080B0A]/45"
          />
          {isQuran && <IslamicPatternOverlay opacity={0.12} />}

          {/* Header Bar */}
          <div className="relative z-10 p-4 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => playbackService.setExpandedOpen(false)}
              aria-label={lang === 'uz' ? 'Yopish' : 'Close'}
              className="w-10 h-10 rounded-full bg-black/35 hover:bg-black/55 backdrop-blur-md border border-white/15 text-[#F5F7F5] flex items-center justify-center cursor-pointer"
            >
              <ChevronDown className="w-5 h-5" />
            </button>
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#34D399]">
              {isQuran
                ? lang === 'uz'
                  ? 'Qurʼon · Doimiy ijro'
                  : 'Quran · Background Audio'
                : lang === 'uz'
                ? 'Musiqa · Doimiy ijro'
                : 'Music · Background Audio'}
            </span>
            <button
              type="button"
              onClick={() => {
                playbackService.setExpandedOpen(false);
                onOpenMediaCenter('media');
              }}
              aria-label={lang === 'uz' ? 'Media markaziga oʻtish' : 'Open Media Center'}
              className="w-10 h-10 rounded-full bg-black/35 hover:bg-black/55 backdrop-blur-md border border-white/15 text-[#F5F7F5] flex items-center justify-center cursor-pointer"
            >
              <ExternalLink className="w-4 h-4" />
            </button>
          </div>

          {/* Title overlay */}
          <div className="absolute inset-x-0 bottom-0 z-10 px-5 pb-4 space-y-1 text-[#F5F7F5]">
            <div className="flex items-center gap-2">
              {isQuran && pb.quran.surahNameAr ? (
                <h2 className="text-xl font-bold truncate">{title}</h2>
              ) : (
                <h2 className="text-xl font-bold truncate flex items-center gap-2">
                  {isQuran ? <BookOpen className="w-4 h-4 text-[#34D399]" /> : <Music className="w-4 h-4 text-[#34D399]" />}
                  <span className="truncate">{title}</span>
                </h2>
              )}
              {pb.isOffline && (
                <WifiOff
                  className="w-4 h-4 text-[#34D399] shrink-0"
                  aria-label={lang === 'uz' ? 'Oflayn' : 'Offline'}
                />
              )}
            </div>
            {isQuran && pb.quran.surahNameAr && (
              <p className="font-arabic text-xl text-[#34D399] leading-snug" dir="rtl">
                {pb.quran.surahNameAr}
              </p>
            )}
            <p className="text-xs text-[#DCE5DF]/85 truncate">{subtitle}</p>
          </div>
        </div>

        {/* Player Body */}
        <div className="p-5 space-y-5">
          {pb.errorMsg && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="flex-1">{pb.errorMsg}</span>
            </div>
          )}

          {/* Progress Scrubber */}
          <div className="space-y-2">
            <div className="space-y-1">
              {isQuran && (
                <div className="flex justify-between text-[10px] font-medium text-[var(--lg-text-muted)] uppercase tracking-wider">
                  <span>
                    {pb.quran.isChapterMode
                      ? lang === 'uz'
                        ? 'Sura taymlayni · Aniq sinxron'
                        : 'Surah timeline · Exact sync'
                      : lang === 'uz'
                      ? `${pb.quran.ayahNumber}-oyat (oyatma-oyat)`
                      : `Ayah ${pb.quran.ayahNumber} (per-ayah)`}
                  </span>
                  {pb.quran.isChapterMode && pb.durationSec > 0 && (
                    <span className="tabular-nums">
                      {Math.round((pb.currentSec / pb.durationSec) * 100)}%
                    </span>
                  )}
                </div>
              )}
              <input
                type="range"
                min={0}
                max={Math.max(1, pb.durationSec)}
                step={0.1}
                value={Math.min(pb.currentSec, Math.max(1, pb.durationSec))}
                onChange={(e) => playbackService.seekTo(Number(e.target.value))}
                aria-label={lang === 'uz' ? 'Ijro pozitsiyasi' : 'Playback position'}
                className="w-full accent-[var(--lg-accent)] cursor-pointer h-2"
              />
              <div className="flex justify-between text-[11px] font-medium text-[var(--lg-text-secondary)] tabular-nums">
                <span>{formatMediaClock(pb.currentSec)}</span>
                <span>{formatMediaClock(pb.durationSec)}</span>
              </div>
            </div>

            {isQuran && pb.quran.isChapterMode && (
              <div className="space-y-1 pt-0.5">
                <div className="flex justify-between text-[10px] text-[var(--lg-accent-text)] tabular-nums">
                  <span>
                    {pb.quran.ayahNumber}-{lang === 'uz' ? 'oyat' : 'ayah'} · {Math.round(pb.quran.ayahPct)}%
                  </span>
                  <span>
                    {formatMediaClock(pb.quran.ayahCurrentSec)} / {formatMediaClock(pb.quran.ayahDurationSec)}
                  </span>
                </div>
                <div className="w-full h-1 rounded-full bg-[var(--lg-surface-hover)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--lg-accent)] transition-[width] duration-150 ease-linear"
                    style={{width: `${pb.quran.ayahPct}%`}}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Primary Transport */}
          <div className="flex items-center justify-center gap-4">
            {!isQuran && (
              <button
                type="button"
                onClick={() => playbackService.setMusicShuffle(!pb.music.shuffle)}
                aria-label={lang === 'uz' ? 'Aralashtirish' : 'Shuffle'}
                className={`w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                  pb.music.shuffle
                    ? 'bg-[var(--lg-accent-soft)] text-[var(--lg-accent-text)] border border-[var(--lg-accent-border)]'
                    : 'text-[var(--lg-text-secondary)] hover:bg-[var(--lg-surface-hover)]'
                }`}
              >
                <Shuffle className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => void playbackService.previous()}
              aria-label={lang === 'uz' ? 'Oldingi' : 'Previous'}
              className="w-12 h-12 rounded-2xl glass-surface-subtle hover:bg-[var(--lg-surface-hover)] text-[var(--lg-text)] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            >
              <SkipBack className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => void playbackService.togglePlay()}
              aria-label={pb.isPlaying ? (lang === 'uz' ? 'Pauza' : 'Pause') : lang === 'uz' ? 'Ijro' : 'Play'}
              className="w-16 h-16 rounded-full bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)] flex items-center justify-center shadow-[0_12px_28px_-10px_var(--lg-accent)] cursor-pointer active:scale-95 transition-transform"
            >
              {pb.isBuffering || pb.isLoading ? (
                <Loader2 className="w-7 h-7 animate-spin" />
              ) : pb.isPlaying ? (
                <Pause className="w-7 h-7 fill-current" />
              ) : (
                <Play className="w-7 h-7 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void playbackService.next(false)}
              aria-label={lang === 'uz' ? 'Keyingi' : 'Next'}
              className="w-12 h-12 rounded-2xl glass-surface-subtle hover:bg-[var(--lg-surface-hover)] text-[var(--lg-text)] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            >
              <SkipForward className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              aria-label={repeatLabel}
              className={`w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                (isQuran ? pb.quran.repeatMode !== 'off' : pb.music.repeat !== 'off')
                  ? 'bg-[var(--lg-accent-soft)] text-[var(--lg-accent-text)] border border-[var(--lg-accent-border)]'
                  : 'text-[var(--lg-text-secondary)] hover:bg-[var(--lg-surface-hover)]'
              }`}
            >
              {(isQuran ? pb.quran.repeatMode === 'ayah' : pb.music.repeat === 'one') ? (
                <Repeat1 className="w-4 h-4" />
              ) : (
                <Repeat className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Quran Surah Quick Jump */}
          {isQuran && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={pb.quran.surahNumber <= 1}
                onClick={() => void playbackService.skipSurah(-1)}
                className="min-h-[40px] px-3 rounded-xl glass-surface-subtle text-xs font-medium text-[var(--lg-text)] disabled:opacity-40 cursor-pointer"
              >
                ← {lang === 'uz' ? 'Oldingi sura' : 'Prev Surah'}
              </button>
              <button
                type="button"
                disabled={pb.quran.surahNumber >= 114}
                onClick={() => void playbackService.skipSurah(1)}
                className="min-h-[40px] px-3 rounded-xl glass-surface-subtle text-xs font-medium text-[var(--lg-text)] disabled:opacity-40 cursor-pointer"
              >
                {lang === 'uz' ? 'Keyingi sura' : 'Next Surah'} →
              </button>
            </div>
          )}

          {/* Speed, Sleep, Headphone Policy & Queue */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--lg-border)]">
            <div className="flex items-center gap-1">
              {speeds.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => playbackService.setPlaybackRate(sp)}
                  className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold tabular-nums cursor-pointer transition-colors ${
                    activeSpeed === sp
                      ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                      : 'text-[var(--lg-text-secondary)] hover:bg-[var(--lg-surface-hover)]'
                  }`}
                >
                  {sp}×
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={cycleSleep}
                className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                  pb.sleepRemainingSec > 0
                    ? 'bg-[var(--lg-accent-soft)] text-[var(--lg-accent-text)]'
                    : 'text-[var(--lg-text-secondary)] hover:bg-[var(--lg-surface-hover)]'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                {pb.sleepRemainingSec > 0
                  ? formatMediaClock(pb.sleepRemainingSec)
                  : lang === 'uz'
                  ? 'Taymer'
                  : 'Sleep'}
              </button>

              {!isQuran && (
                <button
                  type="button"
                  onClick={() => setShowQueue((v) => !v)}
                  className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                    showQueue
                      ? 'bg-[var(--lg-accent-soft)] text-[var(--lg-accent-text)]'
                      : 'text-[var(--lg-text-secondary)] hover:bg-[var(--lg-surface-hover)]'
                  }`}
                >
                  <ListMusic className="w-3.5 h-3.5" />
                  {pb.music.queue.length}
                </button>
              )}
            </div>
          </div>

          {/* Headphone disconnect safety toggle */}
          <label className="flex items-center justify-between gap-3 text-xs text-[var(--lg-text-secondary)] cursor-pointer select-none pt-1">
            <span className="inline-flex items-center gap-2">
              <Headphones className="w-3.5 h-3.5 text-[var(--lg-accent-text)]" />
              {lang === 'uz'
                ? 'Naushnik uzilganda avtomatik pauza'
                : 'Pause when headphones disconnect'}
            </span>
            <input
              type="checkbox"
              checked={pb.pauseOnHeadphoneDisconnect}
              onChange={(e) => playbackService.setPauseOnHeadphoneDisconnect(e.target.checked)}
              className="accent-[var(--lg-accent)] w-4 h-4 cursor-pointer"
            />
          </label>

          {/* Expandable Music Queue (strictly separate from Quran) */}
          {!isQuran && showQueue && (
            <div className="space-y-1.5 max-h-48 overflow-y-auto pt-2 border-t border-[var(--lg-border)]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--lg-text-muted)]">
                {lang === 'uz' ? 'Musiqa navbati' : 'Music Queue'}
              </p>
              {pb.music.queue.length === 0 ? (
                <p className="text-xs text-[var(--lg-text-muted)] py-2">
                  {lang === 'uz' ? 'Navbat boʻsh.' : 'Queue is empty.'}
                </p>
              ) : (
                pb.music.queue.map((item) => {
                  const active = item.id === pb.music.currentItemId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void playbackService.playMusicTrack(item, true, 0)}
                      className={`w-full px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs cursor-pointer transition-colors ${
                        active
                          ? 'bg-[var(--lg-accent-soft)] text-[var(--lg-accent-text)] font-semibold'
                          : 'hover:bg-[var(--lg-surface-hover)] text-[var(--lg-text)]'
                      }`}
                    >
                      <span className="truncate">{item.title}</span>
                      <span className="text-[11px] opacity-75 tabular-nums shrink-0">
                        {formatMediaClock(item.durationSec)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
