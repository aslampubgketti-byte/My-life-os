import React, {useId, useMemo, useRef, useState} from 'react';
import {AlertTriangle, Loader2, Send, Sparkles, X} from 'lucide-react';
import {AppDataState, ReadingBook} from '../../types';
import {appendGeminiUsage, sendGeminiRequest} from '../../lib/aiClient';
import {MarkdownMessage} from '../ai/MarkdownMessage';
import {useOnlineStatus} from '../../hooks/usePWA';
import {inputCls, labelCls, primaryBtnCls, useDialogA11y} from '../ui';

interface LibraryAIModalProps {
  open: boolean;
  onClose: () => void;
  book: ReadingBook;
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  initialExcerpt?: string;
  sourceLabel?: string;
}

type ReadingTaskPreset = 'summary' | 'explain' | 'vocab' | 'questions' | 'custom';

export const LibraryAIModal: React.FC<LibraryAIModalProps> = ({
  open,
  onClose,
  book,
  state,
  onUpdate,
  initialExcerpt = '',
  sourceLabel = '',
}) => {
  const lang = state.settings.language;
  const isOnline = useOnlineStatus();
  const [preset, setPreset] = useState<ReadingTaskPreset>('summary');
  const [excerpt, setExcerpt] = useState(initialExcerpt.slice(0, 3500));
  const [customQuestion, setCustomQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);

  useDialogA11y({open, onClose, containerRef: panelRef});

  const presets: {id: ReadingTaskPreset; uz: string; en: string}[] = useMemo(
    () => [
      {id: 'summary', uz: 'Qisqa xulosa', en: 'Summarize'},
      {id: 'explain', uz: 'Sodda tushuntir', en: 'Explain simply'},
      {id: 'vocab', uz: 'Qiyin soʻzlar', en: 'Hard words'},
      {id: 'questions', uz: 'Savollar tuz', en: 'Quiz questions'},
      {id: 'custom', uz: 'Oʻz savolim', en: 'Custom Q'},
    ],
    [],
  );

  if (!open) return null;

  const runAssistant = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setReply(null);

    const textToUse = (excerpt || initialExcerpt).trim().slice(0, 3500);
    if (!textToUse && preset !== 'custom') {
      setErrorMsg(
        lang === 'uz'
          ? 'Avval kitobdan ruxsat etilgan qisqa matn parchasini kiriting yoki bob/sahifa oching.'
          : 'Provide a short authorized passage or open a chapter/page first.',
      );
      return;
    }
    if (preset === 'custom' && !customQuestion.trim()) {
      setErrorMsg(lang === 'uz' ? 'Savolingizni yozing.' : 'Please enter your question.');
      return;
    }
    if (!isOnline) {
      setErrorMsg(
        lang === 'uz'
          ? 'AI yordamchisi uchun internet aloqasi kerak. Oflayn oʻqish va qaydlar ishlashda davom etadi.'
          : 'Internet connection required for AI assistant. Offline reading and notes continue to work.',
      );
      return;
    }

    const instructionMap: Record<ReadingTaskPreset, string> = {
      summary:
        lang === 'uz'
          ? `Quyidagi matn parchasini (“${book.title}”${sourceLabel ? `, ${sourceLabel}` : ''}) faqat berilgan qism asosida oʻzbek tilida aniq va qisqa xulosa qil. Butun kitob haqida taxmin qilma va iqtibos oʻylab topma.`
          : `Summarize ONLY the provided excerpt from "${book.title}"${sourceLabel ? ` (${sourceLabel})` : ''}. Do not claim it represents the whole book and do not invent quotes.`,
      explain:
        lang === 'uz'
          ? `Quyidagi parcha ichidagi murakkab gʻoya va fikrlarni oʻzbek tilida sodda va tushunarli tilda tushuntirib ber.`
          : `Explain the difficult concepts in the excerpt below in simple, clear language.`,
      vocab:
        lang === 'uz'
          ? `Matndagi qiyin yoki notanish atama va soʻzlarni ajratib, oʻzbek tilida maʼnosi va kontekstdagi izohini ber.`
          : `Identify unfamiliar or difficult words/terms in the excerpt and explain their meaning in context.`,
      questions:
        lang === 'uz'
          ? `Faqat quyidagi matnga asoslanib, tushunishni tekshiradigan 4 ta takrorlash savoli va qisqa javob kalitini tuz.`
          : `Generate 4 comprehension revision questions based ONLY on this excerpt, with brief answers.`,
      custom:
        lang === 'uz'
          ? `Foydalanuvchi savoli: ${customQuestion.trim()}\nFaqat berilgan matn va kitob haqidagi tasdiqlangan maʼlumotga tayan.`
          : `User question: ${customQuestion.trim()}\nRely only on the provided excerpt and avoid inventing quotes.`,
    };

    const fullPrompt = `${instructionMap[preset]}${
      textToUse ? `\n\n---\nMatn parchasi:\n${textToUse}` : ''
    }`;

    setLoading(true);
    const res = await sendGeminiRequest({
      state,
      taskType: 'ilm',
      mode: 'learning',
      allowTools: false,
      skipContext: true,
      language: lang,
      question: fullPrompt,
    });
    setLoading(false);

    if (res.ok && res.data.reply) {
      setReply(res.data.reply);
      onUpdate((prev) => ({
        ...prev,
        geminiAI: {
          ...prev.geminiAI,
          usageLog: appendGeminiUsage(prev.geminiAI, res.data, 'ilm'),
        },
      }));
    } else {
      setErrorMsg(
        res.data.message ||
          (lang === 'uz'
            ? 'Gemini bilan aloqa oʻrnatilmadi. Keyinroq qayta urinib koʻring.'
            : 'Could not reach Gemini. Please retry.'),
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="w-full sm:max-w-xl max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[var(--lg-surface-base)] border border-slate-200 dark:border-white/15 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-[var(--lg-accent-text)] shrink-0" />
            <div className="min-w-0">
              <h3 id={titleId} className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {lang === 'uz' ? 'AI Mutolaa yordamchisi' : 'AI Reading Assistant'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {book.title}
                {sourceLabel ? ` · ${sourceLabel}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'uz' ? 'Yopish' : 'Close'}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={runAssistant} className="p-5 overflow-y-auto space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  preset === p.id
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
                }`}
              >
                {lang === 'uz' ? p.uz : p.en}
              </button>
            ))}
          </div>

          {preset === 'custom' && (
            <div>
              <label className={labelCls}>
                {lang === 'uz' ? 'Savolingiz' : 'Your question'}
              </label>
              <input
                type="text"
                value={customQuestion}
                onChange={(e) => setCustomQuestion(e.target.value)}
                placeholder={lang === 'uz' ? 'Bu bobdagi asosiy sabab nima?' : 'What is the main argument here?'}
                className={inputCls}
              />
            </div>
          )}

          <div>
            <label className={labelCls}>
              {lang === 'uz'
                ? 'Tahlil qilinadigan parcha (faqat siz ruxsat bergan matn, max 3500 belgi)'
                : 'Authorized excerpt to analyze (max 3500 chars)'}
            </label>
            <textarea
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              rows={4}
              maxLength={3500}
              placeholder={
                lang === 'uz'
                  ? 'Kitobning qisqa parchasini shu yerga joylashtiring...'
                  : 'Paste a short authorized passage here...'
              }
              className={`${inputCls} resize-y text-xs leading-relaxed`}
            />
            <p className="text-[11px] text-slate-400 mt-1">
              {lang === 'uz'
                ? 'AI faqat yuqorida berilgan parcha boʻyicha ishlaydi. Butun kitob xulosasi sifatida daʼvo qilmaydi.'
                : 'AI strictly analyzes only the passage above and will not claim it covers the entire book.'}
            </p>
          </div>

          <button type="submit" disabled={loading} className={`${primaryBtnCls} w-full flex items-center justify-center gap-2`}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {loading
              ? lang === 'uz'
                ? 'Gemini tahlil qilmoqda…'
                : 'Analyzing with Gemini…'
              : lang === 'uz'
              ? 'Yuborish'
              : 'Ask Gemini'}
          </button>

          {errorMsg && (
            <div className="rounded-xl bg-amber-500/15 border border-amber-500/30 p-3 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {reply && (
            <div className="rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 p-4">
              <MarkdownMessage text={reply} />
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
