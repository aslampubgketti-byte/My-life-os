import React, {useMemo} from 'react';
import {
  Award,
  BookOpen,
  ClipboardCheck,
  Flame,
  Headphones,
  Languages,
  Mic,
  PenTool,
  Play,
  Sparkles,
  Target,
} from 'lucide-react';
import {AppDataState, ArabicSkill} from '../../types';
import {
  ARABIC_ACHIEVEMENTS,
  ARABIC_GRAMMAR_LESSONS,
  ARABIC_LEVEL_META,
  ARABIC_LISTENING_SCRIPTS,
  ARABIC_READING_PASSAGES,
  READING_RULE_LESSONS,
} from '../../data/arabicAcademyData';
import {getWeekDates, shortDayLabel, todayISO} from '../../lib/utils';
import {primaryBtnCls} from '../ui';
import {GlassVisualHero} from '../visuals';

export type ArabicSectionId =
  | 'dashboard'
  | 'alphabet'
  | 'vocab'
  | 'grammar'
  | 'reading'
  | 'listening'
  | 'speaking'
  | 'writing'
  | 'exercises'
  | 'tests'
  | 'plan'
  | 'ai';

interface Props {
  state: AppDataState;
  onNavigate: (tab: ArabicSectionId) => void;
}

const SKILL_META: {id: ArabicSkill; uz: string; en: string; tab: ArabicSectionId}[] = [
  {id: 'vocabulary', uz: 'Lugʻat', en: 'Vocabulary', tab: 'vocab'},
  {id: 'grammar', uz: 'Grammatika', en: 'Grammar', tab: 'grammar'},
  {id: 'reading', uz: 'Oʻqish', en: 'Reading', tab: 'reading'},
  {id: 'listening', uz: 'Tinglash', en: 'Listening', tab: 'listening'},
  {id: 'speaking', uz: 'Gapirish', en: 'Speaking', tab: 'speaking'},
  {id: 'writing', uz: 'Yozish', en: 'Writing', tab: 'writing'},
];

export const ArabicDashboard: React.FC<Props> = ({state, onNavigate}) => {
  const lang = state.settings.language;
  const ar = state.arabicAcademy;
  const today = todayISO();
  const weekDates = useMemo(() => getWeekDates(today), [today]);

  const todayActivity = ar.dailyActivity[today] ?? {minutes: 0, xp: 0, exercises: 0};
  const dailyGoalMin = Math.max(5, ar.plan.dailyStudyMin || 25);
  const dailyPct = Math.min(100, Math.round((todayActivity.minutes / dailyGoalMin) * 100));

  const currentRule =
    READING_RULE_LESSONS.find((r) => r.id === ar.currentLessonId) ||
    READING_RULE_LESSONS.find((r) => !ar.completedRuleIds.includes(r.id)) ||
    READING_RULE_LESSONS[0];

  const weeklyStats = useMemo(
    () =>
      weekDates.map((iso) => ({
        date: iso,
        label: shortDayLabel(iso, lang),
        minutes: ar.dailyActivity[iso]?.minutes ?? 0,
      })),
    [weekDates, ar.dailyActivity, lang],
  );
  const maxWeekMin = Math.max(15, ...weeklyStats.map((w) => w.minutes));

  const skillProgress: Record<ArabicSkill, {label: string; pct: number}> = {
    alphabet: {
      label: `${state.arabicLearnedLetters.length}/28`,
      pct: Math.round((state.arabicLearnedLetters.length / 28) * 100),
    },
    vocabulary: {
      label: `${state.arabicVocab.length}`,
      pct: Math.min(100, Math.round((state.arabicVocab.length / 40) * 100)),
    },
    grammar: {
      label: `${ar.completedGrammarIds.length}/${ARABIC_GRAMMAR_LESSONS.length}`,
      pct: Math.round((ar.completedGrammarIds.length / ARABIC_GRAMMAR_LESSONS.length) * 100),
    },
    reading: {
      label: `${ar.completedReadingIds.length}/${ARABIC_READING_PASSAGES.length}`,
      pct: Math.round((ar.completedReadingIds.length / ARABIC_READING_PASSAGES.length) * 100),
    },
    listening: {
      label: `${ar.completedListeningIds.length}/${ARABIC_LISTENING_SCRIPTS.length}`,
      pct: Math.round((ar.completedListeningIds.length / ARABIC_LISTENING_SCRIPTS.length) * 100),
    },
    speaking: {
      label: `${ar.speakingRecords.length}`,
      pct: Math.min(100, ar.speakingRecords.length * 15),
    },
    writing: {
      label: `${ar.writingSubmissions.length}`,
      pct: Math.min(100, ar.writingSubmissions.length * 15),
    },
  };

  return (
    <div className="space-y-4">
      {/* Hero Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        <GlassVisualHero
          asset="education"
          pattern
          lang={lang}
          headingLevel="h2"
          className="lg:col-span-2 flex flex-col justify-between"
          eyebrow={
            <span>
              {ARABIC_LEVEL_META[ar.currentLevel][lang === 'uz' ? 'labelUz' : 'labelEn']} · Modern Standard Arabic (الفصحى)
            </span>
          }
          title={
            <span className="rtl-arabic block text-2xl sm:text-3xl font-bold leading-relaxed text-[#F5F7F5]" dir="rtl">
              أَكْادِيمِيَّةُ اللُّغَةِ الْعَرَبِيَّةِ
            </span>
          }
          description={
            <>
              {ARABIC_LEVEL_META[ar.currentLevel][lang === 'uz' ? 'focusUz' : 'focusEn']}
              <span className="block mt-1 font-medium text-[#F5F7F5]">
                {lang === 'uz' ? 'Joriy dars:' : 'Current lesson:'}{' '}
                <span className="text-[#34D399]">
                  {lang === 'uz' ? currentRule.titleUz : currentRule.titleEn}
                </span>
              </span>
            </>
          }
          footer={
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button type="button" onClick={() => onNavigate('alphabet')} className={primaryBtnCls}>
                <Play className="w-4 h-4" />
                {lang === 'uz' ? 'Oʻqishni davom ettirish' : 'Continue learning'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('tests')}
                className="min-h-[44px] px-4 py-2.5 rounded-[14px] bg-white/[0.12] hover:bg-white/[0.2] backdrop-blur-md border border-white/[0.18] text-[#F5F7F5] text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <ClipboardCheck className="w-4 h-4" />
                {ar.placementCompleted
                  ? lang === 'uz'
                    ? 'Daraja testi (qayta)'
                    : 'Retake placement'
                  : lang === 'uz'
                  ? 'Daraja aniqlash testi'
                  : 'Placement test'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('ai')}
                className="min-h-[44px] px-4 py-2.5 rounded-[14px] bg-white/[0.12] hover:bg-white/[0.2] backdrop-blur-md border border-white/[0.18] text-[#F5F7F5] text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                {lang === 'uz' ? 'AI Ustoz' : 'AI Teacher'}
              </button>
            </div>
          }
        />

        {/* Daily Goal & Streak */}
        <div className="glass-surface rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'uz' ? 'Bugun' : 'Today'}
              </p>
              <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {todayActivity.minutes}
                <span className="text-xs font-normal text-slate-500">/{dailyGoalMin}m</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                {lang === 'uz' ? 'Izchillik' : 'Streak'}
              </p>
              <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {ar.streakDays} <span className="text-xs font-normal text-slate-500">{lang === 'uz' ? 'kun' : 'd'}</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'uz' ? 'Jami vaqt' : 'Total time'}
              </p>
              <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {ar.totalStudyMin} <span className="text-xs font-normal text-slate-500">{lang === 'uz' ? 'daq' : 'min'}</span>
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">XP</p>
              <p className="text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                {ar.xp}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="h-2 rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--lg-accent)] transition-all duration-300"
                style={{width: `${dailyPct}%`}}
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {lang === 'uz'
                ? `Kunlik maqsad: ${dailyPct}% · Maqsad daraja: ${ar.plan.targetLevel}`
                : `Daily goal: ${dailyPct}% · Target: ${ar.plan.targetLevel}`}
            </p>
          </div>
        </div>
      </div>

      {/* Individual Skill Levels (Independent Tracking!) */}
      <div className="glass-surface rounded-3xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <Target className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            {lang === 'uz'
              ? 'Koʻnikmalar kesimida alohida daraja'
              : 'Individual skill progress'}
          </h2>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? 'Har bir koʻnikma mustaqil baholanadi'
              : 'Skills are tracked independently'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {SKILL_META.map((sk) => {
            const st = ar.skillStats[sk.id];
            const prog = skillProgress[sk.id];
            return (
              <button
                key={sk.id}
                type="button"
                onClick={() => onNavigate(sk.tab)}
                className="rounded-2xl border border-slate-200/80 dark:border-white/[0.08] bg-white/55 dark:bg-white/[0.03] hover:bg-emerald-500/8 p-3.5 text-left space-y-2 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {lang === 'uz' ? sk.uz : sk.en}
                  </span>
                  <span className="text-[11px] font-semibold tabular-nums text-amber-700 dark:text-amber-300">
                    {st.level}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--lg-accent)]"
                    style={{width: `${Math.max(4, prog.pct)}%`}}
                  />
                </div>
                <p className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  {prog.label}
                  {st.total > 0 ? ` · ${Math.round((st.correct / st.total) * 100)}%` : ''}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Weekly Activity + Achievements */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="glass-surface rounded-3xl p-5 lg:col-span-2 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            {lang === 'uz' ? 'Haftalik oʻrganish statistikasi (daqiqa)' : 'Weekly learning minutes'}
          </h3>
          <div className="grid grid-cols-7 gap-2 items-end h-32">
            {weeklyStats.map((w) => {
              const hPct = w.minutes === 0 ? 6 : Math.max(12, Math.round((w.minutes / maxWeekMin) * 100));
              return (
                <div key={w.date} className="flex flex-col items-center justify-end gap-1.5 h-full">
                  <span className="text-[10px] tabular-nums text-slate-600 dark:text-slate-300">
                    {w.minutes}
                  </span>
                  <div className="w-full max-w-[38px] flex-1 flex items-end">
                    <div
                      className={`w-full rounded-t-xl ${
                        w.date === today
                          ? 'bg-[var(--lg-accent)]'
                          : w.minutes > 0
                          ? 'bg-amber-600/70 dark:bg-amber-400/65'
                          : 'bg-slate-200/80 dark:bg-white/[0.08]'
                      }`}
                      style={{height: `${hPct}%`}}
                    />
                  </div>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">{w.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="glass-surface rounded-3xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-600 dark:text-amber-300" />
            {lang === 'uz' ? 'Yutuqlar' : 'Achievements'} ({ar.achievements.length}/{ARABIC_ACHIEVEMENTS.length})
          </h3>
          <div className="space-y-2">
            {ARABIC_ACHIEVEMENTS.slice(0, 4).map((ach) => {
              const unlocked = ar.achievements.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`rounded-2xl p-2.5 text-xs border ${
                    unlocked
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-slate-900 dark:text-white'
                      : 'bg-slate-50/60 dark:bg-white/[0.02] border-slate-200/60 dark:border-white/[0.06] text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <p className="font-semibold">{lang === 'uz' ? ach.titleUz : ach.titleEn}</p>
                  <p className="text-[11px] opacity-80 mt-0.5">{ach.descUz}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Quick Module Launch */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {(
          [
            {tab: 'alphabet' as ArabicSectionId, icon: Languages, uz: 'Alifbo (28)', en: 'Alphabet (28)'},
            {tab: 'reading' as ArabicSectionId, icon: BookOpen, uz: 'Oʻqish (A1–C2)', en: 'Reading'},
            {tab: 'listening' as ArabicSectionId, icon: Headphones, uz: 'Tinglash', en: 'Listening'},
            {tab: 'speaking' as ArabicSectionId, icon: Mic, uz: 'Gapirish', en: 'Speaking'},
          ]
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.tab}
              type="button"
              onClick={() => onNavigate(item.tab)}
              className="glass-surface min-h-[52px] px-3.5 rounded-2xl flex items-center gap-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-emerald-500/10 cursor-pointer"
            >
              <Icon className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <span>{lang === 'uz' ? item.uz : item.en}</span>
            </button>
          );
        })}
      </div>
      <div className="glass-surface rounded-2xl px-4 py-3 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
        <PenTool className="w-3.5 h-3.5 shrink-0" />
        <span>
          {lang === 'uz'
            ? 'Asosiy oʻquv dasturi sof zamonaviy adabiy arab tilida (الفصحى / MSA). Shevalar asosiy dasturga aralashtirilmaydi.'
            : 'Core curriculum strictly follows Modern Standard Arabic (الفصحى / MSA). Regional dialects are not mixed into core lessons.'}
        </span>
      </div>
    </div>
  );
};
