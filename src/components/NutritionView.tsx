import React, {useMemo, useState} from 'react';
import {Droplets, Minus, Pencil, Plus, Trash2} from 'lucide-react';
import {AppDataState, MealEntry} from '../types';
import {genId, getWeekDates, shortDayLabel, todayISO} from '../lib/utils';
import {copy} from '../lib/i18n';
import {Card, ConfirmDialog, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

export const NutritionView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const today = todayISO();
  const weekDates = useMemo(() => getWeekDates(today), [today]);

  const [selectedDate, setSelectedDate] = useState(today);
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<MealEntry | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [mealName, setMealName] = useState('');
  const [foods, setFoods] = useState('');
  const [portion, setPortion] = useState('');
  const [time, setTime] = useState('08:00');
  const [date, setDate] = useState(today);
  const [notes, setNotes] = useState('');

  const waterMl = state.waterLogs.find((w) => w.date === selectedDate)?.ml ?? 0;
  const waterGoal = Math.max(500, state.settings.dailyWaterGoalMl || 2000);
  const waterPct = Math.min(100, Math.round((waterMl / waterGoal) * 100));

  const adjustWater = (delta: number) => {
    onUpdate((prev) => {
      const existing = prev.waterLogs.find((w) => w.date === selectedDate);
      const nextMl = Math.max(0, (existing?.ml ?? 0) + delta);
      const others = prev.waterLogs.filter((w) => w.date !== selectedDate);
      return {...prev, waterLogs: [...others, {date: selectedDate, ml: nextMl}]};
    });
  };

  const dayMeals = useMemo(
    () =>
      state.meals
        .filter((m) => m.date === selectedDate)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [state.meals, selectedDate],
  );

  const openNew = () => {
    setEditing(null);
    const now = new Date();
    setTime(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
    setDate(selectedDate);
    setMealName(lang === 'uz' ? 'Tushlik' : 'Lunch');
    setFoods('');
    setPortion('');
    setNotes('');
    setSheetOpen(true);
  };

  const openEdit = (m: MealEntry) => {
    setEditing(m);
    setMealName(m.mealName);
    setFoods(m.foods);
    setPortion(m.portion);
    setTime(m.time);
    setDate(m.date);
    setNotes(m.notes ?? '');
    setSheetOpen(true);
  };

  const saveMeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!foods.trim()) return;
    onUpdate((prev) => {
      if (editing) {
        return {
          ...prev,
          meals: prev.meals.map((m) =>
            m.id === editing.id
              ? {...m, mealName: mealName.trim() || 'Ovqat', foods: foods.trim(), portion: portion.trim(), time, date, notes: notes.trim() || undefined}
              : m,
          ),
        };
      }
      const next: MealEntry = {
        id: genId('meal'),
        date,
        time,
        mealName: mealName.trim() || 'Ovqat',
        foods: foods.trim(),
        portion: portion.trim(),
        notes: notes.trim() || undefined,
        createdAt: new Date().toISOString(),
      };
      return {...prev, meals: [...prev.meals, next]};
    });
    setSheetOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Kaloriya sanash majburiy emas — sogʻlom odat' : 'Healthy eating habits, no obsessive counting'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
            {lang === 'uz' ? 'Ovqatlanish va suv' : 'Nutrition Journal'}
          </h1>
        </div>
        <button type="button" onClick={openNew} className={primaryBtnCls}>
          <Plus className="w-4 h-4" />
          {lang === 'uz' ? 'Ovqat yozish' : 'Log meal'}
        </button>
      </div>

      {/* Date strip */}
      <div className="grid grid-cols-7 gap-1.5">
        {weekDates.map((iso) => {
          const isSelected = iso === selectedDate;
          return (
            <button
              key={iso}
              type="button"
              onClick={() => setSelectedDate(iso)}
              className={`min-h-[52px] rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                isSelected
                  ? 'bg-[#14532D] text-white dark:bg-emerald-600'
                  : 'bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#262C36] text-slate-600 dark:text-slate-400'
              }`}
            >
              <span className="text-[10px] font-medium">{shortDayLabel(iso, lang)}</span>
              <span className="text-xs font-semibold tabular-nums">{Number(iso.slice(8, 10))}</span>
            </button>
          );
        })}
      </div>

      {/* Water Intake Card */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Droplets className="w-5 h-5 text-[#14532D] dark:text-emerald-400" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {lang === 'uz' ? 'Suv ichish' : 'Water intake'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {waterMl} ml / {waterGoal} ml ({waterPct}%)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => adjustWater(-250)}
              aria-label="-250ml"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-[#262C36] hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => adjustWater(250)} className={`${secondaryBtnCls} min-h-[40px] px-3 text-xs tabular-nums`}>
              +250 ml
            </button>
            <button type="button" onClick={() => adjustWater(500)} className={`${primaryBtnCls} min-h-[40px] px-3 text-xs tabular-nums`}>
              +500 ml
            </button>
          </div>
        </div>
        <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-white/5 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#14532D] dark:bg-emerald-500 transition-all duration-300"
            style={{width: `${waterPct}%`}}
          />
        </div>
      </Card>

      {/* Day / Week toggle */}
      <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-white/5">
        <button
          type="button"
          onClick={() => setViewMode('day')}
          className={`min-h-[36px] px-4 rounded-lg text-xs font-medium cursor-pointer ${
            viewMode === 'day' ? 'bg-white dark:bg-[#161B22] text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {lang === 'uz' ? 'Kunlik' : 'Daily'}
        </button>
        <button
          type="button"
          onClick={() => setViewMode('week')}
          className={`min-h-[36px] px-4 rounded-lg text-xs font-medium cursor-pointer ${
            viewMode === 'week' ? 'bg-white dark:bg-[#161B22] text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {lang === 'uz' ? 'Haftalik tarix' : 'Weekly history'}
        </button>
      </div>

      {viewMode === 'day' ? (
        <Card className="overflow-hidden">
          {dayMeals.length === 0 ? (
            <EmptyState
              title={lang === 'uz' ? 'Bugungi ovqatlar yozilmagan' : 'No meals logged for this day'}
              description={lang === 'uz' ? 'Nonushta, tushlik yoki kechki ovqatni taxminiy porsiyasi bilan yozing.' : 'Record meals with approximate portions.'}
            />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-[#262C36]">
              {dayMeals.map((m) => (
                <li key={m.id} className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {m.mealName} <span className="font-normal text-xs text-slate-500 tabular-nums">· {m.time}</span>
                    </p>
                    <p className="text-sm text-slate-700 dark:text-slate-300 mt-1">{m.foods}</p>
                    {(m.portion || m.notes) && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {m.portion}
                        {m.portion && m.notes ? ' · ' : ''}
                        {m.notes}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(m)}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteId(m.id)}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : (
        <div className="space-y-3">
          {weekDates.map((iso) => {
            const meals = state.meals.filter((m) => m.date === iso);
            const ml = state.waterLogs.find((w) => w.date === iso)?.ml ?? 0;
            return (
              <Card key={iso} className="p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {shortDayLabel(iso, lang)} · {iso}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                    {meals.length} {lang === 'uz' ? 'ovqat' : 'meals'} · {ml} ml
                  </span>
                </div>
                {meals.length > 0 && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {meals.map((m) => `${m.mealName}: ${m.foods}`).join(' | ')}
                  </p>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Sheet open={sheetOpen} title={editing ? t.edit : lang === 'uz' ? 'Ovqat qoʻshish' : 'Log Meal'} onClose={() => setSheetOpen(false)}>
        <form onSubmit={saveMeal} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Sana' : 'Date'}</label>
              <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Vaqt' : 'Time'}</label>
              <input type="time" className={inputCls} value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Ovqat turi' : 'Meal'}</label>
            <div className="grid grid-cols-4 gap-1.5 mb-2">
              {(lang === 'uz' ? ['Nonushta', 'Tushlik', 'Kechki', 'Tamaddi'] : ['Breakfast', 'Lunch', 'Dinner', 'Snack']).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setMealName(preset)}
                  className={`min-h-[34px] rounded-lg text-xs border cursor-pointer ${
                    mealName === preset
                      ? 'bg-[#14532D] border-[#14532D] text-white dark:bg-emerald-600'
                      : 'border-slate-200 dark:border-[#262C36] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input className={inputCls} value={mealName} onChange={(e) => setMealName(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Taomlar nomi' : 'Foods'} *</label>
            <textarea
              className={`${inputCls} min-h-[72px]`}
              value={foods}
              onChange={(e) => setFoods(e.target.value)}
              placeholder={lang === 'uz' ? 'Masalan: tuxum, grechka, salat' : 'e.g. eggs, oats, fruit'}
              required
            />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Taxminiy porsiya' : 'Approximate portion'}</label>
            <input
              className={inputCls}
              value={portion}
              onChange={(e) => setPortion(e.target.value)}
              placeholder={lang === 'uz' ? 'Masalan: 1 kosa, oʻrtacha' : 'e.g. 1 bowl, medium'}
            />
          </div>
          <div>
            <label className={labelCls}>{t.notes}</label>
            <input className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} />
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

      <ConfirmDialog
        open={Boolean(deleteId)}
        title={t.delete}
        description={t.confirmDelete}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        destructive
        onConfirm={() => {
          if (deleteId) {
            onUpdate((prev) => ({...prev, meals: prev.meals.filter((m) => m.id !== deleteId)}));
            setDeleteId(null);
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
