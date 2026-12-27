import React, {useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  HardDrive,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import {QuranReciterId, QuranTranslationId} from '../../types';
import {SURAH_INDEX} from '../../data/surahIndex';
import {formatMediaClock, formatMediaSize, QuranDownloadMeta} from '../../lib/mediaFiles';
import {getReciterMeta, quranDownloadId} from '../../lib/quranClient';
import {quranDownloadManager, useQuranDownloads} from '../../lib/quranDownloadManager';
import {Card} from '../ui';

const QUICK_OFFLINE_SURAHS = [1, 36, 67, 112, 113, 114];

interface QuranDownloadsPanelProps {
  lang: 'uz' | 'en';
  currentSurahNumber: number;
  currentReciter: QuranReciterId;
  currentTranslation: QuranTranslationId;
  canStartCurrent: boolean;
  onStartCurrentDownload: () => void;
  onPlayDownloaded: (surahNumber: number, reciter: QuranReciterId) => void;
  onSwitchReciter?: (reciter: QuranReciterId) => void;
}

export const QuranDownloadsPanel: React.FC<QuranDownloadsPanelProps> = ({
  lang,
  currentSurahNumber,
  currentReciter,
  currentTranslation,
  canStartCurrent,
  onStartCurrentDownload,
  onPlayDownloaded,
  onSwitchReciter,
}) => {
  const {items, storage} = useQuranDownloads();
  const [quickBusy, setQuickBusy] = useState<number | null>(null);
  const [quickError, setQuickError] = useState<string | null>(null);
  const activeRecMeta = getReciterMeta(currentReciter);

  const handleQuickDownload = async (surahNum: number) => {
    setQuickError(null);
    setQuickBusy(surahNum);
    try {
      await quranDownloadManager.startDownloadBySurah(surahNum, currentReciter, currentTranslation);
    } catch (err) {
      setQuickError(
        err instanceof Error
          ? err.message
          : lang === 'uz'
          ? 'Surani yuklab boʻlmadi.'
          : 'Could not download surah.',
      );
    } finally {
      setQuickBusy(null);
    }
  };

  const currentDownload = items.find(
    (d) => d.surahNumber === currentSurahNumber && d.reciter === currentReciter,
  );
  const completedCount = items.filter((d) => d.status === 'completed' && d.fileVerified).length;
  const totalDownloadedBytes = items.reduce((sum, d) => sum + (d.status === 'completed' ? d.totalBytes : d.downloadedBytes), 0);
  const storagePct =
    storage.supported && storage.quotaBytes > 0
      ? Math.min(100, Math.max(0, (storage.usageBytes / storage.quotaBytes) * 100))
      : 0;

  const renderStatusLabel = (item: QuranDownloadMeta) => {
    if (item.status === 'downloading') return lang === 'uz' ? 'Yuklanmoqda…' : 'Downloading…';
    if (item.status === 'paused') return lang === 'uz' ? 'Toʻxtatilgan' : 'Paused';
    if (item.status === 'completed' && item.fileVerified) return lang === 'uz' ? 'Tekshirilgan · Oflayn' : 'Verified · Offline';
    if (item.status === 'failed') return lang === 'uz' ? 'Xatolik' : 'Failed';
    return lang === 'uz' ? 'Bekor qilingan' : 'Cancelled';
  };

  const renderItemPct = (item: QuranDownloadMeta) => {
    if (item.status === 'completed') return 100;
    if (item.mode === 'chapter' && item.totalBytes > 0) {
      return Math.min(99, Math.round((item.downloadedBytes / item.totalBytes) * 100));
    }
    if (item.mode === 'per_ayah' && item.totalAyahs > 0) {
      return Math.min(99, Math.round((item.completedAyahs / item.totalAyahs) * 100));
    }
    return 0;
  };

  return (
    <div className="space-y-4">
      {/* Device Storage Overview */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
              <HardDrive className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F5]">
                {lang === 'uz' ? 'Oflayn Qurʼon xotirasi' : 'Offline Quran Storage'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-[#A7B3AC] tabular-nums">
                {completedCount} {lang === 'uz' ? 'ta sura tayyor' : 'surahs ready'} ·{' '}
                {formatMediaSize(totalDownloadedBytes)} {lang === 'uz' ? 'audio' : 'audio'}
              </p>
            </div>
          </div>

          {!currentDownload && activeRecMeta.supportsOfflineDownload && (
            <button
              type="button"
              disabled={!canStartCurrent}
              onClick={onStartCurrentDownload}
              className="min-h-[38px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              {lang === 'uz' ? `${currentSurahNumber}-surani yuklash` : `Download Surah ${currentSurahNumber}`}
            </button>
          )}
        </div>

        {storage.supported && storage.quotaBytes > 0 && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-500 dark:text-[#748078] tabular-nums">
              <span>{lang === 'uz' ? 'Ilova xotirasi' : 'App storage'}</span>
              <span>
                {formatMediaSize(storage.usageBytes)} / {formatMediaSize(storage.quotaBytes)}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-[width] duration-300"
                style={{width: `${storagePct}%`}}
              />
            </div>
          </div>
        )}
      </Card>

      {/* Honest CORS Notice if Current Reciter Blocks Offline Downloads */}
      {!activeRecMeta.supportsOfflineDownload && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-400/25 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
            <span>
              {lang === 'uz'
                ? `${activeRecMeta.name} audiosini brauzer xavfsizlik cheklovi (CORS) sababli oflayn yuklab boʻlmaydi. Oflayn audio va sinxron transkript uchun Alafasy, Husary yoki Abdul Basit qorisini tanlang.`
                : `${activeRecMeta.name} cannot be downloaded offline in the browser due to CDN CORS rules. Use Alafasy, Husary, or Abdul Basit for offline audio + synced transcript.`}
            </span>
          </div>
          {onSwitchReciter && (
            <button
              type="button"
              onClick={() => onSwitchReciter('ar.alafasy')}
              className="min-h-[34px] px-3 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 font-medium cursor-pointer whitespace-nowrap"
            >
              {lang === 'uz' ? 'Alafasy ga oʻtish' : 'Switch to Alafasy'}
            </button>
          )}
        </div>
      )}

      {/* Quick 1-Click Offline Downloads (Audio + Text + Transliteration + Timings) */}
      {activeRecMeta.supportsOfflineDownload && (
        <Card className="p-4 space-y-3">
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-[#A7B3AC]">
              {lang === 'uz' ? 'Tez oflayn yuklash (Audio + Transkript)' : 'Quick Offline Pack (Audio + Transcript)'}
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-[#748078] mt-0.5">
              {lang === 'uz'
                ? `${activeRecMeta.name} · Bir bosishda audio, arabcha matn, talaffuz, tarjima va tayming saqlanadi.`
                : `${activeRecMeta.name} · Saves audio, Arabic text, transliteration, translation & timings together.`}
            </p>
          </div>
          {quickError && (
            <p className="text-[11px] text-rose-400">{quickError}</p>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {QUICK_OFFLINE_SURAHS.map((num) => {
              const sMeta = SURAH_INDEX.find((s) => s.number === num);
              if (!sMeta) return null;
              const dl = items.find((d) => d.id === quranDownloadId(currentReciter, num));
              const isReady = dl?.status === 'completed' && dl.fileVerified;
              const isDownloading = dl?.status === 'downloading' || quickBusy === num;
              return (
                <button
                  key={num}
                  type="button"
                  disabled={isDownloading}
                  onClick={() =>
                    isReady
                      ? onPlayDownloaded(num, currentReciter)
                      : void handleQuickDownload(num)
                  }
                  className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-60 ${
                    isReady
                      ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300'
                      : 'glass-surface border-slate-200 dark:border-white/[0.08] hover:border-emerald-500/35 text-slate-800 dark:text-[#F5F7F5]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">
                      {num}. {sMeta.nameEn}
                    </p>
                    <p className="text-[10px] opacity-75 tabular-nums">
                      {sMeta.ayahCount} {lang === 'uz' ? 'oyat' : 'ayahs'}
                    </p>
                  </div>
                  {isDownloading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-emerald-400" />
                  ) : isReady ? (
                    <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                  ) : (
                    <Download className="w-3.5 h-3.5 shrink-0 opacity-75" />
                  )}
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {/* Downloads List */}
      {items.length === 0 ? (
        <Card className="p-8 text-center space-y-2">
          <WifiOff className="w-8 h-8 mx-auto text-emerald-400/70" />
          <p className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F5]">
            {lang === 'uz' ? 'Hali oflayn yuklamalar yoʻq' : 'No offline downloads yet'}
          </p>
          <p className="text-xs text-slate-500 dark:text-[#A7B3AC] max-w-sm mx-auto">
            {lang === 'uz'
              ? 'Istalgan surani yuklab oling — internet boʻlmaganda ham audio, matn, transkript va oyat tayminglari oflayn ishlaydi.'
              : 'Download any surah so audio, verified Quran text, transcript, and ayah timings work completely offline.'}
          </p>
        </Card>
      ) : (
        <Card className="divide-y divide-slate-100 dark:divide-white/[0.08]">
          {items.map((item) => {
            const pct = renderItemPct(item);
            const recMeta = getReciterMeta(item.reciter as QuranReciterId);
            const isVerified = item.status === 'completed' && item.fileVerified;
            return (
              <div key={item.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-[#F5F7F5]">
                        {item.surahNumber}. {item.surahNameEn}
                      </span>
                      <span className="font-arabic text-base text-emerald-500 dark:text-emerald-300" dir="rtl">
                        {item.surahNameAr}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-[#A7B3AC] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>{recMeta.name}</span>
                      <span>·</span>
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          isVerified
                            ? 'text-emerald-500 dark:text-emerald-400'
                            : item.status === 'failed'
                            ? 'text-rose-400'
                            : item.status === 'paused'
                            ? 'text-amber-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {item.status === 'downloading' && <Loader2 className="w-3 h-3 animate-spin" />}
                        {isVerified && <CheckCircle2 className="w-3 h-3" />}
                        {renderStatusLabel(item)}
                      </span>
                      {item.hasTimings && (
                        <>
                          <span>·</span>
                          <span className="text-emerald-500 dark:text-emerald-300/90">
                            {lang === 'uz' ? 'Aniq tayming' : 'Synced timings'}
                          </span>
                        </>
                      )}
                      {item.durationSec > 0 && (
                        <>
                          <span>·</span>
                          <span className="tabular-nums">{formatMediaClock(item.durationSec)}</span>
                        </>
                      )}
                    </p>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isVerified && (
                      <button
                        type="button"
                        onClick={() => onPlayDownloaded(item.surahNumber, item.reciter as QuranReciterId)}
                        aria-label={lang === 'uz' ? 'Oflayn ijro etish' : 'Play offline'}
                        className="min-w-[36px] min-h-[36px] rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-500 dark:text-emerald-300 flex items-center justify-center cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </button>
                    )}

                    {item.status === 'downloading' && (
                      <button
                        type="button"
                        onClick={() => quranDownloadManager.pauseDownload(item.reciter as QuranReciterId, item.surahNumber)}
                        aria-label={lang === 'uz' ? 'Pauza' : 'Pause download'}
                        className="min-w-[36px] min-h-[36px] rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 flex items-center justify-center cursor-pointer"
                      >
                        <Pause className="w-4 h-4" />
                      </button>
                    )}

                    {item.status === 'paused' && (
                      <button
                        type="button"
                        onClick={() =>
                          void quranDownloadManager.resumeDownload(
                            item.surahNumber,
                            item.reciter as QuranReciterId,
                            (item.translation as QuranTranslationId) || currentTranslation,
                          )
                        }
                        aria-label={lang === 'uz' ? 'Davom ettirish' : 'Resume download'}
                        className="min-w-[36px] min-h-[36px] rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 flex items-center justify-center cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    )}

                    {item.status === 'failed' && (
                      <button
                        type="button"
                        onClick={() =>
                          void quranDownloadManager.retryDownload(
                            item.surahNumber,
                            item.reciter as QuranReciterId,
                            (item.translation as QuranTranslationId) || currentTranslation,
                          )
                        }
                        aria-label={lang === 'uz' ? 'Qayta urinish' : 'Retry download'}
                        className="min-w-[36px] min-h-[36px] rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 flex items-center justify-center cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    )}

                    {(item.status === 'downloading' || item.status === 'paused' || item.status === 'failed') && (
                      <button
                        type="button"
                        onClick={() =>
                          void quranDownloadManager.cancelDownload(item.reciter as QuranReciterId, item.surahNumber)
                        }
                        aria-label={lang === 'uz' ? 'Bekor qilish' : 'Cancel download'}
                        className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-rose-500/15 text-slate-400 hover:text-rose-400 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}

                    {isVerified && (
                      <button
                        type="button"
                        onClick={() =>
                          void quranDownloadManager.deleteDownload(item.reciter as QuranReciterId, item.surahNumber)
                        }
                        aria-label={lang === 'uz' ? 'Yuklamani oʻchirish' : 'Delete download'}
                        className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-rose-500/15 text-slate-400 hover:text-rose-400 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress Bar & File Size */}
                {!isVerified && (
                  <div className="space-y-1">
                    <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-[width] duration-200 ${
                          item.status === 'failed'
                            ? 'bg-rose-500'
                            : item.status === 'paused'
                            ? 'bg-amber-400'
                            : 'bg-emerald-500'
                        }`}
                        style={{width: `${pct}%`}}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] text-slate-500 dark:text-[#748078] tabular-nums">
                      <span>
                        {item.mode === 'per_ayah'
                          ? `${item.completedAyahs} / ${item.totalAyahs} ${lang === 'uz' ? 'oyat' : 'ayahs'}`
                          : `${formatMediaSize(item.downloadedBytes)} / ${
                              item.totalBytes > 0 ? formatMediaSize(item.totalBytes) : '…'
                            }`}
                      </span>
                      <span>{pct}%</span>
                    </div>
                  </div>
                )}

                {isVerified && (
                  <p className="text-[11px] text-slate-500 dark:text-[#748078] tabular-nums">
                    {formatMediaSize(item.totalBytes)} · {item.ayahCount} {lang === 'uz' ? 'oyat' : 'ayahs'} ·{' '}
                    {item.mode === 'chapter'
                      ? lang === 'uz'
                        ? 'Toʻliq sura MP3'
                        : 'Full surah MP3'
                      : lang === 'uz'
                      ? 'Oyatma-oyat MP3'
                      : 'Per-ayah MP3'}
                  </p>
                )}

                {item.errorMsg && (
                  <p className="text-[11px] text-rose-400">{item.errorMsg}</p>
                )}
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
};
