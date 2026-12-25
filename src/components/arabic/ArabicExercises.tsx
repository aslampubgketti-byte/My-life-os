import React, {useMemo, useState} from 'react';
import {CheckCircle2, ListChecks, RotateCcw, XCircle} from 'lucide-react';
import {AppDataState, ArabicLevel} from '../../types';
import {ARABIC_EXERCISE_BANK, ARABIC_LEVELS} from '../../data/arabicAcademyData';
import {recordArabicStudy} from '../../lib/arabicUtils';
import {genId, todayISO} from '../../lib/utils';
import {Card, primaryBtnCls, secondaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

export const ArabicExercises: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const ar = state.arabicAcademy;
  const today = todayISO();

  const [levelFilter, setLevelFilter] = useState<'all' | ArabicLevel>('all');
  const [idx, setIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [orderTokens, setOrderTokens] = useState<string[]>([]);
  const [matchSelectedAr, setMatchSelectedAr] = useState<string | null>(null);
  const [matchedPairs, setMatchedPairs] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<'idle' | 'correct' | 'wrong'>('idle');

  const items = useMemo(
    () => ARABIC_EXERCISE_BANK.filter((ex) => levelFilter === 'all' || ex.level === levelFilter),
    [levelFilter],
  );
  const current = items[idx % Math.max(1, items.length)];

  const stats = useMemo(() => {
    const total = ar.exerciseAttempts.length;
    const correct = ar.exerciseAttempts.filter((a) => a.correct).length;
    return {total, correct, pct: total > 0 ? Math.round((correct / total) * 100) : 0};
  }, [ar.exerciseAttempts]);

  const resetExerciseState = () => {
    setSelectedOption('');
    setOrderTokens([]);
    setMatchSelectedAr(null);
    setMatchedPairs({});
    setChecked('idle');
  };

  const logAttempt = (isCorrect: boolean) => {
    if (!current) return;
    setChecked(isCorrect ? 'correct' : 'wrong');
    onUpdate((prev) =>
      recordArabicStudy(
        {
          ...prev,
          arabicAcademy: {
            ...prev.arabicAcademy,
            exerciseAttempts: [
              ...prev.arabicAcademy.exerciseAttempts,
              {
                id: genId('arex'),
                exerciseId: current.id,
                type: current.type,
                level: current.level,
                skill: current.skill,
                correct: isCorrect,
                date: today,
                createdAt: new Date().toISOString(),
              },
            ],
          },
        },
        current.skill,
        2,
        isCorrect ? 10 : 3,
        {correct: isCorrect ? 1 : 0, total: 1},
      ),
    );
  };

  const checkAnswer = () => {
    if (!current) return;
    if (current.type === 'ordering') {
      const built = orderTokens.join(' ').trim();
      logAttempt(built === current.correctAnswer.trim());
    } else if (current.type === 'matching' && current.pairs) {
      const allMatched = current.pairs.every((p) => matchedPairs[p.ar] === p.uz);
      logAttempt(allMatched);
    } else {
      logAttempt(selectedOption === current.correctAnswer);
    }
  };

  const handleNext = () => {
    setIdx((n) => (n + 1) % Math.max(1, items.length));
    resetExerciseState();
  };

  const shuffledUz = useMemo(() => {
    if (!current?.pairs) return [];
    return [...current.pairs].map((p) => p.uz).reverse();
  }, [current]);

  if (!current) {
    return (
      <Card className="p-6 text-center space-y-3">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {lang === 'uz' ? 'Bu daraja uchun mashqlar topilmadi.' : 'No exercises for this level yet.'}
        </p>
        <button type="button" onClick={() => setLevelFilter('all')} className={secondaryBtnCls}>
          {lang === 'uz' ? 'Barcha mashqlarni koʻrsatish' : 'Show all exercises'}
        </button>
      </Card>
    );
  }

  const availableOrderTokens = (current.tokens || []).filter((t) => !orderTokens.includes(t));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <ListChecks className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
            {lang === 'uz' ? 'Interaktiv mashqlar' : 'Interactive Exercises'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
            {lang === 'uz'
              ? `Natija: ${stats.correct} / ${stats.total} (${stats.pct}%)`
              : `Accuracy: ${stats.correct} / ${stats.total} (${stats.pct}%)`}
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => {
              setLevelFilter('all');
              setIdx(0);
              resetExerciseState();
            }}
            className={`min-h-[34px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
              levelFilter === 'all'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'glass-card text-slate-600 dark:text-slate-300'
            }`}
          >
            {lang === 'uz' ? 'Barchasi' : 'All'}
          </button>
          {ARABIC_LEVELS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => {
                setLevelFilter(lvl);
                setIdx(0);
                resetExerciseState();
              }}
              className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium cursor-pointer ${
                levelFilter === lvl
                  ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                  : 'glass-card text-slate-600 dark:text-slate-300'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      <Card className="p-5 space-y-5">
        <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
          <span>
            {current.level} · {current.skill} · {current.type}
          </span>
          <span className="tabular-nums">
            {(idx % items.length) + 1} / {items.length}
          </span>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{current.promptUz}</p>
          {current.promptAr && (
            <p className="rtl-arabic text-3xl text-slate-900 dark:text-slate-100 py-1" dir="rtl">
              {current.promptAr}
            </p>
          )}
        </div>

        {/* MCQ / Fill blank / Translation / Grammar fix / Vocab recall */}
        {current.options && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {current.options.map((opt) => {
              const active = selectedOption === opt;
              const isArabicOpt = /[\u0600-\u06FF]/.test(opt);
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => {
                    if (checked === 'idle') setSelectedOption(opt);
                  }}
                  dir={isArabicOpt ? 'rtl' : 'ltr'}
                  className={`min-h-[48px] px-4 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                    isArabicOpt ? 'font-arabic text-xl' : ''
                  } ${
                    active
                      ? 'bg-[#159B73]/15 dark:bg-[#36C99A]/15 border-[var(--lg-accent)] text-[#159B73] dark:text-[#36C99A] dark:bg-emerald-500/20 dark:border-emerald-400 dark:text-emerald-200'
                      : 'border-slate-200 dark:border-white/[0.09] text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        )}

        {/* Ordering */}
        {current.type === 'ordering' && (
          <div className="space-y-3">
            <div
              className="min-h-[56px] p-3 rounded-xl bg-slate-50 dark:bg-[#0B0D10] border border-dashed border-slate-300 dark:border-white/[0.09] flex flex-wrap gap-2 items-center"
              dir="rtl"
            >
              {orderTokens.length === 0 && (
                <span className="text-xs text-slate-400" dir="ltr">
                  {lang === 'uz' ? 'Pastdagi soʻzlarni tartib bilan bosing...' : 'Tap words below in order...'}
                </span>
              )}
              {orderTokens.map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => {
                    if (checked === 'idle') setOrderTokens((p) => p.filter((x) => x !== tok));
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)] font-arabic text-xl cursor-pointer"
                >
                  {tok}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2" dir="rtl">
              {availableOrderTokens.map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => {
                    if (checked === 'idle') setOrderTokens((p) => [...p, tok]);
                  }}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/[0.09] glass-surface font-arabic text-xl text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
                >
                  {tok}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Matching */}
        {current.type === 'matching' && current.pairs && (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2" dir="rtl">
              {current.pairs.map((p) => {
                const done = Boolean(matchedPairs[p.ar]);
                const active = matchSelectedAr === p.ar;
                return (
                  <button
                    key={p.ar}
                    type="button"
                    onClick={() => setMatchSelectedAr(p.ar)}
                    className={`w-full min-h-[46px] px-3 rounded-xl border font-arabic text-xl cursor-pointer ${
                      done
                        ? 'bg-emerald-500/15 border-emerald-500 text-emerald-800 dark:text-emerald-200'
                        : active
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
                        : 'border-slate-200 dark:border-white/[0.09] text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {p.ar}
                  </button>
                );
              })}
            </div>
            <div className="space-y-2">
              {shuffledUz.map((uz) => {
                const pairedKey = Object.keys(matchedPairs).find((k) => matchedPairs[k] === uz);
                return (
                  <button
                    key={uz}
                    type="button"
                    onClick={() => {
                      if (!matchSelectedAr) return;
                      setMatchedPairs((prev) => ({...prev, [matchSelectedAr]: uz}));
                      setMatchSelectedAr(null);
                    }}
                    className={`w-full min-h-[46px] px-3 rounded-xl border text-xs font-medium cursor-pointer ${
                      pairedKey
                        ? 'bg-emerald-500/15 border-emerald-500 text-emerald-800 dark:text-emerald-200'
                        : 'border-slate-200 dark:border-white/[0.09] text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {uz}
                    {pairedKey ? ` ✓` : ''}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Feedback */}
        {checked !== 'idle' && (
          <div
            className={`p-3.5 rounded-xl border text-xs space-y-1 ${
              checked === 'correct'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                : 'bg-red-500/10 border-red-500/30 text-red-800 dark:text-red-300'
            }`}
          >
            <p className="font-semibold flex items-center gap-1.5">
              {checked === 'correct' ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              {checked === 'correct'
                ? lang === 'uz'
                  ? 'Toʻgʻri javob! (+10 XP)'
                  : 'Correct! (+10 XP)'
                : lang === 'uz'
                ? `Xato. Toʻgʻri javob: ${current.correctAnswer}`
                : `Incorrect. Correct answer: ${current.correctAnswer}`}
            </p>
            <p>{current.explanationUz}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button type="button" onClick={resetExerciseState} className={secondaryBtnCls}>
            <RotateCcw className="w-4 h-4" />
            {lang === 'uz' ? 'Tozalash' : 'Reset'}
          </button>
          {checked === 'idle' ? (
            <button
              type="button"
              onClick={checkAnswer}
              disabled={
                (current.options && !selectedOption) ||
                (current.type === 'ordering' && orderTokens.length === 0) ||
                (current.type === 'matching' && Object.keys(matchedPairs).length < (current.pairs?.length || 0))
              }
              className={primaryBtnCls}
            >
              {lang === 'uz' ? 'Tekshirish' : 'Check answer'}
            </button>
          ) : (
            <button type="button" onClick={handleNext} className={primaryBtnCls}>
              {lang === 'uz' ? 'Keyingi mashq' : 'Next exercise'}
            </button>
          )}
        </div>
      </Card>
    </div>
  );
};
