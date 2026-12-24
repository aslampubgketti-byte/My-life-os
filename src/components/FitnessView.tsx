import React, {useEffect, useMemo, useState} from 'react';
import {Check, Pencil, Play, Plus, RotateCcw, Timer, Trash2} from 'lucide-react';
import {
  AppDataState,
  BodyWeightEntry,
  ExerciseCategory,
  ExerciseItem,
  WorkoutLog,
  WorkoutLogExercise,
  WorkoutPlan,
  WorkoutPlanExercise,
} from '../types';
import {genId, getWeekDates, shortDayLabel, todayISO} from '../lib/utils';
import {copy, exerciseCategoryLabels, weekdayShort} from '../lib/i18n';
import {Card, ConfirmDialog, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

const EX_CATEGORIES: ExerciseCategory[] = [
  'chest',
  'back',
  'shoulders',
  'arms',
  'legs',
  'core',
  'neck',
  'calisthenics',
  'cardio',
];

export const FitnessView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const today = todayISO();
  const weekDates = useMemo(() => getWeekDates(today), [today]);

  const [subTab, setSubTab] = useState<'history' | 'plans' | 'exercises' | 'progress'>('history');
  const [exCatFilter, setExCatFilter] = useState<'all' | ExerciseCategory>('all');
  const [progExerciseId, setProgExerciseId] = useState<string>('');

  // Rest timer state
  const [restSeconds, setRestSeconds] = useState<number>(60);
  const [restRemaining, setRestRemaining] = useState<number>(0);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning || restRemaining <= 0) return;
    const id = window.setInterval(() => {
      setRestRemaining((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, restRemaining]);

  const startRest = (sec: number) => {
    setRestSeconds(sec);
    setRestRemaining(sec);
    setTimerRunning(true);
  };

  // Sheets
  const [logSheetOpen, setLogSheetOpen] = useState(false);
  const [planSheetOpen, setPlanSheetOpen] = useState(false);
  const [exSheetOpen, setExSheetOpen] = useState(false);
  const [weightSheetOpen, setWeightSheetOpen] = useState(false);

  const [editingEx, setEditingEx] = useState<ExerciseItem | null>(null);
  const [editingPlan, setEditingPlan] = useState<WorkoutPlan | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{kind: 'log' | 'plan' | 'ex' | 'weight'; id: string} | null>(null);

  // Workout Log Form
  const [logTitle, setLogTitle] = useState('');
  const [logDate, setLogDate] = useState(today);
  const [logDuration, setLogDuration] = useState(45);
  const [logNotes, setLogNotes] = useState('');
  const [logPlanId, setLogPlanId] = useState<string | undefined>(undefined);
  const [logExercises, setLogExercises] = useState<WorkoutLogExercise[]>([]);
  const [addLogExId, setAddLogExId] = useState(state.exercises[0]?.id ?? '');

  // Plan Form
  const [planName, setPlanName] = useState('');
  const [planDays, setPlanDays] = useState<number[]>([1, 3, 5]);
  const [planNotes, setPlanNotes] = useState('');
  const [planExercises, setPlanExercises] = useState<WorkoutPlanExercise[]>([]);
  const [addPlanExId, setAddPlanExId] = useState(state.exercises[0]?.id ?? '');

  // Exercise Form
  const [exName, setExName] = useState('');
  const [exCategory, setExCategory] = useState<ExerciseCategory>('chest');
  const [exSets, setExSets] = useState(3);
  const [exReps, setExReps] = useState('10-12');
  const [exRest, setExRest] = useState(60);
  const [exNotes, setExNotes] = useState('');

  // Weight Form
  const [wDate, setWDate] = useState(today);
  const [wKg, setWKg] = useState('');
  const [wNotes, setWNotes] = useState('');

  // Personal Records derived from actual workoutLogs
  const personalRecords = useMemo(() => {
    const map = new Map<string, {name: string; maxWeight: number; maxReps: number; bestVolume: number; date: string}>();
    for (const log of state.workoutLogs) {
      if (!log.completed) continue;
      for (const ex of log.exercises) {
        for (const s of ex.sets) {
          if (!s.completed) continue;
          const vol = s.reps * Math.max(1, s.weightKg);
          const cur = map.get(ex.exerciseId);
          if (!cur || s.weightKg > cur.maxWeight || (s.weightKg === cur.maxWeight && s.reps > cur.maxReps)) {
            map.set(ex.exerciseId, {
              name: ex.exerciseName,
              maxWeight: s.weightKg,
              maxReps: Math.max(cur?.maxReps ?? 0, s.reps),
              bestVolume: Math.max(cur?.bestVolume ?? 0, vol),
              date: log.date,
            });
          }
        }
      }
    }
    return Array.from(map.entries()).map(([id, data]) => ({id, ...data}));
  }, [state.workoutLogs]);

  const progressionPoints = useMemo(() => {
    const targetId = progExerciseId || personalRecords[0]?.id || '';
    if (!targetId) return [];
    const pts: {date: string; maxWeight: number; totalReps: number}[] = [];
    const sorted = [...state.workoutLogs].filter((w) => w.completed).sort((a, b) => a.date.localeCompare(b.date));
    for (const log of sorted) {
      const ex = log.exercises.find((e) => e.exerciseId === targetId);
      if (!ex) continue;
      const doneSets = ex.sets.filter((s) => s.completed);
      if (!doneSets.length) continue;
      pts.push({
        date: log.date,
        maxWeight: Math.max(...doneSets.map((s) => s.weightKg)),
        totalReps: doneSets.reduce((sum, s) => sum + s.reps, 0),
      });
    }
    return pts.slice(-10);
  }, [progExerciseId, personalRecords, state.workoutLogs]);

  const openStartWorkout = (plan?: WorkoutPlan) => {
    setLogDate(today);
    setLogDuration(45);
    setLogNotes('');
    if (plan) {
      setLogPlanId(plan.id);
      setLogTitle(plan.name);
      setLogExercises(
        plan.exercises.map((pe) => {
          const exInfo = state.exercises.find((e) => e.id === pe.exerciseId);
          return {
            exerciseId: pe.exerciseId,
            exerciseName: exInfo?.name ?? 'Mashq',
            sets: Array.from({length: Math.max(1, pe.sets)}, () => ({
              reps: parseInt(pe.reps, 10) || 10,
              weightKg: 0,
              completed: true,
            })),
          };
        }),
      );
    } else {
      setLogPlanId(undefined);
      setLogTitle(lang === 'uz' ? 'Bugungi mashgʻulot' : "Today's Workout");
      setLogExercises([]);
    }
    setLogSheetOpen(true);
  };

  const addExerciseToLog = () => {
    const info = state.exercises.find((e) => e.id === addLogExId);
    if (!info) return;
    setLogExercises((prev) => [
      ...prev,
      {
        exerciseId: info.id,
        exerciseName: info.name,
        sets: Array.from({length: Math.max(1, info.defaultSets)}, () => ({
          reps: parseInt(info.defaultReps, 10) || 10,
          weightKg: 0,
          completed: true,
        })),
      },
    ]);
  };

  const saveWorkoutLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!logTitle.trim()) return;
    const entry: WorkoutLog = {
      id: genId('wlog'),
      date: logDate,
      planId: logPlanId,
      title: logTitle.trim(),
      durationMin: Math.max(1, logDuration),
      exercises: logExercises,
      notes: logNotes.trim() || undefined,
      completed: true,
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({...prev, workoutLogs: [entry, ...prev.workoutLogs]}));
    setLogSheetOpen(false);
  };

  const openNewPlan = () => {
    setEditingPlan(null);
    setPlanName('');
    setPlanDays([1, 3, 5]);
    setPlanNotes('');
    setPlanExercises([]);
    setPlanSheetOpen(true);
  };

  const openEditPlan = (p: WorkoutPlan) => {
    setEditingPlan(p);
    setPlanName(p.name);
    setPlanDays(p.daysOfWeek);
    setPlanNotes(p.notes ?? '');
    setPlanExercises(p.exercises);
    setPlanSheetOpen(true);
  };

  const savePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!planName.trim()) return;
    onUpdate((prev) => {
      if (editingPlan) {
        return {
          ...prev,
          workoutPlans: prev.workoutPlans.map((p) =>
            p.id === editingPlan.id
              ? {...p, name: planName.trim(), daysOfWeek: planDays, notes: planNotes.trim() || undefined, exercises: planExercises}
              : p,
          ),
        };
      }
      const next: WorkoutPlan = {
        id: genId('plan'),
        name: planName.trim(),
        daysOfWeek: planDays,
        notes: planNotes.trim() || undefined,
        exercises: planExercises,
        createdAt: new Date().toISOString(),
      };
      return {...prev, workoutPlans: [...prev.workoutPlans, next]};
    });
    setPlanSheetOpen(false);
  };

  const openNewExercise = () => {
    setEditingEx(null);
    setExName('');
    setExCategory('chest');
    setExSets(3);
    setExReps('10-12');
    setExRest(60);
    setExNotes('');
    setExSheetOpen(true);
  };

  const openEditExercise = (ex: ExerciseItem) => {
    setEditingEx(ex);
    setExName(ex.name);
    setExCategory(ex.category);
    setExSets(ex.defaultSets);
    setExReps(ex.defaultReps);
    setExRest(ex.defaultRestSec);
    setExNotes(ex.notes ?? '');
    setExSheetOpen(true);
  };

  const saveExercise = (e: React.FormEvent) => {
    e.preventDefault();
    if (!exName.trim()) return;
    onUpdate((prev) => {
      if (editingEx) {
        return {
          ...prev,
          exercises: prev.exercises.map((x) =>
            x.id === editingEx.id
              ? {...x, name: exName.trim(), category: exCategory, defaultSets: exSets, defaultReps: exReps, defaultRestSec: exRest, notes: exNotes.trim() || undefined}
              : x,
          ),
        };
      }
      const next: ExerciseItem = {
        id: genId('ex'),
        name: exName.trim(),
        category: exCategory,
        defaultSets: exSets,
        defaultReps: exReps,
        defaultRestSec: exRest,
        notes: exNotes.trim() || undefined,
        isCustom: true,
      };
      return {...prev, exercises: [next, ...prev.exercises]};
    });
    setExSheetOpen(false);
  };

  const saveWeight = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(wKg);
    if (!Number.isFinite(num) || num <= 20 || num > 300) return;
    const entry: BodyWeightEntry = {id: genId('bw'), date: wDate, weightKg: num, notes: wNotes.trim() || undefined};
    onUpdate((prev) => ({
      ...prev,
      bodyWeights: [entry, ...prev.bodyWeights].sort((a, b) => b.date.localeCompare(a.date)),
    }));
    setWKg('');
    setWNotes('');
    setWeightSheetOpen(false);
  };

  const filteredExercises = useMemo(
    () => state.exercises.filter((e) => exCatFilter === 'all' || e.category === exCatFilter),
    [state.exercises, exCatFilter],
  );

  const sortedWeights = useMemo(
    () => [...state.bodyWeights].sort((a, b) => b.date.localeCompare(a.date)),
    [state.bodyWeights],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Barqaror va xavfsiz mashgʻulot' : 'Safe, consistent physical training'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
            {lang === 'uz' ? 'Sport va fitness' : 'Fitness Tracker'}
          </h1>
        </div>
        <button type="button" onClick={() => openStartWorkout()} className={primaryBtnCls}>
          <Plus className="w-4 h-4" />
          {lang === 'uz' ? 'Mashgʻulot yozish' : 'Log workout'}
        </button>
      </div>

      {/* Weekly Calendar Strip + Rest Timer */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-4 lg:col-span-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
            {lang === 'uz' ? 'Haftalik mashgʻulot taqvimi' : 'Weekly training calendar'}
          </p>
          <div className="grid grid-cols-7 gap-1.5">
            {weekDates.map((iso) => {
              const trained = state.workoutLogs.some((w) => w.date === iso && w.completed);
              const isToday = iso === today;
              return (
                <div
                  key={iso}
                  className={`min-h-[56px] rounded-xl flex flex-col items-center justify-center gap-1 border ${
                    trained
                      ? 'bg-[#14532D] border-[#14532D] text-white dark:bg-emerald-600 dark:border-emerald-600'
                      : isToday
                      ? 'border-slate-400 dark:border-slate-500 bg-slate-50 dark:bg-white/5 text-slate-900 dark:text-slate-100'
                      : 'border-slate-200 dark:border-[#262C36] text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span className="text-[10px] font-medium">{shortDayLabel(iso, lang)}</span>
                  {trained ? <Check className="w-4 h-4" /> : <span className="text-xs tabular-nums">{Number(iso.slice(8, 10))}</span>}
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Timer className="w-3.5 h-3.5" />
              {lang === 'uz' ? 'Dam olish taymeri' : 'Rest timer'}
            </span>
            <span className="font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {Math.floor(restRemaining / 60)}:{String(restRemaining % 60).padStart(2, '0')}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {[45, 60, 90, 120].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => startRest(sec)}
                className={`flex-1 min-h-[38px] rounded-lg text-xs font-medium tabular-nums border cursor-pointer transition-colors ${
                  restSeconds === sec && timerRunning
                    ? 'bg-[#14532D] border-[#14532D] text-white dark:bg-emerald-600'
                    : 'border-slate-200 dark:border-[#262C36] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5'
                }`}
              >
                {sec}s
              </button>
            ))}
            {timerRunning && (
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setRestRemaining(0);
                }}
                aria-label="Reset timer"
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-[#262C36] text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </Card>
      </div>

      {/* Sub-tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-white/5 overflow-x-auto">
        {(
          [
            {id: 'history', uz: 'Tarix', en: 'History'},
            {id: 'plans', uz: 'Rejalar', en: 'Plans'},
            {id: 'exercises', uz: 'Mashqlar', en: 'Exercises'},
            {id: 'progress', uz: 'Rekord va vazn', en: 'PRs & Weight'},
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`min-h-[38px] px-4 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              subTab === tab.id
                ? 'bg-white dark:bg-[#161B22] text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {lang === 'uz' ? tab.uz : tab.en}
          </button>
        ))}
      </div>

      {subTab === 'history' && (
        <div className="space-y-3">
          {state.workoutLogs.length === 0 ? (
            <Card>
              <EmptyState
                title={lang === 'uz' ? 'Mashgʻulotlar tarixi boʻsh' : 'No logged workouts yet'}
                description={
                  lang === 'uz'
                    ? 'Birinchi mashgʻulotingizni yozing yoki tayyor reja tuzing.'
                    : 'Log your first training session or create a custom plan.'
                }
                action={
                  <button type="button" onClick={() => openStartWorkout()} className={secondaryBtnCls}>
                    <Plus className="w-4 h-4" />
                    {lang === 'uz' ? 'Mashgʻulot yozish' : 'Log workout'}
                  </button>
                }
              />
            </Card>
          ) : (
            state.workoutLogs.map((log) => (
              <Card key={log.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{log.title}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {log.date} · {log.durationMin} {t.minutesShort} · {log.exercises.length}{' '}
                      {lang === 'uz' ? 'mashq' : 'exercises'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({kind: 'log', id: log.id})}
                    className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                {log.exercises.length > 0 && (
                  <div className="divide-y divide-slate-100 dark:divide-[#262C36] border-t border-slate-100 dark:border-[#262C36] pt-1">
                    {log.exercises.map((ex, i) => (
                      <div key={`${ex.exerciseId}-${i}`} className="py-1.5 flex items-center justify-between text-xs gap-2">
                        <span className="text-slate-800 dark:text-slate-200 font-medium truncate">{ex.exerciseName}</span>
                        <span className="text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                          {ex.sets
                            .filter((s) => s.completed)
                            .map((s) => (s.weightKg > 0 ? `${s.weightKg}kg×${s.reps}` : `${s.reps}`))
                            .join(', ') || '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {log.notes && <p className="text-xs text-slate-500 dark:text-slate-400">{log.notes}</p>}
              </Card>
            ))
          )}
        </div>
      )}

      {subTab === 'plans' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button type="button" onClick={openNewPlan} className={secondaryBtnCls}>
              <Plus className="w-4 h-4" />
              {lang === 'uz' ? 'Yangi reja' : 'Create plan'}
            </button>
          </div>
          {state.workoutPlans.length === 0 ? (
            <Card>
              <EmptyState
                title={lang === 'uz' ? 'Hali mashgʻulot rejalari yoʻq' : 'No workout plans yet'}
                description={
                  lang === 'uz'
                    ? 'Haftalik dastur tuzing (masalan: Yuqori tana, Oyoqlar, Kardio).'
                    : 'Create reusable templates like Upper Body, Legs, or Calisthenics.'
                }
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {state.workoutPlans.map((plan) => (
                <Card key={plan.id} className="p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{plan.name}</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {plan.daysOfWeek.map((d) => weekdayShort[lang][d]).join(', ') || '—'} · {plan.exercises.length}{' '}
                          {lang === 'uz' ? 'mashq' : 'exercises'}
                        </p>
                      </div>
                      <div className="flex items-center">
                        <button
                          type="button"
                          onClick={() => openEditPlan(plan)}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({kind: 'plan', id: plan.id})}
                          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <ul className="mt-2.5 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                      {plan.exercises.map((pe, idx) => {
                        const info = state.exercises.find((e) => e.id === pe.exerciseId);
                        return (
                          <li key={idx} className="flex justify-between tabular-nums">
                            <span className="truncate">{info?.name ?? pe.exerciseId}</span>
                            <span className="shrink-0 ml-2">
                              {pe.sets}×{pe.reps}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                  <button type="button" onClick={() => openStartWorkout(plan)} className={primaryBtnCls}>
                    <Play className="w-3.5 h-3.5" />
                    {lang === 'uz' ? 'Reja bilan boshlash' : 'Start session'}
                  </button>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'exercises' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
              <button
                type="button"
                onClick={() => setExCatFilter('all')}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  exCatFilter === 'all'
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5'
                }`}
              >
                {lang === 'uz' ? 'Barchasi' : 'All'}
              </button>
              {EX_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setExCatFilter(cat)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    exCatFilter === cat
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5'
                  }`}
                >
                  {exerciseCategoryLabels[lang][cat]}
                </button>
              ))}
            </div>
            <button type="button" onClick={openNewExercise} className={secondaryBtnCls}>
              <Plus className="w-4 h-4" />
              {lang === 'uz' ? 'Mashq qoʻshish' : 'Add exercise'}
            </button>
          </div>

          <Card className="divide-y divide-slate-100 dark:divide-[#262C36]">
            {filteredExercises.map((ex) => (
              <div key={ex.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{ex.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {exerciseCategoryLabels[lang][ex.category]} · {ex.defaultSets}×{ex.defaultReps} · {ex.defaultRestSec}s
                  </p>
                  {ex.notes && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{ex.notes}</p>}
                </div>
                <div className="flex items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditExercise(ex)}
                    className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({kind: 'ex', id: ex.id})}
                    className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </Card>
        </div>
      )}

      {subTab === 'progress' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Personal Records & Progression */}
          <Card className="p-5 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? 'Shaxsiy rekordlar va oʻsish' : 'Personal Records & Progression'}
            </h2>
            {personalRecords.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'uz'
                  ? 'Rekordlarni koʻrish uchun mashgʻulotlarni kiriting.'
                  : 'Complete and log workouts to track personal records.'}
              </p>
            ) : (
              <>
                <div className="divide-y divide-slate-100 dark:divide-[#262C36]">
                  {personalRecords.slice(0, 8).map((pr) => (
                    <button
                      key={pr.id}
                      type="button"
                      onClick={() => setProgExerciseId(pr.id)}
                      className={`w-full py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer ${
                        (progExerciseId || personalRecords[0]?.id) === pr.id
                          ? 'text-[#14532D] dark:text-emerald-400 font-semibold'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <span className="text-sm truncate">{pr.name}</span>
                      <span className="text-xs tabular-nums shrink-0 text-slate-500 dark:text-slate-400">
                        {pr.maxWeight > 0 ? `${pr.maxWeight} kg · ` : ''}
                        {pr.maxReps} {lang === 'uz' ? 'takror' : 'reps'}
                      </span>
                    </button>
                  ))}
                </div>
                {progressionPoints.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 dark:border-[#262C36]">
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                      {lang === 'uz' ? 'Soʻnggi mashgʻulotlar (maks vazn / jami takror)' : 'Recent sessions (volume bars)'}
                    </p>
                    <div className="flex items-end gap-2 h-20">
                      {progressionPoints.map((pt, idx) => {
                        const maxVal = Math.max(...progressionPoints.map((p) => (p.maxWeight > 0 ? p.maxWeight : p.totalReps)), 1);
                        const val = pt.maxWeight > 0 ? pt.maxWeight : pt.totalReps;
                        return (
                          <div key={`${pt.date}-${idx}`} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                            <span className="text-[10px] tabular-nums text-slate-500 dark:text-slate-400">{val}</span>
                            <div
                              className="w-full max-w-[24px] rounded-t-md bg-[#14532D] dark:bg-emerald-500"
                              style={{height: `${Math.max(12, Math.round((val / maxVal) * 56))}px`}}
                            />
                            <span className="text-[9px] tabular-nums text-slate-400">{pt.date.slice(5)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </Card>

          {/* Bodyweight Log */}
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'uz' ? 'Tana vazni jurnali' : 'Bodyweight Log'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'uz' ? 'Faqat shaxsiy kuzatuv uchun — taqqoslashsiz.' : 'Personal health tracking only — no rankings.'}
                </p>
              </div>
              <button type="button" onClick={() => setWeightSheetOpen(true)} className={secondaryBtnCls}>
                <Plus className="w-4 h-4" />
                {t.add}
              </button>
            </div>
            {sortedWeights.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.noData}</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-[#262C36]">
                {sortedWeights.slice(0, 12).map((bw) => (
                  <li key={bw.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">{bw.weightKg} kg</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {bw.date}
                        {bw.notes ? ` · ${bw.notes}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({kind: 'weight', id: bw.id})}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {/* Log Workout Sheet */}
      <Sheet open={logSheetOpen} title={lang === 'uz' ? 'Mashgʻulotni qayd etish' : 'Log Workout'} onClose={() => setLogSheetOpen(false)}>
        <form onSubmit={saveWorkoutLog} className="space-y-4">
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Nomi' : 'Title'} *</label>
            <input className={inputCls} value={logTitle} onChange={(e) => setLogTitle(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Sana' : 'Date'}</label>
              <input type="date" className={inputCls} value={logDate} onChange={(e) => setLogDate(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Davomiyligi (daq)' : 'Duration (min)'}</label>
              <input type="number" min={1} className={inputCls} value={logDuration} onChange={(e) => setLogDuration(Number(e.target.value))} />
            </div>
          </div>

          <div className="space-y-2">
            <label className={labelCls}>{lang === 'uz' ? 'Mashq qoʻshish' : 'Add exercise'}</label>
            <div className="flex gap-2">
              <select className={inputCls} value={addLogExId} onChange={(e) => setAddLogExId(e.target.value)}>
                {state.exercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
              <button type="button" onClick={addExerciseToLog} className={secondaryBtnCls}>
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {logExercises.map((ex, eIdx) => (
            <div key={`${ex.exerciseId}-${eIdx}`} className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E1116] border border-slate-200 dark:border-[#262C36] space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{ex.exerciseName}</p>
                <button
                  type="button"
                  onClick={() => setLogExercises((prev) => prev.filter((_, i) => i !== eIdx))}
                  className="text-xs text-red-700 dark:text-red-400 cursor-pointer"
                >
                  {t.delete}
                </button>
              </div>
              {ex.sets.map((s, sIdx) => (
                <div key={sIdx} className="grid grid-cols-[28px_1fr_1fr_36px] gap-2 items-center">
                  <span className="text-xs text-slate-400 tabular-nums">#{sIdx + 1}</span>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    className={`${inputCls} min-h-[38px] py-1.5 text-xs`}
                    placeholder="kg"
                    value={s.weightKg}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setLogExercises((prev) =>
                        prev.map((item, i) =>
                          i === eIdx ? {...item, sets: item.sets.map((st, j) => (j === sIdx ? {...st, weightKg: v} : st))} : item,
                        ),
                      );
                    }}
                  />
                  <input
                    type="number"
                    min={0}
                    className={`${inputCls} min-h-[38px] py-1.5 text-xs`}
                    placeholder={lang === 'uz' ? 'takror' : 'reps'}
                    value={s.reps}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setLogExercises((prev) =>
                        prev.map((item, i) =>
                          i === eIdx ? {...item, sets: item.sets.map((st, j) => (j === sIdx ? {...st, reps: v} : st))} : item,
                        ),
                      );
                    }}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setLogExercises((prev) =>
                        prev.map((item, i) =>
                          i === eIdx
                            ? {...item, sets: item.sets.map((st, j) => (j === sIdx ? {...st, completed: !st.completed} : st))}
                            : item,
                        ),
                      )
                    }
                    className={`min-h-[36px] w-9 rounded-lg border flex items-center justify-center cursor-pointer ${
                      s.completed
                        ? 'bg-[#14532D] border-[#14532D] text-white dark:bg-emerald-600'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {s.completed && <Check className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setLogExercises((prev) =>
                    prev.map((item, i) =>
                      i === eIdx
                        ? {...item, sets: [...item.sets, {reps: item.sets[item.sets.length - 1]?.reps ?? 10, weightKg: 0, completed: true}]}
                        : item,
                    ),
                  )
                }
                className="text-xs font-medium text-[#14532D] dark:text-emerald-400 cursor-pointer"
              >
                + {lang === 'uz' ? 'Set qoʻshish' : 'Add set'}
              </button>
            </div>
          ))}

          <div>
            <label className={labelCls}>{t.notes}</label>
            <textarea className={`${inputCls} min-h-[72px]`} value={logNotes} onChange={(e) => setLogNotes(e.target.value)} />
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setLogSheetOpen(false)} className={secondaryBtnCls}>
              {t.cancel}
            </button>
            <button type="submit" className={primaryBtnCls}>
              {t.save}
            </button>
          </div>
        </form>
      </Sheet>

      {/* Plan Sheet */}
      <Sheet open={planSheetOpen} title={editingPlan ? (lang === 'uz' ? 'Rejani tahrirlash' : 'Edit Plan') : lang === 'uz' ? 'Yangi reja' : 'New Plan'} onClose={() => setPlanSheetOpen(false)}>
        <form onSubmit={savePlan} className="space-y-4">
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Reja nomi' : 'Plan name'} *</label>
            <input className={inputCls} value={planName} onChange={(e) => setPlanName(e.target.value)} required />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Hafta kunlari' : 'Days of week'}</label>
            <div className="grid grid-cols-7 gap-1.5">
              {[1, 2, 3, 4, 5, 6, 0].map((dow) => (
                <button
                  key={dow}
                  type="button"
                  onClick={() =>
                    setPlanDays((prev) => (prev.includes(dow) ? prev.filter((d) => d !== dow) : [...prev, dow]))
                  }
                  className={`min-h-[38px] rounded-lg text-xs font-medium border cursor-pointer ${
                    planDays.includes(dow)
                      ? 'bg-[#14532D] border-[#14532D] text-white dark:bg-emerald-600'
                      : 'border-slate-200 dark:border-[#262C36] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {weekdayShort[lang][dow]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Mashq qoʻshish' : 'Add exercise'}</label>
            <div className="flex gap-2">
              <select className={inputCls} value={addPlanExId} onChange={(e) => setAddPlanExId(e.target.value)}>
                {state.exercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const info = state.exercises.find((e) => e.id === addPlanExId);
                  if (!info) return;
                  setPlanExercises((prev) => [
                    ...prev,
                    {exerciseId: info.id, sets: info.defaultSets, reps: info.defaultReps, restSec: info.defaultRestSec},
                  ]);
                }}
                className={secondaryBtnCls}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
          {planExercises.map((pe, idx) => {
            const info = state.exercises.find((e) => e.id === pe.exerciseId);
            return (
              <div key={idx} className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0E1116] flex items-center gap-2 text-xs">
                <span className="flex-1 truncate font-medium text-slate-800 dark:text-slate-200">{info?.name}</span>
                <input
                  type="number"
                  min={1}
                  className="w-12 px-2 py-1 rounded-lg border border-slate-200 dark:border-[#262C36] bg-white dark:bg-[#161B22] tabular-nums"
                  value={pe.sets}
                  onChange={(e) => setPlanExercises((prev) => prev.map((x, i) => (i === idx ? {...x, sets: Number(e.target.value)} : x)))}
                />
                <span>×</span>
                <input
                  className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-[#262C36] bg-white dark:bg-[#161B22]"
                  value={pe.reps}
                  onChange={(e) => setPlanExercises((prev) => prev.map((x, i) => (i === idx ? {...x, reps: e.target.value} : x)))}
                />
                <button
                  type="button"
                  onClick={() => setPlanExercises((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-red-700 dark:text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
          <div>
            <label className={labelCls}>{t.notes}</label>
            <textarea className={`${inputCls} min-h-[68px]`} value={planNotes} onChange={(e) => setPlanNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPlanSheetOpen(false)} className={secondaryBtnCls}>
              {t.cancel}
            </button>
            <button type="submit" className={primaryBtnCls}>
              {t.save}
            </button>
          </div>
        </form>
      </Sheet>

      {/* Exercise Sheet */}
      <Sheet open={exSheetOpen} title={editingEx ? t.edit : lang === 'uz' ? 'Yangi mashq' : 'New Exercise'} onClose={() => setExSheetOpen(false)}>
        <form onSubmit={saveExercise} className="space-y-4">
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Mashq nomi' : 'Exercise name'} *</label>
            <input className={inputCls} value={exName} onChange={(e) => setExName(e.target.value)} required />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Kategoriya' : 'Category'}</label>
            <select className={inputCls} value={exCategory} onChange={(e) => setExCategory(e.target.value as ExerciseCategory)}>
              {EX_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {exerciseCategoryLabels[lang][c]}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className={labelCls}>Sets</label>
              <input type="number" min={1} className={inputCls} value={exSets} onChange={(e) => setExSets(Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>Reps</label>
              <input className={inputCls} value={exReps} onChange={(e) => setExReps(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Rest (s)</label>
              <input type="number" min={0} className={inputCls} value={exRest} onChange={(e) => setExRest(Number(e.target.value))} />
            </div>
          </div>
          <div>
            <label className={labelCls}>{t.notes}</label>
            <textarea className={`${inputCls} min-h-[68px]`} value={exNotes} onChange={(e) => setExNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setExSheetOpen(false)} className={secondaryBtnCls}>
              {t.cancel}
            </button>
            <button type="submit" className={primaryBtnCls}>
              {t.save}
            </button>
          </div>
        </form>
      </Sheet>

      {/* Weight Sheet */}
      <Sheet open={weightSheetOpen} title={lang === 'uz' ? 'Vazn qoʻshish' : 'Log Bodyweight'} onClose={() => setWeightSheetOpen(false)}>
        <form onSubmit={saveWeight} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Sana' : 'Date'}</label>
              <input type="date" className={inputCls} value={wDate} onChange={(e) => setWDate(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Vazn (kg)' : 'Weight (kg)'} *</label>
              <input type="number" step="0.1" min={25} max={250} className={inputCls} value={wKg} onChange={(e) => setWKg(e.target.value)} required />
            </div>
          </div>
          <div>
            <label className={labelCls}>{t.notes}</label>
            <input className={inputCls} value={wNotes} onChange={(e) => setWNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setWeightSheetOpen(false)} className={secondaryBtnCls}>
              {t.cancel}
            </button>
            <button type="submit" className={primaryBtnCls}>
              {t.save}
            </button>
          </div>
        </form>
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.delete}
        description={t.confirmDelete}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        destructive
        onConfirm={() => {
          if (!deleteTarget) return;
          onUpdate((prev) => {
            if (deleteTarget.kind === 'log') return {...prev, workoutLogs: prev.workoutLogs.filter((x) => x.id !== deleteTarget.id)};
            if (deleteTarget.kind === 'plan') return {...prev, workoutPlans: prev.workoutPlans.filter((x) => x.id !== deleteTarget.id)};
            if (deleteTarget.kind === 'ex') return {...prev, exercises: prev.exercises.filter((x) => x.id !== deleteTarget.id)};
            return {...prev, bodyWeights: prev.bodyWeights.filter((x) => x.id !== deleteTarget.id)};
          });
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
