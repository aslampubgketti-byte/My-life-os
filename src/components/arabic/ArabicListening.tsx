import React, {useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Headphones,
  Play,
  Plus,
  Repeat,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import {AppDataState, ArabicLevel, ArabicVocabItem} from '../../types';
import {ARABIC_LEVELS, ARABIC_LISTENING_SCRIPTS} from '../../data/arabicAcademyData';
import {
  findArabicVoice,
  recordArabicStudy,
  speakArabicIfAvailable,
  stopArabicSpeech,
} from '../../lib/arabicUtils';
import {genId, todayISO} from '../../lib/utils';
import {Card, primaryBtnCls, secondaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

const SPEEDS = [0.7, 0.9, 1.0, 1.2];

export const ArabicListening: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const ar = state.arabicAcademy;
  const today = todayISO();

  const [levelFilter, setLevelFilter] = useState<'all' | ArabicLevel>('all');
  const [selectedId, setSelectedId] = useState<string>(ARABIC_LISTENING_SCRIPTS[0].id);
  const [showTranscript, setShowTranscript] = useState(true);
  const [showTranslation, setShowTranslation] = useState(false);
  const [speed, setSpeed] = useState<number>(0.9);
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const [arabicVoiceName, setArabicVoiceName] = useState<string | null>(() => findArabicVoice()?.name ?? null);

  useEffect(() => {
    const syncVoice = () => setArabicVoiceName(findArabicVoice()?.name ?? null);
    syncVoice();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', syncVoice);
      return () => {
        window.speechSynthesis.removeEventListener?.('voiceschanged', syncVoice);
        stopArabicSpeech();
      };
    }
    return undefined;
  }, []);

  const hasRealVoice = Boolean(arabicVoiceName);

  const filtered = useMemo(
    () => ARABIC_LISTENING_SCRIPTS.filter((s) => levelFilter === 'all' || s.level === levelFilter),
    [levelFilter],
  );

  const script =
    ARABIC_LISTENING_SCRIPTS.find((s) => s.id === selectedId) ||
    filtered[0] ||
    ARABIC_LISTENING_SCRIPTS[0];

  const isCompleted = ar.completedListeningIds.includes(script.id);

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 2500);
  };

  const playSentence = (idx: number) => {
    if (!hasRealVoice) return;
    setActiveSentenceIdx(idx);
    speakArabicIfAvailable(script.sentences[idx].ar, speed);
  };

  const playFull = () => {
    if (!hasRealVoice) return;
    setActiveSentenceIdx(null);
    const full = script.sentences.map((s) => s.ar).join(' ');
    speakArabicIfAvailable(full, speed);
  };

  const saveVocab = (v: {ar: string; translit: string; uz: string}) => {
    const exists = state.arabicVocab.some((x) => x.arabic.trim() === v.ar.trim());
    if (exists) {
      flash(lang === 'uz' ? 'Soʻz allaqachon lugʻatda bor.' : 'Already saved.');
      return;
    }
    const item: ArabicVocabItem = {
      id: genId('arvoc'),
      arabic: v.ar,
      transliteration: v.translit,
      translation: v.uz,
      notes: `${script.level} · ${script.titleUz}`,
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({
      ...prev,
      arabicVocab: [item, ...prev.arabicVocab],
      arabicAcademy: {
        ...prev.arabicAcademy,
        vocabMeta: {
          ...prev.arabicAcademy.vocabMeta,
          [item.id]: {
            level: script.level,
            topic: lang === 'uz' ? 'Tinglash' : 'Listening',
            collection: script.titleUz,
            box: 1,
            ease: 2.5,
            intervalDays: 0,
            nextReviewDate: today,
            reviews: 0,
            correct: 0,
            lapses: 0,
          },
        },
      },
    }));
    flash(lang === 'uz' ? 'Lugʻatga qoʻshildi!' : 'Added to vocabulary!');
  };

  const completeLesson = () => {
    const correct = quizChoice === script.question.correctIdx;
    onUpdate((prev) => {
      const doneAlready = prev.arabicAcademy.completedListeningIds.includes(script.id);
      const next: AppDataState = {
        ...prev,
        arabicAcademy: {
          ...prev.arabicAcademy,
          completedListeningIds: doneAlready
            ? prev.arabicAcademy.completedListeningIds
            : [...prev.arabicAcademy.completedListeningIds, script.id],
          exerciseAttempts: [
            ...prev.arabicAcademy.exerciseAttempts,
            {
              id: genId('arex'),
              exerciseId: script.id,
              type: 'listening',
              level: script.level,
              skill: 'listening',
              correct: quizChoice === null ? false : correct,
              date: today,
              createdAt: new Date().toISOString(),
            },
          ],
        },
      };
      return recordArabicStudy(next, 'listening', 6, doneAlready ? 5 : 20, {
        correct: correct ? 1 : 0,
        total: quizChoice === null ? 0 : 1,
      });
    });
    flash(lang === 'uz' ? 'Mashgʻulot saqlandi!' : 'Listening session logged!');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Headphones className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
            {lang === 'uz' ? 'Tinglash va transkript (MSA)' : 'Listening & Transcripts (MSA)'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {lang === 'uz'
              ? 'Asl Fusha dialoglari, qisqa xabar va intervyular. Ovoz tugmalari faqat qurilmada haqiqiy arabcha TTS ovozi boʻlsa koʻrsatiladi.'
              : 'Original MSA dialogues, news, and interviews. Playback appears only when a real device Arabic TTS voice is available.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setLevelFilter('all')}
            className={`min-h-[34px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
              levelFilter === 'all'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'glass-card text-slate-600 dark:text-slate-300'
            }`}
          >
            {lang === 'uz' ? 'Barchasi' : 'All'}
          </button>
          {ARABIC_LEVELS.slice(0, 4).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium cursor-pointer ${
                levelFilter === lvl
                  ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                  : 'glass-card text-slate-600 dark:text-slate-300'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {/* Honest voice availability banner */}
      {hasRealVoice ? (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-300">
          <Volume2 className="w-4 h-4 shrink-0" />
          <span>
            {lang === 'uz'
              ? `Qurilma arabcha ovozi aniqlandi: ${arabicVoiceName}`
              : `Device Arabic TTS voice detected: ${arabicVoiceName}`}
          </span>
        </div>
      ) : (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-semibold">
              {lang === 'uz'
                ? 'Qurilmada arabcha ovoz (TTS) topilmadi — soxta audio pleyer koʻrsatilmaydi'
                : 'No Arabic TTS voice detected on this device — no simulated audio player is shown'}
            </p>
            <p>
              {lang === 'uz'
                ? 'Transkript rejimidan foydalaning yoki Android/brauzer sozlamalaridan "Arabic (ar-SA)" nutq paketini oʻrnating.'
                : 'Use transcript-first study mode below, or install an Arabic (ar-SA) voice pack in your device settings to enable playback.'}
            </p>
          </div>
        </div>
      )}

      {/* Script Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {filtered.map((s) => {
          const active = s.id === script.id;
          const done = ar.completedListeningIds.includes(s.id);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                stopArabicSpeech();
                setSelectedId(s.id);
                setQuizChoice(null);
                setActiveSentenceIdx(null);
              }}
              className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#159B73]/10 dark:bg-[#36C99A]/10 border-[var(--lg-accent)] dark:bg-emerald-500/15 dark:border-emerald-500'
                  : 'bg-white/80 dark:bg-[#11151B]/85/80 border-slate-200 dark:border-white/[0.09]'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span>{s.level} · {s.kind}</span>
                {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
              </div>
              <p className="font-arabic text-xl text-slate-900 dark:text-slate-100 mt-1" dir="rtl">{s.titleAr}</p>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mt-0.5 truncate">{s.titleUz}</p>
            </button>
          );
        })}
      </div>

      {/* Main Listening Card */}
      <Card className="p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{script.level} · MSA</p>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{script.titleUz}</h3>
            <p className="font-arabic text-2xl text-slate-900 dark:text-slate-100" dir="rtl">{script.titleAr}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setShowTranscript((v) => !v)} className={secondaryBtnCls}>
              {showTranscript ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              {lang === 'uz' ? (showTranscript ? 'Matnni yashirish' : 'Transkript') : (showTranscript ? 'Hide script' : 'Transcript')}
            </button>
            <button type="button" onClick={() => setShowTranslation((v) => !v)} className={secondaryBtnCls}>
              {lang === 'uz' ? (showTranslation ? 'Tarjimani yashirish' : 'Tarjima') : (showTranslation ? 'Hide translation' : 'Translation')}
            </button>
          </div>
        </div>

        {/* Real TTS Controls ONLY when a real voice exists */}
        {hasRealVoice && (
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/[0.09] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button type="button" onClick={playFull} className={primaryBtnCls}>
                <Play className="w-4 h-4" />
                {lang === 'uz' ? 'Toʻliq ijro' : 'Play all'}
              </button>
              <button
                type="button"
                onClick={() => {
                  stopArabicSpeech();
                  setActiveSentenceIdx(null);
                }}
                className={secondaryBtnCls}
              >
                <Square className="w-3.5 h-3.5" />
                {lang === 'uz' ? 'Toʻxtatish' : 'Stop'}
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {lang === 'uz' ? 'Tezlik:' : 'Speed:'}
              </span>
              {SPEEDS.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setSpeed(sp)}
                  className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium tabular-nums cursor-pointer ${
                    speed === sp
                      ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                      : 'border border-slate-200 dark:border-white/[0.09] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Sentence-by-sentence view */}
        <div className="space-y-2.5">
          {script.sentences.map((sent, idx) => (
            <div
              key={idx}
              className={`p-3.5 rounded-xl border transition-colors ${
                activeSentenceIdx === idx
                  ? 'bg-emerald-500/10 border-emerald-500/50'
                  : 'border-slate-200 dark:border-white/[0.09] bg-white/70 dark:bg-[#0B0D10]/60'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0 space-y-1">
                  {showTranscript ? (
                    <>
                      <p className="rtl-arabic text-xl sm:text-2xl leading-relaxed text-slate-900 dark:text-slate-100" dir="rtl">
                        {sent.ar}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{sent.translit}</p>
                    </>
                  ) : (
                    <p className="text-xs italic text-slate-400">
                      {lang === 'uz' ? `${idx + 1}-jumla (transkript yashirilgan)` : `Sentence ${idx + 1} (transcript hidden)`}
                    </p>
                  )}
                  {showTranslation && (
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300 pt-1">{sent.uz}</p>
                  )}
                </div>
                {hasRealVoice && (
                  <button
                    type="button"
                    onClick={() => playSentence(idx)}
                    className="min-w-[38px] min-h-[38px] rounded-xl border border-slate-200 dark:border-white/[0.09] flex items-center justify-center text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 cursor-pointer shrink-0"
                    title={lang === 'uz' ? 'Qayta ijro' : 'Repeat sentence'}
                  >
                    <Repeat className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Extracted Vocab */}
        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-white/[0.09]">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Ajratilgan soʻzlar' : 'Extracted vocabulary'}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {script.extractedVocab.map((v) => (
              <div
                key={v.ar}
                className="p-3 rounded-xl border border-slate-200 dark:border-white/[0.09] flex items-center justify-between gap-2"
              >
                <div>
                  <p className="font-arabic text-xl text-slate-900 dark:text-slate-100" dir="rtl">{v.ar}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{v.translit} · {v.uz}</p>
                </div>
                <button
                  type="button"
                  onClick={() => saveVocab(v)}
                  className="min-w-[34px] min-h-[34px] rounded-lg border border-slate-200 dark:border-white/[0.09] flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-emerald-500/10 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
          {notice && <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{notice}</p>}
        </div>

        {/* Comprehension Question */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-white/[0.09]">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {script.question.promptUz}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {script.question.options.map((opt, idx) => {
              const selected = quizChoice === idx;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setQuizChoice(idx)}
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-medium text-left cursor-pointer ${
                    selected
                      ? idx === script.question.correctIdx
                        ? 'bg-emerald-500/15 border-emerald-600 text-emerald-800 dark:text-emerald-300'
                        : 'bg-red-500/15 border-red-600 text-red-800 dark:text-red-300'
                      : 'border-slate-200 dark:border-white/[0.09] text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {quizChoice !== null && (
            <p
              className={`text-xs flex items-center gap-1.5 ${
                quizChoice === script.question.correctIdx
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-700 dark:text-red-400'
              }`}
            >
              {quizChoice === script.question.correctIdx ? <Check className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              {script.question.explanationUz}
            </p>
          )}
          <div className="flex justify-end pt-1">
            <button type="button" onClick={completeLesson} className={primaryBtnCls}>
              <CheckCircle2 className="w-4 h-4" />
              {isCompleted
                ? lang === 'uz'
                  ? 'Yana takrorladim (+5 XP)'
                  : 'Reviewed again (+5 XP)'
                : lang === 'uz'
                ? 'Mashgʻulotni tugatish (+20 XP)'
                : 'Complete listening (+20 XP)'}
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
};
