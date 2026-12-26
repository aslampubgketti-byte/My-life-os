/**
 * Persistent Playback State Repository.
 * Stores separate Quran and Music queue/session snapshots in localStorage so
 * reopening MY LIFE OS restores the last known playback state without ever
 * auto-resuming unexpectedly against user intent or OS media-session policy.
 */

import {QuranReciterId, QuranTranslationId} from '../../types';

export type PlaybackType = 'music' | 'quran';
export type MusicRepeatMode = 'off' | 'all' | 'one';
export type QuranRepeatMode = 'off' | 'ayah' | 'range' | 'surah';

export interface MusicQueueEntry {
  id: string;
  title: string;
  artist?: string;
  album?: string;
  fileId: string;
  durationSec: number;
  artworkDataUrl?: string;
  lastPositionSec: number;
}

export interface PersistedMusicState {
  queue: MusicQueueEntry[];
  currentItemId: string | null;
  positionSec: number;
  durationSec: number;
  shuffle: boolean;
  repeat: MusicRepeatMode;
  playbackRate: number;
  eqEnabled: boolean;
  eqBass: number;
  eqMid: number;
  eqTreble: number;
}

export interface PersistedQuranState {
  surahNumber: number;
  ayahNumber: number;
  ayahCount: number;
  surahNameEn: string;
  surahNameAr: string;
  reciter: QuranReciterId;
  translation: QuranTranslationId;
  positionSec: number;
  durationSec: number;
  repeatMode: QuranRepeatMode;
  rangeFrom: number;
  rangeTo: number;
  playbackRate: number;
  queueSurahNumbers: number[]; // Independent Quran queue (e.g., [1, 2, ..., 114])
}

export interface PersistedPlaybackSnapshot {
  version: 1;
  activeType: PlaybackType | null;
  wasPlaying: boolean; // Informational only — NEVER auto-resumes on load
  pauseOnHeadphoneDisconnect: boolean;
  music: PersistedMusicState;
  quran: PersistedQuranState;
  savedAt: string;
}

const STORAGE_KEY = 'mylifeos_playback_state_v1';

export function createDefaultPersistedPlayback(): PersistedPlaybackSnapshot {
  return {
    version: 1,
    activeType: null,
    wasPlaying: false,
    pauseOnHeadphoneDisconnect: true,
    music: {
      queue: [],
      currentItemId: null,
      positionSec: 0,
      durationSec: 0,
      shuffle: false,
      repeat: 'off',
      playbackRate: 1,
      eqEnabled: false,
      eqBass: 0,
      eqMid: 0,
      eqTreble: 0,
    },
    quran: {
      surahNumber: 1,
      ayahNumber: 1,
      ayahCount: 7,
      surahNameEn: 'Al-Faatiha',
      surahNameAr: 'سُورَةُ ٱلْفَاتِحَةِ',
      reciter: 'ar.alafasy',
      translation: 'uz.sodik',
      positionSec: 0,
      durationSec: 0,
      repeatMode: 'off',
      rangeFrom: 1,
      rangeTo: 7,
      playbackRate: 1,
      queueSurahNumbers: Array.from({length: 114}, (_, i) => i + 1),
    },
    savedAt: new Date().toISOString(),
  };
}

export function loadPlaybackSnapshot(): PersistedPlaybackSnapshot {
  const defaults = createDefaultPersistedPlayback();
  if (typeof window === 'undefined' || !window.localStorage) return defaults;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedPlaybackSnapshot>;
    if (!parsed || typeof parsed !== 'object') return defaults;

    const musicQueue = Array.isArray(parsed.music?.queue)
      ? parsed.music!.queue.slice(0, 500).map((q) => ({
          ...q,
          // Avoid inflating localStorage quota with multi-megabyte data URLs in queue snapshots
          artworkDataUrl:
            typeof q.artworkDataUrl === 'string' && q.artworkDataUrl.length < 40_000
              ? q.artworkDataUrl
              : undefined,
        }))
      : defaults.music.queue;

    return {
      version: 1,
      activeType: parsed.activeType === 'music' || parsed.activeType === 'quran' ? parsed.activeType : null,
      wasPlaying: false, // Always restored paused per OS & user-intent safety policy
      pauseOnHeadphoneDisconnect: parsed.pauseOnHeadphoneDisconnect ?? true,
      music: {
        ...defaults.music,
        ...(parsed.music ?? {}),
        queue: musicQueue,
      },
      quran: {
        ...defaults.quran,
        ...(parsed.quran ?? {}),
        queueSurahNumbers:
          Array.isArray(parsed.quran?.queueSurahNumbers) && parsed.quran!.queueSurahNumbers.length > 0
            ? parsed.quran!.queueSurahNumbers
            : defaults.quran.queueSurahNumbers,
      },
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : defaults.savedAt,
    };
  } catch {
    return defaults;
  }
}

export function savePlaybackSnapshot(snapshot: PersistedPlaybackSnapshot): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const safeSnapshot: PersistedPlaybackSnapshot = {
      ...snapshot,
      music: {
        ...snapshot.music,
        // Keep queue persistence lean so localStorage quota is never exhausted
        queue: snapshot.music.queue.slice(0, 500).map((q) => ({
          id: q.id,
          title: q.title,
          artist: q.artist,
          album: q.album,
          fileId: q.fileId,
          durationSec: q.durationSec,
          lastPositionSec: Math.max(0, Math.floor(q.lastPositionSec)),
          artworkDataUrl:
            q.artworkDataUrl && q.artworkDataUrl.length < 40_000 ? q.artworkDataUrl : undefined,
        })),
      },
      savedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safeSnapshot));
  } catch {
    // Gracefully skip if storage quota is full
  }
}
