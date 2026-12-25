import {QuranReciterId, QuranTranslationId} from '../types';
import {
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
}

export const QURAN_RECITERS: QuranReciterMeta[] = [
  {id: 'ar.alafasy', name: 'Mishary Rashid Alafasy', nameAr: 'مشاري راشد العفاسي', sourceLabel: 'Islamic Network CDN'},
  {id: 'ar.husary', name: 'Mahmoud Khalil Al-Husary', nameAr: 'محمود خليل الحصري', sourceLabel: 'Islamic Network CDN'},
  {id: 'ar.abdulbasitmurattal', name: 'Abdul Basit (Murattal)', nameAr: 'عبد الباسط عبد الصمد', sourceLabel: 'Islamic Network CDN'},
  {id: 'ar.abdullahbasfar', name: 'Abdullah Basfar', nameAr: 'عبد الله بصفر', sourceLabel: 'Islamic Network CDN'},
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

function quranAudioBlobKey(reciter: QuranReciterId, surahNumber: number, ayahInSurah: number): string {
  return `quran:${reciter}:${surahNumber}:${ayahInSurah}`;
}

export async function fetchSurahVerified(
  surahNumber: number,
  reciter: QuranReciterId,
  translation: QuranTranslationId,
): Promise<LoadedSurah> {
  const cacheKey = `surah_v1:${surahNumber}:${reciter}:${translation}`;
  const cached = await getQuranCache<LoadedSurah>(cacheKey);

  // If offline or already cached, serve verified cache immediately
  if (cached && typeof navigator !== 'undefined' && !navigator.onLine) {
    return {...cached, fromCache: true};
  }
  if (cached) {
    return {...cached, fromCache: true};
  }

  const editions = ['quran-uthmani', reciter];
  if (translation !== 'none') editions.push(translation);

  const url = `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/${editions.join(',')}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error('Quron maʼlumotlarini yuklab boʻlmadi. Internet aloqasini tekshiring.');
  }
  const json = (await res.json()) as {
    code: number;
    data: Array<{
      number: number;
      name: string;
      englishName: string;
      englishNameTranslation: string;
      revelationType: string;
      numberOfAyahs: number;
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

  if (json.code !== 200 || !Array.isArray(json.data) || json.data.length < 2) {
    throw new Error('Tasdiqlangan Quron manbasidan notoʻgʻri javob keldi.');
  }

  const arData = json.data[0];
  const audioData = json.data[1];
  const trData = translation !== 'none' ? json.data[2] : undefined;

  const ayahs: LoadedAyah[] = arData.ayahs.map((a, idx) => ({
    globalNumber: a.number,
    numberInSurah: a.numberInSurah,
    // Keep original Arabic Uthmani text strictly untouched (strip only leading BOM if any)
    textAr: a.text.replace(/^\uFEFF/, ''),
    translation: trData?.ayahs[idx]?.text,
    juz: a.juz,
    page: a.page,
    audioUrl:
      audioData.ayahs[idx]?.audio ||
      `https://cdn.islamic.network/quran/audio/128/${reciter}/${a.number}.mp3`,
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
 * Resolves ayah audio URL, preferring offline cached IndexedDB blob when available.
 */
export async function resolveAyahAudioSource(
  reciter: QuranReciterId,
  surahNumber: number,
  ayah: LoadedAyah,
): Promise<{src: string; isObjectUrl: boolean; isOffline: boolean}> {
  const key = quranAudioBlobKey(reciter, surahNumber, ayah.numberInSurah);
  try {
    const stored = await getMediaBlob(key);
    if (stored) {
      return {src: URL.createObjectURL(stored.blob), isObjectUrl: true, isOffline: true};
    }
  } catch {
    // Fallback to online stream
  }
  return {src: ayah.audioUrl, isObjectUrl: false, isOffline: false};
}

/**
 * Downloads all ayah MP3 files of a surah into IndexedDB for offline playback.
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
  await deleteMediaBlobsByPrefix(`quran:${reciter}:${surahNumber}:`);
}
