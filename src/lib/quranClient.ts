import {QuranReciterId, QuranTranslationId} from '../types';
import {
  clearQuranDownloadChunks,
  deleteMediaBlob,
  deleteMediaBlobsByPrefix,
  getMediaBlob,
  getQuranCache,
  saveMediaBlob,
  saveQuranCache,
} from './mediaFiles';

export interface QuranReciterMeta {
  id: QuranReciterId;
  name: string;
  nameAr: string;
  sourceLabel: string;
  quranComReciterId: number | null; // null = no verified chapter-level timing metadata
  supportsOfflineDownload: boolean; // false when CDN blocks browser CORS fetch()
  timingSourceLabel: string;
}

export const QURAN_RECITERS: QuranReciterMeta[] = [
  {
    id: 'ar.alafasy',
    name: 'Mishary Rashid Alafasy',
    nameAr: 'مشاري راشد العفاسي',
    sourceLabel: 'Quran.com / QuranicAudio & Islamic Network',
    quranComReciterId: 7,
    supportsOfflineDownload: true,
    timingSourceLabel: 'Quran.com API v4 (exact ayah timestamps)',
  },
  {
    id: 'ar.husary',
    name: 'Mahmoud Khalil Al-Husary',
    nameAr: 'محمود خليل الحصري',
    sourceLabel: 'Quran.com / QuranicAudio & Islamic Network',
    quranComReciterId: 6,
    supportsOfflineDownload: true,
    timingSourceLabel: 'Quran.com API v4 (exact ayah timestamps)',
  },
  {
    id: 'ar.abdulbasitmurattal',
    name: 'Abdul Basit (Murattal)',
    nameAr: 'عبد الباسط عبد الصمد',
    sourceLabel: 'Quran.com / QuranicAudio & Islamic Network',
    quranComReciterId: 2,
    supportsOfflineDownload: true,
    timingSourceLabel: 'Quran.com API v4 (exact ayah timestamps)',
  },
  {
    id: 'ar.abdullahbasfar',
    name: 'Abdullah Basfar',
    nameAr: 'عبد الله بصفر',
    sourceLabel: 'Islamic Network CDN (per-ayah MP3, online only)',
    quranComReciterId: null,
    supportsOfflineDownload: false,
    timingSourceLabel: 'Per-ayah online audio only (CORS blocks offline download)',
  },
];

export const QURAN_TRANSLATIONS: {id: QuranTranslationId; labelUz: string; labelEn: string; attribution: string}[] = [
  {
    id: 'uz.sodik',
    labelUz: 'Oʻzbekcha (Muhammad Sodiq)',
    labelEn: 'Uzbek (Muhammad Sodiq)',
    attribution: 'Muhammad Sodiq Muhammad Yusuf (api.alquran.cloud · uz.sodik)',
  },
  {
    id: 'en.sahih',
    labelUz: 'Inglizcha (Sahih International)',
    labelEn: 'English (Sahih International)',
    attribution: 'Sahih International (api.alquran.cloud · en.sahih)',
  },
  {
    id: 'none',
    labelUz: 'Tarjimasiz (faqat arabcha)',
    labelEn: 'Arabic only (hide translation)',
    attribution: 'Al-Qurʼon al-Karim · Usmoniy rasm (quran-uthmani)',
  },
];

export interface LoadedAyah {
  globalNumber: number;
  numberInSurah: number;
  textAr: string; // Unmodified Arabic Uthmani script
  transliteration?: string; // Verified Latin transliteration (en.transliteration)
  translation?: string;
  juz: number;
  page: number;
  audioUrl: string;
}

export interface LoadedSurah {
  number: number;
  nameAr: string;
  nameEn: string;
  translationEn: string;
  revelationType: 'Meccan' | 'Medinan';
  ayahCount: number;
  reciter: QuranReciterId;
  translationEdition: QuranTranslationId;
  ayahs: LoadedAyah[];
  fromCache: boolean;
}

export interface AyahTiming {
  ayahNumber: number;
  verseKey: string;
  startMs: number;
  endMs: number;
  durationMs: number;
}

export interface SurahTimingMetadata {
  surahNumber: number;
  reciter: QuranReciterId;
  quranComReciterId: number;
  source: 'quran_com_v4';
  chapterAudioUrl: string;
  reportedFileSizeBytes: number;
  totalDurationMs: number;
  timings: AyahTiming[];
  fetchedAt: string;
}

export function getReciterMeta(reciter: QuranReciterId): QuranReciterMeta {
  return QURAN_RECITERS.find((r) => r.id === reciter) ?? QURAN_RECITERS[0];
}

export function quranDownloadId(reciter: QuranReciterId, surahNumber: number): string {
  return `${reciter}:${surahNumber}`;
}

export function quranChapterBlobKey(reciter: QuranReciterId, surahNumber: number): string {
  return `quran_chapter:${reciter}:${surahNumber}`;
}

export function quranAudioBlobKey(reciter: QuranReciterId, surahNumber: number, ayahInSurah: number): string {
  return `quran:${reciter}:${surahNumber}:${ayahInSurah}`;
}

const VERIFIED_CHAPTER_PATHS: Partial<Record<QuranReciterId, string>> = {
  'ar.alafasy': 'mishari_al_afasy/murattal',
  'ar.husary': 'khalil_al_husary/murattal',
  'ar.abdulbasitmurattal': 'abdul_baset/murattal',
};

const VERIFIED_AYAH_BITRATES: Record<QuranReciterId, number> = {
  'ar.alafasy': 128,
  'ar.husary': 128,
  'ar.abdulbasitmurattal': 192,
  'ar.abdullahbasfar': 192,
};

function canUseSameOriginApi(): boolean {
  if (typeof window === 'undefined' || !window.location) return false;
  const proto = window.location.protocol;
  return proto === 'http:' || proto === 'https:';
}

function normalizeRemoteUrl(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  return trimmed;
}

async function fetchWithTimeout(url: string, timeoutMs = 12_000): Promise<Response> {
  if (typeof AbortController === 'undefined') {
    return fetch(url);
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, {signal: ctrl.signal});
  } finally {
    clearTimeout(timer);
  }
}

export function getPerAyahCdnUrl(reciter: QuranReciterId, globalNumber: number): string {
  const bitrate = VERIFIED_AYAH_BITRATES[reciter] ?? 128;
  return `https://cdn.islamic.network/quran/audio/${bitrate}/${reciter}/${globalNumber}.mp3`;
}

export function getSameOriginQuranAyahUrl(reciter: QuranReciterId, globalNumber: number): string | null {
  if (!canUseSameOriginApi()) return null;
  if (!Number.isInteger(globalNumber) || globalNumber < 1 || globalNumber > 6236) return null;
  return `/api/quran/ayah/${encodeURIComponent(reciter)}/${globalNumber}`;
}

export function getChapterAudioFallbackUrl(
  reciter: QuranReciterId,
  surahNumber: number,
): string | null {
  const path = VERIFIED_CHAPTER_PATHS[reciter];
  if (!path || !Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > 114) {
    return null;
  }
  return `https://download.quranicaudio.com/qdc/${path}/${surahNumber}.mp3`;
}

export function getSameOriginQuranAudioUrl(
  reciter: QuranReciterId,
  surahNumber: number,
  streamMode = false,
): string | null {
  if (!canUseSameOriginApi()) return null;
  if (!VERIFIED_CHAPTER_PATHS[reciter] || !Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > 114) {
    return null;
  }
  const base = `/api/quran/audio/${encodeURIComponent(reciter)}/${surahNumber}`;
  return streamMode ? `${base}?stream=1` : base;
}

/**
 * Verifies that a downloaded audio Blob is a non-empty valid MP3 stream
 * (checks ID3 tag header or MPEG audio frame sync bits).
 */
export async function verifyMp3Blob(blob: Blob, minBytes = 512): Promise<boolean> {
  if (!blob || blob.size < minBytes) return false;
  try {
    const header = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
    if (header.length < 4) return false;
    // ID3v2 header: "ID3"
    if (header[0] === 0x49 && header[1] === 0x44 && header[2] === 0x33) return true;
    // MPEG audio frame sync: 11 set bits (0xFF followed by 0xE0 mask)
    if (header[0] === 0xff && (header[1] & 0xe0) === 0xe0) return true;
    // Some streams start with leading zero padding bytes before sync
    for (let i = 0; i < header.length - 1; i++) {
      if (header[i] === 0xff && (header[i + 1] & 0xe0) === 0xe0) return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Finds the exact active ayah for a chapter playback timestamp (in milliseconds).
 * Never estimates — strictly searches verified AyahTiming ranges.
 */
export function findAyahAtTimeMs(
  timings: AyahTiming[],
  timeMs: number,
): {ayahNumber: number; timing: AyahTiming; ayahCurrentSec: number; ayahDurationSec: number; ayahPct: number} | null {
  if (!timings.length) return null;
  const clampedMs = Math.max(0, timeMs);

  let chosen: AyahTiming = timings[0];
  for (let i = 0; i < timings.length; i++) {
    const t = timings[i];
    if (clampedMs >= t.startMs && clampedMs < t.endMs) {
      chosen = t;
      break;
    }
    if (clampedMs >= t.endMs) {
      chosen = t;
    }
  }

  const durMs = Math.max(1, chosen.durationMs || chosen.endMs - chosen.startMs);
  const curMs = Math.max(0, Math.min(durMs, clampedMs - chosen.startMs));
  return {
    ayahNumber: chosen.ayahNumber,
    timing: chosen,
    ayahCurrentSec: curMs / 1000,
    ayahDurationSec: durMs / 1000,
    ayahPct: Math.min(100, Math.max(0, (curMs / durMs) * 100)),
  };
}

async function findAnyCachedSurah(surahNumber: number): Promise<LoadedSurah | null> {
  const translationIds = QURAN_TRANSLATIONS.map((t) => t.id);
  for (const version of ['surah_v2', 'surah_v1']) {
    for (const fallbackRec of QURAN_RECITERS) {
      for (const fallbackTr of translationIds) {
        const alt = await getQuranCache<LoadedSurah>(`${version}:${surahNumber}:${fallbackRec.id}:${fallbackTr}`);
        if (alt && alt.ayahs?.length > 0) {
          return {...alt, fromCache: true};
        }
      }
    }
  }
  return null;
}

export function surahCacheKey(
  surahNumber: number,
  reciter: QuranReciterId,
  translation: QuranTranslationId,
): string {
  return `surah_v2:${surahNumber}:${reciter}:${translation}`;
}

export async function fetchSurahVerified(
  surahNumber: number,
  reciter: QuranReciterId,
  translation: QuranTranslationId,
): Promise<LoadedSurah> {
  const cacheKey = surahCacheKey(surahNumber, reciter, translation);
  const cachedV2 = await getQuranCache<LoadedSurah>(cacheKey);
  if (cachedV2) {
    return {...cachedV2, fromCache: true};
  }

  // If offline, serve any previously cached version (v2 or legacy v1) cleanly
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const legacyExact = await getQuranCache<LoadedSurah>(`surah_v1:${surahNumber}:${reciter}:${translation}`);
    if (legacyExact) return {...legacyExact, fromCache: true};
    const anyAlt = await findAnyCachedSurah(surahNumber);
    if (anyAlt) return anyAlt;
    throw new Error('Bu sura oflayn xotirada topilmadi. Internetga ulanib yuklab oling.');
  }

  const editions = ['quran-uthmani', reciter, 'en.transliteration'];
  if (translation !== 'none') editions.push(translation);

  const directFullUrl = `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/${editions.join(',')}`;
  const directMinUrl = `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,${reciter}`;
  const candidateEndpoints: string[] = [];
  if (canUseSameOriginApi()) {
    candidateEndpoints.push(
      `/api/quran/surah/${surahNumber}?reciter=${encodeURIComponent(reciter)}&translation=${encodeURIComponent(translation)}`,
    );
  }
  candidateEndpoints.push(directFullUrl, directMinUrl);

  type SurahApiResponse = {
    code: number;
    data: Array<{
      number: number;
      name: string;
      englishName: string;
      englishNameTranslation: string;
      revelationType: string;
      numberOfAyahs: number;
      edition?: {identifier?: string};
      ayahs: Array<{
        number: number;
        numberInSurah: number;
        text: string;
        juz: number;
        page: number;
        audio?: string;
      }>;
    }>;
  };

  let json: SurahApiResponse | null = null;
  for (const endpoint of candidateEndpoints) {
    try {
      const res = await fetchWithTimeout(endpoint, 12_000);
      if (!res.ok) continue;
      const parsed = (await res.json()) as SurahApiResponse;
      if (parsed && parsed.code === 200 && Array.isArray(parsed.data) && parsed.data.length >= 2) {
        json = parsed;
        break;
      }
    } catch {
      // Try next fallback endpoint
    }
  }

  if (!json) {
    const legacyExact = await getQuranCache<LoadedSurah>(`surah_v1:${surahNumber}:${reciter}:${translation}`);
    if (legacyExact) return {...legacyExact, fromCache: true};
    const anyAlt = await findAnyCachedSurah(surahNumber);
    if (anyAlt) return anyAlt;
    throw new Error('Quron maʼlumotlarini yuklab boʻlmadi. Internet aloqasini tekshiring.');
  }

  const arData = json.data.find((d) => d.edition?.identifier === 'quran-uthmani') ?? json.data[0];
  const audioData = json.data.find((d) => d.edition?.identifier === reciter) ?? json.data[1];
  const translitData = json.data.find((d) => d.edition?.identifier === 'en.transliteration');
  const trData =
    translation !== 'none'
      ? json.data.find((d) => d.edition?.identifier === translation) ?? json.data[3]
      : undefined;

  const ayahs: LoadedAyah[] = arData.ayahs.map((a, idx) => ({
    globalNumber: a.number,
    numberInSurah: a.numberInSurah,
    // Keep original Arabic Uthmani text strictly untouched (strip only leading BOM if any)
    textAr: a.text.replace(/^\uFEFF/, ''),
    transliteration: translitData?.ayahs[idx]?.text,
    translation: trData?.ayahs[idx]?.text,
    juz: a.juz,
    page: a.page,
    audioUrl:
      audioData.ayahs[idx]?.audio ||
      getPerAyahCdnUrl(reciter, a.number),
  }));

  const loaded: LoadedSurah = {
    number: arData.number,
    nameAr: arData.name,
    nameEn: arData.englishName,
    translationEn: arData.englishNameTranslation,
    revelationType: arData.revelationType === 'Meccan' ? 'Meccan' : 'Medinan',
    ayahCount: arData.numberOfAyahs,
    reciter,
    translationEdition: translation,
    ayahs,
    fromCache: false,
  };

  await saveQuranCache(cacheKey, loaded);
  return loaded;
}

/**
 * Fetches verified millisecond-level Ayah timestamps matching the exact chapter MP3
 * from Quran.com API v4 (`chapter_recitations`), cached permanently in IndexedDB.
 * Returns null if the selected reciter has no verified chapter timing metadata or if
 * the server is unreachable and no offline timing cache exists. Never invents timings.
 */
export async function fetchSurahTimingMetadata(
  surahNumber: number,
  reciter: QuranReciterId,
  expectedAyahCount?: number,
): Promise<SurahTimingMetadata | null> {
  const meta = getReciterMeta(reciter);
  if (!meta.quranComReciterId) return null;

  const cacheKey = `timing_v1:${surahNumber}:${reciter}`;
  const cached = await getQuranCache<SurahTimingMetadata>(cacheKey);
  if (cached && cached.timings.length > 0) {
    if (!expectedAyahCount || cached.timings.length === expectedAyahCount) {
      return cached;
    }
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return null;
  }

  try {
    // Quran.com API v4 omits the `timestamps` array entirely unless `segments=true` is passed.
    // We only consume verified Ayah-level `timestamp_from`/`timestamp_to` (ignoring word segments).
    // Prefer same-origin proxy on web to prevent CORS/network flakiness, with direct fallback.
    const directUrl = `https://api.quran.com/api/v4/chapter_recitations/${meta.quranComReciterId}/${surahNumber}?segments=true`;
    let res: Response | null = null;
    if (canUseSameOriginApi()) {
      try {
        const proxyRes = await fetchWithTimeout(`/api/quran/timings/${encodeURIComponent(reciter)}/${surahNumber}`, 10_000);
        if (proxyRes.ok) {
          res = proxyRes;
        }
      } catch {
        // Fall through to direct Quran.com API
      }
    }
    if (!res) {
      res = await fetchWithTimeout(directUrl, 10_000);
    }
    if (!res.ok) return null;

    const json = (await res.json()) as {
      audio_file?: {
        chapter_id: number;
        file_size?: number;
        audio_url?: string;
        timestamps?: Array<{
          verse_key?: string;
          timestamp_from?: number;
          timestamp_to?: number;
        }>;
      };
    };

    const af = json.audio_file;
    if (!af || !af.audio_url || !Array.isArray(af.timestamps) || af.timestamps.length === 0) {
      return null;
    }

    const parsed: AyahTiming[] = [];
    for (const raw of af.timestamps) {
      if (
        typeof raw.verse_key !== 'string' ||
        typeof raw.timestamp_from !== 'number' ||
        typeof raw.timestamp_to !== 'number'
      ) {
        return null;
      }
      const parts = raw.verse_key.split(':');
      const ayahNum = Number(parts[1]);
      if (!Number.isInteger(ayahNum) || ayahNum < 1) return null;
      const startMs = Math.max(0, Math.round(raw.timestamp_from));
      const endMs = Math.max(startMs, Math.round(raw.timestamp_to));
      parsed.push({
        ayahNumber: ayahNum,
        verseKey: raw.verse_key,
        startMs,
        endMs,
        // Compute duration safely from start/end (Quran.com returns negative duration for some reciters)
        durationMs: Math.max(0, endMs - startMs),
      });
    }

    parsed.sort((a, b) => a.ayahNumber - b.ayahNumber);

    // Validate completeness and monotonicity before trusting timing metadata
    if (expectedAyahCount && parsed.length !== expectedAyahCount) return null;
    for (let i = 1; i < parsed.length; i++) {
      if (parsed[i].startMs < parsed[i - 1].startMs) return null;
    }

    const totalDurationMs = parsed[parsed.length - 1]?.endMs ?? 0;
    if (totalDurationMs <= 0) return null;

    const timingMeta: SurahTimingMetadata = {
      surahNumber,
      reciter,
      quranComReciterId: meta.quranComReciterId,
      source: 'quran_com_v4',
      chapterAudioUrl: normalizeRemoteUrl(af.audio_url),
      // Do NOT trust Quran.com `file_size` for integrity checks: live CDN testing showed
      // Alafasy (839808 vs 793327), Abdul Basit (1132672 vs 1003773), and Husary (371.65 KB).
      // Actual HTTP Content-Length / Content-Range is authoritative.
      reportedFileSizeBytes: 0,
      totalDurationMs,
      timings: parsed,
      fetchedAt: new Date().toISOString(),
    };

    await saveQuranCache(cacheKey, timingMeta);
    return timingMeta;
  } catch (err) {
    console.warn('[QuranClient] Timing metadata fetch failed:', err);
    return null;
  }
}

/**
 * Resolves chapter MP3 source, preferring verified offline IndexedDB blob.
 */
export interface ResolvedQuranAudioSource {
  src: string;
  isObjectUrl: boolean;
  isOffline: boolean;
}

/**
 * Resolves ordered chapter MP3 candidates:
 * 1. Verified offline IndexedDB blob
 * 2. Same-origin streaming proxy (`/api/quran/audio/:reciter/:surahNumber`)
 * 3. Direct Quran.com / QuranicAudio CDN URL
 */
export async function resolveSurahChapterAudioCandidates(
  reciter: QuranReciterId,
  surahNumber: number,
  timingMeta: SurahTimingMetadata | null,
): Promise<ResolvedQuranAudioSource[]> {
  const candidates: ResolvedQuranAudioSource[] = [];
  const key = quranChapterBlobKey(reciter, surahNumber);
  try {
    const stored = await getMediaBlob(key);
    if (stored && stored.sizeBytes > 0) {
      candidates.push({src: URL.createObjectURL(stored.blob), isObjectUrl: true, isOffline: true});
    }
  } catch {
    // Fallback to online sources
  }

  const sameOriginUrl = getSameOriginQuranAudioUrl(reciter, surahNumber, true);
  if (sameOriginUrl) {
    candidates.push({src: sameOriginUrl, isObjectUrl: false, isOffline: false});
  }

  const directUrl = timingMeta?.chapterAudioUrl || getChapterAudioFallbackUrl(reciter, surahNumber);
  if (directUrl && !candidates.some((c) => c.src === directUrl)) {
    candidates.push({src: normalizeRemoteUrl(directUrl), isObjectUrl: false, isOffline: false});
  }

  return candidates;
}

/**
 * Resolves primary chapter MP3 source, preferring verified offline IndexedDB blob,
 * then same-origin proxy on web, then direct CDN URL.
 */
export async function resolveSurahChapterAudioSource(
  reciter: QuranReciterId,
  surahNumber: number,
  timingMeta: SurahTimingMetadata | null,
): Promise<ResolvedQuranAudioSource | null> {
  const candidates = await resolveSurahChapterAudioCandidates(reciter, surahNumber, timingMeta);
  return candidates[0] ?? null;
}

/**
 * Resolves ordered per-ayah audio candidates:
 * 1. Verified offline IndexedDB blob
 * 2. Same-origin streaming proxy (`/api/quran/ayah/:reciter/:globalNumber`)
 * 3. Direct CDN URL (`ayah.audioUrl` / verified per-reciter CDN URL)
 */
export async function resolveAyahAudioCandidates(
  reciter: QuranReciterId,
  surahNumber: number,
  ayah: Pick<LoadedAyah, 'numberInSurah' | 'globalNumber' | 'audioUrl'>,
): Promise<ResolvedQuranAudioSource[]> {
  const candidates: ResolvedQuranAudioSource[] = [];
  const key = quranAudioBlobKey(reciter, surahNumber, ayah.numberInSurah);
  try {
    const stored = await getMediaBlob(key);
    if (stored && stored.sizeBytes > 0) {
      candidates.push({src: URL.createObjectURL(stored.blob), isObjectUrl: true, isOffline: true});
    }
  } catch {
    // Fallback to online stream
  }

  const sameOriginUrl = getSameOriginQuranAyahUrl(reciter, ayah.globalNumber);
  if (sameOriginUrl) {
    candidates.push({src: sameOriginUrl, isObjectUrl: false, isOffline: false});
  }

  const directCdn = ayah.audioUrl || getPerAyahCdnUrl(reciter, ayah.globalNumber);
  if (directCdn && !candidates.some((c) => c.src === directCdn)) {
    candidates.push({src: normalizeRemoteUrl(directCdn), isObjectUrl: false, isOffline: false});
  }

  return candidates;
}

/**
 * Resolves per-ayah audio URL, preferring offline cached IndexedDB blob when available.
 */
export async function resolveAyahAudioSource(
  reciter: QuranReciterId,
  surahNumber: number,
  ayah: LoadedAyah,
): Promise<ResolvedQuranAudioSource> {
  const candidates = await resolveAyahAudioCandidates(reciter, surahNumber, ayah);
  return candidates[0] ?? {src: getPerAyahCdnUrl(reciter, ayah.globalNumber), isObjectUrl: false, isOffline: false};
}

/**
 * Legacy helper kept compatible for direct callers — delegates to per-ayah blob storage.
 */
export async function downloadSurahOffline(
  surah: LoadedSurah,
  onProgress: (done: number, total: number) => void,
  signal: AbortSignal,
): Promise<number> {
  let saved = 0;
  for (let i = 0; i < surah.ayahs.length; i++) {
    if (signal.aborted) break;
    const ayah = surah.ayahs[i];
    const key = quranAudioBlobKey(surah.reciter, surah.number, ayah.numberInSurah);
    const existing = await getMediaBlob(key);
    if (!existing) {
      const res = await fetch(ayah.audioUrl, {signal});
      if (!res.ok) throw new Error(`${ayah.numberInSurah}-oyat audiosini yuklab boʻlmadi.`);
      const blob = await res.blob();
      const valid = await verifyMp3Blob(blob);
      if (!valid) throw new Error(`${ayah.numberInSurah}-oyat audio fayli shikastlangan.`);
      await saveMediaBlob({
        id: key,
        kind: 'quran_audio',
        name: `${surah.number}:${ayah.numberInSurah}.mp3`,
        mimeType: blob.type || 'audio/mpeg',
        sizeBytes: blob.size,
        blob,
        savedAt: new Date().toISOString(),
      });
    }
    saved++;
    onProgress(saved, surah.ayahs.length);
  }
  return saved;
}

export async function removeOfflineSurahAudio(reciter: QuranReciterId, surahNumber: number): Promise<void> {
  await deleteMediaBlob(quranChapterBlobKey(reciter, surahNumber)).catch(() => {});
  await deleteMediaBlobsByPrefix(`quran:${reciter}:${surahNumber}:`).catch(() => {});
  await clearQuranDownloadChunks(quranDownloadId(reciter, surahNumber)).catch(() => {});
}
