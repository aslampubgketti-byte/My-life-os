import React, {useEffect, useState} from 'react';
import {onAuthStateChanged} from 'firebase/auth';
import {AlertCircle, Loader2, RotateCcw, Send, Sparkles, Trash2} from 'lucide-react';
import {AppDataState, ArabicCoachMessage} from '../../types';
import {
  ARABIC_GRAMMAR_LESSONS,
  ARABIC_READING_PASSAGES,
  READING_RULE_LESSONS,
} from '../../data/arabicAcademyData';
import {
  appendGeminiUsage,
  fetchGeminiStatus,
  GeminiStatusResponse,
  getTodayUsageCount,
  sendGeminiRequest,
} from '../../lib/aiClient';
import {auth} from '../../lib/firebase';
import {useOnlineStatus} from '../../hooks/usePWA';
import {genId} from '../../lib/utils';
import {GeminiStatusBadge} from '../GeminiStatusBadge';
import {Card, inputCls, primaryBtnCls, secondaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

const QUICK_PROMPTS_UZ = [
  'Ismiy gapdagi mubtado va xabarni oddiy harakatli misol bilan tushuntir.',
  '«كَتَبَ» va «يَكْتُبُ» oʻrtasidagi farqni oʻzbekcha izohla.',
  'Shamsiyya va qamariyya harflarini eslab qolish uchun qisqa usul ber.',
  'Fusha va kundalik arab shevalari oʻrtasidagi asosiy farqlar nima?',
];

export const ArabicAITeacher: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const ar = state.arabicAcademy;
  const isOnline = useOnlineStatus();
  const usedToday = getTodayUsageCount(state.geminiAI);

  const [status, setStatus] = useState<GeminiStatusResponse | null>(null);
  const [question, setQuestion] = useState('');
  const [lessonCtx, setLessonCtx] = useState('');
  const [loading, setLoading] = useState(false);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);

  useEffect(() => {
    return onAuthStateChanged(auth, () => {
      void fetchGeminiStatus().then(setStatus);
    });
  }, []);

  const contextOptions = [
    ...READING_RULE_LESSONS.slice(0, 5).map((r) => `Qoida: ${r.titleUz}`),
    ...ARABIC_GRAMMAR_LESSONS.slice(0, 8).map((g) => `${g.level} ${g.branch}: ${g.titleUz}`),
    ...ARABIC_READING_PASSAGES.slice(0, 4).map((p) => `${p.level} Matn: ${p.titleUz}`),
  ];

  const askTeacher = async (rawPrompt?: string) => {
    const clean = (rawPrompt ?? question).trim();
    if (!clean || loading) return;
    setLoading(true);
    setLastFailedPrompt(null);

    const userMsg: ArabicCoachMessage = {
      id: genId('armsg'),
      role: 'user',
      text: clean,
      lessonContext: lessonCtx || undefined,
      source: 'local',
      createdAt: new Date().toISOString(),
    };

    const fullQuestion = lessonCtx
      ? `[Lesson context: ${lessonCtx}]\n${clean}`
      : clean;

    const history = ar.coachMessages
      .filter((m) => m.source !== 'error')
      .slice(-6)
      .map((m) => ({role: m.role, text: m.text}));

    const res = await sendGeminiRequest({
      state,
      taskType: 'arabic',
      question: fullQuestion,
      history,
    });

    setLoading(false);

    if (!res.ok || !res.data.reply) {
      setLastFailedPrompt(clean);
      const errMsg: ArabicCoachMessage = {
        id: genId('armsg'),
        role: 'assistant',
        text:
          res.data.message ||
          (lang === 'uz'
            ? 'Gemini bilan aloqa boʻlmadi. Birozdan soʻng qayta urinib koʻring.'
            : 'Unable to reach Gemini right now. Please retry shortly.'),
        errorCode: res.data.error,
        retryable: res.data.retryable,
        source: 'error',
        createdAt: new Date().toISOString(),
      };
      onUpdate((prev) => ({
        ...prev,
        arabicAcademy: {
          ...prev.arabicAcademy,
          coachMessages: [...prev.arabicAcademy.coachMessages, userMsg, errMsg].slice(-40),
        },
      }));
      return;
    }

    const aiMsg: ArabicCoachMessage = {
      id: genId('armsg'),
      role: 'assistant',
      text: res.data.reply,
      model: res.data.model,
      source: 'gemini',
      createdAt: new Date().toISOString(),
    };

    setQuestion('');
    onUpdate((prev) => ({
      ...prev,
      geminiAI: {
        ...prev.geminiAI,
        usageLog: appendGeminiUsage(prev.geminiAI, res.data, 'arabic'),
      },
      arabicAcademy: {
        ...prev.arabicAcademy,
        coachMessages: [...prev.arabicAcademy.coachMessages, userMsg, aiMsg].slice(-40),
      },
    }));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
            {lang === 'uz' ? 'AI Arab tili ustozi (الفصحى)' : 'AI Arabic Teacher (MSA)'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {lang === 'uz'
              ? 'Oʻzbekcha tushuntirish, aniq harakatlar, qatʼiy Nahv/Sarf qoidalari. Rasmiy CEFR bahosi qoʻyilmaydi.'
              : 'Uzbek explanations, vocalized MSA examples, consensus vs khilaf separated. No official CEFR scores.'}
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

      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
          <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={ar.aiDataPermission}
              onChange={(e) =>
                onUpdate((prev) => ({
                  ...prev,
                  arabicAcademy: {
                    ...prev.arabicAcademy,
                    aiDataPermission: e.target.checked,
                  },
                }))
              }
              className="mt-0.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
            <span>
              {lang === 'uz'
                ? 'AI ustozga joriy Arab darajasi va koʻnikma statistikasini oʻqishga ruxsat berish'
                : 'Allow AI Teacher to read my Arabic level and skill progress'}
            </span>
          </label>

          <select
            value={lessonCtx}
            onChange={(e) => setLessonCtx(e.target.value)}
            className={`${inputCls} text-xs min-h-[38px]`}
          >
            <option value="">
              {lang === 'uz' ? 'Dars konteksti (ixtiyoriy)' : 'Lesson context (optional)'}
            </option>
            {contextOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.09] text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            {lang === 'uz'
              ? 'Standart til — zamonaviy adabiy arab tili (الفصحى). Sheva soʻralsa alohida belgilanadi. Olimlar oʻrtasidagi ixtilofli (خلاف) masalalar ijmo qoidalaridan ajratib tushuntiriladi.'
              : 'Default register is Modern Standard Arabic (MSA). Scholarly disagreements (khilaf) are distinguished from standard grammar consensus.'}
          </span>
        </div>
      </Card>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS_UZ.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => void askTeacher(p)}
            disabled={loading}
            className="text-left min-h-[34px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/[0.09] bg-white/80 dark:bg-[#151D19]/75 text-xs text-slate-700 dark:text-slate-300 hover:bg-emerald-500/10 cursor-pointer"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Chat History */}
      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Suhbat tarixi' : 'Conversation'}
          </span>
          {ar.coachMessages.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onUpdate((prev) => ({
                  ...prev,
                  arabicAcademy: {...prev.arabicAcademy, coachMessages: []},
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
          {ar.coachMessages.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              {lang === 'uz'
                ? 'Harakat, eʼrob, feʼl boblari, tarjima yoki yozma matn haqida istalgan savol bering.'
                : 'Ask about harakat, i’rab, verb forms, translation, or MSA usage.'}
            </p>
          ) : (
            ar.coachMessages.map((m) => (
              <div
                key={m.id}
                className={`p-3.5 rounded-2xl text-xs leading-relaxed space-y-1 ${
                  m.role === 'user'
                    ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)] ml-8'
                    : m.source === 'error'
                    ? 'bg-red-500/10 border border-red-500/30 text-red-800 dark:text-red-300 mr-6'
                    : 'glass-surface-subtle text-slate-800 dark:text-slate-200 mr-6'
                }`}
              >
                {m.lessonContext && (
                  <p className="text-[10px] opacity-75">{m.lessonContext}</p>
                )}
                <p className="whitespace-pre-wrap">{m.text}</p>
                {m.model && (
                  <p className="text-[10px] text-slate-400 pt-1">{m.model}</p>
                )}
              </div>
            ))
          )}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 px-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              {lang === 'uz' ? 'Javob tayyorlanmoqda...' : 'Thinking...'}
            </div>
          )}
        </div>

        {lastFailedPrompt && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void askTeacher(lastFailedPrompt)}
              className={secondaryBtnCls}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {lang === 'uz' ? 'Qayta urinish' : 'Retry'}
            </button>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askTeacher();
          }}
          className="flex gap-2 pt-2 border-t border-slate-100 dark:border-white/[0.09]"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              lang === 'uz'
                ? 'Savolingizni yozing (masalan: idofa qanday tuziladi?)...'
                : 'Ask your Arabic question...'
            }
            className={`${inputCls} flex-1`}
          />
          <button type="submit" disabled={loading || !question.trim()} className={primaryBtnCls}>
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">{lang === 'uz' ? 'Yuborish' : 'Send'}</span>
          </button>
        </form>
      </Card>
    </div>
  );
};
