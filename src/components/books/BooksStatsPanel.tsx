import React, {useState} from 'react';
import {Bell, Clock, Flame, History, Target} from 'lucide-react';
import {AppDataState, ReadingGoals} from '../../types';
import {LibraryStatsSummary} from '../../lib/libraryUtils';
import {Card, inputCls, labelCls, primaryBtnCls} from '../ui';

interface BooksStatsPanelProps {
  state: AppDataState;
  stats: LibraryStatsSummary;
  onSaveGoals: (goals: ReadingGoals, syncReminders: boolean) => void;
}

export const BooksStatsPanel: React.FC<BooksStatsPanelProps> = ({
  state,
  stats,
  onSaveGoals,
}) => {
  const lang = state.settings.language;
  const g = state.readingGoals;

  const [dailyPages, setDailyPages] = useState(String(g.dailyPagesGoal || 20));
  const [dailyMinutes, setDailyMinutes] = useState(String(g.dailyMinutesGoal ?? 30));
  const [dailySessions, setDailySessions] = useState(String(g.dailySessionsGoal ?? 1));
  const [monthlyBooks, setMonthlyBooks] = useState(String(g.monthlyBooksGoal || 1));
  const [annualBooks, setAnnualBooks] = useState(String(g.annualBooksGoal || 12));
  const [readRemOn, setReadRemOn] = useState(Boolean(g.reminderEnabled));
  const [readRemTime, setReadRemTime] = useState(g.reminderTime || '21:00');
  const [listenRemOn, setListenRemOn] = useState(Boolean(g.listeningReminderEnabled));
  const [listenRemTime, setListenRemTime] = useState(g.listeningReminderTime || '08:00');
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveGoals(
      {
        annualBooksGoal: Math.max(1, Number(annualBooks) || 12),
        monthlyBooksGoal: Math.max(1, Number(monthlyBooks) || 1),
        dailyPagesGoal: Math.max(1, Number(dailyPages) || 20),
        dailyMinutesGoal: Math.max(5, Number(dailyMinutes) || 30),
        dailySessionsGoal: Math.max(1, Number(dailySessions) || 1),
        reminderEnabled: readRemOn,
        reminderTime: readRemTime,
        listeningReminderEnabled: listenRemOn,
        listeningReminderTime: listenRemTime,
      },
      true,
    );
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const maxWeekMin = Math.max(20, ...stats.dailyActivity7.map((d) => d.readMin + d.listenMin));
  const maxMonthPages = Math.max(20, ...stats.monthlyActivity6.map((m) => m.pages));

  const pageGoalPct = Math.min(100, Math.round((stats.todayPages / Math.max(1, g.dailyPagesGoal || 20)) * 100));
  const minGoalPct = Math.min(100, Math.round((stats.todayMinutes / Math.max(1, g.dailyMinutesGoal ?? 30)) * 100));

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Jami oʻqish vaqti' : 'Total reading'}
          </p>
          <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
            {(stats.totalReadingMin / 60).toFixed(1)} {lang === 'uz' ? 'soat' : 'h'}
          </p>
          <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
            {stats.totalPagesRead} {lang === 'uz' ? 'sahifa' : 'pages'}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Jami tinglash vaqti' : 'Total listening'}
          </p>
          <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
            {(stats.totalListeningMin / 60).toFixed(1)} {lang === 'uz' ? 'soat' : 'h'}
          </p>
          <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
            {state.library.listeningSessions.length} {lang === 'uz' ? 'sessiya' : 'sessions'}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Tugatilgan kitoblar' : 'Completed books'}
          </p>
          <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
            {stats.completedCount}
          </p>
          <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
            {lang === 'uz' ? 'Hozirgi maqsad:' : 'Annual goal:'} {g.annualBooksGoal}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-amber-500" />
            {lang === 'uz' ? 'Mutolaa seriyasi' : 'Reading streak'}
          </p>
          <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
            {stats.streakDays} {lang === 'uz' ? 'kun' : 'd'}
          </p>
          <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
            {lang === 'uz' ? `Oxirgi 7 kundan ${stats.weeklyDaysActive} kun` : `${stats.weeklyDaysActive}/7 active days`}
          </p>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {lang === 'uz' ? 'Haftalik faollik (oʻqish + tinglash, daq)' : 'Weekly Activity (read + listen, min)'}
            </h3>
            <span className="text-[11px] text-slate-400">
              {lang === 'uz' ? 'Yashil: Oʻqish · Koʻk: Audio' : 'Emerald: Read · Sky: Audio'}
            </span>
          </div>
          <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
            {stats.dailyActivity7.map((d) => {
              const rH = d.readMin > 0 ? Math.max(8, Math.round((d.readMin / maxWeekMin) * 100)) : 0;
              const lH = d.listenMin > 0 ? Math.max(8, Math.round((d.listenMin / maxWeekMin) * 100)) : 0;
              return (
                <div key={d.date} className="flex flex-col items-center gap-1 h-full justify-end">
                  <div className="w-full max-w-[30px] h-20 bg-slate-100 dark:bg-white/5 rounded-lg overflow-hidden flex flex-col justify-end">
                    {lH > 0 && <div className="w-full bg-emerald-500" style={{height: `${lH}%`}} title={`Audio: ${d.listenMin}m`} />}
                    {rH > 0 && <div className="w-full bg-emerald-500" style={{height: `${rH}%`}} title={`Read: ${d.readMin}m`} />}
                  </div>
                  <span className="text-[10px] text-slate-500 tabular-nums">{d.label}</span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-4 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'uz' ? 'Oylik mutolaa (sahifa)' : 'Monthly Reading (pages)'}
          </h3>
          <div className="grid grid-cols-6 gap-2 items-end h-28 pt-2">
            {stats.monthlyActivity6.map((m) => (
              <div key={m.ym} className="flex flex-col items-center gap-1 h-full justify-end">
                <div className="w-full max-w-[34px] h-20 bg-slate-100 dark:bg-white/5 rounded-lg overflow-hidden flex items-end">
                  <div
                    className="w-full bg-emerald-500 rounded-md"
                    style={{height: `${m.pages > 0 ? Math.max(10, Math.round((m.pages / maxMonthPages) * 100)) : 3}%`}}
                    title={`${m.ym}: ${m.pages} pages`}
                  />
                </div>
                <span className="text-[10px] text-slate-500 tabular-nums">{m.label}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Daily Reading Goals & Reminders */}
      <Card className="p-4 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-500" />
              {lang === 'uz' ? 'Kunlik maqsadlar va yumshoq eslatmalar' : 'Daily Goals & Gentle Reminders'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'uz'
                ? 'Bir kun oʻtkazib yuborsangiz hech qanday jarima yoʻq — oʻzingizga qulay surʼatda davom eting.'
                : 'No penalty for missing a day — keep a calm, sustainable reading rhythm.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="space-y-1">
            <div className="flex justify-between tabular-nums">
              <span className="text-slate-500">{lang === 'uz' ? 'Bugungi sahifalar' : "Today's pages"}</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {stats.todayPages} / {g.dailyPagesGoal || 20}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
              <div className="h-full bg-emerald-500 transition-all" style={{width: `${pageGoalPct}%`}} />
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex justify-between tabular-nums">
              <span className="text-slate-500">{lang === 'uz' ? 'Bugungi vaqt (oʻqish + audio)' : "Today's time"}</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {stats.todayMinutes} / {g.dailyMinutesGoal ?? 30} {lang === 'uz' ? 'daq' : 'min'}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
              <div className="h-full bg-emerald-500 transition-all" style={{width: `${minGoalPct}%`}} />
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-3 pt-2 border-t border-slate-200/70 dark:border-white/10">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kunlik bet' : 'Pages/day'}</label>
              <input type="number" min={1} className={inputCls} value={dailyPages} onChange={(e) => setDailyPages(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kunlik daq' : 'Min/day'}</label>
              <input type="number" min={5} className={inputCls} value={dailyMinutes} onChange={(e) => setDailyMinutes(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Sessiya/kun' : 'Sessions/day'}</label>
              <input type="number" min={1} className={inputCls} value={dailySessions} onChange={(e) => setDailySessions(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Oylik kitob' : 'Books/mo'}</label>
              <input type="number" min={1} className={inputCls} value={monthlyBooks} onChange={(e) => setMonthlyBooks(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Yillik kitob' : 'Books/yr'}</label>
              <input type="number" min={1} className={inputCls} value={annualBooks} onChange={(e) => setAnnualBooks(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 text-xs">
              <span className="flex items-center gap-2">
                <Bell className="w-3.5 h-3.5 text-emerald-500" />
                {lang === 'uz' ? 'Mutolaa eslatmasi' : 'Reading reminder'}
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  value={readRemTime}
                  onChange={(e) => setReadRemTime(e.target.value)}
                  className="bg-transparent text-xs border border-slate-200 dark:border-white/15 rounded-lg px-2 py-1"
                />
                <input type="checkbox" checked={readRemOn} onChange={(e) => setReadRemOn(e.target.checked)} className="rounded" />
              </div>
            </label>
            <label className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 text-xs">
              <span className="flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-emerald-500" />
                {lang === 'uz' ? 'Tinglash eslatmasi' : 'Listening reminder'}
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  value={listenRemTime}
                  onChange={(e) => setListenRemTime(e.target.value)}
                  className="bg-transparent text-xs border border-slate-200 dark:border-white/15 rounded-lg px-2 py-1"
                />
                <input type="checkbox" checked={listenRemOn} onChange={(e) => setListenRemOn(e.target.checked)} className="rounded" />
              </div>
            </label>
          </div>

          <div className="flex items-center gap-3">
            <button type="submit" className={primaryBtnCls}>
              {lang === 'uz' ? 'Maqsadlarni saqlash' : 'Save Goals'}
            </button>
            {savedNotice && (
              <span className="text-xs text-emerald-600 dark:text-emerald-400">
                {lang === 'uz' ? 'Saqlandi va eslatmalar yangilandi.' : 'Saved & reminders updated.'}
              </span>
            )}
          </div>
        </form>
      </Card>

      {/* Preserved Reading History (including removed books) */}
      {state.library.archivedBookHistory.length > 0 && (
        <Card className="p-4 space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <History className="w-4 h-4 text-slate-400" />
            {lang === 'uz' ? 'Arxivlangan mutolaa tarixi' : 'Preserved Reading History'}
          </h3>
          <ul className="divide-y divide-slate-200/60 dark:divide-white/10 text-xs">
            {state.library.archivedBookHistory.map((h) => (
              <li key={h.bookId} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-slate-800 dark:text-slate-200 truncate">{h.title}</p>
                  <p className="text-[11px] text-slate-500">
                    {h.author || '—'} · {h.pagesRead}/{h.totalPages} {lang === 'uz' ? 'bet' : 'p'} · {h.removedAt.slice(0, 10)}
                  </p>
                </div>
                <span className="text-[11px] text-slate-400 shrink-0">{h.status}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
};
