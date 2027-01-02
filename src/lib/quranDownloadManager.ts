/**
 * Persistent Offline Quran Audio Download Manager (Singleton outside React).
 *
 * Features:
 * - True resumable HTTP byte-range downloads (chapter MP3s via Quran.com / QuranicAudio CDN)
 *   with partial chunks persisted in IndexedDB so Pause/Resume works across app restarts.
 * - Per-ayah fallback downloads for reciters without verified chapter-level timing maps
 *   (e.g., Abdullah Basfar via Islamic Network CDN).
 * - MP3 header & expected-byte-length integrity verification before marking `completed`.
 * - Cancelling clears partial chunks cleanly; deleting removes audio blobs, chunks & metadata.
 * - Duplicate download prevention and low-storage (QuotaExceededError) handling.
 * - External store subscription (`useQuranDownloads`) to prevent excessive re-renders.
 */

import {useSyncExternalStore} from 'react';
import {QuranReciterId, QuranTranslationId} from '../types';
import {
  clearQuranDownloadChunks,
  deleteMediaBlob,
  deleteMediaBlobsByPrefix,
  deleteQuranDownloadMeta,
  getMediaBlob,
  getQuranDownloadChunks,
  getStorageEstimate,
  listQuranDownloadMeta,
  QuranDownloadMeta,
  requestPersistentStorage,
  saveMediaBlob,
  saveQuranCache,
  saveQuranDownloadChunk,
  saveQuranDownloadMeta,
  StorageEstimateInfo,
} from './mediaFiles';
import {playbackService} from './playback/playbackService';
import {
  fetchSurahTimingMetadata,
  fetchSurahVerified,
  getChapterAudioFallbackUrl,
  getPerAyahCdnUrl,
  getReciterMeta,
  getSameOriginQuranAudioUrl,
  getSameOriginQuranAyahUrl,
  LoadedSurah,
  quranAudioBlobKey,
  quranChapterBlobKey,
  quranDownloadId,
  removeOfflineSurahAudio,
  surahCacheKey,
  SurahTimingMetadata,
  verifyMp3Blob,
} from './quranClient';

export interface DownloadManagerSnapshot {
  initialized: boolean;
  items: QuranDownloadMeta[];
  storage: StorageEstimateInfo;
}

type Listener = () => void;

const CHUNK_FLUSH_BYTES = 256 * 1024; // Persist partial download chunks every ~256 KB

class QuranDownloadManager {
  private itemsMap = new Map<string, QuranDownloadMeta>();
  private controllers = new Map<string, AbortController>();
  private pauseRequested = new Set<string>();
  private cancelRequested = new Set<string>();
  private listeners = new Set<Listener>();
  private initialized = false;
  private storage: StorageEstimateInfo = {usageBytes: 0, quotaBytes: 0, supported: false};
  private snapshot: DownloadManagerSnapshot = {
    initialized: false,
    items: [],
    storage: this.storage,
  };

  constructor() {
    if (typeof window !== 'undefined') {
      void this.hydrate();
    }
  }

  public subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  public getSnapshot = (): DownloadManagerSnapshot => this.snapshot;

  public getByKey(reciter: QuranReciterId, surahNumber: number): QuranDownloadMeta | undefined {
    return this.itemsMap.get(quranDownloadId(reciter, surahNumber));
  }

  private emit(): void {
    const items = Array.from(this.itemsMap.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    this.snapshot = {
      initialized: this.initialized,
      items,
      storage: this.storage,
    };
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // Ignore subscriber error
      }
    });
  }

  public async hydrate(): Promise<void> {
    try {
      const [rows, est] = await Promise.all([listQuranDownloadMeta(), getStorageEstimate()]);
      this.itemsMap.clear();
      for (const row of rows) {
        // Any download that was mid-flight when the app closed is accurately marked paused
        if (row.status === 'downloading' && !this.controllers.has(row.id)) {
          const recovered: QuranDownloadMeta = {
            ...row,
            status: 'paused',
            updatedAt: new Date().toISOString(),
          };
          this.itemsMap.set(row.id, recovered);
          void saveQuranDownloadMeta(recovered).catch(() => {});
        } else {
          this.itemsMap.set(row.id, row);
        }
      }
      this.storage = est;
      this.initialized = true;
      this.emit();
    } catch {
      this.initialized = true;
      this.emit();
    }
  }

  public async refreshStorage(): Promise<void> {
    this.storage = await getStorageEstimate();
    this.emit();
  }

  private async upsertMeta(meta: QuranDownloadMeta): Promise<void> {
    this.itemsMap.set(meta.id, meta);
    this.emit();
    await saveQuranDownloadMeta(meta);
  }

  private formatDownloadError(err: unknown): string {
    if (err instanceof DOMException && err.name === 'QuotaExceededError') {
      return 'Qurilma xotirasi toʻlib qoldi. Eski yuklamalarni oʻchirib qayta urinib koʻring.';
    }
    if (err instanceof Error && err.message) {
      return err.message;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return 'Internet aloqasi yoʻq. Ulanganingizdan soʻng davom ettiring.';
    }
    return 'Yuklab olishda xatolik yuz berdi. Qayta urinib koʻring.';
  }

  public async startDownloadBySurah(
    surahNumber: number,
    reciter: QuranReciterId,
    translation: QuranTranslationId,
  ): Promise<void> {
    const id = quranDownloadId(reciter, surahNumber);
    if (this.controllers.has(id)) return;
    const recMeta = getReciterMeta(reciter);
    if (!recMeta.supportsOfflineDownload) {
      throw new Error(
        `${recMeta.name} audiosini brauzerda oflayn yuklab boʻlmaydi (server CORS cheklovi). Oflayn tinglash va transkript uchun Alafasy, Husary yoki Abdul Basit qorilaridan birini tanlang.`,
      );
    }
    const surah = await fetchSurahVerified(surahNumber, reciter, translation);
    const timing = await fetchSurahTimingMetadata(surahNumber, reciter, surah.ayahCount);
    await this.startDownload(surah, timing);
  }

  public async startDownload(
    surah: LoadedSurah,
    providedTiming?: SurahTimingMetadata | null,
  ): Promise<void> {
    const id = quranDownloadId(surah.reciter, surah.number);
    if (this.controllers.has(id)) return; // Prevent duplicate concurrent download

    const recMeta = getReciterMeta(surah.reciter);
    if (!recMeta.supportsOfflineDownload) {
      const nowIso = new Date().toISOString();
      await this.upsertMeta({
        id,
        surahNumber: surah.number,
        reciter: surah.reciter,
        translation: surah.translationEdition,
        surahNameEn: surah.nameEn,
        surahNameAr: surah.nameAr,
        ayahCount: surah.ayahCount,
        mode: 'per_ayah',
        status: 'failed',
        totalBytes: 0,
        downloadedBytes: 0,
        completedAyahs: 0,
        totalAyahs: surah.ayahCount,
        hasTimings: false,
        timingSource: null,
        durationSec: 0,
        mimeType: 'audio/mpeg',
        fileVerified: false,
        errorMsg: `${recMeta.name} serveri oflayn yuklashni (CORS) qoʻllab-quvvatlamaydi. Oflayn tinglash uchun Mishary Rashid Alafasy, Husary yoki Abdul Basit qorisini tanlang.`,
        savedAt: nowIso,
        updatedAt: nowIso,
      });
      return;
    }

    const existing = this.itemsMap.get(id);
    if (existing?.status === 'completed' && existing.fileVerified) {
      // Double-check underlying blob still exists before skipping
      const blobKey =
        existing.mode === 'chapter'
          ? quranChapterBlobKey(surah.reciter, surah.number)
          : quranAudioBlobKey(surah.reciter, surah.number, 1);
      const present = await getMediaBlob(blobKey);
      if (present && present.sizeBytes > 0) return;
    }

    const timingMeta =
      providedTiming !== undefined && providedTiming !== null
        ? providedTiming
        : await fetchSurahTimingMetadata(surah.number, surah.reciter, surah.ayahCount);

    // Request persistent storage so the OS/browser won't evict downloaded Quran audio
    void requestPersistentStorage();

    // Guarantee verified text, transliteration, translation & timings are saved offline together with audio
    await saveQuranCache(surahCacheKey(surah.number, surah.reciter, surah.translationEdition), surah).catch(() => {});
    if (timingMeta) {
      await saveQuranCache(`timing_v1:${surah.number}:${surah.reciter}`, timingMeta).catch(() => {});
    }

    const fallbackChapterUrl =
      timingMeta?.chapterAudioUrl || getChapterAudioFallbackUrl(surah.reciter, surah.number);
    const sameOriginUrl = getSameOriginQuranAudioUrl(surah.reciter, surah.number);
    const chapterCandidates = [sameOriginUrl, fallbackChapterUrl].filter(
      (u): u is string => Boolean(u),
    );
    const useChapterMode = chapterCandidates.length > 0;
    const mode: 'chapter' | 'per_ayah' = useChapterMode ? 'chapter' : 'per_ayah';
    const nowIso = new Date().toISOString();

    const meta: QuranDownloadMeta = {
      id,
      surahNumber: surah.number,
      reciter: surah.reciter,
      translation: surah.translationEdition,
      surahNameEn: surah.nameEn,
      surahNameAr: surah.nameAr,
      ayahCount: surah.ayahCount,
      mode,
      status: 'downloading',
      audioUrl: fallbackChapterUrl ?? undefined,
      totalBytes: existing && existing.mode === mode ? existing.totalBytes : 0,
      downloadedBytes: existing && existing.mode === mode ? existing.downloadedBytes : 0,
      completedAyahs: existing && existing.mode === mode ? existing.completedAyahs : 0,
      totalAyahs: surah.ayahCount,
      hasTimings: Boolean(timingMeta && timingMeta.timings.length === surah.ayahCount),
      timingSource: timingMeta ? timingMeta.source : null,
      durationSec: timingMeta ? Math.round(timingMeta.totalDurationMs / 1000) : 0,
      mimeType: 'audio/mpeg',
      fileVerified: false,
      errorMsg: null,
      savedAt: existing?.savedAt || nowIso,
      updatedAt: nowIso,
    };

    this.pauseRequested.delete(id);
    this.cancelRequested.delete(id);
    const ctrl = new AbortController();
    this.controllers.set(id, ctrl);

    await this.upsertMeta(meta);

    try {
      if (useChapterMode) {
        await this.downloadChapterResumable(meta, chapterCandidates, timingMeta, ctrl.signal);
      } else {
        await this.downloadPerAyahResumable(meta, surah, ctrl.signal);
      }
    } catch (err) {
      if (this.cancelRequested.has(id)) {
        await this.finalizeCancel(id, surah.reciter, surah.number);
      } else if (this.pauseRequested.has(id) || (err instanceof DOMException && err.name === 'AbortError')) {
        const cur = this.itemsMap.get(id) ?? meta;
        await this.upsertMeta({
          ...cur,
          status: 'paused',
          errorMsg: null,
          updatedAt: new Date().toISOString(),
        });
      } else {
        console.error('[QuranDownloadManager] Download failed:', id, err);
        const cur = this.itemsMap.get(id) ?? meta;
        await this.upsertMeta({
          ...cur,
          status: 'failed',
          fileVerified: false,
          errorMsg: this.formatDownloadError(err),
          updatedAt: new Date().toISOString(),
        });
      }
    } finally {
      this.controllers.delete(id);
      this.pauseRequested.delete(id);
      this.cancelRequested.delete(id);
      void this.refreshStorage();
    }
  }

  private async fetchChapterResponse(
    candidateUrls: string[],
    rangeStartBytes: number,
    signal: AbortSignal,
  ): Promise<{res: Response; usedRange: boolean; restartedClean: boolean}> {
    let lastError: unknown = null;
    const uniqueUrls = Array.from(new Set(candidateUrls));

    for (const url of uniqueUrls) {
      const headers: Record<string, string> = {};
      const tryRange = rangeStartBytes > 0;
      if (tryRange) {
        headers.Range = `bytes=${rangeStartBytes}-`;
      }

      try {
        const res = await fetch(url, {headers, signal});
        if (res.status === 416 && tryRange) {
          return {res, usedRange: true, restartedClean: false};
        }
        if (res.ok || res.status === 206) {
          return {res, usedRange: tryRange, restartedClean: false};
        }
        lastError = new Error(`Server xatoligi (${res.status}). Audio yuklab olinmadi.`);
      } catch (err) {
        if (signal.aborted) throw err;
        lastError = err;
      }

      // If Range preflight/resume failed (e.g. third-party CDN omitting Access-Control-Allow-Methods
      // on OPTIONS preflight), retry the same URL cleanly without Range before moving to fallback.
      if (tryRange) {
        try {
          const cleanRes = await fetch(url, {signal});
          if (cleanRes.ok) {
            return {res: cleanRes, usedRange: false, restartedClean: true};
          }
          lastError = new Error(`Server xatoligi (${cleanRes.status}). Audio yuklab olinmadi.`);
        } catch (err) {
          if (signal.aborted) throw err;
          lastError = err;
        }
      }
    }

    if (lastError instanceof Error) throw lastError;
    throw new Error('Audio serveriga ulanib boʻlmadi. Qayta urinib koʻring.');
  }

  private async downloadChapterResumable(
    meta: QuranDownloadMeta,
    candidateUrls: string[],
    timingMeta: SurahTimingMetadata | null,
    signal: AbortSignal,
    allowCleanRetry = true,
  ): Promise<void> {
    const id = meta.id;
    let chunks = await getQuranDownloadChunks(id).catch(() => []);
    let downloadedBytes = chunks.reduce((sum, c) => sum + c.data.size, 0);
    let nextSeq = chunks.length > 0 ? chunks[chunks.length - 1].seq + 1 : 0;

    const {res, restartedClean} = await this.fetchChapterResponse(
      candidateUrls,
      downloadedBytes,
      signal,
    );

    if (restartedClean && downloadedBytes > 0) {
      await clearQuranDownloadChunks(id).catch(() => {});
      chunks = [];
      downloadedBytes = 0;
      nextSeq = 0;
    }

    // If server returned 416 (Range Not Satisfiable), existing chunks may already contain the full file
    if (res.status === 416 && downloadedBytes > 0) {
      try {
        await this.assembleAndVerifyChapter(meta, timingMeta, downloadedBytes);
        return;
      } catch (err) {
        if (!allowCleanRetry) throw err;
        await clearQuranDownloadChunks(id).catch(() => {});
        await this.downloadChapterResumable(
          {...meta, downloadedBytes: 0, totalBytes: 0},
          candidateUrls,
          timingMeta,
          signal,
          false,
        );
        return;
      }
    }

    if (!res.ok && res.status !== 206) {
      throw new Error(`Server xatoligi (${res.status}). Audio yuklab olinmadi.`);
    }

    // If server ignored Range and sent 200 OK full body, restart cleanly from 0
    if (res.status === 200 && downloadedBytes > 0) {
      await clearQuranDownloadChunks(id).catch(() => {});
      downloadedBytes = 0;
      nextSeq = 0;
    }

    let totalBytes = res.status === 200 ? 0 : meta.totalBytes;
    const contentRange = res.headers.get('content-range');
    if (contentRange) {
      const m = contentRange.match(/\/(\d+)$/);
      if (m) totalBytes = Number(m[1]);
    } else {
      const cl = Number(res.headers.get('content-length') || 0);
      if (cl > 0) totalBytes = downloadedBytes + cl;
    }

    const mimeType = res.headers.get('content-type') || 'audio/mpeg';
    let currentMeta: QuranDownloadMeta = {
      ...meta,
      totalBytes,
      downloadedBytes,
      mimeType,
      updatedAt: new Date().toISOString(),
    };
    await this.upsertMeta(currentMeta);

    const reader = res.body?.getReader();
    if (!reader) {
      // Fallback for environments without ReadableStream body reader
      const buf = await res.arrayBuffer();
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      await saveQuranDownloadChunk({
        id: `${id}:${nextSeq}`,
        downloadId: id,
        seq: nextSeq,
        data: new Blob([buf], {type: mimeType}),
      });
      downloadedBytes += buf.byteLength;
      await this.assembleAndVerifyChapter(
        {...currentMeta, downloadedBytes, totalBytes: totalBytes || downloadedBytes},
        timingMeta,
        totalBytes || downloadedBytes,
      );
      return;
    }

    const pendingParts: Uint8Array[] = [];
    let pendingBytes = 0;
    let lastEmitTs = 0;

    const flushPending = async () => {
      if (pendingBytes === 0) return;
      const chunkBlob = new Blob(pendingParts as BlobPart[], {type: mimeType});
      await saveQuranDownloadChunk({
        id: `${id}:${nextSeq++}`,
        downloadId: id,
        seq: nextSeq - 1,
        data: chunkBlob,
      });
      pendingParts.length = 0;
      pendingBytes = 0;
    };

    try {
      while (true) {
        if (signal.aborted) {
          await flushPending();
          throw new DOMException('Aborted', 'AbortError');
        }
        const {done, value} = await reader.read();
        if (done) break;
        if (value && value.byteLength > 0) {
          pendingParts.push(value);
          pendingBytes += value.byteLength;
          downloadedBytes += value.byteLength;

          if (pendingBytes >= CHUNK_FLUSH_BYTES) {
            await flushPending();
            currentMeta = {
              ...currentMeta,
              downloadedBytes,
              totalBytes,
              updatedAt: new Date().toISOString(),
            };
            await this.upsertMeta(currentMeta);
            lastEmitTs = Date.now();
          } else if (Date.now() - lastEmitTs >= 250) {
            lastEmitTs = Date.now();
            currentMeta = {
              ...currentMeta,
              downloadedBytes,
              totalBytes,
              updatedAt: new Date().toISOString(),
            };
            this.itemsMap.set(id, currentMeta);
            this.emit();
          }
        }
      }
      await flushPending();
    } catch (err) {
      await flushPending().catch(() => {});
      throw err;
    }

    await this.assembleAndVerifyChapter(
      {...currentMeta, downloadedBytes, totalBytes: totalBytes || downloadedBytes},
      timingMeta,
      totalBytes,
    );
  }

  private async assembleAndVerifyChapter(
    meta: QuranDownloadMeta,
    timingMeta: SurahTimingMetadata | null,
    expectedBytes: number,
  ): Promise<void> {
    const chunks = await getQuranDownloadChunks(meta.id);
    if (chunks.length === 0) {
      throw new Error('Yuklangan audio qismlari topilmadi.');
    }
    const fullBlob = new Blob(
      chunks.map((c) => c.data),
      {type: meta.mimeType || 'audio/mpeg'},
    );

    if (expectedBytes > 0 && fullBlob.size < expectedBytes * 0.99) {
      throw new Error(
        `Yuklama toʻliq emas (${fullBlob.size} / ${expectedBytes} bayt). Davom ettirish tugmasini bosing.`,
      );
    }

    const isValidMp3 = await verifyMp3Blob(fullBlob);
    if (!isValidMp3) {
      await clearQuranDownloadChunks(meta.id).catch(() => {});
      throw new Error('Yuklangan audio fayl tekshiruvdan oʻtmadi (shikastlangan yoki notoʻgʻri format).');
    }

    const blobKey = quranChapterBlobKey(meta.reciter as QuranReciterId, meta.surahNumber);
    await saveMediaBlob({
      id: blobKey,
      kind: 'quran_chapter',
      name: `${meta.surahNumber}-${meta.reciter}.mp3`,
      mimeType: fullBlob.type || 'audio/mpeg',
      sizeBytes: fullBlob.size,
      blob: fullBlob,
      savedAt: new Date().toISOString(),
    });
    await clearQuranDownloadChunks(meta.id).catch(() => {});

    const nowIso = new Date().toISOString();
    await this.upsertMeta({
      ...meta,
      status: 'completed',
      totalBytes: fullBlob.size,
      downloadedBytes: fullBlob.size,
      completedAyahs: meta.ayahCount,
      totalAyahs: meta.ayahCount,
      hasTimings: Boolean(timingMeta && timingMeta.timings.length === meta.ayahCount),
      timingSource: timingMeta ? timingMeta.source : null,
      durationSec: timingMeta ? Math.round(timingMeta.totalDurationMs / 1000) : meta.durationSec,
      fileVerified: true,
      errorMsg: null,
      savedAt: nowIso,
      updatedAt: nowIso,
    });
  }

  private async downloadPerAyahResumable(
    meta: QuranDownloadMeta,
    surah: LoadedSurah,
    signal: AbortSignal,
  ): Promise<void> {
    let completed = 0;
    let totalDownloadedBytes = 0;

    for (let i = 0; i < surah.ayahs.length; i++) {
      if (signal.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      const ayah = surah.ayahs[i];
      const key = quranAudioBlobKey(surah.reciter, surah.number, ayah.numberInSurah);
      const existing = await getMediaBlob(key);
      if (existing && existing.sizeBytes > 0) {
        completed++;
        totalDownloadedBytes += existing.sizeBytes;
      } else {
        const sameOriginAyah = getSameOriginQuranAyahUrl(surah.reciter, ayah.globalNumber);
        const ayahUrls = Array.from(
          new Set(
            [
              sameOriginAyah,
              ayah.audioUrl,
              getPerAyahCdnUrl(surah.reciter, ayah.globalNumber),
            ].filter((u): u is string => Boolean(u)),
          ),
        );
        let blob: Blob | null = null;
        for (const url of ayahUrls) {
          try {
            const res = await fetch(url, {signal});
            if (!res.ok) continue;
            const candidateBlob = await res.blob();
            if (await verifyMp3Blob(candidateBlob)) {
              blob = candidateBlob;
              break;
            }
          } catch (err) {
            if (signal.aborted) throw err;
          }
        }
        if (!blob) {
          throw new Error(`${ayah.numberInSurah}-oyat audiosini yuklab boʻlmadi.`);
        }
        await saveMediaBlob({
          id: key,
          kind: 'quran_audio',
          name: `${surah.number}:${ayah.numberInSurah}.mp3`,
          mimeType: blob.type || 'audio/mpeg',
          sizeBytes: blob.size,
          blob,
          savedAt: new Date().toISOString(),
        });
        completed++;
        totalDownloadedBytes += blob.size;
      }

      const estTotalBytes =
        completed > 0 ? Math.round((totalDownloadedBytes / completed) * surah.ayahs.length) : 0;

      await this.upsertMeta({
        ...meta,
        status: 'downloading',
        completedAyahs: completed,
        totalAyahs: surah.ayahs.length,
        downloadedBytes: totalDownloadedBytes,
        totalBytes: estTotalBytes,
        updatedAt: new Date().toISOString(),
      });
    }

    const nowIso = new Date().toISOString();
    await this.upsertMeta({
      ...meta,
      status: 'completed',
      completedAyahs: surah.ayahs.length,
      totalAyahs: surah.ayahs.length,
      downloadedBytes: totalDownloadedBytes,
      totalBytes: totalDownloadedBytes,
      hasTimings: false,
      timingSource: null,
      fileVerified: true,
      errorMsg: null,
      savedAt: nowIso,
      updatedAt: nowIso,
    });
  }

  public pauseDownload(reciter: QuranReciterId, surahNumber: number): void {
    const id = quranDownloadId(reciter, surahNumber);
    const ctrl = this.controllers.get(id);
    if (!ctrl) return;
    this.pauseRequested.add(id);
    ctrl.abort();
  }

  public async resumeDownload(
    surahNumber: number,
    reciter: QuranReciterId,
    translation: QuranTranslationId,
  ): Promise<void> {
    const id = quranDownloadId(reciter, surahNumber);
    if (this.controllers.has(id)) return;
    try {
      const surah = await fetchSurahVerified(surahNumber, reciter, translation);
      const timing = await fetchSurahTimingMetadata(surahNumber, reciter, surah.ayahCount);
      await this.startDownload(surah, timing);
    } catch (err) {
      const existing = this.itemsMap.get(id);
      if (existing) {
        await this.upsertMeta({
          ...existing,
          status: 'failed',
          errorMsg: this.formatDownloadError(err),
          updatedAt: new Date().toISOString(),
        });
      }
    }
  }

  public async retryDownload(
    surahNumber: number,
    reciter: QuranReciterId,
    translation: QuranTranslationId,
  ): Promise<void> {
    await this.resumeDownload(surahNumber, reciter, translation);
  }

  public async cancelDownload(reciter: QuranReciterId, surahNumber: number): Promise<void> {
    const id = quranDownloadId(reciter, surahNumber);
    const ctrl = this.controllers.get(id);
    if (ctrl) {
      this.cancelRequested.add(id);
      ctrl.abort();
      return;
    }
    await this.finalizeCancel(id, reciter, surahNumber);
  }

  private async finalizeCancel(id: string, reciter: QuranReciterId, surahNumber: number): Promise<void> {
    await clearQuranDownloadChunks(id).catch(() => {});
    await deleteMediaBlob(quranChapterBlobKey(reciter, surahNumber)).catch(() => {});
    await deleteMediaBlobsByPrefix(`quran:${reciter}:${surahNumber}:`).catch(() => {});
    this.itemsMap.delete(id);
    this.emit();
    await deleteQuranDownloadMeta(id).catch(() => {});
  }

  public async deleteDownload(reciter: QuranReciterId, surahNumber: number): Promise<void> {
    const id = quranDownloadId(reciter, surahNumber);
    const ctrl = this.controllers.get(id);
    if (ctrl) {
      this.cancelRequested.add(id);
      ctrl.abort();
    }
    await removeOfflineSurahAudio(reciter, surahNumber);
    playbackService.onOfflineSurahDeleted(reciter, surahNumber);
    this.itemsMap.delete(id);
    this.emit();
    await deleteQuranDownloadMeta(id).catch(() => {});
    void this.refreshStorage();
  }
}

export const quranDownloadManager = new QuranDownloadManager();

export function useQuranDownloads(): DownloadManagerSnapshot {
  return useSyncExternalStore(
    quranDownloadManager.subscribe,
    quranDownloadManager.getSnapshot,
    quranDownloadManager.getSnapshot,
  );
}
