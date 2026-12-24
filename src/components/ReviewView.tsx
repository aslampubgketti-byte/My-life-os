import React, {useMemo, useState} from 'react';
import {Save, Trash2} from 'lucide-react';
import {AppDataState, WeeklyReviewReport} from '../types';
import {formatUZS, genId, getISOWeekKey, getWeekDates, isHabitScheduledOnDate, todayISO} from '../lib/utils';
import {Card, EmptyState, inputCls, labelCls, primaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

export const ReviewView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const today = todayISO();
  const [periodType, setPeriodType] = useState<'weekly' | 'monthly' | 'yearly'>('weekly');

  const [wentWell, setWentWell] = useState('');
  const [notCompleted, setNotCompleted] = useState('');
  const [consistentHabits, setConsistentHabits] = useState('');
  const [needsAttention, setNeedsAttention] = useState('');
  const [nextPriorities, setNextPriorities] = useState('');
  const [nextGoals, setNextGoals] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const range = useMemo(() => {
    if (periodType === 'weekly') {
      const days = getWeekDates(today, state.settings.weekStartDay);
      return {start: days[0], end: days[6], key: getISOWeekKey(today), days};
    }
    if (periodType === 'monthly') {
      const ym = today.slice(0, 7);
      return {start: `${ym}-01`, end: `${ym}-31`, key: ym, days: [] as string[]};
    }
    const y = today.slice(0, 4);
    return {start: `${y}-01-01`, end: `${y}-12-31`, key: y, days: [] as string[]};
  }, [periodType, today, state.settings.weekStartDay]);

  const inRange = (iso: string) => iso >= range.start && iso <= range.end;

  const metrics = useMemo(() => {
    const tasks = state.tasks.filter((t) => inRange(t.date));
    const tasksDone = tasks.filter((t) => t.completed).length;
    const workouts = state.workoutLogs.filter((w) => inRange(w.date) && w.completed).length;
    const focusMinutes = state.focusSessions.filter((f) => inRange(f.date)).reduce((s, f) => s + f.completedMin, 0);
    const engMin = state.englishPractice.filter((l) => inRange(l.date)).reduce((s, l) => s + l.minutes, 0);
    const arMin = state.arabicLogs.filter((l) => inRange(l.date)).reduce((s, l) => s + l.minutes, 0);
    const studyMin = state.studySessions.filter((l) => inRange(l.date)).reduce((s, l) => s + l.minutes, 0);
    const studySessionsCount =
      state.englishPractice.filter((l) => inRange(l.date)).length +
      state.arabicLogs.filter((l) => inRange(l.date)).length +
      state.studySessions.filter((l) => inRange(l.date)).length;

    const tx = state.transactions.filter((x) => inRange(x.date));
    const income = tx.filter((x) => x.type === 'income').reduce((s, x) => s + x.amount, 0);
    const expense = tx.filter((x) => x.type === 'expense').reduce((s, x) => s + x.amount, 0);
    const saving = tx.filter((x) => x.type === 'saving').reduce((s, x) => s + x.amount, 0);

    // Habit consistency in period (actual days checked vs scheduled)
    let sched = 0;
    let hits = 0;
    const checkDates =
      periodType === 'weekly'
        ? range.days
        : Array.from(
            new Set(
              state.habits.flatMap((h) => h.completedDates.filter((d) => inRange(d))),
            ),
          );
    const habitRates = state.habits.map((h) => {
      let hs = 0;
      let hh = 0;
      for (const d of checkDates) {
        if (!isHabitScheduledOnDate(h, d)) continue;
        hs++;
        sched++;
        if (h.completedDates.includes(d)) {
          hh++;
          hits++;
        }
      }
      return {title: h.title, rate: hs > 0 ? Math.round((hh / hs) * 100) : 0};
    });

    const habitRate = sched > 0 ? Math.round((hits / sched) * 100) : 0;
    const topHabits = habitRates.filter((h) => h.rate >= 70).map((h) => h.title);

    return {
      tasksTotal: tasks.length,
      tasksDone,
      tasksIncomplete: tasks.length - tasksDone,
      habitRate,
      topHabits,
      studyMinutes: engMin + arMin + studyMin,
      studySessionsCount,
      focusMinutes,
      workouts,
      income,
      expense,
      saving,
    };
  }, [state, range, periodType]);

  const goalProgress = useMemo(() => {
    const totalMs = state.goals.reduce((s, g) => s + g.milestones.length, 0);
    const doneMs = state.goals.reduce((s, g) => s + g.milestones.filter((m) => m.completed).length, 0);
    return {doneMs, totalMs};
  }, [state.goals]);

  const saveReport = (e: React.FormEvent) => {
    e.preventDefault();
    const report: WeeklyReviewReport = {
      id: genId('rev'),
      periodType,
      periodKey: range.key,
      startDate: range.start,
      endDate: range.end,
      wentWell: wentWell.trim(),
      notCompleted: notCompleted.trim(),
      consistentHabits: consistentHabits.trim() || metrics.topHabits.join(', '),
      needsAttention: needsAttention.trim(),
      nextPriorities: nextPriorities.trim(),
      nextGoals: nextGoals.trim(),
      snapshot: {
        tasksTotal: metrics.tasksTotal,
        tasksDone: metrics.tasksDone,
        habitRate: metrics.habitRate,
        studyMinutes: metrics.studyMinutes,
        focusMinutes: metrics.focusMinutes,
        workouts: metrics.workouts,
        income: metrics.income,
        expense: metrics.expense,
        saving: metrics.saving,
      },
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({
      ...prev,
      weeklyReviews: [report, ...prev.weeklyReviews.filter((r) => !(r.periodType === periodType && r.periodKey === range.key))],
    }));
    setSavedNotice(lang === 'uz' ? 'Hisobot saqlandi!' : 'Report saved!');
    window.setTimeout(() => setSavedNotice(''), 2500);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Haqiqiy maʼlumotlardan tuzilgan tahlil va tarix' : 'Real saved data snapshots & reflection'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
            {lang === 'uz' ? 'Haftalik, Oylik va Yillik tahlil' : 'Periodic Reviews'}
          </h1>
        </div>
        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-white/5 self-start">
          {(
            [
              {id: 'weekly', uz: 'Haftalik', en: 'Weekly'},
              {id: 'monthly', uz: 'Oylik', en: 'Monthly'},
              {id: 'yearly', uz: 'Yillik', en: 'Yearly'},
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriodType(p.id)}
              className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium cursor-pointer ${
                periodType === p.id ? 'bg-white dark:bg-[#161B22] text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {lang === 'uz' ? p.uz : p.en}
            </button>
          ))}
        </div>
      </div>

      {/* Real Data Snapshot */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'uz' ? 'Vazifalar' : 'Tasks'}</p>
          <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {metrics.tasksDone}/{metrics.tasksTotal}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
            {lang === 'uz' ? 'Qolgan:' : 'Open:'} {metrics.tasksIncomplete}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'uz' ? 'Odat barqarorligi' : 'Habit consistency'}</p>
          <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">{metrics.habitRate}%</p>
          <p className="text-[11px] text-slate-500 truncate mt-0.5">{metrics.topHabits.slice(0, 2).join(', ') || '—'}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'uz' ? 'Oʻqish / Fokus' : 'Study / Focus'}</p>
          <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {metrics.studyMinutes} / {metrics.focusMinutes} daq
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
            {metrics.studySessionsCount} {lang === 'uz' ? 'sessiya' : 'sessions'}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'uz' ? 'Mashgʻulot / Maqsad' : 'Workouts / Goals'}</p>
          <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {metrics.workouts} · {goalProgress.doneMs}/{goalProgress.totalMs}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">{formatUZS(metrics.income - metrics.expense)}</p>
        </Card>
      </div>

      {/* 5-Question Analysis Form */}
      <Card className="p-5">
        <form onSubmit={saveReport} className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {range.key} — {lang === 'uz' ? 'Tahlil hisoboti' : 'Review Report'}
            </h2>
            {savedNotice && <span className="text-xs font-medium text-[#14532D] dark:text-emerald-400">{savedNotice}</span>}
          </div>
          <div><label className={labelCls}>1. {lang === 'uz' ? 'Bu davrda nimalar yaxshi oʻtdi?' : 'What went well this period?'}</label><textarea className={`${inputCls} min-h-[68px]`} value={wentWell} onChange={(e) => setWentWell(e.target.value)} /></div>
          <div><label className={labelCls}>2. {lang === 'uz' ? 'Nimalar bajarilmay qoldi?' : 'What was not completed?'}</label><textarea className={`${inputCls} min-h-[68px]`} value={notCompleted} onChange={(e) => setNotCompleted(e.target.value)} /></div>
          <div><label className={labelCls}>3. {lang === 'uz' ? 'Qaysi odatlar barqaror boʻldi?' : 'Which habits were consistent?'}</label><input className={inputCls} value={consistentHabits} onChange={(e) => setConsistentHabits(e.target.value)} placeholder={metrics.topHabits.join(', ')} /></div>
          <div><label className={labelCls}>4. {lang === 'uz' ? 'Qaysi sohalarga eʼtibor kerak?' : 'Which areas need attention?'}</label><textarea className={`${inputCls} min-h-[68px]`} value={needsAttention} onChange={(e) => setNeedsAttention(e.target.value)} /></div>
          <div><label className={labelCls}>5. {lang === 'uz' ? 'Keyingi davr ustuvorliklari' : 'Priorities for next period'}</label><textarea className={`${inputCls} min-h-[68px]`} value={nextPriorities} onChange={(e) => setNextPriorities(e.target.value)} /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Keyingi hafta/oy maqsadlari' : 'Editable next goals'}</label><textarea className={`${inputCls} min-h-[68px]`} value={nextGoals} onChange={(e) => setNextGoals(e.target.value)} /></div>
          <div className="flex justify-end">
            <button type="submit" className={primaryBtnCls}>
              <Save className="w-4 h-4" />
              {lang === 'uz' ? 'Hisobotni saqlash' : 'Save report'}
            </button>
          </div>
        </form>
      </Card>

      {/* Historical Reports */}
      <Card className="p-5 space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {lang === 'uz' ? 'Oldingi hisobotlar tarixi' : 'Historical Reports'}
        </h2>
        {state.weeklyReviews.length === 0 ? (
          <EmptyState title={lang === 'uz' ? 'Saqlangan hisobotlar yoʻq' : 'No saved reports yet'} />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-[#262C36]">
            {state.weeklyReviews.map((r) => (
              <div key={r.id} className="py-3.5 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {r.periodKey} · {r.periodType}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {r.snapshot.tasksDone}/{r.snapshot.tasksTotal} tasks · {r.snapshot.habitRate}% habits · {r.snapshot.studyMinutes}m study · {r.snapshot.workouts} workouts
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdate((prev) => ({...prev, weeklyReviews: prev.weeklyReviews.filter((x) => x.id !== r.id)}))}
                    className="p-1.5 text-slate-400 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                {r.wentWell && <p className="text-xs text-slate-700 dark:text-slate-300"><span className="font-medium">+:</span> {r.wentWell}</p>}
                {r.nextPriorities && <p className="text-xs text-slate-700 dark:text-slate-300"><span className="font-medium">→:</span> {r.nextPriorities}</p>}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
