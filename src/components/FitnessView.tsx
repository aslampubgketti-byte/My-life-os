import React, {useMemo, useState} from 'react';
import {
  BarChart3,
  BookOpen,
  Calendar,
  Droplets,
  Dumbbell,
  History,
  LayoutDashboard,
  Moon,
  Play,
  Settings2,
  Sparkles,
  Utensils,
} from 'lucide-react';
import {AppDataState, WorkoutPlan} from '../types';
import {formatDurationClock, getActiveElapsedSec, sessionProgressPct} from '../lib/fitnessUtils';
import {FitnessOverview, FitnessSectionId} from './fitness/FitnessOverview';
import {FitnessPlanner} from './fitness/FitnessPlanner';
import {FitnessLibrary} from './fitness/FitnessLibrary';
import {createSessionFromPlan, FitnessWorkoutMode} from './fitness/FitnessWorkoutMode';
import {FitnessHistory} from './fitness/FitnessHistory';
import {FitnessProgress} from './fitness/FitnessProgress';
import {FitnessNutrition} from './fitness/FitnessNutrition';
import {FitnessHydration} from './fitness/FitnessHydration';
import {FitnessRecovery} from './fitness/FitnessRecovery';
import {FitnessCoach} from './fitness/FitnessCoach';
import {FitnessSettings} from './fitness/FitnessSettings';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

const TABS: {
  id: FitnessSectionId;
  uz: string;
  en: string;
  icon: React.ComponentType<{className?: string}>;
}[] = [
  {id: 'overview', uz: 'Asosiy', en: 'Overview', icon: LayoutDashboard},
  {id: 'plan', uz: 'Reja', en: 'Plan', icon: Calendar},
  {id: 'workout', uz: 'Mashgʻulot', en: 'Workout', icon: Play},
  {id: 'library', uz: 'Kutubxona', en: 'Library', icon: BookOpen},
  {id: 'history', uz: 'Tarix', en: 'History', icon: History},
  {id: 'progress', uz: 'Oʻsish', en: 'Progress', icon: BarChart3},
  {id: 'nutrition', uz: 'Ovqatlanish', en: 'Nutrition', icon: Utensils},
  {id: 'hydration', uz: 'Suv', en: 'Hydration', icon: Droplets},
  {id: 'recovery', uz: 'Tiklanish', en: 'Recovery', icon: Moon},
  {id: 'coach', uz: 'AI Murabbiy', en: 'AI Coach', icon: Sparkles},
  {id: 'settings', uz: 'Sozlamalar', en: 'Settings', icon: Settings2},
];

export const FitnessView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const [tab, setTab] = useState<FitnessSectionId>('overview');

  const activeSession = state.fitness.activeSession;
  const activeMeta = useMemo(() => {
    if (!activeSession) return null;
    const prog = sessionProgressPct(activeSession);
    return {
      elapsed: formatDurationClock(getActiveElapsedSec(activeSession)),
      pct: prog.pct,
      done: prog.done,
      total: prog.total,
    };
  }, [activeSession]);

  const handleStartPlan = (plan?: WorkoutPlan) => {
    if (!state.fitness.activeSession) {
      const next = createSessionFromPlan(state, plan);
      onUpdate((prev) => ({
        ...prev,
        fitness: {...prev.fitness, activeSession: next},
      }));
    }
    setTab('workout');
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
            <Dumbbell className="w-3.5 h-3.5" />
            {lang === 'uz' ? 'Jismoniy tayyorgarlik va tiklanish' : 'Training & Recovery'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">
            {lang === 'uz' ? 'Fitness' : 'Fitness'}
          </h1>
        </div>
        {!activeSession && tab !== 'workout' && (
          <button
            type="button"
            onClick={() => handleStartPlan()}
            className="min-h-[42px] px-4 rounded-2xl glass-btn-primary text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors self-start sm:self-auto cursor-pointer"
          >
            <Play className="w-4 h-4" />
            {lang === 'uz' ? 'Mashgʻulotni boshlash' : 'Start workout'}
          </button>
        )}
      </div>

      {/* Scrollable Glass Section Navigation (11 Sections) */}
      <nav
        aria-label={lang === 'uz' ? 'Fitness boʻlimlari' : 'Fitness sections'}
        className="glass-surface rounded-2xl p-1.5 overflow-x-auto no-scrollbar"
      >
        <div className="flex items-center gap-1 min-w-max">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.06]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{lang === 'uz' ? item.uz : item.en}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Persistent Active Session Resume Strip */}
      {activeSession && activeMeta && tab !== 'workout' && (
        <button
          type="button"
          onClick={() => setTab('workout')}
          className="w-full fitness-hero-ambient rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:opacity-95 transition-opacity"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-200 truncate">
              {lang === 'uz' ? 'Jarayondagi mashgʻulot:' : 'Workout in progress:'} {activeSession.title}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
              {activeMeta.elapsed} · {activeMeta.done}/{activeMeta.total}{' '}
              {lang === 'uz' ? 'set' : 'sets'} ({activeMeta.pct}%)
            </p>
          </div>
          <span className="min-h-[34px] px-3 rounded-xl bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-500 text-white text-xs font-medium inline-flex items-center gap-1.5 shrink-0">
            <Play className="w-3.5 h-3.5" />
            {lang === 'uz' ? 'Davom' : 'Resume'}
          </span>
        </button>
      )}

      {/* Active Section */}
      {tab === 'overview' && (
        <FitnessOverview
          state={state}
          onUpdate={onUpdate}
          onNavigateTab={setTab}
          onStartPlan={handleStartPlan}
        />
      )}
      {tab === 'plan' && (
        <FitnessPlanner state={state} onUpdate={onUpdate} onStartPlan={handleStartPlan} />
      )}
      {tab === 'library' && <FitnessLibrary state={state} onUpdate={onUpdate} />}
      {tab === 'workout' && (
        <FitnessWorkoutMode
          state={state}
          onUpdate={onUpdate}
          onFinished={() => setTab('history')}
          onOpenPlan={() => setTab('plan')}
        />
      )}
      {tab === 'history' && <FitnessHistory state={state} onUpdate={onUpdate} />}
      {tab === 'progress' && <FitnessProgress state={state} onUpdate={onUpdate} />}
      {tab === 'nutrition' && <FitnessNutrition state={state} onUpdate={onUpdate} />}
      {tab === 'hydration' && (
        <FitnessHydration
          state={state}
          onUpdate={onUpdate}
          onOpenSettings={() => setTab('settings')}
        />
      )}
      {tab === 'recovery' && <FitnessRecovery state={state} onUpdate={onUpdate} />}
      {tab === 'coach' && <FitnessCoach state={state} onUpdate={onUpdate} />}
      {tab === 'settings' && <FitnessSettings state={state} onUpdate={onUpdate} />}
    </div>
  );
};
