import React, {useMemo, useState} from 'react';
import {ArrowLeftRight, Edit3, Search, Trash2} from 'lucide-react';
import {AppDataState, WorkoutLog} from '../../types';
import {
  compareSessions,
  countCompletedSets,
  displayWeightNumber,
  formatWeight,
  inputWeightToKg,
  totalVolumeKg,
} from '../../lib/fitnessUtils';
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
}

export const FitnessHistory: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const unit = state.fitness.settings.unit;

  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<WorkoutLog | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WorkoutLog | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const logs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...state.workoutLogs]
      .sort((a, b) => `${b.date}${b.createdAt}`.localeCompare(`${a.date}${a.createdAt}`))
      .filter(
        (l) =>
          !q ||
          l.title.toLowerCase().includes(q) ||
          l.date.includes(q) ||
          l.exercises.some((e) => e.exerciseName.toLowerCase().includes(q)),
      );
  }, [state.workoutLogs, query]);

  const selectedLog = state.workoutLogs.find((l) => l.id === selectedId) || null;

  const comparePair = useMemo(() => {
    if (compareIds.length !== 2) return null;
    const a = state.workoutLogs.find((l) => l.id === compareIds[0]);
    const b = state.workoutLogs.find((l) => l.id === compareIds[1]);
    if (!a || !b) return null;
    return {a, b, diff: compareSessions(a, b)};
  }, [compareIds, state.workoutLogs]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleSaveEdit = () => {
    if (!editing) return;
    onUpdate((prev) => ({
      ...prev,
      workoutLogs: prev.workoutLogs.map((l) =>
        l.id === editing.id
          ? {...editing, updatedAt: new Date().toISOString()}
          : l,
      ),
    }));
    setEditing(null);
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    onUpdate((prev) => ({
      ...prev,
      workoutLogs: prev.workoutLogs.filter((l) => l.id !== deleteTarget.id),
    }));
    setCompareIds((prev) => prev.filter((id) => id !== deleteTarget.id));
    if (selectedId === deleteTarget.id) setSelectedId(null);
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-4">
      <div className="glass-surface rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === 'uz'
                ? 'Sana, nom yoki mashq boʻyicha qidirish...'
                : 'Search by date, title, or exercise...'
            }
            className={`${inputCls} pl-10`}
          />
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <ArrowLeftRight className="w-4 h-4" />
          <span>
            {compareIds.length === 0
              ? lang === 'uz'
                ? 'Solishtirish uchun 2 ta sessiya tanlang'
                : 'Select 2 sessions to compare'
              : lang === 'uz'
              ? `${compareIds.length}/2 tanlandi`
              : `${compareIds.length}/2 selected`}
          </span>
          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-emerald-700 dark:text-emerald-400 font-medium cursor-pointer"
            >
              {lang === 'uz' ? 'Tozalash' : 'Clear'}
            </button>
          )}
        </div>
      </div>

      {/* Side-by-side comparison */}
      {comparePair && (
        <div className="fitness-hero-ambient rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <ArrowLeftRight className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              {lang === 'uz' ? 'Sessiyalarni solishtirish' : 'Session comparison'}
            </h3>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {lang === 'uz' ? 'Yopish' : 'Close'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-2xl bg-white/60 dark:bg-white/[0.04] p-3">
              <p className="font-semibold text-slate-900 dark:text-white truncate">{comparePair.a.title}</p>
              <p className="text-slate-500 dark:text-slate-400 tabular-nums">{comparePair.a.date}</p>
              <p className="mt-1 tabular-nums text-slate-700 dark:text-slate-200">
                {comparePair.a.durationMin}m · {comparePair.diff.aSets} {lang === 'uz' ? 'set' : 'sets'} ·{' '}
                {formatWeight(comparePair.diff.aVol, unit)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/60 dark:bg-white/[0.04] p-3">
              <p className="font-semibold text-slate-900 dark:text-white truncate">{comparePair.b.title}</p>
              <p className="text-slate-500 dark:text-slate-400 tabular-nums">{comparePair.b.date}</p>
              <p className="mt-1 tabular-nums text-slate-700 dark:text-slate-200">
                {comparePair.b.durationMin}m · {comparePair.diff.bSets} {lang === 'uz' ? 'set' : 'sets'} ·{' '}
                {formatWeight(comparePair.diff.bVol, unit)}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500 dark:text-slate-400 border-b border-slate-200/70 dark:border-white/[0.08]">
                  <th className="py-2 pr-2 font-medium">{lang === 'uz' ? 'Mashq' : 'Exercise'}</th>
                  <th className="py-2 px-2 font-medium tabular-nums">A</th>
                  <th className="py-2 pl-2 font-medium tabular-nums">B</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/50 dark:divide-white/[0.05]">
                {comparePair.diff.exercises.map((row) => (
                  <tr key={row.exerciseId}>
                    <td className="py-2 pr-2 font-medium text-slate-800 dark:text-slate-200">{row.name}</td>
                    <td className="py-2 px-2 tabular-nums text-slate-600 dark:text-slate-300">
                      {row.bestWeightA > 0 ? formatWeight(row.bestWeightA, unit) : '—'} · {row.totalRepsA}{' '}
                      {lang === 'uz' ? 'takr' : 'reps'}
                    </td>
                    <td className="py-2 pl-2 tabular-nums text-slate-600 dark:text-slate-300">
                      {row.bestWeightB > 0 ? formatWeight(row.bestWeightB, unit) : '—'} · {row.totalRepsB}{' '}
                      {lang === 'uz' ? 'takr' : 'reps'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {logs.length === 0 ? (
        <div className="glass-surface rounded-3xl p-6">
          <EmptyState
            title={lang === 'uz' ? 'Mashgʻulot tarixi boʻsh' : 'No workout history yet'}
            description={
              lang === 'uz'
                ? 'Yakunlangan mashgʻulotlaringiz shu yerda saqlanadi. Hech qanday sunʼiy yozuv yaratilmaydi.'
                : 'Completed sessions will appear here automatically. No sample history is fabricated.'
            }
          />
        </div>
      ) : (
        <div className="space-y-2.5">
          {logs.map((log) => {
            const isSelected = compareIds.includes(log.id);
            const setsDone = countCompletedSets(log);
            const vol = totalVolumeKg(log);
            return (
              <div
                key={log.id}
                className={`glass-surface rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isSelected ? 'ring-2 ring-emerald-500/40' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(log.id)}
                  className="text-left min-w-0 flex-1 cursor-pointer"
                >
                  <p className="text-base font-semibold text-slate-900 dark:text-white truncate">
                    {log.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                    {log.date} · {log.durationMin} {lang === 'uz' ? 'daq' : 'min'} · {log.exercises.length}{' '}
                    {lang === 'uz' ? 'mashq' : 'ex'} · {setsDone} {lang === 'uz' ? 'set' : 'sets'}
                    {vol > 0 ? ` · ${formatWeight(vol, unit)}` : ''}
                  </p>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleCompare(log.id)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    {lang === 'uz' ? 'Solishtirish' : 'Compare'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(JSON.parse(JSON.stringify(log)) as WorkoutLog)}
                    aria-label={lang === 'uz' ? 'Tahrirlash' : 'Edit session'}
                    className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(log)}
                    aria-label={lang === 'uz' ? 'Oʻchirish' : 'Delete session'}
                    className="min-h-[38px] min-w-[38px] rounded-xl text-red-600 dark:text-red-400 hover:bg-red-500/10 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail Sheet */}
      <Sheet
        open={Boolean(selectedLog)}
        title={selectedLog?.title || ''}
        onClose={() => setSelectedId(null)}
      >
        {selectedLog && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-slate-100 dark:bg-white/[0.05] p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'uz' ? 'Sana' : 'Date'}
                </p>
                <p className="text-xs font-semibold tabular-nums mt-0.5 text-slate-900 dark:text-white">
                  {selectedLog.date}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-100 dark:bg-white/[0.05] p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'uz' ? 'Davomiyligi' : 'Duration'}
                </p>
                <p className="text-xs font-semibold tabular-nums mt-0.5 text-slate-900 dark:text-white">
                  {selectedLog.durationMin} {lang === 'uz' ? 'daq' : 'min'}
                </p>
              </div>
              <div className="rounded-2xl bg-slate-100 dark:bg-white/[0.05] p-3">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'uz' ? 'Hajm' : 'Volume'}
                </p>
                <p className="text-xs font-semibold tabular-nums mt-0.5 text-slate-900 dark:text-white">
                  {formatWeight(totalVolumeKg(selectedLog), unit)}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {selectedLog.exercises.map((ex, i) => (
                <div key={i} className="rounded-2xl border border-slate-200 dark:border-white/[0.08] p-3.5 space-y-2">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{ex.exerciseName}</p>
                  <div className="space-y-1">
                    {ex.sets.map((s, si) => (
                      <div key={si} className="flex items-center justify-between text-xs tabular-nums text-slate-600 dark:text-slate-300">
                        <span>Set {si + 1}</span>
                        <span>
                          {s.skipped
                            ? lang === 'uz'
                              ? 'Oʻtkazib yuborildi'
                              : 'Skipped'
                            : `${s.reps} × ${s.weightKg > 0 ? formatWeight(s.weightKg, unit) : lang === 'uz' ? 'tana vazni' : 'bodyweight'}`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {selectedLog.notes && (
              <div className="rounded-2xl bg-slate-50 dark:bg-white/[0.03] p-3.5 text-xs text-slate-600 dark:text-slate-300">
                {selectedLog.notes}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditing(JSON.parse(JSON.stringify(selectedLog)) as WorkoutLog);
                  setSelectedId(null);
                }}
                className={secondaryBtnCls}
              >
                <Edit3 className="w-4 h-4" />
                {lang === 'uz' ? 'Tahrirlash' : 'Edit'}
              </button>
            </div>
          </div>
        )}
      </Sheet>

      {/* Edit Sheet */}
      <Sheet
        open={Boolean(editing)}
        title={lang === 'uz' ? 'Mashgʻulot yozuvini tahrirlash' : 'Edit workout record'}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <div className="space-y-4">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Nomi' : 'Title'}</label>
              <input
                type="text"
                value={editing.title}
                onChange={(e) => setEditing({...editing, title: e.target.value})}
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>{lang === 'uz' ? 'Sana' : 'Date'}</label>
                <input
                  type="date"
                  value={editing.date}
                  onChange={(e) => setEditing({...editing, date: e.target.value})}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>{lang === 'uz' ? 'Daqiqa' : 'Minutes'}</label>
                <input
                  type="number"
                  min={1}
                  max={600}
                  value={editing.durationMin}
                  onChange={(e) =>
                    setEditing({...editing, durationMin: Math.max(1, Number(e.target.value) || 1)})
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <div className="space-y-3">
              {editing.exercises.map((ex, ei) => (
                <div key={ei} className="rounded-2xl border border-slate-200 dark:border-white/10 p-3 space-y-2">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">{ex.exerciseName}</p>
                  {ex.sets.map((s, si) => (
                    <div key={si} className="grid grid-cols-[2rem_1fr_1fr] gap-2 items-center">
                      <span className="text-xs tabular-nums text-slate-500">#{si + 1}</span>
                      <input
                        type="number"
                        min={0}
                        value={s.reps}
                        onChange={(e) => {
                          const nextEx = editing.exercises.map((item, idx) =>
                            idx !== ei
                              ? item
                              : {
                                  ...item,
                                  sets: item.sets.map((st, sIdx) =>
                                    sIdx === si ? {...st, reps: Math.max(0, Number(e.target.value) || 0)} : st,
                                  ),
                                },
                          );
                          setEditing({...editing, exercises: nextEx});
                        }}
                        className="min-h-[38px] px-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/10 text-xs tabular-nums"
                      />
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={displayWeightNumber(s.weightKg, unit)}
                        onChange={(e) => {
                          const kg = inputWeightToKg(Number(e.target.value) || 0, unit);
                          const nextEx = editing.exercises.map((item, idx) =>
                            idx !== ei
                              ? item
                              : {
                                  ...item,
                                  sets: item.sets.map((st, sIdx) =>
                                    sIdx === si ? {...st, weightKg: kg} : st,
                                  ),
                                },
                          );
                          setEditing({...editing, exercises: nextEx});
                        }}
                        className="min-h-[38px] px-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/10 text-xs tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              ))}
            </div>

            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Eslatmalar' : 'Notes'}</label>
              <textarea
                rows={2}
                value={editing.notes || ''}
                onChange={(e) => setEditing({...editing, notes: e.target.value})}
                className={`${inputCls} resize-y`}
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className={secondaryBtnCls}>
                {lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
              </button>
              <button type="button" onClick={handleSaveEdit} className={primaryBtnCls}>
                {lang === 'uz' ? 'Saqlash' : 'Save changes'}
              </button>
            </div>
          </div>
        )}
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={lang === 'uz' ? 'Yozuvni oʻchirasizmi?' : 'Delete workout record?'}
        description={
          lang === 'uz'
            ? `"${deleteTarget?.title ?? ''}" yozuvi tarixdan butunlay oʻchiriladi.`
            : `"${deleteTarget?.title ?? ''}" will be permanently removed from your history.`
        }
        confirmLabel={lang === 'uz' ? 'Oʻchirish' : 'Delete'}
        cancelLabel={lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
        destructive
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
