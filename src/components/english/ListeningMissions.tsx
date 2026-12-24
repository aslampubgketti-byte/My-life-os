import React, {useEffect, useState} from 'react';
import {CheckCircle2, Eye, Play, RotateCcw, Sparkles, Square} from 'lucide-react';
import {AppDataState} from '../../types';
import {LISTENING_MISSIONS} from '../../data/englishAcademyData';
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
import {Card, inputCls, primaryBtnCls, secondaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  aiStatus: GeminiStatusResponse | null;
}

const SPEEDS = [0.75, 1, 1.25];

export const ListeningMissions: React.FC<Props> = ({state, onUpdate, aiStatus}) => {
  const lang = state.settings.language;
  const isOnline = useOnlineStatus();
  const academy = state.englishAcademy;

  const [selectedId, setSelectedId] = useState(LISTENING_MISSIONS[0].id);
  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [aiExercise, setAiExercise] = useState('');
  const [loadingAI, setLoadingAI] = useState(false);
  const [aiError, setAiError] = useState('');

  const mission = LISTENING_MISSIONS.find((m) => m.id === selectedId) || LISTENING_MISSIONS[0];
  const speechAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    return () => {
      if (speechAvailable) window.speechSynthesis.cancel();
    };
  }, [speechAvailable]);

  const stopAudio = () => {
    if (speechAvailable) window.speechSynthesis.cancel();
    setPlaying(false);
  };

  const playAudio = () => {
    if (!speechAvailable) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(mission.transcript);
    u.lang = mission.accent;
    u.rate = speed;
    const voices = window.speechSynthesis.getVoices();
    const match =
      voices.find((v) => v.lang.toLowerCase() === mission.accent.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    if (match) u.voice = match;
    u.onend = () => setPlaying(false);
    u.onerror = () => setPlaying(false);
    setPlaying(true);
    window.speechSynthesis.speak(u);
  };

  const switchMission = (id: string) => {
    stopAudio();
    setSelectedId(id);
    setAnswers({});
    setSubmitted(false);
    setShowTranscript(false);
  };

  const isCorrect = (qId: string, expected: string) =>
    (answers[qId] || '').trim().toLowerCase() === expected.trim().toLowerCase();

  const submitAttempt = () => {
    const score = mission.questions.filter((q) => isCorrect(q.id, q.correctAnswer)).length;
    setSubmitted(true);
    setShowTranscript(true);
    const dmId = `dm-${todayISO()}-listening`;
    onUpdate((prev) => ({
      ...prev,
      englishAcademy: {
        ...awardAcademyXP(prev.englishAcademy, 'listening', 35, 8, dmId),
        listeningAttempts: [
          {
            id: genId('lis'),
            missionId: mission.id,
            level: mission.level,
            score,
            total: mission.questions.length,
            date: todayISO(),
          },
          ...prev.englishAcademy.listeningAttempts,
        ].slice(0, 50),
      },
    }));
  };

  const generateCustom = async () => {
    setAiError('');
    setLoadingAI(true);
    const resp = await sendGeminiRequest({
      state,
      taskType: 'listening',
      question: `Create 1 original short CEFR ${academy.currentLevel} listening script (70-90 words, everyday or academic context) plus 2 MCQ comprehension questions with answers and brief explanations in ${lang === 'uz' ? 'Uzbek (Latin)' : 'English'}. Put the transcript at the very end under "TRANSCRIPT:".`,
    });
    setLoadingAI(false);
    if (!resp.ok || !resp.data.reply) {
      setAiError(resp.data.message || (lang === 'uz' ? 'Gemini ulanmagan.' : 'Gemini unavailable.'));
      return;
    }
    setAiExercise(resp.data.reply);
    onUpdate((prev) => ({
      ...prev,
      geminiAI: {...prev.geminiAI, usageLog: appendGeminiUsage(prev.geminiAI, resp.data, 'listening')},
    }));
  };

  const correctCount = submitted
    ? mission.questions.filter((q) => isCorrect(q.id, q.correctAnswer)).length
    : 0;

  return (
    <div className="space-y-4">
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Listening Missions</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? 'Turli aksentlar, tezlik nazorati va yashirin transkript (javob yuborilgandan keyin ochiladi).'
              : 'Multiple accents, adjustable speed, and hidden transcript until submission.'}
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
        {LISTENING_MISSIONS.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => switchMission(m.id)}
            className={`p-3 rounded-xl border text-left cursor-pointer ${
              m.id === mission.id
                ? 'border-[#14532D] bg-emerald-50/70 dark:bg-emerald-500/10 dark:border-emerald-500/40'
                : 'border-slate-200 dark:border-[#262C36] bg-white dark:bg-[#161B22]'
            }`}
          >
            <p className="text-[11px] font-medium text-slate-500">
              {m.level} · {m.accent} · {m.genre}
            </p>
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {lang === 'uz' ? m.titleUz : m.title}
            </p>
          </button>
        ))}
      </div>

      {/* Audio player */}
      <Card className="p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#14532D] dark:text-emerald-400">
              {mission.accentLabel} · {mission.genre}
            </p>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? mission.titleUz : mission.title}
            </h3>
          </div>
          <div className="flex items-center gap-1.5">
            {SPEEDS.map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeed(sp)}
                className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium tabular-nums border cursor-pointer ${
                  speed === sp
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
                    : 'border-slate-200 dark:border-[#262C36] text-slate-600 dark:text-slate-400'
                }`}
              >
                {sp}x
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!playing ? (
            <button type="button" onClick={playAudio} disabled={!speechAvailable} className={`${primaryBtnCls} disabled:opacity-50`}>
              <Play className="w-4 h-4" />
              {lang === 'uz' ? 'Tinglash' : 'Play audio'}
            </button>
          ) : (
            <button type="button" onClick={stopAudio} className={secondaryBtnCls}>
              <Square className="w-4 h-4" />
              {lang === 'uz' ? 'Toʻxtatish' : 'Stop'}
            </button>
          )}
          <button type="button" onClick={playAudio} disabled={!speechAvailable} className={secondaryBtnCls}>
            <RotateCcw className="w-4 h-4" />
            {lang === 'uz' ? 'Qayta tinglash' : 'Replay'}
          </button>
          {submitted && (
            <button
              type="button"
              onClick={() => setShowTranscript((v) => !v)}
              className={secondaryBtnCls}
            >
              <Eye className="w-4 h-4" />
              {showTranscript ? (lang === 'uz' ? 'Transkriptni yashirish' : 'Hide transcript') : lang === 'uz' ? 'Transkriptni ochish' : 'Show transcript'}
            </button>
          )}
        </div>
        {!speechAvailable && (
          <p className="text-xs text-amber-700 dark:text-amber-300">
            {lang === 'uz'
              ? 'Bu brauzerda ovoz sintezi (Web Speech API) mavjud emas.'
              : 'Speech synthesis is unavailable in this browser.'}
          </p>
        )}

        {submitted && showTranscript && (
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E1116] border border-slate-200 dark:border-[#262C36] text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            <p className="font-semibold text-slate-900 dark:text-slate-100 mb-1">Transcript</p>
            {mission.transcript}
          </div>
        )}
      </Card>

      {/* Questions */}
      <Card className="p-4 space-y-4">
        {mission.questions.map((q, idx) => {
          const ok = submitted && isCorrect(q.id, q.correctAnswer);
          return (
            <div key={q.id} className="space-y-2 pb-3 border-b border-slate-100 dark:border-[#262C36] last:border-0 last:pb-0">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                {idx + 1}. {q.prompt}
              </p>
              {q.type === 'mcq' && q.options ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt) => {
                    const selected = answers[q.id] === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={submitted}
                        onClick={() => setAnswers((p) => ({...p, [q.id]: opt}))}
                        className={`p-3 rounded-xl text-left text-xs border transition-colors cursor-pointer ${
                          submitted && opt === q.correctAnswer
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-500 text-emerald-900 dark:text-emerald-200'
                            : submitted && selected && opt !== q.correctAnswer
                            ? 'bg-red-50 dark:bg-red-500/15 border-red-400 text-red-800 dark:text-red-200'
                            : selected
                            ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
                            : 'border-slate-200 dark:border-[#262C36] text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <input
                  disabled={submitted}
                  className={inputCls}
                  value={answers[q.id] || ''}
                  onChange={(e) => setAnswers((p) => ({...p, [q.id]: e.target.value}))}
                  placeholder={lang === 'uz' ? 'Bir soʻz yozing...' : 'Type the missing word...'}
                />
              )}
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
              {lang === 'uz'
                ? `Natija: ${correctCount}/${mission.questions.length} (+35 XP)`
                : `Result: ${correctCount}/${mission.questions.length} (+35 XP)`}
            </div>
          ) : (
            <button type="button" onClick={submitAttempt} className={primaryBtnCls}>
              {lang === 'uz' ? 'Tekshirish va transkriptni ochish' : 'Submit & reveal transcript'}
            </button>
          )}
          <button type="button" onClick={() => void generateCustom()} disabled={loadingAI} className={`${secondaryBtnCls} disabled:opacity-50`}>
            <Sparkles className="w-4 h-4" />
            {loadingAI ? (lang === 'uz' ? 'Yaratilmoqda...' : 'Generating...') : lang === 'uz' ? 'AI yangi mashq' : 'AI custom exercise'}
          </button>
        </div>

        {aiError && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
            <span>{aiError}</span>
            <button type="button" onClick={() => void generateCustom()} className="font-semibold underline shrink-0 cursor-pointer">
              {lang === 'uz' ? 'Qayta' : 'Retry'}
            </button>
          </div>
        )}
        {aiExercise && (
          <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-xs whitespace-pre-wrap text-slate-800 dark:text-slate-200">
            {aiExercise}
          </div>
        )}
      </Card>
    </div>
  );
};
