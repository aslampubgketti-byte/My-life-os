import React, {useMemo, useState} from 'react';
import {Bell, Pencil, Plus, RotateCcw, Trash2, Undo2} from 'lucide-react';
import {AppDataState, QazaLogEntry, QazaPrayerKey} from '../types';
import {QAZA_PRAYERS, computeQazaSummary} from '../lib/safeModeEngine';
import {dateOffsetISO, genId, getWeekDates, shortDayLabel, todayISO} from '../lib/utils';
import {copy} from '../lib/i18n';
import {
  Card,
  ConfirmDialog,
  EmptyState,
  ProgressRing,
  Sheet,
  inputCls,
  labelCls,
  primaryBtnCls,
  secondaryBtnCls,
} from './ui';
import {GlassVisualHero} from './visuals';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

export const QazaTrackerView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const today = todayISO();
  const thisMonth = today.slice(0, 7);
  const weekDates = useMemo(() => getWeekDates(today, state.settings.weekStartDay), [today, state.settings.weekStartDay]);

  const summary = useMemo(() => computeQazaSummary(state.qaza), [state.qaza]);

  const [estimatesOpen, setEstimatesOpen] = useState(false);
  const [draftEstimates, setDraftEstimates] = useState<Record<QazaPrayerKey, number>>(state.qaza.initialEstimates);

  const [logSheetOpen, setLogSheetOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<QazaLogEntry | null>(null);
  const [logPrayer, setLogPrayer] = useState<QazaPrayerKey>('bomdod');
  const [logCount, setLogCount] = useState('1');
  const [logDate, setLogDate] = useState(today);
  const [logNotes, setLogNotes] = useState('');

  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [notice, setNotice] = useState('');

  const todayTotal = useMemo(
    () => state.qaza.logs.filter((l) => l.date === today).reduce((s, l) => s + l.count, 0),
    [state.qaza.logs, today],
  );
  const weekTotal = useMemo(
    () => state.qaza.logs.filter((l) => weekDates.includes(l.date)).reduce((s, l) => s + l.count, 0),
    [state.qaza.logs, weekDates],
  );
  const monthTotal = useMemo(
    () => state.qaza.logs.filter((l) => l.date.startsWith(thisMonth)).reduce((s, l) => s + l.count, 0),
    [state.qaza.logs, thisMonth],
  );

  const last7Days = useMemo(() => {
    return Array.from({length: 7}, (_, i) => {
      const iso = dateOffsetISO(i - 6, today);
      const count = state.qaza.logs.filter((l) => l.date === iso).reduce((s, l) => s + l.count, 0);
      return {iso, label: shortDayLabel(iso, lang), count};
    });
  }, [state.qaza.logs, today, lang]);
  const maxDayCount = Math.max(1, ...last7Days.map((d) => d.count));

  const sortedLogs = useMemo(
    () => [...state.qaza.logs].sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt)),
    [state.qaza.logs],
  );

  const prayerName = (key: QazaPrayerKey) => {
    const p = QAZA_PRAYERS.find((x) => x.key === key);
    return p ? (lang === 'uz' ? p.uz : p.en) : key;
  };

  const quickAdd = (prayer: QazaPrayerKey, count: number) => {
    const entry: QazaLogEntry = {
      id: genId('qaza'),
      prayer,
      count,
      date: today,
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({
      ...prev,
      qaza: {...prev.qaza, logs: [entry, ...prev.qaza.logs]},
    }));
    setNotice(
      lang === 'uz'
        ? `${prayerName(prayer)}: +${count} qazo bajarilgani qayd etildi.`
        : `${prayerName(prayer)}: logged +${count}.`,
    );
    window.setTimeout(() => setNotice(''), 2500);
  };

  const undoLast = () => {
    if (sortedLogs.length === 0) return;
    const latest = sortedLogs[0];
    onUpdate((prev) => ({
      ...prev,
      qaza: {...prev.qaza, logs: prev.qaza.logs.filter((l) => l.id !== latest.id)},
    }));
    setNotice(
      lang === 'uz'
        ? `Oxirgi yozuv bekor qilindi (${prayerName(latest.prayer)} · ${latest.count}).`
        : `Undid last log (${prayerName(latest.prayer)} · ${latest.count}).`,
    );
    window.setTimeout(() => setNotice(''), 2500);
  };

  const openLogNew = (prayer: QazaPrayerKey = 'bomdod') => {
    setEditingLog(null);
    setLogPrayer(prayer);
    setLogCount('1');
    setLogDate(today);
    setLogNotes('');
    setLogSheetOpen(true);
  };

  const openLogEdit = (entry: QazaLogEntry) => {
    setEditingLog(entry);
    setLogPrayer(entry.prayer);
    setLogCount(String(entry.count));
    setLogDate(entry.date);
    setLogNotes(entry.notes ?? '');
    setLogSheetOpen(true);
  };

  const saveLog = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Math.max(1, Math.floor(Number(logCount) || 0));
    onUpdate((prev) => {
      if (editingLog) {
        return {
          ...prev,
          qaza: {
            ...prev.qaza,
            logs: prev.qaza.logs.map((l) =>
              l.id === editingLog.id
                ? {...l, prayer: logPrayer, count: parsed, date: logDate, notes: logNotes.trim() || undefined}
                : l,
            ),
          },
        };
      }
      const next: QazaLogEntry = {
        id: genId('qaza'),
        prayer: logPrayer,
        count: parsed,
        date: logDate,
        notes: logNotes.trim() || undefined,
        createdAt: new Date().toISOString(),
      };
      return {...prev, qaza: {...prev.qaza, logs: [next, ...prev.qaza.logs]}};
    });
    setLogSheetOpen(false);
  };

  const saveEstimates = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdate((prev) => ({
      ...prev,
      qaza: {
        ...prev.qaza,
        initialEstimates: {
          bomdod: Math.max(0, Math.floor(Number(draftEstimates.bomdod) || 0)),
          peshin: Math.max(0, Math.floor(Number(draftEstimates.peshin) || 0)),
          asr: Math.max(0, Math.floor(Number(draftEstimates.asr) || 0)),
          shom: Math.max(0, Math.floor(Number(draftEstimates.shom) || 0)),
          xufton: Math.max(0, Math.floor(Number(draftEstimates.xufton) || 0)),
        },
      },
    }));
    setEstimatesOpen(false);
  };

  const addQazaReminder = () => {
    const exists = state.reminders.some((r) => r.category === 'qaza');
    if (exists) {
      setNotice(
        lang === 'uz'
          ? 'Qazo namozlari uchun eslatma allaqachon mavjud. Eslatmalar boʻlimida tahrirlashingiz mumkin.'
          : 'A Qaza reminder already exists in Notifications.',
      );
      return;
    }
    onUpdate((prev) => ({
      ...prev,
      reminders: [
        {
          id: genId('rem'),
          title: lang === 'uz' ? 'Qazo namozini ado etish' : 'Qaza Prayer Reminder',
          message:
            lang === 'uz'
              ? 'Shaxsiy qazo rejangiz boʻyicha navbatdagi namozni belgilang.'
              : 'Log your completed Qaza prayer according to your personal goal.',
          category: 'qaza',
          time: '20:30',
          repeat: 'daily',
          weekdays: [],
          priority: 'normal',
          sound: true,
          enabled: !prev.qaza.goals.remindersPaused,
          createdAt: new Date().toISOString(),
        },
        ...prev.reminders,
      ],
    }));
    setNotice(lang === 'uz' ? 'Kunlik qazo eslatmasi (20:30) qoʻshildi.' : 'Daily Qaza reminder added (20:30).');
  };

  const goals = state.qaza.goals;

  return (
    <div className="space-y-5">
      {/* Serene Header */}
      <GlassVisualHero
        asset="mosque"
        pattern
        compact
        lang={lang}
        eyebrow={lang === 'uz' ? 'Shaxsiy hisob va xolis kuzatuv' : 'Respectful personal tracking'}
        title={lang === 'uz' ? 'Qazo namozlar hisobi' : 'Qaza Prayer Tracker'}
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                setDraftEstimates(state.qaza.initialEstimates);
                setEstimatesOpen(true);
              }}
              className="min-h-[42px] px-3.5 rounded-[14px] bg-white/[0.12] hover:bg-white/[0.2] backdrop-blur-md border border-white/[0.18] text-[#F5F7F5] text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Pencil className="w-4 h-4" />
              {lang === 'uz' ? 'Boshlangʻich son' : 'Initial counts'}
            </button>
            <button type="button" onClick={() => openLogNew('bomdod')} className={primaryBtnCls}>
              <Plus className="w-4 h-4" />
              {lang === 'uz' ? 'Qayd qoʻshish' : 'Log Qaza'}
            </button>
          </>
        }
      />

      {notice && (
        <div className="p-3 rounded-xl bg-[var(--lg-accent-soft)] border border-[var(--lg-accent-border)] text-xs font-medium text-[var(--lg-accent)]">
          {notice}
        </div>
      )}

      {/* Overall Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 flex items-center gap-5">
          <ProgressRing percent={summary.overallPercent} size={86} stroke={8} />
          <div className="flex-1 grid grid-cols-3 gap-2 text-sm">
            <div>
              <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">{summary.totalInitial}</p>
              <p className="text-[11px] text-slate-500">{lang === 'uz' ? 'Boshlangʻich' : 'Initial'}</p>
            </div>
            <div>
              <p className="text-lg font-bold tabular-nums text-[var(--lg-accent)]">{summary.totalCompleted}</p>
              <p className="text-[11px] text-slate-500">{lang === 'uz' ? 'Oʻqilgan' : 'Completed'}</p>
            </div>
            <div>
              <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">{summary.totalRemaining}</p>
              <p className="text-[11px] text-slate-500">{lang === 'uz' ? 'Qolgan' : 'Remaining'}</p>
            </div>
          </div>
        </Card>

        <Card className="p-5 grid grid-cols-3 gap-3 items-center">
          <div>
            <p className="text-xs text-slate-500">{lang === 'uz' ? 'Bugun' : 'Today'}</p>
            <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">{todayTotal}</p>
            {goals.dailyGoal > 0 && (
              <p className="text-[11px] text-slate-500 tabular-nums">/ {goals.dailyGoal}</p>
            )}
          </div>
          <div>
            <p className="text-xs text-slate-500">{lang === 'uz' ? 'Bu hafta' : 'This week'}</p>
            <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">{weekTotal}</p>
            {goals.weeklyGoal > 0 && (
              <p className="text-[11px] text-slate-500 tabular-nums">/ {goals.weeklyGoal}</p>
            )}
          </div>
          <div>
            <p className="text-xs text-slate-500">{lang === 'uz' ? 'Bu oy' : 'This month'}</p>
            <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">{monthTotal}</p>
            {goals.monthlyGoal > 0 && (
              <p className="text-[11px] text-slate-500 tabular-nums">/ {goals.monthlyGoal}</p>
            )}
          </div>
        </Card>
      </div>

      {/* 5 Daily Prayers Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {summary.perPrayer.map((p) => (
          <Card key={p.key} className="p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{prayerName(p.key)}</h2>
              <span className="text-xs font-medium tabular-nums text-slate-500">{p.percent}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--lg-accent)] transition-all duration-300"
                style={{width: `${p.percent}%`}}
              />
            </div>
            <div className="grid grid-cols-3 text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">{p.initial}</p>
                <p>{lang === 'uz' ? 'Jami' : 'Init'}</p>
              </div>
              <div>
                <p className="font-semibold text-[var(--lg-accent)]">{p.completed}</p>
                <p>{lang === 'uz' ? 'Bajar.' : 'Done'}</p>
              </div>
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">{p.remaining}</p>
                <p>{lang === 'uz' ? 'Qolgan' : 'Left'}</p>
              </div>
            </div>
            <div className="flex gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => quickAdd(p.key, 1)}
                className="flex-1 min-h-[38px] rounded-lg bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)] text-xs font-medium hover:opacity-90 cursor-pointer"
              >
                +1
              </button>
              <button
                type="button"
                onClick={() => openLogNew(p.key)}
                className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-white/[0.09] text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
              >
                +N
              </button>
            </div>
          </Card>
        ))}
      </div>

      {/* 7-day Chart + Personal Goals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? 'Oxirgi 7 kun' : 'Last 7 days'}
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {last7Days.reduce((s, d) => s + d.count, 0)} {lang === 'uz' ? 'namoz' : 'prayers'}
            </span>
          </div>
          <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
            {last7Days.map((d) => {
              const heightPct = d.count === 0 ? 4 : Math.max(12, Math.round((d.count / maxDayCount) * 100));
              return (
                <div key={d.iso} className="flex flex-col items-center gap-1 h-full justify-end">
                  <span className="text-[10px] text-slate-500 tabular-nums">{d.count > 0 ? d.count : ''}</span>
                  <div className="w-full max-w-[26px] h-16 bg-slate-100 dark:bg-white/5 rounded-md overflow-hidden flex items-end">
                    <div
                      className={`w-full rounded-md ${d.iso === today ? 'bg-[var(--lg-accent)]' : 'bg-slate-400/70 dark:bg-slate-500/70'}`}
                      style={{height: `${heightPct}%`}}
                    />
                  </div>
                  <span className="text-[11px] text-slate-500">{d.label}</span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? 'Ixtiyoriy shaxsiy maqsadlar' : 'Optional personal goals'}
            </h2>
            <button type="button" onClick={addQazaReminder} className="text-xs font-medium text-[var(--lg-accent)] flex items-center gap-1 cursor-pointer">
              <Bell className="w-3.5 h-3.5" />
              {lang === 'uz' ? 'Eslatma' : 'Reminder'}
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kunlik' : 'Daily'}</label>
              <input
                type="number"
                min={0}
                className={inputCls}
                value={goals.dailyGoal}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    qaza: {...prev.qaza, goals: {...prev.qaza.goals, dailyGoal: Math.max(0, Number(e.target.value) || 0)}},
                  }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Haftalik' : 'Weekly'}</label>
              <input
                type="number"
                min={0}
                className={inputCls}
                value={goals.weeklyGoal}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    qaza: {...prev.qaza, goals: {...prev.qaza.goals, weeklyGoal: Math.max(0, Number(e.target.value) || 0)}},
                  }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Oylik' : 'Monthly'}</label>
              <input
                type="number"
                min={0}
                className={inputCls}
                value={goals.monthlyGoal}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    qaza: {...prev.qaza, goals: {...prev.qaza.goals, monthlyGoal: Math.max(0, Number(e.target.value) || 0)}},
                  }))
                }
              />
            </div>
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-slate-600 dark:text-slate-400">
              {lang === 'uz' ? 'Qazo eslatmalarini vaqtincha toʻxtatish' : 'Pause Qaza reminders'}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={goals.remindersPaused}
              aria-label={lang === 'uz' ? 'Qazo eslatmalarini vaqtincha toʻxtatish' : 'Pause Qaza reminders'}
              onClick={() =>
                onUpdate((prev) => ({
                  ...prev,
                  qaza: {...prev.qaza, goals: {...prev.qaza.goals, remindersPaused: !prev.qaza.goals.remindersPaused}},
                }))
              }
              className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                goals.remindersPaused ? 'bg-amber-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${goals.remindersPaused ? 'translate-x-5' : 'translate-x-0'}`} />
            </button>
          </div>
        </Card>
      </div>

      {/* History */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-white/[0.09] flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Qazo qaydlari tarixi' : 'Completion history'}
          </h2>
          <div className="flex items-center gap-2">
            {sortedLogs.length > 0 && (
              <>
                <button type="button" onClick={undoLast} className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-white/[0.09] text-xs font-medium inline-flex items-center gap-1 cursor-pointer">
                  <Undo2 className="w-3.5 h-3.5" />
                  {lang === 'uz' ? 'Bekor' : 'Undo'}
                </button>
                <button type="button" onClick={() => setResetConfirmOpen(true)} className="min-h-[34px] px-2.5 rounded-lg border border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-400 text-xs font-medium inline-flex items-center gap-1 cursor-pointer">
                  <RotateCcw className="w-3.5 h-3.5" />
                  {lang === 'uz' ? 'Tarixni tozalash' : 'Clear'}
                </button>
              </>
            )}
          </div>
        </div>
        {sortedLogs.length === 0 ? (
          <EmptyState
            illustration="quran"
            title={t.noData}
            description={
              lang === 'uz'
                ? 'Avval boshlangʻich sonni kiriting (yoki 0 qoldiring), soʻng ado etilgan namozlarni belgilang.'
                : 'Enter your own initial estimates (starts at 0), then log completed prayers.'
            }
          />
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.08]">
            {sortedLogs.slice(0, 60).map((entry) => (
              <li key={entry.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {prayerName(entry.prayer)} · <span className="tabular-nums text-[var(--lg-accent)]">+{entry.count}</span>
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums mt-0.5 truncate">
                    {entry.date}
                    {entry.notes ? ` · ${entry.notes}` : ''}
                  </p>
                </div>
                <div className="flex items-center shrink-0">
                  <button type="button" onClick={() => openLogEdit(entry)} aria-label={t.edit} className="min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => setDeleteId(entry.id)} aria-label={t.delete} className="min-w-[38px] min-h-[38px] flex items-center justify-center text-slate-400 hover:text-red-700 cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Neutral accuracy notice */}
      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed px-1">
        {lang === 'uz'
          ? 'Eslatma: Ilova qazo sonini taxmin qilmaydi va diniy hukmlar, mazhab talqinlari yoki oyat/hadis matnlarini oʻzidan yaratmaydi. Boshlangʻich miqdorni oʻz shaxsiy hisobingiz yoki ishonchli ilm ahli tavsiyasi asosida kiriting.'
          : 'Note: This tracker does not estimate your backlog and does not generate Qur’an verses, hadith, rulings, or madhhab assumptions. Enter your own initial counts based on personal records or guidance from a trusted scholar.'}
      </p>

      {/* Initial Estimates Sheet */}
      <Sheet
        open={estimatesOpen}
        title={lang === 'uz' ? 'Boshlangʻich qazo miqdorlari' : 'Initial Qaza Estimates'}
        onClose={() => setEstimatesOpen(false)}
      >
        <form onSubmit={saveEstimates} className="space-y-3">
          {QAZA_PRAYERS.map(({key}) => (
            <div key={key} className="flex items-center justify-between gap-3">
              <label className="text-sm font-medium text-slate-800 dark:text-slate-200">{prayerName(key)}</label>
              <input
                type="number"
                min={0}
                className={`${inputCls} w-28 text-right tabular-nums`}
                value={draftEstimates[key]}
                onChange={(e) => setDraftEstimates((prev) => ({...prev, [key]: Math.max(0, Number(e.target.value) || 0)}))}
              />
            </div>
          ))}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEstimatesOpen(false)} className={secondaryBtnCls}>{t.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.save}</button>
          </div>
        </form>
      </Sheet>

      {/* Add/Edit Log Sheet */}
      <Sheet
        open={logSheetOpen}
        title={editingLog ? (lang === 'uz' ? 'Qaydni tahrirlash' : 'Edit Qaza Log') : (lang === 'uz' ? 'Qazo qaydini qoʻshish' : 'Log Completed Qaza')}
        onClose={() => setLogSheetOpen(false)}
      >
        <form onSubmit={saveLog} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Namoz' : 'Prayer'}</label>
              <select className={inputCls} value={logPrayer} onChange={(e) => setLogPrayer(e.target.value as QazaPrayerKey)}>
                {QAZA_PRAYERS.map((p) => (
                  <option key={p.key} value={p.key}>{lang === 'uz' ? p.uz : p.en}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Soni' : 'Count'}</label>
              <input type="number" min={1} className={`${inputCls} tabular-nums`} value={logCount} onChange={(e) => setLogCount(e.target.value)} required />
            </div>
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Sana' : 'Date'}</label>
            <input type="date" className={inputCls} value={logDate} onChange={(e) => setLogDate(e.target.value)} required />
          </div>
          <div>
            <label className={labelCls}>{t.notes}</label>
            <input className={inputCls} value={logNotes} onChange={(e) => setLogNotes(e.target.value)} placeholder={lang === 'uz' ? 'Ixtiyoriy izoh' : 'Optional note'} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setLogSheetOpen(false)} className={secondaryBtnCls}>{t.cancel}</button>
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
            onUpdate((prev) => ({...prev, qaza: {...prev.qaza, logs: prev.qaza.logs.filter((l) => l.id !== deleteId)}}));
            setDeleteId(null);
          }
        }}
        onCancel={() => setDeleteId(null)}
      />

      <ConfirmDialog
        open={resetConfirmOpen}
        title={lang === 'uz' ? 'Tarixni tozalash' : 'Clear Qaza history'}
        description={
          lang === 'uz'
            ? 'Barcha bajarilgan qazo qaydlari oʻchiriladi. Boshlangʻich sonlar saqlanib qoladi.'
            : 'All logged Qaza entries will be deleted. Initial estimates will remain.'
        }
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        destructive
        onConfirm={() => {
          onUpdate((prev) => ({...prev, qaza: {...prev.qaza, logs: []}}));
          setResetConfirmOpen(false);
        }}
        onCancel={() => setResetConfirmOpen(false)}
      />
    </div>
  );
};
