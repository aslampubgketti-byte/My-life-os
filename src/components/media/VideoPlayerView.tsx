import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  Captions,
  ChevronRight,
  Film,
  Heart,
  ListVideo,
  Maximize2,
  Minimize2,
  Pause,
  PictureInPicture2,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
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
  srtToVtt,
} from '../../lib/mediaFiles';
import {registerMediaChannel, releaseAudioFocus, requestAudioFocus} from '../../lib/mediaCoordinator';
import {Card, ConfirmDialog, EmptyState, inputCls, labelCls, primaryBtnCls, secondaryBtnCls, Sheet} from '../ui';

interface VideoPlayerViewProps {
  state: AppDataState;
  onUpdate: (updater: (prev: AppDataState) => AppDataState) => void;
  selectedItemId?: string | null;
  onSelectItemId: (id: string | null) => void;
}

interface ExposedAudioTrack {
  id: string;
  label: string;
  language: string;
  enabled: boolean;
}

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export const VideoPlayerView: React.FC<VideoPlayerViewProps> = ({
  state,
  onUpdate,
  selectedItemId,
  onSelectItemId,
}) => {
  const lang = state.settings.language;
  const mc = state.mediaCenter;
  const videos = useMemo(
    () => mc.items.filter((i) => i.kind === 'video').sort((a, b) => b.addedAt.localeCompare(a.addedAt)),
    [mc.items],
  );
  const playlists = useMemo(() => mc.playlists.filter((p) => p.kind === 'video'), [mc.playlists]);

  const activeVideo = useMemo(
    () => videos.find((v) => v.id === (selectedItemId || mc.videoPrefs.lastItemId)) ?? videos[0] ?? null,
    [mc.videoPrefs.lastItemId, selectedItemId, videos],
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const subInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const subUrlRef = useRef<string | null>(null);
  const lastSavedRef = useRef<number>(0);
  const lastTapRef = useRef<{side: 'left' | 'right'; time: number} | null>(null);
  const rawSubtitleTextRef = useRef<string | null>(null);
  const rawSubtitleIsSrtRef = useRef<boolean>(false);

  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [subSrc, setSubSrc] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [seekFeedback, setSeekFeedback] = useState<string | null>(null);
  const [audioTracks, setAudioTracks] = useState<ExposedAudioTrack[]>([]);
  const [showSubSheet, setShowSubSheet] = useState(false);
  const [showPlaylistSheet, setShowPlaylistSheet] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{type: 'video' | 'playlist'; id: string; label: string} | null>(null);

  const pipSupported = typeof document !== 'undefined' && Boolean((document as Document & {pictureInPictureEnabled?: boolean}).pictureInPictureEnabled);
  const rate = mc.videoPrefs.playbackRate || 1;
  const subEnabled = mc.videoPrefs.subtitleEnabled;
  const subOffset = mc.videoPrefs.subtitleSyncOffsetSec || 0;

  // Register video player with shared audio focus coordinator
  useEffect(() => {
    return registerMediaChannel('video', () => {
      videoRef.current?.pause();
    });
  }, []);

  // Listen to fullscreen changes and safely lock/unlock landscape orientation
  useEffect(() => {
    const onFsChange = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
      const orient = screen.orientation as ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
        unlock?: () => void;
      };
      if (fs) {
        orient?.lock?.('landscape').catch(() => {});
      } else {
        try {
          orient?.unlock?.();
        } catch {
          // Safe ignore on unsupported browsers
        }
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Save position and history helper
  const persistProgress = useCallback(
    (item: MediaItem, sec: number, dur: number, recordHistory = false) => {
      const safeSec = Math.max(0, Math.floor(sec));
      const safeDur = Math.max(item.durationSec, Math.floor(dur));
      const nowIso = new Date().toISOString();
      onUpdate((prev) => {
        const items = prev.mediaCenter.items.map((x) =>
          x.id === item.id
            ? {
                ...x,
                lastPositionSec: safeSec,
                durationSec: safeDur || x.durationSec,
                lastPlayedAt: nowIso,
                playCount: recordHistory ? x.playCount + 1 : x.playCount,
              }
            : x,
        );
        const history = recordHistory
          ? [
              {
                id: genId('mh'),
                kind: 'video' as const,
                itemId: item.id,
                title: item.title,
                subtitle: formatMediaSize(item.sizeBytes),
                positionSec: safeSec,
                playedAt: nowIso,
              },
              ...prev.mediaCenter.history.filter((h) => !(h.kind === 'video' && h.itemId === item.id)),
            ].slice(0, 60)
          : prev.mediaCenter.history;
        return {
          ...prev,
          mediaCenter: {
            ...prev.mediaCenter,
            items,
            history,
            videoPrefs: {...prev.mediaCenter.videoPrefs, lastItemId: item.id},
          },
        };
      });
    },
    [onUpdate],
  );

  // Rebuild subtitle blob URL when offset or raw subtitle changes
  const rebuildSubtitleUrl = useCallback((raw: string, isSrt: boolean, offset: number) => {
    if (subUrlRef.current) {
      URL.revokeObjectURL(subUrlRef.current);
      subUrlRef.current = null;
    }
    const vtt = isSrt || offset !== 0 ? srtToVtt(raw, offset) : raw.startsWith('WEBVTT') ? raw : srtToVtt(raw, 0);
    const blob = new Blob([vtt], {type: 'text/vtt;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    subUrlRef.current = url;
    setSubSrc(url);
  }, []);

  // Load active video blob & subtitle blob from IndexedDB
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
      if (subUrlRef.current) {
        URL.revokeObjectURL(subUrlRef.current);
        subUrlRef.current = null;
      }
      rawSubtitleTextRef.current = null;
      setSubSrc(null);
      setAudioTracks([]);
      setErrorMsg(null);
      setPlaying(false);

      if (!activeVideo) {
        setVideoSrc(null);
        setCurrentSec(0);
        setDurationSec(0);
        return;
      }

      setLoading(true);
      try {
        const rec = await getMediaBlob(activeVideo.fileId);
        if (cancelled) return;
        if (!rec) {
          setVideoSrc(null);
          setErrorMsg(
            lang === 'uz'
              ? 'Video fayl ushbu qurilma xotirasida topilmadi. Qayta import qiling.'
              : 'Video file was not found in local device storage. Please re-import it.',
          );
          setLoading(false);
          return;
        }
        const url = URL.createObjectURL(rec.blob);
        objectUrlRef.current = url;
        setVideoSrc(url);
        setCurrentSec(activeVideo.lastPositionSec || 0);
        setDurationSec(activeVideo.durationSec || 0);

        if (activeVideo.subtitleFileId) {
          const subRec = await getMediaBlob(activeVideo.subtitleFileId);
          if (!cancelled && subRec) {
            const text = await subRec.blob.text();
            rawSubtitleTextRef.current = text;
            rawSubtitleIsSrtRef.current = subRec.name.toLowerCase().endsWith('.srt') || !text.trim().startsWith('WEBVTT');
            rebuildSubtitleUrl(text, rawSubtitleIsSrtRef.current, subOffset);
          }
        }
      } catch {
        if (!cancelled) {
          setErrorMsg(lang === 'uz' ? 'Videoni ochishda xatolik yuz berdi.' : 'Failed to open video file.');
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
  }, [activeVideo?.id, activeVideo?.subtitleFileId]);

  // Apply subtitle offset live when adjusted
  useEffect(() => {
    if (rawSubtitleTextRef.current) {
      rebuildSubtitleUrl(rawSubtitleTextRef.current, rawSubtitleIsSrtRef.current, subOffset);
    }
  }, [rebuildSubtitleUrl, subOffset]);

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      if (subUrlRef.current) URL.revokeObjectURL(subUrlRef.current);
    };
  }, []);

  // Apply playbackRate to video element
  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = rate;
  }, [rate, videoSrc]);

  const handleImportVideos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setImporting(true);
    setErrorMsg(null);
    const added: MediaItem[] = [];
    try {
      for (const file of Array.from(files)) {
        const fileId = genId('vid_blob');
        const mime = file.type || 'video/mp4';
        await saveMediaBlob({
          id: fileId,
          kind: 'video',
          name: file.name,
          mimeType: mime,
          sizeBytes: file.size,
          blob: file,
          savedAt: new Date().toISOString(),
        });
        const dur = await probeMediaDuration(file, 'video');
        const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        added.push({
          id: genId('vid'),
          kind: 'video',
          title: cleanTitle || file.name,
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
            videoPrefs: {...prev.mediaCenter.videoPrefs, lastItemId: added[0].id},
          },
        }));
        onSelectItemId(added[0].id);
      }
    } catch {
      setErrorMsg(
        lang === 'uz'
          ? 'Video faylni saqlashda xatolik (xotira yetarli emasligi mumkin).'
          : 'Could not save video locally (storage quota may be full).',
      );
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleImportSubtitle = async (file: File | null) => {
    if (!file || !activeVideo) return;
    try {
      const subId = genId('sub_blob');
      const text = await file.text();
      await saveMediaBlob({
        id: subId,
        kind: 'subtitle',
        name: file.name,
        mimeType: 'text/plain',
        sizeBytes: file.size,
        blob: new Blob([text], {type: 'text/plain;charset=utf-8'}),
        savedAt: new Date().toISOString(),
      });
      if (activeVideo.subtitleFileId) {
        await deleteMediaBlob(activeVideo.subtitleFileId).catch(() => {});
      }
      onUpdate((prev) => ({
        ...prev,
        mediaCenter: {
          ...prev.mediaCenter,
          items: prev.mediaCenter.items.map((x) =>
            x.id === activeVideo.id ? {...x, subtitleFileId: subId, subtitleLabel: file.name} : x,
          ),
          videoPrefs: {...prev.mediaCenter.videoPrefs, subtitleEnabled: true, subtitleSyncOffsetSec: 0},
        },
      }));
      rawSubtitleTextRef.current = text;
      rawSubtitleIsSrtRef.current = file.name.toLowerCase().endsWith('.srt') || !text.trim().startsWith('WEBVTT');
      rebuildSubtitleUrl(text, rawSubtitleIsSrtRef.current, 0);
    } catch {
      setErrorMsg(lang === 'uz' ? 'Subtitr faylini yuklab boʻlmadi.' : 'Failed to load subtitle file.');
    } finally {
      if (subInputRef.current) subInputRef.current.value = '';
    }
  };

  const removeSubtitle = async () => {
    if (!activeVideo?.subtitleFileId) return;
    await deleteMediaBlob(activeVideo.subtitleFileId).catch(() => {});
    rawSubtitleTextRef.current = null;
    if (subUrlRef.current) {
      URL.revokeObjectURL(subUrlRef.current);
      subUrlRef.current = null;
    }
    setSubSrc(null);
    onUpdate((prev) => ({
      ...prev,
      mediaCenter: {
        ...prev.mediaCenter,
        items: prev.mediaCenter.items.map((x) =>
          x.id === activeVideo.id ? {...x, subtitleFileId: undefined, subtitleLabel: undefined} : x,
        ),
      },
    }));
  };

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el || !videoSrc) return;
    if (el.paused) {
      void el.play().catch(() => {
        setErrorMsg(
          lang === 'uz'
            ? 'Videoni ijro etib boʻlmadi. Kodek qoʻllab-quvvatlanmagan boʻlishi mumkin.'
            : 'Playback blocked or codec unsupported by browser.',
        );
      });
    } else {
      el.pause();
    }
  };

  const skipBy = (delta: number) => {
    const el = videoRef.current;
    if (!el) return;
    const next = Math.max(0, Math.min(el.duration || durationSec, el.currentTime + delta));
    el.currentTime = next;
    setCurrentSec(next);
    setSeekFeedback(delta > 0 ? `+${delta}s` : `${delta}s`);
    window.setTimeout(() => setSeekFeedback(null), 650);
  };

  const handleTapOverlay = (side: 'left' | 'right') => {
    const now = Date.now();
    const prev = lastTapRef.current;
    if (prev && prev.side === side && now - prev.time < 320) {
      skipBy(side === 'right' ? 10 : -10);
      lastTapRef.current = null;
    } else {
      lastTapRef.current = {side, time: now};
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (containerRef.current?.requestFullscreen) {
        await containerRef.current.requestFullscreen();
      }
    } catch {
      // Fallback: ignored if browser rejects fullscreen
    }
  };

  const togglePip = async () => {
    const el = videoRef.current as (HTMLVideoElement & {requestPictureInPicture?: () => Promise<void>}) | null;
    if (!el || !pipSupported) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (el.requestPictureInPicture) {
        await el.requestPictureInPicture();
      }
    } catch {
      // PiP unavailable
    }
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

  const createPlaylist = () => {
    const name = newPlaylistName.trim();
    if (!name) return;
    const pl: MediaPlaylist = {
      id: genId('vpl'),
      kind: 'video',
      name,
      itemIds: activeVideo ? [activeVideo.id] : [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({
      ...prev,
      mediaCenter: {...prev.mediaCenter, playlists: [pl, ...prev.mediaCenter.playlists]},
    }));
    setNewPlaylistName('');
  };

  const toggleItemInPlaylist = (playlistId: string, itemId: string) => {
    onUpdate((prev) => ({
      ...prev,
      mediaCenter: {
        ...prev.mediaCenter,
        playlists: prev.mediaCenter.playlists.map((p) => {
          if (p.id !== playlistId) return p;
          const exists = p.itemIds.includes(itemId);
          return {
            ...p,
            itemIds: exists ? p.itemIds.filter((id) => id !== itemId) : [...p.itemIds, itemId],
            updatedAt: new Date().toISOString(),
          };
        }),
      },
    }));
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'video') {
      const target = videos.find((v) => v.id === deleteTarget.id);
      if (target) {
        await deleteMediaBlob(target.fileId).catch(() => {});
        if (target.subtitleFileId) await deleteMediaBlob(target.subtitleFileId).catch(() => {});
      }
      onUpdate((prev) => ({
        ...prev,
        mediaCenter: {
          ...prev.mediaCenter,
          items: prev.mediaCenter.items.filter((x) => x.id !== deleteTarget.id),
          playlists: prev.mediaCenter.playlists.map((p) => ({
            ...p,
            itemIds: p.itemIds.filter((id) => id !== deleteTarget.id),
          })),
          history: prev.mediaCenter.history.filter((h) => !(h.kind === 'video' && h.itemId === deleteTarget.id)),
          videoPrefs: {
            ...prev.mediaCenter.videoPrefs,
            lastItemId: prev.mediaCenter.videoPrefs.lastItemId === deleteTarget.id ? undefined : prev.mediaCenter.videoPrefs.lastItemId,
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
      if (activePlaylistId === deleteTarget.id) setActivePlaylistId(null);
    }
    setDeleteTarget(null);
  };

  const selectAudioTrack = (trackId: string) => {
    const el = videoRef.current as (HTMLVideoElement & {audioTracks?: {length: number; [i: number]: ExposedAudioTrack}}) | null;
    if (!el?.audioTracks) return;
    for (let i = 0; i < el.audioTracks.length; i++) {
      el.audioTracks[i].enabled = el.audioTracks[i].id === trackId;
    }
    setAudioTracks((prev) => prev.map((t) => ({...t, enabled: t.id === trackId})));
  };

  const displayedVideos = useMemo(() => {
    if (!activePlaylistId) return videos;
    const pl = playlists.find((p) => p.id === activePlaylistId);
    if (!pl) return videos;
    return pl.itemIds.map((id) => videos.find((v) => v.id === id)).filter(Boolean) as MediaItem[];
  }, [activePlaylistId, playlists, videos]);

  return (
    <div className="space-y-4">
      {/* Hidden File Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="video/*,.mp4,.webm,.mkv,.mov,.m4v,.avi"
        className="hidden"
        onChange={(e) => void handleImportVideos(e.target.files)}
      />
      <input
        ref={subInputRef}
        type="file"
        accept=".vtt,.srt,text/vtt,text/plain"
        className="hidden"
        onChange={(e) => void handleImportSubtitle(e.target.files?.[0] ?? null)}
      />

      {/* Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Film className="w-5 h-5 text-emerald-400" />
            {lang === 'uz' ? 'Video pleyer' : 'Video Player'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? 'Mahalliy oflayn videolar · Subtitr (.srt/.vtt) · Kodeklar brauzer/Android qoʻlloviga bogʻliq'
              : 'Local offline videos · Subtitles (.srt/.vtt) · Codecs depend on browser/Android support'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={importing}
          className={primaryBtnCls}
        >
          <Upload className="w-4 h-4" />
          {importing ? (lang === 'uz' ? 'Yuklanmoqda...' : 'Importing...') : lang === 'uz' ? 'Video qoʻshish' : 'Import video'}
        </button>
      </div>

      {/* Player Stage */}
      {!activeVideo ? (
        <Card className="p-6">
          <EmptyState
            title={lang === 'uz' ? 'Hali video qoʻshilmagan' : 'No local videos yet'}
            description={
              lang === 'uz'
                ? 'Qurilmangizdan MP4, WebM, MOV yoki qoʻllab-quvvatlanadigan MKV videolarni tanlang. Fayllar faqat qurilmada saqlanadi.'
                : 'Select MP4, WebM, MOV, or supported MKV files from your device. Files stay strictly on your device.'
            }
            action={
              <button type="button" onClick={() => fileInputRef.current?.click()} className={primaryBtnCls}>
                <Upload className="w-4 h-4" />
                {lang === 'uz' ? 'Video tanlash' : 'Choose video'}
              </button>
            }
          />
        </Card>
      ) : (
        <div className="overflow-hidden rounded-[var(--lg-radius-card)] bg-[var(--color-os-bg-dark)] border border-white/10 shadow-[var(--lg-shadow-card)]">
          <div ref={containerRef} className="relative bg-black aspect-video w-full select-none">
            {videoSrc ? (
              <video
                ref={videoRef}
                src={videoSrc}
                playsInline
                preload="metadata"
                muted={muted}
                className="w-full h-full object-contain"
                onLoadedMetadata={(e) => {
                  const el = e.currentTarget;
                  if (Number.isFinite(el.duration) && el.duration > 0) {
                    setDurationSec(el.duration);
                    if (activeVideo.lastPositionSec > 2 && activeVideo.lastPositionSec < el.duration - 3) {
                      el.currentTime = activeVideo.lastPositionSec;
                      setCurrentSec(activeVideo.lastPositionSec);
                    }
                  }
                  el.playbackRate = rate;
                  const tracks = (el as HTMLVideoElement & {audioTracks?: {length: number; [i: number]: ExposedAudioTrack}}).audioTracks;
                  if (tracks && tracks.length > 0) {
                    const list: ExposedAudioTrack[] = [];
                    for (let i = 0; i < tracks.length; i++) {
                      list.push({
                        id: tracks[i].id || String(i),
                        label: tracks[i].label || `Track ${i + 1}`,
                        language: tracks[i].language || '',
                        enabled: tracks[i].enabled,
                      });
                    }
                    setAudioTracks(list);
                  }
                }}
                onPlay={() => {
                  requestAudioFocus('video');
                  setPlaying(true);
                  persistProgress(activeVideo, videoRef.current?.currentTime ?? 0, videoRef.current?.duration || durationSec, true);
                }}
                onPause={() => {
                  releaseAudioFocus('video');
                  setPlaying(false);
                  if (videoRef.current) {
                    persistProgress(activeVideo, videoRef.current.currentTime, videoRef.current.duration || durationSec, false);
                  }
                }}
                onTimeUpdate={(e) => {
                  const el = e.currentTarget;
                  setCurrentSec(el.currentTime);
                  if (Date.now() - lastSavedRef.current > 5000) {
                    lastSavedRef.current = Date.now();
                    persistProgress(activeVideo, el.currentTime, el.duration || durationSec, false);
                  }
                }}
                onEnded={() => {
                  releaseAudioFocus('video');
                  setPlaying(false);
                  persistProgress(activeVideo, 0, durationSec, false);
                }}
                onError={() => {
                  setPlaying(false);
                  setErrorMsg(
                    lang === 'uz'
                      ? 'Ushbu video format yoki kodek (masalan, MKV/HEVC/AC3) brauzerda qoʻllab-quvvatlanmadi. MP4 (H.264/AAC) yoki WebM sinab koʻring.'
                      : 'This video format or codec (e.g., MKV/HEVC/AC3) is not supported by your browser. Try MP4 (H.264/AAC) or WebM.',
                  );
                }}
              >
                {subSrc && subEnabled && (
                  <track kind="subtitles" src={subSrc} srcLang={lang} label={activeVideo.subtitleLabel || 'Subtitles'} default />
                )}
              </video>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                {loading ? (lang === 'uz' ? 'Video yuklanmoqda...' : 'Loading video...') : lang === 'uz' ? 'Video tayyor emas' : 'Video unavailable'}
              </div>
            )}

            {/* Double-tap seek gesture overlays */}
            {videoSrc && (
              <>
                <button
                  type="button"
                  aria-label={lang === 'uz' ? '10 soniya orqaga oʻtkazish' : 'Seek backward 10s'}
                  onClick={() => handleTapOverlay('left')}
                  className="absolute left-0 top-0 bottom-12 w-1/3 bg-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--lg-state-focus)]"
                />
                <button
                  type="button"
                  aria-label={lang === 'uz' ? '10 soniya oldinga oʻtkazish' : 'Seek forward 10s'}
                  onClick={() => handleTapOverlay('right')}
                  className="absolute right-0 top-0 bottom-12 w-1/3 bg-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--lg-state-focus)]"
                />
              </>
            )}

            {seekFeedback && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="px-4 py-2 rounded-2xl bg-black/75 border border-white/15 text-white text-sm font-bold tabular-nums">
                  {seekFeedback}
                </div>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="mx-3 mt-3 rounded-xl bg-rose-500/15 border border-rose-500/30 p-3 flex items-start gap-2 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Controls */}
          <div className="p-3.5 space-y-3 text-white">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{activeVideo.title}</p>
                <p className="text-[11px] text-slate-400 truncate tabular-nums">
                  {formatMediaSize(activeVideo.sizeBytes)} · {activeVideo.mimeType || 'video'}
                  {activeVideo.subtitleLabel ? ` · ${activeVideo.subtitleLabel}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleFavorite(activeVideo.id)}
                className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-white/10 ${
                  activeVideo.favorite ? 'text-rose-400' : 'text-slate-300'
                }`}
                aria-label="Favorite"
              >
                <Heart className={`w-5 h-5 ${activeVideo.favorite ? 'fill-current' : ''}`} />
              </button>
            </div>

            {/* Scrubber */}
            <div className="space-y-1">
              <input
                type="range"
                min={0}
                max={Math.max(1, durationSec)}
                value={currentSec}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setCurrentSec(val);
                  if (videoRef.current) videoRef.current.currentTime = val;
                }}
                disabled={!videoSrc || durationSec <= 0}
                className="w-full accent-emerald-400 cursor-pointer"
              />
              <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                <span>{formatMediaClock(currentSec)}</span>
                <span>{formatMediaClock(durationSec)}</span>
              </div>
            </div>

            {/* Transport Row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => skipBy(-10)}
                  disabled={!videoSrc}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center disabled:opacity-40"
                  aria-label="Seek back 10s"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  disabled={!videoSrc || loading}
                  aria-label={playing ? (lang === 'uz' ? 'Pauza' : 'Pause') : (lang === 'uz' ? 'Ijro etish' : 'Play')}
                  className="min-w-[48px] min-h-[44px] px-4 rounded-xl glass-btn-primary font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
                >
                  {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                </button>
                <button
                  type="button"
                  onClick={() => skipBy(10)}
                  disabled={!videoSrc}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center transition-transform active:scale-90 disabled:opacity-40 cursor-pointer"
                  aria-label={lang === 'uz' ? '10 soniya oldinga' : 'Seek forward 10s'}
                >
                  <RotateCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setMuted((v) => !v)}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
                  aria-label={lang === 'uz' ? 'Ovozni oʻchirish/yoqish' : 'Mute'}
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const idx = SPEEDS.indexOf(rate);
                    const next = SPEEDS[(idx + 1) % SPEEDS.length];
                    onUpdate((prev) => ({
                      ...prev,
                      mediaCenter: {
                        ...prev.mediaCenter,
                        videoPrefs: {...prev.mediaCenter.videoPrefs, playbackRate: next},
                      },
                    }));
                  }}
                  className="min-h-[44px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold tabular-nums transition-transform active:scale-95 cursor-pointer"
                >
                  {rate}×
                </button>
                <button
                  type="button"
                  onClick={() => setShowSubSheet(true)}
                  className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-transform active:scale-90 cursor-pointer ${
                    subEnabled && activeVideo.subtitleFileId
                      ? 'bg-[var(--lg-accent-soft)] text-[var(--lg-accent)] border border-[var(--lg-accent-border)]'
                      : 'bg-white/10 hover:bg-white/15 text-slate-200'
                  }`}
                  aria-label={lang === 'uz' ? 'Subtitrlar' : 'Subtitles'}
                >
                  <Captions className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowPlaylistSheet(true)}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
                  aria-label={lang === 'uz' ? 'Pleylistlar' : 'Playlists'}
                >
                  <ListVideo className="w-4 h-4" />
                </button>
                {pipSupported && (
                  <button
                    type="button"
                    onClick={() => void togglePip()}
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
                    aria-label={lang === 'uz' ? 'Kichik oyna' : 'Picture in picture'}
                  >
                    <PictureInPicture2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void toggleFullscreen()}
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
                  aria-label={lang === 'uz' ? 'Toʻliq ekran' : 'Fullscreen'}
                >
                  {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Real Audio Tracks Selector (only if browser exposes multiple tracks) */}
            {audioTracks.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/10">
                <span className="text-[11px] text-slate-400">{lang === 'uz' ? 'Audio yoʻlak:' : 'Audio track:'}</span>
                {audioTracks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectAudioTrack(t.id)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium ${
                      t.enabled ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-slate-200'
                    }`}
                  >
                    {t.label} {t.language ? `(${t.language})` : ''}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Playlist filter strip */}
      {playlists.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setActivePlaylistId(null)}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap ${
              !activePlaylistId
                ? 'bg-emerald-600 text-white'
                : 'glass-card text-slate-600 dark:text-slate-300'
            }`}
          >
            {lang === 'uz' ? 'Barcha videolar' : 'All videos'} ({videos.length})
          </button>
          {playlists.map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => setActivePlaylistId(pl.id)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap ${
                activePlaylistId === pl.id
                  ? 'bg-emerald-600 text-white'
                  : 'glass-card text-slate-600 dark:text-slate-300'
              }`}
            >
              {pl.name} ({pl.itemIds.length})
            </button>
          ))}
        </div>
      )}

      {/* Video List */}
      {displayedVideos.length > 0 && (
        <Card className="divide-y divide-slate-100 dark:divide-white/[0.08]">
          {displayedVideos.map((v) => {
            const isActive = activeVideo?.id === v.id;
            const pct = v.durationSec > 0 ? Math.min(100, Math.round((v.lastPositionSec / v.durationSec) * 100)) : 0;
            return (
              <div
                key={v.id}
                className={`p-3 flex items-center gap-3 ${isActive ? 'bg-emerald-500/10' : 'hover:bg-slate-50 dark:hover:bg-white/[0.02]'}`}
              >
                <button
                  type="button"
                  onClick={() => onSelectItemId(v.id)}
                  className="flex-1 min-w-0 flex items-center gap-3 text-left"
                >
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${isActive ? 'bg-emerald-500 text-white' : 'bg-slate-100 dark:bg-white/5 text-emerald-400'}`}>
                    <Film className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{v.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatMediaClock(v.durationSec)} · {formatMediaSize(v.sizeBytes)}
                      {pct > 2 ? ` · ${pct}%` : ''}
                    </p>
                    {pct > 2 && (
                      <div className="mt-1 h-1 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden max-w-[160px]">
                        <div className="h-full bg-emerald-400" style={{width: `${pct}%`}} />
                      </div>
                    )}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => toggleFavorite(v.id)}
                  aria-label={v.favorite ? (lang === 'uz' ? 'Sevimlilardan olib tashlash' : 'Remove from favorites') : (lang === 'uz' ? 'Sevimlilarga qoʻshish' : 'Add to favorites')}
                  aria-pressed={Boolean(v.favorite)}
                  className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-white/5 ${
                    v.favorite ? 'text-rose-400' : 'text-slate-400'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${v.favorite ? 'fill-current' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget({type: 'video', id: v.id, label: v.title})}
                  aria-label={lang === 'uz' ? `${v.title} videosini oʻchirish` : `Delete ${v.title}`}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 hidden sm:block" />
              </div>
            );
          })}
        </Card>
      )}

      {/* Subtitles Sheet */}
      <Sheet
        open={showSubSheet}
        title={lang === 'uz' ? 'Subtitr sozlamalari' : 'Subtitle Settings'}
        onClose={() => setShowSubSheet(false)}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                {activeVideo?.subtitleLabel || (lang === 'uz' ? 'Subtitr yuklanmagan' : 'No subtitle attached')}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">.SRT / .VTT</p>
            </div>
            <button type="button" onClick={() => subInputRef.current?.click()} className={secondaryBtnCls}>
              <Upload className="w-4 h-4" />
              {lang === 'uz' ? 'Yuklash' : 'Import'}
            </button>
          </div>

          {activeVideo?.subtitleFileId && (
            <>
              <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-white/5 cursor-pointer">
                <span className="text-sm font-medium">{lang === 'uz' ? 'Subtitrlarni koʻrsatish' : 'Show subtitles'}</span>
                <input
                  type="checkbox"
                  checked={subEnabled}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      mediaCenter: {
                        ...prev.mediaCenter,
                        videoPrefs: {...prev.mediaCenter.videoPrefs, subtitleEnabled: e.target.checked},
                      },
                    }))
                  }
                  className="w-5 h-5 accent-emerald-500"
                />
              </label>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className={labelCls}>{lang === 'uz' ? 'Sinxronlash (vaqt siljishi)' : 'Timing sync offset'}</span>
                  <span className="text-xs font-semibold tabular-nums text-emerald-400">
                    {subOffset > 0 ? `+${subOffset.toFixed(1)}s` : `${subOffset.toFixed(1)}s`}
                  </span>
                </div>
                <input
                  type="range"
                  min={-10}
                  max={10}
                  step={0.5}
                  value={subOffset}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      mediaCenter: {
                        ...prev.mediaCenter,
                        videoPrefs: {...prev.mediaCenter.videoPrefs, subtitleSyncOffsetSec: Number(e.target.value)},
                      },
                    }))
                  }
                  className="w-full accent-emerald-500"
                />
              </div>

              <button type="button" onClick={() => void removeSubtitle()} className={`${secondaryBtnCls} text-rose-400 w-full justify-center`}>
                <X className="w-4 h-4" />
                {lang === 'uz' ? 'Subtitrni olib tashlash' : 'Remove subtitle'}
              </button>
            </>
          )}
        </div>
      </Sheet>

      {/* Playlists Sheet */}
      <Sheet
        open={showPlaylistSheet}
        title={lang === 'uz' ? 'Video pleylistlar' : 'Video Playlists'}
        onClose={() => setShowPlaylistSheet(false)}
      >
        <div className="space-y-4">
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
          {playlists.length === 0 ? (
            <p className="text-xs text-slate-500">{lang === 'uz' ? 'Hali pleylist yoʻq.' : 'No playlists yet.'}</p>
          ) : (
            <div className="space-y-2">
              {playlists.map((pl) => {
                const includes = activeVideo ? pl.itemIds.includes(activeVideo.id) : false;
                return (
                  <div key={pl.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-white/5 gap-2">
                    <button
                      type="button"
                      disabled={!activeVideo}
                      onClick={() => activeVideo && toggleItemInPlaylist(pl.id, activeVideo.id)}
                      className="flex-1 text-left"
                    >
                      <p className="text-sm font-semibold">{pl.name}</p>
                      <p className="text-xs text-slate-500">
                        {pl.itemIds.length} video · {includes ? (lang === 'uz' ? 'Qoʻshilgan' : 'Added') : lang === 'uz' ? 'Qoʻshish uchun bosing' : 'Tap to add'}
                      </p>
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
                );
              })}
            </div>
          )}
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
