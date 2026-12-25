import React, {useMemo, useState} from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import {AppDataState, ArabicLevel} from '../../types';
import {
  ARABIC_GRAMMAR_LESSONS,
  ARABIC_LEVELS,
  ARABIC_PLACEMENT_TEST,
  ARABIC_VOCAB_BANK,
} from '../../data/arabicAcademyData';
import {
  evaluatePlacementAnswers,
  isCertificateEligible,
  recordArabicStudy,
} from '../../lib/arabicUtils';
import {genId, todayISO} from '../../lib/utils';
import {Card, primaryBtnCls, secondaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

type TestMode = 'overview' | 'placement' | 'level_exam' | 'skill';

interface QuizQuestion {
  id: string;
  promptUz: string;
  promptAr?: string;
  options: string[];
  correctIdx: number;
}

export const ArabicTests: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const ar = state.arabicAcademy;
  const today = todayISO();

  const [mode, setMode] = useState<TestMode>('overview');
  const [examLevel, setExamLevel] = useState<ArabicLevel>(ar.currentLevel);
  const [skillTarget, setSkillTarget] = useState<'vocabulary' | 'grammar'>('vocabulary');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submittedMsg, setSubmittedMsg] = useState('');

  const levelExamQuestions: QuizQuestion[] = useMemo(() => {
    const vocabQs = ARABIC_VOCAB_BANK.filter((v) => v.level === examLevel)
      .slice(0, 3)
      .map((v, i) => {
        const distractors = ARABIC_VOCAB_BANK.filter((d) => d.id !== v.id)
          .slice(i, i + 3)
          .map((d) => d.uz);
        const options = [v.uz, ...distractors].sort((a, b) => a.localeCompare(b));
        return {
          id: `ex-v-${v.id}`,
          promptUz: `«${v.arabic}» (${v.transliteration}) soʻzining maʼnosi qaysi?`,
          promptAr: v.arabic,
          options,
          correctIdx: options.indexOf(v.uz),
        };
      });

    const gramQs = ARABIC_GRAMMAR_LESSONS.filter((g) => g.level === examLevel)
      .slice(0, 3)
      .map((g) => ({
        id: `ex-g-${g.id}`,
        promptUz: g.exercise.questionUz,
        promptAr: g.titleAr,
        options: g.exercise.options,
        correctIdx: g.exercise.correctIdx,
      }));

    return [...vocabQs, ...gramQs];
  }, [examLevel]);

  const skillQuestions: QuizQuestion[] = useMemo(() => {
    if (skillTarget === 'vocabulary') {
      return ARABIC_VOCAB_BANK.slice(0, 6).map((v, i) => {
        const distractors = ARABIC_VOCAB_BANK.filter((d) => d.id !== v.id)
          .slice(i + 2, i + 5)
          .map((d) => d.uz);
        const options = [v.uz, ...distractors].sort((a, b) => a.localeCompare(b));
        return {
          id: `sk-v-${v.id}`,
          promptUz: `«${v.arabic}» nimani anglatadi?`,
          promptAr: v.arabic,
          options,
          correctIdx: options.indexOf(v.uz),
        };
      });
    }
    return ARABIC_GRAMMAR_LESSONS.slice(0, 6).map((g) => ({
      id: `sk-g-${g.id}`,
      promptUz: g.exercise.questionUz,
      promptAr: g.titleAr,
      options: g.exercise.options,
      correctIdx: g.exercise.correctIdx,
    }));
  }, [skillTarget]);

  const submitPlacement = () => {
    const res = evaluatePlacementAnswers(answers);
    const recordId = genId('arass');
    onUpdate((prev) =>
      recordArabicStudy(
        {
          ...prev,
          arabicAcademy: {
            ...prev.arabicAcademy,
            currentLevel: res.recommendedLevel,
            placementCompleted: true,
            placementScore: res.pct,
            assessmentResults: [
              {
                id: recordId,
                assessmentId: 'placement-v1',
                kind: 'placement',
                level: res.recommendedLevel,
                score: res.score,
                total: res.total,
                pct: res.pct,
                passed: true,
                recommendedLevel: res.recommendedLevel,
                date: today,
                createdAt: new Date().toISOString(),
              },
              ...prev.arabicAcademy.assessmentResults,
            ],
          },
        },
        'grammar',
        6,
        30,
        {correct: res.score, total: res.total},
      ),
    );
    setSubmittedMsg(
      lang === 'uz'
        ? `Natija: ${res.score}/${res.total} (${res.pct}%). Tavsiya etilgan boshlangʻich daraja: ${res.recommendedLevel}. (Bu rasmiy CEFR balli emas.)`
        : `Result: ${res.score}/${res.total} (${res.pct}%). Recommended starting level: ${res.recommendedLevel}. (Not an official CEFR score.)`,
    );
    setAnswers({});
    setMode('overview');
  };

  const submitLevelExam = () => {
    if (levelExamQuestions.length === 0) return;
    let score = 0;
    for (const q of levelExamQuestions) {
      if (answers[q.id] === q.correctIdx) score += 1;
    }
    const total = levelExamQuestions.length;
    const pct = Math.round((score / Math.max(1, total)) * 100);
    const passed = pct >= 75;
    const recordId = genId('arass');

    onUpdate((prev) => {
      const nextResults = [
        {
          id: recordId,
          assessmentId: `level-exam-${examLevel}`,
          kind: 'level_exam' as const,
          level: examLevel,
          score,
          total,
          pct,
          passed,
          date: today,
          createdAt: new Date().toISOString(),
        },
        ...prev.arabicAcademy.assessmentResults,
      ];
      return recordArabicStudy(
        {
          ...prev,
          arabicAcademy: {
            ...prev.arabicAcademy,
            assessmentResults: nextResults,
          },
        },
        'grammar',
        8,
        passed ? 40 : 10,
        {correct: score, total},
      );
    });

    setSubmittedMsg(
      passed
        ? lang === 'uz'
          ? `${examLevel} daraja imtihonidan oʻtdingiz: ${score}/${total} (${pct}%). Endi ichki tugallash sertifikatini olishingiz mumkin.`
          : `Passed ${examLevel} level exam: ${score}/${total} (${pct}%). Internal completion certificate unlocked.`
        : lang === 'uz'
        ? `${examLevel} daraja imtihoni: ${score}/${total} (${pct}%). Oʻtish chegarasi 75% — qayta tayyorlanib urinib koʻring.`
        : `${examLevel} level exam: ${score}/${total} (${pct}%). Passing threshold is 75%.`,
    );
    setAnswers({});
    setMode('overview');
  };

  const submitSkillTest = () => {
    let score = 0;
    for (const q of skillQuestions) {
      if (answers[q.id] === q.correctIdx) score += 1;
    }
    const total = skillQuestions.length;
    const pct = Math.round((score / Math.max(1, total)) * 100);
    onUpdate((prev) =>
      recordArabicStudy(
        {
          ...prev,
          arabicAcademy: {
            ...prev.arabicAcademy,
            assessmentResults: [
              {
                id: genId('arass'),
                assessmentId: `skill-${skillTarget}`,
                kind: 'skill',
                level: ar.currentLevel,
                skill: skillTarget,
                score,
                total,
                pct,
                passed: pct >= 70,
                date: today,
                createdAt: new Date().toISOString(),
              },
              ...prev.arabicAcademy.assessmentResults,
            ],
          },
        },
        skillTarget,
        5,
        20,
        {correct: score, total},
      ),
    );
    setSubmittedMsg(
      lang === 'uz'
        ? `Koʻnikma testi (${skillTarget}): ${score}/${total} (${pct}%).`
        : `Skill test (${skillTarget}): ${score}/${total} (${pct}%).`,
    );
    setAnswers({});
    setMode('overview');
  };

  const issueCertificate = (level: ArabicLevel) => {
    if (!isCertificateEligible(ar, level)) return;
    if (ar.certificates.some((c) => c.level === level)) return;
    const matchingIds = ar.assessmentResults
      .filter((r) => r.kind === 'level_exam' && r.level === level && r.passed && r.pct >= 75)
      .map((r) => r.id);
    onUpdate((prev) => ({
      ...prev,
      arabicAcademy: {
        ...prev.arabicAcademy,
        certificates: [
          {
            id: genId('arcert'),
            level,
            issuedAt: new Date().toISOString(),
            assessmentIds: matchingIds,
            note: 'Internal MY LIFE OS Arabic Academy completion certificate — NOT an official CEFR certification.',
          },
          ...prev.arabicAcademy.certificates,
        ],
      },
    }));
  };

  const renderQuiz = (
    title: string,
    questions: QuizQuestion[],
    onSubmit: () => void,
    subtitle: string,
  ) => (
    <Card className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{title}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setAnswers({});
            setMode('overview');
          }}
          className={secondaryBtnCls}
        >
          <RotateCcw className="w-4 h-4" />
          {lang === 'uz' ? 'Orqaga' : 'Back'}
        </button>
      </div>
      <div className="space-y-4">
        {questions.map((q, qi) => (
          <div key={q.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.09] space-y-2.5">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {qi + 1}. {q.promptUz}
            </p>
            {q.promptAr && (
              <p className="rtl-arabic text-2xl text-slate-900 dark:text-slate-100" dir="rtl">
                {q.promptAr}
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {q.options.map((opt, oi) => {
                const picked = answers[q.id] === oi;
                const isAr = /[\u0600-\u06FF]/.test(opt);
                return (
                  <button
                    key={`${q.id}-${oi}`}
                    type="button"
                    dir={isAr ? 'rtl' : 'ltr'}
                    onClick={() => setAnswers((p) => ({...p, [q.id]: oi}))}
                    className={`min-h-[42px] px-3 rounded-xl border text-xs font-medium cursor-pointer ${
                      isAr ? 'font-arabic text-lg' : 'text-left'
                    } ${
                      picked
                        ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                        : 'border-slate-200 dark:border-white/[0.09] text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onSubmit}
          disabled={Object.keys(answers).length < questions.length}
          className={primaryBtnCls}
        >
          <ClipboardCheck className="w-4 h-4" />
          {lang === 'uz' ? 'Testni topshirish' : 'Submit test'}
        </button>
      </div>
    </Card>
  );

  if (mode === 'placement') {
    return renderQuiz(
      lang === 'uz' ? 'Darajani aniqlash testi (Placement)' : 'Arabic Placement Test',
      ARABIC_PLACEMENT_TEST.map((q) => ({
        id: q.id,
        promptUz: q.promptUz,
        promptAr: q.promptAr,
        options: q.options,
        correctIdx: q.correctIdx,
      })),
      submitPlacement,
      lang === 'uz'
        ? '10 ta savol (A1–C2 MSA). Natija tavsiya sifatida saqlanadi — rasmiy CEFR balli emas.'
        : '10 questions (A1–C2 MSA). Recommendation only — not an official CEFR exam.',
    );
  }

  if (mode === 'level_exam') {
    return renderQuiz(
      lang === 'uz' ? `${examLevel} daraja imtihoni` : `${examLevel} Level Exam`,
      levelExamQuestions,
      submitLevelExam,
      lang === 'uz'
        ? 'Oʻtish chegarasi: 75%. Oʻtganda ichki tugallash sertifikati ochiladi.'
        : 'Passing threshold: 75%. Unlocks the internal completion certificate.',
    );
  }

  if (mode === 'skill') {
    return renderQuiz(
      lang === 'uz' ? `Koʻnikma testi: ${skillTarget}` : `Skill Test: ${skillTarget}`,
      skillQuestions,
      submitSkillTest,
      lang === 'uz' ? 'Tezkor bilimlarni tekshirish.' : 'Quick skill check.',
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <ClipboardCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          {lang === 'uz' ? 'Testlar va ichki sertifikatlar' : 'Tests & Internal Certificates'}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {lang === 'uz'
            ? 'Daraja testi, koʻnikma testlari va ichki tugallash sertifikatlari. Sertifikatlar faqat MY LIFE OS ichki koʻrsatkichi boʻlib, rasmiy CEFR hujjati emas.'
            : 'Placement, skill checks, level exams, and internal completion certificates (explicitly NOT official CEFR accreditation).'}
        </p>
      </div>

      {submittedMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {submittedMsg}
        </div>
      )}

      {/* Test Launchers */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Card className="p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Darajani aniqlash (Placement)' : 'Placement Test'}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {ar.placementCompleted
              ? lang === 'uz'
                ? `Oxirgi natija: ${ar.placementScore ?? 0}% · Daraja: ${ar.currentLevel}`
                : `Last score: ${ar.placementScore ?? 0}% · Level: ${ar.currentLevel}`
              : lang === 'uz'
              ? 'Hali topshirilmagan. Boshlash uchun eng qulay qadam.'
              : 'Not taken yet. Best first step.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setAnswers({});
              setMode('placement');
            }}
            className={`${primaryBtnCls} w-full justify-center`}
          >
            {ar.placementCompleted
              ? lang === 'uz'
                ? 'Qayta topshirish'
                : 'Retake placement'
              : lang === 'uz'
              ? 'Testni boshlash'
              : 'Start placement'}
          </button>
        </Card>

        <Card className="p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Koʻnikma testi' : 'Skill Test'}
          </h3>
          <div className="flex gap-1.5">
            {(['vocabulary', 'grammar'] as const).map((sk) => (
              <button
                key={sk}
                type="button"
                onClick={() => setSkillTarget(sk)}
                className={`flex-1 min-h-[34px] rounded-lg text-xs font-medium border cursor-pointer ${
                  skillTarget === sk
                    ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                    : 'border-slate-200 dark:border-white/[0.09] text-slate-700 dark:text-slate-300'
                }`}
              >
                {sk === 'vocabulary' ? (lang === 'uz' ? 'Lugʻat' : 'Vocab') : lang === 'uz' ? 'Grammatika' : 'Grammar'}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setAnswers({});
              setMode('skill');
            }}
            className={`${secondaryBtnCls} w-full justify-center`}
          >
            {lang === 'uz' ? 'Boshlash (6 savol)' : 'Start (6 items)'}
          </button>
        </Card>

        <Card className="p-4 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Daraja imtihoni (≥75%)' : 'Level Exam (≥75%)'}
          </h3>
          <div className="flex flex-wrap gap-1">
            {ARABIC_LEVELS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setExamLevel(lvl)}
                className={`min-h-[30px] px-2 rounded-lg text-[11px] font-medium cursor-pointer ${
                  examLevel === lvl
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'border border-slate-200 dark:border-white/[0.09] text-slate-600 dark:text-slate-300'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setAnswers({});
              setMode('level_exam');
            }}
            className={`${secondaryBtnCls} w-full justify-center`}
          >
            {lang === 'uz' ? `${examLevel} imtihonini boshlash` : `Take ${examLevel} exam`}
          </button>
        </Card>
      </div>

      {/* Honest Internal Certificates */}
      <Card className="p-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-500" />
              {lang === 'uz' ? 'Ichki tugallash sertifikatlari' : 'Internal Completion Certificates'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {lang === 'uz'
                ? 'Faqat ≥75% natija bilan daraja imtihonidan oʻtilganda beriladi. Rasmiy CEFR sertifikati emas.'
                : 'Unlocked only after passing the level exam at ≥75%. Not official CEFR certification.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {ARABIC_LEVELS.map((lvl) => {
            const eligible = isCertificateEligible(ar, lvl);
            const issued = ar.certificates.find((c) => c.level === lvl);
            return (
              <div
                key={lvl}
                className={`p-3 rounded-xl border text-center space-y-2 ${
                  issued
                    ? 'bg-amber-500/10 border-amber-500/40'
                    : eligible
                    ? 'bg-emerald-500/10 border-emerald-500/40'
                    : 'border-slate-200 dark:border-white/[0.09] opacity-75'
                }`}
              >
                <p className="text-base font-bold text-slate-900 dark:text-slate-100">{lvl}</p>
                {issued ? (
                  <div className="text-[10px] font-medium text-amber-700 dark:text-amber-300 flex flex-col items-center gap-1">
                    <ShieldCheck className="w-4 h-4" />
                    <span>{lang === 'uz' ? 'Ichki sertifikat' : 'Issued'}</span>
                  </div>
                ) : eligible ? (
                  <button
                    type="button"
                    onClick={() => issueCertificate(lvl)}
                    className="w-full min-h-[30px] rounded-lg bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)] text-[11px] font-medium cursor-pointer"
                  >
                    {lang === 'uz' ? 'Yaratish' : 'Claim'}
                  </button>
                ) : (
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 flex flex-col items-center gap-1">
                    <Lock className="w-3.5 h-3.5" />
                    <span>{lang === 'uz' ? 'Imtihon ≥75%' : 'Exam ≥75%'}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Assessment History */}
      {ar.assessmentResults.length > 0 && (
        <Card className="p-5 space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Soʻnggi test natijalari' : 'Assessment History'}
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-white/[0.08]">
            {ar.assessmentResults.slice(0, 12).map((r) => (
              <div key={r.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-medium text-slate-900 dark:text-slate-100 capitalize">
                    {r.kind.replace('_', ' ')} · {r.level}
                    {r.skill ? ` (${r.skill})` : ''}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">{r.date}</p>
                </div>
                <span
                  className={`font-semibold tabular-nums px-2 py-0.5 rounded-lg ${
                    r.passed
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-red-500/15 text-red-700 dark:text-red-300'
                  }`}
                >
                  {r.score}/{r.total} ({r.pct}%)
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
