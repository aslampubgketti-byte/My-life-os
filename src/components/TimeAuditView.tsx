import React, {useEffect, useMemo, useRef, useState} from 'react';
import {AlertTriangle, Pause, Pencil, Play, Plus, Square, Trash2} from 'lucide-react';
import {AppDataState, TimeRecord} from '../types';
import {dateOffsetISO, genId, getWeekDates, todayISO} from '../lib/utils';
import {copy} from '../lib/i18n';
import {Card, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function nowHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const TimeAuditView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const today = todayISO();

  const [scope, setScope] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [selectedDate, setSelectedDate] = useState(today);
  const [customCat, setCustomCat] = useState('');

  // Live timer state
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerPaused, setTimerPaused] = useState(false);
  const [timerLabel, setTimerLabel] = useState('');
  const [timerCat, setTimerCat] = useState(state.timeCategories[0] ?? 'Education');
  const [elapsedSec, setElapsedSec] = useState(0);
  const startWallRef = useRef<number>(0);
  const accSecRef = useRef<number>(0);
  const startClockRef = useRef<string>(nowHHMM());

  // Manual entry / Edit sheet
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<TimeRecord | null>(null);
  const [date, setDate] = useState(today);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [category, setCategory] = useState(state.timeCategories[0] ?? 'Education');
  const [activity, setActivity] = useState('');
  const [description, setDescription] = useState('');
  const [linkedTaskId, setLinkedTaskId] = useState('');
  const [linkedProjectId, setLinkedProjectId] = useState('');
  const [overlapWarn, setOverlapWarn] = useState('');

  useEffect(() => {
    if (!timerRunning || timerPaused) return;
    const id = window.setInterval(() => {
      setElapsedSec(accSecRef.current + Math.floor((Date.now() - startWallRef.current) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerPaused]);

  const startTimer = () => {
    startWallRef.current = Date.now();
    accSecRef.current = 0;
    startClockRef.current = nowHHMM();
    setElapsedSec(0);
    setTimerPaused(false);
    setTimerRunning(true);
  };

  const pauseTimer = () => {
    if (!timerPaused) {
      accSecRef.current += Math.floor((Date.now() - startWallRef.current) / 1000);
      setTimerPaused(true);
    } else {
      startWallRef.current = Date.now();
      setTimerPaused(false);
    }
  };

  const stopTimer = () => {
    const finalSec = timerPaused
      ? accSecRef.current
      : accSecRef.current + Math.floor((Date.now() - startWallRef.current) / 1000);
    const durMin = Math.max(1, Math.round(finalSec / 60));
    const entry: TimeRecord = {
      id: genId('tr'),
      date: today,
      startTime: startClockRef.current,
      endTime: nowHHMM(),
      durationMin: durMin,
      category: timerCat,
      activity: timerLabel.trim() || timerCat,
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({...prev, timeRecords: [entry, ...prev.timeRecords]}));
    setTimerRunning(false);
    setTimerPaused(false);
    setElapsedSec(0);
    setTimerLabel('');
  };

  const scopeDates = useMemo(() => {
    if (scope === 'daily') return new Set([selectedDate]);
    if (scope === 'weekly') return new Set(getWeekDates(selectedDate, state.settings.weekStartDay));
    return new Set(Array.from({length: 30}, (_, i) => dateOffsetISO(i - 29, selectedDate)));
  }, [scope, selectedDate, state.settings.weekStartDay]);

  const scopedRecords = useMemo(
    () =>
      state.timeRecords
        .filter((r) => scopeDates.has(r.date))
        .sort((a, b) => (a.date === b.date ? a.startTime.localeCompare(b.startTime) : b.date.localeCompare(a.date))),
    [state.timeRecords, scopeDates],
  );

  const report = useMemo(() => {
    const totalMin = scopedRecords.reduce((s, r) => s + r.durationMin, 0);
    const byCat = new Map<string, number>();
    for (const r of scopedRecords) {
      byCat.set(r.category, (byCat.get(r.category) ?? 0) + r.durationMin);
    }
    const catList = Array.from(byCat.entries())
      .map(([cat, mins]) => ({cat, mins, pct: totalMin > 0 ? Math.round((mins / totalMin) * 100) : 0}))
      .sort((a, b) => b.mins - a.mins);
    const scopeHours = scope === 'daily' ? 24 : scope === 'weekly' ? 24 * 7 : 24 * 30;
    const untrackedMin = Math.max(0, scopeHours * 60 - totalMin);
    return {totalMin, catList, untrackedMin};
  }, [scopedRecords, scope]);

  const openNew = () => {
    setEditing(null);
    setDate(selectedDate);
    setStartTime('09:00');
    setEndTime('10:00');
    setCategory(state.timeCategories[0] ?? 'Education');
    setActivity('');
    setDescription('');
    setLinkedTaskId('');
    setLinkedProjectId('');
    setOverlapWarn('');
    setSheetOpen(true);
  };

  const openEdit = (r: TimeRecord) => {
    setEditing(r);
    setDate(r.date);
    setStartTime(r.startTime);
    setEndTime(r.endTime);
    setCategory(r.category);
    setActivity(r.activity);
    setDescription(r.description ?? '');
    setLinkedTaskId(r.linkedTaskId ?? '');
    setLinkedProjectId(r.linkedProjectId ?? '');
    setOverlapWarn('');
    setSheetOpen(true);
  };

  const checkOverlap = (d: string, st: string, et: string, excludeId?: string): TimeRecord | undefined => {
    const s = toMin(st);
    const e = toMin(et);
    if (e <= s) return undefined;
    return state.timeRecords.find(
      (r) => r.date === d && r.id !== excludeId && toMin(r.startTime) < e && toMin(r.endTime) > s,
    );
  };

  const saveRecord = (e: React.FormEvent, forceSave = false) => {
    e.preventDefault();
    const s = toMin(startTime);
    const en = toMin(endTime);
    if (!activity.trim() || en <= s) {
      setOverlapWarn(lang === 'uz' ? 'Tugash vaqti boshlanish vaqtidan keyin boʻlishi kerak.' : 'End time must be after start time.');
      return;
    }
    const conflict = checkOverlap(date, startTime, endTime, editing?.id);
    if (conflict && !forceSave) {
      setOverlapWarn(
        lang === 'uz'
          ? `Ustma-ust tushish aniqlandi: "${conflict.activity}" (${conflict.startTime}–${conflict.endTime}). Baribir saqlaysizmi?`
          : `Overlap detected with "${conflict.activity}" (${conflict.startTime}–${conflict.endTime}). Save anyway?`,
      );
      return;
    }
    const durMin = en - s;
    const item: TimeRecord = {
      id: editing?.id ?? genId('tr'),
      date,
      startTime,
      endTime,
      durationMin: durMin,
      category,
      activity: activity.trim(),
      description: description.trim() || undefined,
      linkedTaskId: linkedTaskId || undefined,
      linkedProjectId: linkedProjectId || undefined,
      createdAt: editing?.createdAt ?? new Date().toISOString(),
    };
    onUpdate((prev) => ({
      ...prev,
      timeRecords: editing
        ? prev.timeRecords.map((x) => (x.id === editing.id ? item : x))
        : [item, ...prev.timeRecords],
    }));
    setOverlapWarn('');
    setSheetOpen(false);
  };

  const addCustomCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customCat.trim();
    if (!trimmed || state.timeCategories.includes(trimmed)) return;
    onUpdate((prev) => ({...prev, timeCategories: [...prev.timeCategories, trimmed]}));
    setCustomCat('');
  };

  const hh = String(Math.floor(elapsedSec / 3600)).padStart(2, '0');
  const mm = String(Math.floor((elapsedSec % 3600) / 60)).padStart(2, '0');
  const ss = String(elapsedSec % 60).padStart(2, '0');

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? 'Qayd etilmagan vaqt hech qaysi faoliyatga yozilmaydi'
              : 'Untracked time is never assumed to belong to any activity'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
            {lang === 'uz' ? 'Vaqt auditi (Time Audit)' : 'Time Audit'}
          </h1>
        </div>
        <button type="button" onClick={openNew} className={primaryBtnCls}>
          <Plus className="w-4 h-4" />
          {lang === 'uz' ? 'Qoʻlda yozish' : 'Add entry'}
        </button>
      </div>

      {/* Live Timer Card */}
      <Card className="p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            className={`${inputCls} flex-1`}
            value={timerLabel}
            onChange={(e) => setTimerLabel(e.target.value)}
            placeholder={lang === 'uz' ? 'Hozir nima qilyapsiz?' : 'What are you working on?'}
            disabled={timerRunning}
          />
          <select className={`${inputCls} sm:w-44`} value={timerCat} onChange={(e) => setTimerCat(e.target.value)} disabled={timerRunning}>
            {state.timeCategories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <div className="flex items-center gap-2">
            {timerRunning && (
              <span className="font-mono text-lg font-bold tabular-nums px-3">{hh}:{mm}:{ss}</span>
            )}
            {!timerRunning ? (
              <button type="button" onClick={startTimer} className={primaryBtnCls}>
                <Play className="w-4 h-4" />
                {lang === 'uz' ? 'Boshlash' : 'Start'}
              </button>
            ) : (
              <>
                <button type="button" onClick={pauseTimer} className={secondaryBtnCls}>
                  {timerPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>
                <button type="button" onClick={stopTimer} className={primaryBtnCls}>
                  <Square className="w-4 h-4" />
                  {lang === 'uz' ? 'Saqlash' : 'Stop'}
                </button>
              </>
            )}
          </div>
        </div>
      </Card>

      {/* Scope & Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-white/5">
          {([['daily', lang === 'uz' ? 'Kunlik' : 'Daily'], ['weekly', lang === 'uz' ? 'Haftalik' : 'Weekly'], ['monthly', lang === 'uz' ? 'Oylik' : 'Monthly']] as const).map(([id, lbl]) => (
            <button key={id} type="button" onClick={() => setScope(id)} className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium cursor-pointer ${scope === id ? 'glass-surface shadow-sm text-slate-900 dark:text-slate-100' : 'text-slate-600 dark:text-slate-400'}`}>
              {lbl}
            </button>
          ))}
        </div>
        <input type="date" className={`${inputCls} w-auto`} value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-5 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs text-slate-500">{lang === 'uz' ? 'Qayd etilgan' : 'Tracked time'}</p>
              <p className="text-2xl font-bold tabular-nums mt-0.5">{(report.totalMin / 60).toFixed(1)} {t.hoursShort}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">{lang === 'uz' ? 'Qayd etilmagan' : 'Untracked time'}</p>
              <p className="text-2xl font-bold tabular-nums text-slate-400 mt-0.5">{(report.untrackedMin / 60).toFixed(1)} {t.hoursShort}</p>
            </div>
          </div>
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-white/[0.09]">
            {report.catList.length === 0 ? (
              <p className="text-xs text-slate-400">{t.noData}</p>
            ) : (
              report.catList.map((c) => (
                <div key={c.cat} className="space-y-1 text-xs">
                  <div className="flex justify-between tabular-nums">
                    <span className="text-slate-700 dark:text-slate-300">{c.cat}</span>
                    <span className="font-semibold">{(c.mins / 60).toFixed(1)} {t.hoursShort} ({c.pct}%)</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/5 overflow-hidden">
                    <div className="h-full rounded-full bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-500" style={{width: `${c.pct}%`}} />
                  </div>
                </div>
              ))
            )}
          </div>
          <form onSubmit={addCustomCategory} className="flex gap-2 pt-2">
            <input className={`${inputCls} h-[36px] text-xs`} value={customCat} onChange={(e) => setCustomCat(e.target.value)} placeholder={lang === 'uz' ? 'Yangi kategoriya...' : 'New category...'} />
            <button type="submit" className={secondaryBtnCls}><Plus className="w-4 h-4" /></button>
          </form>
        </Card>

        {/* Chronological Timeline */}
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Xronologik roʻyxat' : 'Timeline'} ({scopedRecords.length})
          </h2>
          {scopedRecords.length === 0 ? (
            <EmptyState title={t.noData} />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.08] max-h-[360px] overflow-y-auto">
              {scopedRecords.map((r) => (
                <li key={r.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{r.activity}</p>
                    <p className="text-slate-500 tabular-nums mt-0.5">
                      {r.date} · {r.startTime}–{r.endTime} ({r.durationMin} {t.minutesShort}) · {r.category}
                    </p>
                  </div>
                  <div className="flex items-center shrink-0">
                    <button type="button" onClick={() => openEdit(r)} className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => onUpdate((prev) => ({...prev, timeRecords: prev.timeRecords.filter((x) => x.id !== r.id)}))} className="p-1.5 text-slate-400 hover:text-red-700 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Add/Edit Sheet */}
      <Sheet open={sheetOpen} title={editing ? t.edit : lang === 'uz' ? 'Vaqt yozish' : 'Log Time'} onClose={() => setSheetOpen(false)}>
        <form onSubmit={(e) => saveRecord(e, false)} className="space-y-3.5">
          {overlapWarn && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs text-amber-900 dark:text-amber-200 space-y-2">
              <p className="flex items-start gap-2"><AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /> {overlapWarn}</p>
              {checkOverlap(date, startTime, endTime, editing?.id) && (
                <button type="button" onClick={(e) => saveRecord(e as unknown as React.FormEvent, true)} className="px-3 py-1 rounded-lg bg-amber-700 text-white text-xs font-medium cursor-pointer">
                  {lang === 'uz' ? 'Baribir saqlash' : 'Save anyway'}
                </button>
              )}
            </div>
          )}
          <div><label className={labelCls}>{lang === 'uz' ? 'Faoliyat' : 'Activity'} *</label><input className={inputCls} value={activity} onChange={(e) => setActivity(e.target.value)} required /></div>
          <div className="grid grid-cols-3 gap-2">
            <div><label className={labelCls}>{lang === 'uz' ? 'Sana' : 'Date'}</label><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Boshi' : 'Start'}</label><input type="time" className={inputCls} value={startTime} onChange={(e) => setStartTime(e.target.value)} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Oxiri' : 'End'}</label><input type="time" className={inputCls} value={endTime} onChange={(e) => setEndTime(e.target.value)} /></div>
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Kategoriya' : 'Category'}</label>
            <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
              {state.timeCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Vazifa (ixtiyoriy)' : 'Link task'}</label>
              <select className={inputCls} value={linkedTaskId} onChange={(e) => setLinkedTaskId(e.target.value)}><option value="">—</option>{state.tasks.slice(0, 30).map((tk) => <option key={tk.id} value={tk.id}>{tk.title}</option>)}</select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Loyiha (ixtiyoriy)' : 'Link project'}</label>
              <select className={inputCls} value={linkedProjectId} onChange={(e) => setLinkedProjectId(e.target.value)}><option value="">—</option>{state.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            </div>
          </div>
          <div><label className={labelCls}>{t.notes}</label><input className={inputCls} value={description} onChange={(e) => setDescription(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setSheetOpen(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>
    </div>
  );
};
