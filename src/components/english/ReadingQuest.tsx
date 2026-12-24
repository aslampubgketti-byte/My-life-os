import React, {useEffect, useState} from 'react';
import {CheckCircle2, Clock, Sparkles} from 'lucide-react';
import {AppDataState} from '../../types';
import {READING_PASSAGES} from '../../data/englishAcademyData';
import {awardAcademyXP} from '../../lib/academyUtils';
import {
  GeminiStatusResponse,
  appendGeminiUsage,
  getTodayUsageCount,
  sendGeminiRequest,
} from '../../lib/aiClient';
import {genId, todayISO} from '../../lib/utils';
import {useOnlineStatus} from '../../hooks/usePWA';
import {GeminiStatusBadge} from '../GeminiStatusBadge';
import {Card, primaryBtnCls, secondaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  aiStatus: GeminiStatusResponse | null;
}

export const ReadingQuest: React.FC<Props> = ({state, onUpdate, aiStatus}) => {
  const lang = state.settings.language;
  const isOnline = useOnlineStatus();

  const [passageId, setPassageId] = useState(READING_PASSAGES[0].id);
  const [timedMode, setTimedMode] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [aiNote, setAiNote] = useState('');
  const [loadingAI, setLoadingAI] = useState(false);
  const [aiError, setAiError] = useState('');

  const passage = READING_PASSAGES.find((p) => p.id === passageId) || READING_PASSAGES[0];

  useEffect(() => {
    if (!timedMode || submitted) return;
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [timedMode, submitted]);

  const selectPassage = (id: string) => {
    setPassageId(id);
    setAnswers({});
    setSubmitted(false);
    setElapsedSec(0);
    setAiNote('');
    setAiError('');
  };

  const submit = () => {
    const score = passage.questions.filter((q) => answers[q.id] === q.correctAnswer).length;
    setSubmitted(true);
    onUpdate((prev) => ({
      ...prev,
      englishAcademy: {
        ...awardAcademyXP(prev.englishAcademy, 'reading', 35, Math.max(4, Math.ceil((elapsedSec || 300) / 60))),
        readingAttempts: [
          {
            id: genId('rdg'),
            passageId: passage.id,
            level: passage.level,
            score,
            total: passage.questions.length,
            timedSec: timedMode ? elapsedSec : undefined,
            date: todayISO(),
          },
          ...prev.englishAcademy.readingAttempts,
        ].slice(0, 50),
      },
    }));
  };

  const askAIExplain = async () => {
    const wrong = passage.questions.filter((q) => answers[q.id] !== q.correctAnswer);
    setAiError('');
    setLoadingAI(true);
    const prompt =
      wrong.length > 0
        ? `Explain why these reading answers for "${passage.title}" (${passage.level}) are correct in ${lang === 'uz' ? 'Uzbek (Latin)' : 'English'} concisely:\n` +
          wrong
            .map(
              (q) =>
                `- Question: ${q.prompt}\n  User chose: ${answers[q.id] || 'no answer'}\n  Correct: ${q.correctAnswer}`,
            )
            .join('\n')
        : `Give 3 advanced reading comprehension tips and 3 key academic collocations from a CEFR ${passage.level} passage titled "${passage.title}" in ${lang === 'uz' ? 'Uzbek (Latin)' : 'English'}.`;

    const resp = await sendGeminiRequest({
      state,
      taskType: 'reading',
      question: prompt,
    });
    setLoadingAI(false);
    if (!resp.ok || !resp.data.reply) {
      setAiError(resp.data.message || (lang === 'uz' ? 'Gemini ulanmagan.' : 'Gemini unavailable.'));
      return;
    }
    setAiNote(resp.data.reply);
    onUpdate((prev) => ({
      ...prev,
      geminiAI: {...prev.geminiAI, usageLog: appendGeminiUsage(prev.geminiAI, resp.data, 'reading')},
    }));
  };

  const score = submitted
    ? passage.questions.filter((q) => answers[q.id] === q.correctAnswer).length
    : 0;
  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="space-y-4">
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Reading Quest</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? 'Original matnlar: MCQ, True/False/Not Given, Matching Headings va lugʻat savollari.'
              : 'Original passages with MCQ, True/False/Not Given, headings, and vocabulary questions.'}
          </p>
        </div>
        <GeminiStatusBadge
          status={aiStatus}
          isOnline={isOnline}
          enabled={state.geminiAI.enabled}
          usedToday={getTodayUsageCount(state.geminiAI)}
          dailyLimit={state.geminiAI.dailyLimit}
          lang={lang}
        />
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {READING_PASSAGES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => selectPassage(p.id)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium border cursor-pointer ${
                p.id === passage.id
                  ? 'border-[#14532D] bg-emerald-50/70 dark:bg-emerald-500/10 text-[#14532D] dark:text-emerald-300'
                  : 'border-slate-200 dark:border-[#262C36] bg-white dark:bg-[#161B22] text-slate-700 dark:text-slate-300'
              }`}
            >
              {p.level} · {lang === 'uz' ? p.titleUz : p.title}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setTimedMode((v) => !v)}
          className={`min-h-[38px] px-3 rounded-xl text-xs font-medium border inline-flex items-center gap-1.5 cursor-pointer tabular-nums ${
            timedMode
              ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
              : 'border-slate-200 dark:border-[#262C36] text-slate-600 dark:text-slate-400'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          {timedMode ? formatTime(elapsedSec) : lang === 'uz' ? 'Vaqt bilan' : 'Timed mode'}
        </button>
      </div>

      {/* Passage */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{passage.title}</h3>
          <span className="text-xs font-medium text-slate-500">{passage.level} · {passage.genre}</span>
        </div>
        <div className="space-y-3 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
          {passage.paragraphs.map((para) => (
            <p key={para.label}>
              <span className="font-bold text-[#14532D] dark:text-emerald-400 mr-2">{para.label}.</span>
              {para.text}
            </p>
          ))}
        </div>
      </Card>

      {/* Questions */}
      <Card className="p-5 space-y-4">
        {passage.questions.map((q, idx) => {
          const ok = submitted && answers[q.id] === q.correctAnswer;
          return (
            <div key={q.id} className="space-y-2 pb-3 border-b border-slate-100 dark:border-[#262C36] last:border-0 last:pb-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{q.type}</p>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                {idx + 1}. {q.prompt}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {q.options.map((opt) => {
                  const sel = answers[q.id] === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={submitted}
                      onClick={() => setAnswers((p) => ({...p, [q.id]: opt}))}
                      className={`p-3 rounded-xl text-left text-xs border transition-colors cursor-pointer ${
                        submitted && opt === q.correctAnswer
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-500 text-emerald-900 dark:text-emerald-200'
                          : submitted && sel && opt !== q.correctAnswer
                          ? 'bg-red-50 dark:bg-red-500/15 border-red-400 text-red-800 dark:text-red-200'
                          : sel
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
                          : 'border-slate-200 dark:border-[#262C36] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {submitted && (
                <p className={`text-xs ${ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
                  {ok ? '✓ ' : `✗ (${q.correctAnswer}) — `}
                  {lang === 'uz' ? q.explanationUz : q.explanationEn}
                </p>
              )}
            </div>
          );
        })}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {submitted ? (
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#14532D] dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              {score}/{passage.questions.length} (+35 XP)
            </div>
          ) : (
            <button type="button" onClick={submit} className={primaryBtnCls}>
              {lang === 'uz' ? 'Javoblarni tekshirish' : 'Check answers'}
            </button>
          )}
          {submitted && (
            <button type="button" onClick={() => void askAIExplain()} disabled={loadingAI} className={`${secondaryBtnCls} disabled:opacity-50`}>
              <Sparkles className="w-4 h-4" />
              {loadingAI ? (lang === 'uz' ? 'Tahlil...' : 'Explaining...') : lang === 'uz' ? 'AI chuqurroq izoh' : 'AI deeper explanation'}
            </button>
          )}
        </div>
        {aiError && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
            <span>{aiError}</span>
            <button type="button" onClick={() => void askAIExplain()} className="font-semibold underline shrink-0 cursor-pointer">
              {lang === 'uz' ? 'Qayta' : 'Retry'}
            </button>
          </div>
        )}
        {aiNote && (
          <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-xs whitespace-pre-wrap text-slate-800 dark:text-slate-200">
            {aiNote}
          </div>
        )}
      </Card>
    </div>
  );
};
