import React, {useState} from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  AppDataState,
  IlmDifficulty,
  IlmLearningPath,
  NavSection,
} from '../../types';
import {
  computeCourseProgress,
  getDifficultyLabel,
  ILM_DIFFICULTIES,
} from '../../lib/ilmUtils';
import {genId} from '../../lib/utils';
import {Card, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from '../ui';
import {IlmSectionId} from './IlmDashboard';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  onNavigateTab: (tab: IlmSectionId, courseId?: string) => void;
  onNavigateApp: (section: NavSection) => void;
}

export const IlmLearningPaths: React.FC<Props> = ({
  state,
  onUpdate,
  onNavigateTab,
  onNavigateApp,
}) => {
  const lang = state.settings.language;
  const ilm = state.ilmAcademy;

  const [sheetOpen, setSheetOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [startLvl, setStartLvl] = useState<IlmDifficulty>('beginner');
  const [targetLvl, setTargetLvl] = useState<IlmDifficulty>('intermediate');
  const [objectives, setObjectives] = useState('');
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [includeEng, setIncludeEng] = useState(false);
  const [includeAr, setIncludeAr] = useState(false);

  const toggleCourseSelect = (id: string) => {
    setSelectedCourseIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const savePath = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const now = new Date().toISOString();
    const linked: ('english' | 'arabic')[] = [];
    if (includeEng) linked.push('english');
    if (includeAr) linked.push('arabic');

    const objList = objectives
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const milestones = selectedCourseIds.map((cid) => {
      const c = ilm.courses.find((x) => x.id === cid);
      return {
        id: genId('ilmms'),
        title: c ? c.title : cid,
        courseId: cid,
      };
    });

    const newPath: IlmLearningPath = {
      id: genId('ilmpath'),
      title: title.trim(),
      description: desc.trim(),
      startLevel: startLvl,
      targetLevel: targetLvl,
      objectives: objList,
      orderedCourseIds: selectedCourseIds,
      linkedAcademies: linked,
      milestones,
      isCustom: true,
      createdAt: now,
      updatedAt: now,
    };

    onUpdate((prev) => ({
      ...prev,
      ilmAcademy: {
        ...prev.ilmAcademy,
        learningPaths: [newPath, ...prev.ilmAcademy.learningPaths],
      },
    }));

    setTitle('');
    setDesc('');
    setObjectives('');
    setSelectedCourseIds([]);
    setIncludeEng(false);
    setIncludeAr(false);
    setSheetOpen(false);
  };

  const deletePath = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      ilmAcademy: {
        ...prev.ilmAcademy,
        learningPaths: prev.ilmAcademy.learningPaths.filter((p) => p.id !== id),
      },
    }));
  };

  const computePathPct = (path: IlmLearningPath): number => {
    const courses = path.orderedCourseIds
      .map((id) => ilm.courses.find((c) => c.id === id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c) && !c!.linkedAcademy);
    if (courses.length === 0) return 0;
    const sum = courses.reduce(
      (acc, c) => acc + computeCourseProgress(c, ilm.completedLessonIds).pct,
      0,
    );
    return Math.round(sum / courses.length);
  };

  return (
    <div className="space-y-4">
      <Card className="p-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Compass className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            {lang === 'uz' ? 'Taʼlim yoʻnalishlari' : 'Learning Paths'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? 'Shaxsiy oʻquv yoʻnalishlaringiz va mavjud English / Arabic akademiyalariga jonli koʻpriklar.'
              : 'Custom structured paths and live bridges to your English and Arabic Academies.'}
          </p>
        </div>
        <button type="button" onClick={() => setSheetOpen(true)} className={primaryBtnCls}>
          <Plus className="w-4 h-4" />
          {lang === 'uz' ? 'Yoʻnalish yaratish' : 'Create path'}
        </button>
      </Card>

      {ilm.learningPaths.length === 0 ? (
        <Card>
          <EmptyState
            title={lang === 'uz' ? 'Hozircha yoʻnalishlar yoʻq' : 'No learning paths yet'}
            description={
              lang === 'uz'
                ? 'Bir nechta kurslarni bosqichma-bosqich birlashtirish uchun yangi yoʻnalish yarating.'
                : 'Create a learning path to organize ordered courses and milestones.'
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {ilm.learningPaths.map((p) => {
            const pct = computePathPct(p);
            const pathCourses = p.orderedCourseIds
              .map((id) => ilm.courses.find((c) => c.id === id))
              .filter((c): c is NonNullable<typeof c> => Boolean(c));
            return (
              <Card key={p.id} className="p-5 space-y-3 flex flex-col justify-between">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-sky-700 dark:text-sky-300">
                        {getDifficultyLabel(p.startLevel, lang)} → {getDifficultyLabel(p.targetLevel, lang)}
                      </p>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{p.title}</h3>
                    </div>
                    {p.isCustom && (
                      <button
                        type="button"
                        onClick={() => deletePath(p.id)}
                        className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 cursor-pointer"
                        aria-label="Delete path"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {p.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-400">{p.description}</p>
                  )}

                  {p.objectives.length > 0 && (
                    <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                      {p.objectives.map((o, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mt-0.5 shrink-0" />
                          <span>{o}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Progress for custom courses */}
                  {pathCourses.some((c) => !c.linkedAcademy) && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                        <span>{lang === 'uz' ? 'Kurslar progressi' : 'Course progress'}</span>
                        <span>{pct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-500"
                          style={{width: `${pct}%`}}
                        />
                      </div>
                    </div>
                  )}

                  {/* Ordered courses */}
                  {pathCourses.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {pathCourses.map((c, idx) => {
                        const cp = computeCourseProgress(c, ilm.completedLessonIds);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() =>
                              c.linkedAcademy === 'english'
                                ? onNavigateApp('englishAcademy')
                                : c.linkedAcademy === 'arabic'
                                ? onNavigateApp('arabicAcademy')
                                : onNavigateTab('player', c.id)
                            }
                            className="w-full text-left p-2.5 rounded-xl border border-slate-200 dark:border-white/[0.09] hover:bg-slate-50 dark:hover:bg-white/[0.03] flex items-center justify-between gap-2 text-xs cursor-pointer"
                          >
                            <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                              {idx + 1}. {c.title}
                            </span>
                            <span className="shrink-0 text-slate-500 tabular-nums flex items-center gap-1">
                              {c.linkedAcademy ? (
                                lang === 'uz' ? 'Akademiya' : 'Academy'
                              ) : (
                                `${cp.pct}%`
                              )}
                              <ArrowRight className="w-3.5 h-3.5" />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Live academy bridge badges */}
                {(p.linkedAcademies.includes('english') || p.linkedAcademies.includes('arabic')) && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-white/[0.09]">
                    {p.linkedAcademies.includes('english') && (
                      <button
                        type="button"
                        onClick={() => onNavigateApp('englishAcademy')}
                        className={`${secondaryBtnCls} min-h-[36px] text-xs`}
                      >
                        English: {state.englishAcademy.currentLevel} · {state.englishAcademy.xp} XP
                      </button>
                    )}
                    {p.linkedAcademies.includes('arabic') && (
                      <button
                        type="button"
                        onClick={() => onNavigateApp('arabicAcademy')}
                        className={`${secondaryBtnCls} min-h-[36px] text-xs`}
                      >
                        Arabic: {state.arabicAcademy.currentLevel} · {state.arabicAcademy.xp} XP
                      </button>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={lang === 'uz' ? 'Shaxsiy taʼlim yoʻnalishi' : 'New Learning Path'}
      >
        <form onSubmit={savePath} className="space-y-3">
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Nomi' : 'Title'}</label>
            <input required className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Tavsif' : 'Description'}</label>
            <textarea rows={2} className={inputCls} value={desc} onChange={(e) => setDesc(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Boshlangʻich daraja' : 'Start level'}</label>
              <select className={inputCls} value={startLvl} onChange={(e) => setStartLvl(e.target.value as IlmDifficulty)}>
                {ILM_DIFFICULTIES.map((d) => (
                  <option key={d.id} value={d.id}>
                    {lang === 'uz' ? d.uz : d.en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Maqsad daraja' : 'Target level'}</label>
              <select className={inputCls} value={targetLvl} onChange={(e) => setTargetLvl(e.target.value as IlmDifficulty)}>
                {ILM_DIFFICULTIES.map((d) => (
                  <option key={d.id} value={d.id}>
                    {lang === 'uz' ? d.uz : d.en}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Maqsadlar (har qatorda bittadan)' : 'Objectives (one per line)'}</label>
            <textarea rows={2} className={inputCls} value={objectives} onChange={(e) => setObjectives(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Kurslarni tanlang' : 'Select courses'}</label>
            <div className="space-y-1.5 max-h-40 overflow-y-auto p-2 rounded-xl border border-slate-200 dark:border-white/[0.09]">
              {ilm.courses
                .filter((c) => !c.linkedAcademy)
                .map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedCourseIds.includes(c.id)}
                      onChange={() => toggleCourseSelect(c.id)}
                    />
                    <span>{c.title}</span>
                  </label>
                ))}
              {ilm.courses.filter((c) => !c.linkedAcademy).length === 0 && (
                <p className="text-xs text-slate-500">
                  {lang === 'uz' ? 'Hali shaxsiy kurslar yoʻq.' : 'No custom courses yet.'}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-slate-700 dark:text-slate-300">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={includeEng} onChange={(e) => setIncludeEng(e.target.checked)} />
              <span>English Academy</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={includeAr} onChange={(e) => setIncludeAr(e.target.checked)} />
              <span>Arabic Academy</span>
            </label>
          </div>
          <button type="submit" className={`${primaryBtnCls} w-full`}>
            {lang === 'uz' ? 'Saqlash' : 'Save learning path'}
          </button>
        </form>
      </Sheet>
    </div>
  );
};
