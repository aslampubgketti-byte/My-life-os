import React, {useMemo} from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  Droplets,
  Flame,
  History,
  Moon,
  Play,
  Plus,
  Sparkles,
} from 'lucide-react';
import {AppDataState, WorkoutPlan} from '../../types';
import {getWeekDates, shortDayLabel, todayISO} from '../../lib/utils';
import {
  appendWaterEntry,
  computeWeeklyCompletion,
  countCompletedExercises,
  getPlansForWeekday,
  getUpcomingWorkout,
} from '../../lib/fitnessUtils';
import {weekdayShort} from '../../lib/i18n';
import {primaryBtnCls, secondaryBtnCls} from '../ui';
import {GlassVisualHero} from '../visuals';
import {MuscleAnatomyDiagram} from '../visuals/MuscleAnatomyDiagram';

export type FitnessSectionId =
  | 'overview'
  | 'plan'
  | 'library'
  | 'workout'
  | 'history'
  | 'progress'
  | 'nutrition'
  | 'hydration'
  | 'recovery'
  | 'coach'
  | 'settings';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  onNavigateTab: (tab: FitnessSectionId) => void;
  onStartPlan: (plan?: WorkoutPlan) => void;
}

export const FitnessOverview: React.FC<Props> = ({state, onUpdate, onNavigateTab, onStartPlan}) => {
  const lang = state.settings.language;
  const today = todayISO();
  const todayDow = new Date(`${today}T12:00:00`).getDay();
  const weekDates = useMemo(() => getWeekDates(today), [today]);

  const weekly = useMemo(() => computeWeeklyCompletion(state, today), [state, today]);
  const todayLogs = useMemo(
    () => state.workoutLogs.filter((l) => l.date === today && l.completed),
    [state.workoutLogs, today],
  );
  const todayExercisesDone = todayLogs.reduce((sum, l) => sum + countCompletedExercises(l), 0);
  const todayMinutes = todayLogs.reduce((sum, l) => sum + (l.durationMin || 0), 0);
  const todayPlans = getPlansForWeekday(state.workoutPlans, todayDow);
  const isTodayRest = state.fitness.restDays.includes(todayDow);
  const upcoming = useMemo(
    () => getUpcomingWorkout(state.workoutPlans, state.fitness.restDays, today),
    [state.workoutPlans, state.fitness.restDays, today],
  );
  const todayWater = state.waterLogs.find((w) => w.date === today)?.ml ?? 0;
  const todayRecovery = state.fitness.recoveryLogs.find((r) => r.date === today);

  const recentLogs = useMemo(() => state.workoutLogs.slice(0, 3), [state.workoutLogs]);
  const presets = state.fitness.settings.waterServingPresetsMl.slice(0, 3);

  const todayTargetMuscles = useMemo(() => {
    const plan = !isTodayRest ? todayPlans[0] : undefined;
    if (!plan) return [] as string[];
    const tags: string[] = [];
    for (const item of plan.exercises) {
      const ex = state.exercises.find((e) => e.id === item.exerciseId);
      if (ex?.muscleGroups?.length) tags.push(...ex.muscleGroups);
      else if (ex?.category) tags.push(ex.category);
    }
    return tags;
  }, [isTodayRest, todayPlans, state.exercises]);

  return (
    <div className="space-y-4">
      {/* Today's Workout Hero + Active Plan */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        <GlassVisualHero
          asset="fitness"
          lang={lang}
          headingLevel="h2"
          className="lg:col-span-2 flex flex-col justify-between"
          eyebrow={
            isTodayRest
              ? lang === 'uz'
                ? 'Bugun · Dam olish kuni'
                : 'Today · Rest day'
              : lang === 'uz'
              ? `Bugun · ${weekdayShort[lang][todayDow]}`
              : `Today · ${weekdayShort[lang][todayDow]}`
          }
          title={
            todayPlans.length > 0 && !isTodayRest
              ? todayPlans[0].name
              : isTodayRest
              ? lang === 'uz'
                ? 'Tiklanish va yengil mobillik'
                : 'Active recovery & rest'
              : lang === 'uz'
              ? 'Bugunga reja belgilanmagan'
              : 'No workout scheduled today'
          }
          description={
            todayPlans.length > 0 && !isTodayRest
              ? `${todayPlans[0].exercises.length} ${lang === 'uz' ? 'mashq rejalashtirilgan' : 'exercises scheduled'}${todayPlans[0].description ? ` · ${todayPlans[0].description}` : ''}`
              : isTodayRest
              ? lang === 'uz'
                ? 'Mushaklar oʻsishi va energiya tiklanishi dam olish vaqtida sodir boʻladi.'
                : 'Recovery days rebuild strength, energy, and joint comfort.'
              : lang === 'uz'
              ? 'Erkin mashgʻulot boshlang yoki haftalik rejangizni tuzing.'
              : 'Start a free session or configure your weekly schedule.'
          }
          footer={
            <div className="flex flex-wrap items-center gap-2 pt-2">
              {state.fitness.activeSession ? (
                <button
                  type="button"
                  onClick={() => onNavigateTab('workout')}
                  className={primaryBtnCls}
                >
                  <Play className="w-4 h-4" />
                  {lang === 'uz' ? 'Davom ettirish' : 'Resume workout'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onStartPlan(todayPlans[0])}
                  className={primaryBtnCls}
                >
                  <Play className="w-4 h-4" />
                  {todayPlans[0] && !isTodayRest
                    ? lang === 'uz'
                      ? 'Mashgʻulotni boshlash'
                      : 'Start today’s workout'
                    : lang === 'uz'
                    ? 'Erkin mashgʻulot'
                    : 'Start workout'}
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigateTab('plan')}
                className="min-h-[44px] px-4 py-2.5 rounded-[14px] bg-white/[0.12] hover:bg-white/[0.2] backdrop-blur-md border border-white/[0.18] text-[#F5F7F5] text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Calendar className="w-4 h-4" />
                {lang === 'uz' ? 'Haftalik reja' : 'Workout plan'}
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('coach')}
                className="min-h-[44px] px-4 py-2.5 rounded-[14px] bg-white/[0.12] hover:bg-white/[0.2] backdrop-blur-md border border-white/[0.18] text-[#F5F7F5] text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                {lang === 'uz' ? 'AI Murabbiy' : 'AI Coach'}
              </button>
            </div>
          }
        />

        {/* Today's Real Activity Snapshot */}
        <div className="glass-surface rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? 'Bugungi faollik' : "Today's activity"}
            </h3>
            <Activity className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'uz' ? 'Mashgʻulot' : 'Sessions'}
              </p>
              <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {todayLogs.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'uz' ? 'Bajarilgan mashq' : 'Exercises'}
              </p>
              <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {todayExercisesDone}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'uz' ? 'Vaqt' : 'Minutes'}
              </p>
              <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {todayMinutes} <span className="text-xs font-normal text-slate-500">{lang === 'uz' ? 'daq' : 'min'}</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'uz' ? 'Bu hafta' : 'This week'}
              </p>
              <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {weekly.completedSessions}
                {weekly.plannedDays > 0 && (
                  <span className="text-xs font-normal text-slate-500">/{weekly.plannedDays}</span>
                )}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {weekly.pct !== null
              ? lang === 'uz'
                ? `Haftalik reja boʻyicha: ${weekly.pct}% (${weekly.minutesTotal} daqiqa)`
                : `Weekly plan alignment: ${weekly.pct}% (${weekly.minutesTotal} min)`
              : lang === 'uz'
              ? 'Reja belgilanmagan — har bir sessiya shaxsiy natijangiz.'
              : 'No weekly target set — every session counts toward consistency.'}
          </p>
        </div>
      </div>

      {/* Weekly Calendar Strip */}
      <div className="glass-surface rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Haftalik koʻrinish (Du–Ya)' : 'Weekly overview (Mon–Sun)'}
          </h3>
          {upcoming && (
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {lang === 'uz' ? 'Keyingi:' : 'Next:'} {upcoming.plan.name} ({weekdayShort[lang][upcoming.dow]})
            </span>
          )}
        </div>
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {weekDates.map((iso) => {
            const dow = new Date(`${iso}T12:00:00`).getDay();
            const trained = state.workoutLogs.some((w) => w.date === iso && w.completed);
            const rest = state.fitness.restDays.includes(dow);
            const scheduled = !rest && getPlansForWeekday(state.workoutPlans, dow).length > 0;
            const isToday = iso === today;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => onNavigateTab(trained ? 'history' : 'plan')}
                className={`min-h-[64px] rounded-2xl flex flex-col items-center justify-center gap-1 border transition-colors cursor-pointer ${
                  trained
                    ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]/90 dark:border-emerald-400/40'
                    : isToday
                    ? 'bg-emerald-500/10 border-emerald-600/40 text-slate-900 dark:text-white'
                    : rest
                    ? 'bg-slate-100/70 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/[0.07] text-slate-500 dark:text-slate-400'
                    : scheduled
                    ? 'bg-white/70 dark:bg-white/[0.05] border-emerald-500/25 text-slate-800 dark:text-slate-200'
                    : 'bg-transparent border-slate-200/70 dark:border-white/[0.06] text-slate-500 dark:text-slate-400'
                }`}
              >
                <span className="text-[10px] font-medium">{shortDayLabel(iso, lang)}</span>
                {trained ? (
                  <Check className="w-4 h-4" />
                ) : rest ? (
                  <Moon className="w-3.5 h-3.5 opacity-75" />
                ) : (
                  <span className="text-xs font-semibold tabular-nums">{Number(iso.slice(8, 10))}</span>
                )}
                <span className="text-[10px] opacity-80">
                  {trained
                    ? lang === 'uz'
                      ? 'OK'
                      : 'Done'
                    : rest
                    ? lang === 'uz'
                      ? 'Dam'
                      : 'Rest'
                    : scheduled
                    ? lang === 'uz'
                      ? 'Reja'
                      : 'Plan'
                    : '—'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Muscle Anatomy Overview */}
      <MuscleAnatomyDiagram
        highlightedGroups={todayTargetMuscles}
        lang={lang}
        title={
          todayTargetMuscles.length > 0
            ? lang === 'uz'
              ? 'Bugungi faol mushak guruhlari'
              : 'Today’s targeted muscles'
            : lang === 'uz'
            ? 'Mushaklar anatomiyasi xaritasi'
            : 'Interactive muscle map'
        }
        subtitle={
          todayTargetMuscles.length > 0
            ? lang === 'uz'
              ? 'Rejangiz boʻyicha ishlaydigan zonalar yashil rangda belgilangan'
              : 'Muscles emphasized by today’s scheduled plan are highlighted'
            : lang === 'uz'
            ? 'Old va orqa mushak guruhlarini bosib koʻrishingiz mumkin'
            : 'Explore anterior and posterior muscle groups'
        }
      />

      {/* Hydration + Recovery + Quick Progress Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-surface rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {lang === 'uz' ? 'Suv ichish' : 'Hydration'}
              </p>
              <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {todayWater} <span className="text-xs font-normal text-slate-500">ml</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('hydration')}
              aria-label="Open hydration tracker"
              className="min-w-[38px] min-h-[38px] rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 flex items-center justify-center cursor-pointer"
            >
              <Droplets className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            {presets.map((ml) => (
              <button
                key={ml}
                type="button"
                onClick={() => onUpdate((prev) => appendWaterEntry(prev, today, ml))}
                className="flex-1 min-h-[38px] rounded-xl border border-slate-200 dark:border-white/10 bg-white/60 dark:bg-white/[0.04] hover:bg-emerald-500/10 text-xs font-medium tabular-nums text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                +{ml}
              </button>
            ))}
          </div>
        </div>

        <div className="glass-surface rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {lang === 'uz' ? 'Tiklanish va dam' : 'Recovery & rest'}
              </p>
              <p className="text-base font-semibold text-slate-900 dark:text-white mt-1 tabular-nums">
                {todayRecovery
                  ? `${todayRecovery.sleepHours ? `${todayRecovery.sleepHours}h` : '—'} · ${lang === 'uz' ? 'Energiya' : 'Energy'} ${todayRecovery.energyLevel ?? '—'}/5`
                  : lang === 'uz'
                  ? 'Bugungi holat kiritilmagan'
                  : 'Not logged yet today'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('recovery')}
              aria-label="Open recovery journal"
              className="min-w-[38px] min-h-[38px] rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300 flex items-center justify-center cursor-pointer"
            >
              <Moon className="w-4 h-4" />
            </button>
          </div>
          {todayRecovery?.painFlag ? (
            <p className="text-xs text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {lang === 'uz'
                ? 'Ogʻriq qayd etilgan — mashgʻulotni yengillashtiring yoki dam oling.'
                : 'Pain noted — prioritize rest rather than pushing through pain.'}
            </p>
          ) : (
            <button
              type="button"
              onClick={() => onNavigateTab('recovery')}
              className="text-xs font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 cursor-pointer self-start"
            >
              {lang === 'uz' ? 'Uyqu va energiyani yozish' : 'Log sleep & energy'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="glass-surface rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {lang === 'uz' ? 'Umumiy oʻsish' : 'Progress summary'}
              </p>
              <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {state.workoutLogs.filter((w) => w.completed).length}
                <span className="text-xs font-normal text-slate-500 ml-1.5">
                  {lang === 'uz' ? 'jami sessiya' : 'total sessions'}
                </span>
              </p>
            </div>
            <Flame className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab('progress')}
              className="text-xs font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 cursor-pointer"
            >
              {lang === 'uz' ? 'Statistika' : 'View progress'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <button
              type="button"
              onClick={() => onNavigateTab('nutrition')}
              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
            >
              {lang === 'uz' ? 'Ovqatlanish' : 'Nutrition'}
            </button>
          </div>
        </div>
      </div>

      {/* Recent Workout History Shortcut */}
      <div className="glass-surface rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
            <History className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            {lang === 'uz' ? 'Soʻnggi mashgʻulotlar' : 'Recent workouts'}
          </h3>
          <button
            type="button"
            onClick={() => onNavigateTab('history')}
            className="text-xs font-medium text-emerald-700 dark:text-emerald-400 cursor-pointer"
          >
            {lang === 'uz' ? 'Barchasi' : 'All history'}
          </button>
        </div>
        {recentLogs.length === 0 ? (
          <div className="py-6 text-center space-y-2">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {lang === 'uz' ? 'Hali mashgʻulotlar yozilmagan' : 'No workouts recorded yet'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'uz'
                ? 'Birinchi mashgʻulotingizni tugatganingizdan soʻng bu yerda real tarix koʻrinadi.'
                : 'Your completed training sessions will appear here automatically.'}
            </p>
            <button type="button" onClick={() => onStartPlan()} className={`${secondaryBtnCls} mt-1`}>
              <Plus className="w-4 h-4" />
              {lang === 'uz' ? 'Birinchi mashgʻulot' : 'Start first workout'}
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200/70 dark:divide-white/[0.07]">
            {recentLogs.map((log) => (
              <button
                key={log.id}
                type="button"
                onClick={() => onNavigateTab('history')}
                className="w-full py-3 flex items-center justify-between gap-3 text-left hover:opacity-85 cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {log.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                    {log.date} · {log.durationMin} {lang === 'uz' ? 'daq' : 'min'} · {log.exercises.length}{' '}
                    {lang === 'uz' ? 'mashq' : 'exercises'}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
