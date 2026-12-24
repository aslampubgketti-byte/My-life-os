import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Mic, Play, Sparkles, Square, Trash2, Volume2} from 'lucide-react';
import {
  AppDataState,
  SpeakingSessionRecord,
} from '../../types';
import {SPEAKING_PROMPTS, SpeakingPrompt} from '../../data/englishAcademyData';
import {awardAcademyXP} from '../../lib/academyUtils';
import {
  GeminiStatusResponse,
  appendGeminiUsage,
  getTodayUsageCount,
  sendGeminiRequest,
} from '../../lib/aiClient';
import {deleteAudioRecording, getAudioRecording, saveAudioRecording} from '../../lib/audioDb';
import {genId, todayISO} from '../../lib/utils';
import {useOnlineStatus} from '../../hooks/usePWA';
import {GeminiStatusBadge} from '../GeminiStatusBadge';
import {Card, inputCls, primaryBtnCls, secondaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  aiStatus: GeminiStatusResponse | null;
}

const SceneIllustration: React.FC<{sceneKey: 'library' | 'market' | 'park'}> = ({sceneKey}) => {
  if (sceneKey === 'library') {
    return (
      <svg viewBox="0 0 360 160" className="w-full h-40 rounded-xl border border-slate-200 dark:border-[#262C36] bg-amber-50/70 dark:bg-slate-900">
        <rect x="0" y="128" width="360" height="32" fill="#8B6F47" opacity="0.28" />
        <rect x="20" y="20" width="90" height="108" rx="4" fill="#6D4C41" opacity="0.35" />
        <rect x="30" y="32" width="12" height="24" rx="2" fill="#14532D" />
        <rect x="46" y="36" width="10" height="20" rx="2" fill="#1D4ED8" />
        <rect x="60" y="30" width="12" height="26" rx="2" fill="#B45309" />
        <rect x="76" y="38" width="14" height="18" rx="2" fill="#9F1239" />
        <rect x="30" y="68" width="70" height="4" fill="#3E2723" opacity="0.45" />
        <rect x="135" y="18" width="100" height="90" rx="48" fill="#BAE6FD" opacity="0.55" />
        <circle cx="165" cy="78" r="20" fill="#15803D" opacity="0.55" />
        <circle cx="195" cy="72" r="24" fill="#166534" opacity="0.55" />
        <rect x="150" y="114" width="170" height="14" rx="3" fill="#5D4037" opacity="0.55" />
        <rect x="180" y="96" width="28" height="18" rx="2" fill="#FFFFFF" stroke="#94A3B8" />
        <circle cx="290" cy="86" r="9" fill="#FDE68A" opacity="0.9" />
        <rect x="288" y="94" width="4" height="20" fill="#334155" />
        <text x="16" y="148" fontSize="11" fill="#475569">Quiet corner: shelves, arched window, desk lamp, open book</text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 360 160" className="w-full h-40 rounded-xl border border-slate-200 dark:border-[#262C36] bg-sky-50/70 dark:bg-slate-900">
      <circle cx="315" cy="34" r="18" fill="#F59E0B" opacity="0.7" />
      <rect x="0" y="124" width="360" height="36" fill="#D6D3D1" opacity="0.5" />
      <polygon points="24,52 128,52 116,80 36,80" fill="#0F766E" opacity="0.8" />
      <rect x="36" y="80" width="80" height="44" fill="#FDE68A" opacity="0.5" />
      <circle cx="58" cy="108" r="8" fill="#DC2626" />
      <circle cx="76" cy="108" r="8" fill="#EA580C" />
      <circle cx="94" cy="108" r="8" fill="#65A30D" />
      <polygon points="154,52 264,52 252,80 166,80" fill="#B45309" opacity="0.8" />
      <rect x="166" y="80" width="86" height="44" fill="#FEF3C7" opacity="0.6" />
      <rect x="184" y="98" width="16" height="18" rx="4" fill="#1D4ED8" opacity="0.75" />
      <rect x="212" y="98" width="16" height="18" rx="4" fill="#047857" opacity="0.75" />
      <text x="16" y="148" fontSize="11" fill="#475569">Sunny courtyard market: canvas stalls, fresh produce, ceramics</text>
    </svg>
  );
};

export const SpeakingArena: React.FC<Props> = ({state, onUpdate, aiStatus}) => {
  const lang = state.settings.language;
  const isOnline = useOnlineStatus();
  const academy = state.englishAcademy;
  const [lastPartnerMode, setLastPartnerMode] = useState(false);

  const [modeFilter, setModeFilter] = useState<'all' | SpeakingPrompt['mode']>('all');
  const [selectedId, setSelectedId] = useState<string>(SPEAKING_PROMPTS[0].id);
  const [transcript, setTranscript] = useState('');
  const [followUpIdx, setFollowUpIdx] = useState(0);
  const [aiFeedback, setAiFeedback] = useState<string>('');
  const [aiError, setAiError] = useState<string>('');
  const [loadingAI, setLoadingAI] = useState(false);

  // Audio recording state
  const [recording, setRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [recError, setRecError] = useState('');
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  // Conversation partner state
  const [partnerReply, setPartnerReply] = useState('');

  const filteredPrompts = useMemo(
    () =>
      modeFilter === 'all'
        ? SPEAKING_PROMPTS
        : SPEAKING_PROMPTS.filter((p) => p.mode === modeFilter),
    [modeFilter],
  );
  const current = filteredPrompts.find((p) => p.id === selectedId) || filteredPrompts[0] || SPEAKING_PROMPTS[0];

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRef.current && mediaRef.current.state !== 'inactive') {
        mediaRef.current.stop();
      }
    };
  }, [audioUrl]);

  const startRecording = async () => {
    setRecError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setRecError(
        lang === 'uz'
          ? 'Qurilmangizda mikrofon yozish (MediaRecorder) qoʻllab-quvvatlanmaydi.'
          : 'Audio recording (MediaRecorder) is not supported in this browser.',
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, {type: rec.mimeType || 'audio/webm'});
        setAudioBlob(blob);
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(blob));
      };
      rec.start();
      mediaRef.current = rec;
      setRecording(true);
      setRecSec(0);
      timerRef.current = window.setInterval(() => setRecSec((s) => s + 1), 1000);
    } catch {
      setRecError(
        lang === 'uz'
          ? 'Mikrofonga ruxsat berilmadi. Brauzer/Android sozlamalaridan ruxsat bering.'
          : 'Microphone permission denied. Please enable microphone access.',
      );
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRef.current && mediaRef.current.state !== 'inactive') {
      mediaRef.current.stop();
    }
    setRecording(false);
  };

  const speakPrompt = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-GB';
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  };

  const requestFeedback = async (partnerMode: boolean) => {
    const answerText = transcript.trim();
    if (!answerText) {
      setAiError(
        lang === 'uz'
          ? 'AI tahlili uchun javobingiz qisqacha matnini ham kiriting (chunki oflayn audio transkripsiya mavjud emas).'
          : 'Please type a short transcript of what you said so AI can analyze grammar and vocabulary accurately.',
      );
      return;
    }
    setAiError('');
    setLastPartnerMode(partnerMode);
    setLoadingAI(true);
    const prompt = partnerMode
      ? `Act as a friendly English speaking partner for a CEFR ${current.level} student in Uzbekistan. Prompt: "${current.prompt}". Learner said: "${answerText}". Respond naturally in 2-3 sentences and ask 1 relevant follow-up question.`
      : `Evaluate this learner's spoken answer for CEFR ${current.level} practice. Task: "${current.prompt}". Transcript: "${answerText}". Give concise feedback on: 1) Clarity & Fluency cues, 2) Grammar mistakes (explain why, don't just rewrite everything), 3) Better vocabulary/collocations, 4) Next practice step. NEVER invent an official Multilevel/CEFR exam score. Write explanations in ${lang === 'uz' ? 'Uzbek (Latin) with English examples' : 'English'}.`;

    const resp = await sendGeminiRequest({
      state,
      taskType: 'speaking',
      question: prompt,
    });
    setLoadingAI(false);

    if (!resp.ok || !resp.data.reply) {
      setAiError(
        resp.data.message ||
          (lang === 'uz' ? 'Gemini javob bermadi.' : 'Gemini did not respond.'),
      );
      return;
    }

    if (partnerMode) {
      setPartnerReply(resp.data.reply);
    } else {
      setAiFeedback(resp.data.reply);
    }
    onUpdate((prev) => ({
      ...prev,
      geminiAI: {...prev.geminiAI, usageLog: appendGeminiUsage(prev.geminiAI, resp.data, 'speaking')},
    }));
  };

  const saveSession = async () => {
    const id = genId('spk');
    let hasAudio = false;
    if (audioBlob) {
      try {
        await saveAudioRecording(id, audioBlob);
        hasAudio = true;
      } catch {
        hasAudio = false;
      }
    }
    const record: SpeakingSessionRecord = {
      id,
      date: todayISO(),
      level: current.level,
      mode: current.mode,
      topic: current.title,
      transcript: transcript.trim(),
      hasAudio,
      audioDurationSec: recSec,
      aiFeedback: aiFeedback || undefined,
      createdAt: new Date().toISOString(),
    };
    const missionId = `dm-${todayISO()}-speaking`;
    onUpdate((prev) => ({
      ...prev,
      englishAcademy: {
        ...awardAcademyXP(prev.englishAcademy, 'speaking', 40, Math.max(2, Math.ceil(recSec / 60)), missionId),
        speakingSessions: [record, ...prev.englishAcademy.speakingSessions].slice(0, 40),
      },
    }));
    setTranscript('');
    setAudioBlob(null);
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setRecSec(0);
    setAiFeedback('');
    setPartnerReply('');
  };

  const playSaved = async (id: string) => {
    const blob = await getAudioRecording(id);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.onended = () => URL.revokeObjectURL(url);
    void audio.play();
  };

  const removeSaved = async (id: string) => {
    await deleteAudioRecording(id);
    onUpdate((prev) => ({
      ...prev,
      englishAcademy: {
        ...prev.englishAcademy,
        speakingSessions: prev.englishAcademy.speakingSessions.filter((s) => s.id !== id),
      },
    }));
  };

  return (
    <div className="space-y-4">
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Speaking Arena</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? 'Ovoz yozish, rasm tasvirlash va AI suhbatdosh (rasmiy imtihon bali berilmaydi).'
              : 'Voice recording, picture description, and AI conversation partner (no official exam scores).'}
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

      {/* Mode filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto">
        {(
          [
            {id: 'all', uz: 'Barchasi', en: 'All'},
            {id: 'conversation', uz: 'Suhbat', en: 'Conversation'},
            {id: 'picture', uz: 'Rasm tasviri', en: 'Picture'},
            {id: 'opinion', uz: 'Fikr / munozara', en: 'Opinion'},
            {id: 'daily', uz: 'Kunlik', en: 'Daily'},
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setModeFilter(m.id)}
            className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer ${
              modeFilter === m.id
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#262C36] text-slate-600 dark:text-slate-400'
            }`}
          >
            {lang === 'uz' ? m.uz : m.en}
          </button>
        ))}
      </div>

      {/* Topic picker */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {filteredPrompts.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setSelectedId(p.id);
              setFollowUpIdx(0);
              setAiFeedback('');
              setPartnerReply('');
            }}
            className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
              current.id === p.id
                ? 'border-[#14532D] bg-emerald-50/70 dark:bg-emerald-500/10 dark:border-emerald-500/40'
                : 'border-slate-200 dark:border-[#262C36] bg-white dark:bg-[#161B22]'
            }`}
          >
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {p.level} · {p.mode}
            </p>
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {lang === 'uz' ? p.titleUz : p.title}
            </p>
          </button>
        ))}
      </div>

      {/* Active task */}
      <Card className="p-4 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#14532D] dark:text-emerald-400">
              {current.level} · {lang === 'uz' ? current.titleUz : current.title}
            </p>
            <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">{current.prompt}</p>
          </div>
          <button
            type="button"
            onClick={() => speakPrompt(current.prompt)}
            className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-[#262C36] flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
            aria-label="Read prompt aloud"
          >
            <Volume2 className="w-4 h-4" />
          </button>
        </div>

        {current.sceneKey && <SceneIllustration sceneKey={current.sceneKey} />}

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E1116] border border-slate-200/80 dark:border-[#262C36] space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold text-slate-500">
              {lang === 'uz' ? 'Qoʻshimcha savol:' : 'Follow-up question:'}
            </p>
            <button
              type="button"
              onClick={() => setFollowUpIdx((i) => (i + 1) % current.followUps.length)}
              className="text-[11px] font-medium text-[#14532D] dark:text-emerald-400 cursor-pointer"
            >
              {lang === 'uz' ? 'Keyingisi' : 'Next'}
            </button>
          </div>
          <p className="text-xs text-slate-700 dark:text-slate-300">{current.followUps[followUpIdx]}</p>
          <p className="text-[11px] text-slate-500">
            {lang === 'uz' ? 'Tavsiya soʻzlar:' : 'Target words:'} {current.targetVocab.join(', ')}
          </p>
        </div>

        {/* Voice recorder */}
        <div className="flex flex-wrap items-center gap-2.5">
          {!recording ? (
            <button type="button" onClick={() => void startRecording()} className={primaryBtnCls}>
              <Mic className="w-4 h-4" />
              {lang === 'uz' ? 'Ovoz yozish' : 'Record voice'}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="min-h-[44px] px-4 rounded-xl bg-red-700 hover:bg-red-800 text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Square className="w-4 h-4" />
              {lang === 'uz' ? `Toʻxtatish (${recSec}s)` : `Stop (${recSec}s)`}
            </button>
          )}
          {audioUrl && <audio controls src={audioUrl} className="h-10 max-w-full" />}
        </div>
        {recError && <p className="text-xs text-amber-700 dark:text-amber-300">{recError}</p>}

        {/* Optional transcript for AI feedback */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
            {lang === 'uz'
              ? 'Javobingiz matni (AI tahlil va suhbat uchun ixtiyoriy yozing):'
              : 'Transcript of your answer (for AI grammar & vocabulary feedback):'}
          </label>
          <textarea
            className={`${inputCls} min-h-[96px]`}
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Example: In my opinion, waking up early helps me stay consistent with my studies..."
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={loadingAI}
            onClick={() => void requestFeedback(false)}
            className={`${secondaryBtnCls} disabled:opacity-50`}
          >
            <Sparkles className="w-4 h-4" />
            {loadingAI ? (lang === 'uz' ? 'Tahlil...' : 'Checking...') : lang === 'uz' ? 'AI tahlil olish' : 'Get AI feedback'}
          </button>
          <button
            type="button"
            disabled={loadingAI}
            onClick={() => void requestFeedback(true)}
            className={`${secondaryBtnCls} disabled:opacity-50`}
          >
            {lang === 'uz' ? 'AI suhbatdosh javobi' : 'Partner reply'}
          </button>
          <button
            type="button"
            disabled={!audioBlob && !transcript.trim()}
            onClick={() => void saveSession()}
            className={`${primaryBtnCls} disabled:opacity-50 ml-auto`}
          >
            {lang === 'uz' ? 'Saqlash (+40 XP)' : 'Save (+40 XP)'}
          </button>
        </div>

        {aiError && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
            <span>{aiError}</span>
            <button type="button" onClick={() => void requestFeedback(lastPartnerMode)} className="font-semibold underline shrink-0 cursor-pointer">
              {lang === 'uz' ? 'Qayta' : 'Retry'}
            </button>
          </div>
        )}
        {partnerReply && (
          <div className="p-3.5 rounded-xl bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/30 text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
            <p className="font-semibold text-sky-900 dark:text-sky-300 mb-1">
              {lang === 'uz' ? 'AI suhbatdosh:' : 'AI Partner:'}
            </p>
            {partnerReply}
          </div>
        )}
        {aiFeedback && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
            <p className="font-semibold text-[#14532D] dark:text-emerald-300 mb-1">
              {lang === 'uz' ? 'AI oʻquv tavsiyasi (rasmiy ball emas):' : 'AI Learning Feedback (not an official score):'}
            </p>
            {aiFeedback}
          </div>
        )}
      </Card>

      {/* Saved sessions */}
      {academy.speakingSessions.length > 0 && (
        <Card className="p-4 space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Saqlangan yozuvlar' : 'Saved recordings'} ({academy.speakingSessions.length})
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-[#262C36]">
            {academy.speakingSessions.slice(0, 8).map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {s.topic} · {s.level}
                  </p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {s.date} · {s.audioDurationSec}s {s.hasAudio ? '· Audio ✓' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {s.hasAudio && (
                    <button
                      type="button"
                      onClick={() => void playSaved(s.id)}
                      className="min-h-[34px] min-w-[34px] rounded-lg border border-slate-200 dark:border-[#262C36] flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                      aria-label="Play saved recording"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void removeSaved(s.id)}
                    className="min-h-[34px] min-w-[34px] rounded-lg flex items-center justify-center text-slate-400 hover:text-red-700 cursor-pointer"
                    aria-label="Delete recording"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
