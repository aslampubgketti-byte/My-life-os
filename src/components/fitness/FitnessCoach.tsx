import React, {useEffect, useRef, useState} from 'react';
import {onAuthStateChanged} from 'firebase/auth';
import {AlertTriangle, Loader2, RotateCw, Send, ShieldCheck, Sparkles, Trash2} from 'lucide-react';
import {AppDataState, FitnessCoachMessage} from '../../types';
import {
  appendGeminiUsage,
  fetchGeminiStatus,
  GeminiStatusResponse,
  getTodayUsageCount,
  sendGeminiRequest,
} from '../../lib/aiClient';
import {genId} from '../../lib/utils';
import {auth} from '../../lib/firebase';
import {GeminiStatusBadge} from '../GeminiStatusBadge';
import {ConfirmDialog, inputCls, primaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

const QUICK_PROMPTS = {
  uz: [
    'Otjimaniya va squats mashqlarida texnikani qanday yaxshilash mumkin?',
    'Mening haftalik rejam asosida tiklanish va mashgʻulot muvozanatini tahlil qil.',
    'Soʻnggi mashgʻulotlarim asosida xavfsiz progres uchun tavsiya ber.',
    'Mashgʻulotdan keyin muvozanatli ovqatlanish gʻoyalarini ayt.',
    'Ogʻir kunlarda charchoqni hisobga olib yengil harakat rejasini tuz.',
  ],
  en: [
    'How can I improve my form on push-ups and squats?',
    'Review my weekly workout and recovery balance using my saved plan.',
    'Suggest safe progression based on my recent logged workouts.',
    'Share balanced post-workout meal ideas without strict dieting.',
    'Suggest a gentle low-energy mobility session for tiring days.',
  ],
};

export const FitnessCoach: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const aiPermission = state.fitness.settings.aiDataPermission;
  const messages = state.fitness.coachMessages;

  const [status, setStatus] = useState<GeminiStatusResponse | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [lastQuestion, setLastQuestion] = useState('');
  const [clearOpen, setClearOpen] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, () => {
      void fetchGeminiStatus().then(setStatus);
    });
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      unsubAuth();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [messages.length, loading]);

  const usedToday = getTodayUsageCount(state.geminiAI);

  const sendPrompt = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || loading) return;
    setLastQuestion(clean);
    setInput('');

    const userMsg: FitnessCoachMessage = {
      id: genId('fcm'),
      role: 'user',
      text: clean,
      source: 'local',
      createdAt: new Date().toISOString(),
    };

    onUpdate((prev) => ({
      ...prev,
      fitness: {
        ...prev.fitness,
        coachMessages: [...prev.fitness.coachMessages, userMsg].slice(-60),
      },
    }));

    setLoading(true);
    const history = messages
      .filter((m) => m.source !== 'error')
      .slice(-6)
      .map((m) => ({role: m.role, text: m.text}));

    const res = await sendGeminiRequest({
      state,
      taskType: 'fitness',
      question: clean,
      history,
      language: lang,
    });
    setLoading(false);

    const botMsg: FitnessCoachMessage = res.ok && res.data.reply
      ? {
          id: genId('fcm'),
          role: 'assistant',
          text: res.data.reply,
          model: res.data.model,
          latencyMs: res.data.latencyMs,
          source: 'gemini',
          createdAt: new Date().toISOString(),
        }
      : {
          id: genId('fcm'),
          role: 'assistant',
          text:
            res.data.message ||
            (lang === 'uz'
              ? 'Javob olishda xatolik yuz berdi. Qaytadan urinib koʻring.'
              : 'Unable to get a response right now. Please try again.'),
          errorCode: res.data.error,
          retryable: res.data.retryable,
          source: 'error',
          createdAt: new Date().toISOString(),
        };

    onUpdate((prev) => ({
      ...prev,
      geminiAI: {
        ...prev.geminiAI,
        usageLog: res.ok
          ? appendGeminiUsage(prev.geminiAI, res.data, 'fitness')
          : prev.geminiAI.usageLog,
      },
      fitness: {
        ...prev.fitness,
        coachMessages: [...prev.fitness.coachMessages, botMsg].slice(-60),
      },
    }));
  };

  return (
    <div className="space-y-4">
      {/* Header + Permission Toggle */}
      <div className="glass-surface rounded-3xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white inline-flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              {lang === 'uz' ? 'AI Fitness Murabbiy' : 'AI Fitness Coach'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'uz'
                ? 'Gemini orqali texnika, reja va xavfsiz progres boʻyicha yordam.'
                : 'Powered by Gemini for form cues, plans, and safe progression.'}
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

        <label className="flex items-start gap-2.5 rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-white/50 dark:bg-white/[0.03] p-3 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={aiPermission}
            onChange={(e) =>
              onUpdate((prev) => ({
                ...prev,
                fitness: {
                  ...prev.fitness,
                  settings: {...prev.fitness.settings, aiDataPermission: e.target.checked},
                },
              }))
            }
            className="w-4 h-4 mt-0.5 accent-[var(--lg-accent)] shrink-0"
          />
          <span className="text-slate-700 dark:text-slate-200 leading-relaxed">
            <ShieldCheck className="w-3.5 h-3.5 inline mr-1 text-emerald-700 dark:text-emerald-400" />
            {lang === 'uz'
              ? 'AI Murabbiyga saqlangan mashgʻulotlar, reja, suv va tiklanish yozuvlarimni oʻqishga ruxsat beraman (faqat tahlil uchun).'
              : 'Allow AI Coach to read my saved workouts, plans, water, and recovery logs for tailored answers.'}
          </span>
        </label>

        <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          {lang === 'uz'
            ? 'AI tibbiy tashxis qoʻymaydi, ogʻriq ustidan mashq qilishni tavsiya etmaydi va mavjud boʻlmagan natijalarni toʻqib chiqarmaydi.'
            : 'AI does not provide medical diagnoses, never recommends pushing through pain, and will not invent missing stats.'}
        </p>
      </div>

      {/* Chat Area */}
      <div className="glass-surface rounded-3xl p-4 sm:p-5 flex flex-col gap-4 min-h-[340px]">
        <div className="flex-1 space-y-3 max-h-dvh-50 overflow-y-auto pr-1">
          {messages.length === 0 ? (
            <div className="space-y-3 py-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {lang === 'uz' ? 'Tezkor savollar:' : 'Suggested prompts:'}
              </p>
              <div className="flex flex-wrap gap-2">
                {QUICK_PROMPTS[lang].map((q, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => sendPrompt(q)}
                    className="text-left text-xs px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white/60 dark:bg-white/[0.04] hover:bg-emerald-500/10 text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                      : msg.source === 'error'
                      ? 'bg-red-500/10 border border-red-500/30 text-red-900 dark:text-red-200'
                      : 'bg-slate-100/90 dark:bg-white/[0.06] text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {msg.text}
                  {msg.source === 'error' && msg.retryable && lastQuestion && (
                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={() => sendPrompt(lastQuestion)}
                        className="min-h-[32px] px-3 rounded-lg bg-red-600 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        {lang === 'uz' ? 'Qayta urinish' : 'Retry'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              {lang === 'uz' ? 'Gemini javob tayyorlamoqda...' : 'Gemini is thinking...'}
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(input);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              lang === 'uz'
                ? 'Texnika, reja yoki tiklanish haqida soʻrang...'
                : 'Ask about form, planning, or recovery...'
            }
            className={inputCls}
            disabled={loading}
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label={lang === 'uz' ? 'Xabar yuborish' : 'Send message'}
            className={primaryBtnCls}
          >
            <Send className="w-4 h-4" />
          </button>
        </form>

        {messages.length > 0 && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setClearOpen(true)}
              className="text-xs text-slate-500 hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {lang === 'uz' ? 'Suhbatni tozalash' : 'Clear chat'}
            </button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={clearOpen}
        title={lang === 'uz' ? 'Suhbat tarixini tozalaysizmi?' : 'Clear Fitness Coach chat?'}
        description={
          lang === 'uz'
            ? 'Mashgʻulot yozuvlaringizga taʼsir qilmaydi.'
            : 'Your saved workouts and plans will not be affected.'
        }
        confirmLabel={lang === 'uz' ? 'Tozalash' : 'Clear'}
        cancelLabel={lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
        destructive
        onConfirm={() => {
          onUpdate((prev) => ({
            ...prev,
            fitness: {...prev.fitness, coachMessages: []},
          }));
          setClearOpen(false);
        }}
        onCancel={() => setClearOpen(false)}
      />
    </div>
  );
};
