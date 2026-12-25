import {
  ActiveWorkoutSession,
  AppDataState,
  WaterIntakeEntry,
  WorkoutLog,
  WorkoutPlan,
} from '../types';
import {genId, getWeekDates, todayISO} from './utils';

export function formatWeight(kg: number, unit: 'kg' | 'lb' = 'kg'): string {
  if (!Number.isFinite(kg) || kg <= 0) return '—';
  if (unit === 'lb') return `${(kg * 2.20462).toFixed(1)} lb`;
  return `${Number.isInteger(kg) ? kg : kg.toFixed(1)} kg`;
}

export function displayWeightNumber(kg: number, unit: 'kg' | 'lb' = 'kg'): number {
  if (unit === 'lb') return Math.round(kg * 2.20462 * 10) / 10;
  return Math.round(kg * 10) / 10;
}

export function inputWeightToKg(val: number, unit: 'kg' | 'lb' = 'kg'): number {
  if (!Number.isFinite(val) || val < 0) return 0;
  return unit === 'lb' ? Math.round((val / 2.20462) * 100) / 100 : val;
}

export function countCompletedSets(log: WorkoutLog): number {
  return log.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.completed && !s.skipped).length,
    0,
  );
}

export function countCompletedExercises(log: WorkoutLog): number {
  return log.exercises.filter((ex) => ex.sets.some((s) => s.completed && !s.skipped)).length;
}

export function totalVolumeKg(log: WorkoutLog): number {
  return log.exercises.reduce(
    (sum, ex) =>
      sum +
      ex.sets
        .filter((s) => s.completed && !s.skipped)
        .reduce((ss, st) => ss + st.reps * Math.max(0, st.weightKg), 0),
    0,
  );
}

export function sessionProgressPct(session: ActiveWorkoutSession): {
  done: number;
  total: number;
  pct: number;
} {
  let done = 0;
  let total = 0;
  for (const ex of session.exercises) {
    for (const st of ex.sets) {
      total += 1;
      if (st.completed || st.skipped) done += 1;
    }
  }
  return {done, total, pct: total === 0 ? 0 : Math.round((done / total) * 100)};
}

export function getActiveElapsedSec(session: ActiveWorkoutSession, nowMs: number = Date.now()): number {
  const startMs = new Date(session.startedAt).getTime();
  const endMs = session.pausedAt ? new Date(session.pausedAt).getTime() : nowMs;
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return 0;
  return Math.max(0, Math.floor((endMs - startMs) / 1000) - (session.totalPausedSec || 0));
}

export function formatDurationClock(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function getPlansForWeekday(plans: WorkoutPlan[], dow: number): WorkoutPlan[] {
  return plans.filter((p) => !p.isRestDay && p.daysOfWeek.includes(dow));
}

export function getUpcomingWorkout(
  plans: WorkoutPlan[],
  restDays: number[],
  fromDate: string = todayISO(),
): {date: string; dow: number; offsetDays: number; plan: WorkoutPlan} | null {
  if (plans.length === 0) return null;
  const base = new Date(`${fromDate}T12:00:00`);
  for (let offset = 1; offset <= 7; offset += 1) {
    const d = new Date(base);
    d.setDate(base.getDate() + offset);
    const dow = d.getDay();
    if (restDays.includes(dow)) continue;
    const match = getPlansForWeekday(plans, dow)[0];
    if (match) {
      return {
        date: d.toISOString().slice(0, 10),
        dow,
        offsetDays: offset,
        plan: match,
      };
    }
  }
  return null;
}

export function computeWeeklyCompletion(state: AppDataState, refDate: string = todayISO()): {
  plannedDays: number;
  completedSessions: number;
  completedDays: number;
  pct: number | null;
  minutesTotal: number;
  exercisesDone: number;
} {
  const week = getWeekDates(refDate);
  const weekSet = new Set(week);
  const plannedDays = week.filter((iso) => {
    const dow = new Date(`${iso}T12:00:00`).getDay();
    if (state.fitness.restDays.includes(dow)) return false;
    return getPlansForWeekday(state.workoutPlans, dow).length > 0;
  }).length;

  const weekLogs = state.workoutLogs.filter((l) => l.completed && weekSet.has(l.date));
  const completedDays = new Set(weekLogs.map((l) => l.date)).size;
  const minutesTotal = weekLogs.reduce((s, l) => s + (l.durationMin || 0), 0);
  const exercisesDone = weekLogs.reduce((s, l) => s + countCompletedExercises(l), 0);
  const pct = plannedDays > 0 ? Math.min(100, Math.round((completedDays / plannedDays) * 100)) : null;

  return {
    plannedDays,
    completedSessions: weekLogs.length,
    completedDays,
    pct,
    minutesTotal,
    exercisesDone,
  };
}

export function computeMonthlyCompletion(state: AppDataState, refDate: string = todayISO()): {
  completedSessions: number;
  plannedEstimate: number;
  pct: number | null;
  activeDays: number;
  minutesTotal: number;
} {
  const ym = refDate.slice(0, 7);
  const logs = state.workoutLogs.filter((l) => l.completed && l.date.startsWith(ym));
  const [y, m] = ym.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  let plannedEstimate = 0;
  for (let day = 1; day <= daysInMonth; day += 1) {
    const iso = `${ym}-${String(day).padStart(2, '0')}`;
    const dow = new Date(`${iso}T12:00:00`).getDay();
    if (!state.fitness.restDays.includes(dow) && getPlansForWeekday(state.workoutPlans, dow).length > 0) {
      plannedEstimate += 1;
    }
  }
  const activeDays = new Set(logs.map((l) => l.date)).size;
  const minutesTotal = logs.reduce((s, l) => s + (l.durationMin || 0), 0);
  return {
    completedSessions: logs.length,
    plannedEstimate,
    pct: plannedEstimate > 0 ? Math.min(100, Math.round((activeDays / plannedEstimate) * 100)) : null,
    activeDays,
    minutesTotal,
  };
}

export function computePersonalRecords(logs: WorkoutLog[]) {
  const map = new Map<
    string,
    {id: string; name: string; maxWeight: number; maxReps: number; bestSetVolume: number; date: string}
  >();
  for (const log of logs) {
    if (!log.completed) continue;
    for (const ex of log.exercises) {
      for (const s of ex.sets) {
        if (!s.completed || s.skipped) continue;
        const vol = s.reps * Math.max(0, s.weightKg);
        const cur = map.get(ex.exerciseId);
        if (
          !cur ||
          s.weightKg > cur.maxWeight ||
          (s.weightKg === cur.maxWeight && s.reps > cur.maxReps)
        ) {
          map.set(ex.exerciseId, {
            id: ex.exerciseId,
            name: ex.exerciseName,
            maxWeight: s.weightKg,
            maxReps: Math.max(cur?.maxReps ?? 0, s.reps),
            bestSetVolume: Math.max(cur?.bestSetVolume ?? 0, vol),
            date: log.date,
          });
        }
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
}

export function compareSessions(a: WorkoutLog, b: WorkoutLog) {
  const aSets = countCompletedSets(a);
  const bSets = countCompletedSets(b);
  const aVol = totalVolumeKg(a);
  const bVol = totalVolumeKg(b);
  const allExIds = Array.from(
    new Set([...a.exercises.map((e) => e.exerciseId), ...b.exercises.map((e) => e.exerciseId)]),
  );
  const exercises = allExIds.map((id) => {
    const exA = a.exercises.find((e) => e.exerciseId === id);
    const exB = b.exercises.find((e) => e.exerciseId === id);
    const bestA = exA
      ? Math.max(0, ...exA.sets.filter((s) => s.completed && !s.skipped).map((s) => s.weightKg))
      : 0;
    const bestB = exB
      ? Math.max(0, ...exB.sets.filter((s) => s.completed && !s.skipped).map((s) => s.weightKg))
      : 0;
    const repsA = exA
      ? exA.sets.filter((s) => s.completed && !s.skipped).reduce((sum, s) => sum + s.reps, 0)
      : 0;
    const repsB = exB
      ? exB.sets.filter((s) => s.completed && !s.skipped).reduce((sum, s) => sum + s.reps, 0)
      : 0;
    return {
      exerciseId: id,
      name: exA?.exerciseName || exB?.exerciseName || id,
      bestWeightA: bestA,
      bestWeightB: bestB,
      totalRepsA: repsA,
      totalRepsB: repsB,
    };
  });
  return {
    durationDiffMin: a.durationMin - b.durationMin,
    setsDiff: aSets - bSets,
    volumeDiffKg: aVol - bVol,
    aSets,
    bSets,
    aVol,
    bVol,
    exercises,
  };
}

/**
 * Adds or updates a hydration entry and recomputes the day's total in state.waterLogs
 * so DashboardView and NutritionView remain 100% consistent without duplicate counts.
 */
export function appendWaterEntry(
  prev: AppDataState,
  date: string,
  ml: number,
  label?: string,
): AppDataState {
  const cleanMl = Math.max(10, Math.min(5000, Math.round(ml)));
  const now = new Date();
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const entry: WaterIntakeEntry = {
    id: genId('wat'),
    date,
    time,
    ml: cleanMl,
    label: label?.trim() || undefined,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
  const nextEntries = [entry, ...prev.fitness.waterEntries];
  const dayTotal = nextEntries.filter((e) => e.date === date).reduce((sum, e) => sum + e.ml, 0);
  const existingLog = prev.waterLogs.find((w) => w.date === date);
  // Preserve any pre-migration water amount if this is the first entry for the day
  const syncedTotal =
    prev.fitness.waterEntries.some((e) => e.date === date) || !existingLog
      ? dayTotal
      : existingLog.ml + cleanMl;
  return {
    ...prev,
    waterLogs: [...prev.waterLogs.filter((w) => w.date !== date), {date, ml: syncedTotal}],
    fitness: {...prev.fitness, waterEntries: nextEntries},
  };
}

export function recalcWaterDayFromEntries(
  prev: AppDataState,
  nextEntries: WaterIntakeEntry[],
  affectedDate: string,
): AppDataState {
  const dayTotal = nextEntries
    .filter((e) => e.date === affectedDate)
    .reduce((sum, e) => sum + e.ml, 0);
  return {
    ...prev,
    waterLogs: [...prev.waterLogs.filter((w) => w.date !== affectedDate), {date: affectedDate, ml: dayTotal}],
    fitness: {...prev.fitness, waterEntries: nextEntries},
  };
}
