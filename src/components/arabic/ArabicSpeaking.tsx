import React, {useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import {AppDataState, ArabicSpeakingRecord} from '../../types';
import {ARABIC_SPEAKING_TASKS} from '../../data/arabicAcademyData';
import {findArabicVoice, recordArabicStudy, speakArabicIfAvailable} from '../../lib/arabicUtils';
import {appendGeminiUsage, sendGeminiRequest} from '../../lib/aiClient';
import {genId, todayISO} from '../../lib/utils';
import {Card, primaryBtnCls, secondaryBtnCls, inputCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

type SpeechRecCtor = new () => {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void) | null;
  onerror: ((ev: {error: string}) => void) | null;
  onend: (() => void) | null;
};

function getSpeechRecognition(): SpeechRecCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecCtor;
    webkitSpeechRecognition?: SpeechRecCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export const ArabicSpeaking: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const ar = state.arabicAcademy;
  const today = todayISO();

  const [selectedTaskId, setSelectedTaskId] = useState(ARABIC_SPEAKING_TASKS[0].id);
  const [responseText, setResponseText] = useState('');
  const [inputKind, setInputKind] = useState<'speech_api' | 'text_fallback'>('text_fallback');
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState('');
  const [loading, setLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [latestFeedback, setLatestFeedback] = useState<string>('');
  const recRef = useRef<InstanceType<SpeechRecCtor> | null>(null);

  const speechAvailable = useMemo(() => Boolean(getSpeechRecognition()), []);
  const hasVoice = Boolean(findArabicVoice());

  const task = ARABIC_SPEAKING_TASKS.find((t) => t.id === selectedTaskId) || ARABIC_SPEAKING_TASKS[0];

  const startOrStopMic = () => {
    setMicError('');
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }
    const Ctor = getSpeechRecognition();
    if (!Ctor) {
      setMicError(
        lang === 'uz'
          ? 'Bu brauzer/qurilmada nutqni aniqlash (SpeechRecognition) mavjud emas. Pastdagi matn kiritish maydonidan foydalaning.'
          : 'SpeechRecognition is not supported on this browser/device. Use the text fallback below.',
      );
      return;
    }
    try {
      const rec = new Ctor();
      rec.lang = 'ar-SA';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          setResponseText((prev) => (prev ? `${prev} ${transcript}` : transcript));
          setInputKind('speech_api');
        }
      };
      rec.onerror = (ev) => {
        setMicError(
          ev.error === 'not-allowed'
            ? lang === 'uz'
              ? 'Mikrofon ruxsati berilmadi. Matn kiritish orqali davom etishingiz mumkin.'
              : 'Microphone permission denied. You can continue using text input.'
            : lang === 'uz'
            ? `Mikrofon xatosi (${ev.error}). Matn kiritishdan foydalaning.`
            : `Microphone error (${ev.error}). Please use text input.`,
        );
        setListening(false);
      };
      rec.onend = () => setListening(false);
      recRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setMicError(
        lang === 'uz' ? 'Mikrofonni ishga tushirib boʻlmadi.' : 'Could not start microphone.',
      );
      setListening(false);
    }
  };

  const evaluateResponse = async () => {
    const clean = responseText.trim();
    if (!clean) return;
    setAiError('');
    setLoading(true);
    setLatestFeedback('');

    const sourceNote =
      inputKind === 'speech_api'
        ? 'Input source: browser SpeechRecognition transcript (ar-SA). Audio waveform was NOT analyzed; comment only on text/grammar/vocabulary and general articulation tips without inventing numeric acoustic scores.'
        : 'Input source: typed text fallback (NO audio recorded). Explicitly state this is a text-based evaluation, NOT acoustic pronunciation scoring.';

    const question = [
      `Arabic Speaking Practice Evaluation (MSA / الفصحى, level ${task.level}, mode: ${task.mode}).`,
      `Task prompt: ${task.promptAr}`,
      `Learner response: ${clean}`,
      sourceNote,
      'Provide in Uzbek: (1) Original text unchanged, (2) Improved/corrected vocalized MSA version shown SEPARATELY, (3) Brief grammar/vocabulary/clarity feedback with realistic tips. Do NOT invent official CEFR scores.',
    ].join('\n');

    const res = await sendGeminiRequest({
      state,
      taskType: 'arabic',
      question,
      history: [],
    });

    setLoading(false);

    if (!res.ok || !res.data.reply) {
      setAiError(
        res.data.message ||
          (lang === 'uz'
            ? 'Gemini bilan aloqa boʻlmadi. Mashqingizni lokal tarzda ham saqlashingiz mumkin.'
            : 'Gemini is unavailable right now. You can still save your practice record locally.'),
      );
      return;
    }

    const replyText = res.data.reply;
    setLatestFeedback(replyText);

    const record: ArabicSpeakingRecord = {
      id: genId('arsp'),
      taskId: task.id,
      level: task.level,
      mode: task.mode,
      promptAr: task.promptAr,
      transcript: clean,
      inputKind,
      aiFeedback: replyText,
      date: today,
      createdAt: new Date().toISOString(),
    };

    onUpdate((prev) => {
      const updated = recordArabicStudy(
        {
          ...prev,
          geminiAI: {
            ...prev.geminiAI,
            usageLog: appendGeminiUsage(prev.geminiAI, res.data, 'arabic'),
          },
          arabicAcademy: {
            ...prev.arabicAcademy,
            speakingRecords: [record, ...prev.arabicAcademy.speakingRecords],
          },
        },
        'speaking',
        5,
        20,
      );
      return updated;
    });
  };

  const saveLocalOnly = () => {
    const clean = responseText.trim();
    if (!clean) return;
    const record: ArabicSpeakingRecord = {
      id: genId('arsp'),
      taskId: task.id,
      level: task.level,
      mode: task.mode,
      promptAr: task.promptAr,
      transcript: clean,
      inputKind,
      date: today,
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) =>
      recordArabicStudy(
        {
          ...prev,
          arabicAcademy: {
            ...prev.arabicAcademy,
            speakingRecords: [record, ...prev.arabicAcademy.speakingRecords],
          },
        },
        'speaking',
        4,
        12,
      ),
    );
    setResponseText('');
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <Mic className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          {lang === 'uz' ? 'Gapirish va talaffuz amaliyoti (MSA)' : 'Speaking & Dialogue Practice (MSA)'}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {lang === 'uz'
            ? 'Mikrofon faqat tugmani bosganingizda soʻraladi. Matn kiritish zaxira usuli doimo ochiq; baholash nutq transkripti va yozma javobni aniq ajratadi.'
            : 'Microphone is requested only when clicked. Text fallback is always available; feedback distinguishes speech transcripts from text-based review.'}
        </p>
      </div>

      {/* Task selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {ARABIC_SPEAKING_TASKS.map((t) => {
          const active = t.id === task.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSelectedTaskId(t.id);
                setLatestFeedback('');
                setAiError('');
              }}
              className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#159B73]/10 dark:bg-[#36C99A]/10 border-[var(--lg-accent)] dark:bg-emerald-500/15 dark:border-emerald-500'
                  : 'bg-white/80 dark:bg-[#11151B]/85/80 border-slate-200 dark:border-white/[0.09]'
              }`}
            >
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {t.level} · {t.mode}
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{t.titleUz}</p>
            </button>
          );
        })}
      </div>

      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 flex-1 min-w-0">
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{task.level} · {task.mode}</p>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{task.titleUz}</h3>
            <p className="rtl-arabic text-2xl sm:text-3xl text-slate-900 dark:text-slate-100 py-1" dir="rtl">
              {task.promptAr}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{task.translit}</p>
            <p className="text-xs text-slate-700 dark:text-slate-300">{task.guideUz}</p>
          </div>
          {hasVoice && (
            <button
              type="button"
              onClick={() => speakArabicIfAvailable(task.promptAr, 0.85)}
              className={secondaryBtnCls}
            >
              <Volume2 className="w-4 h-4" />
              {lang === 'uz' ? 'Namuna' : 'Model'}
            </button>
          )}
        </div>

        {/* Mic + Text Fallback */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-white/[0.09]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={startOrStopMic}
              className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                listening
                  ? 'bg-red-600 text-white'
                  : speechAvailable
                  ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                  : 'border border-slate-300 dark:border-white/[0.09] text-slate-500 dark:text-slate-400'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              {listening
                ? lang === 'uz'
                  ? 'Toʻxtatish...'
                  : 'Stop listening'
                : speechAvailable
                ? lang === 'uz'
                  ? 'Mikrofon bilan yozish (ar-SA)'
                  : 'Record with mic (ar-SA)'
                : lang === 'uz'
                ? 'Mikrofon qoʻllab-quvvatlanmaydi'
                : 'Mic unsupported'}
            </button>
            <span className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300">
              {inputKind === 'speech_api'
                ? lang === 'uz'
                  ? 'Manba: Nutq transkripti (Speech API)'
                  : 'Source: Speech transcript'
                : lang === 'uz'
                ? 'Manba: Matn kiritish (audio yoʻq)'
                : 'Source: Text fallback (no audio)'}
            </span>
          </div>

          {micError && (
            <p className="text-xs text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {micError}
            </p>
          )}

          <textarea
            dir="rtl"
            rows={3}
            value={responseText}
            onChange={(e) => {
              setResponseText(e.target.value);
              if (e.target.value.trim() === '') setInputKind('text_fallback');
            }}
            placeholder={
              lang === 'uz'
                ? 'Arabcha javobingizni shu yerga ayting yoki yozing (الفصحى)...'
                : 'Speak or type your Arabic response here (MSA)...'
            }
            className={`${inputCls} font-arabic text-xl leading-relaxed`}
          />

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={saveLocalOnly}
              disabled={!responseText.trim()}
              className={secondaryBtnCls}
            >
              <Send className="w-4 h-4" />
              {lang === 'uz' ? 'AI siz saqlash' : 'Save locally'}
            </button>
            <button
              type="button"
              onClick={() => void evaluateResponse()}
              disabled={loading || !responseText.trim()}
              className={primaryBtnCls}
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {lang === 'uz' ? 'Gemini AI tahlili' : 'Evaluate with Gemini'}
            </button>
          </div>
        </div>

        {aiError && (
          <p className="text-xs text-red-700 dark:text-red-400 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {aiError}
          </p>
        )}

        {latestFeedback && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-white/[0.09]">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/[0.09] space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {lang === 'uz' ? 'Asl javobingiz' : 'Your original text'}
              </p>
              <p className="rtl-arabic text-xl text-slate-900 dark:text-slate-100" dir="rtl">
                {responseText}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                {inputKind === 'speech_api'
                  ? lang === 'uz'
                    ? 'AI fikri (transkript asosida)'
                    : 'AI feedback (transcript-based)'
                  : lang === 'uz'
                  ? 'AI fikri (faqat matn asosida)'
                  : 'AI feedback (text-based only)'}
              </p>
              <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                {latestFeedback}
              </p>
            </div>
          </div>
        )}
      </Card>

      {/* History */}
      {ar.speakingRecords.length > 0 && (
        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Gapirish mashqlari tarixi' : 'Speaking practice history'}
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-white/[0.08]">
            {ar.speakingRecords.slice(0, 10).map((rec) => (
              <div key={rec.id} className="py-3 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {rec.date} · {rec.level} · {rec.inputKind === 'speech_api' ? 'Speech transcript' : 'Text fallback'}
                    </p>
                    <p className="rtl-arabic text-xl text-slate-900 dark:text-slate-100 mt-0.5" dir="rtl">
                      {rec.transcript}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        arabicAcademy: {
                          ...prev.arabicAcademy,
                          speakingRecords: prev.arabicAcademy.speakingRecords.filter((x) => x.id !== rec.id),
                        },
                      }))
                    }
                    className="min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                {rec.aiFeedback && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap bg-slate-50 dark:bg-white/[0.03] p-2.5 rounded-lg">
                    {rec.aiFeedback}
                  </p>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
