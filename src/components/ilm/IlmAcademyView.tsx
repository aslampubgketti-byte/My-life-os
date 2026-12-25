import React, {useState} from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Brain,
  ClipboardCheck,
  Compass,
  FolderArchive,
  GraduationCap,
  Home,
  Layers,
  PenTool,
  Sparkles,
  Trophy,
  Wrench,
} from 'lucide-react';
import {AppDataState, IlmCategory, NavSection} from '../../types';
import {IlmDashboard, IlmSectionId} from './IlmDashboard';
import {IlmCatalog} from './IlmCatalog';
import {IlmCoursePlayer} from './IlmCoursePlayer';
import {IlmCourseBuilder} from './IlmCourseBuilder';
import {IlmExerciseEngine} from './IlmExerciseEngine';
import {IlmExamCenter} from './IlmExamCenter';
import {IlmLearningPaths} from './IlmLearningPaths';
import {IlmGamification} from './IlmGamification';
import {IlmSRS} from './IlmSRS';
import {IlmAnalytics} from './IlmAnalytics';
import {IlmResources} from './IlmResources';
import {IlmReminders} from './IlmReminders';
import {IlmAITeacher} from './IlmAITeacher';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  onNavigateApp: (section: NavSection) => void;
}

const TABS: {
  id: IlmSectionId;
  uz: string;
  en: string;
  icon: React.ComponentType<{className?: string}>;
}[] = [
  {id: 'dashboard', uz: 'Asosiy', en: 'Dashboard', icon: Home},
  {id: 'catalog', uz: 'Katalog', en: 'Catalog', icon: BookOpen},
  {id: 'player', uz: 'Dars', en: 'Player', icon: GraduationCap},
  {id: 'builder', uz: 'Konstruktor', en: 'Builder', icon: Wrench},
  {id: 'exercises', uz: 'Mashqlar', en: 'Exercises', icon: PenTool},
  {id: 'exams', uz: 'Imtihonlar', en: 'Exams', icon: ClipboardCheck},
  {id: 'paths', uz: 'Yoʻnalishlar', en: 'Paths', icon: Compass},
  {id: 'gamification', uz: 'Yutuqlar', en: 'Rewards', icon: Trophy},
  {id: 'srs', uz: 'Takrorlash', en: 'SRS', icon: Brain},
  {id: 'analytics', uz: 'Tahlil', en: 'Analytics', icon: BarChart3},
  {id: 'resources', uz: 'Kutubxona', en: 'Resources', icon: FolderArchive},
  {id: 'reminders', uz: 'Eslatmalar', en: 'Reminders', icon: Bell},
  {id: 'ai', uz: 'AI Ustoz', en: 'AI Teacher', icon: Sparkles},
];

export const IlmAcademyView: React.FC<Props> = ({state, onUpdate, onNavigateApp}) => {
  const lang = state.settings.language;
  const [activeTab, setActiveTab] = useState<IlmSectionId>('dashboard');
  const [activeCourseId, setActiveCourseId] = useState<string | undefined>(
    state.ilmAcademy.lastCourseId,
  );
  const [activeLessonId, setActiveLessonId] = useState<string | undefined>(
    state.ilmAcademy.lastLessonId,
  );
  const [builderCategory, setBuilderCategory] = useState<IlmCategory>('general_knowledge');

  const handleNavigateTab = (tab: IlmSectionId, courseId?: string, lessonId?: string) => {
    if (courseId) setActiveCourseId(courseId);
    if (lessonId) setActiveLessonId(lessonId);
    setActiveTab(tab);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" />
            {lang === 'uz'
              ? 'Koʻp fanli taʼlim · Shaxsiy kurslar · Interaktiv mashqlar · Oflayn'
              : 'Multi-subject learning · Personal courses · Interactive practice · Offline'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
            {lang === 'uz' ? 'ILM Akademiyasi' : 'ILM Academy'}
          </h1>
        </div>
      </div>

      {/* Scrollable Single-Line Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer transition-colors ${
                active
                  ? 'bg-sky-700 text-white dark:bg-sky-500 dark:text-slate-950 shadow-sm'
                  : 'glass-card text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'uz' ? t.uz : t.en}</span>
            </button>
          );
        })}
      </div>

      {/* Active Tab Content */}
      {activeTab === 'dashboard' && (
        <IlmDashboard
          state={state}
          onNavigateTab={handleNavigateTab}
          onNavigateApp={onNavigateApp}
        />
      )}
      {activeTab === 'catalog' && (
        <IlmCatalog
          state={state}
          onUpdate={onUpdate}
          onNavigateTab={handleNavigateTab}
          onNavigateApp={onNavigateApp}
          onCreateWithCategory={(cat) => {
            setBuilderCategory(cat);
            setActiveTab('builder');
          }}
        />
      )}
      {activeTab === 'player' && (
        <IlmCoursePlayer
          state={state}
          onUpdate={onUpdate}
          selectedCourseId={activeCourseId}
          selectedLessonId={activeLessonId}
          onSelectCourse={(cid, lid) => {
            setActiveCourseId(cid);
            if (lid) setActiveLessonId(lid);
          }}
          onNavigateTab={(tab) => setActiveTab(tab)}
          onNavigateApp={onNavigateApp}
        />
      )}
      {activeTab === 'builder' && (
        <IlmCourseBuilder
          state={state}
          onUpdate={onUpdate}
          defaultCategory={builderCategory}
          onOpenPlayer={(cid) => handleNavigateTab('player', cid)}
        />
      )}
      {activeTab === 'exercises' && (
        <IlmExerciseEngine state={state} onUpdate={onUpdate} />
      )}
      {activeTab === 'exams' && (
        <IlmExamCenter state={state} onUpdate={onUpdate} />
      )}
      {activeTab === 'paths' && (
        <IlmLearningPaths
          state={state}
          onUpdate={onUpdate}
          onNavigateTab={handleNavigateTab}
          onNavigateApp={onNavigateApp}
        />
      )}
      {activeTab === 'gamification' && (
        <IlmGamification state={state} onUpdate={onUpdate} />
      )}
      {activeTab === 'srs' && <IlmSRS state={state} onUpdate={onUpdate} />}
      {activeTab === 'analytics' && <IlmAnalytics state={state} />}
      {activeTab === 'resources' && (
        <IlmResources
          state={state}
          onUpdate={onUpdate}
          onNavigateApp={onNavigateApp}
        />
      )}
      {activeTab === 'reminders' && (
        <IlmReminders
          state={state}
          onUpdate={onUpdate}
          onNavigateApp={onNavigateApp}
        />
      )}
      {activeTab === 'ai' && (
        <IlmAITeacher state={state} onUpdate={onUpdate} />
      )}
    </div>
  );
};
