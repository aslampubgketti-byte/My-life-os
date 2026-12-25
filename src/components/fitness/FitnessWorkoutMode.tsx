import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  SkipForward,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import {
  ActiveWorkoutSession,
  AppDataState,
  ExerciseItem,
  WorkoutLog,
  WorkoutLogExercise,
  WorkoutPlan,
} from '../../types';
import {
  displayWeightNumber,
  formatDurationClock,
  getActiveElapsedSec,
  inputWeightToKg,
  sessionProgressPct,
} from '../../lib/fitnessUtils';
import {genId, todayISO} from '../../lib/utils';
import {
  ConfirmDialog,
  EmptyState,
  inputCls,
  labelCls,
  primaryBtnCls,
  secondaryBtnCls,
  Sheet,
} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  onFinished: () => void;
  onOpenPlan: () => void;
}

export function createSessionFromPlan(
  state: AppDataState,
  plan?: WorkoutPlan,
  customTitle?: string,
): ActiveWorkoutSession {
  const now = new Date().toISOString();
  const unitDefaultRest = state.fitness.settings.defaultRestSec || 60;
  const exercises: WorkoutLogExercise[] = plan
    ? plan.exercises.map((pe) => {
        const meta = state.exercises.find((e) => e.id === pe.exerciseId);
        return {
          exerciseId: pe.exerciseId,
          exerciseName: meta?.name || pe.exerciseId,
          restSec: pe.restSec || meta?.defaultRestSec || unitDefaultRest,
          notes: pe.notes || '',
          sets: Array.from({length: Math.max(1, pe.sets)}, () => ({
            reps: parseInt(pe.reps, 10) || 10,
            weightKg: pe.targetWeightKg ?? 0,
            completed: false,
            skipped: false,
          })),
        };
      })
    : [];

  return {
    id: genId('ws'),
    planId: plan?.id,
    title:
      customTitle?.trim() ||
      plan?.name ||
      (state.settings.language === 'uz' ? 'Erkin mashgʻulot' : 'Free workout'),
    date: todayISO(),
    startedAt: now,
    totalPausedSec: 0,
    exercises,
    notes: plan?.notes || '',
    restDurationSec: unitDefaultRest,
    updatedAt: now,
  };
}

export const FitnessWorkoutMode: React.FC<Props> = ({state, onUpdate, onFinished, onOpenPlan}) => {
  const lang = state.settings.language;
  const unit = state.fitness.settings.unit;
  const session = state.fitness.activeSession;

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [addExOpen, setAddExOpen] = useState(false);
  const [exQuery, setExQuery] = useState('');
  const [discardOpen, setDiscardOpen] = useState(false);
  const [customTitle, setCustomTitle] = useState('');

  // Live 1s ticker while a session is active (for workout elapsed + rest timer)
  useEffect(() => {
    if (!session) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [session?.id, session?.pausedAt, session?.restTimerEndAt]);

  const mutateSession = (updater: (cur: ActiveWorkoutSession) => ActiveWorkoutSession) => {
    onUpdate((prev) => {
      if (!prev.fitness.activeSession) return prev;
      const next = updater(prev.fitness.activeSession);
      return {
        ...prev,
        fitness: {
          ...prev.fitness,
          activeSession: {...next, updatedAt: new Date().toISOString()},
        },
      };
    });
  };

  const progress = useMemo(
    () => (session ? sessionProgressPct(session) : {done: 0, total: 0, pct: 0}),
    [session],
  );

  const elapsedSec = session ? getActiveElapsedSec(session, nowMs) : 0;

  const restRemainingSec = (() => {
    if (!session) return 0;
    if (session.restPausedRemainingSec !== undefined) return Math.max(0, session.restPausedRemainingSec);
    if (session.restTimerEndAt) return Math.max(0, Math.ceil((session.restTimerEndAt - nowMs) / 1000));
    return 0;
  })();

  const isRestRunning = Boolean(session?.restTimerEndAt && session.restPausedRemainingSec === undefined && restRemainingSec > 0);
  const isRestPaused = Boolean(session?.restPausedRemainingSec !== undefined && session.restPausedRemainingSec > 0);

  const filteredExercises = useMemo(() => {
    const q = exQuery.trim().toLowerCase();
    return state.exercises.filter(
      (e) =>
        !q ||
        e.name.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        (e.muscleGroups || []).some((m) => m.toLowerCase().includes(q)),
    );
  }, [state.exercises, exQuery]);

  const startRest = (seconds: number) => {
    const clean = Math.max(10, Math.min(600, Math.round(seconds)));
    mutateSession((cur) => ({
      ...cur,
      restDurationSec: clean,
      restTimerEndAt: Date.now() + clean * 1000,
      restPausedRemainingSec: undefined,
    }));
  };

  const togglePauseRest = () => {
    if (!session) return;
    if (isRestRunning) {
      mutateSession((cur) => ({
        ...cur,
        restTimerEndAt: undefined,
        restPausedRemainingSec: restRemainingSec,
      }));
    } else if (isRestPaused) {
      const rem = session.restPausedRemainingSec ?? session.restDurationSec;
      mutateSession((cur) => ({
        ...cur,
        restTimerEndAt: Date.now() + rem * 1000,
        restPausedRemainingSec: undefined,
      }));
    } else {
      startRest(session.restDurationSec || state.fitness.settings.defaultRestSec || 60);
    }
  };

  const resetRest = () => {
    mutateSession((cur) => ({
      ...cur,
      restTimerEndAt: undefined,
      restPausedRemainingSec: undefined,
    }));
  };

  const toggleWorkoutPause = () => {
    if (!session) return;
    if (session.pausedAt) {
      const pausedSec = Math.max(0, Math.floor((Date.now() - new Date(session.pausedAt).getTime()) / 1000));
      mutateSession((cur) => ({
        ...cur,
        pausedAt: undefined,
        totalPausedSec: (cur.totalPausedSec || 0) + pausedSec,
      }));
    } else {
      mutateSession((cur) => ({
        ...cur,
        pausedAt: new Date().toISOString(),
      }));
    }
  };

  const addExerciseToSession = (ex: ExerciseItem) => {
    mutateSession((cur) => ({
      ...cur,
      exercises: [
        ...cur.exercises,
        {
          exerciseId: ex.id,
          exerciseName: ex.name,
          restSec: ex.defaultRestSec || cur.restDurationSec || 60,
          notes: '',
          sets: Array.from({length: Math.max(1, ex.defaultSets || 3)}, () => ({
            reps: parseInt(ex.defaultReps, 10) || 10,
            weightKg: 0,
            completed: false,
            skipped: false,
          })),
        },
      ],
    }));
    setAddExOpen(false);
    setExQuery('');
  };

  const moveExercise = (idx: number, dir: -1 | 1) => {
    mutateSession((cur) => {
      const next = [...cur.exercises];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return cur;
      [next[idx], next[target]] = [next[target], next[idx]];
      return {...cur, exercises: next};
    });
  };

  const removeExercise = (idx: number) => {
    mutateSession((cur) => ({
      ...cur,
      exercises: cur.exercises.filter((_, i) => i !== idx),
    }));
  };

  const addSet = (exIdx: number) => {
    mutateSession((cur) => {
      const next = cur.exercises.map((ex, i) => {
        if (i !== exIdx) return ex;
        const last = ex.sets[ex.sets.length - 1];
        return {
          ...ex,
          sets: [
            ...ex.sets,
            {
              reps: last?.reps ?? 10,
              weightKg: last?.weightKg ?? 0,
              completed: false,
              skipped: false,
            },
          ],
        };
      });
      return {...cur, exercises: next};
    });
  };

  const removeSet = (exIdx: number, sIdx: number) => {
    mutateSession((cur) => ({
      ...cur,
      exercises: cur.exercises.map((ex, i) =>
        i === exIdx && ex.sets.length > 1
          ? {...ex, sets: ex.sets.filter((_, j) => j !== sIdx)}
          : ex,
      ),
    }));
  };

  const updateSetField = (
    exIdx: number,
    sIdx: number,
    patch: Partial<{reps: number; weightKg: number; completed: boolean; skipped: boolean}>,
  ) => {
    mutateSession((cur) => {
      const next = cur.exercises.map((ex, i) => {
        if (i !== exIdx) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s, j) => (j === sIdx ? {...s, ...patch} : s)),
        };
      });
      const autoRest =
        patch.completed === true && !patch.skipped
          ? cur.exercises[exIdx]?.restSec || cur.restDurationSec || state.fitness.settings.defaultRestSec || 60
          : null;
      return {
        ...cur,
        exercises: next,
        ...(autoRest
          ? {
              restDurationSec: autoRest,
              restTimerEndAt: Date.now() + autoRest * 1000,
              restPausedRemainingSec: undefined,
            }
          : {}),
      };
    });
  };

  const handleFinish = () => {
    if (!session) return;
    const durationMin = Math.max(1, Math.round(elapsedSec / 60));
    const log: WorkoutLog = {
      id: genId('wl'),
      date: session.date,
      planId: session.planId,
      title: session.title.trim() || (lang === 'uz' ? 'Mashgʻulot' : 'Workout'),
      durationMin,
      exercises: session.exercises,
      notes: session.notes.trim(),
      completed: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({
      ...prev,
      workoutLogs: [log, ...prev.workoutLogs],
      fitness: {...prev.fitness, activeSession: null},
    }));
    onFinished();
  };

  const handleDiscard = () => {
    onUpdate((prev) => ({
      ...prev,
      fitness: {...prev.fitness, activeSession: null},
    }));
    setDiscardOpen(false);
  };

  const startNewFromPlan = (plan?: WorkoutPlan) => {
    const next = createSessionFromPlan(state, plan, customTitle);
    onUpdate((prev) => ({
      ...prev,
      fitness: {...prev.fitness, activeSession: next},
    }));
    setCustomTitle('');
  };

  if (!session) {
    const plans = state.workoutPlans.filter((p) => !p.isRestDay);
    return (
      <div className="space-y-4">
        <div className="fitness-hero-ambient rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {lang === 'uz' ? 'Mashgʻulot rejimi' : 'Workout mode'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300/85">
              {lang === 'uz'
                ? 'Rejangizdan boshlang yoki erkin sessiya oching. Har bir oʻzgarish avtomatik saqlanadi.'
                : 'Start from a saved plan or begin a blank session. Progress auto-saves after every action.'}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder={
                lang === 'uz'
                  ? 'Erkin mashgʻulot nomi (ixtiyoriy)'
                  : 'Custom session title (optional)'
              }
              className={inputCls}
            />
            <button type="button" onClick={() => startNewFromPlan()} className={primaryBtnCls}>
              <Play className="w-4 h-4" />
              {lang === 'uz' ? 'Erkin boshlash' : 'Start blank'}
            </button>
          </div>
        </div>

        <div className="glass-surface rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? 'Saqlangan rejadan boshlash' : 'Start from saved plan'}
            </h3>
            <button
              type="button"
              onClick={onOpenPlan}
              className="text-xs font-medium text-emerald-700 dark:text-emerald-400 cursor-pointer"
            >
              {lang === 'uz' ? 'Rejani boshqarish' : 'Manage plans'}
            </button>
          </div>

          {plans.length === 0 ? (
            <EmptyState
              title={lang === 'uz' ? 'Hali mashgʻulot rejalari yoʻq' : 'No workout plans yet'}
              description={
                lang === 'uz'
                  ? 'Haftalik rejangizni tuzishingiz yoki yuqoridan erkin mashgʻulot boshlashingiz mumkin.'
                  : 'Create a custom weekly schedule or start a blank workout above.'
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {plans.map((plan) => (
                <div
                  key={plan.id}
                  className="rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-white/60 dark:bg-white/[0.03] p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {plan.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                      {plan.exercises.length} {lang === 'uz' ? 'mashq' : 'exercises'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => startNewFromPlan(plan)}
                    className={primaryBtnCls}
                  >
                    <Play className="w-4 h-4" />
                    {lang === 'uz' ? 'Boshlash' : 'Start'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Live Session Header & Progress Bar */}
      <div className="fitness-hero-ambient rounded-3xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <input
              type="text"
              value={session.title}
              onChange={(e) => mutateSession((cur) => ({...cur, title: e.target.value}))}
              aria-label={lang === 'uz' ? 'Mashgʻulot nomi' : 'Session title'}
              className="w-full bg-transparent text-xl font-bold tracking-tight text-slate-900 dark:text-white focus:outline-none focus:underline"
            />
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
              <span>{session.date}</span>
              <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                {formatDurationClock(elapsedSec)}
                {session.pausedAt ? (lang === 'uz' ? ' · Pauza' : ' · Paused') : ''}
              </span>
              <span>
                {progress.done}/{progress.total} {lang === 'uz' ? 'set bajarildi' : 'sets completed'} ({progress.pct}%)
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button type="button" onClick={toggleWorkoutPause} className={secondaryBtnCls}>
              {session.pausedAt ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              {session.pausedAt
                ? lang === 'uz'
                  ? 'Davom ettirish'
                  : 'Resume'
                : lang === 'uz'
                ? 'Pauza'
                : 'Pause'}
            </button>
            <button type="button" onClick={handleFinish} className={primaryBtnCls}>
              <Check className="w-4 h-4" />
              {lang === 'uz' ? 'Yakunlash' : 'Finish'}
            </button>
          </div>
        </div>

        <div className="h-2 rounded-full bg-slate-900/10 dark:bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-400 transition-all duration-300"
            style={{width: `${progress.pct}%`}}
          />
        </div>
      </div>

      {/* Rest Timer Panel */}
      <div className="glass-surface rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <Timer className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'uz' ? 'Dam olish taymeri' : 'Rest timer'}
            </p>
            <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white leading-tight">
              {formatDurationClock(
                isRestRunning || isRestPaused
                  ? restRemainingSec
                  : session.restDurationSec || state.fitness.settings.defaultRestSec || 60,
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[30, 60, 90, 120].map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => startRest(sec)}
              className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white/60 dark:bg-white/[0.04] hover:bg-emerald-500/10 text-xs font-medium tabular-nums text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              {sec}s
            </button>
          ))}
          <button
            type="button"
            onClick={togglePauseRest}
            className="min-h-[38px] px-3.5 rounded-xl bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-600 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            {isRestRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isRestRunning
              ? lang === 'uz'
                ? 'Pauza'
                : 'Pause'
              : isRestPaused
              ? lang === 'uz'
                ? 'Davom'
                : 'Resume'
              : lang === 'uz'
              ? 'Start'
              : 'Start'}
          </button>
          <button
            type="button"
            onClick={resetRest}
            aria-label={lang === 'uz' ? 'Taymerni tozalash' : 'Reset rest timer'}
            className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Exercises List */}
      <div className="space-y-3">
        {session.exercises.length === 0 ? (
          <div className="glass-surface rounded-3xl p-6">
            <EmptyState
              title={lang === 'uz' ? 'Mashqlar qoʻshilmagan' : 'No exercises added yet'}
              description={
                lang === 'uz'
                  ? 'Mashqlar kutubxonasidan istalgan mashqni qoʻshing.'
                  : 'Add exercises from your library to track sets and reps.'
              }
              action={
                <button type="button" onClick={() => setAddExOpen(true)} className={primaryBtnCls}>
                  <Plus className="w-4 h-4" />
                  {lang === 'uz' ? 'Mashq qoʻshish' : 'Add exercise'}
                </button>
              }
            />
          </div>
        ) : (
          session.exercises.map((ex, exIdx) => (
            <div key={`${ex.exerciseId}-${exIdx}`} className="glass-surface rounded-3xl p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white truncate">
                    {ex.exerciseName}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                    {lang === 'uz' ? 'Tavsiya dam:' : 'Rest:'} {ex.restSec || session.restDurationSec || 60}s
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={exIdx === 0}
                    onClick={() => moveExercise(exIdx, -1)}
                    aria-label="Move up"
                    className="min-h-[36px] min-w-[36px] rounded-xl bg-slate-100/80 dark:bg-white/[0.05] text-slate-600 dark:text-slate-300 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={exIdx === session.exercises.length - 1}
                    onClick={() => moveExercise(exIdx, 1)}
                    aria-label="Move down"
                    className="min-h-[36px] min-w-[36px] rounded-xl bg-slate-100/80 dark:bg-white/[0.05] text-slate-600 dark:text-slate-300 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeExercise(exIdx)}
                    aria-label="Remove exercise"
                    className="min-h-[36px] min-w-[36px] rounded-xl text-red-600 dark:text-red-400 hover:bg-red-500/10 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-[2.2rem_1fr_1fr_auto_auto_auto] gap-2 items-center text-[11px] font-medium text-slate-500 dark:text-slate-400 px-1">
                <span>#</span>
                <span>{lang === 'uz' ? 'Takror' : 'Reps'}</span>
                <span>{lang === 'uz' ? `Vazn (${unit})` : `Load (${unit})`}</span>
                <span className="sr-only">Done</span>
                <span className="sr-only">Skip</span>
                <span className="sr-only">Del</span>
              </div>

              <div className="space-y-2">
                {ex.sets.map((s, sIdx) => (
                  <div
                    key={sIdx}
                    className={`grid grid-cols-[2.2rem_1fr_1fr_auto_auto_auto] gap-2 items-center p-1.5 rounded-2xl border transition-colors ${
                      s.completed && !s.skipped
                        ? 'bg-emerald-500/10 border-emerald-500/30'
                        : s.skipped
                        ? 'bg-slate-200/50 dark:bg-white/[0.03] border-slate-300/60 dark:border-white/[0.06] opacity-70'
                        : 'bg-white/40 dark:bg-white/[0.02] border-slate-200/70 dark:border-white/[0.07]'
                    }`}
                  >
                    <span className="text-xs font-semibold tabular-nums text-center text-slate-600 dark:text-slate-300">
                      {sIdx + 1}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={500}
                      value={s.reps}
                      onChange={(e) =>
                        updateSetField(exIdx, sIdx, {reps: Math.max(0, Number(e.target.value) || 0)})
                      }
                      aria-label={`Set ${sIdx + 1} reps`}
                      className="min-h-[40px] px-2.5 rounded-xl bg-white dark:bg-[#0B0D10] border border-slate-200 dark:border-white/10 text-sm font-medium tabular-nums text-slate-900 dark:text-white"
                    />
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      step="0.5"
                      value={displayWeightNumber(s.weightKg, unit)}
                      onChange={(e) =>
                        updateSetField(exIdx, sIdx, {
                          weightKg: inputWeightToKg(Number(e.target.value) || 0, unit),
                        })
                      }
                      aria-label={`Set ${sIdx + 1} weight`}
                      className="min-h-[40px] px-2.5 rounded-xl bg-white dark:bg-[#0B0D10] border border-slate-200 dark:border-white/10 text-sm font-medium tabular-nums text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateSetField(exIdx, sIdx, {
                          completed: !s.completed || Boolean(s.skipped),
                          skipped: false,
                        })
                      }
                      aria-label={lang === 'uz' ? 'Bajarildi' : 'Complete set'}
                      className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                        s.completed && !s.skipped
                          ? 'bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-500 text-white'
                          : 'bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateSetField(exIdx, sIdx, {
                          skipped: !s.skipped,
                          completed: false,
                        })
                      }
                      aria-label={lang === 'uz' ? 'Oʻtkazib yuborish' : 'Skip set'}
                      className={`min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                        s.skipped
                          ? 'bg-amber-600 text-white'
                          : 'bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={ex.sets.length <= 1}
                      onClick={() => removeSet(exIdx, sIdx)}
                      aria-label="Remove set"
                      className="min-h-[40px] min-w-[32px] rounded-xl text-slate-400 hover:text-red-500 flex items-center justify-center disabled:opacity-25 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => addSet(exIdx)}
                className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {lang === 'uz' ? 'Set qoʻshish' : 'Add set'}
              </button>
            </div>
          ))
        )}
      </div>

      {/* Session Notes + Actions */}
      <div className="glass-surface rounded-3xl p-5 space-y-4">
        <div>
          <label className={labelCls}>
            {lang === 'uz' ? 'Mashgʻulot eslatmalari' : 'Session notes'}
          </label>
          <textarea
            rows={2}
            value={session.notes}
            onChange={(e) => mutateSession((cur) => ({...cur, notes: e.target.value}))}
            placeholder={
              lang === 'uz'
                ? 'Qanday oʻtdi, texnika yoki energiya haqida...'
                : 'How did it feel, form cues, energy...'
            }
            className={`${inputCls} resize-y`}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onClick={() => setAddExOpen(true)} className={secondaryBtnCls}>
            <Plus className="w-4 h-4" />
            {lang === 'uz' ? 'Mashq qoʻshish' : 'Add exercise'}
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDiscardOpen(true)}
              className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-red-700 dark:text-red-400 hover:bg-red-500/10 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              {lang === 'uz' ? 'Bekor qilish' : 'Discard'}
            </button>
            <button type="button" onClick={handleFinish} className={primaryBtnCls}>
              <Check className="w-4 h-4" />
              {lang === 'uz' ? 'Saqlash va yakunlash' : 'Finish & save'}
            </button>
          </div>
        </div>
      </div>

      {/* Add Exercise Sheet */}
      <Sheet
        open={addExOpen}
        title={lang === 'uz' ? 'Mashq qoʻshish' : 'Add exercise'}
        onClose={() => setAddExOpen(false)}
      >
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={exQuery}
            onChange={(e) => setExQuery(e.target.value)}
            placeholder={lang === 'uz' ? 'Mashq qidirish...' : 'Search exercises...'}
            className={`${inputCls} pl-10`}
          />
        </div>
        <div className="divide-y divide-slate-200/70 dark:divide-white/[0.07] max-h-[55vh] overflow-y-auto">
          {filteredExercises.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => addExerciseToSession(ex)}
              className="w-full py-3 flex items-center justify-between gap-3 text-left hover:opacity-80 cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                  {ex.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {ex.category} · {ex.defaultSets}×{ex.defaultReps}
                </p>
              </div>
              <Plus className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            </button>
          ))}
        </div>
      </Sheet>

      <ConfirmDialog
        open={discardOpen}
        title={lang === 'uz' ? 'Mashgʻulotni bekor qilasizmi?' : 'Discard active workout?'}
        description={
          lang === 'uz'
            ? 'Tugallanmagan ushbu mashgʻulot yozuvlari oʻchirib yuboriladi va tarixga saqlanmaydi.'
            : 'This unfinished session will be removed and will not be saved to your history.'
        }
        confirmLabel={lang === 'uz' ? 'Ha, bekor qilish' : 'Discard'}
        cancelLabel={lang === 'uz' ? 'Qaytish' : 'Keep training'}
        destructive
        onConfirm={handleDiscard}
        onCancel={() => setDiscardOpen(false)}
      />
    </div>
  );
};
