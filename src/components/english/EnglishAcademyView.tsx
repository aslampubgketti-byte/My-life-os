import React, {useEffect, useMemo, useState} from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  Compass,
  Flame,
  Headphones,
  Layers,
  Mic,
  PenTool,
  Repeat,
  Shuffle,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import {AcademyLevel, AcademySkill, AppDataState} from '../../types';
import {
  ACADEMY_BADGES,
  MULTILEVEL_EXAM_GUIDE,
  PLACEMENT_QUESTIONS,
  SKILL_LABELS,
} from '../../data/englishAcademyData';
import {
  ACADEMY_LEVELS,
  ACADEMY_SKILLS,
  generateStudyPlan,
  getDailyMissions,
  levelFromXP,
  scorePlacement,
} from '../../lib/academyUtils';
import {
  GeminiStatusResponse,
  appendGeminiUsage,
  fetchGeminiStatus,
  sendGeminiRequest,
} from '../../lib/aiClient';
import {useOnlineStatus} from '../../hooks/usePWA';
import {Card, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from '../ui';
import {SpeakingArena} from './SpeakingArena';
import {ListeningMissions} from './ListeningMissions';
import {WritingStudio} from './WritingStudio';
import {ReadingQuest} from './ReadingQuest';
import {VocabularyLab} from './VocabularyLab';
import {ShadowingChallenge} from './ShadowingChallenge';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

type AcademyTab = 'hub' | AcademySkill | 'planner' | 'exam';

const SKILL_ICONS: Record<AcademySkill, React.FC<{className?: string}>> = {
  speaking: Mic,
  listening: Headphones,
  writing: PenTool,
  reading: BookOpen,
  vocabulary: Layers,
  shadowing: Repeat,
};

export const EnglishAcademyView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const isOnline = useOnlineStatus();
  const academy = state.englishAcademy;

  const [activeTab, setActiveTab] = useState<AcademyTab>('hub');
  const [aiStatus, setAiStatus] = useState<GeminiStatusResponse | null>(null);
  const [placementOpen, setPlacementOpen] = useState(false);
  const [placementAnswers, setPlacementAnswers] = useState<Record<string, number>>({});
  const [placementResult, setPlacementResult] = useState<ReturnType<typeof scorePlacement> | null>(null);
  const [aiInsight, setAiInsight] = useState('');
  const [aiInsightErr, setAiInsightErr] = useState('');
  const [aiPlan, setAiPlan] = useState('');
  const [aiPlanErr, setAiPlanErr] = useState('');
  const [aiBusy, setAiBusy] = useState<'progress' | 'plan' | null>(null);

  useEffect(() => {
    if (!isOnline) {
      setAiStatus(null);
      return;
    }
    let cancelled = false;
    void fetchGeminiStatus().then((data) => {
      if (!cancelled) setAiStatus(data);
    });
    return () => {
      cancelled = true;
    };
  }, [isOnline]);

  const askGeminiAnalysis = async (kind: 'progress' | 'plan') => {
    setAiBusy(kind);
    if (kind === 'progress') setAiInsightErr('');
    else setAiPlanErr('');
    const q =
      kind === 'progress'
        ? `Analyze my current Multilevel English Academy progress (level ${academy.currentLevel} -> ${academy.targetLevel}, ${academy.xp} XP, ${academy.streakDays}d streak, weakest skill: ${plan.weakestSkill}). Give 3 concrete next practice steps. Never invent an official exam score.`
        : `Build a practical personalized 7-day Multilevel English study plan for CEFR ${academy.currentLevel} -> ${academy.targetLevel}, ${academy.dailyStudyMin} min/day${academy.targetExamDate ? `, target exam date ${academy.targetExamDate}` : ''}, giving extra focus to ${plan.weakestSkill}.`;
    const resp = await sendGeminiRequest({
      state,
      taskType: kind === 'progress' ? 'progress_analysis' : 'study_plan',
      question: q,
    });
    setAiBusy(null);
    if (!resp.ok || !resp.data.reply) {
      const err = resp.data.message || (lang === 'uz' ? 'Gemini javob bera olmadi.' : 'Gemini unavailable.');
      if (kind === 'progress') setAiInsightErr(err);
      else setAiPlanErr(err);
      return;
    }
    if (kind === 'progress') setAiInsight(resp.data.reply);
    else setAiPlan(resp.data.reply);
    onUpdate((prev) => ({
      ...prev,
      geminiAI: {...prev.geminiAI, usageLog: appendGeminiUsage(prev.geminiAI, resp.data, kind === 'progress' ? 'progress_analysis' : 'study_plan')},
    }));
  };

  const rankInfo = useMemo(() => levelFromXP(academy.xp), [academy.xp]);
  const missions = useMemo(() => getDailyMissions(academy), [academy]);
  const plan = useMemo(() => generateStudyPlan(academy), [academy]);

  const finishPlacement = () => {
    const res = scorePlacement(placementAnswers);
    setPlacementResult(res);
    onUpdate((prev) => ({
      ...prev,
      englishAcademy: {
        ...prev.englishAcademy,
        currentLevel: res.level,
        placementCompleted: true,
        placementScore: res.pct,
        unlockedBadges: prev.englishAcademy.unlockedBadges.includes('placement_done')
          ? prev.englishAcademy.unlockedBadges
          : [...prev.englishAcademy.unlockedBadges, 'placement_done'],
        xp: prev.englishAcademy.xp + (prev.englishAcademy.placementCompleted ? 0 : 50),
      },
    }));
  };

  const launchRandom = () => {
    const pick = ACADEMY_SKILLS[Math.floor(Math.random() * ACADEMY_SKILLS.length)];
    setActiveTab(pick);
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <Card className="p-4 sm:p-5 bg-gradient-to-br from-[#14532D] to-[#0F3D21] text-white border-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-medium text-emerald-200 tracking-wide uppercase">
              Multilevel English Academy · {isOnline ? (lang === 'uz' ? 'Onlayn AI tayyor' : 'Online AI ready') : lang === 'uz' ? 'Oflayn rejim' : 'Offline mode'}
            </p>
            <h2 className="text-xl font-bold tracking-tight">
              CEFR {academy.currentLevel} → {academy.targetLevel}
            </h2>
            <p className="text-xs text-emerald-100/90 tabular-nums">
              {lang === 'uz'
                ? `Daraja ${rankInfo.rank} · ${academy.xp} XP · ${academy.streakDays} kun streak`
                : `Rank ${rankInfo.rank} · ${academy.xp} XP · ${academy.streakDays}-day streak`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={launchRandom}
              className="min-h-[40px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              {lang === 'uz' ? 'Tasodifiy mashq' : 'Random challenge'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPlacementResult(null);
                setPlacementAnswers({});
                setPlacementOpen(true);
              }}
              className="min-h-[40px] px-3.5 rounded-xl bg-white text-[#14532D] hover:bg-emerald-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Target className="w-3.5 h-3.5" />
              {academy.placementCompleted
                ? lang === 'uz'
                  ? 'Darajani qayta tekshirish'
                  : 'Retake placement'
                : lang === 'uz'
                ? 'Darajani aniqlash'
                : 'Placement test'}
            </button>
          </div>
        </div>
        <div className="mt-4 space-y-1">
          <div className="flex justify-between text-[11px] text-emerald-100 tabular-nums">
            <span>{lang === 'uz' ? `Keyingi daraja (${rankInfo.rank + 1})` : `Next rank (${rankInfo.rank + 1})`}</span>
            <span>{rankInfo.currentXp} / {rankInfo.nextXp} XP</span>
          </div>
          <div className="h-2 rounded-full bg-white/20 overflow-hidden">
            <div className="h-full rounded-full bg-emerald-300 transition-all" style={{width: `${rankInfo.pct}%`}} />
          </div>
        </div>
      </Card>

      {/* Navigation bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        <button
          type="button"
          onClick={() => setActiveTab('hub')}
          className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer ${
            activeTab === 'hub'
              ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
              : 'bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#262C36] text-slate-600 dark:text-slate-400'
          }`}
        >
          {lang === 'uz' ? 'Asosiy' : 'Hub'}
        </button>
        {ACADEMY_SKILLS.map((sk) => {
          const Icon = SKILL_ICONS[sk];
          return (
            <button
              key={sk}
              type="button"
              onClick={() => setActiveTab(sk)}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-medium whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === sk
                  ? 'bg-[#14532D] text-white dark:bg-emerald-600'
                  : 'bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#262C36] text-slate-600 dark:text-slate-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {lang === 'uz' ? SKILL_LABELS[sk].uz : SKILL_LABELS[sk].en}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setActiveTab('planner')}
          className={`min-h-[38px] px-3 rounded-xl text-xs font-medium whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'planner'
              ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
              : 'bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#262C36] text-slate-600 dark:text-slate-400'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          {lang === 'uz' ? 'Oʻquv reja' : 'Planner'}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('exam')}
          className={`min-h-[38px] px-3 rounded-xl text-xs font-medium whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'exam'
              ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
              : 'bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#262C36] text-slate-600 dark:text-slate-400'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          {lang === 'uz' ? 'Imtihon formati' : 'Exam Guide'}
        </button>
      </div>

      {/* HUB */}
      {activeTab === 'hub' && (
        <div className="space-y-4">
          {/* 6-skill progress cards */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {ACADEMY_SKILLS.map((sk) => {
              const Icon = SKILL_ICONS[sk];
              const stat = academy.skillStats[sk] || {sessions: 0, minutes: 0, xp: 0};
              const isWeakest = plan.weakestSkill === sk && stat.sessions === 0 ? false : plan.weakestSkill === sk;
              return (
                <button
                  key={sk}
                  type="button"
                  onClick={() => setActiveTab(sk)}
                  className="p-4 rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/90 dark:border-[#262C36] hover:border-emerald-600/50 text-left space-y-2 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-[#14532D] dark:text-emerald-400 flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </div>
                    {isWeakest && (
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300">
                        {lang === 'uz' ? 'Tavsiya' : 'Focus'}
                      </span>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {lang === 'uz' ? SKILL_LABELS[sk].uz : SKILL_LABELS[sk].en}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                      {stat.sessions} {lang === 'uz' ? 'mashq' : 'sessions'} · {stat.minutes} min · {stat.xp} XP
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Daily missions & Badges */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-600" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'uz' ? 'Bugungi missiyalar' : 'Daily missions'}
                </h3>
              </div>
              <div className="space-y-2">
                {missions.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setActiveTab(m.skill)}
                    className={`w-full p-3 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer ${
                      m.completed
                        ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30'
                        : 'bg-slate-50 dark:bg-[#0E1116] border-slate-200 dark:border-[#262C36]'
                    }`}
                  >
                    <span className={`text-xs font-medium ${m.completed ? 'line-through text-slate-500' : 'text-slate-800 dark:text-slate-200'}`}>
                      {lang === 'uz' ? m.titleUz : m.titleEn}
                    </span>
                    <span className="text-[11px] font-semibold tabular-nums text-[#14532D] dark:text-emerald-400">
                      {m.completed ? '✓' : `+${m.xp} XP`}
                    </span>
                  </button>
                ))}
              </div>
            </Card>

            <Card className="p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#14532D] dark:text-emerald-400" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'uz' ? 'Nishonlar va yutuqlar' : 'Badges & milestones'} ({academy.unlockedBadges.length}/{ACADEMY_BADGES.length})
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ACADEMY_BADGES.map((b) => {
                  const unlocked = academy.unlockedBadges.includes(b.id);
                  return (
                    <div
                      key={b.id}
                      className={`p-2.5 rounded-xl border flex items-start gap-2 ${
                        unlocked
                          ? 'bg-emerald-50/60 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30'
                          : 'bg-slate-50 dark:bg-[#0E1116] border-slate-200/70 dark:border-[#262C36] opacity-60'
                      }`}
                    >
                      <Award className={`w-4 h-4 shrink-0 mt-0.5 ${unlocked ? 'text-[#14532D] dark:text-emerald-400' : 'text-slate-400'}`} />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {lang === 'uz' ? b.titleUz : b.titleEn}
                        </p>
                        <p className="text-[11px] text-slate-500">{lang === 'uz' ? b.descUz : b.descEn}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          <Card className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'uz' ? 'Gemini oʻsish tahlili' : 'Gemini progress analysis'}
                </h3>
                <p className="text-xs text-slate-500">
                  {lang === 'uz'
                    ? '6 koʻnikma boʻyicha real natijalaringiz asosida keyingi qadamlar.'
                    : 'Actionable next steps based on your real 6-skill stats.'}
                </p>
              </div>
              <button
                type="button"
                disabled={aiBusy !== null}
                onClick={() => void askGeminiAnalysis('progress')}
                className={`${secondaryBtnCls} disabled:opacity-50`}
              >
                <Sparkles className="w-4 h-4" />
                {aiBusy === 'progress'
                  ? lang === 'uz'
                    ? 'Tahlil...'
                    : 'Analyzing...'
                  : lang === 'uz'
                  ? 'Gemini tahlil'
                  : 'Analyze with Gemini'}
              </button>
            </div>
            {aiInsightErr && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
                <span>{aiInsightErr}</span>
                <button type="button" onClick={() => void askGeminiAnalysis('progress')} className="font-semibold underline shrink-0 cursor-pointer">
                  {lang === 'uz' ? 'Qayta' : 'Retry'}
                </button>
              </div>
            )}
            {aiInsight && (
              <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-xs whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200">
                {aiInsight}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* 6 SKILL VIEWS */}
      {activeTab === 'speaking' && <SpeakingArena state={state} onUpdate={onUpdate} aiStatus={aiStatus} />}
      {activeTab === 'listening' && <ListeningMissions state={state} onUpdate={onUpdate} aiStatus={aiStatus} />}
      {activeTab === 'writing' && <WritingStudio state={state} onUpdate={onUpdate} aiStatus={aiStatus} />}
      {activeTab === 'reading' && <ReadingQuest state={state} onUpdate={onUpdate} aiStatus={aiStatus} />}
      {activeTab === 'vocabulary' && <VocabularyLab state={state} onUpdate={onUpdate} aiStatus={aiStatus} />}
      {activeTab === 'shadowing' && <ShadowingChallenge state={state} onUpdate={onUpdate} aiStatus={aiStatus} />}

      {/* STUDY PLANNER */}
      {activeTab === 'planner' && (
        <div className="space-y-4">
          <Card className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Maqsadli CEFR daraja' : 'Target CEFR level'}</label>
              <select
                className={inputCls}
                value={academy.targetLevel}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    englishAcademy: {...prev.englishAcademy, targetLevel: e.target.value as AcademyLevel},
                  }))
                }
              >
                {ACADEMY_LEVELS.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Imtihon sanasi' : 'Target exam date'}</label>
              <input
                type="date"
                className={inputCls}
                value={academy.targetExamDate}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    englishAcademy: {...prev.englishAcademy, targetExamDate: e.target.value},
                  }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kunlik vaqt (daqiqa)' : 'Daily study minutes'}</label>
              <input
                type="number"
                min={15}
                max={240}
                className={inputCls}
                value={academy.dailyStudyMin}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    englishAcademy: {
                      ...prev.englishAcademy,
                      dailyStudyMin: Math.max(15, Math.min(240, Number(e.target.value) || 45)),
                    },
                  }))
                }
              />
            </div>
          </Card>

          <Card className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {lang === 'uz' ? 'Muvozanatli haftalik jadval' : 'Balanced weekly schedule'}
              </p>
              <p className="text-slate-500 tabular-nums">
                {plan.daysUntilExam !== null
                  ? lang === 'uz'
                    ? `Imtihongacha: ${plan.daysUntilExam} kun`
                    : `${plan.daysUntilExam} days until exam`
                  : ''}
                {' · '}
                {lang === 'uz'
                  ? `Eng koʻp eʼtibor: ${SKILL_LABELS[plan.weakestSkill].uz}`
                  : `Priority skill: ${SKILL_LABELS[plan.weakestSkill].en}`}
              </p>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-[#262C36]">
              {plan.schedule.map((d) => (
                <div key={d.dayEn} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-900 dark:text-slate-100 w-24">
                    {lang === 'uz' ? d.dayUz : d.dayEn}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {d.focusSkills.map((fs, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setActiveTab(fs.skill)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300 tabular-nums cursor-pointer hover:bg-emerald-50 dark:hover:bg-emerald-500/15"
                      >
                        {SKILL_LABELS[fs.skill].en} · {fs.minutes}m
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'uz' ? 'Gemini shaxsiy reja' : 'Gemini personalized plan'}
                </h3>
                <p className="text-xs text-slate-500">
                  {lang === 'uz'
                    ? 'CEFR maqsadingiz, kunlik vaqtingiz va sust koʻnikmangiz asosida 7 kunlik tavsiya.'
                    : '7-day plan tailored to your CEFR target, daily time, and priority skill.'}
                </p>
              </div>
              <button
                type="button"
                disabled={aiBusy !== null}
                onClick={() => void askGeminiAnalysis('plan')}
                className={`${secondaryBtnCls} disabled:opacity-50`}
              >
                <Sparkles className="w-4 h-4" />
                {aiBusy === 'plan'
                  ? lang === 'uz'
                    ? 'Tuzilmoqda...'
                    : 'Building...'
                  : lang === 'uz'
                  ? 'Reja tuzish'
                  : 'Generate plan'}
              </button>
            </div>
            {aiPlanErr && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
                <span>{aiPlanErr}</span>
                <button type="button" onClick={() => void askGeminiAnalysis('plan')} className="font-semibold underline shrink-0 cursor-pointer">
                  {lang === 'uz' ? 'Qayta' : 'Retry'}
                </button>
              </div>
            )}
            {aiPlan && (
              <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-xs whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-200">
                {aiPlan}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* EXAM FORMAT GUIDE */}
      {activeTab === 'exam' && (
        <div className="space-y-4">
          <Card className="p-4 bg-amber-50/70 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
            {lang === 'uz' ? MULTILEVEL_EXAM_GUIDE.disclaimerUz : MULTILEVEL_EXAM_GUIDE.disclaimerEn}
          </Card>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {MULTILEVEL_EXAM_GUIDE.sections.map((sec) => (
              <Card key={sec.skill} className="p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{sec.skill}</h3>
                  <span className="text-xs font-medium text-slate-500 tabular-nums">{sec.time}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {lang === 'uz' ? sec.formatUz : sec.formatEn}
                </p>
              </Card>
            ))}
          </div>
          <Card className="p-4 space-y-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">CEFR Scale</h3>
            <div className="divide-y divide-slate-100 dark:divide-[#262C36]">
              {MULTILEVEL_EXAM_GUIDE.cefrScale.map((row) => (
                <div key={row.level} className="py-2 flex items-center gap-3 text-xs">
                  <span className="font-bold text-[#14532D] dark:text-emerald-400 w-8">{row.level}</span>
                  <span className="text-slate-700 dark:text-slate-300">{row.labelUz}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Placement Assessment Sheet */}
      <Sheet
        open={placementOpen}
        title={lang === 'uz' ? 'CEFR darajasini aniqlash (Placement)' : 'CEFR Placement Assessment'}
        onClose={() => setPlacementOpen(false)}
      >
        {placementResult ? (
          <div className="space-y-4 text-center py-4">
            <p className="text-xs text-slate-500">
              {lang === 'uz' ? 'Tavsiya etilgan boshlangʻich daraja:' : 'Recommended starting level:'}
            </p>
            <p className="text-5xl font-bold text-[#14532D] dark:text-emerald-400">{placementResult.level}</p>
            <p className="text-sm text-slate-700 dark:text-slate-300 tabular-nums">
              {placementResult.correct} / {placementResult.total} ({placementResult.pct}%)
            </p>
            <p className="text-xs text-slate-500">
              {lang === 'uz'
                ? 'Bu faqat oʻquv tavsiyasi — rasmiy imtihon natijasi emas.'
                : 'This is a learning recommendation only, not an official exam score.'}
            </p>
            <button type="button" onClick={() => setPlacementOpen(false)} className={`${primaryBtnCls} w-full`}>
              {lang === 'uz' ? 'Davom etish' : 'Start learning'}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {PLACEMENT_QUESTIONS.map((q, idx) => (
              <div key={q.id} className="space-y-2 pb-3 border-b border-slate-100 dark:border-[#262C36]">
                <p className="text-xs font-medium text-slate-900 dark:text-slate-100">
                  {idx + 1}. ({q.level}) {q.prompt}
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {q.options.map((opt, oi) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setPlacementAnswers((p) => ({...p, [q.id]: oi}))}
                      className={`p-2.5 rounded-xl text-left text-xs border cursor-pointer ${
                        placementAnswers[q.id] === oi
                          ? 'bg-[#14532D] border-[#14532D] text-white dark:bg-emerald-600'
                          : 'border-slate-200 dark:border-[#262C36] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <button type="button" onClick={finishPlacement} className={`${primaryBtnCls} w-full`}>
              {lang === 'uz' ? 'Natijani koʻrish' : 'Calculate recommended level'}
            </button>
          </div>
        )}
      </Sheet>
    </div>
  );
};
