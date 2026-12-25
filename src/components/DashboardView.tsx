import React, {useMemo, useState} from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  AppDataState,
  DashboardWidgetId,
  NavSection,
  TaskCategory,
  TaskItem,
  TaskPriority,
} from '../types';
import {
  DEFAULT_DASHBOARD_WIDGETS,
  DEFAULT_LIFE_AREAS,
  createDefaultDashboardPrefs,
} from '../lib/db';
import {
  computeDailyProgress,
  computeOverallStreak,
  dateOffsetISO,
  formatDateReadable,
  formatUZS,
  genId,
  getISOWeekKey,
  getWeekDates,
  shortDayLabel,
  todayISO,
} from '../lib/utils';
import {priorityLabels, taskCategoryLabels, copy} from '../lib/i18n';
import {getPhoneUsageForDate} from '../lib/safeModeEngine';
import {QuickNotesStrip} from './QuickCapture';
import {Card, ConfirmDialog, EmptyState, ProgressRing, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  onNavigate: (section: NavSection) => void;
}

const CATEGORIES: TaskCategory[] = ['discipline', 'education', 'fitness', 'finance', 'worship', 'personal'];

const WIDGET_LABELS: Record<DashboardWidgetId, {uz: string; en: string}> = {
  overviewStats: {uz: 'Asosiy koʻrsatkichlar', en: 'Overview Stats'},
  disciplineSummary: {uz: 'Intizom, Qazo va Telefon', en: 'Wellbeing, Safe Mode & Qaza'},
  smartInsights: {uz: 'Aqlli kuzatuvlar', en: 'Smart Insights'},
  priorityOverview: {uz: 'Ustuvorlik sharhi (3 boʻlim)', en: 'Priority Overview'},
  lifeAreas: {uz: '12 hayot sohasi', en: 'Life Areas Overview'},
  weeklyChart: {uz: 'Haftalik grafik', en: 'Weekly Progress Chart'},
  checklist: {uz: 'Kunlik vazifalar roʻyxati', en: 'Daily Checklist'},
  quickNotes: {uz: 'Tezkor qaydlar', en: 'Quick Notes'},
  shortcuts: {uz: 'Boʻlimlarga tez oʻtish', en: 'Quick Shortcuts'},
};

export const DashboardView: React.FC<Props> = ({state, onUpdate, onNavigate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const today = todayISO();
  const thisMonth = today.slice(0, 7);
  const in7Days = dateOffsetISO(7, today);
  const prefs = state.dashboardPrefs ?? createDefaultDashboardPrefs();

  const [selectedDate, setSelectedDate] = useState(today);
  const [categoryFilter, setCategoryFilter] = useState<'all' | TaskCategory>('all');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Task Form state
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [category, setCategory] = useState<TaskCategory>('discipline');
  const [notes, setNotes] = useState('');
  const [taskDate, setTaskDate] = useState(today);

  const dayProgress = useMemo(() => computeDailyProgress(state, selectedDate), [state, selectedDate]);
  const streak = useMemo(() => computeOverallStreak(state), [state]);
  const weekDates = useMemo(() => getWeekDates(today, state.settings.weekStartDay), [today, state.settings.weekStartDay]);
  const isSunday = useMemo(() => new Date(`${today}T12:00:00`).getDay() === 0, [today]);
  const currentWeekKey = useMemo(() => getISOWeekKey(today), [today]);
  const weeklyReviewDone = useMemo(
    () => state.weeklyReviews.some((r) => r.periodType === 'weekly' && r.periodKey === currentWeekKey),
    [state.weeklyReviews, currentWeekKey],
  );

  const weeklyChart = useMemo(
    () =>
      weekDates.map((iso) => ({
        iso,
        label: shortDayLabel(iso, lang),
        percent: computeDailyProgress(state, iso).percent,
      })),
    [weekDates, state, lang],
  );
  const weeklyAvg = useMemo(() => Math.round(weeklyChart.reduce((s, d) => s + d.percent, 0) / 7), [weeklyChart]);

  const filteredTasks = useMemo(() => {
    return state.tasks
      .filter((task) => task.date === selectedDate)
      .filter((task) => categoryFilter === 'all' || task.category === categoryFilter)
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const pOrder = {high: 0, medium: 1, low: 2};
        if (pOrder[a.priority] !== pOrder[b.priority]) return pOrder[a.priority] - pOrder[b.priority];
        return (a.time || '99:99').localeCompare(b.time || '99:99');
      });
  }, [state.tasks, selectedDate, categoryFilter]);

  const waterToday = state.waterLogs.find((w) => w.date === selectedDate)?.ml ?? 0;

  // Real data across all 12 Life Dashboard areas
  const areaMetrics = useMemo(() => {
    const annual = state.goals.filter((g) => (g.horizon ?? 'annual') === 'annual');
    const quarterly = state.goals.filter((g) => g.horizon === 'quarterly');
    const monthly = state.goals.filter((g) => g.horizon === 'monthly');
    const goalPct = (list: typeof state.goals) => {
      const ms = list.flatMap((g) => g.milestones);
      if (!ms.length) return 0;
      return Math.round((ms.filter((m) => m.completed).length / ms.length) * 100);
    };
    const activeProjects = state.projects.filter((p) => p.status === 'in_progress' || p.status === 'planning');
    const completedBooks = state.books.filter((b) => b.status === 'completed' || (b.totalPages > 0 && b.pagesRead >= b.totalPages)).length;
    const readingNow = state.books.filter((b) => b.status === 'reading').length;
    const workoutsWeek = state.workoutLogs.filter((w) => w.completed && weekDates.includes(w.date)).length;
    const monthSaving = state.transactions
      .filter((tx) => tx.date.startsWith(thisMonth) && tx.type === 'saving')
      .reduce((s, tx) => s + tx.amount, 0);
    const totalSavedGoals = state.financialGoals.reduce((s, fg) => s + fg.currentAmount, 0);
    const worshipDoneToday = state.worshipItems.filter((w) => w.completedDates.includes(today)).length;
    const totalStages = state.skills.reduce((s, sk) => s + sk.stages.length, 0);
    const doneStages = state.skills.reduce((s, sk) => s + sk.stages.filter((st) => st.completed).length, 0);

    return [
      {id: 'annualGoals', uz: 'Yillik maqsadlar', en: 'Annual goals', value: `${annual.length} · ${goalPct(annual)}%`, target: 'goals' as NavSection},
      {id: 'quarterlyGoals', uz: 'Choraklik maqsad', en: 'Quarterly goals', value: `${quarterly.length} · ${goalPct(quarterly)}%`, target: 'goals' as NavSection},
      {id: 'monthlyGoals', uz: 'Oylik vazifalar', en: 'Monthly objectives', value: `${monthly.length} · ${goalPct(monthly)}%`, target: 'goals' as NavSection},
      {id: 'tasks', uz: 'Kunlik vazifalar', en: 'Daily tasks', value: `${dayProgress.tasksDone}/${dayProgress.tasksTotal}`, target: 'tasks' as NavSection},
      {id: 'habits', uz: 'Odatlar', en: 'Habits', value: `${dayProgress.habitsDone}/${dayProgress.habitsTotal}`, target: 'habits' as NavSection},
      {id: 'education', uz: 'Taʼlim (bugun)', en: 'Education', value: `${dayProgress.learningMin} ${t.minutesShort}`, target: 'learning' as NavSection},
      {id: 'fitness', uz: 'Jismoniy (hafta)', en: 'Fitness (week)', value: `${workoutsWeek} ${lang === 'uz' ? 'mashgʻulot' : 'workouts'}`, target: 'fitness' as NavSection},
      {id: 'finance', uz: 'Moliya (jamgʻarma)', en: 'Finance', value: formatUZS(totalSavedGoals || monthSaving), target: 'finance' as NavSection},
      {id: 'islamic', uz: 'Islomiy ilm/ibodat', en: 'Islamic learning', value: `${worshipDoneToday}/${state.worshipItems.length} · ${state.islamicNotes.length}`, target: 'learning' as NavSection},
      {id: 'projects', uz: 'Faol loyihalar', en: 'Active projects', value: `${activeProjects.length}`, target: 'projects' as NavSection},
      {id: 'reading', uz: 'Mutolaa', en: 'Reading', value: `${readingNow} / ${completedBooks} ${lang === 'uz' ? 'tug.' : 'done'}`, target: 'reading' as NavSection},
      {id: 'skills', uz: 'Koʻnikma bosqichlari', en: 'Skill development', value: `${doneStages}/${totalStages}`, target: 'skills' as NavSection},
    ];
  }, [state, dayProgress, weekDates, thisMonth, today, lang, t.minutesShort]);

  // 3 Priority Overview Sections
  const priorityOverview = useMemo(() => {
    const overdueTasks = state.tasks.filter((tk) => !tk.completed && tk.date < today);
    const overdueProjects = state.projects.filter((p) => p.status !== 'completed' && p.status !== 'archived' && p.deadline && p.deadline < today);
    const reviewDueNotes = state.brainNotes.filter((n) => n.needsReview && (!n.reviewDate || n.reviewDate <= today));
    const reviewDueDecisions = state.decisions.filter((d) => !d.review && d.reviewDate && d.reviewDate <= today);

    const needsAttention = [
      ...overdueTasks.slice(0, 3).map((tk) => ({label: tk.title, sub: tk.date, target: 'tasks' as NavSection})),
      ...overdueProjects.slice(0, 2).map((p) => ({label: p.name, sub: `${p.deadline}`, target: 'projects' as NavSection})),
      ...reviewDueNotes.slice(0, 2).map((n) => ({label: n.title, sub: lang === 'uz' ? 'Takrorlash' : 'Review due', target: 'brain' as NavSection})),
      ...reviewDueDecisions.slice(0, 2).map((d) => ({label: d.title, sub: lang === 'uz' ? 'Qaror tahlili' : 'Decision review', target: 'decisions' as NavSection})),
    ].slice(0, 5);

    const upcoming = [
      ...state.projects
        .filter((p) => p.status !== 'completed' && p.status !== 'archived' && p.deadline && p.deadline >= today && p.deadline <= in7Days)
        .map((p) => ({label: p.name, sub: p.deadline!, target: 'projects' as NavSection})),
      ...state.tasks
        .filter((tk) => !tk.completed && tk.date >= today && tk.date <= in7Days && (tk.priority === 'high' || tk.tier === 'critical'))
        .slice(0, 3)
        .map((tk) => ({label: tk.title, sub: tk.date, target: 'tasks' as NavSection})),
      ...state.goals
        .filter((g) => g.deadline && g.deadline >= today && g.deadline <= in7Days)
        .slice(0, 2)
        .map((g) => ({label: g.title, sub: g.deadline!, target: 'goals' as NavSection})),
    ].slice(0, 5);

    const completedRecently = [
      ...state.tasks
        .filter((tk) => tk.completed)
        .sort((a, b) => (b.completedAt ?? b.date).localeCompare(a.completedAt ?? a.date))
        .slice(0, 3)
        .map((tk) => ({label: tk.title, sub: tk.date, target: 'tasks' as NavSection})),
      ...state.projectMilestones
        .filter((m) => m.completed)
        .slice(0, 2)
        .map((m) => ({label: m.title, sub: lang === 'uz' ? 'Bosqich' : 'Milestone', target: 'projects' as NavSection})),
    ].slice(0, 5);

    return {needsAttention, upcoming, completedRecently};
  }, [state, today, in7Days, lang]);

  // Honest Smart Insights derived strictly from actual recorded data
  const smartInsights = useMemo(() => {
    const msgs: string[] = [];
    const incompletePast = state.tasks.filter((tk) => !tk.completed && tk.date < today).length;
    if (incompletePast > 0) {
      msgs.push(
        lang === 'uz'
          ? `${incompletePast} ta oldingi vazifa hali tugallanmagan.`
          : `${incompletePast} earlier task(s) remain incomplete.`,
      );
    }
    const nearProjects = state.projects.filter(
      (p) => p.status !== 'completed' && p.status !== 'archived' && p.deadline && p.deadline >= today && p.deadline <= in7Days,
    );
    if (nearProjects.length > 0) {
      msgs.push(
        lang === 'uz'
          ? `"${nearProjects[0].name}" loyihasi muddati yaqinlashmoqda (${nearProjects[0].deadline}).`
          : `Project "${nearProjects[0].name}" deadline is approaching (${nearProjects[0].deadline}).`,
      );
    }
    const cutoff7 = dateOffsetISO(-7, today);
    const recentStudy =
      state.studySessions.some((s) => s.date >= cutoff7) ||
      state.englishPractice.some((s) => s.date >= cutoff7) ||
      state.readingSessions.some((s) => s.date >= cutoff7);
    if (state.goals.some((g) => g.area === 'education') && !recentStudy) {
      msgs.push(
        lang === 'uz'
          ? 'Oxirgi 7 kunda oʻqish yoki mutolaa sessiyasi qayd etilmadi.'
          : 'No learning or reading session logged in the last 7 days.',
      );
    }
    const doneMilestones = state.goals.flatMap((g) => g.milestones).filter((m) => m.completed).length;
    if (doneMilestones > 0) {
      msgs.push(
        lang === 'uz'
          ? `Maqsadlar boʻyicha ${doneMilestones} ta bosqich bajarilgan.`
          : `${doneMilestones} goal milestone(s) completed.`,
      );
    }
    const decisionDue = state.decisions.filter((d) => !d.review && d.reviewDate && d.reviewDate <= today).length;
    if (decisionDue > 0) {
      msgs.push(
        lang === 'uz'
          ? `${decisionDue} ta qarorni qayta koʻrib chiqish sanasi kelgan.`
          : `${decisionDue} decision(s) are ready for review.`,
      );
    }
    return msgs;
  }, [state, today, in7Days, lang]);

  const openNew = () => {
    setEditingTask(null);
    setTitle('');
    setTime('');
    setPriority('medium');
    setCategory('discipline');
    setNotes('');
    setTaskDate(selectedDate);
    setSheetOpen(true);
  };

  const openEdit = (task: TaskItem) => {
    setEditingTask(task);
    setTitle(task.title);
    setTime(task.time ?? '');
    setPriority(task.priority);
    setCategory(task.category);
    setNotes(task.notes ?? '');
    setTaskDate(task.date);
    setSheetOpen(true);
  };

  const saveTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onUpdate((prev) => {
      if (editingTask) {
        return {
          ...prev,
          tasks: prev.tasks.map((tk) =>
            tk.id === editingTask.id
              ? {...tk, title: trimmed, time: time || undefined, priority, category, notes: notes.trim() || undefined, date: taskDate}
              : tk,
          ),
        };
      }
      const next: TaskItem = {
        id: genId('task'),
        title: trimmed,
        date: taskDate,
        time: time || undefined,
        priority,
        category,
        notes: notes.trim() || undefined,
        completed: false,
        createdAt: new Date().toISOString(),
      };
      return {...prev, tasks: [next, ...prev.tasks]};
    });
    setSheetOpen(false);
  };

  const toggleTask = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      tasks: prev.tasks.map((tk) =>
        tk.id === id
          ? {...tk, completed: !tk.completed, completedAt: !tk.completed ? new Date().toISOString() : undefined}
          : tk,
      ),
    }));
  };

  // Customization actions
  const moveWidget = (id: DashboardWidgetId, dir: -1 | 1) => {
    const order = [...prefs.widgetOrder];
    const idx = order.indexOf(id);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= order.length) return;
    [order[idx], order[nextIdx]] = [order[nextIdx], order[idx]];
    onUpdate((prev) => ({...prev, dashboardPrefs: {...prefs, widgetOrder: order}}));
  };

  const toggleWidgetHidden = (id: DashboardWidgetId) => {
    const hidden = prefs.hiddenWidgets.includes(id)
      ? prefs.hiddenWidgets.filter((x) => x !== id)
      : [...prefs.hiddenWidgets, id];
    onUpdate((prev) => ({...prev, dashboardPrefs: {...prefs, hiddenWidgets: hidden}}));
  };

  const toggleAreaVisible = (areaId: string) => {
    const list = prefs.visibleAreas.includes(areaId)
      ? prefs.visibleAreas.filter((x) => x !== areaId)
      : [...prefs.visibleAreas, areaId];
    onUpdate((prev) => ({...prev, dashboardPrefs: {...prefs, visibleAreas: list}}));
  };

  const renderWidget = (id: DashboardWidgetId) => {
    if (prefs.hiddenWidgets.includes(id)) return null;
    const isCompact = prefs.layout === 'compact';

    switch (id) {
      case 'overviewStats':
        return (
          <div key={id} className={`grid grid-cols-1 lg:grid-cols-2 ${isCompact ? 'gap-3' : 'gap-4'} items-stretch`}>
            <div className={`${isCompact ? 'p-4' : 'p-5'} rounded-[22px] glass-elevated flex items-center gap-5`}>
              <ProgressRing percent={dayProgress.percent} size={isCompact ? 76 : 92} stroke={8} />
              <div className="min-w-0 flex-1 space-y-2.5">
                <p className="text-xs font-medium text-[var(--lg-text-secondary)]">
                  {lang === 'uz' ? 'Kunlik bajarilish' : 'Daily completion'}
                </p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div>
                    <p className="text-lg font-bold tabular-nums text-[var(--lg-text)]">{dayProgress.tasksDone}/{dayProgress.tasksTotal}</p>
                    <p className="text-xs text-[var(--lg-text-secondary)]">{lang === 'uz' ? 'Bajarilgan' : 'Tasks done'}</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold tabular-nums text-[var(--lg-text)]">{Math.max(0, dayProgress.tasksTotal - dayProgress.tasksDone)}</p>
                    <p className="text-xs text-[var(--lg-text-secondary)]">{lang === 'uz' ? 'Qolgan' : 'Remaining'}</p>
                  </div>
                </div>
              </div>
            </div>
            <Card className={`${isCompact ? 'p-4' : 'p-5'} grid grid-cols-2 gap-x-4 gap-y-3`}>
              <button type="button" onClick={() => onNavigate('habits')} className="text-left group cursor-pointer rounded-xl p-1 -m-1 hover:bg-[var(--lg-surface-subtle)] transition-colors">
                <p className="text-xs text-[var(--lg-text-secondary)]">{lang === 'uz' ? 'Odatlar' : 'Habits'}</p>
                <p className="text-xl font-bold tabular-nums mt-0.5 text-[var(--lg-text)] group-hover:text-[var(--lg-accent)]">{dayProgress.habitsDone}/{dayProgress.habitsTotal}</p>
              </button>
              <button type="button" onClick={() => onNavigate('fitness')} className="text-left group cursor-pointer rounded-xl p-1 -m-1 hover:bg-[var(--lg-surface-subtle)] transition-colors">
                <p className="text-xs text-[var(--lg-text-secondary)]">{lang === 'uz' ? 'Mashgʻulot' : 'Workout'}</p>
                <p className="text-xl font-bold mt-0.5 text-[var(--lg-text)] group-hover:text-[var(--lg-accent)]">
                  {dayProgress.workoutDone ? (lang === 'uz' ? 'Bajarildi' : 'Done') : lang === 'uz' ? 'Yoʻq' : 'Pending'}
                </p>
              </button>
              <button type="button" onClick={() => onNavigate('learning')} className="text-left group cursor-pointer rounded-xl p-1 -m-1 hover:bg-[var(--lg-surface-subtle)] transition-colors">
                <p className="text-xs text-[var(--lg-text-secondary)]">{lang === 'uz' ? 'Oʻqish' : 'Learning'}</p>
                <p className="text-xl font-bold tabular-nums mt-0.5 text-[var(--lg-text)] group-hover:text-[var(--lg-accent)]">{dayProgress.learningMin} {t.minutesShort}</p>
              </button>
              <button type="button" onClick={() => onNavigate('focus')} className="text-left group cursor-pointer rounded-xl p-1 -m-1 hover:bg-[var(--lg-surface-subtle)] transition-colors">
                <p className="text-xs text-[var(--lg-text-secondary)]">{lang === 'uz' ? 'Seriya' : 'Streak'}</p>
                <p className="text-xl font-bold tabular-nums mt-0.5 text-[var(--lg-accent)]">{streak} {lang === 'uz' ? 'kun' : 'd'}</p>
              </button>
            </Card>
          </div>
        );

      case 'disciplineSummary': {
        const phoneToday = getPhoneUsageForDate(state.digitalWellbeing, today);
        const limitedApps = state.digitalWellbeing.apps.filter((a) => a.dailyLimitMin && !a.limitPaused);
        const remainingLimitApps = limitedApps.filter((a) => {
          const used = state.digitalWellbeing.logs
            .filter((l) => l.appId === a.id && l.date === today)
            .reduce((s, l) => s + l.minutes, 0);
          return used < (a.dailyLimitMin ?? 0);
        }).length;
        const qazaToday = state.qaza.logs
          .filter((l) => l.date === today)
          .reduce((s, l) => s + l.count, 0);
        const activeReminders = state.reminders.filter((r) => r.enabled).length;

        return (
          <Card key={id} className={`${isCompact ? 'p-3.5' : 'p-4'} space-y-2.5`}>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {lang === 'uz' ? 'Raqamli intizom va qazo' : 'Digital Discipline & Qaza'}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('wellbeing')}
                className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] hover:bg-slate-100 dark:hover:bg-white/[0.06] text-left cursor-pointer"
              >
                <p className="text-[11px] text-slate-500 truncate">{lang === 'uz' ? 'Telefon (bugun)' : 'Phone today'}</p>
                <p className="text-sm font-semibold tabular-nums mt-0.5">
                  {phoneToday}/{state.digitalWellbeing.dailyPhoneLimitMin} {t.minutesShort}
                </p>
                {limitedApps.length > 0 && (
                  <p className="text-[10px] text-slate-400 tabular-nums mt-0.5">
                    {lang === 'uz' ? `Limit: ${remainingLimitApps}/${limitedApps.length} qolgan` : `${remainingLimitApps}/${limitedApps.length} limits left`}
                  </p>
                )}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('safeMode')}
                className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] hover:bg-slate-100 dark:hover:bg-white/[0.06] text-left cursor-pointer"
              >
                <p className="text-[11px] text-slate-500 truncate">{lang === 'uz' ? 'Xavfsiz rejim' : 'Safe Mode'}</p>
                <p className={`text-sm font-semibold mt-0.5 ${state.safeMode.enabled ? 'text-[var(--lg-accent)]' : 'text-slate-400'}`}>
                  {state.safeMode.enabled ? (lang === 'uz' ? 'Faol' : 'On') : (lang === 'uz' ? 'Oʻchiq' : 'Off')}
                </p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('qaza')}
                className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] hover:bg-slate-100 dark:hover:bg-white/[0.06] text-left cursor-pointer"
              >
                <p className="text-[11px] text-slate-500 truncate">{lang === 'uz' ? 'Qazo (bugun)' : 'Qaza today'}</p>
                <p className="text-sm font-semibold tabular-nums mt-0.5">{qazaToday}</p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('reminders')}
                className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] hover:bg-slate-100 dark:hover:bg-white/[0.06] text-left cursor-pointer"
              >
                <p className="text-[11px] text-slate-500 truncate">{lang === 'uz' ? 'Faol eslatmalar' : 'Upcoming alerts'}</p>
                <p className="text-sm font-semibold tabular-nums mt-0.5">{activeReminders}</p>
              </button>
            </div>
          </Card>
        );
      }

      case 'smartInsights':
        if (smartInsights.length === 0) return null;
        return (
          <Card key={id} className="p-4 space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {lang === 'uz' ? 'Haqiqiy maʼlumotlarga asoslangan kuzatuvlar' : 'Smart Insights (Recorded Data Only)'}
            </h2>
            <ul className="space-y-1 text-sm text-slate-700 dark:text-slate-300">
              {smartInsights.map((m, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-[var(--lg-accent)] font-bold">·</span>
                  <span>{m}</span>
                </li>
              ))}
            </ul>
          </Card>
        );

      case 'priorityOverview':
        return (
          <div key={id} className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              {title: lang === 'uz' ? 'Eʼtibor talab qiladi' : 'Needs attention', items: priorityOverview.needsAttention},
              {title: lang === 'uz' ? 'Yaqin ustuvorliklar' : 'Upcoming priorities', items: priorityOverview.upcoming},
              {title: lang === 'uz' ? 'Yaqinda bajarilgan' : 'Completed recently', items: priorityOverview.completedRecently},
            ].map((col) => (
              <Card key={col.title} className="p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">{col.title}</h3>
                  <span className="text-xs text-slate-400 tabular-nums">{col.items.length}</span>
                </div>
                {col.items.length === 0 ? (
                  <p className="text-xs text-slate-400">—</p>
                ) : (
                  <ul className="space-y-1.5">
                    {col.items.map((it, idx) => (
                      <li key={idx}>
                        <button
                          type="button"
                          onClick={() => onNavigate(it.target)}
                          className="w-full text-left text-xs py-1 hover:text-[#159B73] dark:text-[#36C99A] dark:hover:text-emerald-400 cursor-pointer flex items-center justify-between gap-2"
                        >
                          <span className="truncate font-medium">{it.label}</span>
                          <span className="text-[11px] text-slate-400 tabular-nums shrink-0">{it.sub}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ))}
          </div>
        );

      case 'lifeAreas': {
        const shown = areaMetrics.filter((a) => prefs.visibleAreas.includes(a.id));
        if (shown.length === 0) return null;
        return (
          <Card key={id} className="p-4 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? 'Hayot sohalari holati' : 'Life Overview'}
            </h2>
            <div className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 ${isCompact ? 'gap-2' : 'gap-2.5'}`}>
              {shown.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onNavigate(a.target)}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] hover:bg-slate-100 dark:hover:bg-white/[0.06] text-left transition-colors cursor-pointer"
                >
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{lang === 'uz' ? a.uz : a.en}</p>
                  <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5 truncate">{a.value}</p>
                </button>
              ))}
            </div>
          </Card>
        );
      }

      case 'weeklyChart':
        return (
          <Card key={id} className="p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {lang === 'uz' ? 'Haftalik samaradorlik' : 'Weekly productivity'}
              </span>
              <span className="text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                {weeklyAvg}% {lang === 'uz' ? 'oʻrtacha' : 'avg'}
              </span>
            </div>
            <div className="grid grid-cols-7 gap-2 items-end h-20">
              {weeklyChart.map((bar) => (
                <div key={bar.iso} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <div className="w-full max-w-[24px] h-14 bg-slate-100 dark:bg-white/5 rounded-md overflow-hidden flex items-end">
                    <div
                      className={`w-full rounded-md transition-all duration-300 ${
                        bar.iso === selectedDate ? 'bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-400' : 'bg-slate-400/70 dark:bg-slate-500/70'
                      }`}
                      style={{height: `${Math.max(bar.percent > 0 ? 12 : 4, bar.percent)}%`}}
                    />
                  </div>
                  <span className="text-[11px] text-slate-500 tabular-nums">{bar.label}</span>
                </div>
              ))}
            </div>
          </Card>
        );

      case 'checklist':
        return (
          <Card key={id} className="overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-white/[0.09] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'uz' ? 'Kunlik vazifalar roʻyxati' : 'Daily Checklist'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {dayProgress.tasksDone}/{dayProgress.tasksTotal} {lang === 'uz' ? 'bajarilgan' : 'done'} · {lang === 'uz' ? 'Suv' : 'Water'}: {waterToday}/{state.settings.dailyWaterGoalMl} ml
                </p>
              </div>
              <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    categoryFilter === 'all' ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5'
                  }`}
                >
                  {lang === 'uz' ? 'Barchasi' : 'All'}
                </button>
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      categoryFilter === cat ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5'
                    }`}
                  >
                    {taskCategoryLabels[lang][cat]}
                  </button>
                ))}
              </div>
            </div>
            {filteredTasks.length === 0 ? (
              <EmptyState
                title={lang === 'uz' ? 'Bu kunga vazifalar kiritilmagan' : 'No tasks scheduled for this day'}
                description={lang === 'uz' ? 'Kam rejalang, koʻproq bajaring.' : 'Plan less, execute more.'}
                action={
                  <button type="button" onClick={openNew} className={secondaryBtnCls}>
                    <Plus className="w-4 h-4" />
                    {lang === 'uz' ? 'Birinchi vazifani qoʻshish' : 'Add first task'}
                  </button>
                }
              />
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-white/[0.08]">
                {filteredTasks.map((task) => (
                  <li key={task.id} className="px-4 py-3 flex items-start gap-3 hover:bg-slate-50/70 dark:hover:bg-white/[0.02]">
                    <button
                      type="button"
                      onClick={() => toggleTask(task.id)}
                      aria-label={task.completed ? 'Mark incomplete' : 'Mark complete'}
                      className={`mt-0.5 min-w-[28px] min-h-[28px] w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer ${
                        task.completed ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]' : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {task.completed && <Check className="w-4 h-4" />}
                    </button>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <p className={`text-sm font-medium leading-snug ${task.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                        {task.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 mt-0.5 text-xs text-slate-500">
                        <span>{taskCategoryLabels[lang][task.category]}</span>
                        <span>·</span>
                        <span className={task.priority === 'high' && !task.completed ? 'text-red-700 dark:text-red-400 font-medium' : ''}>
                          {priorityLabels[lang][task.priority]}
                        </span>
                        {task.time && (<><span>·</span><span className="tabular-nums">{task.time}</span></>)}
                      </div>
                      {task.notes && <p className="text-xs text-slate-500 mt-1 whitespace-pre-wrap">{task.notes}</p>}
                    </div>
                    <div className="flex items-center shrink-0">
                      <button type="button" onClick={() => openEdit(task)} aria-label={t.edit} className="min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"><Pencil className="w-4 h-4" /></button>
                      <button type="button" onClick={() => setDeleteId(task.id)} aria-label={t.delete} className="min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-400 hover:text-red-700 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        );

      case 'quickNotes':
        return <QuickNotesStrip key={id} state={state} onUpdate={onUpdate} />;

      case 'shortcuts':
        return (
          <div key={id} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              {key: 'brain' as NavSection, title: lang === 'uz' ? 'Ikkinchi miya' : 'Second Brain', sub: `${state.brainNotes.length} ${lang === 'uz' ? 'ta qayd' : 'notes'}`},
              {key: 'projects' as NavSection, title: lang === 'uz' ? 'Loyihalar' : 'Projects', sub: `${state.projects.filter((p) => p.status === 'in_progress').length} ${lang === 'uz' ? 'faol' : 'active'}`},
              {key: 'antiProcrastination' as NavSection, title: lang === 'uz' ? 'Boshlash rejimi' : 'Anti-Procrastination', sub: lang === 'uz' ? 'Kichik qadamdan boshlang' : 'Start with smallest step'},
              {key: 'reading' as NavSection, title: lang === 'uz' ? 'Kitoblar va mutolaa' : 'Reading Tracker', sub: `${state.books.length} ${lang === 'uz' ? 'kitob' : 'books'}`},
              {key: 'timeAudit' as NavSection, title: lang === 'uz' ? 'Vaqt auditi' : 'Time Audit', sub: lang === 'uz' ? 'Kunlik vaqt taqsimoti' : 'Track daily hours'},
              {key: 'coach' as NavSection, title: lang === 'uz' ? 'AI Murabbiy' : 'AI Coach', sub: lang === 'uz' ? 'Haqiqiy maʼlumotlar asosida' : 'Based on your saved logs'},
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onNavigate(item.key)}
                className="p-4 glass-card flex items-center justify-between gap-3 text-left hover:border-[var(--lg-border-strong)] active:scale-[0.99] transition-all cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--lg-text)] truncate">{item.title}</p>
                  <p className="text-xs text-[var(--lg-text-secondary)] mt-0.5 tabular-nums">{item.sub}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-[var(--lg-accent)] shrink-0" />
              </button>
            ))}
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {formatDateReadable(selectedDate, lang)}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
            {selectedDate === today
              ? lang === 'uz' ? 'Hayot boshqaruv markazi' : 'Life Dashboard'
              : lang === 'uz' ? 'Kunlik koʻrinish' : 'Daily View'}
          </h1>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button type="button" onClick={() => setCustomizeOpen(true)} className={secondaryBtnCls} aria-label="Customize dashboard">
            <SlidersHorizontal className="w-4 h-4" />
            <span className="hidden sm:inline">{lang === 'uz' ? 'Moslash' : 'Customize'}</span>
          </button>
          <button type="button" onClick={() => onNavigate('coach')} className={secondaryBtnCls}>
            {lang === 'uz' ? 'AI Murabbiy' : 'AI Coach'}
          </button>
          <button type="button" onClick={openNew} className={primaryBtnCls}>
            <Plus className="w-4 h-4" />
            {lang === 'uz' ? 'Vazifa' : 'Add task'}
          </button>
        </div>
      </div>

      {/* Horizontal Glass Week Selector */}
      <div className="grid grid-cols-7 gap-1.5">
        {weekDates.map((iso) => {
          const dNum = Number(iso.slice(8, 10));
          const isSelected = iso === selectedDate;
          const isToday = iso === today;
          return (
            <button
              key={iso}
              type="button"
              onClick={() => setSelectedDate(iso)}
              className={`min-h-[56px] rounded-[16px] flex flex-col items-center justify-center gap-0.5 transition-all duration-150 cursor-pointer active:scale-[0.97] ${
                isSelected
                  ? 'glass-btn-primary border border-[var(--lg-accent-border)]'
                  : 'glass-card text-[var(--lg-text)] hover:border-[var(--lg-border-strong)]'
              }`}
            >
              <span className={`text-[11px] font-medium ${isSelected ? 'opacity-90' : 'text-[var(--lg-text-secondary)]'}`}>
                {shortDayLabel(iso, lang)}
              </span>
              <span className="text-sm font-semibold tabular-nums">
                {dNum}{isToday && !isSelected ? '·' : ''}
              </span>
            </button>
          );
        })}
      </div>

      {/* Sunday Review Banner */}
      {isSunday && !weeklyReviewDone && (
        <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? 'Yakshanba — haftalik tahlil vaqti' : 'Sunday — time for your weekly review'}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              {lang === 'uz' ? 'Haftadagi haqiqiy natijalarni tahlil qiling.' : 'Review this week’s actual progress.'}
            </p>
          </div>
          <button type="button" onClick={() => onNavigate('review')} className={`${primaryBtnCls} shrink-0`}>
            {lang === 'uz' ? 'Tahlilni ochish' : 'Open review'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </Card>
      )}

      {/* Customizable Widgets */}
      {prefs.widgetOrder.map((wId) => renderWidget(wId))}

      {/* Customize Sheet */}
      <Sheet open={customizeOpen} title={lang === 'uz' ? 'Bosh sahifani moslashtirish' : 'Customize Dashboard'} onClose={() => setCustomizeOpen(false)}>
        <div className="space-y-5">
          <div className="space-y-2">
            <label className={labelCls}>{lang === 'uz' ? 'Koʻrinish rejimi' : 'Layout mode'}</label>
            <div className="grid grid-cols-2 gap-2">
              {(['standard', 'compact'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onUpdate((prev) => ({...prev, dashboardPrefs: {...prefs, layout: m}}))}
                  className={`min-h-[40px] rounded-xl text-xs font-medium border cursor-pointer ${
                    prefs.layout === m ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]' : 'border-slate-200 dark:border-white/[0.09]'
                  }`}
                >
                  {m === 'standard' ? (lang === 'uz' ? 'Standart' : 'Standard') : (lang === 'uz' ? 'Ixcham' : 'Compact')}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className={labelCls}>{lang === 'uz' ? 'Vidjetlar tartibi va koʻrinishi' : 'Widgets order & visibility'}</label>
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.08] border border-slate-200 dark:border-white/[0.09] rounded-xl">
              {prefs.widgetOrder.map((wid, idx) => {
                const hidden = prefs.hiddenWidgets.includes(wid);
                return (
                  <li key={wid} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    <span className={hidden ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200 font-medium'}>
                      {lang === 'uz' ? WIDGET_LABELS[wid].uz : WIDGET_LABELS[wid].en}
                    </span>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => moveWidget(wid, -1)} disabled={idx === 0} className="p-1.5 text-slate-500 disabled:opacity-30 cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => moveWidget(wid, 1)} disabled={idx === prefs.widgetOrder.length - 1} className="p-1.5 text-slate-500 disabled:opacity-30 cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => toggleWidgetHidden(wid)} className="p-1.5 text-slate-500 cursor-pointer">
                        {hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="space-y-2">
            <label className={labelCls}>{lang === 'uz' ? 'Koʻrinadigan hayot sohalari' : 'Visible life areas'}</label>
            <div className="flex flex-wrap gap-1.5">
              {DEFAULT_LIFE_AREAS.map((areaId) => {
                const meta = areaMetrics.find((a) => a.id === areaId);
                const active = prefs.visibleAreas.includes(areaId);
                return (
                  <button
                    key={areaId}
                    type="button"
                    onClick={() => toggleAreaVisible(areaId)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs border cursor-pointer ${
                      active ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]' : 'border-slate-200 dark:border-white/[0.09] text-slate-500'
                    }`}
                  >
                    {meta ? (lang === 'uz' ? meta.uz : meta.en) : areaId}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-between gap-2 pt-2 border-t border-slate-100 dark:border-white/[0.09]">
            <button
              type="button"
              onClick={() => onUpdate((prev) => ({...prev, dashboardPrefs: createDefaultDashboardPrefs()}))}
              className={secondaryBtnCls}
            >
              <RotateCcw className="w-4 h-4" />
              {lang === 'uz' ? 'Asl holiga qaytarish' : 'Restore default'}
            </button>
            <button type="button" onClick={() => setCustomizeOpen(false)} className={primaryBtnCls}>{t.close}</button>
          </div>
        </div>
      </Sheet>

      {/* Add/Edit Task Sheet */}
      <Sheet open={sheetOpen} title={editingTask ? (lang === 'uz' ? 'Vazifani tahrirlash' : 'Edit Task') : (lang === 'uz' ? 'Yangi vazifa' : 'New Task')} onClose={() => setSheetOpen(false)}>
        <form onSubmit={saveTask} className="space-y-4">
          <div><label className={labelCls}>{lang === 'uz' ? 'Vazifa nomi' : 'Task title'} *</label><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Sana' : 'Date'}</label><input type="date" className={inputCls} value={taskDate} onChange={(e) => setTaskDate(e.target.value)} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Vaqt' : 'Time'}</label><input type="time" className={inputCls} value={time} onChange={(e) => setTime(e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kategoriya' : 'Category'}</label>
              <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as TaskCategory)}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{taskCategoryLabels[lang][c]}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Muhimlik' : 'Priority'}</label>
              <select className={inputCls} value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
                <option value="high">{priorityLabels[lang].high}</option>
                <option value="medium">{priorityLabels[lang].medium}</option>
                <option value="low">{priorityLabels[lang].low}</option>
              </select>
            </div>
          </div>
          <div><label className={labelCls}>{t.notes}</label><textarea className={`${inputCls} min-h-[80px]`} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setSheetOpen(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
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
