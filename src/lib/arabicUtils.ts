import {
  ArabicAcademyState,
  ArabicLevel,
  ArabicSkill,
  ArabicVocabCardMeta,
  AppDataState,
} from '../types';
import {
  ARABIC_LEVELS,
  ARABIC_PLACEMENT_TEST,
  READING_RULE_LESSONS,
} from '../data/arabicAcademyData';
import {dateOffsetISO, todayISO} from './utils';

export function findArabicVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;
  return (
    voices.find((v) => v.lang.toLowerCase() === 'ar-sa') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('ar')) ||
    null
  );
}

export function speakArabicIfAvailable(text: string, rate: number = 0.9): boolean {
  const voice = findArabicVoice();
  if (!voice || typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.voice = voice;
    utter.lang = voice.lang;
    utter.rate = Math.max(0.6, Math.min(1.4, rate));
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export function stopArabicSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function computeNextArabicReview(
  prev: ArabicVocabCardMeta | undefined,
  quality: 'again' | 'good' | 'easy',
  fallbackLevel: ArabicLevel = 'A1',
  fallbackTopic: string = 'Umumiy',
): ArabicVocabCardMeta {
  const today = todayISO();
  const base: ArabicVocabCardMeta = prev ?? {
    level: fallbackLevel,
    topic: fallbackTopic,
    box: 1,
    ease: 2.5,
    intervalDays: 0,
    nextReviewDate: today,
    reviews: 0,
    correct: 0,
    lapses: 0,
  };

  if (quality === 'again') {
    return {
      ...base,
      box: 1,
      intervalDays: 1,
      ease: Math.max(1.3, Number((base.ease - 0.2).toFixed(2))),
      nextReviewDate: dateOffsetISO(1, today),
      reviews: base.reviews + 1,
      lapses: base.lapses + 1,
      mastered: false,
    };
  }

  const nextBox = Math.min(5, base.box + (quality === 'easy' ? 2 : 1));
  const nextEase = quality === 'easy' ? Math.min(3.0, Number((base.ease + 0.1).toFixed(2))) : base.ease;
  const intervalMap: Record<number, number> = {1: 1, 2: 3, 3: 7, 4: 14, 5: 30};
  const nextInterval = quality === 'easy' ? Math.max(intervalMap[nextBox], base.intervalDays + 4) : intervalMap[nextBox];

  return {
    ...base,
    box: nextBox,
    ease: nextEase,
    intervalDays: nextInterval,
    nextReviewDate: dateOffsetISO(nextInterval, today),
    reviews: base.reviews + 1,
    correct: base.correct + 1,
    mastered: nextBox >= 5,
  };
}

export function recommendLevelFromPlacement(correctCount: number, total: number): ArabicLevel {
  const pct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
  if (pct >= 92) return 'C1';
  if (pct >= 80) return 'B2';
  if (pct >= 62) return 'B1';
  if (pct >= 40) return 'A2';
  return 'A1';
}

export function evaluatePlacementAnswers(answers: Record<string, number>) {
  let score = 0;
  for (const q of ARABIC_PLACEMENT_TEST) {
    if (answers[q.id] === q.correctIdx) score += 1;
  }
  const total = ARABIC_PLACEMENT_TEST.length;
  const pct = Math.round((score / Math.max(1, total)) * 100);
  return {
    score,
    total,
    pct,
    recommendedLevel: recommendLevelFromPlacement(score, total),
  };
}

export function recordArabicStudy(
  prev: AppDataState,
  skill: ArabicSkill,
  minutes: number,
  xpGain: number,
  exerciseDelta: {correct: number; total: number} = {correct: 0, total: 0},
): AppDataState {
  const today = todayISO();
  const ar = prev.arabicAcademy;
  const prevDay = ar.dailyActivity[today] ?? {minutes: 0, xp: 0, exercises: 0};
  const nextStreak =
    ar.lastStudyDate === today
      ? Math.max(1, ar.streakDays)
      : ar.lastStudyDate === dateOffsetISO(-1, today)
      ? ar.streakDays + 1
      : 1; // Gentle reset without shaming or deducting XP

  const curSkill = ar.skillStats[skill];
  const nextCorrect = curSkill.correct + exerciseDelta.correct;
  const nextTotal = curSkill.total + exerciseDelta.total;

  // Earn achievements cleanly
  const ach = new Set(ar.achievements);
  if (prev.arabicLearnedLetters.length >= 1) ach.add('ach-first-letter');
  if (prev.arabicLearnedLetters.length >= 28) ach.add('ach-alphabet-master');
  if (ar.completedRuleIds.length >= 5) ach.add('ach-rules-5');
  if (prev.arabicVocab.length >= 20) ach.add('ach-vocab-20');
  if (ar.completedGrammarIds.length >= 5) ach.add('ach-grammar-5');
  if (ar.completedReadingIds.length >= 2) ach.add('ach-reader');
  if (ar.writingSubmissions.length >= 1) ach.add('ach-writer');

  return {
    ...prev,
    arabicAcademy: {
      ...ar,
      xp: ar.xp + xpGain,
      streakDays: nextStreak,
      lastStudyDate: today,
      totalStudyMin: ar.totalStudyMin + minutes,
      dailyActivity: {
        ...ar.dailyActivity,
        [today]: {
          minutes: prevDay.minutes + minutes,
          xp: prevDay.xp + xpGain,
          exercises: prevDay.exercises + exerciseDelta.total,
        },
      },
      achievements: Array.from(ach),
      skillStats: {
        ...ar.skillStats,
        [skill]: {
          ...curSkill,
          sessions: curSkill.sessions + 1,
          minutes: curSkill.minutes + minutes,
          correct: nextCorrect,
          total: nextTotal,
          xp: curSkill.xp + xpGain,
        },
      },
    },
  };
}

export function isCertificateEligible(ar: ArabicAcademyState, level: ArabicLevel): boolean {
  // Require actually passing a level_exam assessment at >= 75% for this level
  return ar.assessmentResults.some(
    (r) => r.kind === 'level_exam' && r.level === level && r.passed && r.pct >= 75,
  );
}

export function isRuleUnlocked(ar: ArabicAcademyState, ruleId: string): boolean {
  const idx = READING_RULE_LESSONS.findIndex((r) => r.id === ruleId);
  if (idx <= 0) return true;
  const prevId = READING_RULE_LESSONS[idx - 1].id;
  return ar.completedRuleIds.includes(prevId);
}

export function estimateRoadmapNote(
  current: ArabicLevel,
  target: ArabicLevel,
  dailyMin: number,
  lang: 'uz' | 'en',
): string {
  const ci = ARABIC_LEVELS.indexOf(current);
  const ti = ARABIC_LEVELS.indexOf(target);
  if (ti <= ci) {
    return lang === 'uz'
      ? 'Tanlangan maqsad joriy darajangizga teng yoki undan past. Mustahkamlash va koʻnikmalarni tekislash tavsiya etiladi.'
      : 'Your target matches or is below your current level. Focus on consolidation and balancing individual skills.';
  }
  const steps = ti - ci;
  const minHours = steps * 140;
  const maxHours = steps * 260;
  const safeDaily = Math.max(10, dailyMin);
  const minMonths = Math.max(2, Math.round((minHours * 60) / safeDaily / 30));
  const maxMonths = Math.max(minMonths + 2, Math.round((maxHours * 60) / safeDaily / 30));

  if (target === 'C1' || target === 'C2') {
    return lang === 'uz'
      ? `Taxminiy orientir: ${minHours}–${maxHours}+ soat amaliyot (~${minMonths}–${maxMonths}+ oy). C1/C2 darajalari qatʼiy muddat bilan kafolatlanmaydi — muntazam mutolaa, tinglash, yozish va jonli amaliyot talab etiladi.`
      : `Realistic range: ${minHours}–${maxHours}+ guided hours (~${minMonths}–${maxMonths}+ months). C1/C2 cannot be guaranteed in a fixed timeframe; sustained reading, listening, writing, and live feedback are essential.`;
  }
  return lang === 'uz'
    ? `Taxminiy orientir (kuniga ${safeDaily} daq): ${minHours}–${maxHours} soat (~${minMonths}–${maxMonths} oy). Haqiqiy tezlik individual surʼat va muntazamlikka bogʻliq.`
    : `Estimated range (${safeDaily} min/day): ${minHours}–${maxHours} hours (~${minMonths}–${maxMonths} months), depending on consistency and prior exposure.`;
}

export function countArabicWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}
