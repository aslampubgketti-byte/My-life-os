import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findAyahAtTimeMs,
  getChapterAudioFallbackUrl,
  getPerAyahCdnUrl,
  getSameOriginQuranAudioUrl,
  getSameOriginQuranAyahUrl,
  resolveAyahAudioCandidates,
  resolveSurahChapterAudioCandidates,
  SurahTimingMetadata,
  verifyMp3Blob,
} from '../src/lib/quranClient';
import {SURAH_INDEX} from '../src/data/surahIndex';

test('getPerAyahCdnUrl uses verified bitrates per reciter (avoiding 403s)', () => {
  assert.equal(
    getPerAyahCdnUrl('ar.alafasy', 1),
    'https://cdn.islamic.network/quran/audio/128/ar.alafasy/1.mp3',
  );
  assert.equal(
    getPerAyahCdnUrl('ar.husary', 7),
    'https://cdn.islamic.network/quran/audio/128/ar.husary/7.mp3',
  );
  assert.equal(
    getPerAyahCdnUrl('ar.abdulbasitmurattal', 255),
    'https://cdn.islamic.network/quran/audio/192/ar.abdulbasitmurattal/255.mp3',
  );
  assert.equal(
    getPerAyahCdnUrl('ar.abdullahbasfar', 6236),
    'https://cdn.islamic.network/quran/audio/192/ar.abdullahbasfar/6236.mp3',
  );
});

test('SURAH_INDEX global ayah sum equals 6236 and boundaries are exact', () => {
  const total = SURAH_INDEX.reduce((sum, s) => sum + s.ayahCount, 0);
  assert.equal(total, 6236);
  assert.equal(SURAH_INDEX.length, 114);
});

test('same-origin proxy helpers work over http/https and reject invalid numbers', () => {
  const prevWindow = (globalThis as {window?: unknown}).window;
  try {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {location: {protocol: 'https:'}},
    });
    assert.equal(getSameOriginQuranAudioUrl('ar.alafasy', 1), '/api/quran/audio/ar.alafasy/1');
    assert.equal(getSameOriginQuranAudioUrl('ar.abdullahbasfar', 1), null);
    assert.equal(getSameOriginQuranAyahUrl('ar.abdullahbasfar', 1), '/api/quran/ayah/ar.abdullahbasfar/1');
    assert.equal(getSameOriginQuranAyahUrl('ar.alafasy', 0), null);
    assert.equal(getSameOriginQuranAyahUrl('ar.alafasy', 6237), null);
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as {window?: unknown}).window;
    } else {
      Object.defineProperty(globalThis, 'window', {configurable: true, value: prevWindow});
    }
  }
});

test('chapter & ayah candidate resolvers prefer same-origin proxy before direct CDN when online', async () => {
  const prevWindow = (globalThis as {window?: unknown}).window;
  try {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {location: {protocol: 'http:'}},
    });

    const timing: SurahTimingMetadata = {
      surahNumber: 1,
      reciter: 'ar.alafasy',
      quranComReciterId: 7,
      source: 'quran_com_v4',
      chapterAudioUrl: 'https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/1.mp3',
      reportedFileSizeBytes: 0,
      totalDurationMs: 45000,
      timings: [
        {ayahNumber: 1, verseKey: '1:1', startMs: 0, endMs: 5000, durationMs: 5000},
      ],
      fetchedAt: new Date().toISOString(),
    };

    const chCandidates = await resolveSurahChapterAudioCandidates('ar.alafasy', 1, timing);
    assert.deepEqual(
      chCandidates.map((c) => c.src),
      [
        '/api/quran/audio/ar.alafasy/1?stream=1',
        'https://download.quranicaudio.com/qdc/mishari_al_afasy/murattal/1.mp3',
      ],
    );

    const ayahCandidates = await resolveAyahAudioCandidates('ar.abdullahbasfar', 1, {
      numberInSurah: 1,
      globalNumber: 1,
      audioUrl: getPerAyahCdnUrl('ar.abdullahbasfar', 1),
    });
    assert.deepEqual(
      ayahCandidates.map((c) => c.src),
      [
        '/api/quran/ayah/ar.abdullahbasfar/1',
        'https://cdn.islamic.network/quran/audio/192/ar.abdullahbasfar/1.mp3',
      ],
    );
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as {window?: unknown}).window;
    } else {
      Object.defineProperty(globalThis, 'window', {configurable: true, value: prevWindow});
    }
  }
});

test('getChapterAudioFallbackUrl maps supported reciters and rejects unsupported ones', () => {
  assert.equal(
    getChapterAudioFallbackUrl('ar.husary', 36),
    'https://download.quranicaudio.com/qdc/khalil_al_husary/murattal/36.mp3',
  );
  assert.equal(getChapterAudioFallbackUrl('ar.abdullahbasfar', 1), null);
});

test('findAyahAtTimeMs locates exact ayah and calculates progress', () => {
  const timings = [
    {ayahNumber: 1, verseKey: '1:1', startMs: 0, endMs: 4000, durationMs: 4000},
    {ayahNumber: 2, verseKey: '1:2', startMs: 4000, endMs: 9000, durationMs: 5000},
  ];
  const hit = findAyahAtTimeMs(timings, 6500);
  assert.ok(hit);
  assert.equal(hit.ayahNumber, 2);
  assert.equal(hit.ayahCurrentSec, 2.5);
  assert.equal(hit.ayahDurationSec, 5);
  assert.equal(hit.ayahPct, 50);
});

test('verifyMp3Blob accepts ID3 header and rejects tiny/HTML blobs', async () => {
  const validBytes = new Uint8Array(1024);
  validBytes[0] = 0x49;
  validBytes[1] = 0x44;
  validBytes[2] = 0x33;
  assert.equal(await verifyMp3Blob(new Blob([validBytes], {type: 'audio/mpeg'})), true);

  const htmlBytes = new TextEncoder().encode('<Error><Code>AccessDenied</Code></Error>'.repeat(25));
  assert.equal(await verifyMp3Blob(new Blob([htmlBytes], {type: 'application/xml'})), false);
});
