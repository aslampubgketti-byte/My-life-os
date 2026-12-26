/**
 * Capacitor Native MediaPlayback Bridge.
 * When MY LIFE OS runs inside the Android APK compiled with android-integration/
 * (Media3 PlaybackService + MediaSessionService + ExoPlayer), commands route
 * directly to the foreground MediaSessionService via MediaController.
 *
 * In standard Web / PWA browsers where the native plugin is absent, this module
 * reports `isNativeMediaAvailable() === false` and PlaybackService uses the
 * centralized singleton HTML5 Audio + MediaSession API engine.
 */

import {MusicRepeatMode, PlaybackType, QuranRepeatMode} from './playbackRepository';

export interface NativePlaybackStateEvent {
  activeType: PlaybackType | null;
  isPlaying: boolean;
  isBuffering: boolean;
  positionMs: number;
  durationMs: number;
  playbackSpeed: number;
  title: string;
  subtitle: string;
  mediaId: string;
  error?: string;
}

interface MediaPlaybackPlugin {
  isAvailable?: () => Promise<{available: boolean}>;
  setActiveQueue?: (opts: {
    type: PlaybackType;
    items: Array<{
      id: string;
      uri: string;
      title: string;
      artist: string;
      album: string;
      artworkUri?: string;
    }>;
    startIndex: number;
    startPositionMs: number;
    autoPlay: boolean;
  }) => Promise<void>;
  play?: () => Promise<void>;
  pause?: () => Promise<void>;
  stop?: () => Promise<void>;
  seekTo?: (opts: {positionMs: number}) => Promise<void>;
  next?: () => Promise<void>;
  previous?: () => Promise<void>;
  setPlaybackSpeed?: (opts: {speed: number}) => Promise<void>;
  setRepeatMode?: (opts: {mode: MusicRepeatMode | QuranRepeatMode}) => Promise<void>;
  setShuffleEnabled?: (opts: {enabled: boolean}) => Promise<void>;
  setPauseOnDisconnect?: (opts: {enabled: boolean}) => Promise<void>;
  requestNotificationPermission?: () => Promise<{granted: boolean}>;
  addListener?: (
    eventName: 'playbackState' | 'queueTransition' | 'audioError' | 'headphoneDisconnect',
    listener: (data: NativePlaybackStateEvent | Record<string, unknown>) => void,
  ) => Promise<{remove: () => Promise<void>}>;
}

interface CapacitorWindow extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    Plugins?: {
      MediaPlayback?: MediaPlaybackPlugin;
    };
  };
}

export function getNativeMediaPlugin(): MediaPlaybackPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as CapacitorWindow).Capacitor;
  if (!cap?.Plugins?.MediaPlayback) return null;
  if (typeof cap.isNativePlatform === 'function' && !cap.isNativePlatform()) return null;
  return cap.Plugins.MediaPlayback;
}

export function isNativeMediaAvailable(): boolean {
  return getNativeMediaPlugin() !== null;
}

export async function requestAndroidNotificationPermission(): Promise<boolean> {
  const plugin = getNativeMediaPlugin();
  if (plugin?.requestNotificationPermission) {
    try {
      const res = await plugin.requestNotificationPermission();
      return Boolean(res?.granted);
    } catch {
      return false;
    }
  }
  if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
    try {
      const res = await Notification.requestPermission();
      return res === 'granted';
    } catch {
      return false;
    }
  }
  return typeof Notification !== 'undefined' && Notification.permission === 'granted';
}
