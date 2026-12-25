import React, {useMemo, useState} from 'react';
import {AppDataState, TaskCategory} from '../types';
import {
  computeDailyProgress,
  computeHabitRate30,
  computeOverallStreak,
  dateOffsetISO,
  formatUZS,
  getWeekDates,
  shortDayLabel,
  todayISO,
} from '../lib/utils';
import {taskCategoryLabels} from '../lib/i18n';
import {Card, ProgressRing} from './ui';

interface Props {
  state: AppDataState;
}

export const StatsView: React.FC<Props> = ({state}) => {
  const lang = state.settings.language;
  const today = todayISO();
  const [scope, setScope] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('weekly');

  const datesInScope = useMemo(() => {
    if (scope === 'daily') return [today];
    if (scope === 'weekly') return getWeekDates(today, state.settings.weekStartDay);
    if (scope === 'monthly') {
      return Array.from({length: 30}, (_, i) => dateOffsetISO(i - 29, today));
    }
    return Array.from({length: 365}, (_, i) => dateOffsetISO(i - 364, today));
  }, [scope, today, state.settings.weekStartDay]);

  const scopeSet = useMemo(() => new Set(datesInScope), [datesInScope]);

  const summary = useMemo(() => {
    const tasks = state.tasks.filter((t) => scopeSet.has(t.date));
    const tasksDone = tasks.filter((t) => t.completed).length;
    const tasksTotal = tasks.length;
    const workouts = state.workoutLogs.filter((w) => scopeSet.has(w.date) && w.completed).length;
    const focusMin = state.focusSessions.filter((f) => scopeSet.has(f.date)).reduce((s, f) => s + f.completedMin, 0);
    const engMin = state.englishPractice.filter((l) => scopeSet.has(l.date)).reduce((s, l) => s + l.minutes, 0);
    const arMin = state.arabicLogs.filter((l) => scopeSet.has(l.date)).reduce((s, l) => s + l.minutes, 0);
    const genMin = state.studySessions.filter((l) => scopeSet.has(l.date)).reduce((s, l) => s + l.minutes, 0);
    const income = state.transactions.filter((x) => scopeSet.has(x.date) && x.type === 'income').reduce((s, x) => s + x.amount, 0);
    const expense = state.transactions.filter((x) => scopeSet.has(x.date) && x.type === 'expense').reduce((s, x) => s + x.amount, 0);
    const saving = state.transactions.filter((x) => scopeSet.has(x.date) && x.type === 'saving').reduce((s, x) => s + x.amount, 0);

    // Best category & missed tasks
    const catMap = new Map<TaskCategory, {done: number; total: number}>();
    const missedTitleMap = new Map<string, number>();
    for (const tk of tasks) {
      const c = catMap.get(tk.category) ?? {done: 0, total: 0};
      c.total++;
      if (tk.completed) c.done++;
      else missedTitleMap.set(tk.title, (missedTitleMap.get(tk.title) ?? 0) + 1);
      catMap.set(tk.category, c);
    }
    const catStats = Array.from(catMap.entries())
      .map(([cat, v]) => ({cat, done: v.done, total: v.total, pct: Math.round((v.done / v.total) * 100)}))
      .sort((a, b) => b.pct - a.pct);
    const missedTop = Array.from(missedTitleMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 4);

    return {
      tasksDone,
      tasksTotal,
      taskPct: tasksTotal > 0 ? Math.round((tasksDone / tasksTotal) * 100) : 0,
      workouts,
      focusMin,
      engMin,
      arMin,
      genMin,
      learningMin: engMin + arMin + genMin,
      income,
      expense,
      saving,
      catStats,
      missedTop,
    };
  }, [state, scopeSet]);

  const habitAvg30 = useMemo(() => {
    if (!state.habits.length) return 0;
    return Math.round(state.habits.reduce((s, h) => s + computeHabitRate30(h), 0) / state.habits.length);
  }, [state.habits]);

  const streak = useMemo(() => computeOverallStreak(state), [state]);

  // Line chart series (last 14 days)
  const lineSeries = useMemo(
    () =>
      Array.from({length: 14}, (_, i) => {
        const iso = dateOffsetISO(i - 13, today);
        return {iso, pct: computeDailyProgress(state, iso).percent};
      }),
    [state, today],
  );

  // Calendar Heatmap (last 35 days)
  const heatmapDays = useMemo(
    () =>
      Array.from({length: 35}, (_, i) => {
        const iso = dateOffsetISO(i - 34, today);
        const pct = computeDailyProgress(state, iso).percent;
        return {iso, pct};
      }),
    [state, today],
  );

  const svgPoints = lineSeries
    .map((pt, idx) => {
      const x = (idx / Math.max(1, lineSeries.length - 1)) * 280 + 10;
      const y = 78 - (pt.pct / 100) * 66;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Faqat shaxsiy oʻsish · Boshqalar bilan taqqoslashsiz' : 'Real saved data · No comparisons with others'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
            {lang === 'uz' ? 'Kengaytirilgan statistika' : 'Advanced Analytics'}
          </h1>
        </div>
        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-white/5 self-start overflow-x-auto">
          {(
            [
              {id: 'daily', uz: 'Kun', en: 'Day'},
              {id: 'weekly', uz: 'Hafta', en: 'Week'},
              {id: 'monthly', uz: 'Oy', en: 'Month'},
              {id: 'yearly', uz: 'Yil', en: 'Year'},
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setScope(opt.id)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
                scope === opt.id ? 'glass-surface text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {lang === 'uz' ? opt.uz : opt.en}
            </button>
          ))}
        </div>
      </div>

      {/* Progress Circles Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4 flex items-center gap-3.5">
          <ProgressRing percent={summary.taskPct} size={58} stroke={6} />
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'uz' ? 'Vazifalar' : 'Tasks'}</p>
            <p className="text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">{summary.tasksDone}/{summary.tasksTotal}</p>
          </div>
        </Card>
        <Card className="p-4 flex items-center gap-3.5">
          <ProgressRing percent={habitAvg30} size={58} stroke={6} />
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'uz' ? 'Odat (30k)' : 'Habits (30d)'}</p>
            <p className="text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">{streak} {lang === 'uz' ? 'kun' : 'd'}</p>
          </div>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'uz' ? 'Oʻqish / Fokus' : 'Study / Focus'}</p>
          <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {summary.learningMin}m · {summary.focusMin}m
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'uz' ? 'Mashgʻulotlar' : 'Workouts'}</p>
          <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">{summary.workouts}</p>
        </Card>
      </div>

      {/* Line Chart + Calendar Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? '14 kunlik trend (Chiziqli grafik)' : '14-Day Completion Trend'}
          </h2>
          <svg viewBox="0 0 300 96" className="w-full h-32" role="img" aria-label="14 day line chart">
            <line x1="10" y1="78" x2="290" y2="78" className="stroke-slate-200 dark:stroke-slate-800" strokeWidth="1" />
            <polyline
              fill="none"
              className="stroke-[var(--lg-accent)]"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={svgPoints}
            />
            {lineSeries.map((pt, idx) => {
              const x = (idx / Math.max(1, lineSeries.length - 1)) * 280 + 10;
              const y = 78 - (pt.pct / 100) * 66;
              return (
                <circle
                  key={pt.iso}
                  cx={x}
                  cy={y}
                  r={pt.iso === today ? 4 : 2.5}
                  className="fill-[#159B73] dark:fill-[#36C99A] dark:fill-emerald-400"
                />
              );
            })}
          </svg>
          <div className="flex justify-between text-[10px] text-slate-400 tabular-nums">
            <span>{lineSeries[0]?.iso.slice(5)}</span>
            <span>{shortDayLabel(today, lang)} · {today.slice(5)}</span>
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Faollik xaritasi (35 kun)' : 'Activity Heatmap (35 days)'}
          </h2>
          <div className="grid grid-cols-7 gap-1.5">
            {heatmapDays.map((d) => {
              const tone =
                d.pct === 0
                  ? 'bg-slate-100 dark:bg-white/5'
                  : d.pct < 40
                  ? 'bg-emerald-200 dark:bg-emerald-900/60'
                  : d.pct < 75
                  ? 'bg-emerald-500/70 dark:bg-emerald-600/80'
                  : 'bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-400';
              return (
                <div
                  key={d.iso}
                  title={`${d.iso}: ${d.pct}%`}
                  className={`aspect-square rounded-lg ${tone}`}
                />
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Och rang = pastroq, toʻq yashil = yuqori bajarilish.' : 'Darker green indicates higher daily completion.'}
          </p>
        </Card>
      </div>

      {/* Category Breakdown + Missed + Finance */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Eng yaxshi kategoriyalar' : 'Best Categories'}
          </h2>
          {summary.catStats.length === 0 ? (
            <p className="text-xs text-slate-500">—</p>
          ) : (
            <div className="space-y-2">
              {summary.catStats.map((c) => (
                <div key={c.cat} className="space-y-1 text-xs">
                  <div className="flex justify-between tabular-nums">
                    <span className="text-slate-700 dark:text-slate-300">{taskCategoryLabels[lang][c.cat]}</span>
                    <span className="font-medium text-slate-900 dark:text-slate-100">{c.pct}% ({c.done}/{c.total})</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/5 overflow-hidden">
                    <div className="h-full rounded-full bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-500" style={{width: `${c.pct}%`}} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Eng koʻp qoldirilgan vazifalar' : 'Frequently Missed Tasks'}
          </h2>
          {summary.missedTop.length === 0 ? (
            <p className="text-xs text-slate-500">{lang === 'uz' ? 'Qoldirilgan vazifalar yoʻq.' : 'None missed in this period.'}</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {summary.missedTop.map(([title, cnt]) => (
                <li key={title} className="flex justify-between gap-2">
                  <span className="truncate text-slate-700 dark:text-slate-300">{title}</span>
                  <span className="tabular-nums text-slate-500 shrink-0">{cnt}×</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5 space-y-2.5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Moliya xulosasi (UZS)' : 'Finance Summary (UZS)'}
          </h2>
          <div className="space-y-1.5 text-xs tabular-nums">
            <div className="flex justify-between"><span className="text-slate-500">{lang === 'uz' ? 'Daromad' : 'Income'}</span><span className="font-semibold text-[var(--lg-accent)]">{formatUZS(summary.income)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">{lang === 'uz' ? 'Xarajat' : 'Expense'}</span><span className="font-semibold">{formatUZS(summary.expense)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">{lang === 'uz' ? 'Jamgʻarma' : 'Saving'}</span><span className="font-semibold">{formatUZS(summary.saving)}</span></div>
          </div>
        </Card>
      </div>

      {/* Extended Modules Summary */}
      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {lang === 'uz' ? 'Qoʻshimcha modullar koʻrsatkichlari' : 'Advanced Modules Summary'}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03]">
            <p className="text-slate-500">{lang === 'uz' ? 'Ikkinchi miya' : 'Second Brain'}</p>
            <p className="text-base font-bold tabular-nums mt-0.5">{state.brainNotes.length}</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03]">
            <p className="text-slate-500">{lang === 'uz' ? 'Kitoblar (tug.)' : 'Books done'}</p>
            <p className="text-base font-bold tabular-nums mt-0.5">
              {state.books.filter((b) => b.status === 'completed' || (b.totalPages > 0 && b.pagesRead >= b.totalPages)).length}/{state.books.length}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03]">
            <p className="text-slate-500">{lang === 'uz' ? 'Koʻnikma bosqich' : 'Skill stages'}</p>
            <p className="text-base font-bold tabular-nums mt-0.5">
              {state.skills.reduce((s, sk) => s + sk.stages.filter((st) => st.completed).length, 0)}/
              {state.skills.reduce((s, sk) => s + sk.stages.length, 0)}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03]">
            <p className="text-slate-500">{lang === 'uz' ? 'Loyihalar' : 'Projects'}</p>
            <p className="text-base font-bold tabular-nums mt-0.5">
              {state.projects.filter((p) => p.status === 'completed').length}/{state.projects.length}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03]">
            <p className="text-slate-500">{lang === 'uz' ? 'Vaqt auditi' : 'Time tracked'}</p>
            <p className="text-base font-bold tabular-nums mt-0.5">
              {(state.timeRecords.filter((r) => scopeSet.has(r.date)).reduce((s, r) => s + r.durationMin, 0) / 60).toFixed(1)}h
            </p>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03]">
            <p className="text-slate-500">{lang === 'uz' ? 'Qarorlar' : 'Decisions'}</p>
            <p className="text-base font-bold tabular-nums mt-0.5">{state.decisions.length}</p>
          </div>
        </div>
      </Card>

      {/* Transparent Methodology */}
      <div className="p-4 rounded-2xl bg-slate-100/80 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.09] text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
        <span className="font-semibold text-slate-800 dark:text-slate-200">
          {lang === 'uz' ? 'Foizlar qanday hisoblanadi: ' : 'How percentages are calculated: '}
        </span>
        {lang === 'uz'
          ? 'Kunlik foiz = (bajarilgan vazifalar + bajarilgan odatlar) / (shu kundagi jami vazifalar + rejalashtirilgan odatlar) × 100. Odat barqarorligi = oxirgi 30 kundagi bajarilgan kunlar / rejalashtirilgan kunlar × 100. Hech qanday sunʼiy ball ishlatilmaydi.'
          : 'Daily % = (completed tasks + completed habits) / (total scheduled tasks + scheduled habits) × 100. Habit consistency = completed days / scheduled days over the last 30 days × 100. No arbitrary scores are invented.'}
      </div>
    </div>
  );
};
