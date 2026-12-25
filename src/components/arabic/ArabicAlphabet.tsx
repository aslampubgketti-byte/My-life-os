import React, {useEffect, useState} from 'react';
import {Check, Lock, Volume2, VolumeX} from 'lucide-react';
import {AppDataState} from '../../types';
import {ENRICHED_ARABIC_ALPHABET, READING_RULE_LESSONS} from '../../data/arabicAcademyData';
import {
  findArabicVoice,
  isRuleUnlocked,
  recordArabicStudy,
  speakArabicIfAvailable,
} from '../../lib/arabicUtils';
import {primaryBtnCls, secondaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

export const ArabicAlphabet: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const ar = state.arabicAcademy;

  const [sub, setSub] = useState<'letters' | 'rules'>('letters');
  const [selectedId, setSelectedId] = useState(ENRICHED_ARABIC_ALPHABET[0].id);
  const [hasArabicVoice, setHasArabicVoice] = useState(false);

  // Rule knowledge check state (gates advancing!)
  const [activeRuleId, setActiveRuleId] = useState(READING_RULE_LESSONS[0].id);
  const [pickedOpt, setPickedOpt] = useState<number | null>(null);
  const [checkResult, setCheckResult] = useState<'idle' | 'correct' | 'wrong'>('idle');

  useEffect(() => {
    const check = () => setHasArabicVoice(Boolean(findArabicVoice()));
    check();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', check);
      return () => window.speechSynthesis.removeEventListener?.('voiceschanged', check);
    }
  }, []);

  const letter =
    ENRICHED_ARABIC_ALPHABET.find((l) => l.id === selectedId) || ENRICHED_ARABIC_ALPHABET[0];
  const isLearned = state.arabicLearnedLetters.includes(letter.id);

  const activeRule =
    READING_RULE_LESSONS.find((r) => r.id === activeRuleId) || READING_RULE_LESSONS[0];
  const ruleDone = ar.completedRuleIds.includes(activeRule.id);

  const toggleLetterLearned = () => {
    onUpdate((prev) => {
      const has = prev.arabicLearnedLetters.includes(letter.id);
      const nextLetters = has
        ? prev.arabicLearnedLetters.filter((x) => x !== letter.id)
        : [...prev.arabicLearnedLetters, letter.id];
      const updated = {...prev, arabicLearnedLetters: nextLetters};
      return has ? updated : recordArabicStudy(updated, 'alphabet', 2, 10, {correct: 1, total: 1});
    });
  };

  const submitRuleCheck = () => {
    if (pickedOpt === null) return;
    const isCorrect = pickedOpt === activeRule.checkQuestion.correctIdx;
    setCheckResult(isCorrect ? 'correct' : 'wrong');
    if (isCorrect) {
      onUpdate((prev) => {
        const nextCompleted = Array.from(
          new Set([...prev.arabicAcademy.completedRuleIds, activeRule.id]),
        );
        const curIdx = READING_RULE_LESSONS.findIndex((r) => r.id === activeRule.id);
        const nextLesson = READING_RULE_LESSONS[curIdx + 1]?.id ?? activeRule.id;
        return recordArabicStudy(
          {
            ...prev,
            arabicAcademy: {
              ...prev.arabicAcademy,
              completedRuleIds: nextCompleted,
              currentLessonId: nextLesson,
            },
          },
          'alphabet',
          3,
          20,
          {correct: 1, total: 1},
        );
      });
    } else {
      onUpdate((prev) => recordArabicStudy(prev, 'alphabet', 1, 2, {correct: 0, total: 1}));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="glass-surface inline-flex p-1 rounded-2xl">
          <button
            type="button"
            onClick={() => setSub('letters')}
            className={`min-h-[38px] px-4 rounded-xl text-xs font-medium cursor-pointer ${
              sub === 'letters'
                ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {lang === 'uz' ? '28 ta harf' : '28 Letters'} ({state.arabicLearnedLetters.length}/28)
          </button>
          <button
            type="button"
            onClick={() => setSub('rules')}
            className={`min-h-[38px] px-4 rounded-xl text-xs font-medium cursor-pointer ${
              sub === 'rules'
                ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {lang === 'uz' ? 'Harakat va qoidalar' : 'Harakat & Rules'} ({ar.completedRuleIds.length}/{READING_RULE_LESSONS.length})
          </button>
        </div>

        <span className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
          {hasArabicVoice ? <Volume2 className="w-3.5 h-3.5 text-emerald-600" /> : <VolumeX className="w-3.5 h-3.5" />}
          {hasArabicVoice
            ? lang === 'uz'
              ? 'Qurilma arabcha ovozi tayyor'
              : 'Device Arabic voice available'
            : lang === 'uz'
            ? 'Qurilmada arabcha TTS ovozi topilmadi'
            : 'No Arabic TTS voice installed'}
        </span>
      </div>

      {sub === 'letters' ? (
        <div className="space-y-4">
          {/* Selected Letter Card */}
          <div className="arabic-hero-ambient rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  {letter.nameUz}{' '}
                  <span className="text-sm font-normal text-slate-500">({letter.translit})</span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {lang === 'uz' ? letter.makhrajUz : letter.makhrajEn}
                </p>
                <p className="text-xs text-amber-800 dark:text-amber-300 font-medium">
                  {letter.nonConnector
                    ? lang === 'uz'
                      ? 'Ulanish qoidasi: Keyingi harfga ULANMAYDI (faqat oldingisiga ulanadi).'
                      : 'Connection rule: Non-connector (does not join the following letter).'
                    : lang === 'uz'
                    ? 'Ulanish qoidasi: Ikki tomondan ulanadi.'
                    : 'Connection rule: Connects on both sides.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {hasArabicVoice && (
                  <button
                    type="button"
                    onClick={() => speakArabicIfAvailable(letter.exampleWord, 0.8)}
                    className={secondaryBtnCls}
                  >
                    <Volume2 className="w-4 h-4" />
                    {lang === 'uz' ? 'Tinglash' : 'Listen'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleLetterLearned}
                  className={isLearned ? primaryBtnCls : secondaryBtnCls}
                >
                  <Check className="w-4 h-4" />
                  {isLearned
                    ? lang === 'uz'
                      ? 'Oʻzlashtirildi'
                      : 'Learned'
                    : lang === 'uz'
                    ? 'Oʻrgandim'
                    : 'Mark learned'}
                </button>
              </div>
            </div>

            {/* 4 Forms RTL */}
            <div className="grid grid-cols-4 gap-2" dir="rtl">
              {[
                {label: lang === 'uz' ? 'Alohida' : 'Isolated', val: letter.isolated},
                {label: lang === 'uz' ? 'Boshida' : 'Initial', val: letter.initial},
                {label: lang === 'uz' ? 'Oʻrtada' : 'Medial', val: letter.medial},
                {label: lang === 'uz' ? 'Oxirida' : 'Final', val: letter.final},
              ].map((form) => (
                <div
                  key={form.label}
                  className="rounded-2xl bg-white/75 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/10 py-3 px-2 text-center"
                >
                  <p className="arabic-inline text-4xl sm:text-5xl text-slate-900 dark:text-white leading-tight py-1">
                    {form.val}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{form.label}</p>
                </div>
              ))}
            </div>

            {/* Example Word */}
            <div className="rounded-2xl bg-white/65 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.08] p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'uz' ? 'Misol soʻz' : 'Example word'}
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                  {lang === 'uz' ? letter.exampleMeaningUz : letter.exampleMeaningEn}{' '}
                  <span className="font-normal text-slate-500">({letter.exampleTranslit})</span>
                </p>
              </div>
              <p className="rtl-arabic text-3xl text-slate-900 dark:text-white">{letter.exampleWord}</p>
            </div>
          </div>

          {/* 28 Letter Selector Grid RTL */}
          <div className="glass-surface rounded-3xl p-4 sm:p-5">
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2" dir="rtl">
              {ENRICHED_ARABIC_ALPHABET.map((l) => {
                const learned = state.arabicLearnedLetters.includes(l.id);
                const active = l.id === letter.id;
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setSelectedId(l.id)}
                    aria-label={l.nameUz}
                    className={`min-h-[54px] rounded-2xl border flex flex-col items-center justify-center transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)] dark:border-emerald-400/50'
                        : learned
                        ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-900 dark:text-emerald-200'
                        : 'bg-white/50 dark:bg-white/[0.03] border-slate-200/80 dark:border-white/[0.08] text-slate-900 dark:text-slate-100 hover:bg-slate-100/70'
                    }`}
                  >
                    <span className="arabic-inline text-2xl leading-none">{l.isolated}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          {/* Sequential Lesson List */}
          <div className="glass-surface rounded-3xl p-4 space-y-1.5">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-2 pb-1">
              {lang === 'uz'
                ? 'Keyingi dars oldingi sinovdan oʻtgach ochiladi'
                : 'Lessons unlock sequentially after passing the check'}
            </p>
            {READING_RULE_LESSONS.map((rule, idx) => {
              const unlocked = isRuleUnlocked(ar, rule.id);
              const done = ar.completedRuleIds.includes(rule.id);
              const active = rule.id === activeRule.id;
              return (
                <button
                  key={rule.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => {
                    setActiveRuleId(rule.id);
                    setPickedOpt(null);
                    setCheckResult('idle');
                  }}
                  className={`w-full min-h-[46px] px-3 rounded-2xl flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                    !unlocked
                      ? 'opacity-45 cursor-not-allowed text-slate-500'
                      : active
                      ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)] cursor-pointer'
                      : done
                      ? 'bg-emerald-500/10 text-emerald-900 dark:text-emerald-200 cursor-pointer'
                      : 'hover:bg-slate-100/80 dark:hover:bg-white/[0.05] text-slate-800 dark:text-slate-200 cursor-pointer'
                  }`}
                >
                  <span className="truncate font-medium">
                    {idx + 1}. {lang === 'uz' ? rule.titleUz : rule.titleEn}
                  </span>
                  {!unlocked ? (
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                  ) : done ? (
                    <Check className="w-3.5 h-3.5 shrink-0" />
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Active Rule Lesson + Required Knowledge Check */}
          <div className="lg:col-span-2 glass-surface rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {lang === 'uz' ? activeRule.titleUz : activeRule.titleEn}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                  {lang === 'uz' ? activeRule.explanationUz : activeRule.explanationEn}
                </p>
              </div>
              <span className="rtl-arabic text-4xl text-emerald-800 dark:text-emerald-300 shrink-0">
                {activeRule.symbol}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {activeRule.examples.map((ex, i) => (
                <div
                  key={i}
                  className="rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] p-3.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-medium text-slate-800 dark:text-slate-200">{ex.uz}</p>
                    <p className="text-[11px] text-slate-500">{ex.translit}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rtl-arabic text-2xl text-slate-900 dark:text-white">{ex.ar}</span>
                    {hasArabicVoice && (
                      <button
                        type="button"
                        onClick={() => speakArabicIfAvailable(ex.ar, 0.8)}
                        aria-label="Listen example"
                        className="min-w-[32px] min-h-[32px] rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 flex items-center justify-center cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Required Check */}
            <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-4 space-y-3">
              <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                {lang === 'uz' ? 'Bilimni tekshirish (majburiy)' : 'Required knowledge check'}
              </p>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                {lang === 'uz' ? activeRule.checkQuestion.promptUz : activeRule.checkQuestion.promptEn}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {activeRule.checkQuestion.options.map((opt, idx) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setPickedOpt(idx);
                      setCheckResult('idle');
                    }}
                    className={`min-h-[42px] px-3 rounded-xl text-xs font-medium border cursor-pointer ${
                      pickedOpt === idx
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
                disabled={pickedOpt === null}
                onClick={submitRuleCheck}
                className={primaryBtnCls}
              >
                {lang === 'uz' ? 'Tekshirish' : 'Check answer'}
              </button>

              {checkResult !== 'idle' && (
                <p
                  className={`text-xs font-medium leading-relaxed ${
                    checkResult === 'correct'
                      ? 'text-emerald-800 dark:text-emerald-300'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {checkResult === 'correct'
                    ? `✓ ${activeRule.checkQuestion.explanationUz}`
                    : lang === 'uz'
                    ? 'Hali toʻgʻri emas. Tushuntirishni qayta oʻqib urinib koʻring.'
                    : 'Not quite. Re-read the explanation and try again.'}
                </p>
              )}
              {ruleDone && (
                <p className="text-xs text-emerald-700 dark:text-emerald-400">
                  {lang === 'uz'
                    ? 'Bu dars yakunlandi — keyingi qoida ochildi.'
                    : 'Lesson completed — next reading rule is unlocked.'}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
