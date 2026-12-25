import React, {useMemo, useState} from 'react';
import {Droplets, Edit3, Plus, Trash2} from 'lucide-react';
import {AppDataState, WaterIntakeEntry} from '../../types';
import {appendWaterEntry, recalcWaterDayFromEntries} from '../../lib/fitnessUtils';
import {shortDayLabel, todayISO} from '../../lib/utils';
import {
  ConfirmDialog,
  EmptyState,
  inputCls,
  labelCls,
  primaryBtnCls,
  secondaryBtnCls,
  Sheet,
} from '../ui';

function getLastNDays(n: number, endISO: string): string[] {
  const out: string[] = [];
  const base = new Date(`${endISO}T12:00:00`);
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  onOpenSettings?: () => void;
}

export const FitnessHydration: React.FC<Props> = ({state, onUpdate, onOpenSettings}) => {
  const lang = state.settings.language;
  const today = todayISO();
  const presets = state.fitness.settings.waterServingPresetsMl;

  const [selectedDate, setSelectedDate] = useState(today);
  const [customMl, setCustomMl] = useState('300');
  const [customLabel, setCustomLabel] = useState('');
  const [editing, setEditing] = useState<WaterIntakeEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WaterIntakeEntry | null>(null);

  const dayEntries = useMemo(
    () =>
      state.fitness.waterEntries
        .filter((e) => e.date === selectedDate)
        .sort((a, b) => `${b.time}${b.createdAt}`.localeCompare(`${a.time}${a.createdAt}`)),
    [state.fitness.waterEntries, selectedDate],
  );

  const dayTotalMl = state.waterLogs.find((w) => w.date === selectedDate)?.ml ?? 0;

  const sevenDays = useMemo(() => {
    return getLastNDays(7, today).map((date) => ({
      date,
      label: shortDayLabel(date, lang),
      ml: state.waterLogs.find((w) => w.date === date)?.ml ?? 0,
    }));
  }, [state.waterLogs, today, lang]);

  const maxMl = Math.max(500, ...sevenDays.map((d) => d.ml));

  const addWater = (ml: number, label?: string) => {
    if (!Number.isFinite(ml) || ml <= 0) return;
    onUpdate((prev) => appendWaterEntry(prev, selectedDate, ml, label));
  };

  const saveEdit = () => {
    if (!editing) return;
    const cleanMl = Math.max(10, Math.min(5000, Math.round(editing.ml)));
    onUpdate((prev) => {
      const nextEntries = prev.fitness.waterEntries.map((e) =>
        e.id === editing.id
          ? {...editing, ml: cleanMl, updatedAt: new Date().toISOString()}
          : e,
      );
      return recalcWaterDayFromEntries(prev, nextEntries, editing.date);
    });
    setEditing(null);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    onUpdate((prev) => {
      const nextEntries = prev.fitness.waterEntries.filter((e) => e.id !== deleteTarget.id);
      return recalcWaterDayFromEntries(prev, nextEntries, deleteTarget.date);
    });
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-4">
      <div className="fitness-hero-ambient rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-sky-800 dark:text-sky-300/90 inline-flex items-center gap-1.5">
              <Droplets className="w-4 h-4" />
              {selectedDate === today
                ? lang === 'uz'
                  ? 'Bugungi suv isteʼmoli'
                  : "Today's water intake"
                : selectedDate}
            </p>
            <p className="text-3xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
              {dayTotalMl} <span className="text-sm font-normal text-slate-500">ml</span>
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300/85 mt-1">
              {lang === 'uz'
                ? 'Suv ehtiyoji ob-havo, faollik va tana holatiga qarab farq qiladi — qatʼiy meʼyor majburlanmaydi.'
                : 'Hydration needs vary by climate, activity, and thirst — no rigid target is enforced.'}
            </p>
          </div>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="min-h-[40px] px-3 rounded-xl bg-white/70 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/10 text-xs tabular-nums"
          />
        </div>

        {/* Quick-Add Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {presets.map((ml) => (
            <button
              key={ml}
              type="button"
              onClick={() => addWater(ml)}
              className="min-h-[44px] px-4 rounded-2xl bg-white/80 dark:bg-white/[0.08] border border-sky-500/25 hover:bg-sky-500/15 text-sm font-semibold tabular-nums text-slate-900 dark:text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-sky-600 dark:text-sky-300" />
              {ml} ml
            </button>
          ))}
        </div>

        {/* Custom Serving */}
        <div className="grid grid-cols-1 sm:grid-cols-[7rem_1fr_auto] gap-2">
          <input
            type="number"
            min={10}
            max={5000}
            value={customMl}
            onChange={(e) => setCustomMl(e.target.value)}
            aria-label="Custom ml"
            className={inputCls}
          />
          <input
            type="text"
            value={customLabel}
            onChange={(e) => setCustomLabel(e.target.value)}
            placeholder={lang === 'uz' ? 'Izoh (masalan: idish, mashgʻulotdan soʻng)' : 'Label (e.g. bottle, post-workout)'}
            className={inputCls}
          />
          <button
            type="button"
            onClick={() => {
              addWater(Number(customMl) || 250, customLabel);
              setCustomLabel('');
            }}
            className={primaryBtnCls}
          >
            <Plus className="w-4 h-4" />
            {lang === 'uz' ? 'Qoʻshish' : 'Add'}
          </button>
        </div>
      </div>

      {/* 7-Day History */}
      <div className="glass-surface rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'uz' ? 'Soʻnggi 7 kun' : 'Last 7 days'}
          </h3>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="text-xs font-medium text-emerald-700 dark:text-emerald-400 cursor-pointer"
            >
              {lang === 'uz' ? 'Porsiya va eslatmalar' : 'Presets & reminders'}
            </button>
          )}
        </div>
        <div className="grid grid-cols-7 gap-2 items-end h-32">
          {sevenDays.map((d) => {
            const hPct = d.ml === 0 ? 6 : Math.max(12, Math.round((d.ml / maxMl) * 100));
            return (
              <button
                key={d.date}
                type="button"
                onClick={() => setSelectedDate(d.date)}
                className="flex flex-col items-center justify-end gap-1.5 h-full cursor-pointer"
              >
                <span className="text-[10px] tabular-nums text-slate-600 dark:text-slate-300">
                  {d.ml > 0 ? `${Math.round(d.ml / 100) / 10}L` : '0'}
                </span>
                <div className="w-full max-w-[36px] flex-1 flex items-end">
                  <div
                    className={`w-full rounded-t-xl transition-all duration-300 ${
                      d.date === selectedDate
                        ? 'bg-sky-600 dark:bg-sky-400'
                        : d.ml > 0
                        ? 'bg-sky-500/45 dark:bg-sky-400/50'
                        : 'bg-slate-200/70 dark:bg-white/[0.08]'
                    }`}
                    style={{height: `${hPct}%`}}
                  />
                </div>
                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  {d.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Editable Entries for Selected Date */}
      <div className="glass-surface rounded-3xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          {lang === 'uz' ? `${selectedDate} yozuvlari` : `Entries for ${selectedDate}`}
        </h3>
        {dayEntries.length === 0 ? (
          <EmptyState
            title={lang === 'uz' ? 'Hali yozuv qoʻshilmagan' : 'No individual entries logged'}
            description={
              dayTotalMl > 0
                ? lang === 'uz'
                  ? `Ushbu kunda jami ${dayTotalMl} ml avvaldan saqlangan.`
                  : `${dayTotalMl} ml was previously saved for this day.`
                : lang === 'uz'
                ? 'Yuqoridagi tugmalar orqali tez qoʻshishingiz mumkin.'
                : 'Use quick-add buttons above to log water intake.'
            }
          />
        ) : (
          <div className="divide-y divide-slate-200/70 dark:divide-white/[0.07]">
            {dayEntries.map((entry) => (
              <div key={entry.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {entry.ml} ml
                    <span className="text-xs font-normal text-slate-500 ml-2">{entry.time}</span>
                  </p>
                  {entry.label && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">{entry.label}</p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setEditing({...entry})}
                    aria-label="Edit water entry"
                    className="min-h-[36px] min-w-[36px] rounded-xl bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(entry)}
                    aria-label="Delete water entry"
                    className="min-h-[36px] min-w-[36px] rounded-xl text-red-600 dark:text-red-400 hover:bg-red-500/10 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Sheet
        open={Boolean(editing)}
        title={lang === 'uz' ? 'Yozuvni tahrirlash' : 'Edit water entry'}
        onClose={() => setEditing(null)}
      >
        {editing && (
          <div className="space-y-4">
            <div>
              <label className={labelCls}>ml</label>
              <input
                type="number"
                min={10}
                max={5000}
                value={editing.ml}
                onChange={(e) => setEditing({...editing, ml: Number(e.target.value) || 0})}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Vaqt' : 'Time'}</label>
              <input
                type="time"
                value={editing.time}
                onChange={(e) => setEditing({...editing, time: e.target.value})}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Izoh' : 'Label'}</label>
              <input
                type="text"
                value={editing.label || ''}
                onChange={(e) => setEditing({...editing, label: e.target.value})}
                className={inputCls}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className={secondaryBtnCls}>
                {lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
              </button>
              <button type="button" onClick={saveEdit} className={primaryBtnCls}>
                {lang === 'uz' ? 'Saqlash' : 'Save'}
              </button>
            </div>
          </div>
        )}
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={lang === 'uz' ? 'Suv yozuvini oʻchirasizmi?' : 'Delete water entry?'}
        description={
          lang === 'uz'
            ? `${deleteTarget?.ml ?? 0} ml yozuvi oʻchiriladi va kunlik jami qayta hisoblanadi.`
            : `${deleteTarget?.ml ?? 0} ml will be removed and daily total recalculated.`
        }
        confirmLabel={lang === 'uz' ? 'Oʻchirish' : 'Delete'}
        cancelLabel={lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
