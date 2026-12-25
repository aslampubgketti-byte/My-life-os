import React, {useMemo, useState} from 'react';
import {BookmarkPlus, Edit3, Plus, Search, Trash2, Utensils} from 'lucide-react';
import {
  AppDataState,
  MealEntry,
  MealFoodItem,
  MealSlotType,
  SavedMealTemplate,
} from '../../types';
import {COMMON_FOODS} from '../../data/fitnessLibrary';
import {genId, getWeekDates, todayISO} from '../../lib/utils';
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

const SLOT_ORDER: MealSlotType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

const slotLabel = (slot: MealSlotType, lang: 'uz' | 'en') => {
  if (lang === 'uz') {
    return {
      breakfast: 'Nonushta',
      lunch: 'Tushlik',
      dinner: 'Kechki ovqat',
      snack: 'Tamaddi',
    }[slot];
  }
  return {
    breakfast: 'Breakfast',
    lunch: 'Lunch',
    dinner: 'Dinner',
    snack: 'Snack',
  }[slot];
};

const unitLabel = (u: MealFoodItem['unit'], lang: 'uz' | 'en') => {
  if (lang === 'uz') {
    return {g: 'g', ml: 'ml', portion: 'porsiya', piece: 'dona'}[u];
  }
  return {g: 'g', ml: 'ml', portion: 'portion', piece: 'piece'}[u];
};

export const FitnessNutrition: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const showEstimates = state.fitness.settings.showEstimatedNutrition;
  const today = todayISO();

  const [selectedDate, setSelectedDate] = useState(today);
  const [rangeMode, setRangeMode] = useState<'day' | 'week'>('day');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteMeal, setDeleteMeal] = useState<MealEntry | null>(null);
  const [deleteTplId, setDeleteTplId] = useState<string | null>(null);

  // Meal builder form
  const [mealType, setMealType] = useState<MealSlotType>('breakfast');
  const [mealName, setMealName] = useState('');
  const [mealTime, setMealTime] = useState('08:30');
  const [mealNotes, setMealNotes] = useState('');
  const [items, setItems] = useState<MealFoodItem[]>([]);
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);

  // Add item inputs
  const [foodQuery, setFoodQuery] = useState('');
  const [customFoodName, setCustomFoodName] = useState('');
  const [customQty, setCustomQty] = useState('1');
  const [customUnit, setCustomUnit] = useState<MealFoodItem['unit']>('portion');

  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);
  const weekSet = useMemo(() => new Set(weekDates), [weekDates]);

  const visibleMeals = useMemo(() => {
    return [...state.meals]
      .filter((m) => (rangeMode === 'day' ? m.date === selectedDate : weekSet.has(m.date)))
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  }, [state.meals, rangeMode, selectedDate, weekSet]);

  const filteredCommonFoods = useMemo(() => {
    const q = foodQuery.trim().toLowerCase();
    if (!q) return COMMON_FOODS.slice(0, 6);
    return COMMON_FOODS.filter(
      (f) => f.nameUz.toLowerCase().includes(q) || f.nameEn.toLowerCase().includes(q),
    );
  }, [foodQuery]);

  const estimateTotals = (list: MealFoodItem[]) => {
    let kcal = 0;
    let proteinG = 0;
    let carbsG = 0;
    let fatG = 0;
    let hasAny = false;
    for (const it of list) {
      if (it.kcal !== undefined || it.proteinG !== undefined) {
        hasAny = true;
        kcal += it.kcal || 0;
        proteinG += it.proteinG || 0;
        carbsG += it.carbsG || 0;
        fatG += it.fatG || 0;
      }
    }
    return hasAny
      ? {
          kcal: Math.round(kcal),
          proteinG: Math.round(proteinG * 10) / 10,
          carbsG: Math.round(carbsG * 10) / 10,
          fatG: Math.round(fatG * 10) / 10,
        }
      : null;
  };

  const dayEstimatedTotals = useMemo(() => {
    if (!showEstimates || rangeMode !== 'day') return null;
    const allItems = visibleMeals.flatMap((m) => m.items || []);
    return estimateTotals(allItems);
  }, [visibleMeals, showEstimates, rangeMode]);

  const openNewMeal = (slot: MealSlotType = 'breakfast') => {
    const now = new Date();
    setEditingId(null);
    setMealType(slot);
    setMealName(slotLabel(slot, lang));
    setMealTime(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
    setMealNotes('');
    setItems([]);
    setSaveAsTemplate(false);
    setFoodQuery('');
    setCustomFoodName('');
    setCustomQty('1');
    setCustomUnit('portion');
    setSheetOpen(true);
  };

  const openEditMeal = (meal: MealEntry) => {
    setEditingId(meal.id);
    setMealType(meal.mealType || 'lunch');
    setMealName(meal.mealName);
    setMealTime(meal.time || '12:00');
    setMealNotes(meal.notes || '');
    setItems(meal.items ? JSON.parse(JSON.stringify(meal.items)) : []);
    setSaveAsTemplate(false);
    setSheetOpen(true);
  };

  const addCommonFood = (food: (typeof COMMON_FOODS)[number]) => {
    const qty = food.defaultQty;
    const factor = food.defaultUnit === 'g' || food.defaultUnit === 'ml' ? qty / 100 : qty;
    const item: MealFoodItem = {
      id: genId('fi'),
      name: lang === 'uz' ? food.nameUz : food.nameEn,
      quantity: qty,
      unit: food.defaultUnit,
      kcal: Math.round(food.per100g.kcal * factor),
      proteinG: Math.round(food.per100g.proteinG * factor * 10) / 10,
      carbsG: Math.round(food.per100g.carbsG * factor * 10) / 10,
      fatG: Math.round(food.per100g.fatG * factor * 10) / 10,
      isEstimate: true,
    };
    setItems((prev) => [...prev, item]);
    setFoodQuery('');
  };

  const addCustomFoodItem = () => {
    const name = customFoodName.trim();
    if (!name) return;
    const qty = Math.max(0.1, Number(customQty) || 1);
    setItems((prev) => [
      ...prev,
      {
        id: genId('fi'),
        name,
        quantity: qty,
        unit: customUnit,
        isEstimate: false,
      },
    ]);
    setCustomFoodName('');
    setCustomQty('1');
  };

  const handleItemQtyChange = (id: string, nextQty: number) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const safeQty = Math.max(0.1, nextQty);
        const ratio = it.quantity > 0 ? safeQty / it.quantity : 1;
        return {
          ...it,
          quantity: safeQty,
          ...(it.kcal !== undefined ? {kcal: Math.round(it.kcal * ratio)} : {}),
          ...(it.proteinG !== undefined ? {proteinG: Math.round(it.proteinG * ratio * 10) / 10} : {}),
          ...(it.carbsG !== undefined ? {carbsG: Math.round(it.carbsG * ratio * 10) / 10} : {}),
          ...(it.fatG !== undefined ? {fatG: Math.round(it.fatG * ratio * 10) / 10} : {}),
        };
      }),
    );
  };

  const saveMeal = () => {
    const nowIso = new Date().toISOString();
    const summaryFoods =
      items.length > 0
        ? items.map((i) => `${i.name} (${i.quantity} ${unitLabel(i.unit, lang)})`).join(', ')
        : mealName.trim();
    const finalName = mealName.trim() || slotLabel(mealType, lang);
    if (!finalName && items.length === 0) return;

    const entry: MealEntry = {
      id: editingId || genId('ml'),
      date: selectedDate,
      time: mealTime || '12:00',
      mealName: finalName,
      mealType,
      foods: summaryFoods || finalName,
      portion: `${items.length || 1} ${lang === 'uz' ? 'mahsulot' : 'item(s)'}`,
      items,
      notes: mealNotes.trim() || undefined,
      createdAt: editingId
        ? state.meals.find((m) => m.id === editingId)?.createdAt || nowIso
        : nowIso,
      updatedAt: nowIso,
    };

    onUpdate((prev) => {
      const nextMeals = editingId
        ? prev.meals.map((m) => (m.id === editingId ? entry : m))
        : [entry, ...prev.meals];
      const nextTemplates = saveAsTemplate
        ? [
            {
              id: genId('mtpl'),
              name: finalName,
              mealType,
              foods: entry.foods,
              portion: entry.portion,
              items,
              notes: entry.notes,
              createdAt: nowIso,
              updatedAt: nowIso,
            } as SavedMealTemplate,
            ...prev.fitness.savedMeals,
          ]
        : prev.fitness.savedMeals;
      return {
        ...prev,
        meals: nextMeals,
        fitness: {...prev.fitness, savedMeals: nextTemplates},
      };
    });

    setSheetOpen(false);
  };

  const logFromTemplate = (tpl: SavedMealTemplate) => {
    const now = new Date();
    const entry: MealEntry = {
      id: genId('ml'),
      date: selectedDate,
      time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
      mealName: tpl.name,
      mealType: tpl.mealType,
      foods: tpl.foods,
      portion: tpl.portion,
      items: tpl.items.map((it) => ({...it, id: genId('fi')})),
      notes: tpl.notes,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    onUpdate((prev) => ({
      ...prev,
      meals: [entry, ...prev.meals],
    }));
  };

  return (
    <div className="space-y-4">
      {/* Header Controls */}
      <div className="glass-surface rounded-3xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <Utensils className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              {lang === 'uz' ? 'Ovqatlanish jurnali' : 'Food journal'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'uz'
                ? 'Kundalik muvozanatli ovqatlanishni qayd eting. Kaloriya cheklovlari yoki qatʼiy maqsadlar yoʻq.'
                : 'Track regular balanced meals. No restrictive targets or calorie deficits.'}
            </p>
          </div>
          <button type="button" onClick={() => openNewMeal('lunch')} className={primaryBtnCls}>
            <Plus className="w-4 h-4" />
            {lang === 'uz' ? 'Ovqat qoʻshish' : 'Add meal'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/10 text-xs tabular-nums text-slate-800 dark:text-slate-200"
          />
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-white/[0.06] p-1">
            <button
              type="button"
              onClick={() => setRangeMode('day')}
              className={`min-h-[32px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
                rangeMode === 'day'
                  ? 'bg-white dark:bg-[#1C222B] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {lang === 'uz' ? 'Kunlik' : 'Daily'}
            </button>
            <button
              type="button"
              onClick={() => setRangeMode('week')}
              className={`min-h-[32px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
                rangeMode === 'week'
                  ? 'bg-white dark:bg-[#1C222B] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {lang === 'uz' ? 'Haftalik' : 'Weekly'}
            </button>
          </div>
        </div>

        {showEstimates && dayEstimatedTotals && (
          <div className="rounded-2xl bg-emerald-500/8 border border-emerald-500/20 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-emerald-900 dark:text-emerald-200">
              {lang === 'uz'
                ? 'Taxminiy kunlik qiymatlar (Estimate)'
                : 'Estimated daily values (reference only)'}
            </span>
            <span className="tabular-nums text-slate-700 dark:text-slate-200 font-medium">
              ~{dayEstimatedTotals.kcal} kcal · {lang === 'uz' ? 'Oqsil' : 'P'} {dayEstimatedTotals.proteinG}g ·{' '}
              {lang === 'uz' ? 'Uglevod' : 'C'} {dayEstimatedTotals.carbsG}g ·{' '}
              {lang === 'uz' ? 'Yogʻ' : 'F'} {dayEstimatedTotals.fatG}g
            </span>
          </div>
        )}
      </div>

      {/* Quick Slot Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {SLOT_ORDER.map((slot) => (
          <button
            key={slot}
            type="button"
            onClick={() => openNewMeal(slot)}
            className="glass-surface min-h-[48px] px-3.5 rounded-2xl text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-emerald-500/10 flex items-center justify-between gap-2 cursor-pointer"
          >
            <span>{slotLabel(slot, lang)}</span>
            <Plus className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
          </button>
        ))}
      </div>

      {/* Saved Reusable Meals */}
      {state.fitness.savedMeals.length > 0 && (
        <div className="glass-surface rounded-3xl p-4 sm:p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <BookmarkPlus className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            {lang === 'uz' ? 'Tez-tez isteʼmol qilinadigan taomlar' : 'Saved meal templates'}
          </h3>
          <div className="flex flex-wrap gap-2">
            {state.fitness.savedMeals.map((tpl) => (
              <div
                key={tpl.id}
                className="inline-flex items-center gap-1 rounded-2xl border border-slate-200 dark:border-white/10 bg-white/60 dark:bg-white/[0.04] pl-3 pr-1.5 py-1.5"
              >
                <button
                  type="button"
                  onClick={() => logFromTemplate(tpl)}
                  className="text-xs font-medium text-slate-800 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-400 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {tpl.name}
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTplId(tpl.id)}
                  aria-label="Remove template"
                  className="min-w-[26px] min-h-[26px] rounded-lg text-slate-400 hover:text-red-500 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Meal Entries */}
      <div className="space-y-2.5">
        {visibleMeals.length === 0 ? (
          <div className="glass-surface rounded-3xl p-6">
            <EmptyState
              title={
                rangeMode === 'day'
                  ? lang === 'uz'
                    ? 'Bu kun uchun ovqatlar kiritilmagan'
                    : 'No meals logged for this day'
                  : lang === 'uz'
                  ? 'Ushbu haftada yozuvlar yoʻq'
                  : 'No meals logged this week'
              }
              description={
                lang === 'uz'
                  ? 'Mahsulotlarni gramm, porsiya, ml yoki dona boʻyicha yozishingiz mumkin.'
                  : 'Log items by grams, portion, ml, or piece.'
              }
            />
          </div>
        ) : (
          visibleMeals.map((meal) => {
            const est = showEstimates && meal.items ? estimateTotals(meal.items) : null;
            return (
              <div
                key={meal.id}
                className="glass-surface rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {meal.mealName}
                    </p>
                    {meal.mealType && (
                      <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        {slotLabel(meal.mealType, lang)}
                      </span>
                    )}
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {rangeMode === 'week' ? `${meal.date} · ` : ''}
                      {meal.time}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {meal.foods}
                  </p>
                  {est && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {lang === 'uz' ? 'Taxminiy:' : 'Estimate:'} ~{est.kcal} kcal · P {est.proteinG}g · C{' '}
                      {est.carbsG}g · F {est.fatG}g
                    </p>
                  )}
                  {meal.notes && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{meal.notes}</p>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditMeal(meal)}
                    aria-label="Edit meal"
                    className="min-h-[36px] min-w-[36px] rounded-xl bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteMeal(meal)}
                    aria-label="Delete meal"
                    className="min-h-[36px] min-w-[36px] rounded-xl text-red-600 dark:text-red-400 hover:bg-red-500/10 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add/Edit Meal Sheet */}
      <Sheet
        open={sheetOpen}
        title={
          editingId
            ? lang === 'uz'
              ? 'Ovqat yozuvini tahrirlash'
              : 'Edit meal'
            : lang === 'uz'
            ? 'Yangi ovqat yozuvi'
            : 'Log meal'
        }
        onClose={() => setSheetOpen(false)}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Tur' : 'Meal slot'}</label>
              <select
                value={mealType}
                onChange={(e) => setMealType(e.target.value as MealSlotType)}
                className={inputCls}
              >
                {SLOT_ORDER.map((s) => (
                  <option key={s} value={s}>
                    {slotLabel(s, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Vaqt' : 'Time'}</label>
              <input
                type="time"
                value={mealTime}
                onChange={(e) => setMealTime(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Taom nomi' : 'Meal title'}</label>
            <input
              type="text"
              value={mealName}
              onChange={(e) => setMealName(e.target.value)}
              className={inputCls}
            />
          </div>

          {/* Quick Add from Reference Foods (clearly labeled Estimate) */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {lang === 'uz' ? 'Mahsulot qoʻshish (Taxminiy)' : 'Quick-add food (Estimate)'}
              </p>
              <span className="text-[10px] text-slate-500 dark:text-slate-400">
                {lang === 'uz' ? '100g/ml boʻyicha taxmin' : 'Estimated per 100g/ml'}
              </span>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={foodQuery}
                onChange={(e) => setFoodQuery(e.target.value)}
                placeholder={lang === 'uz' ? 'Masalan: tuxum, grechka, tovuq...' : 'Search eggs, oats, rice...'}
                className="w-full min-h-[38px] pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/10 text-xs"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {filteredCommonFoods.map((food) => (
                <button
                  key={food.id}
                  type="button"
                  onClick={() => addCommonFood(food)}
                  className="min-h-[32px] px-2.5 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-emerald-500/15 text-[11px] font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  + {lang === 'uz' ? food.nameUz : food.nameEn}
                </button>
              ))}
            </div>
          </div>

          {/* Add Custom Product */}
          <div className="space-y-2">
            <label className={labelCls}>
              {lang === 'uz' ? 'Oʻz mahsulotingizni qoʻshish' : 'Add custom item'}
            </label>
            <div className="grid grid-cols-[1fr_4.5rem_5.5rem_auto] gap-2">
              <input
                type="text"
                value={customFoodName}
                onChange={(e) => setCustomFoodName(e.target.value)}
                placeholder={lang === 'uz' ? 'Masalan: Palov' : 'e.g. Homemade soup'}
                className="min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/10 text-xs"
              />
              <input
                type="number"
                min={0.1}
                step="0.5"
                value={customQty}
                onChange={(e) => setCustomQty(e.target.value)}
                className="min-h-[40px] px-2 rounded-xl bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/10 text-xs tabular-nums"
              />
              <select
                value={customUnit}
                onChange={(e) => setCustomUnit(e.target.value as MealFoodItem['unit'])}
                className="min-h-[40px] px-1.5 rounded-xl bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/10 text-xs"
              >
                <option value="portion">{unitLabel('portion', lang)}</option>
                <option value="g">{unitLabel('g', lang)}</option>
                <option value="ml">{unitLabel('ml', lang)}</option>
                <option value="piece">{unitLabel('piece', lang)}</option>
              </select>
              <button
                type="button"
                onClick={addCustomFoodItem}
                aria-label="Add custom item"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-600 text-white flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Added Items */}
          {items.length > 0 && (
            <div className="space-y-2">
              {items.map((it) => (
                <div
                  key={it.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-white/[0.04] px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                      {it.name}
                      {it.isEstimate && showEstimates && (
                        <span className="text-[10px] text-slate-500 ml-1.5">
                          ({lang === 'uz' ? 'Taxminiy' : 'Est.'})
                        </span>
                      )}
                    </p>
                    {showEstimates && it.kcal !== undefined && (
                      <p className="text-[10px] text-slate-500 tabular-nums">
                        ~{it.kcal} kcal · P {it.proteinG}g · C {it.carbsG}g · F {it.fatG}g
                      </p>
                    )}
                  </div>
                  <input
                    type="number"
                    min={0.1}
                    step="1"
                    value={it.quantity}
                    onChange={(e) => handleItemQtyChange(it.id, Number(e.target.value) || 1)}
                    className="w-16 min-h-[32px] px-2 rounded-lg bg-white dark:bg-[#0B0D10] border border-slate-200 dark:border-white/10 text-xs tabular-nums"
                  />
                  <span className="text-slate-500 shrink-0">{unitLabel(it.unit, lang)}</span>
                  <button
                    type="button"
                    onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                    aria-label="Remove item"
                    className="text-slate-400 hover:text-red-500 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Izoh' : 'Notes'}</label>
            <textarea
              rows={2}
              value={mealNotes}
              onChange={(e) => setMealNotes(e.target.value)}
              className={`${inputCls} resize-y`}
            />
          </div>

          {!editingId && (
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={saveAsTemplate}
                onChange={(e) => setSaveAsTemplate(e.target.checked)}
                className="w-4 h-4 accent-[var(--lg-accent)]"
              />
              {lang === 'uz'
                ? 'Qayta ishlatish uchun shablon sifatida saqlash'
                : 'Save as reusable meal template'}
            </label>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSheetOpen(false)} className={secondaryBtnCls}>
              {lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
            </button>
            <button type="button" onClick={saveMeal} className={primaryBtnCls}>
              {lang === 'uz' ? 'Saqlash' : 'Save meal'}
            </button>
          </div>
        </div>
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteMeal)}
        title={lang === 'uz' ? 'Ovqat yozuvini oʻchirasizmi?' : 'Delete meal entry?'}
        description={
          lang === 'uz'
            ? `"${deleteMeal?.mealName ?? ''}" yozuvi oʻchiriladi.`
            : `"${deleteMeal?.mealName ?? ''}" will be removed from your journal.`
        }
        confirmLabel={lang === 'uz' ? 'Oʻchirish' : 'Delete'}
        cancelLabel={lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
        destructive
        onConfirm={() => {
          if (deleteMeal) {
            onUpdate((prev) => ({
              ...prev,
              meals: prev.meals.filter((m) => m.id !== deleteMeal.id),
            }));
          }
          setDeleteMeal(null);
        }}
        onCancel={() => setDeleteMeal(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTplId)}
        title={lang === 'uz' ? 'Shablonni oʻchirasizmi?' : 'Delete saved meal?'}
        description={
          lang === 'uz'
            ? 'Avvalgi ovqat jurnali yozuvlaringiz saqlanib qoladi.'
            : 'Past meal journal entries will remain untouched.'
        }
        confirmLabel={lang === 'uz' ? 'Oʻchirish' : 'Delete'}
        cancelLabel={lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
        destructive
        onConfirm={() => {
          if (deleteTplId) {
            onUpdate((prev) => ({
              ...prev,
              fitness: {
                ...prev.fitness,
                savedMeals: prev.fitness.savedMeals.filter((t) => t.id !== deleteTplId),
              },
            }));
          }
          setDeleteTplId(null);
        }}
        onCancel={() => setDeleteTplId(null)}
      />
    </div>
  );
};
