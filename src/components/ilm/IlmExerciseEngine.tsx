import React, {useMemo, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Filter,
  Plus,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  AppDataState,
  IlmCategory,
  IlmDifficulty,
  IlmExercise,
  IlmExerciseAttempt,
  IlmExerciseType,
} from '../../types';
import {
  getCategoryLabel,
  getDifficultyLabel,
  getIlmWeakTopics,
  ILM_CATEGORIES,
  ILM_DIFFICULTIES,
  isSafeExternalUrl,
  recordIlmStudy,
  validateIlmExerciseAnswer,
} from '../../lib/ilmUtils';
import {genId, todayISO} from '../../lib/utils';
import {Card, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

const EXERCISE_TYPES: {id: IlmExerciseType; uz: string; en: string}[] = [
  {id: 'mcq', uz: 'Test (koʻp variantli)', en: 'Multiple Choice'},
  {id: 'true_false', uz: 'Toʻgʻri / Notoʻgʻri', en: 'True / False'},
  {id: 'fill_blank', uz: 'Boʻsh joyni toʻldirish', en: 'Fill in the Blank'},
  {id: 'matching', uz: 'Juftlash', en: 'Matching'},
  {id: 'ordering', uz: 'Tartiblash', en: 'Ordering'},
  {id: 'short_answer', uz: 'Qisqa javob', en: 'Short Answer'},
  {id: 'translation', uz: 'Tarjima', en: 'Translation'},
  {id: 'flashcard', uz: 'Fleshkarta', en: 'Flashcard'},
  {id: 'listening', uz: 'Tinglash mashqi', en: 'Listening'},
  {id: 'reading', uz: 'Oʻqish tushunishi', en: 'Reading'},
  {id: 'problem_solving', uz: 'Masala yechish', en: 'Problem Solving'},
];

function getTypeLabel(type: IlmExerciseType, lang: 'uz' | 'en'): string {
  const f = EXERCISE_TYPES.find((t) => t.id === type);
  return f ? (lang === 'uz' ? f.uz : f.en) : type;
}

export const IlmExerciseEngine: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const ilm = state.ilmAcademy;
  const today = todayISO();

  const [catFilter, setCatFilter] = useState<'all' | IlmCategory>('all');
  const [diffFilter, setDiffFilter] = useState<'all' | IlmDifficulty>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | IlmExerciseType>('all');
  const [activeId, setActiveId] = useState<string | null>(null);

  // Runner state per exercise
  const [answerDraft, setAnswerDraft] = useState<string>('');
  const [matchingDraft, setMatchingDraft] = useState<Record<string, string>>({});
  const [orderingDraft, setOrderingDraft] = useState<string[]>([]);
  const [flashRevealed, setFlashRevealed] = useState(false);
  const [result, setResult] = useState<{
    validatable: boolean;
    correct: boolean;
    reason?: string;
    submitted: string;
  } | null>(null);

  // Add Exercise Sheet state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [newType, setNewType] = useState<IlmExerciseType>('mcq');
  const [newCat, setNewCat] = useState<IlmCategory>('general_knowledge');
  const [newDiff, setNewDiff] = useState<IlmDifficulty>('beginner');
  const [newCourseId, setNewCourseId] = useState('');
  const [newTopic, setNewTopic] = useState('');
  const [newPrompt, setNewPrompt] = useState('');
  const [newPassage, setNewPassage] = useState('');
  const [newMediaUrl, setNewMediaUrl] = useState('');
  const [newOptions, setNewOptions] = useState('');
  const [newPairs, setNewPairs] = useState('');
  const [newTokens, setNewTokens] = useState('');
  const [newCorrect, setNewCorrect] = useState('');
  const [newAlts, setNewAlts] = useState('');
  const [newExpl, setNewExpl] = useState('');

  const filteredExercises = useMemo(() => {
    return ilm.exercises.filter((ex) => {
      if (catFilter !== 'all' && ex.category !== catFilter) return false;
      if (diffFilter !== 'all' && ex.difficulty !== diffFilter) return false;
      if (typeFilter !== 'all' && ex.type !== typeFilter) return false;
      return true;
    });
  }, [ilm.exercises, catFilter, diffFilter, typeFilter]);

  const activeExercise = useMemo(
    () => ilm.exercises.find((e) => e.id === activeId) || null,
    [ilm.exercises, activeId],
  );

  const weakTopics = useMemo(
    () => getIlmWeakTopics(ilm.exerciseAttempts).slice(0, 5),
    [ilm.exerciseAttempts],
  );

  const openExercise = (ex: IlmExercise) => {
    setActiveId(ex.id);
    setAnswerDraft('');
    setMatchingDraft({});
    setOrderingDraft([]);
    setFlashRevealed(false);
    setResult(null);
  };

  const resetCurrent = () => {
    setAnswerDraft('');
    setMatchingDraft({});
    setOrderingDraft([]);
    setFlashRevealed(false);
    setResult(null);
  };

  const submitAnswer = (ex: IlmExercise, explicitAnswer?: string) => {
    let payload = explicitAnswer ?? answerDraft;
    if (ex.type === 'matching') {
      payload = JSON.stringify(matchingDraft);
    } else if (ex.type === 'ordering') {
      payload = orderingDraft.join(' ');
    }
    const check = validateIlmExerciseAnswer(ex, payload);
    setResult({...check, submitted: payload});

    if (check.validatable) {
      const attempt: IlmExerciseAttempt = {
        id: genId('ilmatt'),
        exerciseId: ex.id,
        courseId: ex.courseId,
        lessonId: ex.lessonId,
        topic: ex.topic,
        category: ex.category,
        difficulty: ex.difficulty,
        type: ex.type,
        userAnswer: payload,
        correct: check.correct,
        date: today,
        createdAt: new Date().toISOString(),
      };
      onUpdate((prev) => {
        const updated: AppDataState = {
          ...prev,
          ilmAcademy: {
            ...prev.ilmAcademy,
            exerciseAttempts: [attempt, ...prev.ilmAcademy.exerciseAttempts].slice(0, 500),
          },
        };
        return recordIlmStudy(updated, {
          minutes: 2,
          xp: check.correct ? 10 : 3,
          category: ex.category,
          exercisesDelta: 1,
        });
      });
    }
  };

  const saveNewExercise = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPrompt.trim() || !newTopic.trim()) return;

    const opts = newOptions
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const pairs = newPairs
      .split('\n')
      .map((line) => line.split('=').map((p) => p.trim()))
      .filter((parts) => parts.length >= 2 && parts[0] && parts[1])
      .map(([left, right]) => ({left, right}));
    const tokens = newTokens
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const alts = newAlts
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const effectiveCorrect =
      newType === 'matching'
        ? pairs.map((p) => `${p.left}=${p.right}`).join('; ')
        : newType === 'ordering' && !newCorrect.trim() && tokens.length > 0
        ? tokens.join(' ')
        : newCorrect.trim();

    const safeMedia = newMediaUrl.trim() && isSafeExternalUrl(newMediaUrl.trim()) ? newMediaUrl.trim() : undefined;

    const item: IlmExercise = {
      id: genId('ilmex'),
      courseId: newCourseId || undefined,
      topic: newTopic.trim(),
      category: newCat,
      difficulty: newDiff,
      type: newType,
      prompt: newPrompt.trim(),
      passage: newPassage.trim() || undefined,
      mediaUrl: safeMedia,
      options: opts.length > 0 ? opts : newType === 'true_false' ? ['True', 'False'] : undefined,
      pairs: pairs.length > 0 ? pairs : undefined,
      tokens: tokens.length > 0 ? tokens : undefined,
      correctAnswer: effectiveCorrect,
      acceptableAnswers: alts.length > 0 ? alts : undefined,
      explanation: newExpl.trim(),
      createdAt: new Date().toISOString(),
    };

    onUpdate((prev) => ({
      ...prev,
      ilmAcademy: {
        ...prev.ilmAcademy,
        exercises: [item, ...prev.ilmAcademy.exercises],
      },
    }));

    setNewTopic('');
    setNewPrompt('');
    setNewPassage('');
    setNewMediaUrl('');
    setNewOptions('');
    setNewPairs('');
    setNewTokens('');
    setNewCorrect('');
    setNewAlts('');
    setNewExpl('');
    setSheetOpen(false);
    openExercise(item);
  };

  const deleteExercise = (id: string) => {
    if (activeId === id) setActiveId(null);
    onUpdate((prev) => ({
      ...prev,
      ilmAcademy: {
        ...prev.ilmAcademy,
        exercises: prev.ilmAcademy.exercises.filter((e) => e.id !== id),
      },
    }));
  };

  const shuffledRights = useMemo(() => {
    if (!activeExercise?.pairs) return [];
    return [...activeExercise.pairs.map((p) => p.right)].sort((a, b) => a.localeCompare(b));
  }, [activeExercise]);

  const availableTokens = useMemo(() => {
    if (!activeExercise?.tokens) return [];
    const usedCounts = new Map<string, number>();
    orderingDraft.forEach((tok) => usedCounts.set(tok, (usedCounts.get(tok) ?? 0) + 1));
    return activeExercise.tokens.filter((tok) => {
      const rem = usedCounts.get(tok) ?? 0;
      if (rem > 0) {
        usedCounts.set(tok, rem - 1);
        return false;
      }
      return true;
    });
  }, [activeExercise, orderingDraft]);

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? 'Interaktiv mashqlar tizimi (11 tur)' : 'Interactive Exercise Engine (11 types)'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'uz'
                ? 'Javob kaliti boʻlmagan mashqlar soxta baholanmaydi. Barcha natijalar mahalliy saqlanadi.'
                : 'Exercises without a valid answer key are never falsely scored. All attempts save locally.'}
            </p>
          </div>
          <button type="button" onClick={() => setSheetOpen(true)} className={primaryBtnCls}>
            <Plus className="w-4 h-4" />
            {lang === 'uz' ? 'Mashq qoʻshish' : 'Add exercise'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            className={`${inputCls} w-auto min-h-[36px] py-1 text-xs`}
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as 'all' | IlmCategory)}
          >
            <option value="all">{lang === 'uz' ? 'Barcha kategoriyalar' : 'All categories'}</option>
            {ILM_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {lang === 'uz' ? c.uz : c.en}
              </option>
            ))}
          </select>
          <select
            className={`${inputCls} w-auto min-h-[36px] py-1 text-xs`}
            value={diffFilter}
            onChange={(e) => setDiffFilter(e.target.value as 'all' | IlmDifficulty)}
          >
            <option value="all">{lang === 'uz' ? 'Barcha darajalar' : 'All difficulties'}</option>
            {ILM_DIFFICULTIES.map((d) => (
              <option key={d.id} value={d.id}>
                {lang === 'uz' ? d.uz : d.en}
              </option>
            ))}
          </select>
          <select
            className={`${inputCls} w-auto min-h-[36px] py-1 text-xs`}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | IlmExerciseType)}
          >
            <option value="all">{lang === 'uz' ? 'Barcha mashq turlari' : 'All exercise types'}</option>
            {EXERCISE_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {lang === 'uz' ? t.uz : t.en}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {/* Active Runner */}
      {activeExercise && (
        <Card className="p-5 space-y-4 border-sky-500/40 dark:border-sky-500/30">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">
                {getTypeLabel(activeExercise.type, lang)} · {getCategoryLabel(activeExercise.category, lang)} ·{' '}
                {getDifficultyLabel(activeExercise.difficulty, lang)}
              </p>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{activeExercise.topic}</h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveId(null)}
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              {lang === 'uz' ? 'Yopish' : 'Close'}
            </button>
          </div>

          {activeExercise.passage && (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/[0.09] text-xs leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
              {activeExercise.passage}
            </div>
          )}

          {activeExercise.mediaUrl && isSafeExternalUrl(activeExercise.mediaUrl) && (
            <a
              href={activeExercise.mediaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center text-xs font-medium text-sky-700 dark:text-sky-300 hover:underline"
            >
              {lang === 'uz' ? 'Media havolasini ochish ↗' : 'Open media link ↗'}
            </a>
          )}

          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
            {activeExercise.prompt}
          </p>

          {/* Type-specific input */}
          {activeExercise.type === 'mcq' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(activeExercise.options ?? []).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setAnswerDraft(opt)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-sm cursor-pointer transition-colors ${
                    answerDraft === opt
                      ? 'bg-sky-600/15 border-sky-600 text-sky-900 dark:text-sky-200 font-semibold'
                      : 'border-slate-200 dark:border-white/[0.09] text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          )}

          {activeExercise.type === 'true_false' && (
            <div className="grid grid-cols-2 gap-2.5 max-w-sm">
              {['True', 'False'].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAnswerDraft(val)}
                  className={`min-h-[44px] rounded-xl border text-sm font-semibold cursor-pointer ${
                    answerDraft === val
                      ? 'bg-sky-600/15 border-sky-600 text-sky-900 dark:text-sky-200'
                      : 'border-slate-200 dark:border-white/[0.09] text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {val === 'True' ? (lang === 'uz' ? 'Toʻgʻri (True)' : 'True') : lang === 'uz' ? 'Notoʻgʻri (False)' : 'False'}
                </button>
              ))}
            </div>
          )}

          {activeExercise.type === 'matching' && activeExercise.pairs && (
            <div className="space-y-2">
              {activeExercise.pairs.map((p) => (
                <div key={p.left} className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-center">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/[0.09] text-sm font-medium text-slate-800 dark:text-slate-200">
                    {p.left}
                  </div>
                  <select
                    className={inputCls}
                    value={matchingDraft[p.left] ?? ''}
                    onChange={(e) => setMatchingDraft((prev) => ({...prev, [p.left]: e.target.value}))}
                  >
                    <option value="">{lang === 'uz' ? 'Juftini tanlang...' : 'Select match...'}</option>
                    {shuffledRights.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}

          {activeExercise.type === 'ordering' && activeExercise.tokens && (
            <div className="space-y-2.5">
              <div className="min-h-[48px] p-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0D10] border border-dashed border-slate-300 dark:border-white/[0.09] flex flex-wrap gap-1.5">
                {orderingDraft.length === 0 ? (
                  <span className="text-xs text-slate-400">
                    {lang === 'uz' ? 'Quyidagi boʻlaklarni tartib bilan bosing...' : 'Tap tokens below in order...'}
                  </span>
                ) : (
                  orderingDraft.map((tok, i) => (
                    <button
                      key={`${tok}-${i}`}
                      type="button"
                      onClick={() => setOrderingDraft((prev) => prev.filter((_, idx) => idx !== i))}
                      className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-medium cursor-pointer"
                    >
                      {tok}
                    </button>
                  ))
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {availableTokens.map((tok, i) => (
                  <button
                    key={`${tok}-avail-${i}`}
                    type="button"
                    onClick={() => setOrderingDraft((prev) => [...prev, tok])}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/[0.09] glass-surface text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    {tok}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeExercise.type === 'flashcard' && (
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/[0.09] text-center space-y-2">
                {flashRevealed ? (
                  <p className="text-base font-semibold text-emerald-700 dark:text-emerald-300">
                    {activeExercise.correctAnswer || activeExercise.explanation || '—'}
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => setFlashRevealed(true)}
                    className={secondaryBtnCls}
                  >
                    {lang === 'uz' ? 'Javobni koʻrsatish' : 'Reveal answer'}
                  </button>
                )}
              </div>
              {flashRevealed && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => submitAnswer(activeExercise, 'again')}
                    className={`${secondaryBtnCls} flex-1 text-red-700 dark:text-red-400`}
                  >
                    {lang === 'uz' ? 'Bilmadim (Qayta)' : 'Need review'}
                  </button>
                  <button
                    type="button"
                    onClick={() => submitAnswer(activeExercise, 'known')}
                    className={`${primaryBtnCls} flex-1`}
                  >
                    {lang === 'uz' ? 'Bildim' : 'I knew it'}
                  </button>
                </div>
              )}
            </div>
          )}

          {['fill_blank', 'short_answer', 'translation', 'listening', 'reading', 'problem_solving'].includes(
            activeExercise.type,
          ) &&
            (activeExercise.options && activeExercise.options.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeExercise.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setAnswerDraft(opt)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-sm cursor-pointer ${
                      answerDraft === opt
                        ? 'bg-sky-600/15 border-sky-600 text-sky-900 dark:text-sky-200 font-semibold'
                        : 'border-slate-200 dark:border-white/[0.09] text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            ) : (
              <input
                type="text"
                className={inputCls}
                value={answerDraft}
                onChange={(e) => setAnswerDraft(e.target.value)}
                placeholder={lang === 'uz' ? 'Javobingizni kiriting...' : 'Enter your answer...'}
              />
            ))}

          {activeExercise.type !== 'flashcard' && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => submitAnswer(activeExercise)} className={primaryBtnCls}>
                <CheckCircle2 className="w-4 h-4" />
                {lang === 'uz' ? 'Tekshirish' : 'Check answer'}
              </button>
              <button type="button" onClick={resetCurrent} className={secondaryBtnCls}>
                <RotateCcw className="w-4 h-4" />
                {lang === 'uz' ? 'Qayta urinish' : 'Retry'}
              </button>
            </div>
          )}

          {result && (
            <div
              className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                !result.validatable
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200'
                  : result.correct
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
                  : 'bg-red-500/10 border-red-500/30 text-red-900 dark:text-red-200'
              }`}
            >
              <p className="font-bold flex items-center gap-1.5">
                {!result.validatable ? (
                  <>
                    <AlertTriangle className="w-4 h-4" />
                    {lang === 'uz' ? 'Avtomatik baholanmadi' : 'Not auto-scored'}
                  </>
                ) : result.correct ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    {lang === 'uz' ? 'Toʻgʻri javob! (+10 XP)' : 'Correct! (+10 XP)'}
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4" />
                    {lang === 'uz' ? 'Notoʻgʻri. Qayta urinib koʻring (+3 XP harakat uchun)' : 'Incorrect. Review and retry (+3 XP for effort)'}
                  </>
                )}
              </p>
              {result.reason && <p>{result.reason}</p>}
              {result.validatable && !result.correct && activeExercise.correctAnswer && (
                <p>
                  {lang === 'uz' ? 'Kutilgan javob:' : 'Expected answer:'}{' '}
                  <strong className="font-semibold">{activeExercise.correctAnswer}</strong>
                </p>
              )}
              {activeExercise.explanation && (
                <p className="pt-1 opacity-90 whitespace-pre-wrap">{activeExercise.explanation}</p>
              )}
            </div>
          )}
        </Card>
      )}

      {/* Exercise List + Weak Topics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-2.5">
          {filteredExercises.length === 0 ? (
            <Card>
              <EmptyState
                title={lang === 'uz' ? 'Hozircha mashqlar yoʻq' : 'No exercises yet'}
                description={
                  lang === 'uz'
                    ? 'Yuqoridagi “Mashq qoʻshish” tugmasi orqali 11 turdagi interaktiv mashqlardan birini yarating.'
                    : 'Use "Add exercise" above to create any of the 11 interactive exercise types.'
                }
              />
            </Card>
          ) : (
            filteredExercises.map((ex) => {
              const exAttempts = ilm.exerciseAttempts.filter((a) => a.exerciseId === ex.id);
              const exCorrect = exAttempts.filter((a) => a.correct).length;
              const missingKey = ex.type !== 'flashcard' && !ex.correctAnswer.trim();
              return (
                <Card key={ex.id} className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      <span>{getTypeLabel(ex.type, lang)}</span>
                      <span>·</span>
                      <span>{getCategoryLabel(ex.category, lang)}</span>
                      <span>·</span>
                      <span>{getDifficultyLabel(ex.difficulty, lang)}</span>
                      {missingKey && (
                        <span className="text-amber-700 dark:text-amber-400">
                          · {lang === 'uz' ? 'Javob kaliti yoʻq' : 'No answer key'}
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{ex.topic}</h4>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{ex.prompt}</p>
                    {exAttempts.length > 0 && (
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {lang === 'uz'
                          ? `Urinishlar: ${exAttempts.length} · Toʻgʻri: ${exCorrect}`
                          : `Attempts: ${exAttempts.length} · Correct: ${exCorrect}`}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openExercise(ex)}
                      className={`${secondaryBtnCls} min-h-[36px] px-3 text-xs`}
                    >
                      {lang === 'uz' ? 'Yechish' : 'Practice'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteExercise(ex.id)}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 cursor-pointer"
                      aria-label="Delete exercise"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </Card>
              );
            })
          )}
        </div>

        {/* Weak Topics & Recent Attempts */}
        <div className="space-y-4">
          <Card className="p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? 'Zaif mavzular' : 'Weak Topics'}
            </h3>
            {weakTopics.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'uz'
                  ? 'Mashqlarni yechganingizdan soʻng qaysi mavzularda qiynalganingiz shu yerda koʻrinadi.'
                  : 'Complete exercises to detect topics that need review.'}
              </p>
            ) : (
              <div className="space-y-2">
                {weakTopics.map((wt) => (
                  <div
                    key={`${wt.category}-${wt.topic}`}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-white/[0.09] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">{wt.topic}</span>
                      <span
                        className={`tabular-nums font-bold ${
                          wt.pct < 60
                            ? 'text-red-600 dark:text-red-400'
                            : wt.pct < 80
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {wt.pct}%
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {getCategoryLabel(wt.category, lang)} · {wt.correct}/{wt.total}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? 'Soʻnggi urinishlar' : 'Recent Attempts'}
            </h3>
            {ilm.exerciseAttempts.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'uz' ? 'Hali urinishlar tarixi yoʻq.' : 'No attempts logged yet.'}
              </p>
            ) : (
              <div className="space-y-1.5">
                {ilm.exerciseAttempts.slice(0, 6).map((a) => (
                  <div key={a.id} className="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-100 dark:border-white/[0.09] last:border-0">
                    <span className="truncate text-slate-700 dark:text-slate-300">{a.topic}</span>
                    <span
                      className={`shrink-0 font-semibold ${
                        a.correct ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {a.correct ? '✓' : '✗'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Create Exercise Sheet */}
      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={lang === 'uz' ? 'Yangi interaktiv mashq yaratish' : 'Create Interactive Exercise'}
      >
        <form onSubmit={saveNewExercise} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Mashq turi' : 'Type'}</label>
              <select className={inputCls} value={newType} onChange={(e) => setNewType(e.target.value as IlmExerciseType)}>
                {EXERCISE_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {lang === 'uz' ? t.uz : t.en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kategoriya' : 'Category'}</label>
              <select className={inputCls} value={newCat} onChange={(e) => setNewCat(e.target.value as IlmCategory)}>
                {ILM_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'uz' ? c.uz : c.en}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Qiyinlik' : 'Difficulty'}</label>
              <select className={inputCls} value={newDiff} onChange={(e) => setNewDiff(e.target.value as IlmDifficulty)}>
                {ILM_DIFFICULTIES.map((d) => (
                  <option key={d.id} value={d.id}>
                    {lang === 'uz' ? d.uz : d.en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kurs (ixtiyoriy)' : 'Course (optional)'}</label>
              <select className={inputCls} value={newCourseId} onChange={(e) => setNewCourseId(e.target.value)}>
                <option value="">{lang === 'uz' ? 'Bogʻlanmagan' : 'Unlinked'}</option>
                {ilm.courses
                  .filter((c) => !c.linkedAcademy)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Mavzu' : 'Topic'}</label>
            <input
              required
              className={inputCls}
              value={newTopic}
              onChange={(e) => setNewTopic(e.target.value)}
              placeholder={lang === 'uz' ? 'Masalan: Kvadrat tenglamalar' : 'e.g. Quadratic equations'}
            />
          </div>

          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Savol / Topshiriq' : 'Prompt / Question'}</label>
            <textarea
              required
              rows={2}
              className={inputCls}
              value={newPrompt}
              onChange={(e) => setNewPrompt(e.target.value)}
            />
          </div>

          {(newType === 'reading' || newType === 'listening') && (
            <>
              <div>
                <label className={labelCls}>{lang === 'uz' ? 'Matn yoki audio skript' : 'Passage or transcript'}</label>
                <textarea rows={2} className={inputCls} value={newPassage} onChange={(e) => setNewPassage(e.target.value)} />
              </div>
              <div>
                <label className={labelCls}>{lang === 'uz' ? 'Media havolasi (https://, ixtiyoriy)' : 'Safe media URL (https://, optional)'}</label>
                <input type="url" className={inputCls} value={newMediaUrl} onChange={(e) => setNewMediaUrl(e.target.value)} />
              </div>
            </>
          )}

          {(newType === 'mcq' || newType === 'reading' || newType === 'listening' || newType === 'problem_solving') && (
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Variantlar (har qatorda bittadan)' : 'Options (one per line)'}</label>
              <textarea rows={3} className={inputCls} value={newOptions} onChange={(e) => setNewOptions(e.target.value)} />
            </div>
          )}

          {newType === 'matching' && (
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Juftlar (chap=oʻng, har qatorda bittadan)' : 'Pairs (left=right, one per line)'}</label>
              <textarea rows={3} className={inputCls} value={newPairs} onChange={(e) => setNewPairs(e.target.value)} placeholder="Kitob=Book" />
            </div>
          )}

          {newType === 'ordering' && (
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Toʻgʻri tartibdagi boʻlaklar (vergul bilan)' : 'Tokens in correct order (comma-separated)'}</label>
              <input className={inputCls} value={newTokens} onChange={(e) => setNewTokens(e.target.value)} placeholder="Bir, Ikki, Uch" />
            </div>
          )}

          {newType !== 'matching' && (
            <div>
              <label className={labelCls}>
                {newType === 'true_false'
                  ? lang === 'uz'
                    ? 'Toʻgʻri javob (True yoki False)'
                    : 'Correct answer (True or False)'
                  : lang === 'uz'
                  ? 'Toʻgʻri javob kaliti'
                  : 'Correct answer key'}
              </label>
              {newType === 'true_false' ? (
                <select className={inputCls} value={newCorrect || 'True'} onChange={(e) => setNewCorrect(e.target.value)}>
                  <option value="True">True</option>
                  <option value="False">False</option>
                </select>
              ) : (
                <input
                  className={inputCls}
                  value={newCorrect}
                  onChange={(e) => setNewCorrect(e.target.value)}
                  placeholder={lang === 'uz' ? 'Kutilgan aniq javob' : 'Exact expected answer'}
                />
              )}
            </div>
          )}

          {['fill_blank', 'short_answer', 'translation', 'problem_solving'].includes(newType) && (
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Qabul qilinadigan muqobil javoblar (vergul bilan)' : 'Acceptable alternate answers (comma-separated)'}</label>
              <input className={inputCls} value={newAlts} onChange={(e) => setNewAlts(e.target.value)} />
            </div>
          )}

          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Izoh / Tushuntirish' : 'Explanation'}</label>
            <textarea rows={2} className={inputCls} value={newExpl} onChange={(e) => setNewExpl(e.target.value)} />
          </div>

          <button type="submit" className={`${primaryBtnCls} w-full`}>
            {lang === 'uz' ? 'Mashqni saqlash' : 'Save exercise'}
          </button>
        </form>
      </Sheet>
    </div>
  );
};
