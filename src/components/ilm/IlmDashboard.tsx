import React, {useMemo} from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  GraduationCap,
  Layers,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
} from 'lucide-react';
import {AppDataState, NavSection} from '../../types';
import {
  computeCourseProgress,
  computeIlmLevel,
  getCategoryLabel,
  getCourseLessons,
  getIlmDailyMissions,
  ILM_ACHIEVEMENTS_META,
} from '../../lib/ilmUtils';
import {getWeekDates, shortDayLabel, todayISO} from '../../lib/utils';
import {Card, ProgressRing, primaryBtnCls, secondaryBtnCls} from '../ui';
import {GlassVisualHero} from '../visuals';

export type IlmSectionId =
  | 'dashboard'
  | 'catalog'
  | 'player'
  | 'builder'
  | 'exercises'
  | 'exams'
  | 'paths'
  | 'gamification'
  | 'srs'
  | 'analytics'
  | 'resources'
  | 'reminders'
  | 'ai';

interface Props {
  state: AppDataState;
  onNavigateTab: (tab: IlmSectionId, courseId?: string, lessonId?: string) => void;
  onNavigateApp: (section: NavSection) => void;
}

export const IlmDashboard: React.FC<Props> = ({state, onNavigateTab, onNavigateApp}) => {
  const lang = state.settings.language;
  const ilm = state.ilmAcademy;
  const today = todayISO();
  const weekDates = useMemo(() => getWeekDates(today), [today]);

  const lvlInfo = computeIlmLevel(ilm.xp);
  const todayActivity = ilm.dailyActivity[today] ?? {minutes: 0, xp: 0, lessons: 0, exercises: 0};
  const dailyGoalMin = Math.max(10, ilm.gamification.dailyGoalMin || 30);
  const dailyPct = Math.min(100, Math.round((todayActivity.minutes / dailyGoalMin) * 100));

  const enrolledCourses = ilm.courses.filter((c) => c.enrolled);
  const userCourses = ilm.courses.filter((c) => c.isUserCreated);

  const lastCourse =
    ilm.courses.find((c) => c.id === ilm.lastCourseId) ||
    userCourses.find((c) => c.enrolled) ||
    null;

  const upcomingLessons = useMemo(() => {
    const completedSet = new Set(ilm.completedLessonIds);
    const items: {courseId: string; courseTitle: string; lessonId: string; lessonTitle: string; min: number}[] = [];
    for (const c of enrolledCourses) {
      if (c.linkedAcademy) continue;
      for (const l of getCourseLessons(c)) {
        if (!completedSet.has(l.id)) {
          items.push({
            courseId: c.id,
            courseTitle: c.title,
            lessonId: l.id,
            lessonTitle: l.title,
            min: l.estimatedMin || 15,
          });
          if (items.length >= 4) return items;
        }
      }
    }
    return items;
  }, [enrolledCourses, ilm.completedLessonIds]);

  const weeklyBars = useMemo(
    () =>
      weekDates.map((iso) => ({
        iso,
        label: shortDayLabel(iso, lang),
        minutes: ilm.dailyActivity[iso]?.minutes ?? 0,
      })),
    [weekDates, ilm.dailyActivity, lang],
  );
  const maxWeekMin = Math.max(15, ...weeklyBars.map((b) => b.minutes));

  const missions = getIlmDailyMissions(state, today);
  const dueSrsCount = ilm.srsCards.filter((c) => c.nextReviewDate <= today).length;

  return (
    <div className="space-y-4">
      {/* Hero Liquid Glass Visual Card */}
      <GlassVisualHero
        asset="education"
        lang={lang}
        eyebrow={
          <>
            <GraduationCap className="w-4 h-4" />
            {lang === 'uz' ? 'MY LIFE OS · ILM Akademiyasi' : 'MY LIFE OS · ILM Academy'}
          </>
        }
        title={
          <>
            {lang === 'uz' ? `Daraja ${lvlInfo.level}` : `Level ${lvlInfo.level}`}
            <span className="text-base font-medium text-[#DCE5DF]/80 ml-2 tabular-nums">
              {ilm.xp} XP
            </span>
          </>
        }
        description={
          lang === 'uz'
            ? 'Barcha kurslar, darslar, mashqlar va natijalar faqat sizning haqiqiy saqlangan maʼlumotlaringizdan olinadi.'
            : 'All courses, lessons, exercises, and progress reflect strictly your real saved data.'
        }
        actions={
          <div className="p-2 rounded-2xl bg-white/[0.08] backdrop-blur-md border border-white/[0.14]">
            <ProgressRing percent={dailyPct} size={76} stroke={7} />
          </div>
        }
      >
        {/* XP progress line */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#DCE5DF]/85 tabular-nums">
            <span>{lang === 'uz' ? 'Keyingi darajagacha' : 'To next level'}</span>
            <span>
              {lvlInfo.currentXp} / {lvlInfo.nextLevelXp} XP
            </span>
          </div>
          <div className="h-2 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#34D399] transition-all"
              style={{width: `${lvlInfo.pct}%`}}
            />
          </div>
        </div>

        {/* Key Real Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 rounded-2xl bg-white/[0.09] backdrop-blur-md border border-white/[0.14]">
            <p className="text-[11px] text-[#DCE5DF]/80 flex items-center gap-1">
              <Target className="w-3.5 h-3.5 text-[#34D399]" />
              {lang === 'uz' ? 'Bugun' : 'Today'}
            </p>
            <p className="text-lg font-bold text-[#F5F7F5] tabular-nums mt-0.5">
              {todayActivity.minutes} / {dailyGoalMin} {lang === 'uz' ? 'daq' : 'm'}
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-white/[0.09] backdrop-blur-md border border-white/[0.14]">
            <p className="text-[11px] text-[#DCE5DF]/80 flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              {lang === 'uz' ? 'Marom (streak)' : 'Streak'}
            </p>
            <p className="text-lg font-bold text-[#F5F7F5] tabular-nums mt-0.5">
              {ilm.streakDays} {lang === 'uz' ? 'kun' : 'd'}
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-white/[0.09] backdrop-blur-md border border-white/[0.14]">
            <p className="text-[11px] text-[#DCE5DF]/80 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#34D399]" />
              {lang === 'uz' ? 'Jami vaqt' : 'Total time'}
            </p>
            <p className="text-lg font-bold text-[#F5F7F5] tabular-nums mt-0.5">
              {ilm.totalStudyMin} {lang === 'uz' ? 'daq' : 'm'}
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-white/[0.09] backdrop-blur-md border border-white/[0.14]">
            <p className="text-[11px] text-[#DCE5DF]/80 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399]" />
              {lang === 'uz' ? 'Tugagan dars' : 'Completed'}
            </p>
            <p className="text-lg font-bold text-[#F5F7F5] tabular-nums mt-0.5">
              {ilm.completedLessonIds.length}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {lastCourse ? (
            <button
              type="button"
              onClick={() =>
                lastCourse.linkedAcademy === 'english'
                  ? onNavigateApp('englishAcademy')
                  : lastCourse.linkedAcademy === 'arabic'
                  ? onNavigateApp('arabicAcademy')
                  : onNavigateTab('player', lastCourse.id, ilm.lastLessonId)
              }
              className={primaryBtnCls}
            >
              <Play className="w-4 h-4" />
              {lang === 'uz' ? 'Oʻqishni davom ettirish' : 'Continue Learning'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigateTab('builder')}
              className={primaryBtnCls}
            >
              <Plus className="w-4 h-4" />
              {lang === 'uz' ? 'Birinchi kursni yaratish' : 'Create your first course'}
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigateTab('catalog')}
            className="min-h-[44px] px-4 py-2.5 rounded-[14px] bg-white/[0.12] hover:bg-white/[0.2] backdrop-blur-md border border-white/[0.18] text-[#F5F7F5] text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            {lang === 'uz' ? 'Kurslar katalogi' : 'Course Catalog'}
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('ai')}
            className="min-h-[44px] px-4 py-2.5 rounded-[14px] bg-white/[0.12] hover:bg-white/[0.2] backdrop-blur-md border border-white/[0.18] text-[#F5F7F5] text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            {lang === 'uz' ? 'AI Ustoz' : 'AI Teacher'}
          </button>
        </div>
      </GlassVisualHero>

      {/* Main 2-Column Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Weekly Progress Chart */}
        <Card className="p-5 space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? 'Haftalik oʻqish faolligi' : 'Weekly Progress'}
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {weeklyBars.reduce((s, b) => s + b.minutes, 0)} {lang === 'uz' ? 'daq / hafta' : 'min / week'}
            </span>
          </div>
          <div className="grid grid-cols-7 gap-2 items-end h-36 pt-3">
            {weeklyBars.map((b) => {
              const h = b.minutes > 0 ? Math.max(10, Math.round((b.minutes / maxWeekMin) * 100)) : 4;
              const isToday = b.iso === today;
              return (
                <div key={b.iso} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[10px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
                    {b.minutes > 0 ? `${b.minutes}m` : '·'}
                  </span>
                  <div className="w-full max-w-[34px] flex-1 flex items-end">
                    <div
                      className={`w-full rounded-t-lg transition-all ${
                        b.minutes > 0
                          ? isToday
                            ? 'bg-emerald-600 dark:bg-emerald-400'
                            : 'bg-[var(--lg-accent)]'
                          : 'bg-slate-200/70 dark:bg-white/10'
                      }`}
                      style={{height: `${h}%`}}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-medium ${
                      isToday ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {b.label}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Daily Missions */}
        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Kunlik vazifalar' : 'Daily Missions'}
          </h3>
          <div className="space-y-2.5">
            {missions.map((m) => (
              <div
                key={m.id}
                className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                  m.done
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-white/[0.09] text-slate-700 dark:text-slate-300'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className={`w-4 h-4 shrink-0 ${m.done ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-300 dark:text-slate-600'}`} />
                  <span className="truncate">{lang === 'uz' ? m.titleUz : m.titleEn}</span>
                </span>
                <span className="tabular-nums font-semibold shrink-0">
                  {Math.min(m.current, m.target)}/{m.target}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* My Courses & Linked Academies */}
      <Card className="p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            {lang === 'uz' ? 'Mening kurslarim' : 'My Courses'}
          </h3>
          <button
            type="button"
            onClick={() => onNavigateTab('builder')}
            className="text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {lang === 'uz' ? 'Yangi kurs' : 'New course'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {enrolledCourses.map((c) => {
            const prog = computeCourseProgress(c, ilm.completedLessonIds);
            return (
              <div
                key={c.id}
                className="p-4 rounded-2xl border border-slate-200 dark:border-white/[0.09] glass-surface-subtle space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <span>{getCategoryLabel(c.category, lang)}</span>
                    {c.linkedAcademy ? (
                      <span className="text-emerald-700 dark:text-emerald-400">
                        {lang === 'uz' ? 'Ulangan akademiya' : 'Linked academy'}
                      </span>
                    ) : (
                      <span className="tabular-nums">{prog.pct}%</span>
                    )}
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{c.title}</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{c.description}</p>
                </div>

                {c.linkedAcademy === 'english' ? (
                  <div className="space-y-2">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {lang === 'uz'
                        ? `Joriy daraja: ${state.englishAcademy.currentLevel} · ${state.englishAcademy.xp} XP`
                        : `Level: ${state.englishAcademy.currentLevel} · ${state.englishAcademy.xp} XP`}
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigateApp('englishAcademy')}
                      className={`${secondaryBtnCls} w-full min-h-[38px] text-xs`}
                    >
                      {lang === 'uz' ? 'English Academy ga oʻtish' : 'Open English Academy'}
                    </button>
                  </div>
                ) : c.linkedAcademy === 'arabic' ? (
                  <div className="space-y-2">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {lang === 'uz'
                        ? `Joriy daraja: ${state.arabicAcademy.currentLevel} · ${state.arabicAcademy.xp} XP`
                        : `Level: ${state.arabicAcademy.currentLevel} · ${state.arabicAcademy.xp} XP`}
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigateApp('arabicAcademy')}
                      className={`${secondaryBtnCls} w-full min-h-[38px] text-xs`}
                    >
                      {lang === 'uz' ? 'Arab akademiyasiga oʻtish' : 'Open Arabic Academy'}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--lg-accent)]"
                        style={{width: `${prog.pct}%`}}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>
                        {prog.completed}/{prog.total} {lang === 'uz' ? 'dars' : 'lessons'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigateTab('player', c.id, c.lastLessonId)}
                        className="font-semibold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                      >
                        {lang === 'uz' ? 'Ochish →' : 'Open →'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Upcoming Lessons + Achievements + Recommended Next Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Keyingi darslar' : 'Upcoming Lessons'}
          </h3>
          {upcomingLessons.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'uz'
                ? 'Hozircha tugallanmagan shaxsiy darslar yoʻq. Kurs yaratib yangi darslar qoʻshishingiz mumkin.'
                : 'No pending custom lessons yet. Create a course to add lessons.'}
            </p>
          ) : (
            <ul className="space-y-2">
              {upcomingLessons.map((u) => (
                <li key={u.lessonId}>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('player', u.courseId, u.lessonId)}
                    className="w-full text-left p-2.5 rounded-xl border border-slate-200 dark:border-white/[0.09] hover:bg-slate-50 dark:hover:bg-white/[0.03] cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {u.lessonTitle}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {u.courseTitle} · ~{u.min} {lang === 'uz' ? 'daq' : 'min'}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-500" />
            {lang === 'uz' ? 'Yutuqlar' : 'Achievements'}
          </h3>
          <div className="space-y-2">
            {ILM_ACHIEVEMENTS_META.slice(0, 4).map((a) => {
              const unlocked = ilm.achievements.includes(a.id);
              return (
                <div
                  key={a.id}
                  className={`p-2.5 rounded-xl border text-xs ${
                    unlocked
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'
                      : 'border-slate-200 dark:border-white/[0.09] text-slate-500 dark:text-slate-400 opacity-75'
                  }`}
                >
                  <p className="font-semibold">{lang === 'uz' ? a.uz : a.en}</p>
                  <p className="text-[11px]">{lang === 'uz' ? a.descUz : a.descEn}</p>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Tavsiya etilgan qadamlar' : 'Recommended Next Steps'}
          </h3>
          <div className="space-y-2">
            {dueSrsCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigateTab('srs')}
                className="w-full text-left p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs cursor-pointer"
              >
                <p className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <RotateCcw className="w-3.5 h-3.5" />
                  {lang === 'uz'
                    ? `${dueSrsCount} ta kartani takrorlang`
                    : `Review ${dueSrsCount} due card(s)`}
                </p>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigateTab('builder')}
              className="w-full text-left p-3 rounded-xl border border-slate-200 dark:border-white/[0.09] hover:bg-slate-50 dark:hover:bg-white/[0.03] text-xs cursor-pointer"
            >
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {lang === 'uz' ? 'Shaxsiy kurs yarating' : 'Build a personal course'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'uz'
                  ? 'Matematika, dasturlash, islomiy ilm yoki istalgan fan uchun.'
                  : 'For Math, Programming, Islamic Studies, or any subject.'}
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('resources')}
              className="w-full text-left p-3 rounded-xl border border-slate-200 dark:border-white/[0.09] hover:bg-slate-50 dark:hover:bg-white/[0.03] text-xs cursor-pointer"
            >
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {lang === 'uz' ? 'Kitob va hujjatlarni ulang' : 'Attach books & resources'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {lang === 'uz'
                  ? `${state.books.length} kitob · ${state.archiveFiles.length} arxiv fayl`
                  : `${state.books.length} books · ${state.archiveFiles.length} archive files`}
              </p>
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
};
