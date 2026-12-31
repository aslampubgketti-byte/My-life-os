import React, {useEffect, useRef} from 'react';
import {
  BookOpen,
  ChevronUp,
  Loader2,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import {formatMediaClock} from '../../lib/mediaFiles';
import {playbackService} from '../../lib/playback/playbackService';
import {usePlayback} from '../../lib/playback/usePlayback';
import {VISUAL_ASSETS} from '../../lib/visualAssets';
import {SmartImage} from '../visuals';

interface GlobalMiniPlayerProps {
  lang: 'uz' | 'en';
}

export const GlobalMiniPlayer: React.FC<GlobalMiniPlayerProps> = ({lang}) => {
  const pb = usePlayback();
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!pb.activeType) return;
    const el = rootRef.current;
    if (!el) return;
    const root = document.documentElement;
    const syncHeight = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      if (h > 0) {
        root.style.setProperty('--os-mini-player-height', `${h}px`);
      }
    };
    syncHeight();
    if (typeof ResizeObserver === 'undefined') {
      return () => {
        root.style.removeProperty('--os-mini-player-height');
      };
    }
    const observer = new ResizeObserver(syncHeight);
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--os-mini-player-height');
    };
  }, [pb.activeType]);

  if (!pb.activeType) return null;

  const isQuran = pb.activeType === 'quran';
  const title = isQuran
    ? `${pb.quran.surahNumber}. ${pb.quran.surahNameEn}`
    : pb.music.currentTrack?.title ?? (lang === 'uz' ? 'Musiqa' : 'Music');
  const subtitle = isQuran
    ? `${pb.quran.ayahNumber}-${lang === 'uz' ? 'oyat' : 'ayah'} · ${pb.quran.reciterName}`
    : pb.music.currentTrack?.artist || (lang === 'uz' ? 'Nomaʼlum ijrochi' : 'Unknown artist');
  const artwork = isQuran ? VISUAL_ASSETS.mosque.src : pb.music.currentTrack?.artworkDataUrl;
  const pct =
    pb.durationSec > 0 ? Math.min(100, Math.max(0, (pb.currentSec / pb.durationSec) * 100)) : 0;

  return (
    <div
      ref={rootRef}
      role="region"
      aria-label={lang === 'uz' ? 'Doimiy audio pleyer' : 'Persistent audio player'}
      className="fixed bottom-[var(--os-mini-player-bottom)] lg:bottom-[var(--os-desktop-mini-player-bottom)] left-3 right-3 lg:left-auto lg:right-5 lg:w-[392px] z-[42] pointer-events-auto animate-view-enter"
    >
      <div className="relative overflow-hidden rounded-[20px] glass-elevated border border-[var(--lg-border-strong)] shadow-[0_14px_38px_-14px_rgba(0,0,0,0.45)]">
        {/* Hairline live progress indicator along top edge */}
        <div className="absolute inset-x-0 top-0 h-[2.5px] bg-[var(--lg-surface-hover)]">
          <div
            className="h-full bg-[var(--lg-accent)] transition-[width] duration-200 ease-linear"
            style={{width: `${pct}%`}}
          />
        </div>

        <div className="px-2.5 py-2 pt-2.5 flex items-center gap-2.5">
          {/* Open Expanded Player Area */}
          <button
            type="button"
            onClick={() => playbackService.setExpandedOpen(true)}
            className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer group"
            aria-label={lang === 'uz' ? 'Kengaytirilgan pleyerni ochish' : 'Open expanded player'}
          >
            <div className="w-10 h-10 rounded-[12px] overflow-hidden shrink-0 border border-[var(--lg-border)] bg-[var(--lg-accent-soft)] flex items-center justify-center">
              {artwork ? (
                <SmartImage
                  src={artwork}
                  alt={title}
                  className="w-full h-full"
                  fallbackIcon={
                    isQuran ? (
                      <BookOpen className="w-4 h-4 text-[var(--lg-accent-text)]" />
                    ) : (
                      <Music className="w-4 h-4 text-[var(--lg-accent-text)]" />
                    )
                  }
                />
              ) : isQuran ? (
                <BookOpen className="w-4 h-4 text-[var(--lg-accent-text)]" />
              ) : (
                <Music className="w-4 h-4 text-[var(--lg-accent-text)]" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <p className="text-[13px] font-semibold text-[var(--lg-text)] truncate group-hover:text-[var(--lg-accent-text)] transition-colors">
                  {title}
                </p>
                <ChevronUp className="w-3.5 h-3.5 text-[var(--lg-text-muted)] shrink-0 opacity-70" />
              </div>
              <p className="text-[11px] text-[var(--lg-text-secondary)] truncate tabular-nums">
                {pb.errorMsg
                  ? pb.errorMsg
                  : `${subtitle} · ${formatMediaClock(pb.currentSec)} / ${formatMediaClock(pb.durationSec)}`}
              </p>
            </div>
          </button>

          {/* Compact Transport Controls */}
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => void playbackService.previous()}
              aria-label={lang === 'uz' ? 'Oldingi' : 'Previous'}
              className="w-8 h-8 rounded-xl flex items-center justify-center text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)] hover:bg-[var(--lg-surface-hover)] cursor-pointer transition-colors"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => void playbackService.togglePlay()}
              aria-label={pb.isPlaying ? (lang === 'uz' ? 'Pauza' : 'Pause') : lang === 'uz' ? 'Ijro' : 'Play'}
              className="w-9 h-9 rounded-xl bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)] flex items-center justify-center shadow-sm cursor-pointer active:scale-95 transition-transform"
            >
              {pb.isBuffering || pb.isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : pb.isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => void playbackService.next(false)}
              aria-label={lang === 'uz' ? 'Keyingi' : 'Next'}
              className="w-8 h-8 rounded-xl flex items-center justify-center text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)] hover:bg-[var(--lg-surface-hover)] cursor-pointer transition-colors"
            >
              <SkipForward className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => playbackService.stop()}
              aria-label={lang === 'uz' ? 'Toʻxtatish va yopish' : 'Stop and close'}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--lg-text-muted)] hover:text-red-500 cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
