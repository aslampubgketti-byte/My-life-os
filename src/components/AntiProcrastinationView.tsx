import React, {useEffect, useRef, useState} from 'react';
import {Check, Play, Plus, SkipForward, Square, Trash2} from 'lucide-react';
import {AntiProcrastinationTask, AppDataState} from '../types';
import {dateOffsetISO, genId, todayISO} from '../lib/utils';
import {playSoftChime, triggerVibration} from '../lib/crypto';
import {copy} from '../lib/i18n';
import {Card, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

export const AntiProcrastinationView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const today = todayISO();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [estMin, setEstMin] = useState('30');
  const [stepsText, setStepsText] = useState('');
  const [importTaskId, setImportTaskId] = useState('');

  // Minimal "Start Now" overlay state
  const [activeId, setActiveId] = useState<string | null>(null);
  const [timerSec, setTimerSec] = useState(0);
  const [timerOn, setTimerOn] = useState(false);
  const endRef = useRef<number>(0);

  const activeItem = state.antiProcrastinationTasks.find((x) => x.id === activeId) ?? null;
  const currentStep = activeItem?.steps.find((s) => !s.completed && !s.skipped) ?? null;

  useEffect(() => {
    if (!timerOn || !activeId) return;
    const id = window.setInterval(() => {
      const left = Math.max(0, Math.round((endRef.current - Date.now()) / 1000));
      setTimerSec(left);
      if (left <= 0) {
        setTimerOn(false);
        playSoftChime(state.settings.soundEnabled);
        triggerVibration(state.settings.vibrationEnabled);
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [timerOn, activeId, state.settings.soundEnabled, state.settings.vibrationEnabled]);

  const createItem = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    const rawSteps = stepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const defaultSteps =
      rawSteps.length > 0
        ? rawSteps
        : [
            lang === 'uz' ? 'Kerakli materialni ochish' : 'Open the material',
            lang === 'uz' ? 'Faqat 2 daqiqa boshlab koʻrish' : 'Start for just 2 minutes',
          ];
    const now = new Date().toISOString();
    const item: AntiProcrastinationTask = {
      id: genId('ap'),
      title: trimmed,
      sourceTaskId: importTaskId || undefined,
      estimatedMin: Math.max(5, Number(estMin) || 15),
      scheduledDate: today,
      steps: defaultSteps.map((st) => ({id: genId('ms'), title: st, estimatedMin: 5, completed: false, skipped: false})),
      startedCount: 0,
      resumedCount: 0,
      wasPostponed: false,
      timeSpentMin: 0,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    onUpdate((prev) => ({...prev, antiProcrastinationTasks: [item, ...prev.antiProcrastinationTasks]}));
    setTitle('');
    setStepsText('');
    setImportTaskId('');
    setSheetOpen(false);
  };

  const startNow = (item: AntiProcrastinationTask) => {
    setActiveId(item.id);
    setTimerOn(false);
    setTimerSec(0);
    onUpdate((prev) => ({
      ...prev,
      antiProcrastinationTasks: prev.antiProcrastinationTasks.map((x) =>
        x.id === item.id
          ? {
              ...x,
              startedCount: x.startedCount + 1,
              resumedCount: x.wasPostponed ? x.resumedCount + 1 : x.resumedCount,
              status: 'active',
              updatedAt: new Date().toISOString(),
            }
          : x,
      ),
    }));
  };

  const startShortTimer = (mins: number) => {
    endRef.current = Date.now() + mins * 60 * 1000;
    setTimerSec(mins * 60);
    setTimerOn(true);
  };

  const completeStep = (itemId: string, stepId: string, skipped = false) => {
    onUpdate((prev) => ({
      ...prev,
      antiProcrastinationTasks: prev.antiProcrastinationTasks.map((x) => {
        if (x.id !== itemId) return x;
        const steps = x.steps.map((s) => (s.id === stepId ? {...s, completed: !skipped, skipped} : s));
        const allDone = steps.every((s) => s.completed || s.skipped);
        return {
          ...x,
          steps,
          timeSpentMin: x.timeSpentMin + (skipped ? 0 : 2),
          status: allDone ? 'completed' : x.status,
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
    setTimerOn(false);
  };

  const postponeToTomorrow = (itemId: string) => {
    onUpdate((prev) => ({
      ...prev,
      antiProcrastinationTasks: prev.antiProcrastinationTasks.map((x) =>
        x.id === itemId
          ? {...x, scheduledDate: dateOffsetISO(1, today), wasPostponed: true, status: 'postponed', updatedAt: new Date().toISOString()}
          : x,
      ),
    }));
  };

  const halveDuration = (itemId: string) => {
    onUpdate((prev) => ({
      ...prev,
      antiProcrastinationTasks: prev.antiProcrastinationTasks.map((x) =>
        x.id === itemId ? {...x, estimatedMin: Math.max(5, Math.round(x.estimatedMin / 2))} : x,
      ),
    }));
  };

  const addFirstStep = (itemId: string, stepTitle: string) => {
    if (!stepTitle.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      antiProcrastinationTasks: prev.antiProcrastinationTasks.map((x) =>
        x.id === itemId
          ? {...x, steps: [{id: genId('ms'), title: stepTitle.trim(), estimatedMin: 3, completed: false, skipped: false}, ...x.steps]}
          : x,
      ),
    }));
  };

  // Minimal Distraction-Free "Start Now" Screen
  if (activeItem) {
    const mm = String(Math.floor(timerSec / 60)).padStart(2, '0');
    const ss = String(timerSec % 60).padStart(2, '0');
    return (
      <div className="fixed inset-0 z-50 bg-[#080B0A] text-[#F5F7F5] flex flex-col items-center justify-center p-6 gap-6">
        <p className="text-xs uppercase tracking-wide text-slate-400">{activeItem.title}</p>

        {currentStep ? (
          <>
            <h1 className="text-2xl sm:text-3xl font-bold text-center max-w-md leading-snug">
              {currentStep.title}
            </h1>
            <p className="text-sm text-slate-400">
              {lang === 'uz' ? 'Faqat shu kichik qadamni bajaring. Qolganini hozir oʻylamang.' : 'Focus only on this one small step.'}
            </p>
            {timerOn && <p className="font-mono text-4xl font-semibold tabular-nums text-emerald-400">{mm}:{ss}</p>}
            <div className="flex flex-wrap justify-center gap-2">
              {!timerOn && (
                <>
                  <button type="button" onClick={() => startShortTimer(2)} className="min-h-[42px] px-4 rounded-xl bg-white/10 text-xs font-medium cursor-pointer">2 {t.minutesShort}</button>
                  <button type="button" onClick={() => startShortTimer(5)} className="min-h-[42px] px-4 rounded-xl bg-white/10 text-xs font-medium cursor-pointer">5 {t.minutesShort}</button>
                </>
              )}
              <button type="button" onClick={() => completeStep(activeItem.id, currentStep.id, false)} className="min-h-[44px] px-6 rounded-xl bg-emerald-600 text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer">
                <Check className="w-4 h-4" />
                {lang === 'uz' ? 'Bajarildi' : 'Done'}
              </button>
              <button type="button" onClick={() => completeStep(activeItem.id, currentStep.id, true)} className="min-h-[44px] px-4 rounded-xl bg-white/10 text-white text-sm inline-flex items-center gap-1.5 cursor-pointer">
                <SkipForward className="w-4 h-4" />
                {lang === 'uz' ? 'Oʻtkazib yuborish' : 'Skip'}
              </button>
            </div>
          </>
        ) : (
          <div className="text-center space-y-3">
            <p className="text-2xl font-bold text-emerald-400">{lang === 'uz' ? 'Barcha qadamlar yakunlandi.' : 'All steps complete.'}</p>
          </div>
        )}

        <button type="button" onClick={() => { setTimerOn(false); setActiveId(null); }} className="mt-4 min-h-[40px] px-5 rounded-xl border border-white/20 text-xs text-slate-300 inline-flex items-center gap-2 cursor-pointer">
          <Square className="w-3.5 h-3.5" />
          {lang === 'uz' ? 'Chiqish' : 'Exit focus'}
        </button>
      </div>
    );
  }

  const totalStarted = state.antiProcrastinationTasks.reduce((s, x) => s + x.startedCount, 0);
  const totalStepsDone = state.antiProcrastinationTasks.reduce((s, x) => s + x.steps.filter((st) => st.completed).length, 0);
  const totalResumed = state.antiProcrastinationTasks.reduce((s, x) => s + x.resumedCount, 0);
  const totalTime = state.antiProcrastinationTasks.reduce((s, x) => s + x.timeSpentMin, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Katta vazifani eng kichik qadamga boʻling va boshlang · Tanbehsiz yondashuv' : 'Break hard tasks into tiny first steps · Calm, no-shame approach'}
          </p>
          <h1 className="os-page-title mt-0.5">
            {lang === 'uz' ? 'Boshlash rejimi (Anti-Procrastination)' : 'Anti-Procrastination Mode'}
          </h1>
        </div>
        <button type="button" onClick={() => setSheetOpen(true)} className={primaryBtnCls}>
          <Plus className="w-4 h-4" />
          {lang === 'uz' ? 'Vazifani boʻlish' : 'Break down task'}
        </button>
      </div>

      {/* Calm Progress Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4"><p className="text-xs text-slate-500">{lang === 'uz' ? 'Boshlangan' : 'Started'}</p><p className="text-xl font-bold tabular-nums mt-1">{totalStarted}</p></Card>
        <Card className="p-4"><p className="text-xs text-slate-500">{lang === 'uz' ? 'Bajarilgan qadam' : 'Steps done'}</p><p className="text-xl font-bold tabular-nums mt-1">{totalStepsDone}</p></Card>
        <Card className="p-4"><p className="text-xs text-slate-500">{lang === 'uz' ? 'Qayta boshlangan' : 'Resumed'}</p><p className="text-xl font-bold tabular-nums mt-1">{totalResumed}</p></Card>
        <Card className="p-4"><p className="text-xs text-slate-500">{lang === 'uz' ? 'Sarflangan vaqt' : 'Time spent'}</p><p className="text-xl font-bold tabular-nums mt-1">{totalTime} {t.minutesShort}</p></Card>
      </div>

      {state.antiProcrastinationTasks.length === 0 ? (
        <Card>
          <EmptyState
            title={lang === 'uz' ? 'Qiyin tuyulgan ish bormi?' : 'Stuck on a difficult task?'}
            description={lang === 'uz' ? 'Uni 3–4 ta juda kichik qadamga boʻling va "Hozir boshlash" ni bosing.' : 'Split it into tiny steps and press Start Now.'}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {state.antiProcrastinationTasks.map((item) => {
            const done = item.steps.filter((s) => s.completed).length;
            return (
              <Card key={item.id} className="p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{item.title}</h2>
                    <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                      {done}/{item.steps.length} {lang === 'uz' ? 'qadam' : 'steps'} · ~{item.estimatedMin} {t.minutesShort} · {item.scheduledDate}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button type="button" onClick={() => startNow(item)} className={primaryBtnCls}>
                      <Play className="w-4 h-4" />
                      {lang === 'uz' ? 'Hozir boshlash' : 'Start Now'}
                    </button>
                    <button type="button" onClick={() => halveDuration(item.id)} className={secondaryBtnCls} title="Shorten duration">
                      ½ {t.minutesShort}
                    </button>
                    <button type="button" onClick={() => postponeToTomorrow(item.id)} className={secondaryBtnCls}>
                      {lang === 'uz' ? 'Ertaga' : 'Tomorrow'}
                    </button>
                    <button type="button" onClick={() => onUpdate((prev) => ({...prev, antiProcrastinationTasks: prev.antiProcrastinationTasks.filter((x) => x.id !== item.id)}))} aria-label={t.delete} className="p-2 text-slate-400 hover:text-red-700 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
                <ul className="space-y-1.5">
                  {item.steps.map((s) => (
                    <li key={s.id} className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => completeStep(item.id, s.id, false)}
                        aria-label={s.completed ? (lang === 'uz' ? `${s.title} — bajarilmagan deb belgilash` : `Mark ${s.title} incomplete`) : (lang === 'uz' ? `${s.title} — bajarildi deb belgilash` : `Mark ${s.title} complete`)}
                        aria-pressed={s.completed}
                        className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 cursor-pointer ${s.completed ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]' : 'border-slate-300 dark:border-slate-600'}`}
                      >
                        {s.completed && <Check className="w-3 h-3" />}
                      </button>
                      <span className={s.completed || s.skipped ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-300'}>
                        {s.title}
                      </span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => addFirstStep(item.id, lang === 'uz' ? 'Faqat 1 daqiqa ochib koʻrish' : 'Open it for 1 minute')}
                  className="text-xs text-[var(--lg-accent)] font-medium cursor-pointer"
                >
                  + {lang === 'uz' ? 'Yana ham oson birinchi qadam qoʻshish' : 'Add easier first step'}
                </button>
              </Card>
            );
          })}
        </div>
      )}

      <Sheet open={sheetOpen} title={lang === 'uz' ? 'Vazifani kichik qadamlarga boʻlish' : 'Break Down Task'} onClose={() => setSheetOpen(false)}>
        <form onSubmit={createItem} className="space-y-3.5">
          {state.tasks.filter((tk) => !tk.completed).length > 0 && (
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Rejadagi vazifadan tanlash' : 'Import from Planner'}</label>
              <select
                className={inputCls}
                value={importTaskId}
                onChange={(e) => {
                  const id = e.target.value;
                  setImportTaskId(id);
                  const found = state.tasks.find((tk) => tk.id === id);
                  if (found) {
                    setTitle(found.title);
                    if (found.estimatedMin) setEstMin(String(found.estimatedMin));
                  }
                }}
              >
                <option value="">—</option>
                {state.tasks.filter((tk) => !tk.completed).slice(0, 20).map((tk) => (
                  <option key={tk.id} value={tk.id}>{tk.title}</option>
                ))}
              </select>
            </div>
          )}
          <div><label className={labelCls}>{lang === 'uz' ? 'Asosiy vazifa' : 'Main task'} *</label><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={lang === 'uz' ? 'Masalan: Ingliz tilini oʻrganish' : 'e.g. Learn English'} required /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Taxminiy vaqt (daq)' : 'Estimated min'}</label><input type="number" min={5} className={inputCls} value={estMin} onChange={(e) => setEstMin(e.target.value)} /></div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Kichik qadamlar (har biri yangi qatorda)' : 'Small actions (one per line)'}</label>
            <textarea
              className={`${inputCls} min-h-[110px]`}
              value={stepsText}
              onChange={(e) => setStepsText(e.target.value)}
              placeholder={
                lang === 'uz'
                  ? '1. Materialni ochish\n2. 5 ta soʻz koʻrish\n3. 1 ta mashq bajarish'
                  : 'Open study material\nReview 5 words\nDo one exercise'
              }
            />
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setSheetOpen(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>
    </div>
  );
};
