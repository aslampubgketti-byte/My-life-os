import React, {useMemo, useState} from 'react';
import {Award, BarChart3, Plus, Scale, Trash2} from 'lucide-react';
import {AppDataState} from '../../types';
import {
  computeMonthlyCompletion,
  computePersonalRecords,
  computeWeeklyCompletion,
  displayWeightNumber,
  formatWeight,
  inputWeightToKg,
} from '../../lib/fitnessUtils';
import {genId, getWeekDates, todayISO} from '../../lib/utils';
import {
  ConfirmDialog,
  EmptyState,
  inputCls,
  labelCls,
  primaryBtnCls,
} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

export const FitnessProgress: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const unit = state.fitness.settings.unit;
  const today = todayISO();

  const weekly = useMemo(() => computeWeeklyCompletion(state, today), [state, today]);
  const monthly = useMemo(() => computeMonthlyCompletion(state, today), [state, today]);
  const prs = useMemo(() => computePersonalRecords(state.workoutLogs), [state.workoutLogs]);

  // 6-week training frequency
  const sixWeeks = useMemo(() => {
    const out: {label: string; count: number; minutes: number}[] = [];
    const base = new Date(`${today}T12:00:00`);
    for (let w = 5; w >= 0; w -= 1) {
      const ref = new Date(base);
      ref.setDate(base.getDate() - w * 7);
      const dates = new Set(getWeekDates(ref.toISOString().slice(0, 10)));
      const logs = state.workoutLogs.filter((l) => l.completed && dates.has(l.date));
      const first = Array.from(dates)[0] || '';
      out.push({
        label: first ? first.slice(5, 10) : `W-${w}`,
        count: logs.length,
        minutes: logs.reduce((s, l) => s + (l.durationMin || 0), 0),
      });
    }
    return out;
  }, [state.workoutLogs, today]);

  const maxWeekCount = Math.max(1, ...sixWeeks.map((x) => x.count));

  // Exercise progression selector
  const loggedExercises = useMemo(() => {
    const map = new Map<string, string>();
    for (const log of state.workoutLogs) {
      if (!log.completed) continue;
      for (const ex of log.exercises) map.set(ex.exerciseId, ex.exerciseName);
    }
    return Array.from(map.entries()).map(([id, name]) => ({id, name}));
  }, [state.workoutLogs]);

  const [selectedExId, setSelectedExId] = useState<string>('');
  const activeExId = selectedExId || loggedExercises[0]?.id || '';

  const exHistory = useMemo(() => {
    if (!activeExId) return [];
    return state.workoutLogs
      .filter((l) => l.completed && l.exercises.some((e) => e.exerciseId === activeExId))
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((l) => {
        const ex = l.exercises.find((e) => e.exerciseId === activeExId)!;
        const validSets = ex.sets.filter((s) => s.completed && !s.skipped);
        const maxWeightKg = validSets.reduce((m, s) => Math.max(m, s.weightKg), 0);
        const maxReps = validSets.reduce((m, s) => Math.max(m, s.reps), 0);
        return {date: l.date, maxWeightKg, maxReps, sets: validSets.length};
      })
      .slice(-10);
  }, [state.workoutLogs, activeExId]);

  const maxMetric = useMemo(() => {
    const usesWeight = exHistory.some((h) => h.maxWeightKg > 0);
    const val = Math.max(1, ...exHistory.map((h) => (usesWeight ? h.maxWeightKg : h.maxReps)));
    return {usesWeight, val};
  }, [exHistory]);

  // Optional non-judgmental bodyweight log
  const [weightInput, setWeightInput] = useState('');
  const [weightDate, setWeightDate] = useState(today);
  const [weightNote, setWeightNote] = useState('');
  const [deleteWeightId, setDeleteWeightId] = useState<string | null>(null);

  const sortedWeights = useMemo(
    () => [...state.bodyWeights].sort((a, b) => b.date.localeCompare(a.date)),
    [state.bodyWeights],
  );

  const addBodyWeight = () => {
    const raw = Number(weightInput);
    if (!Number.isFinite(raw) || raw <= 0) return;
    const kg = inputWeightToKg(raw, unit);
    onUpdate((prev) => ({
      ...prev,
      bodyWeights: [
        {
          id: genId('bw'),
          date: weightDate || today,
          weightKg: kg,
          notes: weightNote.trim() || undefined,
        },
        ...prev.bodyWeights,
      ],
    }));
    setWeightInput('');
    setWeightNote('');
  };

  const totalSessions = state.workoutLogs.filter((l) => l.completed).length;

  return (
    <div className="space-y-4">
      {/* Real Weekly & Monthly Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-surface rounded-3xl p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Ushbu hafta' : 'This week'}
          </p>
          <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {weekly.completedSessions}
            {weekly.plannedDays > 0 && (
              <span className="text-sm font-normal text-slate-500">/{weekly.plannedDays}</span>
            )}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {weekly.pct !== null
              ? lang === 'uz'
                ? `Reja boʻyicha ${weekly.pct}% · ${weekly.minutesTotal} daq`
                : `${weekly.pct}% of your plan · ${weekly.minutesTotal} min`
              : lang === 'uz'
              ? `${weekly.minutesTotal} daqiqa qayd etildi`
              : `${weekly.minutesTotal} minutes logged`}
          </p>
        </div>

        <div className="glass-surface rounded-3xl p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Ushbu oy' : 'This month'}
          </p>
          <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {monthly.completedSessions}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {monthly.activeDays} {lang === 'uz' ? 'faol kun' : 'active days'} · {monthly.minutesTotal}{' '}
            {lang === 'uz' ? 'daq' : 'min'}
          </p>
        </div>

        <div className="glass-surface rounded-3xl p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Jami sessiyalar' : 'Total sessions'}
          </p>
          <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {totalSessions}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {prs.length} {lang === 'uz' ? 'ta mashq boʻyicha rekord' : 'tracked exercise records'}
          </p>
        </div>
      </div>

      {/* 6-Week Frequency Chart */}
      <div className="glass-surface rounded-3xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'uz' ? 'Oxirgi 6 hafta mashgʻulotlari' : '6-week training frequency'}
          </h3>
        </div>
        <div className="grid grid-cols-6 gap-2 items-end h-36 pt-2">
          {sixWeeks.map((wk) => {
            const hPct = wk.count === 0 ? 6 : Math.max(14, Math.round((wk.count / maxWeekCount) * 100));
            return (
              <div key={wk.label} className="flex flex-col items-center justify-end gap-1.5 h-full">
                <span className="text-[11px] font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                  {wk.count}
                </span>
                <div className="w-full max-w-[44px] flex-1 flex items-end">
                  <div
                    className={`w-full rounded-t-xl transition-all duration-300 ${
                      wk.count > 0
                        ? 'bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-400'
                        : 'bg-slate-200/80 dark:bg-white/[0.08]'
                    }`}
                    style={{height: `${hPct}%`}}
                  />
                </div>
                <span className="text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
                  {wk.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Exercise Progression */}
      <div className="glass-surface rounded-3xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'uz' ? 'Mashq boʻyicha oʻsish' : 'Exercise progression'}
          </h3>
          {loggedExercises.length > 0 && (
            <select
              value={activeExId}
              onChange={(e) => setSelectedExId(e.target.value)}
              className="min-h-[38px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/10 text-xs text-slate-800 dark:text-slate-200"
            >
              {loggedExercises.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {exHistory.length === 0 ? (
          <EmptyState
            title={lang === 'uz' ? 'Hali maʼlumot yetarli emas' : 'No exercise history yet'}
            description={
              lang === 'uz'
                ? 'Mashgʻulotlarni saqlaganingizda har bir mashq boʻyicha real dinamika koʻrinadi.'
                : 'Complete a few sessions to view your real exercise trends.'
            }
          />
        ) : (
          <div className="space-y-2">
            {exHistory.map((h) => {
              const rawVal = maxMetric.usesWeight ? h.maxWeightKg : h.maxReps;
              const pct = Math.max(8, Math.round((rawVal / maxMetric.val) * 100));
              return (
                <div key={h.date} className="grid grid-cols-[5.5rem_1fr_5.5rem] gap-3 items-center text-xs">
                  <span className="tabular-nums text-slate-500 dark:text-slate-400">{h.date}</span>
                  <div className="h-2.5 rounded-full bg-slate-200/70 dark:bg-white/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-400"
                      style={{width: `${pct}%`}}
                    />
                  </div>
                  <span className="text-right font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                    {maxMetric.usesWeight
                      ? formatWeight(h.maxWeightKg, unit)
                      : `${h.maxReps} ${lang === 'uz' ? 'takr' : 'reps'}`}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Personal Records */}
      <div className="glass-surface rounded-3xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Award className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'uz' ? 'Shaxsiy rekordlar' : 'Personal records'}
          </h3>
        </div>
        {prs.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
            {lang === 'uz'
              ? 'Rekordlar faqat siz yozgan real mashgʻulotlardan hisoblanadi.'
              : 'Records are calculated exclusively from your completed logs.'}
          </p>
        ) : (
          <div className="divide-y divide-slate-200/70 dark:divide-white/[0.07]">
            {prs.slice(0, 12).map((pr) => (
              <div key={pr.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{pr.name}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">{pr.date}</p>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {pr.maxWeight > 0 ? formatWeight(pr.maxWeight, unit) : `${pr.maxReps} ${lang === 'uz' ? 'takr' : 'reps'}`}
                  </p>
                  {pr.maxWeight > 0 && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {lang === 'uz' ? 'Eng koʻp takror:' : 'Max reps:'} {pr.maxReps}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Optional Non-Judgmental Bodyweight Log */}
      <div className="glass-surface rounded-3xl p-5 space-y-4">
        <div className="space-y-0.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <Scale className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            {lang === 'uz' ? 'Tana vazni jurnali (ixtiyoriy)' : 'Bodyweight journal (optional)'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? 'Bu boʻlim ixtiyoriy va faqat kuzatish uchun. Majburiy maqsadlar yoʻq.'
              : 'Optional personal log for neutral tracking only — no forced targets.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <div>
            <label className={labelCls}>{lang === 'uz' ? `Vazn (${unit})` : `Weight (${unit})`}</label>
            <input
              type="number"
              step="0.1"
              min={1}
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              placeholder={unit === 'lb' ? '154.0' : '70.0'}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Sana' : 'Date'}</label>
            <input
              type="date"
              value={weightDate}
              onChange={(e) => setWeightDate(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Izoh' : 'Note'}</label>
            <input
              type="text"
              value={weightNote}
              onChange={(e) => setWeightNote(e.target.value)}
              placeholder={lang === 'uz' ? 'Ixtiyoriy' : 'Optional'}
              className={inputCls}
            />
          </div>
          <div className="flex items-end">
            <button type="button" onClick={addBodyWeight} className={`${primaryBtnCls} w-full`}>
              <Plus className="w-4 h-4" />
              {lang === 'uz' ? 'Qoʻshish' : 'Log'}
            </button>
          </div>
        </div>

        {sortedWeights.length > 0 && (
          <div className="divide-y divide-slate-200/70 dark:divide-white/[0.07]">
            {sortedWeights.slice(0, 8).map((entry) => (
              <div key={entry.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <div>
                  <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                    {displayWeightNumber(entry.weightKg, unit)} {unit}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums ml-2">
                    {entry.date}
                  </span>
                  {entry.notes && (
                    <span className="text-xs text-slate-500 dark:text-slate-400 ml-2">
                      · {entry.notes}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteWeightId(entry.id)}
                  aria-label="Delete weight entry"
                  className="min-h-[34px] min-w-[34px] rounded-xl text-slate-400 hover:text-red-500 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteWeightId)}
        title={lang === 'uz' ? 'Yozuvni oʻchirasizmi?' : 'Delete entry?'}
        description={
          lang === 'uz'
            ? 'Tanlangan vazn yozuvi oʻchiriladi.'
            : 'The selected bodyweight entry will be removed.'
        }
        confirmLabel={lang === 'uz' ? 'Oʻchirish' : 'Delete'}
        cancelLabel={lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
        destructive
        onConfirm={() => {
          if (deleteWeightId) {
            onUpdate((prev) => ({
              ...prev,
              bodyWeights: prev.bodyWeights.filter((b) => b.id !== deleteWeightId),
            }));
          }
          setDeleteWeightId(null);
        }}
        onCancel={() => setDeleteWeightId(null)}
      />
    </div>
  );
};
