import React, {useEffect, useState} from 'react';
import {onAuthStateChanged} from 'firebase/auth';
import {Loader2, RotateCcw, Send, ShieldCheck, Sparkles, Trash2} from 'lucide-react';
import {AppDataState, IlmCoachMessage} from '../../types';
import {
  appendGeminiUsage,
  fetchGeminiStatus,
  GeminiStatusResponse,
  getTodayUsageCount,
  sendGeminiRequest,
} from '../../lib/aiClient';
import {getCourseLessons} from '../../lib/ilmUtils';
import {auth} from '../../lib/firebase';
import {useOnlineStatus} from '../../hooks/usePWA';
import {genId} from '../../lib/utils';
import {GeminiStatusBadge} from '../GeminiStatusBadge';
import {Card, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

export const IlmAITeacher: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const ilm = state.ilmAcademy;
  const isOnline = useOnlineStatus();

  const [status, setStatus] = useState<GeminiStatusResponse | null>(null);
  const [question, setQuestion] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [selectedLessonId, setSelectedLessonId] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    return onAuthStateChanged(auth, () => {
      void fetchGeminiStatus().then((res) => setStatus(res));
    });
  }, []);

  const userCourses = ilm.courses.filter((c) => !c.linkedAcademy);
  const chosenCourse = userCourses.find((c) => c.id === selectedCourseId) || null;
  const chosenLessons = chosenCourse ? getCourseLessons(chosenCourse) : [];
  const chosenLesson = chosenLessons.find((l) => l.id === selectedLessonId) || null;

  const usedToday = getTodayUsageCount(state.geminiAI);

  const askTeacher = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q || loading) return;
    setLoading(true);
    setQuestion('');

    const contextLabel = chosenLesson
      ? `${chosenCourse?.title} · ${chosenLesson.title}`
      : chosenCourse?.title || undefined;

    const lessonGrounding =
      ilm.aiDataPermission && chosenLesson
        ? `\n\n[TANLANGAN DARS MATNI]:\nSarlavha: ${chosenLesson.title}\nIzoh: ${chosenLesson.explanation.slice(0, 1200)}\nMisollar: ${chosenLesson.examples.slice(0, 4).join(' | ')}`
        : '';

    const fullPrompt = `${q}${lessonGrounding}`;

    const userMsg: IlmCoachMessage = {
      id: genId('ilmusr'),
      role: 'user',
      text: q,
      contextLabel,
      source: 'local',
      createdAt: new Date().toISOString(),
    };

    onUpdate((prev) => ({
      ...prev,
      ilmAcademy: {
        ...prev.ilmAcademy,
        coachMessages: [...prev.ilmAcademy.coachMessages, userMsg].slice(-60),
      },
    }));

    const history = ilm.coachMessages
      .filter((m) => m.source !== 'error')
      .slice(-6)
      .map((m) => ({role: m.role, text: m.text}));

    const res = await sendGeminiRequest({
      state,
      taskType: 'ilm',
      question: fullPrompt,
      history,
      language: lang,
    });

    const assistantMsg: IlmCoachMessage = res.ok
      ? {
          id: genId('ilmai'),
          role: 'assistant',
          text: res.data.reply || '',
          contextLabel,
          model: res.data.model,
          source: 'gemini',
          createdAt: new Date().toISOString(),
        }
      : {
          id: genId('ilmerr'),
          role: 'assistant',
          text:
            res.data.message ||
            (lang === 'uz'
              ? 'AI javob qaytara olmadi. Keyinroq qayta urinib koʻring.'
              : 'AI could not respond. Please retry later.'),
          errorCode: res.data.error,
          retryable: res.data.retryable ?? true,
          source: 'error',
          createdAt: new Date().toISOString(),
        };

    onUpdate((prev) => ({
      ...prev,
      geminiAI: {
        ...prev.geminiAI,
        usageLog: appendGeminiUsage(prev.geminiAI, res.data, 'ilm'),
      },
      ilmAcademy: {
        ...prev.ilmAcademy,
        coachMessages: [...prev.ilmAcademy.coachMessages, assistantMsg].slice(-60),
      },
    }));

    setLoading(false);
  };

  const quickPrompts =
    lang === 'uz'
      ? [
          'Bu mavzuni sodda oʻzbek tilida va misollar bilan tushuntiring.',
          'Ushbu mavzu boʻyicha 3 ta test savoli va aniq javob kaliti tuzing.',
          'Darsni qisqa konspekt shaklida xulosalang.',
          'Xato qilgan savolimni qanday tez eslab qolsam boʻladi?',
          'Bugungi 30 daqiqalik oʻqish rejasini tuzing.',
        ]
      : [
          'Explain this topic simply with concrete examples.',
          'Create 3 practice questions with clear answer keys.',
          'Summarize this lesson into short bullet notes.',
          'How can I remember concepts I keep missing?',
          'Build a focused 30-minute study plan for today.',
        ];

  const lastUserQuestion = [...ilm.coachMessages].reverse().find((m) => m.role === 'user')?.text;

  return (
    <div className="space-y-4">
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              {lang === 'uz' ? 'AI Shaxsiy Ustoz (Gemini)' : 'AI Personal Teacher (Gemini)'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {lang === 'uz'
                ? 'Javoblar [TASDIQLANGAN DARS MAʼLUMOTI] va [AI TUSHUNTIRISHI] ga ajratiladi. Soxta sertifikat yoki natija berilmaydi.'
                : 'Separates verified lesson facts from AI explanations. Never invents official certificates or scores.'}
            </p>
          </div>
          <GeminiStatusBadge
            status={status}
            isOnline={isOnline}
            enabled={state.geminiAI.enabled}
            usedToday={usedToday}
            dailyLimit={state.geminiAI.dailyLimit}
            lang={lang}
          />
        </div>

        {/* Explicit Permission Toggle */}
        <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-white/[0.09] glass-surface-subtle text-xs cursor-pointer">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={ilm.aiDataPermission}
            onChange={(e) =>
              onUpdate((prev) => ({
                ...prev,
                ilmAcademy: {...prev.ilmAcademy, aiDataPermission: e.target.checked},
              }))
            }
          />
          <span className="text-slate-700 dark:text-slate-300 space-y-0.5">
            <span className="font-semibold flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              {lang === 'uz'
                ? 'Kurs va progress maʼlumotlarini AI ga ulashga ruxsat'
                : 'Allow sharing ILM course & progress summary with Gemini'}
            </span>
            <span className="block text-[11px] text-slate-500">
              {lang === 'uz'
                ? 'Oʻchirilsa, AI faqat umumiy savollarga javob beradi va shaxsiy yozuvlaringizni koʻrmaydi.'
                : 'When off, Gemini answers generally without accessing your courses or scores.'}
            </span>
          </span>
        </label>

        {/* Grounding course/lesson selector */}
        {userCourses.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kurs (ixtiyoriy kontekst)' : 'Course (optional context)'}</label>
              <select
                className={inputCls}
                value={selectedCourseId}
                onChange={(e) => {
                  setSelectedCourseId(e.target.value);
                  setSelectedLessonId('');
                }}
              >
                <option value="">{lang === 'uz' ? 'Umumiy savol' : 'General question'}</option>
                {userCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Dars (ixtiyoriy)' : 'Lesson (optional)'}</label>
              <select
                className={inputCls}
                value={selectedLessonId}
                disabled={!chosenCourse}
                onChange={(e) => setSelectedLessonId(e.target.value)}
              >
                <option value="">—</option>
                {chosenLessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Quick prompts */}
        <div className="flex flex-wrap gap-1.5">
          {quickPrompts.map((qp) => (
            <button
              key={qp}
              type="button"
              disabled={loading}
              onClick={() => void askTeacher(qp)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/[0.09] hover:bg-slate-50 dark:hover:bg-white/[0.03] text-[11px] font-medium text-slate-700 dark:text-slate-300 cursor-pointer disabled:opacity-50"
            >
              {qp}
            </button>
          ))}
        </div>
      </Card>

      {/* Conversation */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Suhbat' : 'Conversation'}
          </h3>
          {ilm.coachMessages.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onUpdate((prev) => ({
                  ...prev,
                  ilmAcademy: {...prev.ilmAcademy, coachMessages: []},
                }))
              }
              className="text-xs text-slate-500 hover:text-red-600 flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {lang === 'uz' ? 'Tozalash' : 'Clear'}
            </button>
          )}
        </div>

        <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
          {ilm.coachMessages.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'uz'
                ? 'Istalgan fan boʻyicha savol bering — AI sizga oʻzbek tilida tushuntirib beradi.'
                : 'Ask a question on any subject to get grounded explanations.'}
            </p>
          ) : (
            ilm.coachMessages.map((m) => (
              <div
                key={m.id}
                className={`p-3.5 rounded-2xl text-xs whitespace-pre-wrap leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-emerald-600/12 border border-emerald-500/25 ml-6 text-slate-900 dark:text-slate-100'
                    : m.source === 'error'
                    ? 'bg-red-500/10 border border-red-500/30 mr-6 text-red-900 dark:text-red-200'
                    : 'glass-surface-subtle mr-6 text-slate-800 dark:text-slate-200'
                }`}
              >
                {m.contextLabel && (
                  <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 mb-1">
                    {m.contextLabel}
                  </p>
                )}
                <p>{m.text}</p>
                {m.source === 'error' && m.retryable && lastUserQuestion && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void askTeacher(lastUserQuestion)}
                    className={`${secondaryBtnCls} mt-2 min-h-[32px] px-3 text-xs`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {lang === 'uz' ? 'Qayta urinish' : 'Retry'}
                  </button>
                )}
              </div>
            ))
          )}
          {loading && (
            <div className="p-3 rounded-2xl glass-surface-subtle mr-6 text-xs text-slate-500 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              {lang === 'uz' ? 'Gemini oʻylamoqda...' : 'Gemini is thinking...'}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askTeacher(question);
          }}
          className="flex gap-2"
        >
          <input
            className={`${inputCls} flex-1`}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={lang === 'uz' ? 'Savolingizni yozing...' : 'Ask your teacher...'}
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className={`${primaryBtnCls} shrink-0 disabled:opacity-50`}
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">{lang === 'uz' ? 'Yuborish' : 'Send'}</span>
          </button>
        </form>
      </Card>
    </div>
  );
};
