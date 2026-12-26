/**
 * Centralized client-side visual asset registry and offline-first image caching helper.
 *
 * IMPORTANT: Never import this module from `server.ts` or any server-side file,
 * because Vite ES-imports the bundled raster images for offline PWA precaching.
 */

import heroDashboardCalm from '../assets/images/hero_dashboard_calm_1798277561864.jpg';
import heroFitnessStudio from '../assets/images/hero_fitness_studio_1798277562142.jpg';
import heroLibraryReading from '../assets/images/hero_library_reading_1798277563214.jpg';
import heroMosqueSerenity from '../assets/images/hero_mosque_serenity_1798277561900.jpg';
import heroGoalsHorizon from '../assets/images/hero_goals_horizon_1798277563481.jpg';
import heroArabicEducation from '../assets/images/hero_arabic_education_1798277564735.jpg';

export type VisualAssetKey =
  | 'dashboard'
  | 'fitness'
  | 'library'
  | 'mosque'
  | 'goals'
  | 'education';

export interface VisualAssetMeta {
  key: VisualAssetKey;
  src: string;
  altUz: string;
  altEn: string;
  objectPosition?: string;
}

export const VISUAL_ASSETS: Record<VisualAssetKey, VisualAssetMeta> = {
  dashboard: {
    key: 'dashboard',
    src: heroDashboardCalm,
    altUz: 'Sokin kunlik rejalashtirish ish stoli',
    altEn: 'Calm minimalist planning workspace',
    objectPosition: 'center 55%',
  },
  fitness: {
    key: 'fitness',
    src: heroFitnessStudio,
    altUz: 'Zamonaviy sport zali va mashgʻulot muhiti',
    altEn: 'Modern dark fitness studio environment',
    objectPosition: 'center 48%',
  },
  library: {
    key: 'library',
    src: heroLibraryReading,
    altUz: 'Sokin zamonaviy kutubxona va mutolaa stoli',
    altEn: 'Modern library and reading table',
    objectPosition: 'center 52%',
  },
  mosque: {
    key: 'mosque',
    src: heroMosqueSerenity,
    altUz: 'Tonggi sokin masjid hovlisi va suv aksi',
    altEn: 'Serene dawn mosque courtyard and reflecting pool',
    objectPosition: 'center 45%',
  },
  goals: {
    key: 'goals',
    src: heroGoalsHorizon,
    altUz: 'Tumanli togʻ tizmasi va ufq manzarasi',
    altEn: 'Misty alpine mountain ridge at dawn',
    objectPosition: 'center 42%',
  },
  education: {
    key: 'education',
    src: heroArabicEducation,
    altUz: 'Taʼlim, yozuv va geometrik naqsh soyasi',
    altEn: 'Minimalist study desk with Islamic lattice shadow',
    objectPosition: 'center 50%',
  },
};

export type GoalAreaKey = 'education' | 'fitness' | 'finance' | 'discipline' | 'personal';

export const GOAL_AREA_VISUALS: Record<
  GoalAreaKey,
  {asset: VisualAssetKey; scrimClass: string; badgeUz: string; badgeEn: string}
> = {
  education: {
    asset: 'education',
    scrimClass: 'from-[#080B0A]/90 via-[#080B0A]/65 to-[#064E3B]/35',
    badgeUz: 'Taʼlim',
    badgeEn: 'Education',
  },
  fitness: {
    asset: 'fitness',
    scrimClass: 'from-[#080B0A]/90 via-[#080B0A]/65 to-[#064E3B]/40',
    badgeUz: 'Jismoniy',
    badgeEn: 'Fitness',
  },
  finance: {
    asset: 'dashboard',
    scrimClass: 'from-[#080B0A]/92 via-[#101613]/72 to-[#064E3B]/35',
    badgeUz: 'Moliya',
    badgeEn: 'Finance',
  },
  discipline: {
    asset: 'goals',
    scrimClass: 'from-[#080B0A]/90 via-[#080B0A]/62 to-[#064E3B]/35',
    badgeUz: 'Intizom',
    badgeEn: 'Discipline',
  },
  personal: {
    asset: 'library',
    scrimClass: 'from-[#080B0A]/90 via-[#101613]/65 to-[#064E3B]/30',
    badgeUz: 'Shaxsiy',
    badgeEn: 'Personal',
  },
};

const IMAGE_CACHE_NAME = 'mylifeos-images-v1';
const CACHE_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const MEMORY_CACHE_LIMIT = 40;

interface MemoryEntry {
  url: string;
  objectUrl?: string;
  ts: number;
}

const memoryCache = new Map<string, MemoryEntry>();

function isBundledOrInline(src: string): boolean {
  return (
    src.startsWith('data:') ||
    src.startsWith('blob:') ||
    src.startsWith('/') ||
    src.startsWith('./')
  );
}

/**
 * Resolves a runtime/external image URL through the memory cache and browser Cache API.
 * Bundled ES-imported images and data URLs are returned immediately without extra copies.
 */
export async function getCachedImageUrl(rawUrl: string): Promise<string> {
  if (!rawUrl || isBundledOrInline(rawUrl)) return rawUrl;

  const existing = memoryCache.get(rawUrl);
  if (existing && Date.now() - existing.ts < CACHE_TTL_MS) {
    // Refresh LRU position
    memoryCache.delete(rawUrl);
    memoryCache.set(rawUrl, existing);
    return existing.url;
  }

  if (typeof window === 'undefined' || !('caches' in window)) {
    return rawUrl;
  }

  try {
    const cache = await caches.open(IMAGE_CACHE_NAME);
    const cached = await cache.match(rawUrl);

    if (cached) {
      const dateHeader = cached.headers.get('x-mlo-cached-at');
      const cachedAt = dateHeader ? Number(dateHeader) : 0;
      if (!cachedAt || Date.now() - cachedAt < CACHE_TTL_MS) {
        const blob = await cached.blob();
        const objectUrl = URL.createObjectURL(blob);
        setMemoryEntry(rawUrl, objectUrl, objectUrl);
        return objectUrl;
      }
      await cache.delete(rawUrl);
    }

    const res = await fetch(rawUrl, {mode: 'cors', credentials: 'omit'});
    if (!res.ok) return rawUrl;

    const blob = await res.blob();
    const headers = new Headers(res.headers);
    headers.set('x-mlo-cached-at', String(Date.now()));
    await cache.put(rawUrl, new Response(blob, {status: 200, headers}));

    const objectUrl = URL.createObjectURL(blob);
    setMemoryEntry(rawUrl, objectUrl, objectUrl);
    return objectUrl;
  } catch {
    return rawUrl;
  }
}

function setMemoryEntry(key: string, url: string, objectUrl?: string): void {
  if (memoryCache.size >= MEMORY_CACHE_LIMIT) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) {
      const oldest = memoryCache.get(oldestKey);
      if (oldest?.objectUrl) {
        URL.revokeObjectURL(oldest.objectUrl);
      }
      memoryCache.delete(oldestKey);
    }
  }
  memoryCache.set(key, {url, objectUrl, ts: Date.now()});
}

/**
 * Removes expired runtime cached images to keep device storage lean.
 */
export async function clearExpiredImageCache(): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    const cache = await caches.open(IMAGE_CACHE_NAME);
    const keys = await cache.keys();
    const now = Date.now();
    await Promise.all(
      keys.map(async (req) => {
        const res = await cache.match(req);
        const cachedAt = Number(res?.headers.get('x-mlo-cached-at') || 0);
        if (cachedAt > 0 && now - cachedAt > CACHE_TTL_MS) {
          await cache.delete(req);
        }
      }),
    );
  } catch {
    // Ignore cache cleanup errors on restricted webviews
  }
}

/**
 * Quietly warms the browser image decoder for core hero visuals when idle.
 */
export function prefetchVisualAssets(keys: VisualAssetKey[] = Object.keys(VISUAL_ASSETS) as VisualAssetKey[]): void {
  if (typeof window === 'undefined') return;
  const run = () => {
    keys.forEach((k) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = VISUAL_ASSETS[k].src;
    });
  };
  if ('requestIdleCallback' in window) {
    (window as Window & {requestIdleCallback: (cb: () => void) => number}).requestIdleCallback(run);
  } else {
    setTimeout(run, 600);
  }
}
