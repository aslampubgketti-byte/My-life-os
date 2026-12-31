import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Disc3,
  Heart,
  ImagePlus,
  ListMusic,
  Loader2,
  Moon,
  Music,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {AppDataState, MediaItem, MediaPlaylist} from '../../types';
import {genId} from '../../lib/utils';
import {
  deleteMediaBlob,
  formatMediaClock,
  formatMediaSize,
  probeMediaDuration,
  saveMediaBlob,
} from '../../lib/mediaFiles';
import {playbackService} from '../../lib/playback/playbackService';
import {usePlayback} from '../../lib/playback/usePlayback';
import {MusicQueueEntry} from '../../lib/playback/playbackRepository';
import {Card, ConfirmDialog, EmptyState, inputCls, labelCls, primaryBtnCls, secondaryBtnCls, Sheet} from '../ui';

interface MusicPlayerViewProps {
  state: AppDataState;
  onUpdate: (updater: (prev: AppDataState) => AppDataState) => void;
  selectedItemId?: string | null;
  onSelectItemId: (id: string | null) => void;
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
const SLEEP_OPTIONS = [0, 5, 10, 15, 30, 45, 60];

type BrowseTab = 'tracks' | 'albums' | 'artists' | 'playlists' | 'queue';

export const MusicPlayerView: React.FC<MusicPlayerViewProps> = ({
  state,
  onUpdate,
  selectedItemId,
  onSelectItemId,
}) => {
  const lang = state.settings.language;
  const mc = state.mediaCenter;
  const prefs = mc.musicPrefs;
  const pb = usePlayback();

  const tracks = useMemo(() => mc.items.filter((i) => i.kind === 'music'), [mc.items]);
  const playlists = useMemo(() => mc.playlists.filter((p) => p.kind === 'music'), [mc.playlists]);

  const queueItems = useMemo(() => {
    const mapped = mc.musicQueue
      .map((id) => tracks.find((t) => t.id === id))
      .filter(Boolean) as MediaItem[];
    return mapped.length > 0 ? mapped : tracks;
  }, [mc.musicQueue, tracks]);

  const toQueueEntry = useCallback(
    (item: MediaItem): MusicQueueEntry => ({
      id: item.id,
      title: item.title,
      artist: item.artist,
      album: item.album,
      fileId: item.fileId,
      durationSec: item.durationSec,
      artworkDataUrl: item.artworkDataUrl,
      lastPositionSec: item.lastPositionSec,
    }),
    [],
  );

  const activeTrack = useMemo(
    () =>
      tracks.find(
        (t) => t.id === (pb.activeType === 'music' ? pb.music.currentItemId : selectedItemId || pb.music.currentItemId || prefs.lastItemId),
      ) ??
      tracks[0] ??
      null,
    [pb.activeType, pb.music.currentItemId, prefs.lastItemId, selectedItemId, tracks],
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const artInputRef = useRef<HTMLInputElement | null>(null);
  const lastHandledSelectedRef = useRef<string | null>(null);

  const [importing, setImporting] = useState(false);
  const [localErrorMsg, setLocalErrorMsg] = useState<string | null>(null);
  const [browseTab, setBrowseTab] = useState<BrowseTab>('tracks');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'name' | 'duration'>('date');
  const [showEqSheet, setShowEqSheet] = useState(false);
  const [showPlaylistSheet, setShowPlaylistSheet] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [renameTarget, setRenameTarget] = useState<MediaPlaylist | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{type: 'track' | 'playlist'; id: string; label: string} | null>(null);

  const isMusicActive = pb.activeType === 'music';
  const playing = isMusicActive && pb.isPlaying;
  const loading = isMusicActive && (pb.isLoading || pb.isBuffering);
  const currentSec = isMusicActive ? pb.currentSec : activeTrack?.lastPositionSec ?? pb.music.positionSec ?? 0;
  const durationSec = isMusicActive ? pb.durationSec : activeTrack?.durationSec ?? pb.music.durationSec ?? 0;
  const errorMsg = localErrorMsg || (isMusicActive ? pb.errorMsg : null);
  const eqError = pb.music.eqError;
  const sleepRemainingSec = isMusicActive ? pb.sleepRemainingSec : 0;

  // Keep independent Music Queue synced into centralized playbackService
  useEffect(() => {
    const entries = queueItems.map(toQueueEntry);
    playbackService.syncMusicQueue(entries, {
      shuffle: prefs.shuffle,
      repeat: prefs.repeat,
      playbackRate: prefs.playbackRate,
      eqEnabled: prefs.eqEnabled,
      eqBass: prefs.eqBass,
      eqMid: prefs.eqMid,
      eqTreble: prefs.eqTreble,
    });
  }, [
    prefs.eqBass,
    prefs.eqEnabled,
    prefs.eqMid,
    prefs.eqTreble,
    prefs.playbackRate,
    prefs.repeat,
    prefs.shuffle,
    queueItems,
    toQueueEntry,
  ]);

  // Honor explicit external track selection (e.g., from Media Center dashboard)
  useEffect(() => {
    if (!selectedItemId || selectedItemId === lastHandledSelectedRef.current) return;
    const target = tracks.find((t) => t.id === selectedItemId);
    if (!target) return;
    lastHandledSelectedRef.current = selectedItemId;
    if (pb.activeType === 'music' && pb.music.currentItemId === target.id && pb.isPlaying) {
      return;
    }
    setLocalErrorMsg(null);
    void playbackService.playMusicTrack(toQueueEntry(target), true);
  }, [pb.activeType, pb.isPlaying, pb.music.currentItemId, selectedItemId, toQueueEntry, tracks]);

  const handlePlayTrack = useCallback(
    (item: MediaItem, autoPlay = true) => {
      setLocalErrorMsg(null);
      lastHandledSelectedRef.current = item.id;
      onSelectItemId(item.id);
      void playbackService.playMusicTrack(toQueueEntry(item), autoPlay);
    },
    [onSelectItemId, toQueueEntry],
  );

  const playNext = useCallback(
    (auto = false) => {
      if (pb.activeType === 'music') {
        void playbackService.next(auto);
        return;
      }
      if (queueItems.length === 0) return;
      const idx = queueItems.findIndex((t) => t.id === activeTrack?.id);
      const nextItem = queueItems[(idx + 1) % queueItems.length];
      if (nextItem) handlePlayTrack(nextItem, true);
    },
    [activeTrack?.id, handlePlayTrack, pb.activeType, queueItems],
  );

  const playPrev = useCallback(() => {
    if (pb.activeType === 'music') {
      void playbackService.previous();
      return;
    }
    if (queueItems.length === 0) return;
    const idx = queueItems.findIndex((t) => t.id === activeTrack?.id);
    const prevIdx = idx > 0 ? idx - 1 : queueItems.length - 1;
    handlePlayTrack(queueItems[prevIdx], true);
  }, [activeTrack?.id, handlePlayTrack, pb.activeType, queueItems]);

  const handleImportAudio = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setImporting(true);
    setLocalErrorMsg(null);
    const added: MediaItem[] = [];
    try {
      for (const file of Array.from(files)) {
        const fileId = genId('mus_blob');
        const mime = file.type || 'audio/mpeg';
        await saveMediaBlob({
          id: fileId,
          kind: 'music',
          name: file.name,
          mimeType: mime,
          sizeBytes: file.size,
          blob: file,
          savedAt: new Date().toISOString(),
        });
        const dur = await probeMediaDuration(file, 'music');
        const stem = file.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();
        const parts = stem.split(' - ').map((s) => s.trim());
        const artist = parts.length >= 2 ? parts[0] : undefined;
        const title = parts.length >= 2 ? parts.slice(1).join(' - ') : stem || file.name;
        added.push({
          id: genId('mus'),
          kind: 'music',
          title,
          artist,
          fileName: file.name,
          mimeType: mime,
          sizeBytes: file.size,
          durationSec: dur,
          fileId,
          favorite: false,
          playCount: 0,
          lastPositionSec: 0,
          addedAt: new Date().toISOString(),
        });
      }
      if (added.length > 0) {
        onUpdate((prev) => ({
          ...prev,
          mediaCenter: {
            ...prev.mediaCenter,
            items: [...added, ...prev.mediaCenter.items],
            musicQueue: [...prev.mediaCenter.musicQueue, ...added.map((a) => a.id)],
            musicPrefs: {...prev.mediaCenter.musicPrefs, lastItemId: prev.mediaCenter.musicPrefs.lastItemId || added[0].id},
          },
        }));
        if (!activeTrack) onSelectItemId(added[0].id);
      }
    } catch {
      setLocalErrorMsg(lang === 'uz' ? 'Musiqa faylini saqlab boʻlmadi.' : 'Could not save audio file locally.');
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleUploadArtwork = (file: File | null) => {
    if (!file || !activeTrack) return;
    if (file.size > 2 * 1024 * 1024) {
      setLocalErrorMsg(lang === 'uz' ? 'Muqova rasmi 2 MB dan kichik boʻlishi kerak.' : 'Artwork must be under 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result.startsWith('data:image/')) return;
      onUpdate((prev) => ({
        ...prev,
        mediaCenter: {
          ...prev.mediaCenter,
          items: prev.mediaCenter.items.map((x) => (x.id === activeTrack.id ? {...x, artworkDataUrl: result} : x)),
        },
      }));
    };
    reader.readAsDataURL(file);
    if (artInputRef.current) artInputRef.current.value = '';
  };

  const togglePlay = () => {
    if (!activeTrack) return;
    if (pb.activeType === 'music' && pb.music.currentItemId === activeTrack.id) {
      void playbackService.togglePlay();
    } else {
      handlePlayTrack(activeTrack, true);
    }
  };

  const cycleSleep = () => {
    const idx = SLEEP_OPTIONS.indexOf(prefs.sleepMin);
    const next = SLEEP_OPTIONS[(idx + 1) % SLEEP_OPTIONS.length];
    onUpdate((prev) => ({
      ...prev,
      mediaCenter: {...prev.mediaCenter, musicPrefs: {...prev.mediaCenter.musicPrefs, sleepMin: next}},
    }));
    playbackService.setSleepMinutes(next);
  };

  const toggleFavorite = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      mediaCenter: {
        ...prev.mediaCenter,
        items: prev.mediaCenter.items.map((x) => (x.id === id ? {...x, favorite: !x.favorite} : x)),
      },
    }));
  };

  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? tracks.filter((t) => `${t.title} ${t.artist ?? ''} ${t.album ?? ''}`.toLowerCase().includes(q))
      : [...tracks];
    if (sortBy === 'name') list.sort((a, b) => a.title.localeCompare(b.title));
    else if (sortBy === 'duration') list.sort((a, b) => b.durationSec - a.durationSec);
    else list.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
    return list;
  }, [searchQuery, sortBy, tracks]);

  const albums = useMemo(() => {
    const map = new Map<string, MediaItem[]>();
    tracks.forEach((t) => {
      const key = t.album?.trim() || (lang === 'uz' ? 'Albom koʻrsatilmagan' : 'Unknown album');
      map.set(key, [...(map.get(key) ?? []), t]);
    });
    return Array.from(map.entries());
  }, [lang, tracks]);

  const artists = useMemo(() => {
    const map = new Map<string, MediaItem[]>();
    tracks.forEach((t) => {
      const key = t.artist?.trim() || (lang === 'uz' ? 'Nomaʼlum ijrochi' : 'Unknown artist');
      map.set(key, [...(map.get(key) ?? []), t]);
    });
    return Array.from(map.entries());
  }, [lang, tracks]);

  const moveQueueItem = (index: number, delta: -1 | 1) => {
    onUpdate((prev) => {
      const q = prev.mediaCenter.musicQueue.length > 0 ? [...prev.mediaCenter.musicQueue] : tracks.map((t) => t.id);
      const target = index + delta;
      if (target < 0 || target >= q.length) return prev;
      [q[index], q[target]] = [q[target], q[index]];
      return {...prev, mediaCenter: {...prev.mediaCenter, musicQueue: q}};
    });
  };

  const removeFromQueue = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      mediaCenter: {
        ...prev.mediaCenter,
        musicQueue: prev.mediaCenter.musicQueue.filter((x) => x !== id),
      },
    }));
  };

  const addToQueue = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      mediaCenter: {
        ...prev.mediaCenter,
        musicQueue: prev.mediaCenter.musicQueue.includes(id)
          ? prev.mediaCenter.musicQueue
          : [...prev.mediaCenter.musicQueue, id],
      },
    }));
  };

  const createPlaylist = () => {
    const name = newPlaylistName.trim();
    if (!name) return;
    const pl: MediaPlaylist = {
      id: genId('mpl'),
      kind: 'music',
      name,
      itemIds: activeTrack ? [activeTrack.id] : [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({
      ...prev,
      mediaCenter: {...prev.mediaCenter, playlists: [pl, ...prev.mediaCenter.playlists]},
    }));
    setNewPlaylistName('');
  };

  const saveRename = () => {
    if (!renameTarget || !renameValue.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      mediaCenter: {
        ...prev.mediaCenter,
        playlists: prev.mediaCenter.playlists.map((p) =>
          p.id === renameTarget.id ? {...p, name: renameValue.trim(), updatedAt: new Date().toISOString()} : p,
        ),
      },
    }));
    setRenameTarget(null);
    setRenameValue('');
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'track') {
      const target = tracks.find((t) => t.id === deleteTarget.id);
      if (target) await deleteMediaBlob(target.fileId).catch(() => {});
      onUpdate((prev) => ({
        ...prev,
        mediaCenter: {
          ...prev.mediaCenter,
          items: prev.mediaCenter.items.filter((x) => x.id !== deleteTarget.id),
          musicQueue: prev.mediaCenter.musicQueue.filter((id) => id !== deleteTarget.id),
          playlists: prev.mediaCenter.playlists.map((p) => ({
            ...p,
            itemIds: p.itemIds.filter((id) => id !== deleteTarget.id),
          })),
          history: prev.mediaCenter.history.filter((h) => !(h.kind === 'music' && h.itemId === deleteTarget.id)),
          musicPrefs: {
            ...prev.mediaCenter.musicPrefs,
            lastItemId: prev.mediaCenter.musicPrefs.lastItemId === deleteTarget.id ? undefined : prev.mediaCenter.musicPrefs.lastItemId,
          },
        },
      }));
      if (selectedItemId === deleteTarget.id) onSelectItemId(null);
    } else {
      onUpdate((prev) => ({
        ...prev,
        mediaCenter: {
          ...prev.mediaCenter,
          playlists: prev.mediaCenter.playlists.filter((p) => p.id !== deleteTarget.id),
        },
      }));
    }
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.m4a,.flac,.ogg,.wav,.aac"
        className="hidden"
        onChange={(e) => void handleImportAudio(e.target.files)}
      />
      <input
        ref={artInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleUploadArtwork(e.target.files?.[0] ?? null)}
      />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Music className="w-5 h-5 text-emerald-400" />
            {lang === 'uz' ? 'Musiqa pleyer' : 'Music Player'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? 'MP3, M4A, FLAC, OGG, WAV · Navbat · 3-polosali Web Audio EQ'
              : 'MP3, M4A, FLAC, OGG, WAV · Queue · Real 3-band Web Audio EQ'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={importing}
          className={primaryBtnCls}
        >
          <Upload className="w-4 h-4" />
          {importing ? (lang === 'uz' ? 'Yuklanmoqda...' : 'Importing...') : lang === 'uz' ? 'Musiqa qoʻshish' : 'Import audio'}
        </button>
      </div>

      {!activeTrack ? (
        <Card className="p-6">
          <EmptyState
            title={lang === 'uz' ? 'Hali musiqa qoʻshilmagan' : 'No music imported yet'}
            description={
              lang === 'uz'
                ? 'Qurilmangizdan MP3, M4A, FLAC, OGG yoki WAV fayllarni qoʻshing. Fayllar oflayn holda qurilmada saqlanadi.'
                : 'Add MP3, M4A, FLAC, OGG, or WAV files from your device. All files stay locally offline.'
            }
            action={
              <button type="button" onClick={() => fileInputRef.current?.click()} className={primaryBtnCls}>
                <Upload className="w-4 h-4" />
                {lang === 'uz' ? 'Fayl tanlash' : 'Choose audio'}
              </button>
            }
          />
        </Card>
      ) : (
        <Card className="p-5 bg-gradient-to-br from-[#151D19] via-[#101613] to-[#080B0A] border border-white/10 text-[#F5F7F5] space-y-5">
          <div className="flex flex-col sm:flex-row items-center gap-5">
            {/* Artwork */}
            <div className="relative w-32 h-32 rounded-2xl overflow-hidden bg-gradient-to-br from-[#064E3B]/70 to-[#10B981]/20 border border-white/15 shrink-0 flex items-center justify-center shadow-2xl">
              {activeTrack.artworkDataUrl ? (
                <img src={activeTrack.artworkDataUrl} alt={activeTrack.title} className="w-full h-full object-cover" />
              ) : (
                <Disc3 className={`w-14 h-14 text-emerald-200 ${playing ? 'animate-spin' : ''}`} style={{animationDuration: '8s'}} />
              )}
              <button
                type="button"
                onClick={() => artInputRef.current?.click()}
                aria-label="Change artwork"
                className="absolute bottom-1.5 right-1.5 w-8 h-8 rounded-lg bg-black/70 text-white flex items-center justify-center hover:bg-black/90"
              >
                <ImagePlus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 min-w-0 text-center sm:text-left space-y-1">
              <p className="text-[11px] uppercase tracking-wider text-emerald-300 font-semibold">
                {activeTrack.album || (lang === 'uz' ? 'Mahalliy audio' : 'Local audio')}
              </p>
              <h3 className="text-xl font-bold truncate">{activeTrack.title}</h3>
              <p className="text-sm text-slate-300 truncate">
                {activeTrack.artist || (lang === 'uz' ? 'Nomaʼlum ijrochi' : 'Unknown artist')}
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums">
                {formatMediaSize(activeTrack.sizeBytes)} · {activeTrack.playCount}× {lang === 'uz' ? 'tinglangan' : 'plays'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => toggleFavorite(activeTrack.id)}
              className={`min-w-[44px] min-h-[44px] rounded-xl hover:bg-white/10 flex items-center justify-center ${
                activeTrack.favorite ? 'text-rose-400' : 'text-slate-300'
              }`}
              aria-label="Favorite"
            >
              <Heart className={`w-5 h-5 ${activeTrack.favorite ? 'fill-current' : ''}`} />
            </button>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 p-3 flex items-start gap-2 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Scrubber */}
          <div className="space-y-1">
            <input
              type="range"
              min={0}
              max={Math.max(1, durationSec)}
              value={Math.min(currentSec, Math.max(1, durationSec))}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (isMusicActive) {
                  playbackService.seekTo(v);
                } else if (activeTrack) {
                  lastHandledSelectedRef.current = activeTrack.id;
                  onSelectItemId(activeTrack.id);
                  void playbackService.playMusicTrack(toQueueEntry(activeTrack), false, v);
                }
              }}
              disabled={!activeTrack || durationSec <= 0}
              className="w-full glass-range accent-[var(--lg-accent)] cursor-pointer"
            />
            <div className="flex justify-between text-xs text-slate-400 tabular-nums">
              <span>{formatMediaClock(currentSec)}</span>
              <span>{formatMediaClock(durationSec)}</span>
            </div>
          </div>

          {/* Main Transport */}
          <div className="flex items-center justify-center gap-3 sm:gap-5">
            <button
              type="button"
              onClick={() => {
                const next = !prefs.shuffle;
                playbackService.setMusicShuffle(next);
                onUpdate((prev) => ({
                  ...prev,
                  mediaCenter: {
                    ...prev.mediaCenter,
                    musicPrefs: {...prev.mediaCenter.musicPrefs, shuffle: next},
                  },
                }));
              }}
              className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-transform active:scale-90 cursor-pointer ${
                prefs.shuffle ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/30' : 'text-slate-300 hover:bg-white/10'
              }`}
              aria-label={lang === 'uz' ? 'Aralashtirish' : 'Shuffle'}
            >
              <Shuffle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={playPrev}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
              aria-label={lang === 'uz' ? 'Oldingi' : 'Previous'}
            >
              <SkipBack className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              disabled={!activeTrack}
              className="w-16 h-16 rounded-full glass-btn-primary flex items-center justify-center shadow-xl disabled:opacity-40 cursor-pointer"
              aria-label={playing ? (lang === 'uz' ? 'Toʻxtatish' : 'Pause') : lang === 'uz' ? 'Ijro etish' : 'Play'}
            >
              {loading && !playing ? (
                <Loader2 className="w-7 h-7 animate-spin" />
              ) : playing ? (
                <Pause className="w-7 h-7 fill-current" />
              ) : (
                <Play className="w-7 h-7 fill-current ml-0.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => playNext(false)}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
              aria-label={lang === 'uz' ? 'Keyingi' : 'Next'}
            >
              <SkipForward className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                const order: Array<'off' | 'all' | 'one'> = ['off', 'all', 'one'];
                const next = order[(order.indexOf(prefs.repeat) + 1) % order.length];
                playbackService.setMusicRepeat(next);
                onUpdate((prev) => ({
                  ...prev,
                  mediaCenter: {...prev.mediaCenter, musicPrefs: {...prev.mediaCenter.musicPrefs, repeat: next}},
                }));
              }}
              className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-transform active:scale-90 cursor-pointer ${
                prefs.repeat !== 'off' ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-400/30' : 'text-slate-300 hover:bg-white/10'
              }`}
              aria-label={lang === 'uz' ? 'Takrorlash' : 'Repeat'}
            >
              {prefs.repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
            </button>
          </div>

          {/* Utility Row */}
          <div className="grid grid-cols-4 gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                const idx = SPEEDS.indexOf(prefs.playbackRate || 1);
                const next = SPEEDS[(idx + 1) % SPEEDS.length];
                playbackService.setPlaybackRate(next);
                onUpdate((prev) => ({
                  ...prev,
                  mediaCenter: {...prev.mediaCenter, musicPrefs: {...prev.mediaCenter.musicPrefs, playbackRate: next}},
                }));
              }}
              className="min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 font-semibold tabular-nums"
            >
              {prefs.playbackRate || 1}×
            </button>
            <button
              type="button"
              onClick={cycleSleep}
              className={`min-h-[44px] rounded-xl flex items-center justify-center gap-1 ${
                sleepRemainingSec > 0 ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40' : 'bg-white/10 hover:bg-white/15'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                {sleepRemainingSec > 0 ? formatMediaClock(sleepRemainingSec) : lang === 'uz' ? 'Taymer' : 'Sleep'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShowEqSheet(true)}
              className={`min-h-[44px] rounded-xl flex items-center justify-center gap-1 ${
                prefs.eqEnabled ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40' : 'bg-white/10 hover:bg-white/15'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>EQ</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPlaylistSheet(true)}
              className="min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center gap-1"
            >
              <ListMusic className="w-3.5 h-3.5" />
              <span>{lang === 'uz' ? 'Pleylist' : 'Lists'}</span>
            </button>
          </div>
        </Card>
      )}

      {/* Sub-navigation */}
      {tracks.length > 0 && (
        <>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(
              [
                {id: 'tracks', uz: 'Treklar', en: 'Tracks'},
                {id: 'queue', uz: 'Navbat', en: 'Queue'},
                {id: 'albums', uz: 'Albomlar', en: 'Albums'},
                {id: 'artists', uz: 'Ijrochilar', en: 'Artists'},
                {id: 'playlists', uz: 'Pleylistlar', en: 'Playlists'},
              ] as {id: BrowseTab; uz: string; en: string}[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setBrowseTab(t.id)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap ${
                  browseTab === t.id
                    ? 'bg-emerald-600 text-white'
                    : 'glass-card text-slate-600 dark:text-slate-300'
                }`}
              >
                {lang === 'uz' ? t.uz : t.en}
              </button>
            ))}
          </div>

          {browseTab === 'tracks' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={lang === 'uz' ? 'Musiqa, ijrochi, albom qidirish...' : 'Search track, artist, album...'}
                    className={`${inputCls} pl-9`}
                  />
                </div>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'date' | 'name' | 'duration')}
                  className="rounded-xl border border-slate-200 dark:border-white/[0.09] glass-surface px-3 text-xs"
                >
                  <option value="date">{lang === 'uz' ? 'Yangi' : 'Newest'}</option>
                  <option value="name">{lang === 'uz' ? 'Nomi' : 'Name'}</option>
                  <option value="duration">{lang === 'uz' ? 'Davomiylik' : 'Duration'}</option>
                </select>
              </div>
              <Card className="divide-y divide-slate-100 dark:divide-white/[0.08]">
                {filteredTracks.map((t) => {
                  const isActive = activeTrack?.id === t.id;
                  return (
                    <div key={t.id} className={`p-3 flex items-center gap-3 ${isActive ? 'bg-emerald-500/10' : ''}`}>
                      <button
                        type="button"
                        onClick={() => handlePlayTrack(t, true)}
                        className="flex-1 min-w-0 text-left flex items-center gap-3"
                      >
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isActive ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-white/5 text-emerald-400'}`}>
                          <Music className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{t.title}</p>
                          <p className="text-xs text-slate-500 truncate tabular-nums">
                            {t.artist || (lang === 'uz' ? 'Ijrochi yoʻq' : 'Unknown')} · {formatMediaClock(t.durationSec)}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => addToQueue(t.id)}
                        className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-emerald-400"
                        title={lang === 'uz' ? 'Navbatga qoʻshish' : 'Add to queue'}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(t.id)}
                        aria-label={t.favorite ? (lang === 'uz' ? 'Sevimlilardan olib tashlash' : 'Remove from favorites') : (lang === 'uz' ? 'Sevimlilarga qoʻshish' : 'Add to favorites')}
                        aria-pressed={Boolean(t.favorite)}
                        className={`min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center ${
                          t.favorite ? 'text-rose-400' : 'text-slate-400'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${t.favorite ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({type: 'track', id: t.id, label: t.title})}
                        aria-label={lang === 'uz' ? `${t.title} trekini oʻchirish` : `Delete ${t.title}`}
                        className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </Card>
            </div>
          )}

          {browseTab === 'queue' && (
            <Card className="divide-y divide-slate-100 dark:divide-white/[0.08]">
              {queueItems.map((t, idx) => (
                <div key={t.id} className={`p-3 flex items-center gap-2 ${activeTrack?.id === t.id ? 'bg-emerald-500/10' : ''}`}>
                  <span className="text-xs text-slate-400 w-5 tabular-nums">{idx + 1}</span>
                  <button type="button" onClick={() => handlePlayTrack(t, true)} className="flex-1 min-w-0 text-left">
                    <p className="text-sm font-medium truncate">{t.title}</p>
                    <p className="text-xs text-slate-500 truncate">{t.artist || formatMediaClock(t.durationSec)}</p>
                  </button>
                  <button type="button" onClick={() => moveQueueItem(idx, -1)} disabled={idx === 0} aria-label={lang === 'uz' ? `${t.title} — navbatda yuqoriga` : `Move ${t.title} up in queue`} className="p-2 text-slate-400 disabled:opacity-30">
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => moveQueueItem(idx, 1)} disabled={idx === queueItems.length - 1} aria-label={lang === 'uz' ? `${t.title} — navbatda pastga` : `Move ${t.title} down in queue`} className="p-2 text-slate-400 disabled:opacity-30">
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => removeFromQueue(t.id)} aria-label={lang === 'uz' ? `${t.title} — navbatdan olib tashlash` : `Remove ${t.title} from queue`} className="p-2 text-slate-400 hover:text-rose-400">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </Card>
          )}

          {browseTab === 'albums' && (
            <div className="grid sm:grid-cols-2 gap-3">
              {albums.map(([name, items]) => (
                <Card key={name} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{name}</p>
                    <p className="text-xs text-slate-500">{items.length} {lang === 'uz' ? 'ta trek' : 'tracks'}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdate((prev) => ({
                        ...prev,
                        mediaCenter: {...prev.mediaCenter, musicQueue: items.map((i) => i.id)},
                      }));
                      handlePlayTrack(items[0], true);
                    }}
                    className={secondaryBtnCls}
                  >
                    <Play className="w-3.5 h-3.5" />
                    {lang === 'uz' ? 'Ijro' : 'Play'}
                  </button>
                </Card>
              ))}
            </div>
          )}

          {browseTab === 'artists' && (
            <div className="grid sm:grid-cols-2 gap-3">
              {artists.map(([name, items]) => (
                <Card key={name} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{name}</p>
                    <p className="text-xs text-slate-500">{items.length} {lang === 'uz' ? 'ta trek' : 'tracks'}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdate((prev) => ({
                        ...prev,
                        mediaCenter: {...prev.mediaCenter, musicQueue: items.map((i) => i.id)},
                      }));
                      handlePlayTrack(items[0], true);
                    }}
                    className={secondaryBtnCls}
                  >
                    <Play className="w-3.5 h-3.5" />
                    {lang === 'uz' ? 'Ijro' : 'Play'}
                  </button>
                </Card>
              ))}
            </div>
          )}

          {browseTab === 'playlists' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  value={newPlaylistName}
                  onChange={(e) => setNewPlaylistName(e.target.value)}
                  placeholder={lang === 'uz' ? 'Yangi pleylist nomi...' : 'New playlist name...'}
                  className={inputCls}
                />
                <button type="button" onClick={createPlaylist} className={primaryBtnCls}>
                  <Plus className="w-4 h-4" />
                  {lang === 'uz' ? 'Yaratish' : 'Create'}
                </button>
              </div>
              {playlists.length === 0 ? (
                <p className="text-xs text-slate-500">{lang === 'uz' ? 'Hali musiqa pleylistlari yoʻq.' : 'No music playlists yet.'}</p>
              ) : (
                playlists.map((pl) => (
                  <Card key={pl.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{pl.name}</p>
                        <p className="text-xs text-slate-500">{pl.itemIds.length} {lang === 'uz' ? 'ta trek' : 'tracks'}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (pl.itemIds.length === 0) return;
                            onUpdate((prev) => ({
                              ...prev,
                              mediaCenter: {...prev.mediaCenter, musicQueue: pl.itemIds},
                            }));
                            const first = tracks.find((tr) => tr.id === pl.itemIds[0]);
                            if (first) handlePlayTrack(first, true);
                          }}
                          aria-label={lang === 'uz' ? `${pl.name} pleylistini ijro etish` : `Play playlist ${pl.name}`}
                          className={secondaryBtnCls}
                        >
                          <Play className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRenameTarget(pl);
                            setRenameValue(pl.name);
                          }}
                          className={secondaryBtnCls}
                        >
                          {lang === 'uz' ? 'Nomlash' : 'Rename'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({type: 'playlist', id: pl.id, label: pl.name})}
                          aria-label={lang === 'uz' ? `${pl.name} pleylistini oʻchirish` : `Delete playlist ${pl.name}`}
                          className="p-2 text-slate-400 hover:text-rose-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </Card>
                ))
              )}
            </div>
          )}
        </>
      )}

      {/* Real Web Audio API 3-Band EQ Sheet */}
      <Sheet
        open={showEqSheet}
        title={lang === 'uz' ? 'Ekvalayzer (Web Audio 3-polosa)' : 'Equalizer (Real 3-Band Web Audio)'}
        onClose={() => setShowEqSheet(false)}
      >
        <div className="space-y-4">
          <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-white/5 cursor-pointer">
            <span className="text-sm font-medium">{lang === 'uz' ? 'Ekvalayzerni yoqish' : 'Enable equalizer'}</span>
            <input
              type="checkbox"
              checked={prefs.eqEnabled}
              onChange={(e) => {
                const enabled = e.target.checked;
                playbackService.setMusicEq({enabled});
                onUpdate((prev) => ({
                  ...prev,
                  mediaCenter: {...prev.mediaCenter, musicPrefs: {...prev.mediaCenter.musicPrefs, eqEnabled: enabled}},
                }));
              }}
              className="w-5 h-5 accent-[#10B981]"
            />
          </label>
          {eqError && <p className="text-xs text-rose-400">{eqError}</p>}
          {(
            [
              {key: 'eqBass' as const, label: 'Bass (120 Hz)', value: prefs.eqBass},
              {key: 'eqMid' as const, label: 'Mid (1 kHz)', value: prefs.eqMid},
              {key: 'eqTreble' as const, label: 'Treble (8 kHz)', value: prefs.eqTreble},
            ]
          ).map((band) => (
            <div key={band.key}>
              <div className="flex justify-between mb-1">
                <span className={labelCls}>{band.label}</span>
                <span className="text-xs font-semibold tabular-nums text-emerald-400">
                  {band.value > 0 ? `+${band.value} dB` : `${band.value} dB`}
                </span>
              </div>
              <input
                type="range"
                min={-10}
                max={10}
                step={1}
                value={band.value}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  playbackService.setMusicEq({
                    bass: band.key === 'eqBass' ? val : undefined,
                    mid: band.key === 'eqMid' ? val : undefined,
                    treble: band.key === 'eqTreble' ? val : undefined,
                  });
                  onUpdate((prev) => ({
                    ...prev,
                    mediaCenter: {...prev.mediaCenter, musicPrefs: {...prev.mediaCenter.musicPrefs, [band.key]: val}},
                  }));
                }}
                className="w-full accent-[#10B981]"
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() => {
              playbackService.setMusicEq({bass: 0, mid: 0, treble: 0});
              onUpdate((prev) => ({
                ...prev,
                mediaCenter: {
                  ...prev.mediaCenter,
                  musicPrefs: {...prev.mediaCenter.musicPrefs, eqBass: 0, eqMid: 0, eqTreble: 0},
                },
              }));
            }}
            className={`${secondaryBtnCls} w-full justify-center`}
          >
            {lang === 'uz' ? 'Standart (0 dB) ga qaytarish' : 'Reset flat (0 dB)'}
          </button>
        </div>
      </Sheet>

      {/* Add current track to playlist Sheet */}
      <Sheet
        open={showPlaylistSheet}
        title={lang === 'uz' ? 'Pleylistga qoʻshish' : 'Add to Playlist'}
        onClose={() => setShowPlaylistSheet(false)}
      >
        <div className="space-y-3">
          <div className="flex gap-2">
            <input
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder={lang === 'uz' ? 'Yangi pleylist nomi' : 'New playlist name'}
              className={inputCls}
            />
            <button
              type="button"
              onClick={createPlaylist}
              aria-label={lang === 'uz' ? 'Pleylist yaratish' : 'Create playlist'}
              className={primaryBtnCls}
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          {playlists.map((pl) => {
            const exists = activeTrack ? pl.itemIds.includes(activeTrack.id) : false;
            return (
              <button
                key={pl.id}
                type="button"
                onClick={() => {
                  if (!activeTrack) return;
                  onUpdate((prev) => ({
                    ...prev,
                    mediaCenter: {
                      ...prev.mediaCenter,
                      playlists: prev.mediaCenter.playlists.map((p) => {
                        if (p.id !== pl.id) return p;
                        return {
                          ...p,
                          itemIds: exists ? p.itemIds.filter((id) => id !== activeTrack.id) : [...p.itemIds, activeTrack.id],
                          updatedAt: new Date().toISOString(),
                        };
                      }),
                    },
                  }));
                }}
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-white/5 flex items-center justify-between text-left"
              >
                <span className="text-sm font-medium">{pl.name}</span>
                <span className="text-xs text-emerald-400">
                  {exists ? (lang === 'uz' ? 'Qoʻshilgan' : 'Added') : lang === 'uz' ? '+ Qoʻshish' : '+ Add'}
                </span>
              </button>
            );
          })}
        </div>
      </Sheet>

      {/* Rename Playlist Sheet */}
      <Sheet
        open={Boolean(renameTarget)}
        title={lang === 'uz' ? 'Pleylist nomini oʻzgartirish' : 'Rename Playlist'}
        onClose={() => setRenameTarget(null)}
      >
        <div className="space-y-3">
          <input value={renameValue} onChange={(e) => setRenameValue(e.target.value)} className={inputCls} />
          <button type="button" onClick={saveRename} className={`${primaryBtnCls} w-full justify-center`}>
            {lang === 'uz' ? 'Saqlash' : 'Save'}
          </button>
        </div>
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={lang === 'uz' ? 'Oʻchirishni tasdiqlang' : 'Confirm deletion'}
        description={
          deleteTarget
            ? lang === 'uz'
              ? `"${deleteTarget.label}" oʻchirilsinmi?`
              : `Delete "${deleteTarget.label}"?`
            : ''
        }
        confirmLabel={lang === 'uz' ? 'Oʻchirish' : 'Delete'}
        cancelLabel={lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
        destructive
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
