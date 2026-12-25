import React, {useMemo, useState} from 'react';
import {Check} from 'lucide-react';
import {AppDataState, ArabicLevel} from '../../types';
import {ARABIC_GRAMMAR_LESSONS, ARABIC_LEVELS} from '../../data/arabicAcademyData';
import {recordArabicStudy} from '../../lib/arabicUtils';
import {primaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

export const ArabicGrammar: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const ar = state.arabicAcademy;

  const [branch, setBranch] = useState<'all' | 'nahw' | 'sarf'>('all');
  const [levelFilter, setLevelFilter] = useState<'all' | ArabicLevel>('all');
  const [selectedId, setSelectedId] = useState(ARABIC_GRAMMAR_LESSONS[0].id);
  const [picked, setPicked] = useState<number | null>(null);
  const [result, setResult] = useState<'idle' | 'correct' | 'wrong'>('idle');

  const filtered = useMemo(() => {
    return ARABIC_GRAMMAR_LESSONS.filter((l) => {
      if (branch !== 'all' && l.branch !== branch) return false;
      if (levelFilter !== 'all' && l.level !== levelFilter) return false;
      return true;
    });
  }, [branch, levelFilter]);

  const active =
    filtered.find((l) => l.id === selectedId) || filtered[0] || ARABIC_GRAMMAR_LESSONS[0];
  const isDone = ar.completedGrammarIds.includes(active.id);

  const checkExercise = () => {
    if (picked === null) return;
    const ok = picked === active.exercise.correctIdx;
    setResult(ok ? 'correct' : 'wrong');
    onUpdate((prev) => {
      const nextIds = ok
        ? Array.from(new Set([...prev.arabicAcademy.completedGrammarIds, active.id]))
        : prev.arabicAcademy.completedGrammarIds;
      return recordArabicStudy(
        {
          ...prev,
          arabicAcademy: {...prev.arabicAcademy, completedGrammarIds: nextIds},
        },
        'grammar',
        ok ? 4 : 1,
        ok ? 20 : 3,
        {correct: ok ? 1 : 0, total: 1},
      );
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="glass-surface inline-flex p-1 rounded-2xl">
          {(
            [
              {id: 'all', uz: 'Barchasi', en: 'All'},
              {id: 'nahw', uz: 'Nahv (النحو)', en: 'Nahw'},
              {id: 'sarf', uz: 'Sarf (الصرف)', en: 'Sarf'},
            ] as const
          ).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBranch(b.id)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium cursor-pointer ${
                branch === b.id
                  ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {lang === 'uz' ? b.uz : b.en}
            </button>
          ))}
        </div>

        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value as 'all' | ArabicLevel)}
          className="min-h-[40px] px-3 rounded-xl bg-white/80 dark:bg-[#11151B]/85 border border-slate-200 dark:border-white/10 text-xs"
        >
          <option value="all">CEFR: A1–C2</option>
          {ARABIC_LEVELS.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        <div className="glass-surface rounded-3xl p-4 space-y-1.5 max-h-[65vh] overflow-y-auto">
          {filtered.map((item) => {
            const done = ar.completedGrammarIds.includes(item.id);
            const cur = item.id === active.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedId(item.id);
                  setPicked(null);
                  setResult('idle');
                }}
                className={`w-full px-3.5 py-2.5 rounded-2xl text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                  cur
                    ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                    : done
                    ? 'bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                    : 'hover:bg-slate-100/80 dark:hover:bg-white/[0.05] text-slate-800 dark:text-slate-200'
                }`}
              >
                <div className="min-w-0">
                  <p className="font-semibold truncate">{item.titleUz}</p>
                  <p className="text-[10px] opacity-80">
                    {item.level} · {item.branch === 'nahw' ? 'النحو' : 'الصرف'}
                  </p>
                </div>
                {done && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-2 glass-surface rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="space-y-1">
            <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
              {active.level} · {active.branch === 'nahw' ? 'Nahw (النحو)' : 'Sarf (الصرف)'}
              {isDone ? ` · ${lang === 'uz' ? 'Tugatilgan' : 'Completed'}` : ''}
            </p>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">{active.titleUz}</h2>
            <p className="rtl-arabic text-2xl text-emerald-800 dark:text-emerald-300">
              {active.titleAr}
            </p>
          </div>

          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            {active.explanationUz}
          </p>

          <div className="space-y-2.5">
            {active.examples.map((ex, i) => (
              <div
                key={i}
                className="rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] p-4 space-y-1"
              >
                <p className="rtl-arabic text-xl text-slate-900 dark:text-white">{ex.ar}</p>
                <p className="text-xs text-slate-500">{ex.translit}</p>
                <p className="text-xs font-medium text-slate-700 dark:text-slate-200">{ex.uz}</p>
              </div>
            ))}
          </div>

          {/* Interactive Exercise */}
          <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4 space-y-3">
            <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
              {lang === 'uz' ? 'Amaliy mashq' : 'Practice exercise'}
            </p>
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              {active.exercise.questionUz}
            </p>
            <div className="flex flex-wrap gap-2">
              {active.exercise.options.map((opt, idx) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    setPicked(idx);
                    setResult('idle');
                  }}
                  className={`min-h-[42px] px-4 rounded-xl text-sm border cursor-pointer ${
                    picked === idx
                      ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                      : 'bg-white dark:bg-[#0B0D10] border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={picked === null}
              onClick={checkExercise}
              className={primaryBtnCls}
            >
              {lang === 'uz' ? 'Javobni tekshirish' : 'Check answer'}
            </button>
            {result !== 'idle' && (
              <p
                className={`text-xs font-medium leading-relaxed ${
                  result === 'correct'
                    ? 'text-emerald-800 dark:text-emerald-300'
                    : 'text-red-700 dark:text-red-400'
                }`}
              >
                {result === 'correct'
                  ? `✓ ${active.exercise.explanationUz}`
                  : `${lang === 'uz' ? 'Notoʻgʻri.' : 'Incorrect.'} ${active.exercise.explanationUz}`}
              </p>
            )}
          </div>

          <div className="rounded-2xl bg-amber-500/8 border border-amber-500/20 p-3.5 text-xs text-amber-950 dark:text-amber-100">
            <span className="font-semibold">
              {lang === 'uz' ? 'Takrorlash savoli:' : 'Review question:'}{' '}
            </span>
            {active.reviewQuestionUz}
          </div>
        </div>
      </div>
    </div>
  );
};
