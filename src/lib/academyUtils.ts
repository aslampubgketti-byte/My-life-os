import {
  AcademyLevel,
  AcademySkill,
  EnglishAcademyState,
  VocabCardMeta,
} from '../types';
import {PLACEMENT_QUESTIONS} from '../data/englishAcademyData';
import {dateOffsetISO, todayISO} from './utils';

export const ACADEMY_SKILLS: AcademySkill[] = [
  'speaking',
  'listening',
  'writing',
  'reading',
  'vocabulary',
  'shadowing',
];

export const ACADEMY_LEVELS: AcademyLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1'];

export function scorePlacement(answers: Record<string, number>): {
  correct: number;
  total: number;
  level: AcademyLevel;
  pct: number;
} {
  let correct = 0;
  let weighted = 0;
  const maxWeight = PLACEMENT_QUESTIONS.reduce((sum, q) => {
    const idx = ACADEMY_LEVELS.indexOf(q.level);
    return sum + (idx + 1);
  }, 0);

  for (const q of PLACEMENT_QUESTIONS) {
    if (answers[q.id] === q.correctIndex) {
      correct += 1;
      weighted += ACADEMY_LEVELS.indexOf(q.level) + 1;
    }
  }

  const ratio = maxWeight > 0 ? weighted / maxWeight : 0;
  let level: AcademyLevel = 'A1';
  if (ratio >= 0.82) level = 'C1';
  else if (ratio >= 0.62) level = 'B2';
  else if (ratio >= 0.42) level = 'B1';
  else if (ratio >= 0.22) level = 'A2';

  return {
    correct,
    total: PLACEMENT_QUESTIONS.length,
    level,
    pct: Math.round((correct / PLACEMENT_QUESTIONS.length) * 100),
  };
}

/**
 * SM-2 inspired spaced repetition update.
 * quality: 0 = Again, 1 = Hard, 2 = Good, 3 = Easy
 */
export function sm2Next(
  current: VocabCardMeta | undefined,
  quality: 0 | 1 | 2 | 3,
  today: string = todayISO(),
): VocabCardMeta {
  const prevBox = current?.box ?? 0;
  const prevInterval = current?.intervalDays ?? 0;
  let ease = current?.ease ?? 2.5;
  let lapses = current?.lapses ?? 0;

  let box = prevBox;
  let intervalDays = 1;

  if (quality === 0) {
    box = 0;
    lapses += 1;
    intervalDays = 1;
    ease = Math.max(1.3, ease - 0.2);
  } else if (quality === 1) {
    box = Math.max(1, prevBox);
    intervalDays = Math.max(1, Math.round((prevInterval || 1) * 1.2));
    ease = Math.max(1.3, ease - 0.12);
  } else if (quality === 2) {
    box = prevBox + 1;
    if (box <= 1) intervalDays = 1;
    else if (box === 2) intervalDays = 4;
    else intervalDays = Math.round((prevInterval || 4) * ease);
  } else {
    box = prevBox + 2;
    intervalDays = prevInterval <= 1 ? 4 : Math.round(prevInterval * (ease + 0.35));
    ease = Math.min(3.2, ease + 0.12);
  }

  return {
    ...current,
    box,
    intervalDays,
    ease: Number(ease.toFixed(2)),
    lapses,
    nextReviewDate: dateOffsetISO(intervalDays, today),
  };
}

export function levelFromXP(xp: number): {
  rank: number;
  currentXp: number;
  nextXp: number;
  pct: number;
} {
  const safeXp = Math.max(0, xp);
  const step = 150;
  const rank = Math.floor(safeXp / step) + 1;
  const currentXp = safeXp % step;
  return {
    rank,
    currentXp,
    nextXp: step,
    pct: Math.round((currentXp / step) * 100),
  };
}

export function awardAcademyXP(
  prev: EnglishAcademyState,
  skill: AcademySkill,
  xpGain: number,
  minutes: number,
  missionId?: string,
  today: string = todayISO(),
): EnglishAcademyState {
  const yesterday = dateOffsetISO(-1, today);
  let streakDays = prev.streakDays;
  if (prev.lastStudyDate === today) {
    streakDays = Math.max(1, prev.streakDays);
  } else if (prev.lastStudyDate === yesterday) {
    streakDays = prev.streakDays + 1;
  } else {
    streakDays = 1;
  }

  const nextXP = prev.xp + Math.max(0, xpGain);
  const prevSkill = prev.skillStats[skill] || {sessions: 0, minutes: 0, xp: 0};
  const nextSkillStats = {
    ...prev.skillStats,
    [skill]: {
      sessions: prevSkill.sessions + 1,
      minutes: prevSkill.minutes + Math.max(0, minutes),
      xp: prevSkill.xp + Math.max(0, xpGain),
    },
  };

  const completedMissionIds = missionId && !prev.completedMissionIds.includes(missionId)
    ? [...prev.completedMissionIds, missionId]
    : prev.completedMissionIds;

  const badges = new Set(prev.unlockedBadges);
  badges.add('first_step');
  if (prev.placementCompleted) badges.add('placement_done');
  if (streakDays >= 7) badges.add('streak_7');
  if ((nextSkillStats.speaking.sessions + nextSkillStats.shadowing.sessions) >= 3) {
    badges.add('voice_builder');
  }
  if (prev.writingDrafts.length >= 3) {
    badges.add('writer_3');
  }
  if (ACADEMY_SKILLS.every((s) => (nextSkillStats[s]?.sessions ?? 0) >= 1)) {
    badges.add('all_rounder');
  }
  if (nextXP >= 500) {
    badges.add('xp_500');
  }

  return {
    ...prev,
    xp: nextXP,
    streakDays,
    lastStudyDate: today,
    completedMissionIds,
    skillStats: nextSkillStats,
    unlockedBadges: Array.from(badges),
  };
}

export interface DailyMissionDef {
  id: string;
  skill: AcademySkill;
  titleUz: string;
  titleEn: string;
  xp: number;
  minutes: number;
  completed: boolean;
}

export function getDailyMissions(academy: EnglishAcademyState, today: string = todayISO()): DailyMissionDef[] {
  const key = (slug: string) => `dm-${today}-${slug}`;
  return [
    {
      id: key('vocab'),
      skill: 'vocabulary',
      titleUz: 'Bugungi 5 ta soʻzni takrorlang',
      titleEn: 'Review 5 flashcards today',
      xp: 20,
      minutes: 8,
      completed: academy.completedMissionIds.includes(key('vocab')),
    },
    {
      id: key('listening'),
      skill: 'listening',
      titleUz: '1 ta Listening missiyasini bajaring',
      titleEn: 'Complete 1 listening mission',
      xp: 35,
      minutes: 10,
      completed: academy.completedMissionIds.includes(key('listening')),
    },
    {
      id: key('speaking'),
      skill: 'speaking',
      titleUz: 'Speaking Arenaʼda 60 soniya gapiring',
      titleEn: 'Speak for 60s in Speaking Arena',
      xp: 40,
      minutes: 7,
      completed: academy.completedMissionIds.includes(key('speaking')),
    },
  ];
}

export interface StudyPlanDay {
  dayUz: string;
  dayEn: string;
  focusSkills: {skill: AcademySkill; minutes: number}[];
}

export function generateStudyPlan(academy: EnglishAcademyState): {
  daysUntilExam: number | null;
  weakestSkill: AcademySkill;
  strongestSkill: AcademySkill;
  schedule: StudyPlanDay[];
} {
  const today = new Date(`${todayISO()}T00:00:00`);
  let daysUntilExam: number | null = null;
  if (academy.targetExamDate) {
    const target = new Date(`${academy.targetExamDate}T00:00:00`);
    const diff = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    daysUntilExam = Number.isFinite(diff) ? Math.max(0, diff) : null;
  }

  const sorted = [...ACADEMY_SKILLS].sort(
    (a, b) => (academy.skillStats[a]?.xp ?? 0) - (academy.skillStats[b]?.xp ?? 0),
  );
  const weakestSkill = sorted[0];
  const strongestSkill = sorted[sorted.length - 1];

  const totalMin = Math.max(15, academy.dailyStudyMin || 45);
  const primary = Math.round(totalMin * 0.6);
  const secondary = Math.max(5, totalMin - primary);

  const dayMeta: {dayUz: string; dayEn: string; pair: [AcademySkill, AcademySkill]}[] = [
    {dayUz: 'Dushanba', dayEn: 'Monday', pair: ['listening', 'vocabulary']},
    {dayUz: 'Seshanba', dayEn: 'Tuesday', pair: ['reading', 'writing']},
    {dayUz: 'Chorshanba', dayEn: 'Wednesday', pair: ['speaking', 'shadowing']},
    {dayUz: 'Payshanba', dayEn: 'Thursday', pair: ['listening', weakestSkill]},
    {dayUz: 'Juma', dayEn: 'Friday', pair: ['writing', 'vocabulary']},
    {dayUz: 'Shanba', dayEn: 'Saturday', pair: ['reading', 'speaking']},
    {dayUz: 'Yakshanba', dayEn: 'Sunday', pair: [weakestSkill, 'shadowing']},
  ];

  const schedule: StudyPlanDay[] = dayMeta.map((d) => {
    if (d.pair[0] === d.pair[1]) {
      return {dayUz: d.dayUz, dayEn: d.dayEn, focusSkills: [{skill: d.pair[0], minutes: totalMin}]};
    }
    return {
      dayUz: d.dayUz,
      dayEn: d.dayEn,
      focusSkills: [
        {skill: d.pair[0], minutes: primary},
        {skill: d.pair[1], minutes: secondary},
      ],
    };
  });

  return {daysUntilExam, weakestSkill, strongestSkill, schedule};
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}
