/**
 * Shared Audio Focus Coordinator.
 * Guarantees that starting Video, Music, Quran, or Audiobook playback automatically
 * pauses any other active player inside MY LIFE OS (preventing unintended overlap),
 * while keeping each player's UI, queue, and history completely independent.
 */

export type ActiveFocusChannel = 'video' | 'music' | 'quran' | 'audiobook';

type PauseHandler = () => void;

const handlers = new Map<ActiveFocusChannel, PauseHandler>();
let activeChannel: ActiveFocusChannel | null = null;

export function registerMediaChannel(channel: ActiveFocusChannel, pauseFn: PauseHandler): () => void {
  handlers.set(channel, pauseFn);
  return () => {
    if (handlers.get(channel) === pauseFn) {
      handlers.delete(channel);
    }
    if (activeChannel === channel) activeChannel = null;
  };
}

export function requestAudioFocus(channel: ActiveFocusChannel): void {
  activeChannel = channel;
  handlers.forEach((pauseFn, ch) => {
    if (ch !== channel) {
      try {
        pauseFn();
      } catch {
        // Ignore teardown race
      }
    }
  });
}

export function releaseAudioFocus(channel: ActiveFocusChannel): void {
  if (activeChannel === channel) {
    activeChannel = null;
  }
}

export function getActiveAudioChannel(): ActiveFocusChannel | null {
  return activeChannel;
}
