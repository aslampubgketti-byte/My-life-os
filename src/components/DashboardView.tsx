import React, {useMemo, useState} from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  Clock,
  Dumbbell,
  Eye,
  EyeOff,
  Flame,
  FolderKanban,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
  SlidersHorizontal,
  Target,
  Trash2,
  Zap,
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
import {VISUAL_ASSETS, VisualAssetKey} from '../lib/visualAssets';
import {QuickNotesStrip} from './QuickCapture';
import {
  Card,
  ConfirmDialog,
  GlassAnimatedNumber,
  ProgressRing,
  Sheet,
  inputCls,
  labelCls,
  primaryBtnCls,
  secondaryBtnCls,
} from './ui';
import {EmptyStateIllustration, GlassVisualHero} from './visuals';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  onNavigate: (section: NavSection) => void;
}

type PriorityTab = 'attention' | 'upcoming' | 'completed';

const CATEGORIES: TaskCategory[] = ['discipline', 'education', 'fitness', 'finance', 'worship', 'personal'];

const RIGHT_RAIL_WIDGETS = new Set<DashboardWidgetId>(['weeklyChart', 'priorityOverview', 'smartInsights']);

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

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (lang === 'uz') {
      if (h < 12) return 'Xayrli tong';
      if (h < 18) return 'Xayrli kun';
      return 'Xayrli kech';
    }
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  }, [lang]);

  const [selectedDate, setSelectedDate] = useState(today);
  const [categoryFilter, setCategoryFilter] = useState<'all' | TaskCategory>('all');
  const [priorityTab, setPriorityTab] = useState<PriorityTab>('attention');
  const [hoveredBarIso, setHoveredBarIso] = useState<string | null>(null);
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
  const remainingTasks = Math.max(0, dayProgress.tasksTotal - dayProgress.tasksDone);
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

  const heroSubtitle = useMemo(() => {
    if (dayProgress.tasksTotal === 0) {
      return lang === 'uz' ? 'Bugun uchun hali vazifa rejalashtirilmagan' : 'No tasks scheduled for this day yet';
    }
    if (remainingTasks === 0) {
      return lang === 'uz' ? 'Bugungi barcha vazifalar bajarilgan' : 'All tasks complete for today';
    }
    return lang === 'uz'
      ? `Bugun bajarilishi kerak: ${remainingTasks} ta vazifa`
      : `${remainingTasks} task${remainingTasks === 1 ? '' : 's'} remaining today`;
  }, [dayProgress.tasksTotal, remainingTasks, lang]);

  const habitPct = dayProgress.habitsTotal > 0 ? Math.min(100, Math.round((dayProgress.habitsDone / dayProgress.habitsTotal) * 100)) : 0;

  const isCompact = prefs.layout === 'compact';

  const renderWidget = (id: DashboardWidgetId, opts?: {inRail?: boolean}) => {
    if (prefs.hiddenWidgets.includes(id)) return null;
    const inRail = Boolean(opts?.inRail);

    switch (id) {
      case 'overviewStats':
        return (
          <Card
            key={id}
            className="rounded-[20px] overflow-hidden grid grid-cols-2 lg:grid-cols-4"
          >
            {/* Habits */}
            <button
              type="button"
              onClick={() => onNavigate('habits')}
              className={`${isCompact ? 'p-4' : 'p-4 sm:p-5'} text-left group cursor-pointer hover:bg-[var(--lg-surface-subtle)] transition-colors border-b border-r lg:border-b-0 border-[var(--lg-border)] flex flex-col justify-between min-h-[88px] sm:min-h-[96px]`}
            >
              <span className="text-xs font-medium text-[var(--lg-text-secondary)]">
                {lang === 'uz' ? 'Odatlar' : 'Habits'}
              </span>
              <div className="mt-2 space-y-2">
                <p className="text-2xl sm:text-[26px] font-semibold tracking-[-0.025em] leading-none tabular-nums text-[var(--lg-text)] group-hover:text-[var(--lg-accent-text)] transition-colors">
                  <GlassAnimatedNumber value={dayProgress.habitsDone} />
                  <span className="text-base font-medium text-[var(--lg-text-secondary)]">/{dayProgress.habitsTotal}</span>
                </p>
                <div className="h-1 w-full rounded-full bg-[var(--lg-surface-hover)] overflow-hidden" aria-hidden="true">
                  <div
                    className="h-full rounded-full bg-[var(--lg-accent)] transition-[width] duration-300 ease-out"
                    style={{width: `${habitPct}%`}}
                  />
                </div>
              </div>
            </button>

            {/* Workout */}
            <button
              type="button"
              onClick={() => onNavigate('fitness')}
              className={`${isCompact ? 'p-4' : 'p-4 sm:p-5'} text-left group cursor-pointer hover:bg-[var(--lg-surface-subtle)] transition-colors border-b lg:border-b-0 lg:border-r border-[var(--lg-border)] flex flex-col justify-between min-h-[88px] sm:min-h-[96px]`}
            >
              <span className="text-xs font-medium text-[var(--lg-text-secondary)]">
                {lang === 'uz' ? 'Mashgʻulot' : 'Workout'}
              </span>
              <div className="mt-2 flex items-center justify-between gap-1.5 min-w-0">
                <p className="text-[16px] min-[390px]:text-[18px] min-[430px]:text-[22px] lg:text-[17px] xl:text-[24px] font-semibold tracking-[-0.02em] leading-tight text-[var(--lg-text)] group-hover:text-[var(--lg-accent-text)] transition-colors whitespace-nowrap">
                  {dayProgress.workoutDone ? (lang === 'uz' ? 'Bajarildi' : 'Done') : (lang === 'uz' ? 'Kutilmoqda' : 'Pending')}
                </p>
                {dayProgress.workoutDone ? (
                  <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-[var(--lg-accent-text)] shrink-0" aria-hidden="true" />
                ) : (
                  <Dumbbell className="w-4 h-4 sm:w-5 sm:h-5 text-[var(--lg-text-secondary)] shrink-0" aria-hidden="true" />
                )}
              </div>
            </button>

            {/* Learning */}
            <button
              type="button"
              onClick={() => onNavigate('learning')}
              className={`${isCompact ? 'p-4' : 'p-4 sm:p-5'} text-left group cursor-pointer hover:bg-[var(--lg-surface-subtle)] transition-colors border-r border-[var(--lg-border)] flex flex-col justify-between min-h-[88px] sm:min-h-[96px]`}
            >
              <span className="text-xs font-medium text-[var(--lg-text-secondary)]">
                {lang === 'uz' ? 'Oʻqish' : 'Learning'}
              </span>
              <div className="mt-2 space-y-1">
                <p className="text-2xl sm:text-[26px] font-semibold tracking-[-0.025em] leading-none tabular-nums text-[var(--lg-text)] group-hover:text-[var(--lg-accent-text)] transition-colors">
                  <GlassAnimatedNumber value={dayProgress.learningMin} />{' '}
                  <span className="text-sm font-medium text-[var(--lg-text-secondary)]">{t.minutesShort}</span>
                </p>
                <p className="text-[11px] text-[var(--lg-text-secondary)]">
                  {lang === 'uz' ? 'Bugungi faol vaqt' : 'Logged today'}
                </p>
              </div>
            </button>

            {/* Streak */}
            <button
              type="button"
              onClick={() => onNavigate('focus')}
              className={`${isCompact ? 'p-4' : 'p-4 sm:p-5'} text-left group cursor-pointer hover:bg-[var(--lg-surface-subtle)] transition-colors flex flex-col justify-between min-h-[88px] sm:min-h-[96px]`}
            >
              <span className="text-xs font-medium text-[var(--lg-text-secondary)]">
                {lang === 'uz' ? 'Seriya' : 'Streak'}
              </span>
              <div className="mt-2 space-y-1">
                <p className="text-2xl sm:text-[26px] font-semibold tracking-[-0.025em] leading-none tabular-nums text-[var(--lg-accent-text)]">
                  <GlassAnimatedNumber value={streak} />{' '}
                  <span className="text-sm font-medium text-[var(--lg-text-secondary)]">{lang === 'uz' ? 'kun' : 'd'}</span>
                </p>
                <p className="text-[11px] text-[var(--lg-text-secondary)]">
                  {lang === 'uz' ? 'Uzluksiz marom' : 'Active rhythm'}
                </p>
              </div>
            </button>
          </Card>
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
          <Card key={id} className="rounded-[20px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--lg-border)] flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold tracking-[-0.015em] text-[var(--lg-text)]">
                {lang === 'uz' ? 'Raqamli intizom va qazo' : 'Digital discipline & qaza'}
              </h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4">
              <button
                type="button"
                onClick={() => onNavigate('wellbeing')}
                className="p-4 sm:p-5 text-left hover:bg-[var(--lg-surface-subtle)] transition-colors cursor-pointer border-b sm:border-b-0 border-r border-[var(--lg-border)]"
              >
                <p className="text-xs text-[var(--lg-text-secondary)] truncate">{lang === 'uz' ? 'Telefon (bugun)' : 'Phone today'}</p>
                <p className="text-lg sm:text-[20px] font-semibold tracking-[-0.02em] tabular-nums text-[var(--lg-text)] mt-1">
                  {phoneToday}
                  <span className="text-xs font-normal text-[var(--lg-text-secondary)]">/{state.digitalWellbeing.dailyPhoneLimitMin} {t.minutesShort}</span>
                </p>
                {limitedApps.length > 0 && (
                  <p className="text-[11px] text-[var(--lg-text-secondary)] tabular-nums mt-0.5">
                    {lang === 'uz' ? `Limit: ${remainingLimitApps}/${limitedApps.length} qolgan` : `${remainingLimitApps}/${limitedApps.length} limits left`}
                  </p>
                )}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('safeMode')}
                className="p-4 sm:p-5 text-left hover:bg-[var(--lg-surface-subtle)] transition-colors cursor-pointer border-b sm:border-b-0 sm:border-r border-[var(--lg-border)]"
              >
                <p className="text-xs text-[var(--lg-text-secondary)] truncate">{lang === 'uz' ? 'Xavfsiz rejim' : 'Safe Mode'}</p>
                <p className={`text-lg sm:text-[20px] font-semibold tracking-[-0.02em] mt-1 inline-flex items-center gap-1.5 ${state.safeMode.enabled ? 'text-[var(--lg-accent-text)]' : 'text-[var(--lg-text-secondary)]'}`}>
                  {state.safeMode.enabled ? (
                    <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <ShieldOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{state.safeMode.enabled ? (lang === 'uz' ? 'Faol' : 'On') : (lang === 'uz' ? 'Oʻchiq' : 'Off')}</span>
                </p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('qaza')}
                className="p-4 sm:p-5 text-left hover:bg-[var(--lg-surface-subtle)] transition-colors cursor-pointer border-r border-[var(--lg-border)]"
              >
                <p className="text-xs text-[var(--lg-text-secondary)] truncate">{lang === 'uz' ? 'Qazo (bugun)' : 'Qaza today'}</p>
                <p className="text-lg sm:text-[20px] font-semibold tracking-[-0.02em] tabular-nums text-[var(--lg-text)] mt-1">{qazaToday}</p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('reminders')}
                className="p-4 sm:p-5 text-left hover:bg-[var(--lg-surface-subtle)] transition-colors cursor-pointer"
              >
                <p className="text-xs text-[var(--lg-text-secondary)] truncate">{lang === 'uz' ? 'Faol eslatmalar' : 'Upcoming alerts'}</p>
                <p className="text-lg sm:text-[20px] font-semibold tracking-[-0.02em] tabular-nums text-[var(--lg-text)] mt-1">{activeReminders}</p>
              </button>
            </div>
          </Card>
        );
      }

      case 'smartInsights':
        if (smartInsights.length === 0) return null;
        return (
          <Card key={id} className="rounded-[20px] p-5 space-y-3">
            <h2 className="text-base font-semibold tracking-[-0.015em] text-[var(--lg-text)]">
              {lang === 'uz' ? 'Aqlli kuzatuvlar' : 'Smart insights'}
            </h2>
            <ul className="space-y-2 text-sm text-[var(--lg-text)]">
              {smartInsights.map((m, i) => (
                <li key={i} className="flex items-start gap-2.5 leading-snug">
                  <span className="text-[var(--lg-accent-text)] font-bold shrink-0" aria-hidden="true">·</span>
                  <span className="text-[13px] text-[var(--lg-text-secondary)]">{m}</span>
                </li>
              ))}
            </ul>
          </Card>
        );

      case 'priorityOverview': {
        const groups: {id: PriorityTab; label: string; items: typeof priorityOverview.needsAttention}[] = [
          {id: 'attention', label: lang === 'uz' ? 'Eʼtibor' : 'Attention', items: priorityOverview.needsAttention},
          {id: 'upcoming', label: lang === 'uz' ? 'Yaqin' : 'Upcoming', items: priorityOverview.upcoming},
          {id: 'completed', label: lang === 'uz' ? 'Bajarilgan' : 'Done', items: priorityOverview.completedRecently},
        ];

        if (inRail) {
          const activeGroup = groups.find((g) => g.id === priorityTab) ?? groups[0];
          return (
            <Card key={id} className="rounded-[20px] overflow-hidden">
              <div className="px-4 pt-4 pb-3 border-b border-[var(--lg-border)] space-y-3">
                <h2 className="text-base font-semibold tracking-[-0.015em] text-[var(--lg-text)]">
                  {lang === 'uz' ? 'Ustuvorlik sharhi' : 'Priority focus'}
                </h2>
                <div
                  role="tablist"
                  aria-label={lang === 'uz' ? 'Ustuvorlik boʻlimlari' : 'Priority sections'}
                  className="grid grid-cols-3 gap-1 p-1 rounded-[12px] bg-[var(--lg-surface-subtle)]"
                >
                  {groups.map((g) => {
                    const active = g.id === priorityTab;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setPriorityTab(g.id)}
                        className={`min-h-[34px] px-2 rounded-[9px] text-xs font-medium transition-all cursor-pointer whitespace-nowrap truncate flex items-center justify-center gap-1 ${
                          active
                            ? 'bg-[var(--lg-surface-base)] dark:bg-[var(--lg-surface-elevated-base)] text-[var(--lg-text)] shadow-sm'
                            : 'text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)]'
                        }`}
                      >
                        <span className="truncate">{g.label}</span>
                        <span className={`tabular-nums text-[11px] ${active ? 'text-[var(--lg-text-secondary)]' : 'text-[var(--lg-text-secondary)]/85'}`}>{g.items.length}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              {activeGroup.items.length === 0 ? (
                <p className="px-4 py-5 text-xs text-center text-[var(--lg-text-secondary)]">
                  {lang === 'uz' ? 'Hozircha yozuv yoʻq' : 'Nothing here right now'}
                </p>
              ) : (
                <ul className="divide-y divide-[var(--lg-border)]">
                  {activeGroup.items.map((it, idx) => (
                    <li key={idx}>
                      <button
                        type="button"
                        onClick={() => onNavigate(it.target)}
                        className="w-full px-4 py-2.5 min-h-[44px] text-left hover:bg-[var(--lg-surface-subtle)] transition-colors cursor-pointer flex items-center justify-between gap-2"
                      >
                        <span className="text-[13px] font-medium text-[var(--lg-text)] truncate">{it.label}</span>
                        <span className="text-[11px] text-[var(--lg-text-secondary)] tabular-nums shrink-0">{it.sub}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        }

        // Full-width standalone rendering: open 3-column hairline ledger (zero nested boxes)
        return (
          <Card key={id} className="rounded-[20px] overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[var(--lg-border)]">
              {[
                {title: lang === 'uz' ? 'Eʼtibor talab qiladi' : 'Needs attention', items: priorityOverview.needsAttention},
                {title: lang === 'uz' ? 'Yaqin ustuvorliklar' : 'Upcoming priorities', items: priorityOverview.upcoming},
                {title: lang === 'uz' ? 'Yaqinda bajarilgan' : 'Completed recently', items: priorityOverview.completedRecently},
              ].map((col) => (
                <div key={col.title} className="p-5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[var(--lg-text)]">{col.title}</h3>
                    <span className="text-xs text-[var(--lg-text-secondary)] tabular-nums">{col.items.length}</span>
                  </div>
                  {col.items.length === 0 ? (
                    <p className="text-xs text-[var(--lg-text-secondary)]">—</p>
                  ) : (
                    <ul className="space-y-1">
                      {col.items.map((it, idx) => (
                        <li key={idx}>
                          <button
                            type="button"
                            onClick={() => onNavigate(it.target)}
                            className="w-full text-left text-[13px] py-1.5 text-[var(--lg-text)] hover:text-[var(--lg-accent-text)] transition-colors cursor-pointer flex items-center justify-between gap-2"
                          >
                            <span className="truncate font-medium">{it.label}</span>
                            <span className="text-[11px] text-[var(--lg-text-secondary)] tabular-nums shrink-0">{it.sub}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </Card>
        );
      }

      case 'lifeAreas': {
        const shown = areaMetrics.filter((a) => prefs.visibleAreas.includes(a.id));
        if (shown.length === 0) return null;
        return (
          <Card key={id} className="rounded-[20px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--lg-border)] flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold tracking-[-0.015em] text-[var(--lg-text)]">
                {lang === 'uz' ? 'Hayot sohalari holati' : 'Life areas overview'}
              </h2>
              <span className="text-xs font-medium text-[var(--lg-text-secondary)] tabular-nums">{shown.length}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
              {shown.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onNavigate(a.target)}
                  className={`${
                    isCompact ? 'p-3 sm:p-3.5' : 'p-3 sm:p-4'
                  } text-left hover:bg-[var(--lg-surface-subtle)] transition-colors cursor-pointer border-b border-r border-[var(--lg-border)] -mr-px -mb-px flex flex-col justify-between min-w-0`}
                >
                  <p className="text-xs leading-snug text-[var(--lg-text-secondary)] line-clamp-2">{lang === 'uz' ? a.uz : a.en}</p>
                  <p className="text-[15px] sm:text-[17px] font-semibold tracking-[-0.015em] tabular-nums text-[var(--lg-text)] mt-1 truncate">
                    {a.value}
                  </p>
                </button>
              ))}
            </div>
          </Card>
        );
      }

      case 'weeklyChart':
        return (
          <Card key={id} className="rounded-[20px] p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold tracking-[-0.015em] text-[var(--lg-text)]">
                {lang === 'uz' ? 'Haftalik marom' : 'Weekly momentum'}
              </h2>
              <span className="text-xs font-semibold tabular-nums text-[var(--lg-text)]">
                <GlassAnimatedNumber value={weeklyAvg} format={(v) => `${Math.round(v)}%`} />{' '}
                <span className="font-normal text-[var(--lg-text-secondary)]">{lang === 'uz' ? 'oʻrtacha' : 'avg'}</span>
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1 sm:gap-2 items-end pt-1">
              {weeklyChart.map((bar, idx) => {
                const isSelected = bar.iso === selectedDate;
                const showValue = isSelected || hoveredBarIso === bar.iso;
                return (
                  <button
                    key={bar.iso}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedDate(bar.iso)}
                    onMouseEnter={() => setHoveredBarIso(bar.iso)}
                    onMouseLeave={() => setHoveredBarIso((prev) => (prev === bar.iso ? null : prev))}
                    aria-label={`${bar.label}: ${bar.percent}%`}
                    className={`min-w-0 w-full flex flex-col items-center gap-1.5 py-1 px-0.5 rounded-[10px] justify-end cursor-pointer group transition-colors ${
                      isSelected ? 'bg-[var(--lg-accent-soft)]/70 ring-1 ring-[var(--lg-accent-border)]' : 'hover:bg-[var(--lg-surface-subtle)]'
                    }`}
                  >
                    <span
                      className={`text-[11px] leading-none tabular-nums transition-opacity duration-150 ${
                        showValue ? 'opacity-100 text-[var(--lg-text)] font-medium' : 'opacity-0'
                      }`}
                    >
                      {bar.percent}%
                    </span>
                    <div className="w-full max-w-[28px] h-28 bg-[var(--lg-surface-subtle)] rounded-md overflow-hidden flex items-end">
                      <div
                        className={`w-full rounded-t-[6px] animate-bar-grow transition-colors ${
                          isSelected
                            ? 'bg-[var(--lg-accent-hover)] dark:bg-[var(--lg-accent)]'
                            : bar.percent > 0
                            ? 'bg-[var(--lg-accent)]/45 group-hover:bg-[var(--lg-accent)]/65'
                            : 'bg-[var(--lg-border-strong)]'
                        }`}
                        style={{
                          height: `${Math.max(bar.percent > 0 ? 10 : 4, bar.percent)}%`,
                          animationDelay: `${idx * 30}ms`,
                        }}
                      />
                    </div>
                    <span
                      className={`text-[11px] leading-none tabular-nums truncate max-w-full ${
                        isSelected ? 'text-[var(--lg-accent-text)] font-semibold' : 'text-[var(--lg-text-secondary)]'
                      }`}
                    >
                      {bar.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>
        );

      case 'checklist':
        return (
          <Card key={id} className="rounded-[22px] overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--lg-border)] space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-[var(--lg-text)]">
                    {lang === 'uz' ? 'Kunlik vazifalar roʻyxati' : 'Daily checklist'}
                  </h2>
                  <p className="text-xs text-[var(--lg-text-secondary)] mt-0.5 tabular-nums">
                    {dayProgress.tasksDone}/{dayProgress.tasksTotal} {lang === 'uz' ? 'bajarilgan' : 'done'} · {lang === 'uz' ? 'Suv' : 'Water'}: {waterToday}/{state.settings.dailyWaterGoalMl} ml
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openNew}
                  className="min-h-[38px] px-3 rounded-[12px] glass-btn-secondary text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'uz' ? 'Vazifa' : 'Task'}</span>
                </button>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className={`os-chip ${categoryFilter === 'all' ? 'os-chip-active' : ''}`}
                >
                  {lang === 'uz' ? 'Barchasi' : 'All'}
                </button>
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`os-chip ${categoryFilter === cat ? 'os-chip-active' : ''}`}
                  >
                    {taskCategoryLabels[lang][cat]}
                  </button>
                ))}
              </div>
            </div>
            {filteredTasks.length === 0 ? (
              <div className="px-4 sm:px-5 py-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row sm:items-center lg:items-center xl:items-center justify-between gap-3.5 sm:gap-4 text-center sm:text-left lg:text-center xl:text-left animate-empty-rise">
                <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-2.5 sm:gap-3.5 min-w-0">
                  <EmptyStateIllustration kind="tasks" size="xs" />
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-semibold text-[var(--lg-text)]">
                      {lang === 'uz' ? 'Bu kunga vazifalar kiritilmagan' : 'No tasks scheduled for this day'}
                    </p>
                    <p className="text-xs text-[var(--lg-text-secondary)] leading-relaxed">
                      {lang === 'uz' ? 'Kam rejalang, koʻproq bajaring.' : 'Plan less, execute more.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={openNew}
                  className={`${secondaryBtnCls} w-full sm:w-auto lg:w-full xl:w-auto px-4`}
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>{lang === 'uz' ? 'Birinchi vazifani qoʻshish' : 'Add first task'}</span>
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--lg-border)]">
                {filteredTasks.map((task) => (
                  <li key={task.id} className="px-5 py-3.5 flex items-start gap-2 hover:bg-[var(--lg-surface-subtle)] transition-colors">
                    <button
                      type="button"
                      onClick={() => toggleTask(task.id)}
                      aria-label={
                        task.completed
                          ? lang === 'uz' ? 'Bajarilmagan deb belgilash' : 'Mark incomplete'
                          : lang === 'uz' ? 'Bajarildi deb belgilash' : 'Mark complete'
                      }
                      className="-ml-2 -mt-1.5 min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0 cursor-pointer group"
                    >
                      <span
                        className={`w-6 h-6 rounded-lg border flex items-center justify-center transition-all duration-150 group-active:scale-90 ${
                          task.completed
                            ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)] shadow-[0_2px_8px_-2px_var(--lg-accent)]'
                            : 'border-[var(--lg-border-strong)] group-hover:border-[var(--lg-accent-border)]'
                        }`}
                      >
                        {task.completed && <Check className="w-3.5 h-3.5 stroke-[2.5] animate-pop-in" />}
                      </span>
                    </button>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <p className={`text-[15px] font-medium leading-snug ${task.completed ? 'line-through text-[var(--lg-text-muted)]' : 'text-[var(--lg-text)]'}`}>
                        {task.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 mt-1 text-xs text-[var(--lg-text-secondary)]">
                        <span>{taskCategoryLabels[lang][task.category]}</span>
                        <span aria-hidden="true">·</span>
                        <span className={task.priority === 'high' && !task.completed ? 'text-[var(--lg-danger)] font-medium' : ''}>
                          {priorityLabels[lang][task.priority]}
                        </span>
                        {task.time && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{task.time}</span>
                          </>
                        )}
                      </div>
                      {task.notes && <p className="text-xs text-[var(--lg-text-secondary)] mt-1.5 whitespace-pre-wrap max-w-[65ch]">{task.notes}</p>}
                    </div>
                    <div className="flex items-center shrink-0 -mr-1">
                      <button
                        type="button"
                        onClick={() => openEdit(task)}
                        aria-label={t.edit}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)] hover:bg-[var(--lg-surface-hover)] cursor-pointer transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteId(task.id)}
                        aria-label={t.delete}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[var(--lg-text-secondary)] hover:text-[var(--lg-danger)] hover:bg-[var(--lg-danger-soft)] cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        );

      case 'quickNotes':
        return <QuickNotesStrip key={id} state={state} onUpdate={onUpdate} />;

      case 'shortcuts': {
        const portalItems: {
          key: NavSection;
          title: string;
          sub: string;
          icon: React.ComponentType<{className?: string}>;
          asset: VisualAssetKey;
        }[] = [
          {
            key: 'brain',
            title: lang === 'uz' ? 'Ikkinchi miya' : 'Second Brain',
            sub: `${state.brainNotes.length} ${lang === 'uz' ? 'ta qayd' : 'notes'}`,
            icon: Brain,
            asset: 'education',
          },
          {
            key: 'projects',
            title: lang === 'uz' ? 'Loyihalar' : 'Projects',
            sub: `${state.projects.filter((p) => p.status === 'in_progress').length} ${lang === 'uz' ? 'faol' : 'active'}`,
            icon: FolderKanban,
            asset: 'dashboard',
          },
          {
            key: 'antiProcrastination',
            title: lang === 'uz' ? 'Boshlash rejimi' : 'Anti-Procrastination',
            sub: lang === 'uz' ? 'Kichik qadamdan boshlang' : 'Start with smallest step',
            icon: Zap,
            asset: 'goals',
          },
          {
            key: 'reading',
            title: lang === 'uz' ? 'Kitoblar va mutolaa' : 'Reading Tracker',
            sub: `${state.books.length} ${lang === 'uz' ? 'kitob' : 'books'}`,
            icon: BookOpen,
            asset: 'library',
          },
          {
            key: 'timeAudit',
            title: lang === 'uz' ? 'Vaqt auditi' : 'Time Audit',
            sub: lang === 'uz' ? 'Kunlik vaqt taqsimoti' : 'Track daily hours',
            icon: Clock,
            asset: 'dashboard',
          },
          {
            key: 'goals',
            title: lang === 'uz' ? 'Maqsadlar' : 'Goals',
            sub: `${state.goals.length} ${lang === 'uz' ? 'ta maqsad' : 'goals'}`,
            icon: Target,
            asset: 'goals',
          },
        ];

        return (
          <div key={id} className="grid grid-cols-1 min-[390px]:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {portalItems.map((item) => {
              const Icon = item.icon;
              const assetMeta = VISUAL_ASSETS[item.asset];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onNavigate(item.key)}
                  className="group relative overflow-hidden min-h-[104px] rounded-[20px] p-4 glass-card glass-card-interactive flex flex-col justify-between text-left hover:-translate-y-[1px] transition-all cursor-pointer"
                >
                  {/* Subtle right-anchored architectural photo peek reusing existing bundled assets */}
                  <img
                    src={assetMeta.src}
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                    className="pointer-events-none select-none absolute inset-y-0 right-0 w-[56%] h-full object-cover opacity-[0.14] dark:opacity-[0.26] transition-opacity duration-200 group-hover:opacity-[0.22] dark:group-hover:opacity-[0.34]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[var(--lg-surface-base)] via-[var(--lg-surface-base)]/88 to-transparent"
                  />
                  <div className="relative z-10 w-full flex items-center justify-between gap-2">
                    <span className="w-8 h-8 rounded-[10px] bg-[var(--lg-accent-soft)] text-[var(--lg-accent-text)] flex items-center justify-center shrink-0">
                      <Icon className="w-[18px] h-[18px] stroke-[1.75]" aria-hidden="true" />
                    </span>
                    <ArrowUpRight
                      className="w-4 h-4 text-[var(--lg-text-secondary)] group-hover:text-[var(--lg-accent-text)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="relative z-10 min-w-0 pt-3">
                    <p className="text-[14px] sm:text-[15px] font-semibold tracking-[-0.01em] leading-snug text-[var(--lg-text)] line-clamp-2">{item.title}</p>
                    <p className="text-xs leading-snug text-[var(--lg-text-secondary)] mt-0.5 tabular-nums line-clamp-2">{item.sub}</p>
                  </div>
                </button>
              );
            })}
          </div>
        );
      }

      default:
        return null;
    }
  };

  // Preserve exact user-chosen widget order while forming the 12-col Bento split
  // whenever checklist is immediately followed by one or more right-rail widgets.
  const orderedSections = useMemo(() => {
    const visible = prefs.widgetOrder.filter((id) => !prefs.hiddenWidgets.includes(id));
    const blocks: React.ReactNode[] = [];
    let i = 0;

    while (i < visible.length) {
      const id = visible[i];
      if (id === 'checklist') {
        const railIds: DashboardWidgetId[] = [];
        let j = i + 1;
        while (j < visible.length && RIGHT_RAIL_WIDGETS.has(visible[j])) {
          const candidate = visible[j];
          if (candidate !== 'smartInsights' || smartInsights.length > 0) {
            railIds.push(candidate);
          }
          j += 1;
        }
        if (railIds.length > 0) {
          blocks.push(
            <div key="bento-workspace" className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
              <div className="lg:col-span-7 xl:col-span-8 min-w-0">
                {renderWidget('checklist')}
              </div>
              <div className="lg:col-span-5 xl:col-span-4 min-w-0 space-y-4">
                {railIds.map((rid) => renderWidget(rid, {inRail: true}))}
              </div>
            </div>,
          );
          i = j;
          continue;
        }
      }
      blocks.push(renderWidget(id));
      i += 1;
    }

    return blocks;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    prefs.widgetOrder,
    prefs.hiddenWidgets,
    prefs.visibleAreas,
    prefs.layout,
    dayProgress,
    streak,
    weeklyChart,
    weeklyAvg,
    filteredTasks,
    categoryFilter,
    priorityTab,
    hoveredBarIso,
    smartInsights,
    priorityOverview,
    areaMetrics,
    waterToday,
    selectedDate,
    lang,
    state,
  ]);

  const heroDesktopAside = (
    <div className="hidden sm:flex items-center gap-3 lg:gap-4 rounded-[22px] p-3.5 lg:p-4 bg-[#080B0A]/62 backdrop-blur-xl border border-white/[0.16] shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_18px_40px_-20px_rgba(0,0,0,0.65)]">
      <ProgressRing percent={dayProgress.percent} size={76} stroke={7} tone="onDark" />
      <div className="min-w-[84px] lg:min-w-[96px] space-y-1">
        <p className="text-[20px] font-semibold tracking-[-0.02em] leading-none tabular-nums text-[#F5F7F5]">
          <GlassAnimatedNumber value={dayProgress.tasksDone} />
          <span className="text-sm font-medium text-[#DCE5DF]/82">/{dayProgress.tasksTotal}</span>
        </p>
        <p className="text-xs text-[#DCE5DF]/88 tabular-nums">
          {remainingTasks > 0
            ? lang === 'uz'
              ? `${remainingTasks} ta qoldi`
              : `${remainingTasks} left`
            : lang === 'uz'
            ? 'Tugallandi'
            : 'All done'}
        </p>
        <p className="text-xs font-medium text-[#6EE7B7] tabular-nums inline-flex items-center gap-1 pt-0.5">
          <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{streak} {lang === 'uz' ? 'kunlik seriya' : 'day streak'}</span>
        </p>
      </div>
    </div>
  );

  return (
    <div className="os-page">
      {/* Tier 1: Quiet Command Editorial Hero */}
      <GlassVisualHero
        asset="dashboard"
        variant="command"
        lang={lang}
        compact={isCompact}
        eyebrow={formatDateReadable(selectedDate, lang)}
        title={selectedDate === today ? greeting : (lang === 'uz' ? 'Kunlik koʻrinish' : 'Daily View')}
        description={heroSubtitle}
        aside={heroDesktopAside}
        actions={
          <>
            <button
              type="button"
              onClick={openNew}
              className={`${primaryBtnCls} flex-1 sm:flex-none px-5 font-semibold`}
            >
              <Plus className="w-4 h-4" />
              <span>{lang === 'uz' ? 'Vazifa qoʻshish' : 'Add task'}</span>
            </button>
            <button
              type="button"
              onClick={() => setCustomizeOpen(true)}
              className="min-h-[44px] w-[44px] sm:w-auto sm:px-4 rounded-[14px] bg-[#080B0A]/44 hover:bg-[#080B0A]/58 backdrop-blur-md border border-white/[0.20] text-[#F5F7F5] text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              aria-label={lang === 'uz' ? 'Bosh sahifani moslashtirish' : 'Customize dashboard'}
            >
              <SlidersHorizontal className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{lang === 'uz' ? 'Moslash' : 'Customize'}</span>
            </button>
          </>
        }
      >
        {/* Mobile compact frosted completion summary inside hero */}
        <div className="flex sm:hidden items-center gap-3.5 rounded-[18px] px-3.5 py-2.5 bg-[#080B0A]/62 backdrop-blur-xl border border-white/[0.16]">
          <ProgressRing percent={dayProgress.percent} size={52} stroke={6} tone="onDark" />
          <div className="min-w-0 flex-1 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="text-base font-semibold tabular-nums text-[#F5F7F5] leading-tight">
                <GlassAnimatedNumber value={dayProgress.tasksDone} />
                <span className="text-xs font-medium text-[#DCE5DF]/82">/{dayProgress.tasksTotal}</span>
              </p>
              <p className="text-[11px] text-[#DCE5DF]/88 truncate">
                {remainingTasks > 0
                  ? lang === 'uz'
                    ? `${remainingTasks} ta qoldi`
                    : `${remainingTasks} left`
                  : lang === 'uz'
                  ? 'Hammasi bajarildi'
                  : 'All done'}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#6EE7B7] tabular-nums shrink-0">
              <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {streak}{lang === 'uz' ? 'k' : 'd'}
            </span>
          </div>
        </div>
      </GlassVisualHero>

      {/* Unified 1-Bar Horizontal Week Selector */}
      <div className="rounded-[18px] glass-surface-subtle p-1 sm:p-1.5 grid grid-cols-7 gap-0.5 sm:gap-1 -mt-1">
        {weekDates.map((iso) => {
          const dNum = Number(iso.slice(8, 10));
          const isSelected = iso === selectedDate;
          const isToday = iso === today;
          return (
            <button
              key={iso}
              type="button"
              onClick={() => setSelectedDate(iso)}
              aria-pressed={isSelected}
              className={`min-h-[46px] sm:min-h-[48px] rounded-[13px] flex flex-col items-center justify-center gap-0.5 transition-all duration-150 cursor-pointer active:scale-[0.97] ${
                isSelected
                  ? 'bg-[var(--lg-accent-hover)] dark:bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)] shadow-[0_6px_18px_-8px_var(--lg-accent)]'
                  : isToday
                  ? 'ring-1 ring-[var(--lg-accent-border)] bg-[var(--lg-accent-soft)]/50 text-[var(--lg-accent-text)] hover:bg-[var(--lg-accent-soft)]'
                  : 'text-[var(--lg-text)] hover:bg-[var(--lg-surface-hover)]'
              }`}
            >
              <span className={`text-[11px] font-medium ${isSelected ? 'opacity-95' : isToday ? 'text-[var(--lg-accent-text)]' : 'text-[var(--lg-text-secondary)]'}`}>
                {shortDayLabel(iso, lang)}
              </span>
              <span className="text-sm font-semibold tabular-nums leading-none">{dNum}</span>
            </button>
          );
        })}
      </div>

      {/* Sunday Review Banner */}
      {isSunday && !weeklyReviewDone && (
        <Card className="rounded-[20px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[var(--lg-accent-soft)] border-[var(--lg-accent-border)]">
          <div>
            <p className="text-sm font-semibold text-[var(--lg-text)]">
              {lang === 'uz' ? 'Yakshanba — haftalik tahlil vaqti' : 'Sunday — time for your weekly review'}
            </p>
            <p className="text-xs text-[var(--lg-text-secondary)] mt-0.5">
              {lang === 'uz' ? 'Haftadagi haqiqiy natijalarni tahlil qiling.' : 'Review this week’s actual progress.'}
            </p>
          </div>
          <button type="button" onClick={() => onNavigate('review')} className={`${primaryBtnCls} shrink-0`}>
            {lang === 'uz' ? 'Tahlilni ochish' : 'Open review'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </Card>
      )}

      {/* Customizable Widgets (with dynamic 12-col Bento pairing) */}
      {orderedSections}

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
                  className={`min-h-[40px] rounded-xl text-xs font-medium border cursor-pointer transition-colors ${
                    prefs.layout === m ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]' : 'border-[var(--lg-border)] text-[var(--lg-text)] hover:bg-[var(--lg-surface-subtle)]'
                  }`}
                >
                  {m === 'standard' ? (lang === 'uz' ? 'Standart' : 'Standard') : (lang === 'uz' ? 'Ixcham' : 'Compact')}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className={labelCls}>{lang === 'uz' ? 'Vidjetlar tartibi va koʻrinishi' : 'Widgets order & visibility'}</label>
            <ul className="divide-y divide-[var(--lg-border)] border border-[var(--lg-border)] rounded-2xl overflow-hidden">
              {prefs.widgetOrder.map((wid, idx) => {
                const hidden = prefs.hiddenWidgets.includes(wid);
                return (
                  <li key={wid} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    <span className={hidden ? 'line-through text-[var(--lg-text-muted)]' : 'text-[var(--lg-text)] font-medium'}>
                      {lang === 'uz' ? WIDGET_LABELS[wid].uz : WIDGET_LABELS[wid].en}
                    </span>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => moveWidget(wid, -1)} disabled={idx === 0} aria-label={lang === 'uz' ? `${WIDGET_LABELS[wid].uz} — yuqoriga koʻchirish` : `Move ${WIDGET_LABELS[wid].en} up`} className="p-1.5 text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)] disabled:opacity-30 cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => moveWidget(wid, 1)} disabled={idx === prefs.widgetOrder.length - 1} aria-label={lang === 'uz' ? `${WIDGET_LABELS[wid].uz} — pastga koʻchirish` : `Move ${WIDGET_LABELS[wid].en} down`} className="p-1.5 text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)] disabled:opacity-30 cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => toggleWidgetHidden(wid)} aria-label={hidden ? (lang === 'uz' ? `${WIDGET_LABELS[wid].uz} — koʻrsatish` : `Show ${WIDGET_LABELS[wid].en}`) : (lang === 'uz' ? `${WIDGET_LABELS[wid].uz} — yashirish` : `Hide ${WIDGET_LABELS[wid].en}`)} aria-pressed={!hidden} className="p-1.5 text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)] cursor-pointer">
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
                    className={`os-chip ${active ? 'os-chip-active' : ''}`}
                  >
                    {meta ? (lang === 'uz' ? meta.uz : meta.en) : areaId}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-between gap-2 pt-2 border-t border-[var(--lg-border)]">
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
