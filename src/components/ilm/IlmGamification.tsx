import React, {useMemo} from 'react';
import {
  Award,
  CheckCircle2,
  Flame,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import {AppDataState} from '../../types';
import {
  computeCourseProgress,
  computeIlmLevel,
  getIlmDailyMissions,
  ILM_ACHIEVEMENTS_META,
} from '../../lib/ilmUtils';
import {getWeekDates, todayISO} from '../../lib/utils';
import {Card, inputCls, labelCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

export const IlmGamification: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const ilm = state.ilmAcademy;
  const today = todayISO();
  const weekDates = useMemo(() => getWeekDates(today), [today]);

  const lvl = computeIlmLevel(ilm.xp);
  const missions = getIlmDailyMissions(state, today);

  const weeklyStats = useMemo(() => {
    let minutes = 0;
    let xp = 0;
    let lessons = 0;
    let exercises = 0;
    for (const d of weekDates) {
      const a = ilm.dailyActivity[d];
      if (!a) continue;
      minutes += a.minutes;
      xp += a.xp;
      lessons += a.lessons;
      exercises += a.exercises;
    }
    return {minutes, xp, lessons, exercises};
  }, [weekDates, ilm.dailyActivity]);

  const weeklyChallenges = [
    {
      id: 'wc-min',
      titleUz: 'Haftada 120 daqiqa ilm olish',
      titleEn: 'Study 120 min this week',
      current: weeklyStats.minutes,
      target: 120,
    },
    {
      id: 'wc-ex',
      titleUz: '15 ta mashq ishlash',
      titleEn: 'Solve 15 exercises',
      current: weeklyStats.exercises,
      target: 15,
    },
    {
      id: 'wc-les',
      titleUz: '3 ta darsni tugatish',
      titleEn: 'Complete 3 lessons',
      current: weeklyStats.lessons,
      target: 3,
    },
  ];

  const completedCourses = useMemo(() => {
    return ilm.courses.filter((c) => {
      if (c.linkedAcademy) return false;
      const prog = computeCourseProgress(c, ilm.completedLessonIds);
      return prog.total > 0 && prog.pct === 100;
    });
  }, [ilm.courses, ilm.completedLessonIds]);

  return (
    <div className="space-y-4">
      {/* Level & Gentle Streak */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <Trophy className="w-4 h-4" />
              {lang === 'uz' ? 'Gamifikatsiya va ragʻbat' : 'Gamification & Rewards'}
            </p>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums">
              {lang === 'uz' ? `Daraja ${lvl.level}` : `Level ${lvl.level}`} · {ilm.xp} XP
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'uz'
                ? 'Marom tizimi yumshoq ishlaydi — bir kun oʻtkazib yuborilsa jazo yoʻq, keyingi kundan osoyishta davom etasiz.'
                : 'Gentle streak: missing a day carries no penalty—just pick up again calmly.'}
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center gap-2">
            <Flame className="w-5 h-5 text-amber-500" />
            <div className="tabular-nums">
              <p className="text-lg font-bold text-slate-900 dark:text-slate-100 leading-none">
                {ilm.streakDays}
              </p>
              <p className="text-[10px] text-slate-500">{lang === 'uz' ? 'kunlik marom' : 'day rhythm'}</p>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            <span>{lang === 'uz' ? 'Keyingi daraja progressi' : 'Progress to next level'}</span>
            <span>
              {lvl.currentXp} / {lvl.nextLevelXp} XP ({lvl.pct}%)
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
            <div className="h-full rounded-full bg-emerald-600 dark:bg-emerald-400" style={{width: `${lvl.pct}%`}} />
          </div>
        </div>

        <div className="max-w-xs">
          <label className={labelCls}>
            {lang === 'uz' ? 'Kunlik maqsad (daqiqa)' : 'Daily learning goal (minutes)'}
          </label>
          <input
            type="number"
            min={10}
            max={300}
            step={5}
            className={inputCls}
            value={ilm.gamification.dailyGoalMin}
            onChange={(e) => {
              const val = Math.min(300, Math.max(10, Number(e.target.value) || 30));
              onUpdate((prev) => ({
                ...prev,
                ilmAcademy: {
                  ...prev.ilmAcademy,
                  gamification: {...prev.ilmAcademy.gamification, dailyGoalMin: val},
                },
              }));
            }}
          />
        </div>
      </Card>

      {/* Daily Missions + Weekly Challenges */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Kunlik missiyalar' : 'Daily Missions'}
          </h3>
          <div className="space-y-2">
            {missions.map((m) => (
              <div
                key={m.id}
                className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                  m.done
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-white/[0.09] text-slate-700 dark:text-slate-300'
                }`}
              >
                <span className="flex items-center gap-2">
                  <CheckCircle2 className={`w-4 h-4 ${m.done ? 'text-emerald-500' : 'text-slate-300 dark:text-slate-600'}`} />
                  {lang === 'uz' ? m.titleUz : m.titleEn}
                </span>
                <span className="font-semibold tabular-nums">
                  {Math.min(m.current, m.target)}/{m.target}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Haftalik chaqiriqlar' : 'Weekly Challenges'}
          </h3>
          <div className="space-y-3">
            {weeklyChallenges.map((wc) => {
              const pct = Math.min(100, Math.round((wc.current / wc.target) * 100));
              return (
                <div key={wc.id} className="space-y-1">
                  <div className="flex justify-between text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                    <span>{lang === 'uz' ? wc.titleUz : wc.titleEn}</span>
                    <span className="font-semibold">
                      {Math.min(wc.current, wc.target)}/{wc.target}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${pct >= 100 ? 'bg-emerald-500' : 'bg-emerald-600 dark:bg-emerald-400'}`}
                      style={{width: `${pct}%`}}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Achievements */}
      <Card className="p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
          <Award className="w-4 h-4 text-amber-500" />
          {lang === 'uz'
            ? `Nishonlar (${ilm.achievements.length}/${ILM_ACHIEVEMENTS_META.length})`
            : `Badges (${ilm.achievements.length}/${ILM_ACHIEVEMENTS_META.length})`}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {ILM_ACHIEVEMENTS_META.map((a) => {
            const unlocked = ilm.achievements.includes(a.id);
            return (
              <div
                key={a.id}
                className={`p-3.5 rounded-2xl border text-xs space-y-1 ${
                  unlocked
                    ? 'bg-amber-500/10 border-amber-500/35 text-amber-900 dark:text-amber-200'
                    : 'border-slate-200 dark:border-white/[0.09] text-slate-500 dark:text-slate-400 opacity-75'
                }`}
              >
                <p className="font-bold flex items-center justify-between gap-2">
                  <span>{lang === 'uz' ? a.uz : a.en}</span>
                  <span>{unlocked ? '★' : '○'}</span>
                </p>
                <p className="text-[11px]">{lang === 'uz' ? a.descUz : a.descEn}</p>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Course Completion Rewards (Honest Internal Badges) */}
      <Card className="p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {lang === 'uz' ? 'Yakunlangan kurs mukofotlari' : 'Course Completion Milestones'}
        </h3>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {lang === 'uz'
            ? 'Bu ichki oʻquv nishonlari boʻlib, rasmiy akkreditatsiyalangan sertifikat hisoblanmaydi.'
            : 'These are internal progress milestones, not official accredited certificates.'}
        </p>
        {completedCourses.length === 0 ? (
          <p className="text-xs text-slate-500">
            {lang === 'uz'
              ? 'Hali 100% yakunlangan shaxsiy kurs yoʻq.'
              : 'No personal courses completed 100% yet.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {completedCourses.map((c) => (
              <div
                key={c.id}
                className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs flex items-center gap-2 text-emerald-900 dark:text-emerald-200"
              >
                <Award className="w-4 h-4 shrink-0" />
                <span className="font-semibold">{c.title} — 100%</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Privacy-Respecting Optional Leaderboard */}
      <Card className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              {lang === 'uz' ? 'Maxfiy shaxsiy reyting (ixtiyoriy)' : 'Private Progress Board (Optional)'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'uz'
                ? 'Sukut boʻyicha oʻchirilgan. Soxta ishtirokchilar koʻrsatilmaydi — faqat oʻzingizning haftalik natijangiz.'
                : 'Off by default. Zero fake users—shows strictly your own local weekly summary when enabled.'}
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer text-slate-800 dark:text-slate-200">
            <input
              type="checkbox"
              checked={ilm.gamification.leaderboardOptIn}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  ilmAcademy: {
                    ...prev.ilmAcademy,
                    gamification: {
                      ...prev.ilmAcademy.gamification,
                      leaderboardOptIn: e.target.checked,
                    },
                  },
                }))
              }
            />
            <span>{ilm.gamification.leaderboardOptIn ? (lang === 'uz' ? 'Yoqilgan' : 'Enabled') : lang === 'uz' ? 'Oʻchirilgan' : 'Disabled'}</span>
          </label>
        </div>

        {ilm.gamification.leaderboardOptIn && (
          <div className="space-y-3 pt-1">
            <div className="max-w-xs">
              <label className={labelCls}>{lang === 'uz' ? 'Koʻrinadigan ism' : 'Display name'}</label>
              <input
                className={inputCls}
                value={ilm.gamification.displayName}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    ilmAcademy: {
                      ...prev.ilmAcademy,
                      gamification: {
                        ...prev.ilmAcademy.gamification,
                        displayName: e.target.value,
                      },
                    },
                  }))
                }
                placeholder={lang === 'uz' ? 'Masalan: Men' : 'e.g. Me'}
              />
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-white/[0.09] flex items-center justify-between text-xs tabular-nums">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                #1 · {ilm.gamification.displayName.trim() || (lang === 'uz' ? 'Siz' : 'You')}
              </span>
              <span className="text-emerald-700 dark:text-emerald-300 font-bold">
                {weeklyStats.xp} XP · {weeklyStats.minutes} {lang === 'uz' ? 'daq' : 'min'}
              </span>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};
