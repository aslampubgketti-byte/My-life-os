import React, {useEffect, useRef, useState} from 'react';
import {Eye, Mic, Play, Repeat, Sparkles, Square} from 'lucide-react';
import {AppDataState} from '../../types';
import {SHADOWING_SCRIPTS} from '../../data/englishAcademyData';
import {awardAcademyXP} from '../../lib/academyUtils';
import {
  GeminiStatusResponse,
  appendGeminiUsage,
  getTodayUsageCount,
  sendGeminiRequest,
} from '../../lib/aiClient';
import {saveAudioRecording} from '../../lib/audioDb';
import {genId, todayISO} from '../../lib/utils';
import {useOnlineStatus} from '../../hooks/usePWA';
import {GeminiStatusBadge} from '../GeminiStatusBadge';
import {Card, primaryBtnCls, secondaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  aiStatus: GeminiStatusResponse | null;
}

export const ShadowingChallenge: React.FC<Props> = ({state, onUpdate, aiStatus}) => {
  const lang = state.settings.language;
  const isOnline = useOnlineStatus();
  const academy = state.englishAcademy;

  const [scriptId, setScriptId] = useState(SHADOWING_SCRIPTS[0].id);
  const [sentenceIdx, setSentenceIdx] = useState(0);
  const [reps, setReps] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [recording, setRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [recError, setRecError] = useState('');
  const [aiScript, setAiScript] = useState('');
  const [loadingAI, setLoadingAI] = useState(false);
  const [aiError, setAiError] = useState('');

  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const script = SHADOWING_SCRIPTS.find((s) => s.id === scriptId) || SHADOWING_SCRIPTS[0];
  const currentSentence = script.sentences[sentenceIdx] || script.sentences[0];
  const speechAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    return () => {
      if (speechAvailable) window.speechSynthesis.cancel();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [speechAvailable, audioUrl]);

  const playSentence = (idx: number, slow = false) => {
    if (!speechAvailable) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(script.sentences[idx]);
    u.lang = script.accent;
    u.rate = slow ? 0.8 : 0.98;
    const voices = window.speechSynthesis.getVoices();
    const match =
      voices.find((v) => v.lang.toLowerCase() === script.accent.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    if (match) u.voice = match;
    window.speechSynthesis.speak(u);
  };

  const startRec = async () => {
    setRecError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setRecError(lang === 'uz' ? 'Mikrofon yozish mavjud emas.' : 'Recording is unavailable.');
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
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, {type: rec.mimeType || 'audio/webm'});
        setAudioBlob(blob);
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(blob));
        setReps((r) => r + 1);
        setRevealed(true);
      };
      rec.start();
      mediaRef.current = rec;
      setRecording(true);
    } catch {
      setRecError(lang === 'uz' ? 'Mikrofon ruxsati berilmadi.' : 'Microphone permission denied.');
    }
  };

  const stopRec = () => {
    if (mediaRef.current && mediaRef.current.state !== 'inactive') mediaRef.current.stop();
    setRecording(false);
  };

  const saveSession = async () => {
    const id = genId('shd');
    let hasAudio = false;
    if (audioBlob) {
      try {
        await saveAudioRecording(id, audioBlob);
        hasAudio = true;
      } catch {
        hasAudio = false;
      }
    }
    onUpdate((prev) => ({
      ...prev,
      englishAcademy: {
        ...awardAcademyXP(prev.englishAcademy, 'shadowing', 25, 5),
        shadowingSessions: [
          {
            id,
            scriptId: script.id,
            level: script.level,
            accent: script.accent,
            repetitions: Math.max(1, reps),
            hasAudio,
            date: todayISO(),
            createdAt: new Date().toISOString(),
          },
          ...prev.englishAcademy.shadowingSessions,
        ].slice(0, 40),
      },
    }));
    setReps(0);
    setRevealed(false);
  };

  const generateScript = async () => {
    setAiError('');
    setLoadingAI(true);
    const resp = await sendGeminiRequest({
      state,
      taskType: 'shadowing',
      question: `Write a 4-sentence natural shadowing script for CEFR ${academy.currentLevel} English speaking practice. Add 1 concise rhythm/stress tip in ${lang === 'uz' ? 'Uzbek (Latin)' : 'English'}.`,
    });
    setLoadingAI(false);
    if (!resp.ok || !resp.data.reply) {
      setAiError(resp.data.message || (lang === 'uz' ? 'Gemini ulanmagan.' : 'Gemini unavailable.'));
      return;
    }
    setAiScript(resp.data.reply);
    onUpdate((prev) => ({
      ...prev,
      geminiAI: {...prev.geminiAI, usageLog: appendGeminiUsage(prev.geminiAI, resp.data, 'shadowing')},
    }));
  };

  return (
    <div className="space-y-4">
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Shadowing Challenge</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? 'Avval tinglang, keyin takrorlab ovozingizni yozing. Matn urinishdan keyin ochiladi.'
              : 'Listen first, repeat aloud, record your voice, then reveal the transcript.'}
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

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        {SHADOWING_SCRIPTS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              setScriptId(s.id);
              setSentenceIdx(0);
              setRevealed(false);
              setReps(0);
            }}
            className={`p-3 rounded-xl border text-left cursor-pointer ${
              s.id === script.id
                ? 'border-[var(--lg-accent)] bg-emerald-50/70 dark:bg-emerald-500/10 dark:border-emerald-500/40'
                : 'border-slate-200 dark:border-white/[0.09] glass-surface'
            }`}
          >
            <p className="text-[11px] text-slate-500">{s.level} · {s.accent}</p>
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {lang === 'uz' ? s.titleUz : s.title}
            </p>
          </button>
        ))}
      </div>

      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {script.sentences.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setSentenceIdx(i);
                  setRevealed(false);
                }}
                className={`min-w-[36px] min-h-[36px] rounded-lg text-xs font-semibold tabular-nums border cursor-pointer ${
                  i === sentenceIdx
                    ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)] border-[var(--lg-accent)] dark:bg-emerald-600'
                    : 'border-slate-200 dark:border-white/[0.09] text-slate-600 dark:text-slate-400'
                }`}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 tabular-nums">
            <Repeat className="w-3.5 h-3.5" />
            {reps} {lang === 'uz' ? 'marta takrorlandi' : 'reps'}
          </span>
        </div>

        <p className="text-xs text-[var(--lg-accent)] bg-emerald-50/70 dark:bg-emerald-500/10 p-3 rounded-xl">
          {script.focusTipUz}
        </p>

        <div className="p-5 rounded-2xl bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/[0.09] text-center min-h-[84px] flex items-center justify-center">
          {revealed ? (
            <p className="text-base font-medium text-slate-900 dark:text-slate-100 leading-relaxed">
              {currentSentence}
            </p>
          ) : (
            <p className="text-xs text-slate-500">
              {lang === 'uz'
                ? 'Matn yashirilgan — avval tinglang va gapirib yozib oling.'
                : 'Transcript hidden — listen and record your repetition first.'}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => playSentence(sentenceIdx, false)} disabled={!speechAvailable} className={primaryBtnCls}>
            <Play className="w-4 h-4" />
            {lang === 'uz' ? 'Tinglash' : 'Listen'}
          </button>
          <button type="button" onClick={() => playSentence(sentenceIdx, true)} disabled={!speechAvailable} className={secondaryBtnCls}>
            0.8x
          </button>
          {!recording ? (
            <button type="button" onClick={() => void startRec()} className={secondaryBtnCls}>
              <Mic className="w-4 h-4" />
              {lang === 'uz' ? 'Takrorlash va yozish' : 'Record repeat'}
            </button>
          ) : (
            <button type="button" onClick={stopRec} className="min-h-[44px] px-4 rounded-xl bg-red-700 text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer">
              <Square className="w-4 h-4" />
              {lang === 'uz' ? 'Toʻxtatish' : 'Stop'}
            </button>
          )}
          <button type="button" onClick={() => setRevealed((v) => !v)} className={secondaryBtnCls}>
            <Eye className="w-4 h-4" />
            {revealed ? (lang === 'uz' ? 'Yashirish' : 'Hide') : lang === 'uz' ? 'Matnni koʻrish' : 'Reveal'}
          </button>
        </div>

        {recError && <p className="text-xs text-amber-700 dark:text-amber-300">{recError}</p>}
        {audioUrl && <audio controls src={audioUrl} className="h-10 w-full max-w-md" />}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-white/[0.09]">
          <button type="button" onClick={() => void generateScript()} disabled={loadingAI} className={`${secondaryBtnCls} disabled:opacity-50`}>
            <Sparkles className="w-4 h-4" />
            {loadingAI ? (lang === 'uz' ? 'Yaratilmoqda...' : 'Generating...') : lang === 'uz' ? 'AI yangi matn' : 'AI new script'}
          </button>
          <button type="button" onClick={() => void saveSession()} className={primaryBtnCls}>
            {lang === 'uz' ? 'Sessiyani saqlash (+25 XP)' : 'Save session (+25 XP)'}
          </button>
        </div>
        {aiError && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
            <span>{aiError}</span>
            <button type="button" onClick={() => void generateScript()} className="font-semibold underline shrink-0 cursor-pointer">
              {lang === 'uz' ? 'Qayta' : 'Retry'}
            </button>
          </div>
        )}
        {aiScript && (
          <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-xs whitespace-pre-wrap text-slate-800 dark:text-slate-200">
            {aiScript}
          </div>
        )}
      </Card>
    </div>
  );
};
