import React, {useMemo, useState} from 'react';
import {GitCompare, Save, Sparkles} from 'lucide-react';
import {AppDataState, WritingDraftRecord} from '../../types';
import {WRITING_TASKS} from '../../data/englishAcademyData';
import {awardAcademyXP, countWords} from '../../lib/academyUtils';
import {
  GeminiStatusResponse,
  appendGeminiUsage,
  getTodayUsageCount,
  sendGeminiRequest,
} from '../../lib/aiClient';
import {genId} from '../../lib/utils';
import {useOnlineStatus} from '../../hooks/usePWA';
import {GeminiStatusBadge} from '../GeminiStatusBadge';
import {Card, inputCls, primaryBtnCls, secondaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  aiStatus: GeminiStatusResponse | null;
}

export const WritingStudio: React.FC<Props> = ({state, onUpdate, aiStatus}) => {
  const lang = state.settings.language;
  const isOnline = useOnlineStatus();
  const academy = state.englishAcademy;

  const [taskId, setTaskId] = useState(WRITING_TASKS[2].id);
  const task = WRITING_TASKS.find((t) => t.id === taskId) || WRITING_TASKS[0];

  const existingDraft = useMemo(
    () => academy.writingDrafts.find((d) => d.taskId === task.id),
    [academy.writingDrafts, task.id],
  );

  const [text, setText] = useState(existingDraft?.currentText || '');
  const [aiFeedback, setAiFeedback] = useState('');
  const [aiError, setAiError] = useState('');
  const [loadingAI, setLoadingAI] = useState(false);
  const [compareMode, setCompareMode] = useState(false);

  const words = countWords(text);
  const inRange = words >= task.minWords && words <= task.maxWords;

  const selectTask = (nextId: string) => {
    setTaskId(nextId);
    const found = academy.writingDrafts.find((d) => d.taskId === nextId);
    setText(found?.currentText || '');
    setAiFeedback(found?.versions[0]?.aiFeedback || '');
    setCompareMode(false);
  };

  const saveDraft = (feedbackOverride?: string) => {
    if (!text.trim()) return;
    const now = new Date().toISOString();
    const version = {
      id: genId('wv'),
      savedAt: now,
      text: text.trim(),
      wordCount: words,
      aiFeedback: feedbackOverride ?? (aiFeedback || undefined),
    };

    onUpdate((prev) => {
      const idx = prev.englishAcademy.writingDrafts.findIndex((d) => d.taskId === task.id);
      let nextDrafts: WritingDraftRecord[];
      if (idx >= 0) {
        const cur = prev.englishAcademy.writingDrafts[idx];
        nextDrafts = prev.englishAcademy.writingDrafts.map((d, i) =>
          i === idx
            ? {...d, currentText: text, updatedAt: now, versions: [version, ...d.versions].slice(0, 10)}
            : d,
        );
        void cur;
      } else {
        const created: WritingDraftRecord = {
          id: genId('wd'),
          taskId: task.id,
          title: task.title,
          kind: task.kind,
          level: task.level,
          currentText: text,
          versions: [version],
          updatedAt: now,
        };
        nextDrafts = [created, ...prev.englishAcademy.writingDrafts];
      }
      return {
        ...prev,
        englishAcademy: {
          ...awardAcademyXP(prev.englishAcademy, 'writing', 45, Math.min(35, Math.max(5, Math.round(words / 10)))),
          writingDrafts: nextDrafts,
        },
      };
    });
  };

  const requestFeedback = async () => {
    if (words < 20) {
      setAiError(
        lang === 'uz'
          ? 'Tahlil uchun kamida 20 ta soʻz yozing.'
          : 'Write at least 20 words before requesting AI feedback.',
      );
      return;
    }
    setAiError('');
    setLoadingAI(true);
    const prompt = `Review this learner's ${task.kind} (target CEFR ${task.level}, ${task.minWords}-${task.maxWords} words).
Task: "${task.prompt}"
Learner draft (${words} words):
"""
${text.trim()}
"""
IMPORTANT: Do NOT simply rewrite the entire essay. Instead:
1. Explain specific grammar mistakes and why they are wrong.
2. Highlight vocabulary improvements and natural collocations.
3. Evaluate coherence & cohesion (linking, paragraph structure).
4. Give 2-3 clear action items for the next draft.
NEVER invent an official Multilevel/CEFR exam score. Write explanations in ${lang === 'uz' ? 'Uzbek (Latin) with English corrections' : 'English'}.`;

    const resp = await sendGeminiRequest({
      state,
      taskType: 'writing',
      question: prompt,
    });
    setLoadingAI(false);

    if (!resp.ok || !resp.data.reply) {
      setAiError(resp.data.message || (lang === 'uz' ? 'Gemini javob bera olmadi.' : 'Gemini unavailable.'));
      return;
    }
    setAiFeedback(resp.data.reply);
    saveDraft(resp.data.reply);
    onUpdate((prev) => ({
      ...prev,
      geminiAI: {...prev.geminiAI, usageLog: appendGeminiUsage(prev.geminiAI, resp.data, 'writing')},
    }));
  };

  return (
    <div className="space-y-4">
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Writing Studio</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? 'Xat, insho va hisobotlar; versiyalarni taqqoslash va xatolarni tushuntiruvchi AI tahlili.'
              : 'Essays, letters, and reports with draft version compare and mistake explanations.'}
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

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {WRITING_TASKS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => selectTask(t.id)}
            className={`p-3 rounded-xl border text-left cursor-pointer ${
              t.id === task.id
                ? 'border-[#14532D] bg-emerald-50/70 dark:bg-emerald-500/10 dark:border-emerald-500/40'
                : 'border-slate-200 dark:border-[#262C36] bg-white dark:bg-[#161B22]'
            }`}
          >
            <p className="text-[11px] font-medium text-slate-500">
              {t.level} · {t.kind} · {t.minWords}–{t.maxWords}w
            </p>
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {lang === 'uz' ? t.titleUz : t.title}
            </p>
          </button>
        ))}
      </div>

      <Card className="p-4 space-y-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#14532D] dark:text-emerald-400">
            {task.level} · {task.kind} · ~{task.recommendedMin} min
          </p>
          <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">{task.prompt}</p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {task.outlineTipsUz.map((tip) => (
              <span
                key={tip}
                className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300"
              >
                {tip}
              </span>
            ))}
          </div>
        </div>

        <textarea
          className={`${inputCls} min-h-[220px] leading-relaxed`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={lang === 'uz' ? 'Yozma ishingizni shu yerga kiriting...' : 'Start writing your response here...'}
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p
            className={`text-xs font-medium tabular-nums ${
              inRange ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500'
            }`}
          >
            {words} / {task.minWords}–{task.maxWords} {lang === 'uz' ? 'soʻz' : 'words'}
          </p>
          <div className="flex flex-wrap gap-2">
            {existingDraft && existingDraft.versions.length >= 2 && (
              <button
                type="button"
                onClick={() => setCompareMode((v) => !v)}
                className={secondaryBtnCls}
              >
                <GitCompare className="w-4 h-4" />
                {lang === 'uz' ? 'Versiyani taqqoslash' : 'Compare versions'}
              </button>
            )}
            <button
              type="button"
              onClick={() => void requestFeedback()}
              disabled={loadingAI}
              className={`${secondaryBtnCls} disabled:opacity-50`}
            >
              <Sparkles className="w-4 h-4" />
              {loadingAI ? (lang === 'uz' ? 'Tekshirilmoqda...' : 'Reviewing...') : lang === 'uz' ? 'AI xato tahlili' : 'AI mistake review'}
            </button>
            <button
              type="button"
              onClick={() => saveDraft()}
              disabled={!text.trim()}
              className={`${primaryBtnCls} disabled:opacity-50`}
            >
              <Save className="w-4 h-4" />
              {lang === 'uz' ? 'Qoralama saqlash (+45 XP)' : 'Save draft (+45 XP)'}
            </button>
          </div>
        </div>

        {aiError && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
            <span>{aiError}</span>
            <button type="button" onClick={() => void requestFeedback()} className="font-semibold underline shrink-0 cursor-pointer">
              {lang === 'uz' ? 'Qayta' : 'Retry'}
            </button>
          </div>
        )}
        {aiFeedback && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
            <p className="font-semibold text-[#14532D] dark:text-emerald-300 mb-1">
              {lang === 'uz' ? 'AI tahlili (qayta yozmasdan, xatolar izohi):' : 'AI Feedback (mistake explanations):'}
            </p>
            {aiFeedback}
          </div>
        )}

        {compareMode && existingDraft && existingDraft.versions.length >= 2 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-[#262C36]">
            {existingDraft.versions.slice(0, 2).map((ver, i) => (
              <div key={ver.id} className="p-3 rounded-xl bg-slate-50 dark:bg-[#0E1116] border border-slate-200 dark:border-[#262C36] space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-500 tabular-nums">
                  {i === 0 ? (lang === 'uz' ? 'Oxirgi versiya' : 'Latest version') : lang === 'uz' ? 'Oldingi versiya' : 'Previous version'} · {ver.wordCount}w
                </p>
                <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap max-h-48 overflow-y-auto">
                  {ver.text}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
