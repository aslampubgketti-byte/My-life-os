import React, {useState} from 'react';
import {Droplets, Utensils} from 'lucide-react';
import {AppDataState} from '../types';
import {FitnessNutrition} from './fitness/FitnessNutrition';
import {FitnessHydration} from './fitness/FitnessHydration';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

export const NutritionView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const [sub, setSub] = useState<'meals' | 'water'>('meals');

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {lang === 'uz'
              ? 'Muvozanatli kundalik ovqatlanish va suv jurnali'
              : 'Balanced daily meals & hydration log'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-0.5">
            {lang === 'uz' ? 'Ovqatlanish va suv' : 'Nutrition & Hydration'}
          </h1>
        </div>
        <div className="glass-surface inline-flex p-1 rounded-2xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSub('meals')}
            className={`min-h-[38px] px-4 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              sub === 'meals'
                ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Utensils className="w-3.5 h-3.5" />
            {lang === 'uz' ? 'Ovqatlanish' : 'Meals'}
          </button>
          <button
            type="button"
            onClick={() => setSub('water')}
            className={`min-h-[38px] px-4 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              sub === 'water'
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Droplets className="w-3.5 h-3.5" />
            {lang === 'uz' ? 'Suv' : 'Hydration'}
          </button>
        </div>
      </div>

      {sub === 'meals' ? (
        <FitnessNutrition state={state} onUpdate={onUpdate} />
      ) : (
        <FitnessHydration state={state} onUpdate={onUpdate} />
      )}
    </div>
  );
};
