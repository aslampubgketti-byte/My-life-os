import {useSyncExternalStore} from 'react';
import {playbackService, PlaybackSnapshot} from './playbackService';

export function usePlayback(): PlaybackSnapshot {
  return useSyncExternalStore(
    playbackService.subscribe,
    playbackService.getSnapshot,
    playbackService.getSnapshot,
  );
}

export function useHasActivePlayback(): boolean {
  return useSyncExternalStore(
    playbackService.subscribe,
    () => playbackService.getSnapshot().activeType !== null,
    () => false,
  );
}
