import React, {useState} from 'react';
import {
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  Headphones,
  Languages,
  LayoutDashboard,
  ListChecks,
  Mic,
  PenTool,
  Sparkles,
  Target,
  Type,
} from 'lucide-react';
import {AppDataState} from '../../types';
import {ArabicDashboard, ArabicSectionId} from './ArabicDashboard';
import {ArabicAlphabet} from './ArabicAlphabet';
import {ArabicVocabulary} from './ArabicVocabulary';
import {ArabicGrammar} from './ArabicGrammar';
import {ArabicReading} from './ArabicReading';
import {ArabicListening} from './ArabicListening';
import {ArabicSpeaking} from './ArabicSpeaking';
import {ArabicWriting} from './ArabicWriting';
import {ArabicExercises} from './ArabicExercises';
import {ArabicTests} from './ArabicTests';
import {ArabicPlan} from './ArabicPlan';
import {ArabicAITeacher} from './ArabicAITeacher';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  initialTab?: ArabicSectionId;
}

const TABS: {
  id: ArabicSectionId;
  uz: string;
  en: string;
  icon: React.ComponentType<{className?: string}>;
}[] = [
  {id: 'dashboard', uz: 'Bosh sahifa', en: 'Dashboard', icon: LayoutDashboard},
  {id: 'alphabet', uz: 'Alifbo', en: 'Alphabet', icon: Type},
  {id: 'vocab', uz: 'Lugʻat', en: 'Vocabulary', icon: Languages},
  {id: 'grammar', uz: 'Grammatika', en: 'Grammar', icon: GraduationCap},
  {id: 'reading', uz: 'Oʻqish', en: 'Reading', icon: BookOpen},
  {id: 'listening', uz: 'Tinglash', en: 'Listening', icon: Headphones},
  {id: 'speaking', uz: 'Gapirish', en: 'Speaking', icon: Mic},
  {id: 'writing', uz: 'Yozish', en: 'Writing', icon: PenTool},
  {id: 'exercises', uz: 'Mashqlar', en: 'Exercises', icon: ListChecks},
  {id: 'tests', uz: 'Testlar', en: 'Tests', icon: ClipboardCheck},
  {id: 'plan', uz: 'Reja', en: 'Plan', icon: Target},
  {id: 'ai', uz: 'AI Ustoz', en: 'AI Teacher', icon: Sparkles},
];

export const ArabicAcademyView: React.FC<Props> = ({
  state,
  onUpdate,
  initialTab = 'dashboard',
}) => {
  const lang = state.settings.language;
  const [tab, setTab] = useState<ArabicSectionId>(initialTab);

  return (
    <div className="space-y-4">
      {/* Liquid Glass Scrollable Sub-Nav */}
      <div className="sticky top-[52px] lg:top-0 z-20 -mx-1 px-1 py-2 bg-[#f6f7f8]/85 dark:bg-[#0B0D10]/85 backdrop-blur-xl">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`min-h-[38px] px-3.5 rounded-xl flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)] shadow-sm'
                    : 'bg-white/80 dark:bg-[#11151B]/85/80 border border-slate-200/80 dark:border-white/[0.09] text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-[#1c222b]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'uz' ? t.uz : t.en}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section Content */}
      {tab === 'dashboard' && <ArabicDashboard state={state} onNavigate={setTab} />}
      {tab === 'alphabet' && <ArabicAlphabet state={state} onUpdate={onUpdate} />}
      {tab === 'vocab' && <ArabicVocabulary state={state} onUpdate={onUpdate} />}
      {tab === 'grammar' && <ArabicGrammar state={state} onUpdate={onUpdate} />}
      {tab === 'reading' && <ArabicReading state={state} onUpdate={onUpdate} />}
      {tab === 'listening' && <ArabicListening state={state} onUpdate={onUpdate} />}
      {tab === 'speaking' && <ArabicSpeaking state={state} onUpdate={onUpdate} />}
      {tab === 'writing' && <ArabicWriting state={state} onUpdate={onUpdate} />}
      {tab === 'exercises' && <ArabicExercises state={state} onUpdate={onUpdate} />}
      {tab === 'tests' && <ArabicTests state={state} onUpdate={onUpdate} />}
      {tab === 'plan' && <ArabicPlan state={state} onUpdate={onUpdate} />}
      {tab === 'ai' && <ArabicAITeacher state={state} onUpdate={onUpdate} />}
    </div>
  );
};
