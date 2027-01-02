import React, {useMemo, useState} from 'react';
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  Pencil,
  Plus,
  Target,
  Trash2,
  Wand2,
} from 'lucide-react';
import {AppDataState, TaskCategory, TaskItem, TaskPriority, TaskTier} from '../types';
import {
  formatDateReadable,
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
import {
  Card,
  ConfirmDialog,
  GlassPageHeader,
  GlassTabBar,
  Sheet,
  inputCls,
  labelCls,
  primaryBtnCls,
  secondaryBtnCls,
} from './ui';
import {EmptyStateIllustration} from './visuals';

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

  const completedCount = useMemo(() => dayTasks.filter((tk) => tk.completed).length, [dayTasks]);

  const scheduledMin = useMemo(
    () => dayTasks.filter((tk) => !tk.completed).reduce((s, tk) => s + (tk.estimatedMin ?? 30), 0),
    [dayTasks],
  );
  const availableMin = Math.max(60, state.settings.dailyAvailableMinutes || 360);
  const freeMin = availableMin - scheduledMin;
  const overloaded = freeMin < 0;
  const scheduledPct = Math.min(100, Math.round((scheduledMin / availableMin) * 100));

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
      <li
        key={tk.id}
        className="px-4 sm:px-5 py-3.5 flex items-start gap-2 hover:bg-[var(--lg-surface-subtle)] transition-colors"
      >
        <button
          type="button"
          onClick={() => toggleTask(tk.id)}
          aria-label={
            tk.completed
              ? lang === 'uz'
                ? `${tk.title} — bajarilmagan deb belgilash`
                : `Mark ${tk.title} incomplete`
              : lang === 'uz'
              ? `${tk.title} — bajarildi deb belgilash`
              : `Mark ${tk.title} complete`
          }
          aria-pressed={tk.completed}
          className="-ml-2 -mt-1.5 min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0 cursor-pointer group"
        >
          <span
            className={`w-6 h-6 rounded-lg border flex items-center justify-center transition-all duration-150 group-active:scale-90 ${
              tk.completed
                ? 'bg-[var(--lg-accent-hover)] dark:bg-[var(--lg-accent)] border-[var(--lg-accent-hover)] dark:border-[var(--lg-accent)] text-[var(--lg-accent-contrast)] shadow-[0_2px_8px_-2px_var(--lg-accent)]'
                : 'border-[var(--lg-border-strong)] group-hover:border-[var(--lg-accent-border)]'
            }`}
          >
            {tk.completed && <Check className="w-3.5 h-3.5 stroke-[2.5] animate-pop-in" />}
          </span>
        </button>

        <div className="min-w-0 flex-1 pt-0.5 flex flex-col min-[360px]:flex-row min-[360px]:items-start gap-2">
          <div className="min-w-0 flex-1">
            <p
              className={`text-[15px] font-medium leading-snug ${
                tk.completed ? 'line-through text-[var(--lg-text-muted)]' : 'text-[var(--lg-text)]'
              }`}
            >
              {tk.title}
            </p>
            <p className="text-xs text-[var(--lg-text-secondary)] mt-1 tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className={tkTier === 'critical' && !tk.completed ? 'text-[var(--lg-danger)] font-medium' : ''}>
                {taskTierLabels[lang][tkTier]}
              </span>
              <span aria-hidden="true">·</span>
              <span>{taskCategoryLabels[lang][tk.category]}</span>
              {tk.time && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{formatTimeDisplay(tk.time, state.settings.timeFormat)}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>
                {tk.estimatedMin ?? 30} {t.minutesShort}
              </span>
              {tk.deadline && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {lang === 'uz' ? 'Muddat:' : 'Due:'} {tk.deadline}
                  </span>
                </>
              )}
              {tk.isRecurringDaily && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{lang === 'uz' ? 'Har kuni' : 'Daily'}</span>
                </>
              )}
            </p>
            {tk.notes && (
              <p className="text-xs text-[var(--lg-text-secondary)] mt-1.5 leading-relaxed max-w-[65ch]">
                {tk.notes}
              </p>
            )}
          </div>

          <div className="flex items-center shrink-0 -ml-2 min-[360px]:ml-0 min-[360px]:-mr-1.5">
            {!tk.completed && onStartFocus && (
              <button
                type="button"
                onClick={() => onStartFocus(tk.title)}
                aria-label={lang === 'uz' ? `${tk.title} uchun fokusni boshlash` : `Start focus for ${tk.title}`}
                className="min-w-[40px] min-h-[40px] min-[400px]:min-w-0 min-[400px]:px-2.5 px-2 rounded-lg text-xs font-medium text-[var(--lg-accent-text)] hover:bg-[var(--lg-accent-soft)] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Target className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="min-[360px]:hidden min-[400px]:inline">{lang === 'uz' ? 'Fokus' : 'Focus'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => openEdit(tk)}
              aria-label={t.edit}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)] hover:bg-[var(--lg-surface-hover)] cursor-pointer transition-colors"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setDeleteId(tk.id)}
              aria-label={t.delete}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[var(--lg-text-secondary)] hover:text-[var(--lg-danger)] hover:bg-[var(--lg-danger-soft)] cursor-pointer transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </li>
    );
  };

  return (
    <div className="os-page">
      <GlassPageHeader
        eyebrow={lang === 'uz' ? 'Aqlli kunlik reja' : 'Smart daily planner'}
        title={lang === 'uz' ? 'Vazifalar va kunlik reja' : 'Tasks & Planner'}
        actions={
          <button type="button" onClick={openNew} className={`${primaryBtnCls} font-semibold`}>
            <Plus className="w-4 h-4" />
            {lang === 'uz' ? 'Vazifa qoʻshish' : 'Add task'}
          </button>
        }
      />

      {/* Unified 1-Bar Horizontal Week Selector */}
      <div className="rounded-[18px] glass-surface-subtle p-1 sm:p-1.5 grid grid-cols-7 gap-0.5 sm:gap-1">
        {weekDates.map((iso) => {
          const isSelected = iso === selectedDate;
          const isToday = iso === today;
          return (
            <button
              key={iso}
              type="button"
              onClick={() => setSelectedDate(iso)}
              aria-pressed={isSelected}
              aria-label={formatDateReadable(iso, lang)}
              className={`min-h-[48px] sm:min-h-[52px] rounded-[13px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all duration-150 active:scale-[0.97] ${
                isSelected
                  ? 'bg-[var(--lg-accent-hover)] dark:bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)] shadow-[0_6px_18px_-8px_var(--lg-accent)]'
                  : isToday
                  ? 'ring-1 ring-[var(--lg-accent-border)] bg-[var(--lg-accent-soft)]/50 text-[var(--lg-accent-text)] hover:bg-[var(--lg-accent-soft)]'
                  : 'text-[var(--lg-text)] hover:bg-[var(--lg-surface-hover)]'
              }`}
            >
              <span
                className={`text-[11px] font-medium ${
                  isSelected
                    ? 'opacity-95'
                    : isToday
                    ? 'text-[var(--lg-accent-text)]'
                    : 'text-[var(--lg-text-secondary)]'
                }`}
              >
                {shortDayLabel(iso, lang)}
              </span>
              <span className="text-sm font-semibold tabular-nums leading-none">{Number(iso.slice(8, 10))}</span>
            </button>
          );
        })}
      </div>

      {/* Editorial 3-Column Time Budget Ledger & Overload Advisory */}
      <Card className="rounded-[20px] overflow-hidden">
        <div className="px-4 sm:px-5 py-3 border-b border-[var(--lg-border)] flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-[-0.01em] text-[var(--lg-text)]">
            {lang === 'uz' ? 'Kunlik vaqt balansi' : 'Daily time budget'}
          </h2>
          <p className="text-xs text-[var(--lg-text-secondary)] tabular-nums">
            {formatDateReadable(selectedDate, lang)}
            {dayTasks.length > 0 && (
              <>
                <span aria-hidden="true"> · </span>
                <span>
                  {completedCount}/{dayTasks.length} {lang === 'uz' ? 'bajarilgan' : 'done'}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="grid grid-cols-3 divide-x divide-[var(--lg-border)]">
          <div className="px-3 py-3 sm:px-5 sm:py-4 min-w-0">
            <p className="text-xs font-medium text-[var(--lg-text-secondary)] truncate">
              {lang === 'uz' ? 'Rejada' : 'Scheduled'}
            </p>
            <p className="mt-1.5 text-[18px] min-[390px]:text-[22px] sm:text-2xl font-semibold tracking-[-0.025em] leading-none tabular-nums text-[var(--lg-text)]">
              {scheduledMin}
              <span className="ml-1 text-xs sm:text-sm font-medium text-[var(--lg-text-secondary)]">{t.minutesShort}</span>
            </p>
          </div>

          <div className="px-3 py-3 sm:px-5 sm:py-4 min-w-0">
            <p className="text-xs font-medium text-[var(--lg-text-secondary)] truncate">
              {lang === 'uz' ? 'Ajratilgan' : 'Available'}
            </p>
            <p className="mt-1.5 text-[18px] min-[390px]:text-[22px] sm:text-2xl font-semibold tracking-[-0.025em] leading-none tabular-nums text-[var(--lg-text)]">
              {availableMin}
              <span className="ml-1 text-xs sm:text-sm font-medium text-[var(--lg-text-secondary)]">{t.minutesShort}</span>
            </p>
          </div>

          <div className="px-3 py-3 sm:px-5 sm:py-4 min-w-0">
            <p className="text-xs font-medium text-[var(--lg-text-secondary)] truncate flex items-center gap-1">
              {overloaded ? (
                <AlertCircle className="w-3.5 h-3.5 text-[var(--lg-danger)] shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--lg-accent-text)] shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">
                {overloaded ? (lang === 'uz' ? 'Ortiqcha' : 'Over') : lang === 'uz' ? 'Boʻsh' : 'Free'}
              </span>
            </p>
            <p
              className={`mt-1.5 text-[18px] min-[390px]:text-[22px] sm:text-2xl font-semibold tracking-[-0.025em] leading-none tabular-nums ${
                overloaded ? 'text-[var(--lg-danger)]' : 'text-[var(--lg-accent-text)]'
              }`}
            >
              {Math.abs(freeMin)}
              <span className="ml-1 text-xs sm:text-sm font-medium text-[var(--lg-text-secondary)]">{t.minutesShort}</span>
            </p>
          </div>
        </div>

        <div className="px-4 sm:px-5 pb-4 pt-1">
          <div
            className="h-1.5 rounded-full bg-[var(--lg-surface-subtle)] overflow-hidden"
            role="progressbar"
            aria-valuenow={scheduledPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={lang === 'uz' ? 'Vaqt bandligi' : 'Time scheduled'}
          >
            <div
              className={`h-full rounded-full transition-[width] duration-300 ease-out ${
                overloaded ? 'bg-[var(--lg-danger)]' : 'bg-[var(--lg-accent-hover)] dark:bg-[var(--lg-accent)]'
              }`}
              style={{width: `${scheduledPct}%`}}
            />
          </div>
        </div>

        {overloaded && (
          <div className="px-4 sm:px-5 py-3 border-t border-[var(--lg-border)] bg-[var(--lg-danger-soft)]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
            <span className="flex items-start sm:items-center gap-2 text-[var(--lg-danger)] leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
              <span>
                {lang === 'uz'
                  ? 'Jadval juda zich. Ixtiyoriy vazifalarni ertaga koʻchirishni tavsiya qilamiz.'
                  : 'Schedule is overloaded. Consider shifting optional tasks to tomorrow.'}
              </span>
            </span>
            <button
              type="button"
              onClick={moveOptionalToTomorrow}
              className="min-h-[38px] px-3 rounded-[10px] glass-btn-secondary text-xs font-medium shrink-0 self-start sm:self-auto cursor-pointer whitespace-nowrap"
            >
              {lang === 'uz' ? 'Ixtiyoriylarni ertaga koʻchirish' : 'Move optional to tomorrow'}
            </button>
          </div>
        )}
      </Card>

      {/* Unfinished Previous Tasks */}
      {unfinishedPrevious.length > 0 && (
        <Card className="rounded-[20px] overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--lg-border)] flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold tracking-[-0.01em] text-[var(--lg-text)] flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[var(--lg-text-secondary)] shrink-0" aria-hidden="true" />
              <span>{lang === 'uz' ? 'Oldingi kunlardan qolgan' : 'Unfinished from earlier'}</span>
            </h2>
            <span className="text-xs text-[var(--lg-text-secondary)] tabular-nums">{unfinishedPrevious.length}</span>
          </div>
          <ul className="divide-y divide-[var(--lg-border)]">
            {unfinishedPrevious.slice(0, 6).map((tk) => (
              <li
                key={tk.id}
                className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-[var(--lg-surface-subtle)] transition-colors"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[var(--lg-text)]">{tk.title}</p>
                  <p className="text-xs text-[var(--lg-text-secondary)] tabular-nums mt-0.5">
                    {tk.date}
                    <span aria-hidden="true"> · </span>
                    {taskTierLabels[lang][getTaskTier(tk)]}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => rescheduleTask(tk.id, today)}
                  className="min-h-[38px] px-3 rounded-[10px] glass-btn-secondary text-xs font-medium shrink-0 cursor-pointer whitespace-nowrap"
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
        <GlassTabBar
          tabs={[
            {id: 'priority', label: lang === 'uz' ? 'Muhimlik boʻyicha' : 'By Priority'},
            {id: 'timeline', label: lang === 'uz' ? 'Vaqt jadvali' : 'Timeline'},
          ]}
          activeId={viewMode}
          onChange={(id) => setViewMode(id as 'priority' | 'timeline')}
          className="self-start shrink-0"
        />

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
          <button
            type="button"
            onClick={() => setCatFilter('all')}
            aria-pressed={catFilter === 'all'}
            className={`os-chip ${catFilter === 'all' ? 'os-chip-active' : ''}`}
          >
            {lang === 'uz' ? 'Barchasi' : 'All'}
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCatFilter(c)}
              aria-pressed={catFilter === c}
              className={`os-chip ${catFilter === c ? 'os-chip-active' : ''}`}
            >
              {taskCategoryLabels[lang][c]}
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Priority or Timeline */}
      {dayTasks.length === 0 ? (
        <Card className="rounded-[20px]">
          <div className="px-4 sm:px-5 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 text-center sm:text-left animate-empty-rise">
            <div className="flex flex-col sm:flex-row items-center gap-2.5 sm:gap-3.5 min-w-0">
              <EmptyStateIllustration kind="tasks" size="xs" />
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-semibold text-[var(--lg-text)]">
                  {lang === 'uz' ? 'Bu kunga vazifalar yoʻq' : 'No tasks scheduled for this day'}
                </p>
                <p className="text-xs text-[var(--lg-text-secondary)] leading-relaxed">
                  {lang === 'uz' ? 'Kam rejalang, koʻproq bajaring.' : 'Plan less, execute more.'}
                </p>
              </div>
            </div>
            <button type="button" onClick={openNew} className={`${secondaryBtnCls} w-full sm:w-auto px-4`}>
              <Plus className="w-4 h-4 shrink-0" />
              <span>{lang === 'uz' ? 'Vazifa qoʻshish' : 'Add task'}</span>
            </button>
          </div>
        </Card>
      ) : viewMode === 'timeline' ? (
        <Card className="rounded-[20px] overflow-hidden">
          <ul className="divide-y divide-[var(--lg-border)]">{dayTasks.map(renderTaskRow)}</ul>
        </Card>
      ) : (
        <div className="space-y-3.5">
          {TIERS.map((tr) => {
            const list = dayTasks.filter((tk) => getTaskTier(tk) === tr);
            if (!list.length) return null;
            const tierMin = list.filter((tk) => !tk.completed).reduce((s, tk) => s + (tk.estimatedMin ?? 30), 0);
            const isCritical = tr === 'critical';
            return (
              <Card key={tr} className="rounded-[20px] overflow-hidden">
                <div className="px-4 sm:px-5 py-3 border-b border-[var(--lg-border)] flex items-center justify-between gap-2">
                  <h3
                    className={`text-sm font-semibold tracking-[-0.01em] flex items-center gap-1.5 ${
                      isCritical ? 'text-[var(--lg-danger)]' : 'text-[var(--lg-text)]'
                    }`}
                  >
                    {isCritical && <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />}
                    <span>{taskTierLabels[lang][tr]}</span>
                  </h3>
                  <span className="text-xs text-[var(--lg-text-secondary)] tabular-nums">
                    {tierMin > 0 && (
                      <>
                        {tierMin} {t.minutesShort}
                        <span aria-hidden="true"> · </span>
                      </>
                    )}
                    {list.length}
                  </span>
                </div>
                <ul className="divide-y divide-[var(--lg-border)]">{list.map(renderTaskRow)}</ul>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / Edit Task Sheet with Voice Input Confirmation */}
      <Sheet
        open={sheetOpen}
        title={editing ? t.edit : lang === 'uz' ? 'Yangi vazifa (Aqlli reja)' : 'New Task (Smart Planner)'}
        onClose={() => setSheetOpen(false)}
      >
        <form onSubmit={saveTask} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <VoiceInputButton lang={lang} onResult={handleVoiceRecognized} />
            <span className="text-[11px] text-[var(--lg-text-secondary)]">
              {lang === 'uz' ? 'Ovozli kiritish internet talab qilishi mumkin' : 'Voice may require internet'}
            </span>
          </div>

          {voicePreview && (
            <div className="p-3.5 rounded-[14px] bg-[var(--lg-surface-subtle)] border border-[var(--lg-border)] space-y-2.5 text-xs">
              <p className="font-semibold text-[var(--lg-text)] flex items-center gap-1.5">
                <Wand2 className="w-3.5 h-3.5 text-[var(--lg-accent-text)] shrink-0" aria-hidden="true" />
                <span>{lang === 'uz' ? 'Tushunilgan matn — tasdiqlang:' : 'Recognized — please confirm:'}</span>
              </p>
              <p className="text-[var(--lg-text-secondary)] italic">“{voicePreview.raw}”</p>
              <p className="text-[var(--lg-text)] tabular-nums">
                {voicePreview.title} · {voicePreview.date}
                {voicePreview.time ? ` · ${voicePreview.time}` : ''}
                {voicePreview.estimatedMin ? ` · ${voicePreview.estimatedMin} ${t.minutesShort}` : ''}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={applyVoicePreview}
                  className="min-h-[38px] px-3.5 rounded-[10px] bg-[var(--lg-accent-hover)] dark:bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)] font-medium cursor-pointer transition-all hover:brightness-105"
                >
                  {lang === 'uz' ? 'Qoʻllash' : 'Apply'}
                </button>
                <button
                  type="button"
                  onClick={() => setVoicePreview(null)}
                  className="min-h-[38px] px-3.5 rounded-[10px] glass-btn-secondary font-medium cursor-pointer"
                >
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
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Reja sanasi' : 'Scheduled date'}</label>
              <input type="date" className={inputCls} value={taskDate} onChange={(e) => setTaskDate(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Vaqt' : 'Time'}</label>
              <input type="time" className={inputCls} value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Muddat (deadline)' : 'Deadline'}</label>
              <input type="date" className={inputCls} value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Taxminiy vaqt (daq)' : 'Duration (min)'}</label>
              <input type="number" min={5} step={5} className={inputCls} value={estimatedMin} onChange={(e) => setEstimatedMin(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Muhimlik darajasi' : 'Planner tier'}</label>
              <select className={inputCls} value={tier} onChange={(e) => setTier(e.target.value as TaskTier)}>
                {TIERS.map((tr) => (
                  <option key={tr} value={tr}>
                    {taskTierLabels[lang][tr]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kategoriya' : 'Category'}</label>
              <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as TaskCategory)}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {taskCategoryLabels[lang][c]}
                  </option>
                ))}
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
          <label className="flex items-center gap-2.5 text-sm text-[var(--lg-text)] cursor-pointer min-h-[40px]">
            <input
              type="checkbox"
              checked={isRecurringDaily}
              onChange={(e) => setIsRecurringDaily(e.target.checked)}
              className="w-4 h-4 rounded accent-[var(--lg-accent)]"
            />
            {lang === 'uz' ? 'Har kuni avtomatik qayta yaratish (Daily Reset)' : 'Repeat automatically every day'}
          </label>
          <div>
            <label className={labelCls}>{t.notes}</label>
            <textarea className={`${inputCls} min-h-[72px]`} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--lg-border)]">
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
            onUpdate((prev) => ({...prev, tasks: prev.tasks.filter((tk) => tk.id !== deleteId)}));
            setDeleteId(null);
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
