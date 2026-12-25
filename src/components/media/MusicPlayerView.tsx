import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Disc3,
  Heart,
  ImagePlus,
  ListMusic,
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
  getMediaBlob,
  probeMediaDuration,
  saveMediaBlob,
} from '../../lib/mediaFiles';
import {registerMediaChannel, releaseAudioFocus, requestAudioFocus} from '../../lib/mediaCoordinator';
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

  const tracks = useMemo(() => mc.items.filter((i) => i.kind === 'music'), [mc.items]);
  const playlists = useMemo(() => mc.playlists.filter((p) => p.kind === 'music'), [mc.playlists]);

  const activeTrack = useMemo(
    () => tracks.find((t) => t.id === (selectedItemId || prefs.lastItemId)) ?? tracks[0] ?? null,
    [prefs.lastItemId, selectedItemId, tracks],
  );

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const artInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const lastSavedRef = useRef<number>(0);

  // Real Web Audio API 3-band EQ nodes
  const audioCtxRef = useRef<AudioContext | null>(null);
  const eqSourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const bassFilterRef = useRef<BiquadFilterNode | null>(null);
  const midFilterRef = useRef<BiquadFilterNode | null>(null);
  const trebleFilterRef = useRef<BiquadFilterNode | null>(null);

  const [audioSrc, setAudioSrc] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [eqError, setEqError] = useState<string | null>(null);
  const [sleepEndsAt, setSleepEndsAt] = useState<number | null>(null);
  const [sleepRemainingSec, setSleepRemainingSec] = useState(0);
  const [browseTab, setBrowseTab] = useState<BrowseTab>('tracks');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'name' | 'duration'>('date');
  const [showEqSheet, setShowEqSheet] = useState(false);
  const [showPlaylistSheet, setShowPlaylistSheet] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [renameTarget, setRenameTarget] = useState<MediaPlaylist | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{type: 'track' | 'playlist'; id: string; label: string} | null>(null);

  // Register music player with shared audio focus coordinator
  useEffect(() => {
    return registerMediaChannel('music', () => {
      audioRef.current?.pause();
    });
  }, []);

  // Initialize Web Audio 3-band EQ lazily on user gesture
  const ensureEqGraph = useCallback(() => {
    if (!audioRef.current || eqSourceRef.current) return true;
    try {
      const AudioCtx = window.AudioContext || (window as Window & {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) {
        setEqError(lang === 'uz' ? 'Brauzer Web Audio API ekvalayzerini qoʻllab-quvvatlamaydi.' : 'Web Audio API unavailable.');
        return false;
      }
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(audioRef.current);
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

      audioCtxRef.current = ctx;
      eqSourceRef.current = source;
      bassFilterRef.current = bass;
      midFilterRef.current = mid;
      trebleFilterRef.current = treble;
      setEqError(null);
      return true;
    } catch {
      setEqError(lang === 'uz' ? 'Ekvalayzerni ishga tushirib boʻlmadi.' : 'Could not initialize equalizer.');
      return false;
    }
  }, [lang]);

  // Apply EQ filter gains whenever EQ prefs change
  useEffect(() => {
    if (!bassFilterRef.current || !midFilterRef.current || !trebleFilterRef.current) return;
    if (prefs.eqEnabled) {
      bassFilterRef.current.gain.value = prefs.eqBass;
      midFilterRef.current.gain.value = prefs.eqMid;
      trebleFilterRef.current.gain.value = prefs.eqTreble;
      if (audioCtxRef.current?.state === 'suspended') {
        void audioCtxRef.current.resume().catch(() => {});
      }
    } else {
      bassFilterRef.current.gain.value = 0;
      midFilterRef.current.gain.value = 0;
      trebleFilterRef.current.gain.value = 0;
    }
  }, [prefs.eqBass, prefs.eqEnabled, prefs.eqMid, prefs.eqTreble]);

  const persistProgress = useCallback(
    (item: MediaItem, sec: number, dur: number, recordHistory = false) => {
      const safeSec = Math.max(0, Math.floor(sec));
      const safeDur = Math.max(item.durationSec, Math.floor(dur));
      const nowIso = new Date().toISOString();
      onUpdate((prev) => ({
        ...prev,
        mediaCenter: {
          ...prev.mediaCenter,
          items: prev.mediaCenter.items.map((x) =>
            x.id === item.id
              ? {
                  ...x,
                  lastPositionSec: safeSec,
                  durationSec: safeDur || x.durationSec,
                  lastPlayedAt: nowIso,
                  playCount: recordHistory ? x.playCount + 1 : x.playCount,
                }
              : x,
          ),
          history: recordHistory
            ? [
                {
                  id: genId('mh'),
                  kind: 'music' as const,
                  itemId: item.id,
                  title: item.title,
                  subtitle: item.artist || item.album,
                  positionSec: safeSec,
                  playedAt: nowIso,
                },
                ...prev.mediaCenter.history.filter((h) => !(h.kind === 'music' && h.itemId === item.id)),
              ].slice(0, 60)
            : prev.mediaCenter.history,
          musicPrefs: {...prev.mediaCenter.musicPrefs, lastItemId: item.id},
        },
      }));
    },
    [onUpdate],
  );

  // Load audio blob from IndexedDB
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      setErrorMsg(null);
      if (!activeTrack) {
        setAudioSrc(null);
        setCurrentSec(0);
        setDurationSec(0);
        return;
      }
      setLoading(true);
      try {
        const rec = await getMediaBlob(activeTrack.fileId);
        if (cancelled) return;
        if (!rec) {
          setAudioSrc(null);
          setErrorMsg(
            lang === 'uz'
              ? 'Audio fayl qurilma xotirasida topilmadi. Qayta import qiling.'
              : 'Audio file not found on this device. Please re-import it.',
          );
          return;
        }
        const url = URL.createObjectURL(rec.blob);
        objectUrlRef.current = url;
        setAudioSrc(url);
        setCurrentSec(activeTrack.lastPositionSec || 0);
        setDurationSec(activeTrack.durationSec || 0);
      } catch {
        if (!cancelled) {
          setErrorMsg(lang === 'uz' ? 'Audioni ochishda xatolik.' : 'Could not open audio file.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTrack?.id]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      if (audioCtxRef.current) void audioCtxRef.current.close().catch(() => {});
    };
  }, []);

  // Playback rate
  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = prefs.playbackRate || 1;
  }, [prefs.playbackRate, audioSrc]);

  // Sleep timer tick
  useEffect(() => {
    if (!sleepEndsAt) {
      setSleepRemainingSec(0);
      return;
    }
    const id = window.setInterval(() => {
      const rem = Math.max(0, Math.round((sleepEndsAt - Date.now()) / 1000));
      setSleepRemainingSec(rem);
      if (rem <= 0) {
        audioRef.current?.pause();
        setSleepEndsAt(null);
        onUpdate((prev) => ({
          ...prev,
          mediaCenter: {...prev.mediaCenter, musicPrefs: {...prev.mediaCenter.musicPrefs, sleepMin: 0}},
        }));
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [onUpdate, sleepEndsAt]);

  const queueItems = useMemo(() => {
    const mapped = mc.musicQueue.map((id) => tracks.find((t) => t.id === id)).filter(Boolean) as MediaItem[];
    return mapped.length > 0 ? mapped : tracks;
  }, [mc.musicQueue, tracks]);

  const playNext = useCallback(
    (auto = false) => {
      if (queueItems.length === 0) return;
      if (prefs.repeat === 'one' && auto && audioRef.current) {
        audioRef.current.currentTime = 0;
        void audioRef.current.play().catch(() => {});
        return;
      }
      if (prefs.shuffle && queueItems.length > 1) {
        const candidates = queueItems.filter((t) => t.id !== activeTrack?.id);
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        if (pick) onSelectItemId(pick.id);
        return;
      }
      const idx = queueItems.findIndex((t) => t.id === activeTrack?.id);
      const nextIdx = idx + 1;
      if (nextIdx < queueItems.length) {
        onSelectItemId(queueItems[nextIdx].id);
      } else if (prefs.repeat === 'all') {
        onSelectItemId(queueItems[0].id);
      }
    },
    [activeTrack?.id, onSelectItemId, prefs.repeat, prefs.shuffle, queueItems],
  );

  const playPrev = useCallback(() => {
    if (audioRef.current && audioRef.current.currentTime > 4) {
      audioRef.current.currentTime = 0;
      setCurrentSec(0);
      return;
    }
    if (queueItems.length === 0) return;
    const idx = queueItems.findIndex((t) => t.id === activeTrack?.id);
    const prevIdx = idx > 0 ? idx - 1 : queueItems.length - 1;
    onSelectItemId(queueItems[prevIdx].id);
  }, [activeTrack?.id, onSelectItemId, queueItems]);

  // Configure MediaSession lock-screen & notification controls
  useEffect(() => {
    if (!activeTrack || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: activeTrack.title,
        artist: activeTrack.artist || (lang === 'uz' ? 'Nomaʼlum ijrochi' : 'Unknown artist'),
        album: activeTrack.album || 'MY LIFE OS',
        artwork: activeTrack.artworkDataUrl ? [{src: activeTrack.artworkDataUrl, sizes: '256x256'}] : [],
      });
      navigator.mediaSession.setActionHandler('play', () => void audioRef.current?.play());
      navigator.mediaSession.setActionHandler('pause', () => audioRef.current?.pause());
      navigator.mediaSession.setActionHandler('previoustrack', () => playPrev());
      navigator.mediaSession.setActionHandler('nexttrack', () => playNext(false));
      navigator.mediaSession.setActionHandler('seekbackward', () => {
        if (audioRef.current) audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 10);
      });
      navigator.mediaSession.setActionHandler('seekforward', () => {
        if (audioRef.current) {
          audioRef.current.currentTime = Math.min(audioRef.current.duration || 0, audioRef.current.currentTime + 10);
        }
      });
    } catch {
      // Safe ignore
    }
  }, [activeTrack, lang, playNext, playPrev]);

  const handleImportAudio = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setImporting(true);
    setErrorMsg(null);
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
      setErrorMsg(lang === 'uz' ? 'Musiqa faylini saqlab boʻlmadi.' : 'Could not save audio file locally.');
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleUploadArtwork = (file: File | null) => {
    if (!file || !activeTrack) return;
    if (file.size > 2 * 1024 * 1024) {
      setErrorMsg(lang === 'uz' ? 'Muqova rasmi 2 MB dan kichik boʻlishi kerak.' : 'Artwork must be under 2 MB.');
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
    const el = audioRef.current;
    if (!el || !audioSrc) return;
    if (el.paused) {
      if (prefs.eqEnabled) ensureEqGraph();
      void el.play().catch(() => {
        setErrorMsg(lang === 'uz' ? 'Brauzer audioni boshlashga ruxsat bermadi.' : 'Playback blocked by browser.');
      });
    } else {
      el.pause();
    }
  };

  const cycleSleep = () => {
    const idx = SLEEP_OPTIONS.indexOf(prefs.sleepMin);
    const next = SLEEP_OPTIONS[(idx + 1) % SLEEP_OPTIONS.length];
    onUpdate((prev) => ({
      ...prev,
      mediaCenter: {...prev.mediaCenter, musicPrefs: {...prev.mediaCenter.musicPrefs, sleepMin: next}},
    }));
    setSleepEndsAt(next > 0 ? Date.now() + next * 60_000 : null);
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

      {audioSrc && (
        <audio
          ref={audioRef}
          src={audioSrc}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const el = e.currentTarget;
            if (Number.isFinite(el.duration) && el.duration > 0) {
              setDurationSec(el.duration);
              if (activeTrack && activeTrack.lastPositionSec > 2 && activeTrack.lastPositionSec < el.duration - 3) {
                el.currentTime = activeTrack.lastPositionSec;
                setCurrentSec(activeTrack.lastPositionSec);
              }
            }
            el.playbackRate = prefs.playbackRate || 1;
          }}
          onPlay={() => {
            requestAudioFocus('music');
            setPlaying(true);
            if (activeTrack) {
              persistProgress(activeTrack, audioRef.current?.currentTime ?? 0, audioRef.current?.duration || durationSec, true);
            }
          }}
          onPause={() => {
            releaseAudioFocus('music');
            setPlaying(false);
            if (activeTrack && audioRef.current) {
              persistProgress(activeTrack, audioRef.current.currentTime, audioRef.current.duration || durationSec, false);
            }
          }}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            setCurrentSec(el.currentTime);
            if (activeTrack && Date.now() - lastSavedRef.current > 6000) {
              lastSavedRef.current = Date.now();
              persistProgress(activeTrack, el.currentTime, el.duration || durationSec, false);
            }
          }}
          onEnded={() => {
            releaseAudioFocus('music');
            setPlaying(false);
            if (activeTrack) persistProgress(activeTrack, 0, durationSec, false);
            playNext(true);
          }}
          onError={() => {
            setPlaying(false);
            setErrorMsg(
              lang === 'uz'
                ? 'Audio format qoʻllab-quvvatlanmadi yoki fayl shikastlangan.'
                : 'Audio format unsupported or file corrupted.',
            );
          }}
        />
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Music className="w-5 h-5 text-violet-400" />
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
        <Card className="p-5 bg-gradient-to-br from-[#161224] via-[#121722] to-[#0D1119] border-white/10 text-white space-y-5">
          <div className="flex flex-col sm:flex-row items-center gap-5">
            {/* Artwork */}
            <div className="relative w-32 h-32 rounded-2xl overflow-hidden bg-gradient-to-br from-violet-600/40 to-fuchsia-500/20 border border-white/15 shrink-0 flex items-center justify-center shadow-2xl">
              {activeTrack.artworkDataUrl ? (
                <img src={activeTrack.artworkDataUrl} alt={activeTrack.title} className="w-full h-full object-cover" />
              ) : (
                <Disc3 className={`w-14 h-14 text-violet-200 ${playing ? 'animate-spin' : ''}`} style={{animationDuration: '8s'}} />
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
              <p className="text-[11px] uppercase tracking-wider text-violet-300 font-semibold">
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
              value={currentSec}
              onChange={(e) => {
                const v = Number(e.target.value);
                setCurrentSec(v);
                if (audioRef.current) audioRef.current.currentTime = v;
              }}
              disabled={!audioSrc || durationSec <= 0}
              className="w-full accent-violet-400 cursor-pointer"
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
              onClick={() =>
                onUpdate((prev) => ({
                  ...prev,
                  mediaCenter: {
                    ...prev.mediaCenter,
                    musicPrefs: {...prev.mediaCenter.musicPrefs, shuffle: !prev.mediaCenter.musicPrefs.shuffle},
                  },
                }))
              }
              className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center ${
                prefs.shuffle ? 'bg-violet-500/25 text-violet-300' : 'text-slate-300 hover:bg-white/10'
              }`}
              aria-label="Shuffle"
            >
              <Shuffle className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={playPrev}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center"
              aria-label="Previous"
            >
              <SkipBack className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              disabled={!audioSrc || loading}
              className="w-16 h-16 rounded-full bg-white text-slate-950 flex items-center justify-center shadow-xl active:scale-95 transition-transform disabled:opacity-40"
              aria-label={playing ? 'Pause' : 'Play'}
            >
              {playing ? <Pause className="w-7 h-7 fill-current" /> : <Play className="w-7 h-7 fill-current ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={() => playNext(false)}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center"
              aria-label="Next"
            >
              <SkipForward className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                const order: Array<'off' | 'all' | 'one'> = ['off', 'all', 'one'];
                const next = order[(order.indexOf(prefs.repeat) + 1) % order.length];
                onUpdate((prev) => ({
                  ...prev,
                  mediaCenter: {...prev.mediaCenter, musicPrefs: {...prev.mediaCenter.musicPrefs, repeat: next}},
                }));
              }}
              className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center ${
                prefs.repeat !== 'off' ? 'bg-violet-500/25 text-violet-300' : 'text-slate-300 hover:bg-white/10'
              }`}
              aria-label="Repeat"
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
                sleepRemainingSec > 0 ? 'bg-violet-500/25 text-violet-200 border border-violet-400/40' : 'bg-white/10 hover:bg-white/15'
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
                    ? 'bg-violet-600 text-white'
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
                    <div key={t.id} className={`p-3 flex items-center gap-3 ${isActive ? 'bg-violet-500/10' : ''}`}>
                      <button
                        type="button"
                        onClick={() => onSelectItemId(t.id)}
                        className="flex-1 min-w-0 text-left flex items-center gap-3"
                      >
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isActive ? 'bg-violet-600 text-white' : 'bg-slate-100 dark:bg-white/5 text-violet-400'}`}>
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
                        className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-violet-400"
                        title={lang === 'uz' ? 'Navbatga qoʻshish' : 'Add to queue'}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(t.id)}
                        className={`min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center ${
                          t.favorite ? 'text-rose-400' : 'text-slate-400'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${t.favorite ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({type: 'track', id: t.id, label: t.title})}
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
                <div key={t.id} className={`p-3 flex items-center gap-2 ${activeTrack?.id === t.id ? 'bg-violet-500/10' : ''}`}>
                  <span className="text-xs text-slate-400 w-5 tabular-nums">{idx + 1}</span>
                  <button type="button" onClick={() => onSelectItemId(t.id)} className="flex-1 min-w-0 text-left">
                    <p className="text-sm font-medium truncate">{t.title}</p>
                    <p className="text-xs text-slate-500 truncate">{t.artist || formatMediaClock(t.durationSec)}</p>
                  </button>
                  <button type="button" onClick={() => moveQueueItem(idx, -1)} disabled={idx === 0} className="p-2 text-slate-400 disabled:opacity-30">
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => moveQueueItem(idx, 1)} disabled={idx === queueItems.length - 1} className="p-2 text-slate-400 disabled:opacity-30">
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => removeFromQueue(t.id)} className="p-2 text-slate-400 hover:text-rose-400">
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
                      onSelectItemId(items[0].id);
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
                      onSelectItemId(items[0].id);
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
                            onSelectItemId(pl.itemIds[0]);
                          }}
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
                if (enabled) ensureEqGraph();
                onUpdate((prev) => ({
                  ...prev,
                  mediaCenter: {...prev.mediaCenter, musicPrefs: {...prev.mediaCenter.musicPrefs, eqEnabled: enabled}},
                }));
              }}
              className="w-5 h-5 accent-violet-500"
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
                <span className="text-xs font-semibold tabular-nums text-violet-400">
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
                  if (prefs.eqEnabled) ensureEqGraph();
                  onUpdate((prev) => ({
                    ...prev,
                    mediaCenter: {...prev.mediaCenter, musicPrefs: {...prev.mediaCenter.musicPrefs, [band.key]: val}},
                  }));
                }}
                className="w-full accent-violet-500"
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onUpdate((prev) => ({
                ...prev,
                mediaCenter: {
                  ...prev.mediaCenter,
                  musicPrefs: {...prev.mediaCenter.musicPrefs, eqBass: 0, eqMid: 0, eqTreble: 0},
                },
              }))
            }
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
            <button type="button" onClick={createPlaylist} className={primaryBtnCls}>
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
                <span className="text-xs text-violet-400">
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
