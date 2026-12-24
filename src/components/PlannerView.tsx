import React, {useMemo, useState} from 'react';
import {AlertCircle, CalendarClock, Check, Pencil, Plus, Trash2, Wand2} from 'lucide-react';
import {AppDataState, TaskCategory, TaskItem, TaskPriority, TaskTier} from '../types';
import {
  formatTimeDisplay,
  genId,
  getTaskTier,
  getWeekDates,
  shortDayLabel,
  smartPrioritizeTasks,
  todayISO,
} from '../lib/utils';
import {parseVoiceTask} from '../lib/voiceParser';
import {copy, priorityLabels, taskCategoryLabels, taskTierLabels} from '../lib/i18n';
import {VoiceInputButton} from './VoiceInputButton';
import {Card, ConfirmDialog, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  onStartFocus?: (taskTitle: string) => void;
}

const CATEGORIES: TaskCategory[] = ['discipline', 'education', 'fitness', 'finance', 'worship', 'personal'];
const TIERS: TaskTier[] = ['critical', 'important', 'normal', 'optional'];

export const PlannerView: React.FC<Props> = ({state, onUpdate, onStartFocus}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const today = todayISO();
  const weekDates = useMemo(() => getWeekDates(today, state.settings.weekStartDay), [today, state.settings.weekStartDay]);

  const [selectedDate, setSelectedDate] = useState(today);
  const [viewMode, setViewMode] = useState<'priority' | 'timeline'>('priority');
  const [catFilter, setCatFilter] = useState<'all' | TaskCategory>('all');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<TaskItem | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Voice preview confirmation
  const [voicePreview, setVoicePreview] = useState<{raw: string; title: string; date: string; time?: string; estimatedMin?: number} | null>(null);

  // Form
  const [title, setTitle] = useState('');
  const [taskDate, setTaskDate] = useState(today);
  const [time, setTime] = useState('');
  const [deadline, setDeadline] = useState('');
  const [estimatedMin, setEstimatedMin] = useState('30');
  const [tier, setTier] = useState<TaskTier>('normal');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [category, setCategory] = useState<TaskCategory>('discipline');
  const [isRecurringDaily, setIsRecurringDaily] = useState(false);
  const [notes, setNotes] = useState('');

  const dayTasks = useMemo(() => {
    const raw = state.tasks
      .filter((tk) => tk.date === selectedDate)
      .filter((tk) => catFilter === 'all' || tk.category === catFilter);
    return viewMode === 'priority'
      ? smartPrioritizeTasks(raw, today)
      : [...raw].sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
  }, [state.tasks, selectedDate, catFilter, viewMode, today]);

  const unfinishedPrevious = useMemo(
    () =>
      smartPrioritizeTasks(
        state.tasks.filter((tk) => tk.date < today && !tk.completed),
        today,
      ),
    [state.tasks, today],
  );

  const scheduledMin = useMemo(
    () => dayTasks.filter((tk) => !tk.completed).reduce((s, tk) => s + (tk.estimatedMin ?? 30), 0),
    [dayTasks],
  );
  const availableMin = Math.max(60, state.settings.dailyAvailableMinutes || 360);
  const freeMin = availableMin - scheduledMin;
  const overloaded = freeMin < 0;

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setTaskDate(selectedDate);
    setTime('');
    setDeadline('');
    setEstimatedMin('30');
    setTier('normal');
    setPriority('medium');
    setCategory('discipline');
    setIsRecurringDaily(false);
    setNotes('');
    setVoicePreview(null);
    setSheetOpen(true);
  };

  const openEdit = (tk: TaskItem) => {
    setEditing(tk);
    setTitle(tk.title);
    setTaskDate(tk.date);
    setTime(tk.time ?? '');
    setDeadline(tk.deadline ?? '');
    setEstimatedMin(String(tk.estimatedMin ?? 30));
    setTier(getTaskTier(tk));
    setPriority(tk.priority);
    setCategory(tk.category);
    setIsRecurringDaily(Boolean(tk.isRecurringDaily));
    setNotes(tk.notes ?? '');
    setVoicePreview(null);
    setSheetOpen(true);
  };

  const handleVoiceRecognized = (raw: string) => {
    const parsed = parseVoiceTask(raw);
    setVoicePreview(parsed);
  };

  const applyVoicePreview = () => {
    if (!voicePreview) return;
    setTitle(voicePreview.title);
    setTaskDate(voicePreview.date);
    if (voicePreview.time) setTime(voicePreview.time);
    if (voicePreview.estimatedMin) setEstimatedMin(String(voicePreview.estimatedMin));
    setVoicePreview(null);
  };

  const saveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const est = Math.max(5, Math.min(600, Number(estimatedMin) || 30));
    const derivedPriority: TaskPriority = tier === 'critical' || tier === 'important' ? 'high' : tier === 'optional' ? 'low' : priority;
    onUpdate((prev) => {
      if (editing) {
        return {
          ...prev,
          tasks: prev.tasks.map((tk) =>
            tk.id === editing.id
              ? {
                  ...tk,
                  title: title.trim(),
                  date: taskDate,
                  time: time || undefined,
                  deadline: deadline || undefined,
                  estimatedMin: est,
                  tier,
                  priority: derivedPriority,
                  category,
                  isRecurringDaily,
                  notes: notes.trim() || undefined,
                }
              : tk,
          ),
        };
      }
      const next: TaskItem = {
        id: genId('task'),
        title: title.trim(),
        date: taskDate,
        time: time || undefined,
        deadline: deadline || undefined,
        estimatedMin: est,
        tier,
        priority: derivedPriority,
        category,
        isRecurringDaily,
        notes: notes.trim() || undefined,
        completed: false,
        createdAt: new Date().toISOString(),
      };
      return {...prev, tasks: [next, ...prev.tasks]};
    });
    setSheetOpen(false);
  };

  const rescheduleTask = (id: string, targetDate: string) => {
    onUpdate((prev) => ({
      ...prev,
      tasks: prev.tasks.map((tk) => (tk.id === id ? {...tk, date: targetDate} : tk)),
    }));
  };

  const moveOptionalToTomorrow = () => {
    const tomorrow = weekDates.find((d) => d > today) || selectedDate;
    onUpdate((prev) => {
      const nextDate = new Date(`${selectedDate}T12:00:00`);
      nextDate.setDate(nextDate.getDate() + 1);
      const iso = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}-${String(nextDate.getDate()).padStart(2, '0')}`;
      return {
        ...prev,
        tasks: prev.tasks.map((tk) =>
          tk.date === selectedDate && !tk.completed && getTaskTier(tk) === 'optional' ? {...tk, date: iso || tomorrow} : tk,
        ),
      };
    });
  };

  const toggleTask = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      tasks: prev.tasks.map((tk) =>
        tk.id === id ? {...tk, completed: !tk.completed, completedAt: !tk.completed ? new Date().toISOString() : undefined} : tk,
      ),
    }));
  };

  const renderTaskRow = (tk: TaskItem) => {
    const tkTier = getTaskTier(tk);
    return (
      <li key={tk.id} className="px-4 py-3 flex items-start gap-3 hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
        <button
          type="button"
          onClick={() => toggleTask(tk.id)}
          className={`mt-0.5 min-w-[28px] min-h-[28px] w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer ${
            tk.completed
              ? 'bg-[#14532D] border-[#14532D] text-white dark:bg-emerald-600 dark:border-emerald-600'
              : 'border-slate-300 dark:border-slate-600'
          }`}
        >
          {tk.completed && <Check className="w-4 h-4" />}
        </button>
        <div className="min-w-0 flex-1 pt-0.5">
          <p className={`text-sm font-medium ${tk.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
            {tk.title}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums flex flex-wrap items-center gap-x-1.5">
            <span className={tkTier === 'critical' && !tk.completed ? 'text-red-700 dark:text-red-400 font-medium' : ''}>
              {taskTierLabels[lang][tkTier]}
            </span>
            <span>·</span>
            <span>{taskCategoryLabels[lang][tk.category]}</span>
            {tk.time && (
              <>
                <span>·</span>
                <span>{formatTimeDisplay(tk.time, state.settings.timeFormat)}</span>
              </>
            )}
            <span>·</span>
            <span>{tk.estimatedMin ?? 30} {t.minutesShort}</span>
            {tk.deadline && (
              <>
                <span>·</span>
                <span>{lang === 'uz' ? 'Muddat:' : 'Due:'} {tk.deadline}</span>
              </>
            )}
            {tk.isRecurringDaily && (
              <>
                <span>·</span>
                <span>{lang === 'uz' ? 'Har kuni' : 'Daily'}</span>
              </>
            )}
          </p>
          {tk.notes && <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{tk.notes}</p>}
        </div>
        <div className="flex items-center shrink-0">
          {!tk.completed && onStartFocus && (
            <button
              type="button"
              onClick={() => onStartFocus(tk.title)}
              className="min-h-[36px] px-2.5 rounded-lg text-[11px] font-medium text-[#14532D] dark:text-emerald-400 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
            >
              {lang === 'uz' ? 'Fokus' : 'Focus'}
            </button>
          )}
          <button type="button" onClick={() => openEdit(tk)} className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"><Pencil className="w-4 h-4" /></button>
          <button type="button" onClick={() => setDeleteId(tk.id)} className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-red-700 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Aqlli rejalash · Barcha boshqaruv sizning qoʻlingizda' : 'Smart Daily Planner · You stay in control'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
            {lang === 'uz' ? 'Vazifalar va kunlik reja' : 'Tasks & Planner'}
          </h1>
        </div>
        <button type="button" onClick={openNew} className={primaryBtnCls}>
          <Plus className="w-4 h-4" />
          {lang === 'uz' ? 'Vazifa qoʻshish' : 'Add task'}
        </button>
      </div>

      {/* Week selector */}
      <div className="grid grid-cols-7 gap-1.5">
        {weekDates.map((iso) => (
          <button
            key={iso}
            type="button"
            onClick={() => setSelectedDate(iso)}
            className={`min-h-[52px] rounded-xl flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
              iso === selectedDate
                ? 'bg-[#14532D] text-white dark:bg-emerald-600'
                : 'bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#262C36] text-slate-700 dark:text-slate-300'
            }`}
          >
            <span className="text-[10px] font-medium">{shortDayLabel(iso, lang)}</span>
            <span className="text-xs font-semibold tabular-nums">{Number(iso.slice(8, 10))}</span>
          </button>
        ))}
      </div>

      {/* Time Budget & Overload Advisory */}
      <Card className="p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-slate-600 dark:text-slate-400">
            {lang === 'uz' ? 'Kunlik vaqt balansi' : 'Daily time budget'}
          </span>
          <span className={`font-semibold tabular-nums ${overloaded ? 'text-red-700 dark:text-red-400' : 'text-slate-900 dark:text-slate-100'}`}>
            {scheduledMin} / {availableMin} {t.minutesShort} ·{' '}
            {overloaded
              ? lang === 'uz'
                ? `${Math.abs(freeMin)} daq ortiqcha`
                : `${Math.abs(freeMin)}m overloaded`
              : lang === 'uz'
              ? `${freeMin} daq boʻsh vaqt`
              : `${freeMin}m free`}
          </span>
        </div>
        <div className="h-2 rounded-full bg-slate-100 dark:bg-white/5 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${overloaded ? 'bg-red-600' : 'bg-[#14532D] dark:bg-emerald-500'}`}
            style={{width: `${Math.min(100, Math.round((scheduledMin / availableMin) * 100))}%`}}
          />
        </div>
        {overloaded && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-red-700 dark:text-red-400">
            <span className="flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {lang === 'uz'
                ? 'Jadval juda zich. Ixtiyoriy vazifalarni ertaga koʻchirishni tavsiya qilamiz.'
                : 'Schedule is overloaded. Consider shifting optional tasks to tomorrow.'}
            </span>
            <button type="button" onClick={moveOptionalToTomorrow} className="underline font-medium cursor-pointer">
              {lang === 'uz' ? 'Ixtiyoriylarni ertaga koʻchirish' : 'Move optional to tomorrow'}
            </button>
          </div>
        )}
      </Card>

      {/* Unfinished Previous Tasks */}
      {unfinishedPrevious.length > 0 && (
        <Card className="p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-slate-500" />
              {lang === 'uz' ? `Oldingi kunlardan qolgan (${unfinishedPrevious.length})` : `Unfinished from earlier (${unfinishedPrevious.length})`}
            </h2>
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-[#262C36]">
            {unfinishedPrevious.slice(0, 6).map((tk) => (
              <li key={tk.id} className="py-2 flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-800 dark:text-slate-200">{tk.title}</p>
                  <p className="text-xs text-slate-500 tabular-nums">{tk.date} · {taskTierLabels[lang][getTaskTier(tk)]}</p>
                </div>
                <button
                  type="button"
                  onClick={() => rescheduleTask(tk.id, today)}
                  className="min-h-[34px] px-3 rounded-lg text-xs font-medium bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 shrink-0 cursor-pointer"
                >
                  {lang === 'uz' ? 'Bugunga' : 'Today'}
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* View mode + category filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-white/5 self-start">
          <button
            type="button"
            onClick={() => setViewMode('priority')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium cursor-pointer ${
              viewMode === 'priority' ? 'bg-white dark:bg-[#161B22] text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {lang === 'uz' ? 'Muhimlik boʻyicha' : 'By Priority'}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('timeline')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium cursor-pointer ${
              viewMode === 'timeline' ? 'bg-white dark:bg-[#161B22] text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {lang === 'uz' ? 'Vaqt jadvali' : 'Timeline'}
          </button>
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => setCatFilter('all')}
            className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
              catFilter === 'all' ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {lang === 'uz' ? 'Barchasi' : 'All'}
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCatFilter(c)}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                catFilter === c ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {taskCategoryLabels[lang][c]}
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Priority or Timeline */}
      {dayTasks.length === 0 ? (
        <Card>
          <EmptyState
            title={lang === 'uz' ? 'Bu kunga vazifalar yoʻq' : 'No tasks scheduled for this day'}
            action={
              <button type="button" onClick={openNew} className={secondaryBtnCls}>
                <Plus className="w-4 h-4" />
                {lang === 'uz' ? 'Vazifa qoʻshish' : 'Add task'}
              </button>
            }
          />
        </Card>
      ) : viewMode === 'timeline' ? (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-slate-100 dark:divide-[#262C36]">{dayTasks.map(renderTaskRow)}</ul>
        </Card>
      ) : (
        <div className="space-y-3">
          {TIERS.map((tr) => {
            const list = dayTasks.filter((tk) => getTaskTier(tk) === tr);
            if (!list.length) return null;
            return (
              <Card key={tr} className="overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-100 dark:border-[#262C36] flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{taskTierLabels[lang][tr]}</span>
                  <span className="text-slate-500 tabular-nums">{list.length}</span>
                </div>
                <ul className="divide-y divide-slate-100 dark:divide-[#262C36]">{list.map(renderTaskRow)}</ul>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / Edit Task Sheet with Voice Input Confirmation */}
      <Sheet open={sheetOpen} title={editing ? t.edit : lang === 'uz' ? 'Yangi vazifa (Aqlli reja)' : 'New Task (Smart Planner)'} onClose={() => setSheetOpen(false)}>
        <form onSubmit={saveTask} className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <VoiceInputButton lang={lang} onResult={handleVoiceRecognized} />
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {lang === 'uz' ? 'Ovozli kiritish internet talab qilishi mumkin' : 'Voice may require internet'}
            </span>
          </div>

          {voicePreview && (
            <div className="p-3 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-[#262C36] space-y-2 text-xs">
              <p className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Wand2 className="w-3.5 h-3.5" />
                {lang === 'uz' ? 'Tushunilgan matn — tasdiqlang:' : 'Recognized — please confirm:'}
              </p>
              <p className="text-slate-600 dark:text-slate-400">“{voicePreview.raw}”</p>
              <p className="text-slate-800 dark:text-slate-200 tabular-nums">
                {voicePreview.title} · {voicePreview.date}
                {voicePreview.time ? ` · ${voicePreview.time}` : ''}
                {voicePreview.estimatedMin ? ` · ${voicePreview.estimatedMin} ${t.minutesShort}` : ''}
              </p>
              <div className="flex gap-2">
                <button type="button" onClick={applyVoicePreview} className="min-h-[32px] px-3 rounded-lg bg-[#14532D] text-white dark:bg-emerald-600 font-medium cursor-pointer">
                  {lang === 'uz' ? 'Qoʻllash' : 'Apply'}
                </button>
                <button type="button" onClick={() => setVoicePreview(null)} className="min-h-[32px] px-3 rounded-lg border border-slate-300 dark:border-slate-600 cursor-pointer">
                  {t.cancel}
                </button>
              </div>
            </div>
          )}

          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Vazifa nomi' : 'Task title'} *</label>
            <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Reja sanasi' : 'Scheduled date'}</label><input type="date" className={inputCls} value={taskDate} onChange={(e) => setTaskDate(e.target.value)} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Vaqt' : 'Time'}</label><input type="time" className={inputCls} value={time} onChange={(e) => setTime(e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Muddat (deadline)' : 'Deadline'}</label><input type="date" className={inputCls} value={deadline} onChange={(e) => setDeadline(e.target.value)} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Taxminiy vaqt (daq)' : 'Duration (min)'}</label><input type="number" min={5} step={5} className={inputCls} value={estimatedMin} onChange={(e) => setEstimatedMin(e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Muhimlik darajasi' : 'Planner tier'}</label>
              <select className={inputCls} value={tier} onChange={(e) => setTier(e.target.value as TaskTier)}>
                {TIERS.map((tr) => <option key={tr} value={tr}>{taskTierLabels[lang][tr]}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kategoriya' : 'Category'}</label>
              <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as TaskCategory)}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{taskCategoryLabels[lang][c]}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Qoʻshimcha ustuvorlik' : 'Priority'}</label>
            <select className={inputCls} value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
              <option value="high">{priorityLabels[lang].high}</option>
              <option value="medium">{priorityLabels[lang].medium}</option>
              <option value="low">{priorityLabels[lang].low}</option>
            </select>
          </div>
          <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={isRecurringDaily}
              onChange={(e) => setIsRecurringDaily(e.target.checked)}
              className="w-4 h-4 rounded accent-[#14532D]"
            />
            {lang === 'uz' ? 'Har kuni avtomatik qayta yaratish (Daily Reset)' : 'Repeat automatically every day'}
          </label>
          <div>
            <label className={labelCls}>{t.notes}</label>
            <textarea className={`${inputCls} min-h-[72px]`} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSheetOpen(false)} className={secondaryBtnCls}>{t.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.save}</button>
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
            onUpdate((prev) => ({...prev, tasks: prev.tasks.filter((tk) => tk.id !== deleteId)}));
            setDeleteId(null);
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
