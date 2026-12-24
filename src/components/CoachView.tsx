import React, {useEffect, useState} from 'react';
import {Send, Trash2} from 'lucide-react';
import {AppDataState, CoachMessage} from '../types';
import {buildAISummaryText, genId, generateLocalCoachAnalysis} from '../lib/utils';
import {useOnlineStatus} from '../hooks/usePWA';
import {Card, inputCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

export const CoachView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const isOnline = useOnlineStatus();
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState<'checking' | 'ready' | 'unconfigured' | 'offline'>('checking');

  useEffect(() => {
    if (!isOnline) {
      setAiStatus('offline');
      return;
    }
    let cancelled = false;
    fetch('/api/coach/status')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Status error'))))
      .then((data: {configured?: boolean}) => {
        if (!cancelled) setAiStatus(data.configured ? 'ready' : 'unconfigured');
      })
      .catch(() => {
        if (!cancelled) setAiStatus('offline');
      });
    return () => {
      cancelled = true;
    };
  }, [isOnline]);

  const runLocalAnalysis = () => {
    const text = generateLocalCoachAnalysis(state, lang);
    const msg: CoachMessage = {
      id: genId('cm'),
      role: 'assistant',
      text,
      source: 'local',
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({...prev, coachMessages: [...prev.coachMessages, msg]}));
  };

  const askAI = async (promptText: string) => {
    const q = promptText.trim();
    if (!q || loading) return;

    const userMsg: CoachMessage = {
      id: genId('cm'),
      role: 'user',
      text: q,
      source: 'ai',
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({...prev, coachMessages: [...prev.coachMessages, userMsg]}));
    setQuestion('');

    if (!isOnline || aiStatus === 'offline' || aiStatus === 'unconfigured') {
      const reason = !isOnline || aiStatus === 'offline'
        ? lang === 'uz'
          ? 'Internet aloqasi yoʻq yoki serverga ulanib boʻlmadi. Quyida haqiqiy saqlangan maʼlumotlaringiz asosidagi mahalliy tahlil keltirilgan:'
          : 'No internet connection or server unreachable. Below is a local review computed from your saved data:'
        : lang === 'uz'
        ? 'Serverda tashqi AI xizmati sozlanmagan. Quyida haqiqiy maʼlumotlaringiz asosidagi mahalliy tahlil:'
        : 'External AI service is not configured on the server. Below is your local data analysis:';

      const fallbackMsg: CoachMessage = {
        id: genId('cm'),
        role: 'assistant',
        text: `${reason}\n\n${generateLocalCoachAnalysis(state, lang)}`,
        source: 'local',
        createdAt: new Date().toISOString(),
      };
      onUpdate((prev) => ({...prev, coachMessages: [...prev.coachMessages, fallbackMsg]}));
      return;
    }

    setLoading(true);
    try {
      const summary = state.settings.aiPrivacyAccepted ? buildAISummaryText(state) : 'User chose not to share activity summary.';
      const history = state.coachMessages.slice(-6).map((m) => ({role: m.role, text: m.text}));
      const resp = await fetch('/api/coach', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          question: q,
          language: lang,
          contextSummary: summary,
          history,
        }),
      });
      const data = (await resp.json()) as {reply?: string; message?: string};
      if (!resp.ok || !data.reply) {
        const errText =
          data.message ||
          (lang === 'uz'
            ? 'AI xizmati javob bera olmadi. Mahalliy tahlil tugmasidan foydalaning.'
            : 'AI service failed to respond. You can run the local review instead.');
        onUpdate((prev) => ({
          ...prev,
          coachMessages: [
            ...prev.coachMessages,
            {id: genId('cm'), role: 'assistant', text: errText, source: 'error', createdAt: new Date().toISOString()},
          ],
        }));
      } else {
        onUpdate((prev) => ({
          ...prev,
          coachMessages: [
            ...prev.coachMessages,
            {id: genId('cm'), role: 'assistant', text: data.reply!, source: 'ai', createdAt: new Date().toISOString()},
          ],
        }));
      }
    } catch {
      const errText =
        lang === 'uz'
          ? 'Tarmoq xatosi yuz berdi. Mahalliy tahlil tugmasidan foydalaning.'
          : 'Network error occurred. Use the local analysis button instead.';
      onUpdate((prev) => ({
        ...prev,
        coachMessages: [
          ...prev.coachMessages,
          {id: genId('cm'), role: 'assistant', text: errText, source: 'error', createdAt: new Date().toISOString()},
        ],
      }));
    } finally {
      setLoading(false);
    }
  };

  const quickPrompts =
    lang === 'uz'
      ? [
          'Bugungi natijamni halol tahlil qil va keyingi qadamni ayt.',
          'Bajarilmagan vazifalarni tartibga solishda yordam ber.',
          'Shu haftalik rivojlanishim boʻyicha amaliy reja tuz.',
          'Ingliz tilini har kuni barqaror oʻrganish uchun qisqa reja ber.',
        ]
      : [
          "Honestly review today's progress and suggest my next step.",
          'Help me prioritize my incomplete tasks.',
          'Create a realistic weekly action plan from my records.',
          'Give me a concise daily routine for learning English.',
        ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {aiStatus === 'ready'
              ? lang === 'uz'
                ? 'Onlayn AI ulangan · Internet talab qiladi'
                : 'AI service connected · Requires internet'
              : aiStatus === 'unconfigured'
              ? lang === 'uz'
                ? 'AI sozlanmagan — oflayn tahlil mavjud'
                : 'AI not configured — local analysis available'
              : aiStatus === 'offline'
              ? lang === 'uz'
                ? 'Oflayn — faqat mahalliy tahlil ishlaydi'
                : 'Offline — local analysis available'
              : lang === 'uz'
              ? 'Aloqa tekshirilmoqda...'
              : 'Checking availability...'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
            {lang === 'uz' ? 'AI Murabbiy' : 'AI Coach'}
          </h1>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={runLocalAnalysis} className={secondaryBtnCls}>
            {lang === 'uz' ? 'Oflayn tahlil' : 'Local review'}
          </button>
          {state.coachMessages.length > 0 && (
            <button
              type="button"
              onClick={() => onUpdate((prev) => ({...prev, coachMessages: []}))}
              className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-[#262C36] flex items-center justify-center text-slate-500 hover:text-red-700 cursor-pointer"
              aria-label="Clear chat"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Explicit Privacy Permission Toggle */}
      <Card className="p-4 flex items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
            {lang === 'uz'
              ? 'AI ga umumiy koʻrsatkichlarimni yuborishga ruxsat'
              : 'Allow sending activity summary to AI Coach'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? 'Faqat siz savol yuborganingizda bajarilgan vazifalar, odatlar va mashgʻulotlar soni yuboriladi. Kundalik matni va moliyaviy tafsilotlar yuborilmaydi.'
              : 'When enabled, only aggregated metrics (counts/minutes) are sent when you ask a question. Journal prose is never uploaded.'}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={state.settings.aiPrivacyAccepted}
          onClick={() =>
            onUpdate((prev) => ({
              ...prev,
              settings: {...prev.settings, aiPrivacyAccepted: !prev.settings.aiPrivacyAccepted},
            }))
          }
          className={`w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
            state.settings.aiPrivacyAccepted ? 'bg-[#14532D] dark:bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
          }`}
        >
          <span
            className={`block w-6 h-6 rounded-full bg-white shadow-sm transition-transform ${
              state.settings.aiPrivacyAccepted ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </Card>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {quickPrompts.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => askAI(p)}
            disabled={loading}
            className="p-3 rounded-xl border border-slate-200 dark:border-[#262C36] bg-white dark:bg-[#161B22] hover:border-slate-300 dark:hover:border-slate-600 text-left text-xs text-slate-700 dark:text-slate-300 cursor-pointer disabled:opacity-50"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Conversation History */}
      <Card className="p-4 min-h-[240px] max-h-[460px] overflow-y-auto space-y-3">
        {state.coachMessages.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              {lang === 'uz'
                ? 'Quruq motivatsiya emas — aniq va halol tahlil.'
                : 'No empty motivation — honest, practical review.'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'uz'
                ? 'Yuqoridagi tezkor savollardan birini bosing yoki “Oflayn tahlil” tugmasini ishlating.'
                : 'Tap a quick prompt above or run an instant local review.'}
            </p>
          </div>
        ) : (
          state.coachMessages.map((m) => (
            <div
              key={m.id}
              className={`p-3.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'ml-8 bg-[#14532D] text-white dark:bg-emerald-700'
                  : m.source === 'error'
                  ? 'mr-4 bg-red-50 dark:bg-red-500/10 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-500/20'
                  : 'mr-4 bg-slate-100 dark:bg-white/5 text-slate-800 dark:text-slate-200'
              }`}
            >
              {m.role === 'assistant' && (
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  {m.source === 'ai'
                    ? 'AI Murabbiy'
                    : m.source === 'local'
                    ? lang === 'uz'
                      ? 'Mahalliy tahlil (oflayn)'
                      : 'Local analysis (offline)'
                    : lang === 'uz'
                    ? 'Xatolik'
                    : 'Error'}
                </p>
              )}
              {m.text}
            </div>
          ))
        )}
        {loading && (
          <div className="mr-4 p-3 rounded-2xl bg-slate-100 dark:bg-white/5 text-xs text-slate-500">
            {lang === 'uz' ? 'Tahlil qilinmoqda...' : 'Analyzing...'}
          </div>
        )}
      </Card>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void askAI(question);
        }}
        className="flex gap-2"
      >
        <input
          className={inputCls}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={lang === 'uz' ? 'Savolingizni yozing...' : 'Ask your coach...'}
        />
        <button type="submit" disabled={loading || !question.trim()} className={`${primaryBtnCls} disabled:opacity-50`}>
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
