import React, {useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Moon,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import {AppDataState, WorkoutPlan, WorkoutPlanExercise} from '../../types';
import {genId} from '../../lib/utils';
import {copy, weekdayShort} from '../../lib/i18n';
import {getPlansForWeekday} from '../../lib/fitnessUtils';
import {ConfirmDialog, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  onStartPlan: (plan: WorkoutPlan) => void;
}

const MON_TO_SUN = [1, 2, 3, 4, 5, 6, 0];

export const FitnessPlanner: React.FC<Props> = ({state, onUpdate, onStartPlan}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const unit = state.fitness.settings.unit;

  const [selectedDay, setSelectedDay] = useState<number>(new Date().getDay());
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<WorkoutPlan | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [moveTarget, setMoveTarget] = useState<{plan: WorkoutPlan; fromDay: number} | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [days, setDays] = useState<number[]>([1, 3, 5]);
  const [notes, setNotes] = useState('');
  const [exercises, setExercises] = useState<WorkoutPlanExercise[]>([]);
  const [addExId, setAddExId] = useState(state.exercises[0]?.id ?? '');
  const [formErr, setFormErr] = useState('');

  const openNew = (defaultDay?: number) => {
    setEditing(null);
    setName('');
    setDescription('');
    setDays(defaultDay !== undefined ? [defaultDay] : [1, 3, 5]);
    setNotes('');
    setExercises([]);
    setFormErr('');
    setAddExId(state.exercises[0]?.id ?? '');
    setSheetOpen(true);
  };

  const openEdit = (p: WorkoutPlan) => {
    setEditing(p);
    setName(p.name);
    setDescription(p.description ?? '');
    setDays(p.daysOfWeek);
    setNotes(p.notes ?? '');
    setExercises(p.exercises);
    setFormErr('');
    setAddExId(state.exercises[0]?.id ?? '');
    setSheetOpen(true);
  };

  const duplicatePlan = (p: WorkoutPlan) => {
    const now = new Date().toISOString();
    const copyPlan: WorkoutPlan = {
      ...p,
      id: genId('plan'),
      name: `${p.name} (${lang === 'uz' ? 'nusxa' : 'copy'})`,
      daysOfWeek: [...p.daysOfWeek],
      exercises: p.exercises.map((e) => ({...e})),
      createdAt: now,
      updatedAt: now,
    };
    onUpdate((prev) => ({...prev, workoutPlans: [...prev.workoutPlans, copyPlan]}));
  };

  const toggleRestDay = (dow: number) => {
    onUpdate((prev) => ({
      ...prev,
      fitness: {
        ...prev.fitness,
        restDays: prev.fitness.restDays.includes(dow)
          ? prev.fitness.restDays.filter((d) => d !== dow)
          : [...prev.fitness.restDays, dow],
      },
    }));
  };

  const movePlanDay = (plan: WorkoutPlan, fromDay: number, toDay: number) => {
    const nextDays = Array.from(
      new Set([...plan.daysOfWeek.filter((d) => d !== fromDay), toDay]),
    );
    onUpdate((prev) => ({
      ...prev,
      workoutPlans: prev.workoutPlans.map((p) =>
        p.id === plan.id ? {...p, daysOfWeek: nextDays, updatedAt: new Date().toISOString()} : p,
      ),
    }));
    setMoveTarget(null);
    setSelectedDay(toDay);
  };

  const savePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormErr(lang === 'uz' ? 'Reja nomini kiriting.' : 'Please enter a workout name.');
      return;
    }
    const now = new Date().toISOString();
    onUpdate((prev) => {
      if (editing) {
        return {
          ...prev,
          workoutPlans: prev.workoutPlans.map((p) =>
            p.id === editing.id
              ? {
                  ...p,
                  name: name.trim(),
                  description: description.trim() || undefined,
                  daysOfWeek: days,
                  notes: notes.trim() || undefined,
                  exercises,
                  updatedAt: now,
                }
              : p,
          ),
        };
      }
      const next: WorkoutPlan = {
        id: genId('plan'),
        name: name.trim(),
        description: description.trim() || undefined,
        daysOfWeek: days,
        notes: notes.trim() || undefined,
        exercises,
        createdAt: now,
        updatedAt: now,
      };
      return {...prev, workoutPlans: [...prev.workoutPlans, next]};
    });
    setSheetOpen(false);
  };

  const reorderExercise = (idx: number, dir: -1 | 1) => {
    setExercises((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const isSelectedRest = state.fitness.restDays.includes(selectedDay);
  const selectedDayPlans = getPlansForWeekday(state.workoutPlans, selectedDay);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {lang === 'uz' ? 'Haftalik mashgʻulot rejasi' : 'Weekly workout planner'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? 'Cheksiz shaxsiy shablonlar, dam olish kunlari va kunlararo koʻchirish.'
              : 'Unlimited custom templates, rest days, and flexible day scheduling.'}
          </p>
        </div>
        <button type="button" onClick={() => openNew(selectedDay)} className={primaryBtnCls}>
          <Plus className="w-4 h-4" />
          {lang === 'uz' ? 'Yangi mashgʻulot' : 'New workout'}
        </button>
      </div>

      {/* Mon–Sun Interactive Day Selector */}
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {MON_TO_SUN.map((dow) => {
          const rest = state.fitness.restDays.includes(dow);
          const count = getPlansForWeekday(state.workoutPlans, dow).length;
          const active = selectedDay === dow;
          return (
            <button
              key={dow}
              type="button"
              onClick={() => setSelectedDay(dow)}
              className={`min-h-[60px] rounded-2xl border flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                active
                  ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)] dark:border-emerald-400/50'
                  : 'glass-surface text-slate-700 dark:text-slate-300'
              }`}
            >
              <span className="text-xs font-semibold">{weekdayShort[lang][dow]}</span>
              <span className="text-[10px] tabular-nums opacity-80">
                {rest
                  ? lang === 'uz'
                    ? 'Dam'
                    : 'Rest'
                  : count > 0
                  ? `${count} ${lang === 'uz' ? 'ta' : 'wk'}`
                  : '—'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Day Panel */}
      <div className="glass-surface rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {weekdayShort[lang][selectedDay]} ·{' '}
            {isSelectedRest
              ? lang === 'uz'
                ? 'Dam olish kuni'
                : 'Rest day'
              : `${selectedDayPlans.length} ${lang === 'uz' ? 'ta mashgʻulot' : 'scheduled'}`}
          </h3>
          <button
            type="button"
            onClick={() => toggleRestDay(selectedDay)}
            className={`${secondaryBtnCls} min-h-[38px] text-xs`}
          >
            <Moon className="w-3.5 h-3.5" />
            {isSelectedRest
              ? lang === 'uz'
                ? 'Dam kunini bekor qilish'
                : 'Remove rest day'
              : lang === 'uz'
              ? 'Dam kuni deb belgilash'
              : 'Mark as rest day'}
          </button>
        </div>

        {isSelectedRest ? (
          <p className="text-xs text-slate-600 dark:text-slate-400 py-3">
            {lang === 'uz'
              ? 'Bu kun tiklanish va yengil choʻzilish / yurish uchun belgilangan. Oʻzingiz xohlasangiz oʻzgartirishingiz mumkin.'
              : 'This day is reserved for recovery, sleep, or gentle mobility. Toggle above to schedule training instead.'}
          </p>
        ) : selectedDayPlans.length === 0 ? (
          <EmptyState
            title={lang === 'uz' ? 'Bu kunga mashgʻulot biriktirilmagan' : 'No workout scheduled for this day'}
            action={
              <button type="button" onClick={() => openNew(selectedDay)} className={secondaryBtnCls}>
                <Plus className="w-4 h-4" />
                {lang === 'uz' ? 'Shu kunga qoʻshish' : 'Add workout to this day'}
              </button>
            }
          />
        ) : (
          <div className="space-y-3">
            {selectedDayPlans.map((plan) => (
              <div
                key={plan.id}
                className="p-4 rounded-2xl bg-slate-50/70 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.07] space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{plan.name}</p>
                    {plan.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{plan.description}</p>
                    )}
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                      {plan.exercises.length} {lang === 'uz' ? 'mashq' : 'exercises'} ·{' '}
                      {plan.daysOfWeek.map((d) => weekdayShort[lang][d]).join(', ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setMoveTarget({plan, fromDay: selectedDay})}
                      className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      {lang === 'uz' ? 'Koʻchirish' : 'Move'}
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicatePlan(plan)}
                      aria-label="Duplicate workout"
                      className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(plan)}
                      aria-label="Edit workout"
                      className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <button type="button" onClick={() => onStartPlan(plan)} className={primaryBtnCls}>
                  <Play className="w-3.5 h-3.5" />
                  {lang === 'uz' ? 'Ushbu mashgʻulotni boshlash' : 'Start this workout'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* All Custom Templates */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {lang === 'uz' ? 'Barcha shablonlar' : 'All workout templates'} ({state.workoutPlans.length})
        </h3>
        {state.workoutPlans.length === 0 ? (
          <div className="glass-surface rounded-3xl">
            <EmptyState
              title={lang === 'uz' ? 'Shablonlar hali yaratilmagan' : 'No custom templates yet'}
              description={
                lang === 'uz'
                  ? 'Masalan: Yuqori tana, Oyoqlar va Kor, Mobillik yoki Uy sharoitida kalistenika.'
                  : 'Create reusable templates like Upper Body, Legs & Core, or Home Mobility.'
              }
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {state.workoutPlans.map((plan) => (
              <div key={plan.id} className="glass-surface rounded-3xl p-4 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{plan.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                        {plan.daysOfWeek.length > 0
                          ? plan.daysOfWeek.map((d) => weekdayShort[lang][d]).join(', ')
                          : lang === 'uz'
                          ? 'Shablon (kun tanlanmagan)'
                          : 'Unscheduled template'}{' '}
                        · {plan.exercises.length} {lang === 'uz' ? 'mashq' : 'exercises'}
                      </p>
                    </div>
                    <div className="flex items-center shrink-0">
                      <button
                        type="button"
                        onClick={() => duplicatePlan(plan)}
                        aria-label="Duplicate template"
                        className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(plan)}
                        aria-label="Edit template"
                        className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteId(plan.id)}
                        aria-label="Delete template"
                        className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                    {plan.exercises.slice(0, 5).map((pe, idx) => {
                      const info = state.exercises.find((e) => e.id === pe.exerciseId);
                      return (
                        <div key={`${pe.exerciseId}-${idx}`} className="flex justify-between gap-2 tabular-nums">
                          <span className="truncate">{info?.name ?? pe.exerciseId}</span>
                          <span className="shrink-0">
                            {pe.sets}×{pe.reps}
                            {pe.targetWeightKg ? ` · ${pe.targetWeightKg}${unit}` : ''}
                          </span>
                        </div>
                      );
                    })}
                    {plan.exercises.length > 5 && (
                      <p className="text-[11px] text-slate-400">+{plan.exercises.length - 5}</p>
                    )}
                  </div>
                </div>
                <button type="button" onClick={() => onStartPlan(plan)} className={secondaryBtnCls}>
                  <Play className="w-3.5 h-3.5" />
                  {lang === 'uz' ? 'Boshlash' : 'Start session'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create / Edit Workout Template Sheet */}
      <Sheet
        open={sheetOpen}
        title={
          editing
            ? lang === 'uz'
              ? 'Mashgʻulotni tahrirlash'
              : 'Edit Workout Plan'
            : lang === 'uz'
            ? 'Yangi mashgʻulot rejasi'
            : 'New Workout Plan'
        }
        onClose={() => setSheetOpen(false)}
      >
        <form onSubmit={savePlan} className="space-y-4">
          {formErr && <p className="text-xs text-red-700 dark:text-red-400">{formErr}</p>}
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Nomi' : 'Workout name'} *</label>
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Tavsif' : 'Description'}</label>
            <input
              className={inputCls}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={lang === 'uz' ? 'Masalan: Asosiy kuch va mobillik' : 'e.g. Strength & gentle mobility'}
            />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Hafta kunlari' : 'Scheduled days'}</label>
            <div className="grid grid-cols-7 gap-1.5">
              {MON_TO_SUN.map((dow) => (
                <button
                  key={dow}
                  type="button"
                  onClick={() =>
                    setDays((prev) => (prev.includes(dow) ? prev.filter((d) => d !== dow) : [...prev, dow]))
                  }
                  className={`min-h-[38px] rounded-xl text-xs font-medium border cursor-pointer ${
                    days.includes(dow)
                      ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                      : 'border-slate-200 dark:border-white/[0.09] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {weekdayShort[lang][dow]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className={labelCls}>{lang === 'uz' ? 'Mashq qoʻshish' : 'Add exercise'}</label>
            <div className="flex gap-2">
              <select className={inputCls} value={addExId} onChange={(e) => setAddExId(e.target.value)}>
                {state.exercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const info = state.exercises.find((e) => e.id === addExId);
                  if (!info) return;
                  setExercises((prev) => [
                    ...prev,
                    {
                      exerciseId: info.id,
                      sets: info.defaultSets,
                      reps: info.defaultReps,
                      restSec: info.defaultRestSec || state.fitness.settings.defaultRestSec,
                    },
                  ]);
                }}
                aria-label={lang === 'uz' ? 'Mashq qoʻshish' : 'Add exercise'}
                className={secondaryBtnCls}
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {exercises.map((pe, idx) => {
              const info = state.exercises.find((e) => e.id === pe.exerciseId);
              return (
                <div
                  key={`${pe.exerciseId}-${idx}`}
                  className="p-3 rounded-2xl glass-surface-subtle space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {idx + 1}. {info?.name ?? pe.exerciseId}
                    </p>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => reorderExercise(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move up"
                        className="p-1.5 text-slate-500 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => reorderExercise(idx, 1)}
                        disabled={idx === exercises.length - 1}
                        aria-label="Move down"
                        className="p-1.5 text-slate-500 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setExercises((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove exercise"
                        className="p-1.5 text-red-700 dark:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-xs">
                    <div>
                      <label className="text-[11px] text-slate-500 block">Sets</label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        className={`${inputCls} min-h-[36px] py-1 px-2 text-xs tabular-nums`}
                        value={pe.sets}
                        onChange={(e) =>
                          setExercises((prev) =>
                            prev.map((x, i) => (i === idx ? {...x, sets: Math.max(1, Number(e.target.value) || 1)} : x)),
                          )
                        }
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500 block">Reps</label>
                      <input
                        className={`${inputCls} min-h-[36px] py-1 px-2 text-xs`}
                        value={pe.reps}
                        onChange={(e) =>
                          setExercises((prev) => prev.map((x, i) => (i === idx ? {...x, reps: e.target.value} : x)))
                        }
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500 block">{unit}</label>
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        className={`${inputCls} min-h-[36px] py-1 px-2 text-xs tabular-nums`}
                        value={pe.targetWeightKg ?? ''}
                        placeholder="0"
                        onChange={(e) =>
                          setExercises((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? {...x, targetWeightKg: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value) || 0)}
                                : x,
                            ),
                          )
                        }
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500 block">Rest (s)</label>
                      <input
                        type="number"
                        min={0}
                        max={600}
                        className={`${inputCls} min-h-[36px] py-1 px-2 text-xs tabular-nums`}
                        value={pe.restSec}
                        onChange={(e) =>
                          setExercises((prev) =>
                            prev.map((x, i) => (i === idx ? {...x, restSec: Math.max(0, Number(e.target.value) || 0)} : x)),
                          )
                        }
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div>
            <label className={labelCls}>{t.notes}</label>
            <textarea className={`${inputCls} min-h-[68px]`} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSheetOpen(false)} className={secondaryBtnCls}>
              {t.cancel}
            </button>
            <button type="submit" className={primaryBtnCls}>
              {t.save}
            </button>
          </div>
        </form>
      </Sheet>

      {/* Move Workout Day Sheet */}
      <Sheet
        open={Boolean(moveTarget)}
        title={lang === 'uz' ? 'Boshqa kunga koʻchirish' : 'Move workout to another day'}
        onClose={() => setMoveTarget(null)}
      >
        {moveTarget && (
          <div className="space-y-3">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {moveTarget.plan.name}: {weekdayShort[lang][moveTarget.fromDay]} →
            </p>
            <div className="grid grid-cols-7 gap-1.5">
              {MON_TO_SUN.map((dow) => (
                <button
                  key={dow}
                  type="button"
                  onClick={() => movePlanDay(moveTarget.plan, moveTarget.fromDay, dow)}
                  className={`min-h-[44px] rounded-xl text-xs font-medium border cursor-pointer ${
                    dow === moveTarget.fromDay
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-white/[0.09] hover:bg-slate-100 dark:hover:bg-white/5 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {weekdayShort[lang][dow]}
                </button>
              ))}
            </div>
          </div>
        )}
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title={t.delete}
        description={t.confirmDelete}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        destructive
        onConfirm={() => {
          if (deleteId) {
            onUpdate((prev) => ({...prev, workoutPlans: prev.workoutPlans.filter((p) => p.id !== deleteId)}));
            setDeleteId(null);
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
