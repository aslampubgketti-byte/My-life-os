import React, {useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Gauge,
  RefreshCw,
  Send,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {AppDataState, ContextAreaKey, GeminiMessage} from '../types';
import {genId, generateLocalCoachAnalysis} from '../lib/utils';
import {
  GeminiStatusResponse,
  appendGeminiUsage,
  fetchGeminiStatus,
  getTodayUsageCount,
  sendGeminiRequest,
} from '../lib/aiClient';
import {useOnlineStatus} from '../hooks/usePWA';
import {GeminiStatusBadge} from './GeminiStatusBadge';
import {Card, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

const CONTEXT_AREAS: {key: ContextAreaKey; uz: string; en: string}[] = [
  {key: 'goals', uz: 'Maqsadlar (sarlavhalar)', en: 'Goals (titles)'},
  {key: 'tasks', uz: 'Bugungi vazifalar (soni / sarlavha)', en: 'Today tasks (counts / titles)'},
  {key: 'learning', uz: 'Ingliz akademiyasi darajasi & streak', en: 'English Academy level & streak'},
  {key: 'vocabulary', uz: 'Lugʻat (oxirgi soʻzlar / soni)', en: 'Vocabulary (counts / recent words)'},
  {key: 'schedule', uz: 'Kunlik oʻqish vaqti va imtihon sanasi', en: 'Daily study minutes & exam date'},
  {key: 'fitness', uz: 'Mashgʻulotlar soni', en: 'Workout log count'},
  {key: 'notes', uz: 'Eslatmalar soni (matni emas)', en: 'Note counts (never full prose)'},
];

export const CoachView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const isOnline = useOnlineStatus();
  const [tab, setTab] = useState<'chat' | 'quota' | 'privacy'>('chat');
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<GeminiStatusResponse | null>(null);
  const [checking, setChecking] = useState(false);
  const [lastRequest, setLastRequest] = useState<{text: string; taskType: GeminiMessage['taskType']} | null>(null);

  const ai = state.geminiAI;
  const usedTodayLocal = useMemo(() => getTodayUsageCount(ai), [ai]);

  const refreshStatus = async () => {
    if (!isOnline) {
      setStatus(null);
      return;
    }
    setChecking(true);
    const data = await fetchGeminiStatus();
    setStatus(data);
    setChecking(false);
  };

  useEffect(() => {
    void refreshStatus();
  }, [isOnline]);

  const totalTokens = useMemo(
    () => ai.usageLog.reduce((sum, u) => sum + u.inputTokens + u.outputTokens, 0),
    [ai.usageLog],
  );

  const runLocalAnalysis = () => {
    const text = generateLocalCoachAnalysis(state, lang);
    const msg: GeminiMessage = {
      id: genId('gm'),
      role: 'assistant',
      taskType: 'coach',
      text,
      source: 'local',
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({
      ...prev,
      geminiAI: {...prev.geminiAI, messages: [...prev.geminiAI.messages, msg]},
    }));
  };

  const askGemini = async (promptText: string, taskType: GeminiMessage['taskType'] = 'coach') => {
    const q = promptText.trim();
    if (!q || loading) return;
    setLastRequest({text: q, taskType});

    const userMsg: GeminiMessage = {
      id: genId('gm'),
      role: 'user',
      taskType,
      text: q,
      source: 'gemini',
      createdAt: new Date().toISOString(),
    };

    const history = ai.messages
      .filter((m) => m.source !== 'error')
      .slice(-8)
      .map((m) => ({role: m.role, text: m.text}));

    onUpdate((prev) => ({
      ...prev,
      geminiAI: {...prev.geminiAI, messages: [...prev.geminiAI.messages, userMsg]},
    }));
    setQuestion('');

    if (!isOnline) {
      const fallbackMsg: GeminiMessage = {
        id: genId('gm'),
        role: 'assistant',
        taskType,
        text:
          (lang === 'uz'
            ? 'Oflayn holat: internet aloqasi yoʻq. Quyida saqlangan maʼlumotlaringiz asosidagi mahalliy tahlil keltirilgan:\n\n'
            : 'Offline: no internet connection. Below is a local review computed from your saved records:\n\n') +
          generateLocalCoachAnalysis(state, lang),
        source: 'local',
        createdAt: new Date().toISOString(),
      };
      onUpdate((prev) => ({
        ...prev,
        geminiAI: {...prev.geminiAI, messages: [...prev.geminiAI.messages, fallbackMsg]},
      }));
      return;
    }

    setLoading(true);
    const resp = await sendGeminiRequest({
      state,
      taskType,
      question: q,
      history,
    });
    setLoading(false);

    const assistantMsg: GeminiMessage = resp.ok && resp.data.reply
      ? {
          id: genId('gm'),
          role: 'assistant',
          taskType,
          text: resp.data.reply,
          model: resp.data.model,
          latencyMs: resp.data.latencyMs,
          source: 'gemini',
          createdAt: new Date().toISOString(),
        }
      : {
          id: genId('gm'),
          role: 'assistant',
          taskType,
          text:
            resp.data.message ||
            (lang === 'uz'
              ? 'Gemini hozircha javob bera olmadi. Qayta urinib koʻring.'
              : 'Gemini could not respond right now. Please retry.'),
          errorCode: resp.data.error,
          retryable: resp.data.retryable,
          source: 'error',
          createdAt: new Date().toISOString(),
        };

    onUpdate((prev) => ({
      ...prev,
      geminiAI: {
        ...prev.geminiAI,
        messages: [...prev.geminiAI.messages, assistantMsg].slice(-80),
        usageLog: appendGeminiUsage(prev.geminiAI, resp.data, taskType),
      },
    }));
    if (resp.data.usage) {
      setStatus((prev) =>
        prev
          ? {...prev, limits: {...prev.limits, usedToday: resp.data.usage!.usedToday}}
          : prev,
      );
    }
  };

  const quickPrompts: {label: string; prompt: string; taskType: GeminiMessage['taskType']}[] =
    lang === 'uz'
      ? [
          {
            label: 'Bugungi natija tahlili',
            prompt: 'Bugungi natijamni halol tahlil qil va keyingi eng muhim 3 qadamni ayt.',
            taskType: 'coach',
          },
          {
            label: 'Oʻsish tahlili (6 koʻnikma)',
            prompt: 'Ingliz akademiyasidagi hozirgi koʻrsatkichlarimni tahlil qilib, eng zaif koʻnikmam va 3 ta aniq mashq tavsiya qil.',
            taskType: 'progress_analysis',
          },
          {
            label: 'Shaxsiy oʻquv rejasi',
            prompt: 'Mening darajam va kunlik vaqtimga mos 7 kunlik Multilevel oʻquv rejasini tuzib ber.',
            taskType: 'study_plan',
          },
          {
            label: 'Vazifalarni tartiblash',
            prompt: 'Bajarilmay qolgan vazifalarimni ustuvorlik boʻyicha tartibga solishda yordam ber.',
            taskType: 'coach',
          },
        ]
      : [
          {
            label: 'Daily progress review',
            prompt: 'Review my current progress honestly and suggest my top 3 next steps.',
            taskType: 'coach',
          },
          {
            label: 'Academy growth analysis',
            prompt: 'Analyze my English Academy stats, identify my weakest skill, and suggest 3 targeted practice actions.',
            taskType: 'progress_analysis',
          },
          {
            label: 'Personalized study plan',
            prompt: 'Build a balanced 7-day Multilevel English study schedule tailored to my level and daily minutes.',
            taskType: 'study_plan',
          },
          {
            label: 'Prioritize unfinished tasks',
            prompt: 'Help me reprioritize my incomplete tasks realistically for today.',
            taskType: 'coach',
          },
        ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <GeminiStatusBadge
            status={status}
            isOnline={isOnline}
            enabled={ai.enabled}
            usedToday={usedTodayLocal}
            dailyLimit={ai.dailyLimit}
            lang={lang}
          />
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Gemini AI
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={runLocalAnalysis} className={secondaryBtnCls}>
            {lang === 'uz' ? 'Oflayn tahlil' : 'Local review'}
          </button>
          <button
            type="button"
            onClick={() => void refreshStatus()}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-[#262C36] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer"
            aria-label="Refresh Gemini status"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
          </button>
          {ai.messages.length > 0 && (
            <button
              type="button"
              onClick={() => onUpdate((prev) => ({...prev, geminiAI: {...prev.geminiAI, messages: []}}))}
              className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-[#262C36] flex items-center justify-center text-slate-500 hover:text-red-700 cursor-pointer"
              aria-label="Clear chat"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-white/5">
        {(
          [
            {id: 'chat', uz: 'Suhbat', en: 'Chat'},
            {id: 'quota', uz: 'Kvota va sarf', en: 'Usage & Limits'},
            {id: 'privacy', uz: 'Maxfiylik', en: 'Privacy'},
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`min-h-[40px] px-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              tab === item.id
                ? 'bg-white dark:bg-[#161B22] text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {lang === 'uz' ? item.uz : item.en}
          </button>
        ))}
      </div>

      {/* CHAT TAB */}
      {tab === 'chat' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {quickPrompts.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => void askGemini(p.prompt, p.taskType)}
                disabled={loading}
                className="p-3 rounded-xl border border-slate-200 dark:border-[#262C36] bg-white dark:bg-[#161B22] hover:border-emerald-600/40 text-left text-xs text-slate-700 dark:text-slate-300 cursor-pointer disabled:opacity-50"
              >
                <span className="block font-semibold text-slate-900 dark:text-slate-100 mb-0.5">{p.label}</span>
                <span className="text-[11px] text-slate-500 line-clamp-1">{p.prompt}</span>
              </button>
            ))}
          </div>

          <Card className="p-4 min-h-[260px] max-h-[540px] overflow-y-auto space-y-3">
            {ai.messages.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <Sparkles className="w-7 h-7 mx-auto text-[#14532D] dark:text-emerald-400 opacity-80" />
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {lang === 'uz' ? 'Gemini AI yordamchisi tayyor' : 'Gemini AI assistant'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  {lang === 'uz'
                    ? 'Shaxsiy intizom, Ingliz akademiyasi oʻsish tahlili, oʻquv reja yoki mashqlar boʻyicha savol bering.'
                    : 'Ask for productivity coaching, English Academy progress analysis, study plans, or targeted drills.'}
                </p>
              </div>
            ) : (
              ai.messages.map((m) => (
                <div
                  key={m.id}
                  className={`p-3.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'ml-8 bg-[#14532D] dark:bg-emerald-700 text-white'
                      : m.source === 'error'
                      ? 'mr-4 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200'
                      : 'mr-4 bg-slate-50 dark:bg-[#0E1116] border border-slate-200/80 dark:border-[#262C36] text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {m.role === 'assistant' && (
                    <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-slate-200/60 dark:border-[#262C36] text-[11px] text-slate-500">
                      <span className="font-semibold">
                        {m.source === 'gemini'
                          ? `Gemini (${m.model || 'gemini-helium'})`
                          : m.source === 'local'
                          ? lang === 'uz'
                            ? 'Mahalliy tahlil (oflayn)'
                            : 'Local analysis (offline)'
                          : lang === 'uz'
                          ? `Xatolik (${m.errorCode || 'ERR'})`
                          : `Error (${m.errorCode || 'ERR'})`}
                      </span>
                      {m.latencyMs ? <span className="tabular-nums">{(m.latencyMs / 1000).toFixed(1)}s</span> : null}
                    </div>
                  )}
                  {m.source === 'error' ? (
                    <div className="space-y-2">
                      <p className="text-xs flex items-start gap-1.5">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{m.text}</span>
                      </p>
                      {m.retryable && lastRequest && (
                        <button
                          type="button"
                          onClick={() => void askGemini(lastRequest.text, lastRequest.taskType)}
                          className="text-xs font-semibold underline cursor-pointer"
                        >
                          {lang === 'uz' ? 'Qayta urinish' : 'Retry'}
                        </button>
                      )}
                    </div>
                  ) : (
                    m.text
                  )}
                </div>
              ))
            )}
            {loading && (
              <div className="mr-4 p-3.5 rounded-2xl bg-slate-100 dark:bg-white/5 text-xs text-slate-500 inline-flex items-center gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                {lang === 'uz' ? 'Gemini javob tayyorlamoqda...' : 'Gemini is thinking...'}
              </div>
            )}
          </Card>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void askGemini(question, 'coach');
            }}
            className="flex gap-2"
          >
            <input
              className={inputCls}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={lang === 'uz' ? 'Gemini AI ga savol yozing...' : 'Ask Gemini AI...'}
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className={`${primaryBtnCls} disabled:opacity-50`}
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* QUOTA & USAGE TAB */}
      {tab === 'quota' && (
        <div className="space-y-4">
          <Card className="p-4 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Gauge className="w-4 h-4 text-[#14532D] dark:text-emerald-400" />
                  {lang === 'uz' ? 'Gemini API holati va foydalanish' : 'Gemini API status & usage'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {status?.model || 'gemini-helium'} · GEMINI_API_KEY
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={ai.enabled}
                onClick={() => onUpdate((prev) => ({...prev, geminiAI: {...prev.geminiAI, enabled: !prev.geminiAI.enabled}}))}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                  ai.enabled ? 'bg-[#14532D] dark:bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
                }`}
                aria-label="Toggle Gemini AI"
              >
                <span className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${ai.enabled ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
            </div>

            <div
              className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                status?.configured
                  ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                  : 'bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300'
              }`}
            >
              {status?.configured ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
              <span>
                {!isOnline
                  ? lang === 'uz'
                    ? 'Oflayn: aloqa yoʻq. Oflayn mashqlar ishlayveradi.'
                    : 'Offline: no connection. Offline exercises remain available.'
                  : status?.configured
                  ? lang === 'uz'
                    ? 'Gemini serverda ulangan va tayyor.'
                    : 'Gemini is configured on the server.'
                  : lang === 'uz'
                  ? 'GEMINI_API_KEY serverda sozlanmagan (Settings > Secrets boʻlimida tekshiring).'
                  : 'GEMINI_API_KEY is not configured (check Settings > Secrets).'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E1116]">
                <p className="text-[10px] text-slate-500">{lang === 'uz' ? 'Bugun (lokal)' : 'Today (local)'}</p>
                <p className="text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {usedTodayLocal}/{ai.dailyLimit}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E1116]">
                <p className="text-[10px] text-slate-500">{lang === 'uz' ? 'Server chegarasi' : 'Server limit'}</p>
                <p className="text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {status?.limits.usedToday ?? 0}/{status?.limits.dailySoftLimit ?? 80}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E1116]">
                <p className="text-[10px] text-slate-500">{lang === 'uz' ? 'Taxm. token' : 'Est. tokens'}</p>
                <p className="text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {totalTokens.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="max-w-xs">
              <label className={labelCls}>
                {lang === 'uz' ? 'Kunlik shaxsiy limit (soʻrov/kun)' : 'Personal daily cap (requests/day)'}
              </label>
              <input
                type="number"
                min={5}
                max={200}
                className={inputCls}
                value={ai.dailyLimit}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    geminiAI: {
                      ...prev.geminiAI,
                      dailyLimit: Math.max(5, Math.min(200, Number(e.target.value) || 40)),
                    },
                  }))
                }
              />
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {lang === 'uz'
                ? 'Eslatma: Gemini API foydalanish kvotalari va tezlik cheklovlariga boʻysunadi (cheksiz yoki kafolatlangan bepul emas). Daqiqasiga 12 ta va kuniga server chegarasi orqali ortiqcha soʻrovlar cheklanadi.'
                : 'Note: Gemini API access is subject to provider quotas and rate limits (not unlimited or guaranteed free). Requests are throttled to protect your quota.'}
            </p>
          </Card>
        </div>
      )}

      {/* PRIVACY TAB */}
      {tab === 'privacy' && (
        <div className="space-y-4">
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#14532D] dark:text-emerald-400" />
                  {lang === 'uz' ? 'Gemini bilan qisqa kontekst ulashish' : 'Share minimized context with Gemini'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'uz'
                    ? 'Faqat minimal kerakli xulosa yuboriladi. Parollar, PIN kod, Safe Mode jurnali va shaxsiy fayllar hech qachon yuborilmaydi. API kalit faqat serverda saqlanadi.'
                    : 'Only minimum-necessary summaries are shared. Passwords, PINs, Safe Mode logs, and private files are never transmitted. API keys stay exclusively on the server.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={ai.contextSharing}
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    geminiAI: {...prev.geminiAI, contextSharing: !prev.geminiAI.contextSharing},
                  }))
                }
                className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                  ai.contextSharing ? 'bg-[#14532D] dark:bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${ai.contextSharing ? 'translate-x-5' : 'translate-x-0'}`} />
              </button>
            </div>
          </Card>

          <Card className="p-4 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? 'Ruxsat etilgan maʼlumot sohalari' : 'Approved context areas'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CONTEXT_AREAS.map((area) => {
                const checked = ai.approvedContextAreas[area.key];
                return (
                  <label
                    key={area.key}
                    className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 dark:border-[#262C36] bg-slate-50/70 dark:bg-[#0E1116] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          geminiAI: {
                            ...prev.geminiAI,
                            approvedContextAreas: {
                              ...prev.geminiAI.approvedContextAreas,
                              [area.key]: !checked,
                            },
                          },
                        }))
                      }
                      className="w-4 h-4 accent-[#14532D]"
                    />
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                      {lang === 'uz' ? area.uz : area.en}
                    </span>
                  </label>
                );
              })}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
