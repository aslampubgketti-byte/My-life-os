import React, {useEffect, useMemo, useState} from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  AppDataState,
  IlmAssessmentKind,
  IlmAssessmentResult,
  IlmCategory,
  IlmExercise,
} from '../../types';
import {
  getCategoryLabel,
  ILM_CATEGORIES,
  recordIlmStudy,
  scoreIlmAssessment,
} from '../../lib/ilmUtils';
import {genId, todayISO} from '../../lib/utils';
import {Card, EmptyState, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

const ASSESSMENT_KINDS: {id: IlmAssessmentKind; uz: string; en: string}[] = [
  {id: 'lesson_quiz', uz: 'Dars kvizi', en: 'Lesson Quiz'},
  {id: 'module_assessment', uz: 'Modul baholashi', en: 'Module Assessment'},
  {id: 'course_exam', uz: 'Kurs imtihoni', en: 'Course Exam'},
  {id: 'weekly_test', uz: 'Haftalik test', en: 'Weekly Test'},
  {id: 'final_assessment', uz: 'Yakuniy sinov', en: 'Final Assessment'},
  {id: 'custom_practice', uz: 'Maxsus mashq testi', en: 'Custom Practice Test'},
];

export const IlmExamCenter: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const ilm = state.ilmAcademy;
  const today = todayISO();

  // Setup state
  const [kind, setKind] = useState<IlmAssessmentKind>('custom_practice');
  const [title, setTitle] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | IlmCategory>('all');
  const [qCount, setQCount] = useState(5);
  const [passPct, setPassPct] = useState(75);
  const [timeLimitMin, setTimeLimitMin] = useState(0); // 0 = no timer

  // Active exam state
  const [activeQuestions, setActiveQuestions] = useState<IlmExercise[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [startedAt, setStartedAt] = useState<number>(0);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [lastResult, setLastResult] = useState<{
    record: IlmAssessmentResult;
    skippedWithoutKey: number;
  } | null>(null);

  const validatablePool = useMemo(() => {
    return ilm.exercises.filter((ex) => {
      if (ex.type === 'flashcard') return false;
      if (!(ex.correctAnswer || '').trim()) return false;
      if (courseFilter && ex.courseId !== courseFilter) return false;
      if (catFilter !== 'all' && ex.category !== catFilter) return false;
      return true;
    });
  }, [ilm.exercises, courseFilter, catFilter]);

  useEffect(() => {
    if (!activeQuestions || secondsLeft === null) return;
    if (secondsLeft <= 0) {
      finishExam();
      return;
    }
    const timer = window.setTimeout(() => {
      setSecondsLeft((prev) => (prev === null ? null : prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQuestions, secondsLeft]);

  const startExam = () => {
    if (validatablePool.length === 0) return;
    const count = Math.max(1, Math.min(qCount, validatablePool.length));
    const chosen = validatablePool.slice(0, count);
    setActiveQuestions(chosen);
    setAnswers({});
    setStartedAt(Date.now());
    setLastResult(null);
    setSecondsLeft(timeLimitMin > 0 ? timeLimitMin * 60 : null);
  };

  const finishExam = () => {
    if (!activeQuestions) return;
    const elapsedSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
    const scored = scoreIlmAssessment(activeQuestions, answers, passPct);
    const kindMeta = ASSESSMENT_KINDS.find((k) => k.id === kind);
    const examTitle =
      title.trim() ||
      (lang === 'uz' ? kindMeta?.uz || 'Test' : kindMeta?.en || 'Test');

    const record: IlmAssessmentResult = {
      id: genId('ilmres'),
      kind,
      title: examTitle,
      courseId: courseFilter || undefined,
      category: catFilter === 'all' ? undefined : catFilter,
      timeLimitMin: timeLimitMin > 0 ? timeLimitMin : undefined,
      elapsedSec,
      passPct,
      score: scored.score,
      total: scored.total,
      pct: scored.pct,
      passed: scored.passed,
      details: scored.details,
      date: today,
      createdAt: new Date().toISOString(),
    };

    onUpdate((prev) => {
      const next: AppDataState = {
        ...prev,
        ilmAcademy: {
          ...prev.ilmAcademy,
          assessmentResults: [record, ...prev.ilmAcademy.assessmentResults].slice(0, 100),
        },
      };
      return recordIlmStudy(next, {
        minutes: Math.max(1, Math.round(elapsedSec / 60)),
        xp: record.passed ? 40 : 15,
        category: record.category,
      });
    });

    setLastResult({record, skippedWithoutKey: scored.skippedWithoutKey});
    setActiveQuestions(null);
    setSecondsLeft(null);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-4">
      {!activeQuestions && (
        <Card className="p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                {lang === 'uz' ? 'Test va imtihon markazi' : 'Test & Exam Center'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {lang === 'uz'
                  ? 'Faqat toʻgʻri javob kalitiga ega savollar ishlatiladi. Rasmiy sertifikat emas, shaxsiy bilim nazorati.'
                  : 'Uses strictly exercises with verified answer keys. Internal mastery tracking, not an official certificate.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Sinov turi' : 'Assessment type'}</label>
              <select className={inputCls} value={kind} onChange={(e) => setKind(e.target.value as IlmAssessmentKind)}>
                {ASSESSMENT_KINDS.map((k) => (
                  <option key={k.id} value={k.id}>
                    {lang === 'uz' ? k.uz : k.en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Sarlavha (ixtiyoriy)' : 'Title (optional)'}</label>
              <input
                className={inputCls}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={lang === 'uz' ? 'Masalan: 1-modul yakuni' : 'e.g. Module 1 Review'}
              />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kategoriya' : 'Category'}</label>
              <select className={inputCls} value={catFilter} onChange={(e) => setCatFilter(e.target.value as 'all' | IlmCategory)}>
                <option value="all">{lang === 'uz' ? 'Barcha fanlar' : 'All categories'}</option>
                {ILM_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'uz' ? c.uz : c.en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kurs' : 'Course'}</label>
              <select className={inputCls} value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)}>
                <option value="">{lang === 'uz' ? 'Barcha kurslar' : 'All courses'}</option>
                {ilm.courses
                  .filter((c) => !c.linkedAcademy)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Savollar soni' : 'Questions'}</label>
              <input
                type="number"
                min={1}
                max={50}
                className={inputCls}
                value={qCount}
                onChange={(e) => setQCount(Number(e.target.value) || 5)}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>{lang === 'uz' ? 'Oʻtish %' : 'Pass %'}</label>
                <input
                  type="number"
                  min={10}
                  max={100}
                  className={inputCls}
                  value={passPct}
                  onChange={(e) => setPassPct(Math.min(100, Math.max(10, Number(e.target.value) || 75)))}
                />
              </div>
              <div>
                <label className={labelCls}>{lang === 'uz' ? 'Taymer (daq)' : 'Timer (min)'}</label>
                <input
                  type="number"
                  min={0}
                  max={180}
                  className={inputCls}
                  value={timeLimitMin}
                  onChange={(e) => setTimeLimitMin(Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {lang === 'uz'
                ? `Tayyor savollar (kalitli): ${validatablePool.length} ta`
                : `Ready questions (with keys): ${validatablePool.length}`}
            </span>
            <button
              type="button"
              disabled={validatablePool.length === 0}
              onClick={startExam}
              className={`${primaryBtnCls} disabled:opacity-50`}
            >
              <Play className="w-4 h-4" />
              {lang === 'uz' ? 'Sinovni boshlash' : 'Start assessment'}
            </button>
          </div>
          {validatablePool.length === 0 && (
            <p className="text-xs text-amber-700 dark:text-amber-400">
              {lang === 'uz'
                ? 'Hozircha bu filtr uchun javob kalitli mashq yoʻq. Avval “Mashqlar” boʻlimida savol qoʻshing.'
                : 'No keyed exercises match this filter yet. Add exercises in the Practice tab first.'}
            </p>
          )}
        </Card>
      )}

      {/* Active Exam Runner */}
      {activeQuestions && (
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-white/[0.09] pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {title.trim() || (lang === 'uz' ? 'Faol sinov' : 'Active Assessment')}
              </h3>
              <p className="text-xs text-slate-500 tabular-nums">
                {Object.keys(answers).filter((k) => answers[k]).length} / {activeQuestions.length}{' '}
                {lang === 'uz' ? 'javob berildi' : 'answered'}
              </p>
            </div>
            {secondsLeft !== null && (
              <span
                className={`px-3 py-1.5 rounded-xl text-sm font-bold tabular-nums flex items-center gap-1.5 ${
                  secondsLeft < 60
                    ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                    : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                <Clock className="w-4 h-4" />
                {formatTimer(secondsLeft)}
              </span>
            )}
          </div>

          <div className="space-y-4">
            {activeQuestions.map((ex, idx) => (
              <div
                key={ex.id}
                className="p-4 rounded-2xl border border-slate-200 dark:border-white/[0.09] space-y-2.5"
              >
                <p className="text-[11px] font-semibold text-slate-500">
                  {idx + 1}. {ex.topic} · {getCategoryLabel(ex.category, lang)}
                </p>
                {ex.passage && (
                  <p className="text-xs p-2.5 rounded-lg glass-surface-subtle text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                    {ex.passage}
                  </p>
                )}
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{ex.prompt}</p>
                {ex.type === 'true_false' ? (
                  <div className="flex gap-2">
                    {['True', 'False'].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setAnswers((p) => ({...p, [ex.id]: v}))}
                        className={`min-h-[38px] px-4 rounded-xl border text-xs font-semibold cursor-pointer ${
                          answers[ex.id] === v
                            ? 'bg-emerald-600/15 border-emerald-600 text-emerald-900 dark:text-emerald-200'
                            : 'border-slate-200 dark:border-white/[0.09]'
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                ) : ex.options && ex.options.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {ex.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAnswers((p) => ({...p, [ex.id]: opt}))}
                        className={`min-h-[40px] px-3 py-2 rounded-xl border text-left text-xs cursor-pointer ${
                          answers[ex.id] === opt
                            ? 'bg-emerald-600/15 border-emerald-600 text-emerald-900 dark:text-emerald-200 font-semibold'
                            : 'border-slate-200 dark:border-white/[0.09]'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                ) : (
                  <input
                    className={inputCls}
                    value={answers[ex.id] ?? ''}
                    onChange={(e) => setAnswers((p) => ({...p, [ex.id]: e.target.value}))}
                    placeholder={lang === 'uz' ? 'Javobingiz...' : 'Your answer...'}
                  />
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={finishExam} className={primaryBtnCls}>
              <CheckCircle2 className="w-4 h-4" />
              {lang === 'uz' ? 'Yakunlash va baholash' : 'Submit & Grade'}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveQuestions(null);
                setSecondsLeft(null);
              }}
              className={secondaryBtnCls}
            >
              {lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
            </button>
          </div>
        </Card>
      )}

      {/* Last Result Review */}
      {lastResult && (
        <Card className="p-5 space-y-3 border-emerald-500/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {lastResult.record.title}
              </h3>
              <p className="text-xs text-slate-500 tabular-nums">
                {lastResult.record.score}/{lastResult.record.total} ({lastResult.record.pct}%) ·{' '}
                {lang === 'uz' ? `Oʻtish chegarasi: ${lastResult.record.passPct}%` : `Pass: ${lastResult.record.passPct}%`}
              </p>
            </div>
            <span
              className={`px-3 py-1 rounded-xl text-xs font-bold ${
                lastResult.record.passed
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-red-500/15 text-red-700 dark:text-red-300'
              }`}
            >
              {lastResult.record.passed
                ? lang === 'uz'
                  ? 'OʻTDI (+40 XP)'
                  : 'PASSED (+40 XP)'
                : lang === 'uz'
                ? 'QAYTA TAYYORLANING (+15 XP)'
                : 'NEEDS REVIEW (+15 XP)'}
            </span>
          </div>

          {lastResult.skippedWithoutKey > 0 && (
            <p className="text-xs text-amber-700 dark:text-amber-400">
              {lang === 'uz'
                ? `${lastResult.skippedWithoutKey} ta javob kalitsiz savol hisobga olinmadi.`
                : `${lastResult.skippedWithoutKey} question(s) without keys were excluded.`}
            </p>
          )}

          <div className="space-y-2 pt-1">
            {lastResult.record.details.map((d) => (
              <div
                key={d.exerciseId}
                className={`p-3 rounded-xl border text-xs space-y-1 ${
                  d.correct
                    ? 'border-emerald-500/25 bg-emerald-500/5'
                    : 'border-red-500/25 bg-red-500/5'
                }`}
              >
                <p className="font-semibold flex items-center gap-1.5 text-slate-900 dark:text-slate-100">
                  {d.correct ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                  )}
                  {d.prompt}
                </p>
                {!d.correct && (
                  <p className="text-slate-600 dark:text-slate-300">
                    {lang === 'uz' ? 'Sizning javob:' : 'Your answer:'} {d.userAnswer || '—'} ·{' '}
                    {lang === 'uz' ? 'Toʻgʻri:' : 'Correct:'} <strong>{d.correctAnswer}</strong>
                  </p>
                )}
                {d.explanation && <p className="text-slate-500 dark:text-slate-400">{d.explanation}</p>}
              </div>
            ))}
          </div>

          <button type="button" onClick={() => setLastResult(null)} className={secondaryBtnCls}>
            <RotateCcw className="w-3.5 h-3.5" />
            {lang === 'uz' ? 'Yopish' : 'Dismiss'}
          </button>
        </Card>
      )}

      {/* History */}
      <Card className="p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {lang === 'uz' ? 'Sinovlar tarixi' : 'Assessment History'}
        </h3>
        {ilm.assessmentResults.length === 0 ? (
          <EmptyState
            title={lang === 'uz' ? 'Hali natijalar yoʻq' : 'No assessment history'}
            description={
              lang === 'uz'
                ? 'Birinchi test yoki kvizni yakunlaganingizda barcha natijalar shu yerda saqlanadi.'
                : 'Your completed quizzes and exams will appear here.'
            }
          />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-white/[0.08]">
            {ilm.assessmentResults.map((r) => (
              <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">{r.title}</p>
                  <p className="text-slate-500 tabular-nums">
                    {r.date} · {r.elapsedSec ? `${Math.round(r.elapsedSec)}s` : '—'}
                    {r.category ? ` · ${getCategoryLabel(r.category, lang)}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 tabular-nums">
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {r.score}/{r.total} ({r.pct}%)
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-lg font-semibold ${
                      r.passed
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-red-500/15 text-red-700 dark:text-red-300'
                    }`}
                  >
                    {r.passed ? (lang === 'uz' ? 'Oʻtdi' : 'Pass') : lang === 'uz' ? 'Qayta' : 'Retry'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
