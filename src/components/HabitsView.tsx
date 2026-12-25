import React, {useMemo, useState} from 'react';
import {Check, ChevronLeft, ChevronRight, Pencil, Plus, Trash2} from 'lucide-react';
import {AppDataState, HabitCategory, HabitItem, HabitScheduleType} from '../types';
import {
  computeHabitMissedLast30,
  computeHabitRate30,
  computeHabitStreak,
  genId,
  getMonthDates,
  getWeekDates,
  isHabitScheduledOnDate,
  shortDayLabel,
  todayISO,
} from '../lib/utils';
import {copy, habitCategoryLabels, weekdayShort} from '../lib/i18n';
import {Card, ConfirmDialog, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

const CATEGORIES: HabitCategory[] = ['worship', 'education', 'fitness', 'discipline', 'personal'];

export const HabitsView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const today = todayISO();
  const weekDates = useMemo(() => getWeekDates(today), [today]);

  const [viewMode, setViewMode] = useState<'week' | 'month'>('week');
  const [catFilter, setCatFilter] = useState<'all' | HabitCategory>('all');
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<HabitItem | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<HabitCategory>('discipline');
  const [scheduleType, setScheduleType] = useState<HabitScheduleType>('daily');
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [weeklyTarget, setWeeklyTarget] = useState(4);
  const [notes, setNotes] = useState('');

  const filtered = useMemo(
    () => state.habits.filter((h) => catFilter === 'all' || h.category === catFilter),
    [state.habits, catFilter],
  );

  const monthInfo = useMemo(() => {
    const base = new Date();
    base.setDate(1);
    base.setMonth(base.getMonth() + monthOffset);
    const y = base.getFullYear();
    const m = base.getMonth();
    const label = base.toLocaleDateString(lang === 'en' ? 'en-US' : 'uz-UZ', {month: 'long', year: 'numeric'});
    return {year: y, month: m, label, cells: getMonthDates(y, m)};
  }, [monthOffset, lang]);

  const overallRate = useMemo(() => {
    if (state.habits.length === 0) return 0;
    const sum = state.habits.reduce((s, h) => s + computeHabitRate30(h), 0);
    return Math.round(sum / state.habits.length);
  }, [state.habits]);

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setCategory('discipline');
    setScheduleType('daily');
    setSelectedDays([1, 2, 3, 4, 5]);
    setWeeklyTarget(4);
    setNotes('');
    setSheetOpen(true);
  };

  const openEdit = (h: HabitItem) => {
    setEditing(h);
    setTitle(h.title);
    setCategory(h.category);
    setScheduleType(h.scheduleType);
    setSelectedDays(h.selectedDays.length ? h.selectedDays : [1, 2, 3, 4, 5]);
    setWeeklyTarget(h.weeklyTarget || 4);
    setNotes(h.notes ?? '');
    setSheetOpen(true);
  };

  const saveHabit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onUpdate((prev) => {
      if (editing) {
        return {
          ...prev,
          habits: prev.habits.map((h) =>
            h.id === editing.id
              ? {
                  ...h,
                  title: trimmed,
                  category,
                  scheduleType,
                  selectedDays: scheduleType === 'selected_days' ? selectedDays : [],
                  weeklyTarget: scheduleType === 'weekly' ? Math.max(1, Math.min(7, weeklyTarget)) : 7,
                  notes: notes.trim() || undefined,
                }
              : h,
          ),
        };
      }
      const next: HabitItem = {
        id: genId('habit'),
        title: trimmed,
        category,
        scheduleType,
        selectedDays: scheduleType === 'selected_days' ? selectedDays : [],
        weeklyTarget: scheduleType === 'weekly' ? Math.max(1, Math.min(7, weeklyTarget)) : 7,
        notes: notes.trim() || undefined,
        completedDates: [],
        createdAt: new Date().toISOString(),
      };
      return {...prev, habits: [...prev.habits, next]};
    });
    setSheetOpen(false);
  };

  const toggleDate = (habitId: string, iso: string) => {
    onUpdate((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => {
        if (h.id !== habitId) return h;
        const exists = h.completedDates.includes(iso);
        return {
          ...h,
          completedDates: exists ? h.completedDates.filter((d) => d !== iso) : [...h.completedDates, iso].sort(),
        };
      }),
    }));
  };

  const toggleDayOfWeek = (dow: number) => {
    setSelectedDays((prev) => (prev.includes(dow) ? prev.filter((d) => d !== dow) : [...prev, dow]));
  };

  const activeHabitForMonth = useMemo(() => {
    if (selectedHabitId) {
      const found = state.habits.find((h) => h.id === selectedHabitId);
      if (found) return found;
    }
    return filtered[0] ?? null;
  }, [selectedHabitId, filtered, state.habits]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Mukammallik emas — barqarorlik' : 'Consistency over perfection'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
            {lang === 'uz' ? 'Odatlar tizimi' : 'Habit Tracker'}
          </h1>
        </div>
        <button type="button" onClick={openNew} className={primaryBtnCls}>
          <Plus className="w-4 h-4" />
          {lang === 'uz' ? 'Odat qoʻshish' : 'Add habit'}
        </button>
      </div>

      {/* Summary Bar */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'uz' ? 'Jami odat' : 'Total habits'}</p>
          <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">{state.habits.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'uz' ? 'Bugun bajarildi' : 'Done today'}</p>
          <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {state.habits.filter((h) => h.completedDates.includes(today)).length}/{state.habits.length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'uz' ? '30 kunlik oʻrtacha' : '30-day avg'}</p>
          <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">{overallRate}%</p>
        </Card>
      </div>

      {/* View Toggle & Category Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-white/5 self-start">
          <button
            type="button"
            onClick={() => setViewMode('week')}
            className={`min-h-[36px] px-4 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              viewMode === 'week'
                ? 'glass-surface text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {lang === 'uz' ? 'Haftalik' : 'Weekly'}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('month')}
            className={`min-h-[36px] px-4 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              viewMode === 'month'
                ? 'glass-surface text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {lang === 'uz' ? 'Oylik taqvim' : 'Monthly calendar'}
          </button>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => setCatFilter('all')}
            className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              catFilter === 'all'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5'
            }`}
          >
            {lang === 'uz' ? 'Barchasi' : 'All'}
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                catFilter === cat
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5'
              }`}
            >
              {habitCategoryLabels[lang][cat]}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            title={lang === 'uz' ? 'Hali odatlar qoʻshilmagan' : 'No habits yet'}
            description={
              lang === 'uz'
                ? 'Oʻtkazib yuborish ayb emas — asosiy maqsad yana qayta boshlash. Kichik odatlardan boshlang.'
                : 'Missing a day is normal — focus on restarting gently. Start with one small habit.'
            }
            action={
              <button type="button" onClick={openNew} className={secondaryBtnCls}>
                <Plus className="w-4 h-4" />
                {lang === 'uz' ? 'Odat yaratish' : 'Create habit'}
              </button>
            }
          />
        </Card>
      ) : viewMode === 'week' ? (
        <div className="space-y-3">
          {filtered.map((habit) => {
            const streak = computeHabitStreak(habit);
            const rate = computeHabitRate30(habit);
            const missed = computeHabitMissedLast30(habit);
            const weekHits = weekDates.filter((d) => habit.completedDates.includes(d)).length;
            const schedLabel =
              habit.scheduleType === 'daily'
                ? lang === 'uz'
                  ? 'Har kuni'
                  : 'Daily'
                : habit.scheduleType === 'weekly'
                ? lang === 'uz'
                  ? `Haftada ${habit.weeklyTarget} marta`
                  : `${habit.weeklyTarget}x / week`
                : habit.selectedDays.map((d) => weekdayShort[lang][d]).join(', ');

            return (
              <Card key={habit.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{habit.title}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {habitCategoryLabels[lang][habit.category]} · {schedLabel} ·{' '}
                      <span className="tabular-nums">
                        {lang === 'uz' ? `Seriya: ${streak}` : `Streak: ${streak}`}
                      </span>{' '}
                      · <span className="tabular-nums">{rate}%</span>
                    </p>
                  </div>
                  <div className="flex items-center shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(habit)}
                      aria-label={t.edit}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteId(habit.id)}
                      aria-label={t.delete}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 7-day check grid */}
                <div className="grid grid-cols-7 gap-1.5">
                  {weekDates.map((iso) => {
                    const done = habit.completedDates.includes(iso);
                    const scheduled = isHabitScheduledOnDate(habit, iso);
                    const isToday = iso === today;
                    return (
                      <button
                        key={iso}
                        type="button"
                        onClick={() => toggleDate(habit.id, iso)}
                        className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-1 border transition-colors cursor-pointer ${
                          done
                            ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)] dark:border-emerald-600'
                            : isToday
                            ? 'bg-slate-50 dark:bg-white/5 border-slate-400 dark:border-slate-500 text-slate-800 dark:text-slate-200'
                            : scheduled
                            ? 'bg-white dark:bg-[#0B0D10] border-slate-200 dark:border-white/[0.09] text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600'
                            : 'bg-slate-50/50 dark:bg-transparent border-dashed border-slate-200 dark:border-white/[0.09] text-slate-400'
                        }`}
                      >
                        <span className="text-[10px] font-medium">{shortDayLabel(iso, lang)}</span>
                        {done ? <Check className="w-3.5 h-3.5" /> : <span className="text-xs tabular-nums">{Number(iso.slice(8, 10))}</span>}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="tabular-nums">
                    {habit.scheduleType === 'weekly'
                      ? lang === 'uz'
                        ? `Shu hafta: ${weekHits}/${habit.weeklyTarget}`
                        : `This week: ${weekHits}/${habit.weeklyTarget}`
                      : missed > 0
                      ? lang === 'uz'
                        ? `Soʻnggi 30 kunda ${missed} kun qoldirilgan — bugundan davom eting.`
                        : `${missed} missed day(s) in last 30 days — continue calmly today.`
                      : lang === 'uz'
                      ? 'Barqaror davom etmoqda.'
                      : 'Consistent progress.'}
                  </span>
                  {habit.notes && <span className="truncate max-w-xs">{habit.notes}</span>}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        /* Monthly Calendar View */
        <Card className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <select
              className={`${inputCls} sm:max-w-xs`}
              value={activeHabitForMonth?.id ?? ''}
              onChange={(e) => setSelectedHabitId(e.target.value)}
            >
              {filtered.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.title}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMonthOffset((o) => o - 1)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-white/[0.09] hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-semibold min-w-[140px] text-center capitalize text-slate-900 dark:text-slate-100">
                {monthInfo.label}
              </span>
              <button
                type="button"
                onClick={() => setMonthOffset((o) => o + 1)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-white/[0.09] hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {activeHabitForMonth && (
            <>
              <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
                {(lang === 'uz' ? ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'] : ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']).map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {monthInfo.cells.map((iso, idx) => {
                  if (!iso) return <div key={`empty-${idx}`} />;
                  const done = activeHabitForMonth.completedDates.includes(iso);
                  const isToday = iso === today;
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => toggleDate(activeHabitForMonth.id, iso)}
                      className={`min-h-[44px] rounded-xl text-xs font-medium tabular-nums border transition-colors cursor-pointer ${
                        done
                          ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)] dark:border-emerald-600'
                          : isToday
                          ? 'border-slate-900 dark:border-slate-200 text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-white/5'
                          : 'border-slate-200 dark:border-white/[0.09] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5'
                      }`}
                    >
                      {Number(iso.slice(8, 10))}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </Card>
      )}

      {/* Create/Edit Sheet */}
      <Sheet
        open={sheetOpen}
        title={
          editing
            ? lang === 'uz'
              ? 'Odatni tahrirlash'
              : 'Edit Habit'
            : lang === 'uz'
            ? 'Yangi odat'
            : 'New Habit'
        }
        onClose={() => setSheetOpen(false)}
      >
        <form onSubmit={saveHabit} className="space-y-4">
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Odat nomi' : 'Habit name'} *</label>
            <input
              className={inputCls}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={lang === 'uz' ? 'Masalan: 15 daqiqa kitob oʻqish' : 'e.g. Read 15 minutes'}
              required
              autoFocus
            />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Kategoriya' : 'Category'}</label>
            <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as HabitCategory)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {habitCategoryLabels[lang][c]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Jadval' : 'Schedule'}</label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {id: 'daily', uz: 'Har kuni', en: 'Daily'},
                  {id: 'weekly', uz: 'Haftalik', en: 'Weekly'},
                  {id: 'selected_days', uz: 'Tanlangan', en: 'Selected'},
                ] as {id: HabitScheduleType; uz: string; en: string}[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScheduleType(opt.id)}
                  className={`min-h-[40px] rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                    scheduleType === opt.id
                      ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)] dark:border-emerald-600'
                      : 'border-slate-200 dark:border-white/[0.09] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {lang === 'uz' ? opt.uz : opt.en}
                </button>
              ))}
            </div>
          </div>

          {scheduleType === 'weekly' && (
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Haftada necha kun?' : 'Days per week'}</label>
              <input
                type="number"
                min={1}
                max={7}
                className={inputCls}
                value={weeklyTarget}
                onChange={(e) => setWeeklyTarget(Number(e.target.value))}
              />
            </div>
          )}

          {scheduleType === 'selected_days' && (
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Hafta kunlarini tanlang' : 'Select days'}</label>
              <div className="grid grid-cols-7 gap-1.5">
                {[1, 2, 3, 4, 5, 6, 0].map((dow) => {
                  const active = selectedDays.includes(dow);
                  return (
                    <button
                      key={dow}
                      type="button"
                      onClick={() => toggleDayOfWeek(dow)}
                      className={`min-h-[40px] rounded-lg text-xs font-medium border cursor-pointer ${
                        active
                          ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)] dark:border-emerald-600'
                          : 'border-slate-200 dark:border-white/[0.09] text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {weekdayShort[lang][dow]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className={labelCls}>{t.notes}</label>
            <textarea
              className={`${inputCls} min-h-[80px]`}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={lang === 'uz' ? 'Bu odat nima uchun muhim?' : 'Why does this habit matter?'}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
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
            onUpdate((prev) => ({...prev, habits: prev.habits.filter((h) => h.id !== deleteId)}));
            setDeleteId(null);
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
