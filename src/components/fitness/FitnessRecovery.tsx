import React, {useMemo, useState} from 'react';
import {AlertTriangle, Check, Moon, Save} from 'lucide-react';
import {AppDataState, RecoveryLogEntry} from '../../types';
import {genId, todayISO} from '../../lib/utils';
import {inputCls, labelCls, primaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

const MOBILITY_PROMPTS = {
  uz: [
    '5 daqiqa boʻyin va yelka aylanma harakatlari',
    'Yengil koʻkrak va orqa choʻzilish (Cat–Cow)',
    'Son va boldir mushaklarini yengil choʻzish',
    'Tinch chuqur nafas olish mashqi (2–3 daqiqa)',
  ],
  en: [
    '5 min gentle neck & shoulder mobility',
    'Light thoracic & spine cat–cow sequence',
    'Easy hip flexor & calf stretch',
    'Calm nasal breathing reset (2–3 min)',
  ],
};

export const FitnessRecovery: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const today = todayISO();

  const [selectedDate, setSelectedDate] = useState(today);
  const existing = state.fitness.recoveryLogs.find((r) => r.date === selectedDate);

  const [isRestDay, setIsRestDay] = useState<boolean>(existing?.isRestDay ?? false);
  const [sleepHours, setSleepHours] = useState<string>(
    existing?.sleepHours !== undefined ? String(existing.sleepHours) : '',
  );
  const [energyLevel, setEnergyLevel] = useState<number>(existing?.energyLevel ?? 3);
  const [sorenessNote, setSorenessNote] = useState<string>(existing?.sorenessNote ?? '');
  const [mobilityDone, setMobilityDone] = useState<boolean>(existing?.mobilityDone ?? false);
  const [painFlag, setPainFlag] = useState<boolean>(existing?.painFlag ?? false);
  const [notes, setNotes] = useState<string>(existing?.notes ?? '');
  const [savedNotice, setSavedNotice] = useState(false);

  const loadDate = (date: string) => {
    setSelectedDate(date);
    const found = state.fitness.recoveryLogs.find((r) => r.date === date);
    setIsRestDay(found?.isRestDay ?? false);
    setSleepHours(found?.sleepHours !== undefined ? String(found.sleepHours) : '');
    setEnergyLevel(found?.energyLevel ?? 3);
    setSorenessNote(found?.sorenessNote ?? '');
    setMobilityDone(found?.mobilityDone ?? false);
    setPainFlag(found?.painFlag ?? false);
    setNotes(found?.notes ?? '');
    setSavedNotice(false);
  };

  const recentLogs = useMemo(
    () => [...state.fitness.recoveryLogs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7),
    [state.fitness.recoveryLogs],
  );

  const handleSave = () => {
    const parsedSleep = sleepHours.trim() ? Math.max(0, Math.min(24, Number(sleepHours))) : undefined;
    const entry: RecoveryLogEntry = {
      id: existing?.id || genId('rec'),
      date: selectedDate,
      isRestDay,
      sleepHours: Number.isFinite(parsedSleep) ? parsedSleep : undefined,
      energyLevel,
      sorenessNote: sorenessNote.trim() || undefined,
      mobilityDone,
      painFlag,
      notes: notes.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };

    onUpdate((prev) => ({
      ...prev,
      fitness: {
        ...prev.fitness,
        recoveryLogs: [
          entry,
          ...prev.fitness.recoveryLogs.filter((r) => r.date !== selectedDate),
        ],
      },
    }));
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="space-y-4">
      {painFlag && (
        <div className="rounded-3xl border border-amber-500/40 bg-amber-500/12 p-4 sm:p-5 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs leading-relaxed text-amber-950 dark:text-amber-100">
            <p className="font-semibold">
              {lang === 'uz'
                ? 'Ogʻriq ustidan mashgʻulot qilmang'
                : 'Never train through pain or injury'}
            </p>
            <p>
              {lang === 'uz'
                ? 'Oʻtkir, davomli yoki boʻgʻimdagi ogʻriq sezilganda dam oling. Zarur boʻlsa, malakali shifokor yoki fizioterapevtga murojaat qiling.'
                : 'If you experience sharp, persistent, or joint pain, rest and consult a qualified healthcare professional.'}
            </p>
          </div>
        </div>
      )}

      <div className="glass-surface rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <Moon className="w-4 h-4 text-amber-600 dark:text-amber-300" />
              {lang === 'uz' ? 'Tiklanish va dam olish jurnali' : 'Recovery & rest journal'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'uz'
                ? 'Uyqu, energiya va mushak holatini qayd eting.'
                : 'Track sleep duration, subjective energy, and soreness.'}
            </p>
          </div>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => loadDate(e.target.value)}
            className="min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/10 text-xs tabular-nums"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>
              {lang === 'uz' ? 'Uyqu davomiyligi (soat)' : 'Sleep duration (hours)'}
            </label>
            <input
              type="number"
              min={0}
              max={24}
              step="0.5"
              value={sleepHours}
              onChange={(e) => setSleepHours(e.target.value)}
              placeholder="7.5"
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>
              {lang === 'uz' ? 'Subyektiv energiya (1–5)' : 'Energy level (1–5)'}
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => setEnergyLevel(lv)}
                  className={`min-h-[44px] rounded-xl text-sm font-semibold tabular-nums border cursor-pointer transition-colors ${
                    energyLevel === lv
                      ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)] dark:border-emerald-400/50'
                      : 'bg-slate-50 dark:bg-white/[0.04] border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {lv}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <label className="flex items-center gap-2.5 rounded-2xl border border-slate-200 dark:border-white/10 p-3.5 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={isRestDay}
              onChange={(e) => setIsRestDay(e.target.checked)}
              className="w-4 h-4 accent-[var(--lg-accent)]"
            />
            {lang === 'uz' ? 'Dam olish kuni' : 'Rest day'}
          </label>
          <label className="flex items-center gap-2.5 rounded-2xl border border-slate-200 dark:border-white/10 p-3.5 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={mobilityDone}
              onChange={(e) => setMobilityDone(e.target.checked)}
              className="w-4 h-4 accent-[var(--lg-accent)]"
            />
            {lang === 'uz' ? 'Yengil mobillik bajarildi' : 'Gentle mobility done'}
          </label>
          <label className="flex items-center gap-2.5 rounded-2xl border border-amber-500/35 bg-amber-500/5 p-3.5 text-xs font-medium text-amber-900 dark:text-amber-200 cursor-pointer">
            <input
              type="checkbox"
              checked={painFlag}
              onChange={(e) => setPainFlag(e.target.checked)}
              className="w-4 h-4 accent-amber-600"
            />
            {lang === 'uz' ? 'Ogʻriq / noqulaylik bor' : 'Pain / discomfort flag'}
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>
              {lang === 'uz' ? 'Mushak charchogʻi / qattiqligi' : 'Soreness notes'}
            </label>
            <input
              type="text"
              value={sorenessNote}
              onChange={(e) => setSorenessNote(e.target.value)}
              placeholder={lang === 'uz' ? 'Masalan: oyoqlarda yengil charchoq' : 'e.g. mild leg fatigue'}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Umumiy izoh' : 'General notes'}</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={lang === 'uz' ? 'Kayfiyat, dam olish sifati...' : 'Stress, sleep quality...'}
              className={inputCls}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          {savedNotice && (
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
              <Check className="w-3.5 h-3.5" />
              {lang === 'uz' ? 'Saqlandi' : 'Saved'}
            </span>
          )}
          <button type="button" onClick={handleSave} className={primaryBtnCls}>
            <Save className="w-4 h-4" />
            {lang === 'uz' ? 'Holatni saqlash' : 'Save recovery log'}
          </button>
        </div>
      </div>

      {/* Gentle Mobility Checklist */}
      <div className="glass-surface rounded-3xl p-5 space-y-2.5">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
          {lang === 'uz' ? 'Yengil mobillik gʻoyalari' : 'Gentle mobility reminders'}
        </h3>
        <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
          {MOBILITY_PROMPTS[lang].map((line, i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400 shrink-0" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Recent Recovery Logs */}
      {recentLogs.length > 0 && (
        <div className="glass-surface rounded-3xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'uz' ? 'Soʻnggi 7 yozuv' : 'Recent recovery logs'}
          </h3>
          <div className="divide-y divide-slate-200/70 dark:divide-white/[0.07]">
            {recentLogs.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => loadDate(r.date)}
                className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:opacity-85 cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                    {r.date}
                    {r.isRestDay ? ` · ${lang === 'uz' ? 'Dam' : 'Rest'}` : ''}
                    {r.painFlag ? ` · ${lang === 'uz' ? 'Ogʻriq' : 'Pain'}` : ''}
                  </p>
                  {(r.sorenessNote || r.notes) && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {r.sorenessNote || r.notes}
                    </p>
                  )}
                </div>
                <span className="text-xs tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                  {r.sleepHours !== undefined ? `${r.sleepHours}h` : '—'} · {r.energyLevel ?? '—'}/5
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
