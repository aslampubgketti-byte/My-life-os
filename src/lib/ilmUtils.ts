import {
  AppDataState,
  IlmAcademyState,
  IlmAssessmentQuestionResult,
  IlmCategory,
  IlmCourse,
  IlmDifficulty,
  IlmExercise,
  IlmExerciseAttempt,
  IlmLesson,
  IlmSRSCard,
} from '../types';
import {dateOffsetISO, todayISO} from './utils';

export const ILM_CATEGORIES: {id: IlmCategory; uz: string; en: string}[] = [
  {id: 'languages', uz: 'Tillar', en: 'Languages'},
  {id: 'islamic_studies', uz: 'Islomiy ilmlar', en: 'Islamic Studies'},
  {id: 'mathematics', uz: 'Matematika', en: 'Mathematics'},
  {id: 'science', uz: 'Tabiiy fanlar', en: 'Science'},
  {id: 'history', uz: 'Tarix', en: 'History'},
  {id: 'geography', uz: 'Geografiya', en: 'Geography'},
  {id: 'technology', uz: 'Texnologiya', en: 'Technology'},
  {id: 'programming', uz: 'Dasturlash', en: 'Programming'},
  {id: 'general_knowledge', uz: 'Umumiy bilim', en: 'General Knowledge'},
  {id: 'personal_development', uz: 'Shaxsiy rivojlanish', en: 'Personal Development'},
  {id: 'other', uz: 'Boshqa fanlar', en: 'Other Subjects'},
];

export const ILM_DIFFICULTIES: {id: IlmDifficulty; uz: string; en: string}[] = [
  {id: 'beginner', uz: 'Boshlangʻich', en: 'Beginner'},
  {id: 'elementary', uz: 'Asosiy', en: 'Elementary'},
  {id: 'intermediate', uz: 'Oʻrta', en: 'Intermediate'},
  {id: 'upper_intermediate', uz: 'Yuqori oʻrta', en: 'Upper-Intermediate'},
  {id: 'advanced', uz: 'Ilgʻor', en: 'Advanced'},
];

export const ILM_ACHIEVEMENTS_META: {
  id: string;
  uz: string;
  en: string;
  descUz: string;
  descEn: string;
}[] = [
  {
    id: 'ilm-first-course',
    uz: 'Ilk kurs',
    en: 'First Course',
    descUz: 'Oʻzingizning birinchi kursingizni yaratdingiz.',
    descEn: 'Created your first personal course.',
  },
  {
    id: 'ilm-first-lesson',
    uz: 'Ilk dars',
    en: 'First Lesson',
    descUz: 'Kamida 1 ta darsni tugatdingiz.',
    descEn: 'Completed at least 1 lesson.',
  },
  {
    id: 'ilm-lessons-10',
    uz: 'Izchil talaba',
    en: 'Consistent Learner',
    descUz: '10 ta darsni yakunladingiz.',
    descEn: 'Completed 10 lessons.',
  },
  {
    id: 'ilm-exercise-20',
    uz: 'Mashq ustasi',
    en: 'Practice Builder',
    descUz: '20 ta interaktiv mashq ishladingiz.',
    descEn: 'Completed 20 interactive exercises.',
  },
  {
    id: 'ilm-exam-pass',
    uz: 'Sinovdan oʻtdi',
    en: 'Assessment Passed',
    descUz: 'Kamida 1 ta test yoki imtihondan muvaffaqiyatli oʻtdingiz.',
    descEn: 'Passed at least 1 assessment.',
  },
  {
    id: 'ilm-srs-10',
    uz: 'Xotira tizimi',
    en: 'Memory Builder',
    descUz: '10 ta takrorlash kartasini saqladingiz.',
    descEn: 'Saved 10 spaced-repetition cards.',
  },
  {
    id: 'ilm-streak-3',
    uz: '3 kunlik marom',
    en: '3-Day Rhythm',
    descUz: '3 kun ketma-ket ilm oldingiz.',
    descEn: 'Studied 3 days in a row.',
  },
];

export function isSafeExternalUrl(raw?: string): boolean {
  if (!raw || !raw.trim()) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getCourseLessons(course: IlmCourse): IlmLesson[] {
  const out: IlmLesson[] = [];
  for (const mod of course.modules) {
    for (const unit of mod.units) {
      const sorted = [...unit.lessons].sort((a, b) => a.order - b.order);
      out.push(...sorted);
    }
  }
  return out;
}

export function computeCourseProgress(course: IlmCourse, completedLessonIds: string[]): {
  completed: number;
  total: number;
  pct: number;
} {
  const lessons = getCourseLessons(course);
  const total = lessons.length;
  if (total === 0) return {completed: 0, total: 0, pct: 0};
  const set = new Set(completedLessonIds);
  const completed = lessons.filter((l) => set.has(l.id)).length;
  return {
    completed,
    total,
    pct: Math.round((completed / total) * 100),
  };
}

export function computeIlmLevel(xp: number): {
  level: number;
  currentXp: number;
  nextLevelXp: number;
  pct: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const perLevel = 250;
  const level = Math.floor(safeXp / perLevel) + 1;
  const currentXp = safeXp % perLevel;
  return {
    level,
    currentXp,
    nextLevelXp: perLevel,
    pct: Math.round((currentXp / perLevel) * 100),
  };
}

export function normalizeTextForMatch(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[.,;:!?'"“”‘’ʻ`’]+/g, '');
}

export function validateIlmExerciseAnswer(
  exercise: IlmExercise,
  userAnswer: string,
): {validatable: boolean; correct: boolean; reason?: string} {
  if (exercise.type === 'flashcard') {
    return {
      validatable: true,
      correct: userAnswer === 'known' || userAnswer === 'good' || userAnswer === 'easy',
    };
  }

  const key = (exercise.correctAnswer || '').trim();
  if (!key) {
    return {
      validatable: false,
      correct: false,
      reason: 'Bu mashq uchun toʻgʻri javob kaliti kiritilmagan (natija soxta hisoblanmaydi).',
    };
  }

  if (exercise.type === 'matching') {
    if (!exercise.pairs || exercise.pairs.length === 0) {
      return {validatable: false, correct: false, reason: 'Juftlash juftlari mavjud emas.'};
    }
    try {
      const parsed = JSON.parse(userAnswer) as Record<string, string>;
      const allOk = exercise.pairs.every(
        (p) => normalizeTextForMatch(parsed[p.left] || '') === normalizeTextForMatch(p.right),
      );
      return {validatable: true, correct: allOk};
    } catch {
      return {validatable: true, correct: false};
    }
  }

  const normUser = normalizeTextForMatch(userAnswer);
  if (!normUser) {
    return {validatable: true, correct: false};
  }

  if (normUser === normalizeTextForMatch(key)) {
    return {validatable: true, correct: true};
  }

  if (exercise.acceptableAnswers && exercise.acceptableAnswers.length > 0) {
    const matchedAlt = exercise.acceptableAnswers.some(
      (alt) => normalizeTextForMatch(alt) === normUser,
    );
    if (matchedAlt) return {validatable: true, correct: true};
  }

  return {validatable: true, correct: false};
}

export function scoreIlmAssessment(
  exercises: IlmExercise[],
  answers: Record<string, string>,
  passPct: number = 75,
): {
  score: number;
  total: number;
  pct: number;
  passed: boolean;
  details: IlmAssessmentQuestionResult[];
  skippedWithoutKey: number;
} {
  let score = 0;
  let total = 0;
  let skippedWithoutKey = 0;
  const details: IlmAssessmentQuestionResult[] = [];

  for (const ex of exercises) {
    const ans = answers[ex.id] ?? '';
    const check = validateIlmExerciseAnswer(ex, ans);
    if (!check.validatable) {
      skippedWithoutKey += 1;
      continue;
    }
    total += 1;
    if (check.correct) score += 1;
    details.push({
      exerciseId: ex.id,
      prompt: ex.prompt,
      userAnswer: ans,
      correctAnswer: ex.correctAnswer,
      correct: check.correct,
      explanation: ex.explanation,
    });
  }

  const pct = total > 0 ? Math.round((score / total) * 100) : 0;
  return {
    score,
    total,
    pct,
    passed: total > 0 && pct >= passPct,
    details,
    skippedWithoutKey,
  };
}

export function computeNextIlmReview(
  card: IlmSRSCard,
  quality: 'again' | 'hard' | 'good' | 'easy',
  today: string = todayISO(),
): IlmSRSCard {
  if (quality === 'again') {
    return {
      ...card,
      box: 1,
      intervalDays: 1,
      ease: Math.max(1.3, Number((card.ease - 0.2).toFixed(2))),
      nextReviewDate: dateOffsetISO(1, today),
      reviews: card.reviews + 1,
      lapses: card.lapses + 1,
    };
  }

  if (quality === 'hard') {
    const nextInterval = Math.max(1, Math.round((card.intervalDays || 1) * 1.2));
    return {
      ...card,
      box: Math.max(1, card.box),
      intervalDays: nextInterval,
      ease: Math.max(1.3, Number((card.ease - 0.12).toFixed(2))),
      nextReviewDate: dateOffsetISO(nextInterval, today),
      reviews: card.reviews + 1,
      correct: card.correct + 1,
    };
  }

  const nextBox = Math.min(5, card.box + (quality === 'easy' ? 2 : 1));
  const nextEase =
    quality === 'easy'
      ? Math.min(3.0, Number((card.ease + 0.12).toFixed(2)))
      : card.ease;
  const baseInterval =
    card.intervalDays <= 0
      ? quality === 'easy'
        ? 4
        : 1
      : card.intervalDays === 1
      ? quality === 'easy'
        ? 6
        : 3
      : Math.round(card.intervalDays * nextEase * (quality === 'easy' ? 1.2 : 1));
  const nextInterval = Math.max(1, Math.min(180, baseInterval));

  return {
    ...card,
    box: nextBox,
    ease: nextEase,
    intervalDays: nextInterval,
    nextReviewDate: dateOffsetISO(nextInterval, today),
    reviews: card.reviews + 1,
    correct: card.correct + 1,
  };
}

export function getIlmWeakTopics(attempts: IlmExerciseAttempt[]): {
  topic: string;
  category: IlmCategory;
  total: number;
  correct: number;
  pct: number;
}[] {
  const map = new Map<string, {topic: string; category: IlmCategory; total: number; correct: number}>();
  for (const a of attempts) {
    const key = `${a.category}::${a.topic}`;
    const cur = map.get(key) ?? {topic: a.topic, category: a.category, total: 0, correct: 0};
    cur.total += 1;
    if (a.correct) cur.correct += 1;
    map.set(key, cur);
  }
  return Array.from(map.values())
    .map((v) => ({
      ...v,
      pct: Math.round((v.correct / Math.max(1, v.total)) * 100),
    }))
    .sort((a, b) => a.pct - b.pct || b.total - a.total);
}

export function evaluateIlmAchievements(ilm: IlmAcademyState): string[] {
  const ach = new Set(ilm.achievements);
  if (ilm.courses.some((c) => c.isUserCreated)) ach.add('ilm-first-course');
  if (ilm.completedLessonIds.length >= 1) ach.add('ilm-first-lesson');
  if (ilm.completedLessonIds.length >= 10) ach.add('ilm-lessons-10');
  if (ilm.exerciseAttempts.length >= 20) ach.add('ilm-exercise-20');
  if (ilm.assessmentResults.some((r) => r.passed)) ach.add('ilm-exam-pass');
  if (ilm.srsCards.length >= 10) ach.add('ilm-srs-10');
  if (ilm.streakDays >= 3) ach.add('ilm-streak-3');
  return Array.from(ach);
}

export function recordIlmStudy(
  prev: AppDataState,
  opts: {
    minutes: number;
    xp: number;
    category?: IlmCategory;
    lessonsDelta?: number;
    exercisesDelta?: number;
  },
): AppDataState {
  const today = todayISO();
  const ilm = prev.ilmAcademy;
  const curDay = ilm.dailyActivity[today] ?? {
    minutes: 0,
    xp: 0,
    lessons: 0,
    exercises: 0,
    byCategory: {},
  };

  const nextStreak =
    ilm.lastStudyDate === today
      ? Math.max(1, ilm.streakDays)
      : ilm.lastStudyDate === dateOffsetISO(-1, today)
      ? ilm.streakDays + 1
      : 1; // Gentle non-punishing reset

  const byCategory = {...(curDay.byCategory ?? {})};
  if (opts.category) {
    byCategory[opts.category] = (byCategory[opts.category] ?? 0) + Math.max(0, opts.minutes);
  }

  const nextIlm: IlmAcademyState = {
    ...ilm,
    xp: ilm.xp + Math.max(0, opts.xp),
    streakDays: nextStreak,
    lastStudyDate: today,
    totalStudyMin: ilm.totalStudyMin + Math.max(0, opts.minutes),
    dailyActivity: {
      ...ilm.dailyActivity,
      [today]: {
        minutes: curDay.minutes + Math.max(0, opts.minutes),
        xp: curDay.xp + Math.max(0, opts.xp),
        lessons: curDay.lessons + (opts.lessonsDelta ?? 0),
        exercises: curDay.exercises + (opts.exercisesDelta ?? 0),
        byCategory,
      },
    },
  };

  nextIlm.achievements = evaluateIlmAchievements(nextIlm);

  return {
    ...prev,
    ilmAcademy: nextIlm,
  };
}

export function getIlmDailyMissions(state: AppDataState, today: string = todayISO()) {
  const ilm = state.ilmAcademy;
  const day = ilm.dailyActivity[today] ?? {minutes: 0, xp: 0, lessons: 0, exercises: 0};
  const dueCards = ilm.srsCards.filter((c) => c.nextReviewDate <= today).length;
  const goalMin = Math.max(10, ilm.gamification.dailyGoalMin || 30);

  return [
    {
      id: 'dm-time',
      titleUz: `Bugun ${goalMin} daqiqa oʻqish`,
      titleEn: `Study ${goalMin} min today`,
      current: day.minutes,
      target: goalMin,
      done: day.minutes >= goalMin,
    },
    {
      id: 'dm-lesson',
      titleUz: '1 ta darsni yakunlash',
      titleEn: 'Complete 1 lesson',
      current: day.lessons,
      target: 1,
      done: day.lessons >= 1,
    },
    {
      id: 'dm-exercise',
      titleUz: '3 ta mashq ishlash',
      titleEn: 'Solve 3 exercises',
      current: day.exercises,
      target: 3,
      done: day.exercises >= 3,
    },
    {
      id: 'dm-srs',
      titleUz: dueCards > 0 ? `${dueCards} ta kartani takrorlash` : 'Takrorlash kartalari tayyor',
      titleEn: dueCards > 0 ? `Review ${dueCards} due card(s)` : 'SRS queue clear',
      current: dueCards === 0 && ilm.srsCards.length > 0 ? 1 : 0,
      target: 1,
      done: dueCards === 0 && ilm.srsCards.length > 0,
    },
  ];
}

export function getCategoryLabel(category: IlmCategory, lang: 'uz' | 'en'): string {
  const found = ILM_CATEGORIES.find((c) => c.id === category);
  return found ? (lang === 'uz' ? found.uz : found.en) : category;
}

export function getDifficultyLabel(difficulty: IlmDifficulty, lang: 'uz' | 'en'): string {
  const found = ILM_DIFFICULTIES.find((d) => d.id === difficulty);
  return found ? (lang === 'uz' ? found.uz : found.en) : difficulty;
}
