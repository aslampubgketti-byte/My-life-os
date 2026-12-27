/**
 * Centralized Audio Playback Service (Single Source of Truth).
 *
 * Fixes Issue #14: Previously MusicPlayerView and QuranPlayerView each mounted
 * their own <audio> elements inside MediaCenterView, causing playback to die
 * instantly on navigation away from Media Center.
 *
 * Now ONE singleton service outside React owns:
 * - The single active audio engine (preventing duplicate overlapping playback)
 * - Native AndroidX Media3 bridge delegation when running inside Capacitor APK
 * - Full Web MediaSession API lock-screen & notification metadata/controls
 * - Completely independent Quran Queue Manager and Music Queue Manager states
 * - Automatic retry on transient network interruptions (preserving position & queue)
 * - Persistent state saving (never auto-resumes unexpectedly on cold boot)
 * - Optional Web Audio 3-band EQ graph for Music
 * - Sleep timer managed centrally so it fires even on other screens
 */

import {QuranReciterId, QuranTranslationId} from '../../types';
import {SURAH_INDEX} from '../../data/surahIndex';
import {getMediaBlob} from '../mediaFiles';
import {registerMediaChannel, releaseAudioFocus, requestAudioFocus} from '../mediaCoordinator';
import {
  AyahTiming,
  fetchSurahTimingMetadata,
  fetchSurahVerified,
  findAyahAtTimeMs,
  LoadedSurah,
  QURAN_RECITERS,
  resolveAyahAudioSource,
  resolveSurahChapterAudioSource,
  SurahTimingMetadata,
} from '../quranClient';
import {VISUAL_ASSETS} from '../visualAssets';
import {
  getNativeMediaPlugin,
  isNativeMediaAvailable,
  NativePlaybackStateEvent,
} from './nativeAudioBridge';
import {
  loadPlaybackSnapshot,
  MusicQueueEntry,
  MusicRepeatMode,
  PersistedPlaybackSnapshot,
  PlaybackType,
  QuranRepeatMode,
  savePlaybackSnapshot,
} from './playbackRepository';

export interface ActiveMemorizationLoop {
  id: string;
  surahNumber: number;
  fromAyah: number;
  toAyah: number;
  targetRepeats: number;
  completedRepeats: number;
}

export interface PlaybackSnapshot {
  activeType: PlaybackType | null;
  isPlaying: boolean;
  isBuffering: boolean;
  isLoading: boolean;
  isOffline: boolean;
  isNativeBackend: boolean;
  currentSec: number;
  durationSec: number;
  errorMsg: string | null;
  retryAttempt: number;
  expandedOpen: boolean;
  sleepEndsAt: number | null;
  sleepRemainingSec: number;
  pauseOnHeadphoneDisconnect: boolean;
  // Independent Music state
  music: {
    queue: MusicQueueEntry[];
    currentItemId: string | null;
    currentTrack: MusicQueueEntry | null;
    positionSec: number;
    durationSec: number;
    shuffle: boolean;
    repeat: MusicRepeatMode;
    playbackRate: number;
    eqEnabled: boolean;
    eqBass: number;
    eqMid: number;
    eqTreble: number;
    eqError: string | null;
  };
  // Independent Quran state
  quran: {
    surahNumber: number;
    ayahNumber: number;
    ayahCount: number;
    surahNameEn: string;
    surahNameAr: string;
    reciter: QuranReciterId;
    reciterName: string;
    translation: QuranTranslationId;
    positionSec: number;
    durationSec: number;
    surahCurrentSec: number;
    surahDurationSec: number;
    ayahCurrentSec: number;
    ayahDurationSec: number;
    ayahPct: number;
    isChapterMode: boolean;
    syncMode: 'chapter_exact' | 'per_ayah_discrete' | 'none';
    timingSource: string | null;
    timings: AyahTiming[];
    repeatMode: QuranRepeatMode;
    rangeFrom: number;
    rangeTo: number;
    playbackRate: number;
    queueSurahNumbers: number[];
    activeMemLoop: ActiveMemorizationLoop | null;
    loadedSurah: LoadedSurah | null;
  };
}

export interface PlaybackHostCallbacks {
  onMusicProgress?: (itemId: string, positionSec: number, durationSec: number, recordHistory: boolean) => void;
  onQuranPosition?: (surahNumber: number, ayahNumber: number, recordHistory: boolean) => void;
  onMemorizationLoopProgress?: (memId: string, completedRepeats: number) => void;
  onSleepExpired?: (type: PlaybackType) => void;
}

type Listener = () => void;

const MAX_NETWORK_RETRIES = 3;
const SAVE_INTERVAL_MS = 5000;

class CentralizedPlaybackService {
  // Single active element pointer (`audio` points to either `baseAudio` or lazily created `eqAudio`).
  // Keeping `baseAudio` untainted ensures online Quran streams (no CORS header) are never silenced
  // if the user previously enabled Music Web Audio 3-band EQ.
  private baseAudio: HTMLAudioElement | null = null;
  private eqAudio: HTMLAudioElement | null = null;
  private audio: HTMLAudioElement | null = null;
  private objectUrl: string | null = null;
  private listeners = new Set<Listener>();
  private hostCallbacks: PlaybackHostCallbacks = {};

  // Web Audio 3-band EQ nodes (attached once lazily to the singleton audio element)
  private audioCtx: AudioContext | null = null;
  private eqSource: MediaElementAudioSourceNode | null = null;
  private bassFilter: BiquadFilterNode | null = null;
  private midFilter: BiquadFilterNode | null = null;
  private trebleFilter: BiquadFilterNode | null = null;

  private sleepTimerId: number | null = null;
  private retryTimerId: number | null = null;
  private lastPersistTs = 0;
  private lastPositionUpdateTs = 0;
  private lastTimeEmitTs = 0;
  private quranCache = new Map<string, LoadedSurah>();
  private timingCache = new Map<string, SurahTimingMetadata>();
  private loadedChapterKey: string | null = null;
  private loadSeq = 0;
  private pendingAutoPlay = false;
  private pendingSeekSec: number | null = null;
  private loopGuardTs = 0;
  private nativeListenersBound = false;
  private visibilityListenerBound = false;
  private unregisterFocus: (() => void) | null = null;

  private state: PlaybackSnapshot;

  constructor() {
    const persisted = loadPlaybackSnapshot();
    const reciterMeta =
      QURAN_RECITERS.find((r) => r.id === persisted.quran.reciter) ?? QURAN_RECITERS[0];
    const currentTrack =
      persisted.music.queue.find((q) => q.id === persisted.music.currentItemId) ??
      persisted.music.queue[0] ??
      null;

    this.state = {
      activeType: persisted.activeType,
      isPlaying: false, // Never auto-resume on launch
      isBuffering: false,
      isLoading: false,
      isOffline: false,
      isNativeBackend: isNativeMediaAvailable(),
      currentSec:
        persisted.activeType === 'music'
          ? persisted.music.positionSec
          : persisted.activeType === 'quran'
          ? persisted.quran.positionSec
          : 0,
      durationSec:
        persisted.activeType === 'music'
          ? persisted.music.durationSec
          : persisted.activeType === 'quran'
          ? persisted.quran.durationSec
          : 0,
      errorMsg: null,
      retryAttempt: 0,
      expandedOpen: false,
      sleepEndsAt: null,
      sleepRemainingSec: 0,
      pauseOnHeadphoneDisconnect: persisted.pauseOnHeadphoneDisconnect,
      music: {
        ...persisted.music,
        currentTrack,
        eqError: null,
      },
      quran: {
        ...persisted.quran,
        reciterName: reciterMeta.name,
        surahCurrentSec: persisted.quran.positionSec,
        surahDurationSec: persisted.quran.durationSec,
        ayahCurrentSec: 0,
        ayahDurationSec: 0,
        ayahPct: 0,
        isChapterMode: false,
        syncMode: 'none',
        timingSource: null,
        timings: [],
        activeMemLoop: null,
        loadedSurah: null,
      },
    };

    if (typeof window !== 'undefined') {
      this.initAudioElement();
      this.bindFocusCoordinator();
      this.bindNativeBridge();
      this.bindLifecyclePersistence();
    }
  }

  /* ---------------------------------------------------------------------- */
  /*  Subscription & Host Callbacks                                          */
  /* ---------------------------------------------------------------------- */

  public subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  public getSnapshot = (): PlaybackSnapshot => this.state;

  public registerHostCallbacks(callbacks: PlaybackHostCallbacks): () => void {
    this.hostCallbacks = {...this.hostCallbacks, ...callbacks};
    return () => {
      // Retain callbacks safely; only overwrite when explicitly replaced
    };
  }

  private emit(): void {
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // Ignore subscriber error
      }
    });
  }

  private updateState(partial: Partial<PlaybackSnapshot>): void {
    this.state = {...this.state, ...partial};
    this.emit();
  }

  private persistNow(force = false): void {
    const now = Date.now();
    if (!force && now - this.lastPersistTs < SAVE_INTERVAL_MS) return;
    this.lastPersistTs = now;

    const snapshot: PersistedPlaybackSnapshot = {
      version: 1,
      activeType: this.state.activeType,
      wasPlaying: this.state.isPlaying,
      pauseOnHeadphoneDisconnect: this.state.pauseOnHeadphoneDisconnect,
      music: {
        queue: this.state.music.queue,
        currentItemId: this.state.music.currentItemId,
        positionSec: this.state.music.positionSec,
        durationSec: this.state.music.durationSec,
        shuffle: this.state.music.shuffle,
        repeat: this.state.music.repeat,
        playbackRate: this.state.music.playbackRate,
        eqEnabled: this.state.music.eqEnabled,
        eqBass: this.state.music.eqBass,
        eqMid: this.state.music.eqMid,
        eqTreble: this.state.music.eqTreble,
      },
      quran: {
        surahNumber: this.state.quran.surahNumber,
        ayahNumber: this.state.quran.ayahNumber,
        ayahCount: this.state.quran.ayahCount,
        surahNameEn: this.state.quran.surahNameEn,
        surahNameAr: this.state.quran.surahNameAr,
        reciter: this.state.quran.reciter,
        translation: this.state.quran.translation,
        positionSec: this.state.quran.positionSec,
        durationSec: this.state.quran.durationSec,
        repeatMode: this.state.quran.repeatMode,
        rangeFrom: this.state.quran.rangeFrom,
        rangeTo: this.state.quran.rangeTo,
        playbackRate: this.state.quran.playbackRate,
        queueSurahNumbers: this.state.quran.queueSurahNumbers,
      },
      savedAt: new Date().toISOString(),
    };
    savePlaybackSnapshot(snapshot);
  }

  /* ---------------------------------------------------------------------- */
  /*  Singleton Audio Engine & Event Wiring                                  */
  /* ---------------------------------------------------------------------- */

  private initAudioElement(): void {
    if (this.baseAudio) return;
    const el = this.createAudioElement();
    this.baseAudio = el;
    this.audio = el;
  }

  private createAudioElement(): HTMLAudioElement {
    const el = new Audio();
    el.preload = 'metadata';
    el.setAttribute('playsinline', 'true');
    this.wireAudioElement(el);
    return el;
  }

  private activateElement(target: HTMLAudioElement): HTMLAudioElement {
    const prev = this.audio;
    if (prev && prev !== target) {
      // Switch active pointer first so prev's pause event is safely ignored
      this.audio = target;
      try {
        prev.pause();
        prev.removeAttribute('src');
        prev.load();
      } catch {
        // Ignore teardown race
      }
      return target;
    }
    this.audio = target;
    return target;
  }

  private getTargetElementFor(type: PlaybackType, eqEnabled: boolean): HTMLAudioElement | null {
    if (!this.baseAudio && typeof window !== 'undefined') {
      this.initAudioElement();
    }
    if (type === 'music' && eqEnabled && this.eqAudio) {
      return this.activateElement(this.eqAudio);
    }
    if (this.baseAudio) {
      return this.activateElement(this.baseAudio);
    }
    return null;
  }

  private resumeAudioContextIfNeeded(): void {
    if (this.audio === this.eqAudio && this.audioCtx && this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch((err) => {
        console.warn('[PlaybackService] Failed to resume AudioContext:', err);
      });
    }
  }

  private logPlaybackError(context: string, detail: Record<string, unknown>): void {
    console.error(`[PlaybackService] ${context}`, {
      activeType: this.state.activeType,
      loadSeq: this.loadSeq,
      ...detail,
    });
  }

  private describeMediaError(err: MediaError | null): string {
    if (!err) return 'Unknown media error';
    switch (err.code) {
      case MediaError.MEDIA_ERR_ABORTED:
        return 'MEDIA_ERR_ABORTED';
      case MediaError.MEDIA_ERR_NETWORK:
        return 'MEDIA_ERR_NETWORK';
      case MediaError.MEDIA_ERR_DECODE:
        return 'MEDIA_ERR_DECODE';
      case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
        return 'MEDIA_ERR_SRC_NOT_SUPPORTED';
      default:
        return `MEDIA_ERR_${err.code}`;
    }
  }

  private formatPlayRejectMessage(err: unknown, type: PlaybackType): string {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError') {
      return 'Brauzer audioni avtomatik boshlashga ruxsat bermadi. Play tugmasini bosing.';
    }
    if (name === 'NotSupportedError') {
      return type === 'quran'
        ? 'Oyat audio formati qoʻllab-quvvatlanmadi.'
        : 'Audio format qoʻllab-quvvatlanmadi yoki fayl shikastlangan.';
    }
    return type === 'quran'
      ? 'Audio ijro etilmadi. Internet aloqasini yoki oflayn yuklamani tekshiring.'
      : 'Audioni boshlab boʻlmadi. Qayta urinib koʻring.';
  }

  private wireAudioElement(el: HTMLAudioElement): void {
    el.addEventListener('loadstart', () => {
      if (el !== this.audio) return;
      if (this.state.isPlaying || this.pendingAutoPlay) {
        this.updateState({isBuffering: true});
      }
    });

    el.addEventListener('waiting', () => {
      if (el !== this.audio) return;
      this.updateState({isBuffering: true});
    });

    el.addEventListener('canplay', () => {
      if (el !== this.audio) return;
      this.updateState({isBuffering: false, isLoading: false});
      if (this.pendingSeekSec !== null && Number.isFinite(el.duration) && el.duration > 0) {
        const target = Math.max(0, Math.min(el.duration - 1, this.pendingSeekSec));
        this.pendingSeekSec = null;
        try {
          el.currentTime = target;
        } catch {
          // Ignore seek race
        }
      }
    });

    el.addEventListener('loadedmetadata', () => {
      if (el !== this.audio) return;
      const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
      if (this.pendingSeekSec !== null && dur > 0) {
        const target = Math.max(0, Math.min(dur - 1, this.pendingSeekSec));
        this.pendingSeekSec = null;
        try {
          el.currentTime = target;
        } catch {
          // Ignore seek race
        }
      }
      el.playbackRate =
        this.state.activeType === 'music'
          ? this.state.music.playbackRate || 1
          : this.state.quran.playbackRate || 1;

      if (this.state.activeType === 'music') {
        this.state = {
          ...this.state,
          durationSec: dur || this.state.durationSec,
          music: {...this.state.music, durationSec: dur || this.state.music.durationSec},
        };
      } else if (this.state.activeType === 'quran') {
        const isCh = this.state.quran.isChapterMode;
        const effectiveDur = dur || (isCh ? this.state.quran.surahDurationSec : this.state.durationSec);
        this.state = {
          ...this.state,
          durationSec: effectiveDur,
          quran: {
            ...this.state.quran,
            durationSec: effectiveDur,
            ...(isCh ? {surahDurationSec: effectiveDur} : {ayahDurationSec: effectiveDur}),
          },
        };
      }
      this.syncMediaSessionPosition();
      this.emit();
    });

    el.addEventListener('playing', () => {
      if (el !== this.audio) return;
      this.clearRetryTimer();
      const ch = this.state.activeType;
      if (ch) requestAudioFocus(ch);
      this.updateState({
        isPlaying: true,
        isBuffering: false,
        isLoading: false,
        errorMsg: null,
        retryAttempt: 0,
      });
      this.updateMediaSessionState('playing');
      this.syncMediaSessionMetadata();
      this.syncMediaSessionPosition();

      if (ch === 'music' && this.state.music.currentItemId) {
        this.hostCallbacks.onMusicProgress?.(
          this.state.music.currentItemId,
          el.currentTime,
          el.duration || this.state.durationSec,
          true,
        );
      } else if (ch === 'quran') {
        this.hostCallbacks.onQuranPosition?.(
          this.state.quran.surahNumber,
          this.state.quran.ayahNumber,
          true,
        );
      }
      this.persistNow(true);
    });

    el.addEventListener('pause', () => {
      if (el !== this.audio) return;
      if (this.state.activeType) releaseAudioFocus(this.state.activeType);
      this.updateState({isPlaying: false, isBuffering: false});
      this.updateMediaSessionState('paused');
      if (this.state.activeType === 'music' && this.state.music.currentItemId) {
        this.hostCallbacks.onMusicProgress?.(
          this.state.music.currentItemId,
          el.currentTime,
          el.duration || this.state.durationSec,
          false,
        );
      }
      this.persistNow(true);
    });

    el.addEventListener('timeupdate', () => {
      if (el !== this.audio) return;
      const now = Date.now();
      const sec = el.currentTime || 0;
      const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : this.state.durationSec;

      if (this.state.activeType === 'music') {
        this.state = {
          ...this.state,
          currentSec: sec,
          durationSec: dur,
          music: {...this.state.music, positionSec: sec, durationSec: dur},
        };
        if (this.state.music.currentItemId && now - this.lastPersistTs >= SAVE_INTERVAL_MS) {
          this.hostCallbacks.onMusicProgress?.(this.state.music.currentItemId, sec, dur, false);
        }
        if (now - this.lastPositionUpdateTs >= 1000) {
          this.lastPositionUpdateTs = now;
          this.syncMediaSessionPosition();
        }
        this.persistNow(false);
        this.emit();
        return;
      }

      if (this.state.activeType === 'quran') {
        const qr = this.state.quran;
        if (qr.isChapterMode && qr.timings.length > 0) {
          const timeMs = sec * 1000;
          const totalDur = dur > 0 ? dur : qr.surahDurationSec;

          // Handle in-chapter Ayah / Range / Memorization loops accurately without re-fetching
          if (this.state.isPlaying && now - this.loopGuardTs > 350) {
            const mem = qr.activeMemLoop;
            if (mem && mem.surahNumber === qr.surahNumber) {
              const fromT = qr.timings.find((t) => t.ayahNumber === mem.fromAyah);
              const toT = qr.timings.find((t) => t.ayahNumber === mem.toAyah);
              if (fromT && toT && timeMs >= toT.endMs - 80) {
                this.loopGuardTs = now;
                const nextCount = mem.completedRepeats + 1;
                this.hostCallbacks.onMemorizationLoopProgress?.(mem.id, nextCount);
                if (nextCount < mem.targetRepeats) {
                  this.setMemorizationLoop({...mem, completedRepeats: nextCount});
                  el.currentTime = fromT.startMs / 1000;
                } else {
                  this.setMemorizationLoop(null);
                  this.pause();
                }
                return;
              }
            } else if (qr.repeatMode === 'ayah') {
              const curT = qr.timings.find((t) => t.ayahNumber === qr.ayahNumber);
              if (curT && timeMs >= curT.endMs - 60) {
                this.loopGuardTs = now;
                el.currentTime = curT.startMs / 1000;
                return;
              }
            } else if (qr.repeatMode === 'range') {
              const fromNum = Math.max(1, Math.min(qr.rangeFrom, qr.ayahCount));
              const toNum = Math.max(fromNum, Math.min(qr.rangeTo, qr.ayahCount));
              const fromT = qr.timings.find((t) => t.ayahNumber === fromNum);
              const toT = qr.timings.find((t) => t.ayahNumber === toNum);
              if (fromT && toT && timeMs >= toT.endMs - 60) {
                this.loopGuardTs = now;
                el.currentTime = fromT.startMs / 1000;
                return;
              }
            }
          }

          const hit = findAyahAtTimeMs(qr.timings, timeMs);
          const nextAyahNum = hit?.ayahNumber ?? qr.ayahNumber;
          const ayahChanged = nextAyahNum !== qr.ayahNumber;

          this.state = {
            ...this.state,
            currentSec: sec,
            durationSec: totalDur,
            quran: {
              ...qr,
              ayahNumber: nextAyahNum,
              positionSec: sec,
              durationSec: totalDur,
              surahCurrentSec: sec,
              surahDurationSec: totalDur,
              ayahCurrentSec: hit?.ayahCurrentSec ?? 0,
              ayahDurationSec: hit?.ayahDurationSec ?? 0,
              ayahPct: hit?.ayahPct ?? 0,
            },
          };

          if (ayahChanged) {
            this.syncMediaSessionMetadata();
            this.hostCallbacks.onQuranPosition?.(qr.surahNumber, nextAyahNum, true);
            this.persistNow(true);
            this.lastTimeEmitTs = now;
            this.emit();
            return;
          }

          if (now - this.lastPositionUpdateTs >= 1000) {
            this.lastPositionUpdateTs = now;
            this.syncMediaSessionPosition();
          }
          this.persistNow(false);
          // Throttle non-boundary updates slightly (~140ms) to keep scroll/UI silky smooth
          if (now - this.lastTimeEmitTs >= 140) {
            this.lastTimeEmitTs = now;
            this.emit();
          }
          return;
        }

        // Per-ayah discrete mode (accurate per-ayah duration only)
        const ayahPct = dur > 0 ? Math.min(100, Math.max(0, (sec / dur) * 100)) : 0;
        this.state = {
          ...this.state,
          currentSec: sec,
          durationSec: dur,
          quran: {
            ...qr,
            positionSec: sec,
            durationSec: dur,
            ayahCurrentSec: sec,
            ayahDurationSec: dur,
            ayahPct,
            surahCurrentSec: 0,
            surahDurationSec: 0,
          },
        };
        if (now - this.lastPositionUpdateTs >= 1000) {
          this.lastPositionUpdateTs = now;
          this.syncMediaSessionPosition();
        }
        this.persistNow(false);
        if (now - this.lastTimeEmitTs >= 140) {
          this.lastTimeEmitTs = now;
          this.emit();
        }
      }
    });

    el.addEventListener('ended', () => {
      if (el !== this.audio) return;
      if (this.state.activeType === 'music') {
        if (this.state.music.currentItemId) {
          this.hostCallbacks.onMusicProgress?.(
            this.state.music.currentItemId,
            0,
            this.state.durationSec,
            false,
          );
        }
        void this.next(true);
      } else if (this.state.activeType === 'quran') {
        if (this.state.quran.isChapterMode) {
          // Continuous Surah MP3 reached the end of the Surah
          if (this.state.quran.repeatMode === 'surah') {
            this.seekSurahTo(0);
            void this.play();
          } else if (this.state.quran.surahNumber < 114) {
            void this.loadQuranAyah(this.state.quran.surahNumber + 1, 1, true, 0);
          } else {
            this.pause();
          }
        } else {
          void this.next(true);
        }
      }
    });

    el.addEventListener('error', () => {
      if (el !== this.audio) return;
      this.handleAudioError();
    });
  }

  private bindFocusCoordinator(): void {
    // Channel-aware handlers prevent the singleton engine from pausing itself:
    // requestAudioFocus('quran') must NOT pause when activeType is 'quran', and
    // requestAudioFocus('music') must NOT pause when activeType is 'music'.
    // External players (Video / Audiobook) still pause whichever channel is active.
    const u1 = registerMediaChannel('music', () => {
      if (this.state.activeType === 'music') {
        this.pause();
      }
    });
    const u2 = registerMediaChannel('quran', () => {
      if (this.state.activeType === 'quran') {
        this.pause();
      }
    });
    this.unregisterFocus = () => {
      u1();
      u2();
    };
  }

  private bindNativeBridge(): void {
    if (this.nativeListenersBound) return;
    const plugin = getNativeMediaPlugin();
    if (!plugin?.addListener) return;
    this.nativeListenersBound = true;

    void plugin.addListener('playbackState', (raw) => {
      const ev = raw as NativePlaybackStateEvent;
      this.updateState({
        activeType: ev.activeType ?? this.state.activeType,
        isPlaying: Boolean(ev.isPlaying),
        isBuffering: Boolean(ev.isBuffering),
        currentSec: (ev.positionMs || 0) / 1000,
        durationSec: (ev.durationMs || 0) / 1000,
        errorMsg: ev.error || null,
      });
    });

    void plugin.addListener('headphoneDisconnect', () => {
      if (this.state.pauseOnHeadphoneDisconnect && this.state.isPlaying) {
        this.pause();
      }
    });

    void plugin.addListener('audioError', (raw) => {
      const msg = typeof (raw as {message?: string}).message === 'string'
        ? (raw as {message: string}).message
        : 'Audio ijro etishda xatolik yuz berdi.';
      this.updateState({isPlaying: false, isBuffering: false, errorMsg: msg});
    });
  }

  private bindLifecyclePersistence(): void {
    if (this.visibilityListenerBound) return;
    this.visibilityListenerBound = true;

    window.addEventListener('pagehide', () => this.persistNow(true));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.persistNow(true);
      }
    });
  }

  private revokeObjectUrl(): void {
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
  }

  private clearRetryTimer(): void {
    if (this.retryTimerId !== null) {
      window.clearTimeout(this.retryTimerId);
      this.retryTimerId = null;
    }
  }

  private handleAudioError(): void {
    const type = this.state.activeType;
    const el = this.audio;
    if (!type || !el) return;

    // Ignore empty-src resets triggered by stop() or element teardown
    const rawSrc = el.getAttribute('src');
    if (!rawSrc) return;

    const mediaErr = el.error;
    // Ignore aborted loads caused by rapid track/ayah switching
    if (mediaErr?.code === MediaError.MEDIA_ERR_ABORTED) return;

    this.logPlaybackError('Audio element error', {
      code: this.describeMediaError(mediaErr),
      message: mediaErr?.message || '',
      networkState: el.networkState,
      readyState: el.readyState,
      src: rawSrc.startsWith('blob:') ? 'blob:<local>' : rawSrc,
    });

    const isNetworkError = !mediaErr || mediaErr.code === MediaError.MEDIA_ERR_NETWORK;

    // Retry transient network errors for online Quran streams while preserving queue & position
    if (type === 'quran' && !this.state.isOffline && isNetworkError && this.state.retryAttempt < MAX_NETWORK_RETRIES) {
      const nextAttempt = this.state.retryAttempt + 1;
      const delayMs = 1500 * nextAttempt;
      const resumePos = this.state.quran.positionSec;
      this.updateState({
        isPlaying: false,
        isBuffering: true,
        retryAttempt: nextAttempt,
        errorMsg: `Tarmoq uzildi. Qayta ulanilmoqda (${nextAttempt}/${MAX_NETWORK_RETRIES})…`,
      });
      this.clearRetryTimer();
      this.retryTimerId = window.setTimeout(() => {
        void this.loadQuranAyah(
          this.state.quran.surahNumber,
          this.state.quran.ayahNumber,
          true,
          resumePos,
        );
      }, delayMs);
      return;
    }

    const errMsg =
      type === 'quran'
        ? mediaErr?.code === MediaError.MEDIA_ERR_DECODE ||
          mediaErr?.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED
          ? 'Oyat audio formati qoʻllab-quvvatlanmadi yoki fayl shikastlangan.'
          : 'Oyat audiosini yuklab boʻlmadi. Internet aloqasini tekshiring yoki surani oflayn yuklab oling.'
        : mediaErr?.code === MediaError.MEDIA_ERR_NETWORK
        ? 'Musiqa faylini oʻqishda tarmoq xatoligi yuz berdi.'
        : 'Audio format qoʻllab-quvvatlanmadi yoki fayl shikastlangan.';

    this.updateState({
      isPlaying: false,
      isBuffering: false,
      isLoading: false,
      errorMsg: errMsg,
    });
    this.updateMediaSessionState('paused');
    this.persistNow(true);
  }

  /* ---------------------------------------------------------------------- */
  /*  Web Audio 3-Band EQ (Music local-blob only, isolated from Quran)       */
  /* ---------------------------------------------------------------------- */

  public ensureEqGraph(): boolean {
    if (this.eqSource && this.eqAudio) return true;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as Window & {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) {
        this.state = {
          ...this.state,
          music: {...this.state.music, eqError: 'Brauzer Web Audio API ekvalayzerini qoʻllab-quvvatlamaydi.'},
        };
        this.emit();
        return false;
      }
      if (!this.eqAudio) {
        this.eqAudio = this.createAudioElement();
      }
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(this.eqAudio);
      const bass = ctx.createBiquadFilter();
      bass.type = 'lowshelf';
      bass.frequency.value = 120;
      const mid = ctx.createBiquadFilter();
      mid.type = 'peaking';
      mid.frequency.value = 1000;
      mid.Q.value = 1;
      const treble = ctx.createBiquadFilter();
      treble.type = 'highshelf';
      treble.frequency.value = 8000;

      source.connect(bass);
      bass.connect(mid);
      mid.connect(treble);
      treble.connect(ctx.destination);

      this.audioCtx = ctx;
      this.eqSource = source;
      this.bassFilter = bass;
      this.midFilter = mid;
      this.trebleFilter = treble;
      this.applyEqGains();
      return true;
    } catch (err) {
      this.logPlaybackError('EQ initialization failed', {
        error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
      });
      this.state = {
        ...this.state,
        music: {...this.state.music, eqError: 'Ekvalayzerni ishga tushirib boʻlmadi.'},
      };
      this.emit();
      return false;
    }
  }

  private applyEqGains(): void {
    if (!this.bassFilter || !this.midFilter || !this.trebleFilter) return;
    const isMusicEq = this.state.activeType === 'music' && this.state.music.eqEnabled;
    this.bassFilter.gain.value = isMusicEq ? this.state.music.eqBass : 0;
    this.midFilter.gain.value = isMusicEq ? this.state.music.eqMid : 0;
    this.trebleFilter.gain.value = isMusicEq ? this.state.music.eqTreble : 0;
    this.resumeAudioContextIfNeeded();
  }

  public setMusicEq(opts: {enabled?: boolean; bass?: number; mid?: number; treble?: number}): void {
    const prevEnabled = this.state.music.eqEnabled;
    const nextEnabled = opts.enabled ?? prevEnabled;
    const eqReady = nextEnabled ? this.ensureEqGraph() : true;

    this.state = {
      ...this.state,
      music: {
        ...this.state.music,
        eqEnabled: eqReady ? nextEnabled : false,
        eqBass: opts.bass ?? this.state.music.eqBass,
        eqMid: opts.mid ?? this.state.music.eqMid,
        eqTreble: opts.treble ?? this.state.music.eqTreble,
      },
    };

    // Seamlessly switch local Music between untainted baseAudio and eqAudio if currently loaded
    if (
      this.state.activeType === 'music' &&
      this.objectUrl &&
      this.audio &&
      prevEnabled !== this.state.music.eqEnabled
    ) {
      const target = this.state.music.eqEnabled ? this.eqAudio : this.baseAudio;
      if (target && target !== this.audio) {
        const resumeTime = this.audio.currentTime || this.state.music.positionSec || 0;
        const wasPlaying = this.state.isPlaying;
        const activeUrl = this.objectUrl;
        this.activateElement(target);
        this.pendingSeekSec = resumeTime > 0 ? resumeTime : null;
        this.pendingAutoPlay = wasPlaying;
        target.src = activeUrl;
        target.playbackRate = this.state.music.playbackRate || 1;
        target.load();
        if (wasPlaying) {
          this.resumeAudioContextIfNeeded();
          requestAudioFocus('music');
          void target.play().catch((err) => {
            this.logPlaybackError('EQ toggle resume failed', {
              error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
            });
            this.updateState({
              isPlaying: false,
              isBuffering: false,
              errorMsg: this.formatPlayRejectMessage(err, 'music'),
            });
          }).finally(() => {
            this.pendingAutoPlay = false;
          });
        }
      }
    }

    this.applyEqGains();
    this.persistNow(true);
    this.emit();
  }

  /* ---------------------------------------------------------------------- */
  /*  Web MediaSession Lock-Screen & Notification Controls                   */
  /* ---------------------------------------------------------------------- */

  private syncMediaSessionMetadata(): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      if (this.state.activeType === 'music' && this.state.music.currentTrack) {
        const track = this.state.music.currentTrack;
        navigator.mediaSession.metadata = new MediaMetadata({
          title: track.title,
          artist: track.artist || 'Nomaʼlum ijrochi',
          album: track.album || 'MY LIFE OS',
          artwork: track.artworkDataUrl
            ? [{src: track.artworkDataUrl, sizes: '512x512'}]
            : [{src: VISUAL_ASSETS.dashboard.src, sizes: '512x512'}],
        });
      } else if (this.state.activeType === 'quran') {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: `${this.state.quran.surahNumber}. ${this.state.quran.surahNameEn} · ${this.state.quran.ayahNumber}-oyat`,
          artist: this.state.quran.reciterName,
          album: 'Al-Qurʼon al-Karim',
          artwork: [{src: VISUAL_ASSETS.mosque.src, sizes: '512x512'}],
        });
      }

      navigator.mediaSession.setActionHandler('play', () => void this.play());
      navigator.mediaSession.setActionHandler('pause', () => this.pause());
      navigator.mediaSession.setActionHandler('stop', () => this.stop());
      navigator.mediaSession.setActionHandler('previoustrack', () => void this.previous());
      navigator.mediaSession.setActionHandler('nexttrack', () => void this.next(false));
      navigator.mediaSession.setActionHandler('seekbackward', (details) => {
        this.seekTo(Math.max(0, this.state.currentSec - (details.seekOffset ?? 10)));
      });
      navigator.mediaSession.setActionHandler('seekforward', (details) => {
        this.seekTo(
          Math.min(this.state.durationSec || 0, this.state.currentSec + (details.seekOffset ?? 10)),
        );
      });
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') this.seekTo(details.seekTime);
      });
    } catch {
      // Safe fallback for older WebViews
    }
  }

  private updateMediaSessionState(playbackState: 'none' | 'paused' | 'playing'): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = playbackState;
    } catch {
      // Ignore
    }
  }

  private syncMediaSessionPosition(): void {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (typeof navigator.mediaSession.setPositionState !== 'function') return;
    const dur = this.state.durationSec;
    if (!Number.isFinite(dur) || dur <= 0) return;
    try {
      const rate =
        this.state.activeType === 'music'
          ? this.state.music.playbackRate
          : this.state.quran.playbackRate;
      navigator.mediaSession.setPositionState({
        duration: dur,
        playbackRate: rate || 1,
        position: Math.max(0, Math.min(dur, this.state.currentSec)),
      });
    } catch {
      // Ignore invalid position state race
    }
  }

  /* ---------------------------------------------------------------------- */
  /*  Music Queue Manager (100% independent of Quran Queue)                  */
  /* ---------------------------------------------------------------------- */

  public syncMusicQueue(entries: MusicQueueEntry[], prefs?: Partial<PersistedPlaybackSnapshot['music']>): void {
    const currentId = this.state.music.currentItemId;
    const stillExists = currentId ? entries.some((e) => e.id === currentId) : false;
    const nextCurrentId = stillExists ? currentId : entries[0]?.id ?? null;
    const nextTrack = entries.find((e) => e.id === nextCurrentId) ?? null;

    this.state = {
      ...this.state,
      music: {
        ...this.state.music,
        queue: entries,
        currentItemId: nextCurrentId,
        currentTrack: nextTrack,
        ...(prefs
          ? {
              shuffle: prefs.shuffle ?? this.state.music.shuffle,
              repeat: prefs.repeat ?? this.state.music.repeat,
              playbackRate: prefs.playbackRate ?? this.state.music.playbackRate,
              eqEnabled: prefs.eqEnabled ?? this.state.music.eqEnabled,
              eqBass: prefs.eqBass ?? this.state.music.eqBass,
              eqMid: prefs.eqMid ?? this.state.music.eqMid,
              eqTreble: prefs.eqTreble ?? this.state.music.eqTreble,
            }
          : {}),
      },
    };
    this.applyEqGains();
    this.emit();
  }

  public async playMusicTrack(track: MusicQueueEntry, autoPlay = true, startAtSec?: number): Promise<void> {
    this.clearRetryTimer();
    const seq = ++this.loadSeq;

    // Preserve outgoing Quran position cleanly without wiping Quran queue
    if (this.state.activeType === 'quran') {
      this.hostCallbacks.onQuranPosition?.(
        this.state.quran.surahNumber,
        this.state.quran.ayahNumber,
        false,
      );
    }

    // Pause currently playing audio cleanly before revoking its blob URL
    this.loadedChapterKey = null;
    if (this.audio) {
      try {
        this.audio.pause();
      } catch {
        // Ignore
      }
    }

    this.revokeObjectUrl();
    const resumeSec =
      typeof startAtSec === 'number'
        ? startAtSec
        : track.lastPositionSec > 2 && (track.durationSec <= 0 || track.lastPositionSec < track.durationSec - 3)
        ? track.lastPositionSec
        : 0;

    this.state = {
      ...this.state,
      activeType: 'music',
      isPlaying: false,
      isLoading: true,
      isBuffering: autoPlay,
      isOffline: true,
      errorMsg: null,
      retryAttempt: 0,
      currentSec: resumeSec,
      durationSec: track.durationSec || 0,
      music: {
        ...this.state.music,
        currentItemId: track.id,
        currentTrack: track,
        positionSec: resumeSec,
        durationSec: track.durationSec || 0,
      },
    };
    this.emit();

    try {
      const rec = await getMediaBlob(track.fileId);
      if (seq !== this.loadSeq) return;
      if (!rec) {
        this.logPlaybackError('Music blob missing from IndexedDB', {fileId: track.fileId, trackId: track.id});
        this.updateState({
          isLoading: false,
          isBuffering: false,
          isPlaying: false,
          errorMsg: 'Audio fayl qurilma xotirasida topilmadi. Qayta import qiling.',
        });
        return;
      }

      const url = URL.createObjectURL(rec.blob);
      this.objectUrl = url;

      if (this.state.music.eqEnabled) {
        this.ensureEqGraph();
      }
      const el = this.getTargetElementFor('music', this.state.music.eqEnabled);
      if (!el) return;
      this.applyEqGains();

      this.pendingSeekSec = resumeSec > 0 ? resumeSec : null;
      this.pendingAutoPlay = autoPlay;
      el.src = url;
      el.playbackRate = this.state.music.playbackRate || 1;
      el.load();

      this.syncMediaSessionMetadata();
      this.persistNow(true);

      if (autoPlay) {
        this.resumeAudioContextIfNeeded();
        requestAudioFocus('music');
        try {
          await el.play();
        } catch (err) {
          const isAbort = err instanceof Error && err.name === 'AbortError';
          if (seq !== this.loadSeq || isAbort) return;
          this.logPlaybackError('Music play() rejected', {
            trackId: track.id,
            fileId: track.fileId,
            error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
            networkState: el.networkState,
            readyState: el.readyState,
          });
          this.updateState({
            isPlaying: false,
            isBuffering: false,
            isLoading: false,
            errorMsg: this.formatPlayRejectMessage(err, 'music'),
          });
        } finally {
          if (seq === this.loadSeq) this.pendingAutoPlay = false;
        }
      } else {
        this.updateState({isLoading: false, isBuffering: false});
      }
    } catch (err) {
      if (seq === this.loadSeq) {
        this.logPlaybackError('Music load failed', {
          trackId: track.id,
          error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
        });
        this.updateState({
          isLoading: false,
          isBuffering: false,
          isPlaying: false,
          errorMsg: 'Audioni ochishda xatolik yuz berdi.',
        });
      }
    }
  }

  /* ---------------------------------------------------------------------- */
  /*  Quran Queue Manager (100% independent of Music Queue)                  */
  /* ---------------------------------------------------------------------- */

  public syncQuranPrefs(prefs: {
    reciter: QuranReciterId;
    translation: QuranTranslationId;
    repeatMode: QuranRepeatMode;
    rangeFrom: number;
    rangeTo: number;
    playbackRate: number;
  }): void {
    const reciterMeta = QURAN_RECITERS.find((r) => r.id === prefs.reciter) ?? QURAN_RECITERS[0];
    this.state = {
      ...this.state,
      quran: {
        ...this.state.quran,
        ...prefs,
        reciterName: reciterMeta.name,
      },
    };
    if (this.state.activeType === 'quran' && this.audio) {
      this.audio.playbackRate = prefs.playbackRate || 1;
      this.syncMediaSessionMetadata();
    }
    this.emit();
  }

  public setMemorizationLoop(loop: ActiveMemorizationLoop | null): void {
    this.state = {
      ...this.state,
      quran: {...this.state.quran, activeMemLoop: loop},
    };
    this.emit();
  }

  public async loadQuranAyah(
    surahNumber: number,
    ayahNumber: number,
    autoPlay = true,
    startAtSec = 0,
  ): Promise<void> {
    this.clearRetryTimer();

    // Preserve outgoing Music position cleanly without wiping Music queue
    if (this.state.activeType === 'music' && this.state.music.currentItemId && this.audio) {
      this.hostCallbacks.onMusicProgress?.(
        this.state.music.currentItemId,
        this.audio.currentTime,
        this.audio.duration || this.state.durationSec,
        false,
      );
    }

    const meta = SURAH_INDEX.find((s) => s.number === surahNumber) ?? SURAH_INDEX[0];
    const reciter = this.state.quran.reciter;
    const translation = this.state.quran.translation;
    const chapterKey = `${meta.number}:${reciter}`;
    const clampedTargetAyah = Math.max(1, Math.min(meta.ayahCount, ayahNumber));

    // Fast path: jump instantaneously inside already-loaded continuous Surah MP3 (zero network reload!)
    if (
      this.state.activeType === 'quran' &&
      this.loadedChapterKey === chapterKey &&
      this.state.quran.isChapterMode &&
      this.state.quran.timings.length > 0 &&
      this.audio?.getAttribute('src')
    ) {
      const targetTiming =
        this.state.quran.timings.find((t) => t.ayahNumber === clampedTargetAyah) ??
        this.state.quran.timings[0];
      const jumpSec = targetTiming.startMs / 1000 + Math.max(0, startAtSec);
      this.seekSurahTo(jumpSec, clampedTargetAyah);
      this.hostCallbacks.onQuranPosition?.(meta.number, clampedTargetAyah, autoPlay);
      if (autoPlay) {
        requestAudioFocus('quran');
        try {
          await this.audio.play();
        } catch (err) {
          const isAbort = err instanceof Error && err.name === 'AbortError';
          if (!isAbort) {
            this.logPlaybackError('Chapter ayah jump play() rejected', {
              surahNumber: meta.number,
              ayahNumber: clampedTargetAyah,
              error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
            });
            this.updateState({
              isPlaying: false,
              isBuffering: false,
              errorMsg: this.formatPlayRejectMessage(err, 'quran'),
            });
          }
        }
      }
      return;
    }

    const seq = ++this.loadSeq;

    // Pause outgoing Music/Quran cleanly while loading the next surah/ayah
    if (this.audio && this.state.isPlaying) {
      try {
        this.audio.pause();
      } catch {
        // Ignore
      }
    }

    const cacheKey = `${meta.number}:${reciter}:${translation}`;
    const isSameSurahAndReciter =
      this.state.quran.surahNumber === meta.number && this.state.quran.reciter === reciter;

    this.state = {
      ...this.state,
      activeType: 'quran',
      isPlaying: false,
      isLoading: true,
      isBuffering: autoPlay,
      errorMsg: null,
      quran: {
        ...this.state.quran,
        surahNumber: meta.number,
        surahNameEn: meta.nameEn,
        surahNameAr: meta.nameAr,
        ayahCount: meta.ayahCount,
        ayahNumber: clampedTargetAyah,
        positionSec: isSameSurahAndReciter ? startAtSec : 0,
      },
    };
    this.emit();

    try {
      let surah = this.quranCache.get(cacheKey);
      if (!surah) {
        surah = await fetchSurahVerified(meta.number, reciter, translation);
        this.quranCache.set(cacheKey, surah);
      }
      if (seq !== this.loadSeq) return;

      const clampedAyah = Math.max(1, Math.min(surah.ayahCount, ayahNumber));
      const ayahObj =
        surah.ayahs.find((a) => a.numberInSurah === clampedAyah) ?? surah.ayahs[0];
      if (!ayahObj) {
        throw new Error('Oyat topilmadi.');
      }

      // Attempt verified chapter-level timing metadata (Quran.com API v4 or offline cache)
      let timingMeta = this.timingCache.get(chapterKey) ?? null;
      if (!timingMeta) {
        timingMeta = await fetchSurahTimingMetadata(surah.number, reciter, surah.ayahCount);
        if (timingMeta) this.timingCache.set(chapterKey, timingMeta);
      }
      if (seq !== this.loadSeq) return;

      // Prefer verified offline chapter blob when available
      const chapterResolved = timingMeta
        ? await resolveSurahChapterAudioSource(reciter, surah.number, timingMeta)
        : null;
      if (seq !== this.loadSeq) {
        if (chapterResolved?.isObjectUrl) URL.revokeObjectURL(chapterResolved.src);
        return;
      }

      // Check if user has offline per-ayah MP3s when chapter blob is not downloaded offline
      const perAyahResolved =
        !chapterResolved || (!chapterResolved.isOffline && typeof navigator !== 'undefined' && !navigator.onLine)
          ? await resolveAyahAudioSource(reciter, surah.number, ayahObj)
          : null;
      if (seq !== this.loadSeq) {
        if (perAyahResolved?.isObjectUrl) URL.revokeObjectURL(perAyahResolved.src);
        return;
      }

      const useChapterMode =
        Boolean(timingMeta && chapterResolved) &&
        !(perAyahResolved?.isOffline && !chapterResolved?.isOffline);

      const isDeviceOffline = typeof navigator !== 'undefined' && !navigator.onLine;
      const hasOfflineAudio = Boolean(
        (useChapterMode && chapterResolved?.isOffline) ||
        (!useChapterMode && perAyahResolved?.isOffline),
      );
      if (isDeviceOffline && !hasOfflineAudio) {
        throw new Error(
          'Bu sura oflayn yuklab olinmagan. Tinglash uchun internetga ulanib yuklab oling.',
        );
      }

      this.revokeObjectUrl();

      // Always route Quran through the untainted baseAudio element (never Web Audio EQ)
      const el = this.getTargetElementFor('quran', false);
      if (!el) return;

      if (useChapterMode && timingMeta && chapterResolved) {
        if (chapterResolved.isObjectUrl) this.objectUrl = chapterResolved.src;
        this.loadedChapterKey = chapterKey;

        const targetTiming =
          timingMeta.timings.find((t) => t.ayahNumber === clampedAyah) ?? timingMeta.timings[0];
        const seekTargetSec =
          targetTiming && startAtSec <= 0
            ? targetTiming.startMs / 1000
            : targetTiming
            ? Math.max(targetTiming.startMs / 1000, targetTiming.startMs / 1000 + startAtSec)
            : startAtSec;
        const totalDurSec = timingMeta.totalDurationMs / 1000;
        const hit = findAyahAtTimeMs(timingMeta.timings, seekTargetSec * 1000);

        this.state = {
          ...this.state,
          isOffline: chapterResolved.isOffline,
          currentSec: seekTargetSec,
          durationSec: totalDurSec,
          quran: {
            ...this.state.quran,
            surahNumber: surah.number,
            ayahNumber: clampedAyah,
            ayahCount: surah.ayahCount,
            surahNameEn: surah.nameEn,
            surahNameAr: surah.nameAr,
            positionSec: seekTargetSec,
            durationSec: totalDurSec,
            surahCurrentSec: seekTargetSec,
            surahDurationSec: totalDurSec,
            ayahCurrentSec: hit?.ayahCurrentSec ?? 0,
            ayahDurationSec: hit?.ayahDurationSec ?? (targetTiming ? targetTiming.durationMs / 1000 : 0),
            ayahPct: hit?.ayahPct ?? 0,
            isChapterMode: true,
            syncMode: 'chapter_exact',
            timingSource: timingMeta.source,
            timings: timingMeta.timings,
            loadedSurah: surah,
          },
        };
        this.applyEqGains();
        this.emit();

        this.pendingSeekSec = seekTargetSec > 0 ? seekTargetSec : null;
        this.pendingAutoPlay = autoPlay;
        el.src = chapterResolved.src;
        el.playbackRate = this.state.quran.playbackRate || 1;
        el.load();

        this.syncMediaSessionMetadata();
        this.hostCallbacks.onQuranPosition?.(surah.number, clampedAyah, autoPlay);
        this.persistNow(true);

        if (autoPlay) {
          requestAudioFocus('quran');
          try {
            await el.play();
          } catch (err) {
            const isAbort = err instanceof Error && err.name === 'AbortError';
            if (seq !== this.loadSeq || isAbort) return;
            this.logPlaybackError('Quran chapter play() rejected', {
              surahNumber: surah.number,
              ayahNumber: clampedAyah,
              reciter,
              isOffline: chapterResolved.isOffline,
              src: chapterResolved.isObjectUrl ? 'blob:<offline-chapter>' : chapterResolved.src,
              error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
              networkState: el.networkState,
              readyState: el.readyState,
            });
            this.updateState({
              isPlaying: false,
              isBuffering: false,
              isLoading: false,
              errorMsg: this.formatPlayRejectMessage(err, 'quran'),
            });
          } finally {
            if (seq === this.loadSeq) this.pendingAutoPlay = false;
          }
        } else {
          this.updateState({isLoading: false, isBuffering: false});
        }
        return;
      }

      // Per-ayah discrete fallback (used for Abdullah Basfar or offline per-ayah blobs)
      this.loadedChapterKey = null;
      const resolved = perAyahResolved ?? (await resolveAyahAudioSource(reciter, surah.number, ayahObj));
      if (seq !== this.loadSeq) {
        if (resolved.isObjectUrl) URL.revokeObjectURL(resolved.src);
        return;
      }
      if (resolved.isObjectUrl) this.objectUrl = resolved.src;

      this.state = {
        ...this.state,
        isOffline: resolved.isOffline,
        currentSec: startAtSec,
        durationSec: 0,
        quran: {
          ...this.state.quran,
          surahNumber: surah.number,
          ayahNumber: clampedAyah,
          ayahCount: surah.ayahCount,
          surahNameEn: surah.nameEn,
          surahNameAr: surah.nameAr,
          positionSec: startAtSec,
          surahCurrentSec: 0,
          surahDurationSec: 0,
          ayahCurrentSec: startAtSec,
          ayahDurationSec: 0,
          ayahPct: 0,
          isChapterMode: false,
          syncMode: 'per_ayah_discrete',
          timingSource: null,
          timings: [],
          loadedSurah: surah,
        },
      };
      this.applyEqGains();
      this.emit();

      this.pendingSeekSec = startAtSec > 0 ? startAtSec : null;
      this.pendingAutoPlay = autoPlay;
      el.src = resolved.src;
      el.playbackRate = this.state.quran.playbackRate || 1;
      el.load();

      this.syncMediaSessionMetadata();
      this.hostCallbacks.onQuranPosition?.(surah.number, clampedAyah, autoPlay);
      this.persistNow(true);

      if (autoPlay) {
        requestAudioFocus('quran');
        try {
          await el.play();
        } catch (err) {
          const isAbort = err instanceof Error && err.name === 'AbortError';
          if (seq !== this.loadSeq || isAbort) return;
          this.logPlaybackError('Quran play() rejected', {
            surahNumber: surah.number,
            ayahNumber: clampedAyah,
            reciter,
            isOffline: resolved.isOffline,
            src: resolved.isObjectUrl ? 'blob:<offline>' : resolved.src,
            error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
            networkState: el.networkState,
            readyState: el.readyState,
          });
          this.updateState({
            isPlaying: false,
            isBuffering: false,
            isLoading: false,
            errorMsg: this.formatPlayRejectMessage(err, 'quran'),
          });
        } finally {
          if (seq === this.loadSeq) this.pendingAutoPlay = false;
        }
      } else {
        this.updateState({isLoading: false, isBuffering: false});
      }
    } catch (err) {
      if (seq !== this.loadSeq) return;
      this.logPlaybackError('Quran load failed', {
        surahNumber: meta.number,
        ayahNumber,
        reciter,
        error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
      });
      this.updateState({
        isLoading: false,
        isBuffering: false,
        isPlaying: false,
        errorMsg:
          err instanceof Error
            ? err.message
            : 'Surani yuklab boʻlmadi. Internet aloqasini tekshiring.',
      });
    }
  }

  /* ---------------------------------------------------------------------- */
  /*  Unified Transport Controls (used by Mini, Expanded, Module, Lock)      */
  /* ---------------------------------------------------------------------- */

  public async play(): Promise<void> {
    const activeType = this.state.activeType;
    if (!activeType) return;
    if (this.audio && this.audio.getAttribute('src')) {
      if (activeType === 'music' && this.state.music.eqEnabled) {
        this.ensureEqGraph();
        this.resumeAudioContextIfNeeded();
      }
      requestAudioFocus(activeType);
      try {
        await this.audio.play();
      } catch (err) {
        const isAbort = err instanceof Error && err.name === 'AbortError';
        if (isAbort) return;
        this.logPlaybackError('play() rejected', {
          error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
          networkState: this.audio.networkState,
          readyState: this.audio.readyState,
        });
        this.updateState({
          isPlaying: false,
          isBuffering: false,
          isLoading: false,
          errorMsg: this.formatPlayRejectMessage(err, activeType),
        });
      }
      return;
    }

    if (activeType === 'music' && this.state.music.currentTrack) {
      await this.playMusicTrack(
        this.state.music.currentTrack,
        true,
        this.state.music.positionSec,
      );
    } else if (activeType === 'quran') {
      await this.loadQuranAyah(
        this.state.quran.surahNumber,
        this.state.quran.ayahNumber,
        true,
        this.state.quran.positionSec,
      );
    }
  }

  public pause(): void {
    this.clearRetryTimer();
    this.pendingAutoPlay = false;
    this.audio?.pause();
  }

  public async togglePlay(): Promise<void> {
    if (this.state.isPlaying) {
      this.pause();
    } else {
      await this.play();
    }
  }

  public stop(): void {
    this.clearRetryTimer();
    this.clearSleepTimer();
    this.loadSeq += 1;
    this.loadedChapterKey = null;
    this.pendingAutoPlay = false;
    this.pendingSeekSec = null;
    if (this.audio) {
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.audio.load();
    }
    this.revokeObjectUrl();
    if (this.state.activeType) releaseAudioFocus(this.state.activeType);
    this.updateMediaSessionState('none');
    this.updateState({
      activeType: null,
      isPlaying: false,
      isBuffering: false,
      isLoading: false,
      expandedOpen: false,
      errorMsg: null,
      currentSec: 0,
      durationSec: 0,
      quran: {
        ...this.state.quran,
        isChapterMode: false,
        syncMode: 'none',
        timings: [],
        timingSource: null,
        surahCurrentSec: 0,
        surahDurationSec: 0,
        ayahCurrentSec: 0,
        ayahDurationSec: 0,
        ayahPct: 0,
      },
    });
    this.persistNow(true);
  }

  public onOfflineSurahDeleted(reciter: QuranReciterId, surahNumber: number): void {
    const qr = this.state.quran;
    if (
      this.state.activeType !== 'quran' ||
      qr.reciter !== reciter ||
      qr.surahNumber !== surahNumber
    ) {
      return;
    }
    this.loadedChapterKey = null;
    if (this.state.isOffline) {
      if (this.audio) {
        try {
          this.audio.pause();
          this.audio.removeAttribute('src');
          this.audio.load();
        } catch {
          // Ignore
        }
      }
      this.revokeObjectUrl();
      this.updateMediaSessionState('paused');
      this.updateState({
        isPlaying: false,
        isBuffering: false,
        isLoading: false,
        isOffline: false,
        errorMsg:
          typeof navigator !== 'undefined' && !navigator.onLine
            ? 'Bu suraning oflayn fayli oʻchirildi. Tinglash uchun internetga ulaning.'
            : null,
      });
      this.persistNow(true);
    }
  }

  public seekSurahTo(seconds: number, explicitAyahNumber?: number): void {
    const qr = this.state.quran;
    if (!qr.isChapterMode || qr.timings.length === 0) {
      this.seekTo(seconds);
      return;
    }
    const maxDur = qr.surahDurationSec || this.state.durationSec || seconds;
    const safe = Math.max(0, Math.min(maxDur, seconds));
    if (this.audio && Number.isFinite(this.audio.duration) && this.audio.duration > 0) {
      try {
        this.audio.currentTime = Math.max(0, Math.min(this.audio.duration - 0.05, safe));
        this.pendingSeekSec = null;
      } catch {
        this.pendingSeekSec = safe;
      }
    } else {
      this.pendingSeekSec = safe;
    }

    const hit = findAyahAtTimeMs(qr.timings, safe * 1000);
    const nextAyah = explicitAyahNumber ?? hit?.ayahNumber ?? qr.ayahNumber;
    const ayahChanged = nextAyah !== qr.ayahNumber;

    this.state = {
      ...this.state,
      currentSec: safe,
      durationSec: maxDur,
      quran: {
        ...qr,
        ayahNumber: nextAyah,
        positionSec: safe,
        durationSec: maxDur,
        surahCurrentSec: safe,
        surahDurationSec: maxDur,
        ayahCurrentSec: hit?.ayahCurrentSec ?? 0,
        ayahDurationSec: hit?.ayahDurationSec ?? qr.ayahDurationSec,
        ayahPct: hit?.ayahPct ?? 0,
      },
    };
    if (ayahChanged) {
      this.syncMediaSessionMetadata();
      this.hostCallbacks.onQuranPosition?.(qr.surahNumber, nextAyah, false);
    }
    this.syncMediaSessionPosition();
    this.emit();
  }

  public seekTo(seconds: number): void {
    if (this.state.activeType === 'quran' && this.state.quran.isChapterMode) {
      this.seekSurahTo(seconds);
      return;
    }
    const safe = Math.max(0, Math.min(this.state.durationSec || seconds, seconds));
    if (this.audio && Number.isFinite(this.audio.duration) && this.audio.duration > 0) {
      try {
        this.audio.currentTime = safe;
        this.pendingSeekSec = null;
      } catch {
        // Ignore seek race
      }
    } else {
      this.pendingSeekSec = safe;
    }
    if (this.state.activeType === 'music') {
      this.state = {
        ...this.state,
        currentSec: safe,
        music: {...this.state.music, positionSec: safe},
      };
    } else if (this.state.activeType === 'quran') {
      const dur = this.state.durationSec;
      this.state = {
        ...this.state,
        currentSec: safe,
        quran: {
          ...this.state.quran,
          positionSec: safe,
          ayahCurrentSec: safe,
          ayahPct: dur > 0 ? Math.min(100, Math.max(0, (safe / dur) * 100)) : 0,
        },
      };
    }
    this.syncMediaSessionPosition();
    this.emit();
  }

  public async next(auto = false): Promise<void> {
    if (this.state.activeType === 'music') {
      const q = this.state.music.queue;
      if (q.length === 0) return;

      if (auto && this.state.music.repeat === 'one' && this.audio) {
        this.audio.currentTime = 0;
        requestAudioFocus('music');
        this.resumeAudioContextIfNeeded();
        await this.audio.play().catch((err) => {
          this.logPlaybackError('Repeat-one music replay failed', {
            error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
          });
          this.updateState({
            isPlaying: false,
            errorMsg: this.formatPlayRejectMessage(err, 'music'),
          });
        });
        return;
      }

      if (this.state.music.shuffle && q.length > 1) {
        const candidates = q.filter((t) => t.id !== this.state.music.currentItemId);
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        if (pick) await this.playMusicTrack(pick, true, 0);
        return;
      }

      const idx = q.findIndex((t) => t.id === this.state.music.currentItemId);
      const nextIdx = idx + 1;
      if (nextIdx < q.length) {
        await this.playMusicTrack(q[nextIdx], true, 0);
      } else if (this.state.music.repeat === 'all') {
        await this.playMusicTrack(q[0], true, 0);
      } else {
        this.pause();
      }
      return;
    }

    if (this.state.activeType === 'quran') {
      const qr = this.state.quran;
      const mem = qr.activeMemLoop;
      if (auto && mem && mem.surahNumber === qr.surahNumber) {
        if (qr.ayahNumber < mem.toAyah) {
          await this.loadQuranAyah(qr.surahNumber, qr.ayahNumber + 1, true, 0);
        } else {
          const nextCount = mem.completedRepeats + 1;
          this.hostCallbacks.onMemorizationLoopProgress?.(mem.id, nextCount);
          if (nextCount < mem.targetRepeats) {
            this.setMemorizationLoop({...mem, completedRepeats: nextCount});
            await this.loadQuranAyah(mem.surahNumber, mem.fromAyah, true, 0);
          } else {
            this.setMemorizationLoop(null);
            this.pause();
          }
        }
        return;
      }

      if (auto && qr.repeatMode === 'ayah' && this.audio) {
        this.audio.currentTime = 0;
        requestAudioFocus('quran');
        await this.audio.play().catch((err) => {
          this.logPlaybackError('Repeat-ayah replay failed', {
            error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
          });
          this.updateState({
            isPlaying: false,
            errorMsg: this.formatPlayRejectMessage(err, 'quran'),
          });
        });
        return;
      }

      if (auto && qr.repeatMode === 'range') {
        const from = Math.max(1, Math.min(qr.rangeFrom, qr.ayahCount));
        const to = Math.max(from, Math.min(qr.rangeTo, qr.ayahCount));
        if (qr.ayahNumber < to) {
          await this.loadQuranAyah(qr.surahNumber, qr.ayahNumber + 1, true, 0);
        } else {
          await this.loadQuranAyah(qr.surahNumber, from, true, 0);
        }
        return;
      }

      if (qr.ayahNumber < qr.ayahCount) {
        await this.loadQuranAyah(qr.surahNumber, qr.ayahNumber + 1, auto || this.state.isPlaying, 0);
      } else if (auto && qr.repeatMode === 'surah') {
        await this.loadQuranAyah(qr.surahNumber, 1, true, 0);
      } else if (qr.surahNumber < 114) {
        await this.loadQuranAyah(qr.surahNumber + 1, 1, auto || this.state.isPlaying, 0);
      } else {
        this.pause();
      }
    }
  }

  public async previous(): Promise<void> {
    if (this.state.activeType === 'quran') {
      const qr = this.state.quran;
      if (qr.isChapterMode && qr.timings.length > 0) {
        if (qr.ayahCurrentSec > 4) {
          const curT = qr.timings.find((t) => t.ayahNumber === qr.ayahNumber);
          if (curT) {
            this.seekSurahTo(curT.startMs / 1000, qr.ayahNumber);
            return;
          }
        }
      } else if (this.state.currentSec > 4) {
        this.seekTo(0);
        return;
      }

      if (qr.ayahNumber > 1) {
        await this.loadQuranAyah(qr.surahNumber, qr.ayahNumber - 1, this.state.isPlaying, 0);
      } else if (qr.surahNumber > 1) {
        const prevMeta = SURAH_INDEX.find((s) => s.number === qr.surahNumber - 1);
        await this.loadQuranAyah(
          qr.surahNumber - 1,
          prevMeta ? prevMeta.ayahCount : 1,
          this.state.isPlaying,
          0,
        );
      }
      return;
    }

    if (this.state.currentSec > 4) {
      this.seekTo(0);
      return;
    }

    if (this.state.activeType === 'music') {
      const q = this.state.music.queue;
      if (q.length === 0) return;
      const idx = q.findIndex((t) => t.id === this.state.music.currentItemId);
      const prevIdx = idx > 0 ? idx - 1 : q.length - 1;
      await this.playMusicTrack(q[prevIdx], this.state.isPlaying, 0);
    }
  }

  public async skipSurah(delta: -1 | 1): Promise<void> {
    const target = Math.max(1, Math.min(114, this.state.quran.surahNumber + delta));
    if (target === this.state.quran.surahNumber) return;
    await this.loadQuranAyah(target, 1, this.state.isPlaying, 0);
  }

  public setPlaybackRate(rate: number): void {
    const safe = Math.max(0.5, Math.min(2, rate));
    if (this.audio) this.audio.playbackRate = safe;
    if (this.state.activeType === 'music') {
      this.state = {...this.state, music: {...this.state.music, playbackRate: safe}};
    } else if (this.state.activeType === 'quran') {
      this.state = {...this.state, quran: {...this.state.quran, playbackRate: safe}};
    }
    this.syncMediaSessionPosition();
    this.persistNow(true);
    this.emit();
  }

  public setMusicShuffle(shuffle: boolean): void {
    this.state = {...this.state, music: {...this.state.music, shuffle}};
    this.persistNow(true);
    this.emit();
  }

  public setMusicRepeat(repeat: MusicRepeatMode): void {
    this.state = {...this.state, music: {...this.state.music, repeat}};
    this.persistNow(true);
    this.emit();
  }

  public setQuranRepeatMode(repeatMode: QuranRepeatMode): void {
    this.state = {...this.state, quran: {...this.state.quran, repeatMode}};
    this.persistNow(true);
    this.emit();
  }

  public setPauseOnHeadphoneDisconnect(enabled: boolean): void {
    this.state = {...this.state, pauseOnHeadphoneDisconnect: enabled};
    void getNativeMediaPlugin()?.setPauseOnDisconnect?.({enabled});
    this.persistNow(true);
    this.emit();
  }

  public setExpandedOpen(open: boolean): void {
    this.updateState({expandedOpen: open});
  }

  public clearError(): void {
    this.updateState({errorMsg: null});
  }

  /* ---------------------------------------------------------------------- */
  /*  Centralized Sleep Timer (continues across screens)                     */
  /* ---------------------------------------------------------------------- */

  public setSleepMinutes(minutes: number): void {
    this.clearSleepTimer();
    if (minutes <= 0) {
      this.updateState({sleepEndsAt: null, sleepRemainingSec: 0});
      return;
    }
    const endsAt = Date.now() + minutes * 60_000;
    this.updateState({sleepEndsAt: endsAt, sleepRemainingSec: minutes * 60});
    this.sleepTimerId = window.setInterval(() => {
      const rem = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
      if (rem <= 0) {
        const type = this.state.activeType;
        this.pause();
        this.clearSleepTimer();
        this.updateState({sleepEndsAt: null, sleepRemainingSec: 0});
        if (type) this.hostCallbacks.onSleepExpired?.(type);
      } else {
        this.updateState({sleepRemainingSec: rem});
      }
    }, 1000);
  }

  private clearSleepTimer(): void {
    if (this.sleepTimerId !== null) {
      window.clearInterval(this.sleepTimerId);
      this.sleepTimerId = null;
    }
  }

  public dispose(): void {
    this.clearSleepTimer();
    this.clearRetryTimer();
    this.unregisterFocus?.();
    [this.baseAudio, this.eqAudio].forEach((el) => {
      if (!el) return;
      try {
        el.pause();
        el.removeAttribute('src');
        el.load();
      } catch {
        // Ignore teardown race
      }
    });
    this.revokeObjectUrl();
    if (this.audioCtx) void this.audioCtx.close().catch(() => {});
  }
}

export const playbackService = new CentralizedPlaybackService();
