import React, {useState} from 'react';
import {Calendar, Check, Clock, Target} from 'lucide-react';
import {AppDataState, ArabicLevel, ArabicSkill} from '../../types';
import {ARABIC_LEVELS, ARABIC_LEVEL_META} from '../../data/arabicAcademyData';
import {estimateRoadmapNote} from '../../lib/arabicUtils';
import {Card, inputCls, labelCls, primaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

const ALL_SKILLS: {id: ArabicSkill; uz: string; en: string}[] = [
  {id: 'alphabet', uz: 'Alifbo va harakat', en: 'Alphabet'},
  {id: 'vocabulary', uz: 'Lugʻat', en: 'Vocabulary'},
  {id: 'grammar', uz: 'Grammatika', en: 'Grammar'},
  {id: 'reading', uz: 'Oʻqish', en: 'Reading'},
  {id: 'listening', uz: 'Tinglash', en: 'Listening'},
  {id: 'speaking', uz: 'Gapirish', en: 'Speaking'},
  {id: 'writing', uz: 'Yozish', en: 'Writing'},
];

const DAYS: {d: number; uz: string; en: string}[] = [
  {d: 1, uz: 'Du', en: 'Mon'},
  {d: 2, uz: 'Se', en: 'Tue'},
  {d: 3, uz: 'Ch', en: 'Wed'},
  {d: 4, uz: 'Pa', en: 'Thu'},
  {d: 5, uz: 'Ju', en: 'Fri'},
  {d: 6, uz: 'Sh', en: 'Sat'},
  {d: 0, uz: 'Ya', en: 'Sun'},
];

export const ArabicPlan: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const ar = state.arabicAcademy;
  const [targetLevel, setTargetLevel] = useState<ArabicLevel>(ar.plan.targetLevel);
  const [dailyStudyMin, setDailyStudyMin] = useState<number>(ar.plan.dailyStudyMin);
  const [priorities, setPriorities] = useState<ArabicSkill[]>(ar.plan.priorities);
  const [studyDays, setStudyDays] = useState<number[]>(ar.plan.studyDays);
  const [preferredTime, setPreferredTime] = useState<string>(ar.plan.preferredTime);
  const [saved, setSaved] = useState(false);

  const togglePriority = (sk: ArabicSkill) => {
    setPriorities((prev) =>
      prev.includes(sk) ? prev.filter((x) => x !== sk) : [...prev, sk],
    );
  };

  const toggleDay = (d: number) => {
    setStudyDays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d],
    );
  };

  const savePlan = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdate((prev) => ({
      ...prev,
      arabicAcademy: {
        ...prev.arabicAcademy,
        plan: {
          targetLevel,
          dailyStudyMin: Math.max(5, Math.min(240, dailyStudyMin)),
          priorities: priorities.length > 0 ? priorities : ['vocabulary', 'reading'],
          studyDays: studyDays.length > 0 ? studyDays : [1, 2, 3, 4, 5],
          preferredTime: preferredTime || '08:00',
        },
      },
    }));
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  const roadmapNote = estimateRoadmapNote(ar.currentLevel, targetLevel, dailyStudyMin, lang);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <Target className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          {lang === 'uz' ? 'Shaxsiy oʻrganish rejasi' : 'Personal Learning Plan'}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {lang === 'uz'
            ? 'Haqiqiy va barqaror Fusha (MSA) yoʻl xaritasi — C1/C2 qatʼiy muddat bilan kafolatlanmaydi.'
            : 'Realistic MSA roadmap — C1/C2 mastery is never promised on a fixed timeline.'}
        </p>
      </div>

      <Card className="p-5">
        <form onSubmit={savePlan} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>
                {lang === 'uz' ? 'Maqsadli daraja' : 'Target level'}
              </label>
              <select
                value={targetLevel}
                onChange={(e) => setTargetLevel(e.target.value as ArabicLevel)}
                className={inputCls}
              >
                {ARABIC_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lang === 'uz' ? ARABIC_LEVEL_META[lvl].labelUz : ARABIC_LEVEL_META[lvl].labelEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>
                {lang === 'uz' ? 'Kunlik maqsad (daqiqa)' : 'Daily target (minutes)'}
              </label>
              <input
                type="number"
                min={5}
                max={240}
                value={dailyStudyMin}
                onChange={(e) => setDailyStudyMin(Number(e.target.value) || 15)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {lang === 'uz' ? 'Qulay vaqt' : 'Preferred time'}
                </span>
              </label>
              <input
                type="time"
                value={preferredTime}
                onChange={(e) => setPreferredTime(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div className="space-y-2">
            <p className={labelCls}>{lang === 'uz' ? 'Ustuvor koʻnikmalar' : 'Priority skills'}</p>
            <div className="flex flex-wrap gap-2">
              {ALL_SKILLS.map((sk) => {
                const active = priorities.includes(sk.id);
                return (
                  <button
                    key={sk.id}
                    type="button"
                    onClick={() => togglePriority(sk.id)}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-medium border cursor-pointer ${
                      active
                        ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                        : 'border-slate-200 dark:border-white/[0.09] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {lang === 'uz' ? sk.uz : sk.en}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <p className={`${labelCls} inline-flex items-center gap-1`}>
              <Calendar className="w-3.5 h-3.5" />
              {lang === 'uz' ? 'Haftalik dars kunlari' : 'Study days'}
            </p>
            <div className="grid grid-cols-7 gap-1.5">
              {DAYS.map((day) => {
                const active = studyDays.includes(day.d);
                return (
                  <button
                    key={day.d}
                    type="button"
                    onClick={() => toggleDay(day.d)}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold border cursor-pointer ${
                      active
                        ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                        : 'border-slate-200 dark:border-white/[0.09] text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {lang === 'uz' ? day.uz : day.en}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              {lang === 'uz'
                ? `Yoʻl xaritasi (${ar.currentLevel} → ${targetLevel})`
                : `Realistic Roadmap (${ar.currentLevel} → ${targetLevel})`}
            </p>
            <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200">{roadmapNote}</p>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
              {saved && (
                <>
                  <Check className="w-4 h-4" />
                  {lang === 'uz' ? 'Reja saqlandi!' : 'Plan saved!'}
                </>
              )}
            </span>
            <button type="submit" className={primaryBtnCls}>
              {lang === 'uz' ? 'Rejani saqlash' : 'Save plan'}
            </button>
          </div>
        </form>
      </Card>

      {/* CEFR Level Reference Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {ARABIC_LEVELS.map((lvl) => {
          const meta = ARABIC_LEVEL_META[lvl];
          const isCurrent = lvl === ar.currentLevel;
          return (
            <Card
              key={lvl}
              className={`p-4 space-y-1 ${
                isCurrent ? 'ring-1 ring-[var(--lg-accent)] dark:ring-emerald-500' : ''
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900 dark:text-slate-100">
                  {lang === 'uz' ? meta.labelUz : meta.labelEn}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">{meta.approxHours}</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {lang === 'uz' ? meta.focusUz : meta.focusEn}
              </p>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
