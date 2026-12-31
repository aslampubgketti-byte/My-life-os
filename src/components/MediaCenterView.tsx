import React, {useMemo, useState} from 'react';
import {
  BookOpen,
  ChevronRight,
  Clock,
  Film,
  Heart,
  History,
  LayoutGrid,
  ListMusic,
  Music,
  Play,
  Search,
  Trash2,
} from 'lucide-react';
import {AppDataState, MediaItem} from '../types';
import {SURAH_INDEX} from '../data/surahIndex';
import {deleteMediaBlob, formatMediaClock, formatMediaSize} from '../lib/mediaFiles';
import {Card, ConfirmDialog, EmptyState, inputCls, labelCls, primaryBtnCls, Sheet} from './ui';
import {VideoPlayerView} from './media/VideoPlayerView';
import {MusicPlayerView} from './media/MusicPlayerView';
import {QuranPlayerView} from './media/QuranPlayerView';
import {IslamicPatternOverlay, SmartImage} from './visuals';
import {VISUAL_ASSETS} from '../lib/visualAssets';

interface MediaCenterViewProps {
  state: AppDataState;
  onUpdate: (updater: (prev: AppDataState) => AppDataState) => void;
}

type MediaTab = 'dashboard' | 'video' | 'music' | 'quran' | 'library';

export const MediaCenterView: React.FC<MediaCenterViewProps> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const mc = state.mediaCenter;

  const [tab, setTab] = useState<MediaTab>('dashboard');
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const [selectedMusicId, setSelectedMusicId] = useState<string | null>(null);
  const [quranJump, setQuranJump] = useState<{surahNumber: number; ayahNumber: number} | null>(null);

  // Unified Library tab filters
  const [libSearch, setLibSearch] = useState('');
  const [libFilter, setLibFilter] = useState<'all' | 'video' | 'music' | 'favorites'>('all');
  const [libSort, setLibSort] = useState<'date' | 'name' | 'duration'>('date');
  const [detailItem, setDetailItem] = useState<MediaItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editArtist, setEditArtist] = useState('');
  const [editAlbum, setEditAlbum] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<MediaItem | null>(null);

  const videos = useMemo(() => mc.items.filter((i) => i.kind === 'video'), [mc.items]);
  const music = useMemo(() => mc.items.filter((i) => i.kind === 'music'), [mc.items]);
  const favorites = useMemo(() => mc.items.filter((i) => i.favorite), [mc.items]);

  const continueWatching = useMemo(
    () =>
      videos
        .filter((v) => v.lastPositionSec > 5)
        .sort((a, b) => (b.lastPlayedAt ?? '').localeCompare(a.lastPlayedAt ?? ''))
        .slice(0, 4),
    [videos],
  );
  const continueListening = useMemo(
    () =>
      music
        .filter((m) => m.lastPlayedAt)
        .sort((a, b) => (b.lastPlayedAt ?? '').localeCompare(a.lastPlayedAt ?? ''))
        .slice(0, 4),
    [music],
  );
  const recentlyAdded = useMemo(
    () => [...mc.items].sort((a, b) => b.addedAt.localeCompare(a.addedAt)).slice(0, 6),
    [mc.items],
  );
  const lastSurahMeta = useMemo(
    () => SURAH_INDEX.find((s) => s.number === (mc.quranPrefs.lastSurah || 1)) ?? SURAH_INDEX[0],
    [mc.quranPrefs.lastSurah],
  );

  const filteredLibrary = useMemo(() => {
    const q = libSearch.trim().toLowerCase();
    let list = [...mc.items];
    if (libFilter === 'video') list = list.filter((i) => i.kind === 'video');
    if (libFilter === 'music') list = list.filter((i) => i.kind === 'music');
    if (libFilter === 'favorites') list = list.filter((i) => i.favorite);
    if (q) {
      list = list.filter((i) =>
        `${i.title} ${i.artist ?? ''} ${i.album ?? ''} ${i.fileName}`.toLowerCase().includes(q),
      );
    }
    if (libSort === 'name') list.sort((a, b) => a.title.localeCompare(b.title));
    else if (libSort === 'duration') list.sort((a, b) => b.durationSec - a.durationSec);
    else list.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
    return list;
  }, [libFilter, libSearch, libSort, mc.items]);

  const openMediaItem = (item: MediaItem) => {
    if (item.kind === 'video') {
      setSelectedVideoId(item.id);
      setTab('video');
    } else {
      setSelectedMusicId(item.id);
      setTab('music');
    }
  };

  const openHistoryEntry = (entry: (typeof mc.history)[number]) => {
    if (entry.kind === 'video') {
      setSelectedVideoId(entry.itemId);
      setTab('video');
    } else if (entry.kind === 'music') {
      setSelectedMusicId(entry.itemId);
      setTab('music');
    } else {
      const m = entry.itemId.match(/^surah:(\d+):ayah:(\d+)$/);
      if (m) {
        setQuranJump({surahNumber: Number(m[1]), ayahNumber: Number(m[2])});
      }
      setTab('quran');
    }
  };

  const openDetails = (item: MediaItem) => {
    setDetailItem(item);
    setEditTitle(item.title);
    setEditArtist(item.artist ?? '');
    setEditAlbum(item.album ?? '');
  };

  const saveDetails = () => {
    if (!detailItem || !editTitle.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      mediaCenter: {
        ...prev.mediaCenter,
        items: prev.mediaCenter.items.map((x) =>
          x.id === detailItem.id
            ? {
                ...x,
                title: editTitle.trim(),
                artist: editArtist.trim() || undefined,
                album: editAlbum.trim() || undefined,
              }
            : x,
        ),
      },
    }));
    setDetailItem(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteMediaBlob(deleteTarget.fileId).catch(() => {});
    if (deleteTarget.subtitleFileId) await deleteMediaBlob(deleteTarget.subtitleFileId).catch(() => {});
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
        history: prev.mediaCenter.history.filter((h) => h.itemId !== deleteTarget.id),
      },
    }));
    setDeleteTarget(null);
    setDetailItem(null);
  };

  const navTabs: {id: MediaTab; labelUz: string; labelEn: string; icon: React.ComponentType<{className?: string}>}[] = [
    {id: 'dashboard', labelUz: 'Asosiy', labelEn: 'Home', icon: LayoutGrid},
    {id: 'video', labelUz: 'Video', labelEn: 'Video', icon: Film},
    {id: 'music', labelUz: 'Musiqa', labelEn: 'Music', icon: Music},
    {id: 'quran', labelUz: 'Qurʼon', labelEn: 'Quran', icon: BookOpen},
    {id: 'library', labelUz: 'Kutubxona', labelEn: 'Library', icon: ListMusic},
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? 'Oflayn-birinchi · 3 ta mustaqil pleyer · Yagona audio fokus'
              : 'Offline-first · 3 independent players · Shared audio focus'}
          </p>
          <h1 className="os-page-title mt-0.5">
            {lang === 'uz' ? 'Media markazi' : 'Media Center'}
          </h1>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {navTabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[42px] px-4 rounded-xl flex items-center gap-2 text-xs font-semibold whitespace-nowrap transition-colors ${
                active
                  ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                  : 'glass-card text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{lang === 'uz' ? t.labelUz : t.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* Dashboard Home */}
      {tab === 'dashboard' && (
        <div className="space-y-5">
          {/* 3 Independent Player Launchers */}
          <div className="grid md:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setTab('video')}
              className="text-left p-5 rounded-2xl glass-card glass-card-interactive border-[var(--lg-border)] hover:border-[var(--lg-accent-border)] text-[var(--lg-text)] space-y-3 cursor-pointer"
            >
              <div className="w-11 h-11 rounded-xl bg-[var(--lg-accent-soft)] border border-[var(--lg-accent-border)] text-[var(--lg-accent-text)] flex items-center justify-center">
                <Film className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold">{lang === 'uz' ? 'Video pleyer' : 'Video Player'}</h2>
                <p className="text-xs text-[var(--lg-text-secondary)] mt-0.5 tabular-nums">
                  {videos.length} {lang === 'uz' ? 'ta mahalliy video' : 'local videos'}
                </p>
              </div>
              <div className="flex items-center gap-1 text-xs font-medium text-[var(--lg-accent-text)]">
                <span>{lang === 'uz' ? 'Ochish' : 'Open'}</span>
                <ChevronRight className="w-4 h-4" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTab('music')}
              className="text-left p-5 rounded-2xl glass-card glass-card-interactive border-[var(--lg-border)] hover:border-[var(--lg-accent-border)] text-[var(--lg-text)] space-y-3 cursor-pointer"
            >
              <div className="w-11 h-11 rounded-xl bg-[var(--lg-accent-soft)] border border-[var(--lg-accent-border)] text-[var(--lg-accent-text)] flex items-center justify-center">
                <Music className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold">{lang === 'uz' ? 'Musiqa pleyer' : 'Music Player'}</h2>
                <p className="text-xs text-[var(--lg-text-secondary)] mt-0.5 tabular-nums">
                  {music.length} {lang === 'uz' ? 'ta trek' : 'tracks'} · {mc.playlists.filter((p) => p.kind === 'music').length}{' '}
                  {lang === 'uz' ? 'pleylist' : 'lists'}
                </p>
              </div>
              <div className="flex items-center gap-1 text-xs font-medium text-[var(--lg-accent-text)]">
                <span>{lang === 'uz' ? 'Ochish' : 'Open'}</span>
                <ChevronRight className="w-4 h-4" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTab('quran')}
              className="relative overflow-hidden text-left p-5 rounded-2xl border border-[#10B981]/40 hover:border-[#34D399]/70 text-[#F5F7F5] space-y-3 cursor-pointer transition-all active:scale-[0.99] bg-[#080B0A]"
            >
              <SmartImage
                src={VISUAL_ASSETS.mosque.src}
                alt={lang === 'uz' ? VISUAL_ASSETS.mosque.altUz : VISUAL_ASSETS.mosque.altEn}
                objectPosition="center 45%"
                className="!absolute inset-0 w-full h-full"
                imgClassName="scale-[1.03]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#080B0A]/88 via-[#0A1712]/78 to-[#064E3B]/55"
              />
              <IslamicPatternOverlay opacity={0.11} />
              <div className="relative z-10 w-11 h-11 rounded-xl bg-white/[0.12] backdrop-blur-md border border-[#34D399]/35 text-[#34D399] flex items-center justify-center">
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="relative z-10">
                <h2 className="text-base font-bold text-[#F5F7F5]">{lang === 'uz' ? 'Qurʼon pleyer' : 'Quran Player'}</h2>
                <p className="text-xs text-[#DCE5DF]/80 mt-0.5 tabular-nums">
                  114 sura · {mc.downloadedSurahs.length} {lang === 'uz' ? 'oflayn' : 'offline'}
                </p>
              </div>
              <div className="relative z-10 flex items-center gap-1 text-xs font-medium text-[#34D399]">
                <span>
                  {lastSurahMeta.number}. {lastSurahMeta.nameEn} ({mc.quranPrefs.lastAyah || 1})
                </span>
                <ChevronRight className="w-4 h-4" />
              </div>
            </button>
          </div>

          {/* Continue Watching & Continue Listening */}
          <div className="grid md:grid-cols-2 gap-4">
            <Card className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Film className="w-4 h-4 text-[var(--lg-accent-text)]" />
                  {lang === 'uz' ? 'Tomoshani davom ettirish' : 'Continue Watching'}
                </h3>
              </div>
              {continueWatching.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {lang === 'uz' ? 'Chala koʻrilgan videolar yoʻq.' : 'No in-progress videos yet.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {continueWatching.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => openMediaItem(v)}
                      className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 hover:bg-emerald-500/10 text-left"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{v.title}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {formatMediaClock(v.lastPositionSec)} / {formatMediaClock(v.durationSec)}
                        </p>
                      </div>
                      <Play className="w-4 h-4 text-[var(--lg-accent-text)] shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-4 space-y-3">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Clock className="w-4 h-4 text-[var(--lg-accent-text)]" />
                {lang === 'uz' ? 'Tinglashni davom ettirish' : 'Continue Listening'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setQuranJump({surahNumber: lastSurahMeta.number, ayahNumber: mc.quranPrefs.lastAyah || 1});
                  setTab('quran');
                }}
                className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-left"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">
                    Qurʼon · {lastSurahMeta.number}. {lastSurahMeta.nameEn}
                  </p>
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-300 tabular-nums">
                    {mc.quranPrefs.lastAyah || 1}-{lang === 'uz' ? 'oyat' : 'ayah'}
                  </p>
                </div>
                <Play className="w-4 h-4 text-[var(--lg-accent-text)] shrink-0" />
              </button>
              {continueListening.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => openMediaItem(m)}
                  className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 hover:bg-emerald-500/10 text-left"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{m.title}</p>
                    <p className="text-[11px] text-slate-500 truncate">{m.artist || formatMediaClock(m.durationSec)}</p>
                  </div>
                  <Play className="w-4 h-4 text-[var(--lg-accent-text)] shrink-0" />
                </button>
              ))}
            </Card>
          </div>

          {/* Recently Played + Favorites + Playlists */}
          <div className="grid md:grid-cols-2 gap-4">
            <Card className="p-4 space-y-3">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <History className="w-4 h-4 text-slate-400" />
                {lang === 'uz' ? 'Soʻnggi ijro etilganlar' : 'Recently Played'}
              </h3>
              {mc.history.length === 0 ? (
                <p className="text-xs text-slate-500">{lang === 'uz' ? 'Tarix boʻsh.' : 'No playback history yet.'}</p>
              ) : (
                <div className="space-y-1.5">
                  {mc.history.slice(0, 6).map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => openHistoryEntry(h)}
                      className="w-full p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-white/5 flex items-center justify-between gap-2 text-left"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{h.title}</p>
                        <p className="text-[11px] text-slate-500 capitalize">{h.kind}</p>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-4 space-y-3">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Heart className="w-4 h-4 text-rose-400" />
                {lang === 'uz' ? 'Sevimlilar va Pleylistlar' : 'Favorites & Playlists'}
              </h3>
              <p className="text-xs text-slate-500 tabular-nums">
                {favorites.length} {lang === 'uz' ? 'sevimli media' : 'favorites'} · {mc.quranBookmarks.length}{' '}
                {lang === 'uz' ? 'Qurʼon xatchoʻpi' : 'Quran bookmarks'} · {mc.playlists.length}{' '}
                {lang === 'uz' ? 'pleylist' : 'playlists'}
              </p>
              <div className="space-y-1.5">
                {favorites.slice(0, 4).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => openMediaItem(f)}
                    className="w-full p-2 rounded-xl bg-slate-50 dark:bg-white/5 flex items-center justify-between gap-2 text-left"
                  >
                    <span className="text-xs font-medium truncate">{f.title}</span>
                    <span className="text-[10px] text-slate-400 uppercase">{f.kind}</span>
                  </button>
                ))}
                {mc.playlists.slice(0, 3).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setTab(p.kind)}
                    className="w-full p-2 rounded-xl border border-slate-200 dark:border-white/[0.09] flex items-center justify-between gap-2 text-left"
                  >
                    <span className="text-xs font-medium truncate">{p.name}</span>
                    <span className="text-[11px] text-slate-400 tabular-nums">{p.itemIds.length}</span>
                  </button>
                ))}
              </div>
            </Card>
          </div>

          {/* Recently Added */}
          {recentlyAdded.length > 0 && (
            <Card className="p-4 space-y-3">
              <h3 className="text-sm font-bold">{lang === 'uz' ? 'Yaqinda qoʻshilgan media' : 'Recently Added Media'}</h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {recentlyAdded.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openMediaItem(item)}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 flex items-center gap-3 text-left"
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        item.kind === 'video' ? 'bg-[var(--lg-accent-soft)] border border-[var(--lg-accent-border)] text-[var(--lg-accent-text)]' : 'bg-[var(--lg-surface-subtle)] border border-[var(--lg-border)] text-[var(--lg-accent-text)]'
                      }`}
                    >
                      {item.kind === 'video' ? <Film className="w-4 h-4" /> : <Music className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{item.title}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {formatMediaClock(item.durationSec)} · {formatMediaSize(item.sizeBytes)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Keep players mounted via CSS hidden so audio playback continues while browsing Dashboard/Library */}
      <div className={tab === 'video' ? '' : 'hidden'}>
        <VideoPlayerView
          state={state}
          onUpdate={onUpdate}
          selectedItemId={selectedVideoId}
          onSelectItemId={setSelectedVideoId}
        />
      </div>

      <div className={tab === 'music' ? '' : 'hidden'}>
        <MusicPlayerView
          state={state}
          onUpdate={onUpdate}
          selectedItemId={selectedMusicId}
          onSelectItemId={setSelectedMusicId}
        />
      </div>

      <div className={tab === 'quran' ? '' : 'hidden'}>
        <QuranPlayerView
          state={state}
          onUpdate={onUpdate}
          jumpTarget={quranJump}
          onClearJumpTarget={() => setQuranJump(null)}
        />
      </div>

      {/* Unified Media Library */}
      {tab === 'library' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={libSearch}
                onChange={(e) => setLibSearch(e.target.value)}
                placeholder={lang === 'uz' ? 'Media fayl qidirish...' : 'Search local media...'}
                className={`${inputCls} pl-9`}
              />
            </div>
            <select
              value={libFilter}
              onChange={(e) => setLibFilter(e.target.value as 'all' | 'video' | 'music' | 'favorites')}
              className="rounded-xl border border-slate-200 dark:border-white/[0.09] glass-surface px-3 text-xs"
            >
              <option value="all">{lang === 'uz' ? 'Barchasi' : 'All'}</option>
              <option value="video">{lang === 'uz' ? 'Videolar' : 'Videos'}</option>
              <option value="music">{lang === 'uz' ? 'Musiqalar' : 'Music'}</option>
              <option value="favorites">{lang === 'uz' ? 'Sevimlilar' : 'Favorites'}</option>
            </select>
            <select
              value={libSort}
              onChange={(e) => setLibSort(e.target.value as 'date' | 'name' | 'duration')}
              className="rounded-xl border border-slate-200 dark:border-white/[0.09] glass-surface px-3 text-xs"
            >
              <option value="date">{lang === 'uz' ? 'Qoʻshilgan sana' : 'Date added'}</option>
              <option value="name">{lang === 'uz' ? 'Nomi' : 'Name'}</option>
              <option value="duration">{lang === 'uz' ? 'Davomiylik' : 'Duration'}</option>
            </select>
          </div>

          {filteredLibrary.length === 0 ? (
            <Card className="p-6">
              <EmptyState
                illustration="media"
                title={lang === 'uz' ? 'Media topilmadi' : 'No media found'}
                description={
                  lang === 'uz'
                    ? 'Video yoki Musiqa boʻlimiga oʻtib qurilmangizdan fayl qoʻshing.'
                    : 'Open Video or Music tab to import files from your device.'
                }
                action={
                  <button type="button" onClick={() => setTab('video')} className={primaryBtnCls}>
                    {lang === 'uz' ? 'Video qoʻshish' : 'Import video'}
                  </button>
                }
              />
            </Card>
          ) : (
            <Card className="divide-y divide-slate-100 dark:divide-white/[0.08]">
              {filteredLibrary.map((item) => (
                <div key={item.id} className="p-3 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => openMediaItem(item)}
                    className="flex-1 min-w-0 flex items-center gap-3 text-left"
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        item.kind === 'video' ? 'bg-[var(--lg-accent-soft)] border border-[var(--lg-accent-border)] text-[var(--lg-accent-text)]' : 'bg-[var(--lg-surface-subtle)] border border-[var(--lg-border)] text-[var(--lg-accent-text)]'
                      }`}
                    >
                      {item.kind === 'video' ? <Film className="w-4 h-4" /> : <Music className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{item.title}</p>
                      <p className="text-xs text-slate-500 truncate tabular-nums">
                        {item.kind === 'video' ? 'Video' : item.artist || 'Audio'} · {formatMediaClock(item.durationSec)} ·{' '}
                        {formatMediaSize(item.sizeBytes)}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => openDetails(item)}
                    className="min-h-[36px] px-2.5 rounded-lg text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5"
                  >
                    {lang === 'uz' ? 'Batafsil' : 'Details'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    aria-label={lang === 'uz' ? 'Oʻchirish' : 'Delete'}
                    className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </Card>
          )}
        </div>
      )}

      {/* Details & Edit Sheet */}
      <Sheet
        open={Boolean(detailItem)}
        title={lang === 'uz' ? 'Media tafsilotlari' : 'Media Details'}
        onClose={() => setDetailItem(null)}
      >
        {detailItem && (
          <div className="space-y-4">
            <div className="space-y-2">
              <label className={labelCls}>{lang === 'uz' ? 'Nomi' : 'Title'}</label>
              <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className={inputCls} />
              {detailItem.kind === 'music' && (
                <>
                  <label className={labelCls}>{lang === 'uz' ? 'Ijrochi' : 'Artist'}</label>
                  <input value={editArtist} onChange={(e) => setEditArtist(e.target.value)} className={inputCls} />
                  <label className={labelCls}>{lang === 'uz' ? 'Albom' : 'Album'}</label>
                  <input value={editAlbum} onChange={(e) => setEditAlbum(e.target.value)} className={inputCls} />
                </>
              )}
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-white/5 p-3 text-xs text-slate-500 space-y-1 tabular-nums">
              <p>
                {lang === 'uz' ? 'Fayl:' : 'File:'} {detailItem.fileName}
              </p>
              <p>
                {lang === 'uz' ? 'Hajm:' : 'Size:'} {formatMediaSize(detailItem.sizeBytes)} · {detailItem.mimeType}
              </p>
              <p>
                {lang === 'uz' ? 'Davomiylik:' : 'Duration:'} {formatMediaClock(detailItem.durationSec)} ·{' '}
                {detailItem.playCount}×
              </p>
              <p>
                {lang === 'uz' ? 'Qoʻshilgan:' : 'Added:'} {new Date(detailItem.addedAt).toLocaleString()}
              </p>
            </div>
            <button type="button" onClick={saveDetails} className={`${primaryBtnCls} w-full justify-center`}>
              {lang === 'uz' ? 'Oʻzgarishlarni saqlash' : 'Save changes'}
            </button>
          </div>
        )}
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={lang === 'uz' ? 'Mediani oʻchirish' : 'Delete media'}
        description={
          deleteTarget
            ? lang === 'uz'
              ? `"${deleteTarget.title}" qurilmadan ham oʻchirilsinmi?`
              : `Delete "${deleteTarget.title}" from this device?`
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
