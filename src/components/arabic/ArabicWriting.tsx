import React, {useState} from 'react';
import {AlertCircle, Loader2, PenTool, Save, Sparkles, Trash2} from 'lucide-react';
import {AppDataState, ArabicWritingSubmission} from '../../types';
import {ARABIC_WRITING_TASKS} from '../../data/arabicAcademyData';
import {countArabicWords, recordArabicStudy} from '../../lib/arabicUtils';
import {appendGeminiUsage, sendGeminiRequest} from '../../lib/aiClient';
import {genId, todayISO} from '../../lib/utils';
import {Card, primaryBtnCls, secondaryBtnCls, inputCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

export const ArabicWriting: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const ar = state.arabicAcademy;
  const today = todayISO();

  const [selectedTaskId, setSelectedTaskId] = useState(ARABIC_WRITING_TASKS[0].id);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [lastResult, setLastResult] = useState<{
    original: string;
    correction: string;
    explanation: string;
  } | null>(null);

  const task = ARABIC_WRITING_TASKS.find((t) => t.id === selectedTaskId) || ARABIC_WRITING_TASKS[0];
  const wordCount = countArabicWords(draft);

  const saveDraftOnly = () => {
    const clean = draft.trim();
    if (!clean) return;
    const sub: ArabicWritingSubmission = {
      id: genId('arwr'),
      taskId: task.id,
      title: task.titleUz,
      level: task.level,
      originalText: clean,
      wordCount: countArabicWords(clean),
      date: today,
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) =>
      recordArabicStudy(
        {
          ...prev,
          arabicAcademy: {
            ...prev.arabicAcademy,
            writingSubmissions: [sub, ...prev.arabicAcademy.writingSubmissions],
          },
        },
        'writing',
        10,
        15,
      ),
    );
    setDraft('');
  };

  const reviewWithAI = async () => {
    const clean = draft.trim();
    if (!clean) return;
    setLoading(true);
    setAiError('');
    setLastResult(null);

    const question = [
      `Arabic Writing Correction & Feedback (MSA / الفصحى, level ${task.level}).`,
      `Prompt: ${task.promptUz}`,
      `Learner's original Arabic text:\n${clean}`,
      'Respond strictly in this two-section format using Uzbek explanations:',
      '===TUZATILGAN_MATN===\n(Place ONLY the corrected, properly vocalized Modern Standard Arabic text here — preserve meaning.)',
      '===IZOH===\n(Explain spelling, harakat/hamza, grammar/i’rab, vocabulary, and style improvements in Uzbek. Do NOT claim an official CEFR score.)',
    ].join('\n\n');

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
            ? 'Gemini hozircha javob bermadi. Yozgan matningizni lokal saqlab qoʻyishingiz mumkin.'
            : 'Gemini is unavailable right now. You can save your draft locally.'),
      );
      return;
    }

    const replyText = res.data.reply;
    let correction = '';
    let explanation = replyText;
    if (replyText.includes('===TUZATILGAN_MATN===') && replyText.includes('===IZOH===')) {
      const parts = replyText.split('===IZOH===');
      correction = parts[0].replace('===TUZATILGAN_MATN===', '').trim();
      explanation = (parts[1] || '').trim();
    }

    setLastResult({
      original: clean,
      correction: correction || '',
      explanation,
    });

    const sub: ArabicWritingSubmission = {
      id: genId('arwr'),
      taskId: task.id,
      title: task.titleUz,
      level: task.level,
      originalText: clean,
      wordCount: countArabicWords(clean),
      aiCorrection: correction || undefined,
      aiExplanation: explanation,
      date: today,
      createdAt: new Date().toISOString(),
    };

    onUpdate((prev) =>
      recordArabicStudy(
        {
          ...prev,
          geminiAI: {
            ...prev.geminiAI,
            usageLog: appendGeminiUsage(prev.geminiAI, res.data, 'arabic'),
          },
          arabicAcademy: {
            ...prev.arabicAcademy,
            writingSubmissions: [sub, ...prev.arabicAcademy.writingSubmissions],
          },
        },
        'writing',
        12,
        30,
      ),
    );
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <PenTool className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          {lang === 'uz' ? 'Yozish studiyasi (A1–C2 MSA)' : 'Writing Studio (A1–C2 MSA)'}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {lang === 'uz'
            ? 'Asl yozgan matningiz hech qachon ustidan yozilmaydi — AI tuzatishi va izohi alohida koʻrsatiladi.'
            : 'Your original text is never overwritten — AI corrections and explanations are shown separately.'}
        </p>
      </div>

      {/* Prompt selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {ARABIC_WRITING_TASKS.map((t) => {
          const active = t.id === task.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSelectedTaskId(t.id);
                setLastResult(null);
                setAiError('');
              }}
              className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#159B73]/10 dark:bg-[#36C99A]/10 border-[var(--lg-accent)] dark:bg-emerald-500/15 dark:border-emerald-500'
                  : 'bg-white/80 dark:bg-[#11151B]/85/80 border-slate-200 dark:border-white/[0.09]'
              }`}
            >
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {t.level} · ~{t.targetWords} {lang === 'uz' ? 'soʻz' : 'words'}
              </p>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{t.titleUz}</p>
            </button>
          );
        })}
      </div>

      <Card className="p-5 space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {task.level} · {lang === 'uz' ? 'Tavsiya hajmi:' : 'Target:'} ~{task.targetWords} {lang === 'uz' ? 'soʻz' : 'words'}
          </p>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{task.titleUz}</h3>
          <p className="rtl-arabic text-xl text-slate-900 dark:text-slate-100" dir="rtl">{task.promptAr}</p>
          <p className="text-xs text-slate-700 dark:text-slate-300">{task.promptUz}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">{task.tipsUz}</p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{lang === 'uz' ? 'Arabcha matn (RTL):' : 'Arabic draft (RTL):'}</span>
            <span className="tabular-nums font-medium">
              {wordCount} / {task.targetWords} {lang === 'uz' ? 'soʻz' : 'words'}
            </span>
          </div>
          <textarea
            dir="rtl"
            rows={5}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={lang === 'uz' ? 'اُكْتُبْ هُنَا... (Arabcha yozing)' : 'اُكْتُبْ هُنَا...'}
            className={`${inputCls} font-arabic text-2xl leading-[1.9]`}
          />
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={saveDraftOnly} disabled={!draft.trim()} className={secondaryBtnCls}>
              <Save className="w-4 h-4" />
              {lang === 'uz' ? 'Matnni saqlash' : 'Save draft'}
            </button>
            <button
              type="button"
              onClick={() => void reviewWithAI()}
              disabled={loading || !draft.trim()}
              className={primaryBtnCls}
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {lang === 'uz' ? 'Gemini tekshiruvi' : 'Review with Gemini'}
            </button>
          </div>
        </div>

        {aiError && (
          <p className="text-xs text-red-700 dark:text-red-400 flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {aiError}
          </p>
        )}

        {/* STRICTLY SEPARATED ORIGINAL VS CORRECTION */}
        {lastResult && (
          <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-white/[0.09]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/[0.09] space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {lang === 'uz' ? '1. Sizning asl matningiz' : '1. Your original text'}
                </p>
                <p className="rtl-arabic text-xl leading-[1.9] text-slate-900 dark:text-slate-100 whitespace-pre-wrap" dir="rtl">
                  {lastResult.original}
                </p>
              </div>
              {lastResult.correction && (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    {lang === 'uz' ? '2. AI tuzatgan varianti (Fusha)' : '2. AI corrected version (MSA)'}
                  </p>
                  <p className="rtl-arabic text-xl leading-[1.9] text-slate-900 dark:text-slate-100 whitespace-pre-wrap" dir="rtl">
                    {lastResult.correction}
                  </p>
                </div>
              )}
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-[#0B0D10] border border-slate-200 dark:border-white/[0.09] space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {lang === 'uz' ? '3. Xatolar va uslub boʻyicha izoh' : '3. Feedback & explanations'}
              </p>
              <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                {lastResult.explanation}
              </p>
            </div>
          </div>
        )}
      </Card>

      {/* Writing history */}
      {ar.writingSubmissions.length > 0 && (
        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Yozish tarixi' : 'Writing history'}
          </h3>
          <div className="space-y-3">
            {ar.writingSubmissions.slice(0, 10).map((sub) => (
              <div key={sub.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.09] space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{sub.title}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {sub.date} · {sub.level} · {sub.wordCount} {lang === 'uz' ? 'soʻz' : 'words'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        arabicAcademy: {
                          ...prev.arabicAcademy,
                          writingSubmissions: prev.arabicAcademy.writingSubmissions.filter((x) => x.id !== sub.id),
                        },
                      }))
                    }
                    className="min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="rtl-arabic text-xl text-slate-900 dark:text-slate-100 whitespace-pre-wrap" dir="rtl">
                  {sub.originalText}
                </p>
                {sub.aiCorrection && (
                  <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                    <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                      {lang === 'uz' ? 'Tuzatilgan:' : 'Corrected:'}
                    </p>
                    <p className="rtl-arabic text-lg text-slate-900 dark:text-slate-100" dir="rtl">
                      {sub.aiCorrection}
                    </p>
                  </div>
                )}
                {sub.aiExplanation && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                    {sub.aiExplanation}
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
