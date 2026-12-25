import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Pause, Play, Square, Trash2} from 'lucide-react';
import {AppDataState, FocusSession} from '../types';
import {genId, getWeekDates, todayISO} from '../lib/utils';
import {playSoftChime, triggerVibration} from '../lib/crypto';
import {copy} from '../lib/i18n';
import {Card, EmptyState, ProgressRing, inputCls, labelCls, primaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  initialLabel?: string;
}

export const FocusView: React.FC<Props> = ({state, onUpdate, initialLabel = ''}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const today = todayISO();
  const weekDates = useMemo(() => getWeekDates(today, state.settings.weekStartDay), [today, state.settings.weekStartDay]);

  const [durationMin, setDurationMin] = useState(25);
  const [customMin, setCustomMin] = useState('25');
  const [label, setLabel] = useState(initialLabel);
  const [breakReminder, setBreakReminder] = useState(true);

  const [active, setActive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [remainingSec, setRemainingSec] = useState(0);
  const [totalSec, setTotalSec] = useState(25 * 60);
  const [doneBanner, setDoneBanner] = useState('');

  // Store wall-clock end time so timer stays accurate across brief background switches
  const endTimeRef = useRef<number>(0);
  const finishedRef = useRef<boolean>(false);

  useEffect(() => {
    if (initialLabel) setLabel(initialLabel);
  }, [initialLabel]);

  const finishSession = (completed: boolean, elapsedSec: number) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const compMin = Math.max(1, Math.round(elapsedSec / 60));
    const entry: FocusSession = {
      id: genId('foc'),
      date: todayISO(),
      startedAt: new Date(Date.now() - elapsedSec * 1000).toISOString(),
      durationMin: Math.round(totalSec / 60),
      completedMin: compMin,
      label: label.trim() || (lang === 'uz' ? 'Chuqur diqqat' : 'Deep Focus'),
      completed,
    };
    onUpdate((prev) => ({...prev, focusSessions: [entry, ...prev.focusSessions]}));
    setActive(false);
    setPaused(false);
    setRemainingSec(0);
    if (completed) {
      playSoftChime(state.settings.soundEnabled);
      triggerVibration(state.settings.vibrationEnabled, [180, 80, 180]);
      setDoneBanner(
        breakReminder
          ? lang === 'uz'
            ? 'Sessiya tugadi! 5 daqiqa tanaffus qiling va suv iching.'
            : 'Session complete! Take a 5-minute break and drink water.'
          : lang === 'uz'
          ? 'Sessiya muvaffaqiyatli yakunlandi.'
          : 'Focus session completed.',
      );
    }
  };

  useEffect(() => {
    if (!active || paused) return;
    const tick = () => {
      const left = Math.max(0, Math.round((endTimeRef.current - Date.now()) / 1000));
      setRemainingSec(left);
      if (left <= 0) {
        finishSession(true, totalSec);
      }
    };
    const id = window.setInterval(tick, 500);
    const onVis = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [active, paused, totalSec]);

  const startFocus = () => {
    const mins = Math.max(1, Math.min(240, durationMin));
    const secs = mins * 60;
    setTotalSec(secs);
    setRemainingSec(secs);
    endTimeRef.current = Date.now() + secs * 1000;
    finishedRef.current = false;
    setDoneBanner('');
    setPaused(false);
    setActive(true);
  };

  const togglePause = () => {
    if (!paused) {
      setPaused(true);
    } else {
      endTimeRef.current = Date.now() + remainingSec * 1000;
      setPaused(false);
    }
  };

  const stopFocus = () => {
    const elapsed = Math.max(0, totalSec - remainingSec);
    if (elapsed >= 60) {
      finishSession(false, elapsed);
    } else {
      setActive(false);
      setPaused(false);
      setRemainingSec(0);
    }
  };

  const todayMin = state.focusSessions.filter((f) => f.date === today).reduce((s, f) => s + f.completedMin, 0);
  const weekMin = state.focusSessions.filter((f) => weekDates.includes(f.date)).reduce((s, f) => s + f.completedMin, 0);
  const pct = active && totalSec > 0 ? Math.round(((totalSec - remainingSec) / totalSec) * 100) : 0;

  // Distraction-free full-screen focus overlay
  if (active) {
    const mm = String(Math.floor(remainingSec / 60)).padStart(2, '0');
    const ss = String(remainingSec % 60).padStart(2, '0');
    return (
      <div className="fixed inset-0 z-50 bg-[#0E1116] text-slate-100 flex flex-col items-center justify-center p-6 gap-8">
        <p className="text-sm font-medium text-slate-400 text-center max-w-sm">
          {label.trim() || (lang === 'uz' ? 'Chuqur diqqat sessiyasi' : 'Deep Focus Session')}
        </p>

        <div className="relative flex items-center justify-center">
          <ProgressRing percent={pct} size={220} stroke={10} />
          <div className="absolute inset-0 flex items-center justify-center bg-[#0E1116]/90 rounded-full m-4">
            <span className="font-mono text-5xl font-semibold tabular-nums tracking-tight text-white">
              {mm}:{ss}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={togglePause}
            className="min-h-[48px] px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            {paused ? (lang === 'uz' ? 'Davom etish' : 'Resume') : lang === 'uz' ? 'Pauza' : 'Pause'}
          </button>
          <button
            type="button"
            onClick={stopFocus}
            className="min-h-[48px] px-6 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Square className="w-4 h-4" />
            {lang === 'uz' ? 'Toʻxtatish' : 'Stop'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {lang === 'uz'
            ? 'Chalgʻimasdan ishlash taymeri · Boshqa ilovalarni bloklamaydi (Android ruxsati talab qiladi)'
            : 'Distraction-free timer · Does not block other Android apps natively'}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
          {lang === 'uz' ? 'Chuqur diqqat (Deep Focus)' : 'Deep Focus Mode'}
        </h1>
      </div>

      {doneBanner && (
        <div className="p-4 rounded-2xl bg-[var(--lg-accent-soft)] border border-[var(--lg-accent-border)] text-sm text-[var(--lg-accent)]">
          {doneBanner}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'uz' ? 'Bugun' : 'Today'}</p>
          <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">{todayMin} {t.minutesShort}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'uz' ? 'Shu hafta' : 'This week'}</p>
          <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">{weekMin} {t.minutesShort}</p>
        </Card>
      </div>

      <Card className="p-5 space-y-4">
        <div className="grid grid-cols-4 gap-2">
          {[25, 45, 60].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setDurationMin(m);
                setCustomMin(String(m));
              }}
              className={`min-h-[44px] rounded-xl text-sm font-medium tabular-nums border cursor-pointer ${
                durationMin === m
                  ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                  : 'border-slate-200 dark:border-white/[0.09] text-slate-700 dark:text-slate-300'
              }`}
            >
              {m} {t.minutesShort}
            </button>
          ))}
          <input
            type="number"
            min={1}
            max={240}
            aria-label="Custom duration minutes"
            className={`${inputCls} text-center tabular-nums`}
            value={customMin}
            onChange={(e) => {
              setCustomMin(e.target.value);
              const n = Number(e.target.value);
              if (n >= 1 && n <= 240) setDurationMin(n);
            }}
          />
        </div>

        <div>
          <label className={labelCls}>{lang === 'uz' ? 'Sessiya nomi / Vazifa' : 'Session label / Task'}</label>
          <input
            className={inputCls}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={lang === 'uz' ? 'Masalan: Ingliz tili grammatikasi' : 'e.g. English grammar practice'}
          />
        </div>

        <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
          <input type="checkbox" checked={breakReminder} onChange={(e) => setBreakReminder(e.target.checked)} className="w-4 h-4 accent-[var(--lg-accent)]" />
          {lang === 'uz' ? 'Tugaganda tanaffus eslatmasini koʻrsatish' : 'Show break reminder when finished'}
        </label>

        <button type="button" onClick={startFocus} className={`${primaryBtnCls} w-full`}>
          <Play className="w-4 h-4" />
          {lang === 'uz' ? `${durationMin} daqiqalik fokusni boshlash` : `Start ${durationMin} min focus`}
        </button>
      </Card>

      <Card className="p-5 space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {lang === 'uz' ? 'Sessiyalar tarixi' : 'Session History'}
        </h2>
        {state.focusSessions.length === 0 ? (
          <EmptyState title={t.noData} />
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.08]">
            {state.focusSessions.slice(0, 15).map((f) => (
              <li key={f.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{f.label}</p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {f.date} · {f.completedMin} {t.minutesShort} · {f.completed ? (lang === 'uz' ? 'Yakunlandi' : 'Completed') : lang === 'uz' ? 'Qisman' : 'Partial'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdate((prev) => ({...prev, focusSessions: prev.focusSessions.filter((x) => x.id !== f.id)}))}
                  className="p-2 text-slate-400 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
};
