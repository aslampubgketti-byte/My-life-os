import React, {useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookMarked,
  FolderPlus,
  Layers,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import {
  AppDataState,
  IlmCategory,
  IlmCourse,
  IlmDifficulty,
  IlmExercise,
  IlmExerciseType,
  IlmLesson,
} from '../../types';
import {
  getCategoryLabel,
  getDifficultyLabel,
  ILM_CATEGORIES,
  ILM_DIFFICULTIES,
  isSafeExternalUrl,
} from '../../lib/ilmUtils';
import {genId} from '../../lib/utils';
import {Card, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  defaultCategory?: IlmCategory;
  onOpenPlayer: (courseId: string) => void;
}

export const IlmCourseBuilder: React.FC<Props> = ({
  state,
  onUpdate,
  defaultCategory = 'general_knowledge',
  onOpenPlayer,
}) => {
  const lang = state.settings.language;
  const ilm = state.ilmAcademy;
  const userCourses = ilm.courses.filter((c) => c.isUserCreated);

  const [selectedId, setSelectedId] = useState<string>(userCourses[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [category, setCategory] = useState<IlmCategory>(defaultCategory);
  const [difficulty, setDifficulty] = useState<IlmDifficulty>('beginner');
  const [objectiveInput, setObjectiveInput] = useState('');
  const [status, setStatus] = useState<'draft' | 'published'>('draft');

  // Structure builders
  const [newModTitle, setNewModTitle] = useState('');
  const [unitTitles, setUnitTitles] = useState<Record<string, string>>({});
  const [lessonDrafts, setLessonDrafts] = useState<Record<string, {title: string; min: number; text: string; example: string; video: string}>>({});

  // Exercise builder
  const [exLessonId, setExLessonId] = useState('');
  const [exType, setExType] = useState<IlmExerciseType>('mcq');
  const [exPrompt, setExPrompt] = useState('');
  const [exOptions, setExOptions] = useState('');
  const [exAnswer, setExAnswer] = useState('');
  const [exExplain, setExExplain] = useState('');
  const [notice, setNotice] = useState('');

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 2500);
  };

  const activeCourse = userCourses.find((c) => c.id === selectedId) || userCourses[0] || null;

  const createCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const now = new Date().toISOString();
    const id = genId('ilmcourse');
    const course: IlmCourse = {
      id,
      title: title.trim(),
      description: desc.trim() || (lang === 'uz' ? 'Shaxsiy oʻquv dasturi.' : 'Personal study course.'),
      category,
      difficulty,
      objectives: objectiveInput
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      estimatedMin: 0,
      status,
      enrolled: true,
      bookmarked: false,
      isUserCreated: true,
      sourceNote: 'User-created local course',
      modules: [],
      resources: [],
      createdAt: now,
      updatedAt: now,
    };
    onUpdate((prev) => ({
      ...prev,
      ilmAcademy: {
        ...prev.ilmAcademy,
        courses: [course, ...prev.ilmAcademy.courses],
      },
    }));
    setSelectedId(id);
    setTitle('');
    setDesc('');
    setObjectiveInput('');
    flash(lang === 'uz' ? 'Kurs yaratildi!' : 'Course created!');
  };

  const mutateActive = (fn: (c: IlmCourse) => IlmCourse) => {
    if (!activeCourse) return;
    onUpdate((prev) => ({
      ...prev,
      ilmAcademy: {
        ...prev.ilmAcademy,
        courses: prev.ilmAcademy.courses.map((c) =>
          c.id === activeCourse.id ? {...fn(c), updatedAt: new Date().toISOString()} : c,
        ),
      },
    }));
  };

  const addModule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModTitle.trim()) return;
    mutateActive((c) => ({
      ...c,
      modules: [
        ...c.modules,
        {id: genId('ilmmod'), title: newModTitle.trim(), units: []},
      ],
    }));
    setNewModTitle('');
  };

  const addUnit = (modId: string) => {
    const val = (unitTitles[modId] ?? '').trim();
    if (!val) return;
    mutateActive((c) => ({
      ...c,
      modules: c.modules.map((m) =>
        m.id === modId ? {...m, units: [...m.units, {id: genId('ilmunit'), title: val, lessons: []}]} : m,
      ),
    }));
    setUnitTitles((p) => ({...p, [modId]: ''}));
  };

  const addLesson = (modId: string, unitId: string) => {
    const d = lessonDrafts[unitId];
    if (!d || !d.title.trim()) return;
    const min = Math.max(1, Number(d.min) || 15);
    const lesson: IlmLesson = {
      id: genId('ilmles'),
      title: d.title.trim(),
      estimatedMin: min,
      explanation: d.text.trim(),
      videoUrl: d.video && isSafeExternalUrl(d.video) ? d.video.trim() : undefined,
      examples: d.example.trim() ? [d.example.trim()] : [],
      resources: [],
      exerciseIds: [],
      order: Date.now(),
    };
    mutateActive((c) => ({
      ...c,
      estimatedMin: c.estimatedMin + min,
      modules: c.modules.map((m) =>
        m.id === modId
          ? {
              ...m,
              units: m.units.map((u) =>
                u.id === unitId ? {...u, lessons: [...u.lessons, lesson]} : u,
              ),
            }
          : m,
      ),
    }));
    setLessonDrafts((p) => ({...p, [unitId]: {title: '', min: 15, text: '', example: '', video: ''}}));
    flash(lang === 'uz' ? 'Dars qoʻshildi!' : 'Lesson added!');
  };

  const moveLesson = (modId: string, unitId: string, idx: number, dir: -1 | 1) => {
    mutateActive((c) => ({
      ...c,
      modules: c.modules.map((m) => {
        if (m.id !== modId) return m;
        return {
          ...m,
          units: m.units.map((u) => {
            if (u.id !== unitId) return u;
            const arr = [...u.lessons].sort((a, b) => a.order - b.order);
            const target = idx + dir;
            if (target < 0 || target >= arr.length) return u;
            [arr[idx], arr[target]] = [arr[target], arr[idx]];
            return {...u, lessons: arr.map((l, i) => ({...l, order: i}))};
          }),
        };
      }),
    }));
  };

  const deleteLesson = (modId: string, unitId: string, lessonId: string) => {
    mutateActive((c) => ({
      ...c,
      modules: c.modules.map((m) =>
        m.id === modId
          ? {
              ...m,
              units: m.units.map((u) =>
                u.id === unitId ? {...u, lessons: u.lessons.filter((l) => l.id !== lessonId)} : u,
              ),
            }
          : m,
      ),
    }));
  };

  const attachBookToLesson = (modId: string, unitId: string, lessonId: string, bookId: string) => {
    const book = state.books.find((b) => b.id === bookId);
    if (!book) return;
    mutateActive((c) => ({
      ...c,
      modules: c.modules.map((m) =>
        m.id === modId
          ? {
              ...m,
              units: m.units.map((u) =>
                u.id === unitId
                  ? {
                      ...u,
                      lessons: u.lessons.map((l) =>
                        l.id === lessonId
                          ? {
                              ...l,
                              resources: [
                                ...l.resources,
                                {
                                  id: genId('ilmres'),
                                  kind: 'book',
                                  title: book.title,
                                  refId: book.id,
                                  format: 'doc',
                                  permissionNote: 'Linked from MY LIFE OS Books',
                                  createdAt: new Date().toISOString(),
                                },
                              ],
                            }
                          : l,
                      ),
                    }
                  : u,
              ),
            }
          : m,
      ),
    }));
    flash(lang === 'uz' ? 'Kitob darsga ulandi!' : 'Book attached!');
  };

  const addExercise = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse || !exPrompt.trim()) return;
    const exId = genId('ilmex');
    const opts =
      exType === 'true_false'
        ? ['Toʻgʻri', 'Notoʻgʻri']
        : exOptions
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean);
    const exercise: IlmExercise = {
      id: exId,
      courseId: activeCourse.id,
      lessonId: exLessonId || undefined,
      topic: activeCourse.title,
      category: activeCourse.category,
      difficulty: activeCourse.difficulty,
      type: exType,
      prompt: exPrompt.trim(),
      options: opts.length > 0 ? opts : undefined,
      correctAnswer: exAnswer.trim(),
      explanation: exExplain.trim() || (lang === 'uz' ? 'Muallif izohi kiritilmagan.' : 'No explanation provided.'),
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({
      ...prev,
      ilmAcademy: {
        ...prev.ilmAcademy,
        exercises: [exercise, ...prev.ilmAcademy.exercises],
        courses: prev.ilmAcademy.courses.map((c) => {
          if (c.id !== activeCourse.id || !exLessonId) return c;
          return {
            ...c,
            modules: c.modules.map((m) => ({
              ...m,
              units: m.units.map((u) => ({
                ...u,
                lessons: u.lessons.map((l) =>
                  l.id === exLessonId ? {...l, exerciseIds: [...l.exerciseIds, exId]} : l,
                ),
              })),
            })),
          };
        }),
      },
    }));
    setExPrompt('');
    setExOptions('');
    setExAnswer('');
    setExExplain('');
    flash(lang === 'uz' ? 'Mashq qoʻshildi!' : 'Exercise added!');
  };

  const allLessonsFlat = activeCourse
    ? activeCourse.modules.flatMap((m) => m.units.flatMap((u) => u.lessons))
    : [];

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <FolderPlus className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          {lang === 'uz' ? 'Shaxsiy kurs tuzuvchi' : 'Personal Course Builder'}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {lang === 'uz'
            ? 'Tashqi xizmatlarsiz oʻzingizning kurs → modul → boʻlim → dars → mashq dasturingizni yarating.'
            : 'Build your own local Course → Module → Unit → Lesson → Exercise programs offline.'}
        </p>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {/* Create New Course Form */}
      <Card className="p-5">
        <form onSubmit={createCourse} className="space-y-3.5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Yangi kurs yaratish' : 'Create a New Course'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kurs nomi *' : 'Course title *'}</label>
              <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Masalan: Python asoslari" />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Fan / kategoriya' : 'Category'}</label>
              <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as IlmCategory)}>
                {ILM_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'uz' ? c.uz : c.en}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Daraja' : 'Difficulty'}</label>
              <select className={inputCls} value={difficulty} onChange={(e) => setDifficulty(e.target.value as IlmDifficulty)}>
                {ILM_DIFFICULTIES.map((d) => (
                  <option key={d.id} value={d.id}>
                    {lang === 'uz' ? d.uz : d.en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Holati' : 'Status'}</label>
              <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as 'draft' | 'published')}>
                <option value="draft">{lang === 'uz' ? 'Qoralama (Draft)' : 'Draft'}</option>
                <option value="published">{lang === 'uz' ? 'Nashr etilgan' : 'Published'}</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Tavsif' : 'Description'}</label>
            <textarea className={`${inputCls} min-h-[64px]`} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={lang === 'uz' ? 'Bu kursda nimalarni oʻrganasiz?' : 'What will you study in this course?'} />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Oʻquv maqsadlari (har qatorda bitta)' : 'Learning objectives (one per line)'}</label>
            <textarea className={`${inputCls} min-h-[60px]`} value={objectiveInput} onChange={(e) => setObjectiveInput(e.target.value)} />
          </div>
          <div className="flex justify-end">
            <button type="submit" className={primaryBtnCls}>
              <Plus className="w-4 h-4" />
              {lang === 'uz' ? 'Kursni saqlash' : 'Save course'}
            </button>
          </div>
        </form>
      </Card>

      {/* Edit Selected User Course */}
      {userCourses.length > 0 && activeCourse && (
        <Card className="p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <select
                value={activeCourse.id}
                onChange={(e) => setSelectedId(e.target.value)}
                className={`${inputCls} w-auto min-w-[200px]`}
              >
                {userCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.status})
                  </option>
                ))}
              </select>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {getCategoryLabel(activeCourse.category, lang)} · {getDifficultyLabel(activeCourse.difficulty, lang)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  mutateActive((c) => ({...c, status: c.status === 'draft' ? 'published' : 'draft'}))
                }
                className={secondaryBtnCls}
              >
                <Save className="w-4 h-4" />
                {activeCourse.status === 'draft'
                  ? lang === 'uz'
                    ? 'Nashr qilish'
                    : 'Publish'
                  : lang === 'uz'
                  ? 'Qoralamaga qaytarish'
                  : 'Move to draft'}
              </button>
              <button type="button" onClick={() => onOpenPlayer(activeCourse.id)} className={primaryBtnCls}>
                {lang === 'uz' ? 'Darslarni koʻrish' : 'Preview'}
              </button>
            </div>
          </div>

          {/* Add Module */}
          <form onSubmit={addModule} className="flex gap-2">
            <input
              type="text"
              value={newModTitle}
              onChange={(e) => setNewModTitle(e.target.value)}
              placeholder={lang === 'uz' ? 'Yangi modul nomi (masalan: 1-modul. Kirish)' : 'New module title'}
              className={`${inputCls} flex-1`}
            />
            <button type="submit" className={secondaryBtnCls}>
              <Plus className="w-4 h-4" />
              {lang === 'uz' ? 'Modul' : 'Module'}
            </button>
          </form>

          {/* Modules -> Units -> Lessons */}
          <div className="space-y-4">
            {activeCourse.modules.map((mod) => (
              <div key={mod.id} className="p-4 rounded-2xl border border-slate-200 dark:border-white/[0.09] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">{mod.title}</h4>
                  <button
                    type="button"
                    onClick={() =>
                      mutateActive((c) => ({...c, modules: c.modules.filter((m) => m.id !== mod.id)}))
                    }
                    aria-label={lang === 'uz' ? `${mod.title} modulini oʻchirish` : `Delete module ${mod.title}`}
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Add unit */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={unitTitles[mod.id] ?? ''}
                    onChange={(e) => setUnitTitles((p) => ({...p, [mod.id]: e.target.value}))}
                    placeholder={lang === 'uz' ? 'Yangi boʻlim (Unit) nomi' : 'New unit title'}
                    className={`${inputCls} flex-1 min-h-[38px] text-xs`}
                  />
                  <button type="button" onClick={() => addUnit(mod.id)} className={`${secondaryBtnCls} min-h-[38px] text-xs`}>
                    <Plus className="w-3.5 h-3.5" />
                    Unit
                  </button>
                </div>

                {mod.units.map((unit) => {
                  const ld = lessonDrafts[unit.id] ?? {title: '', min: 15, text: '', example: '', video: ''};
                  const sortedLessons = [...unit.lessons].sort((a, b) => a.order - b.order);
                  return (
                    <div key={unit.id} className="pl-3 border-l-2 border-emerald-500/40 space-y-2.5">
                      <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{unit.title}</p>
                      {sortedLessons.map((l, li) => (
                        <div key={l.id} className="p-2.5 rounded-xl glass-surface-subtle flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 dark:text-slate-100">{l.title}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                              ~{l.estimatedMin}m · {l.resources.length} {lang === 'uz' ? 'material' : 'res'} · {l.exerciseIds.length} {lang === 'uz' ? 'mashq' : 'ex'}
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            {state.books.length > 0 && (
                              <select
                                defaultValue=""
                                onChange={(e) => {
                                  if (e.target.value) attachBookToLesson(mod.id, unit.id, l.id, e.target.value);
                                  e.target.value = '';
                                }}
                                className="min-h-[30px] px-2 rounded-lg border border-slate-200 dark:border-white/[0.09] glass-surface text-xs"
                              >
                                <option value="">+ {lang === 'uz' ? 'Kitob' : 'Book'}</option>
                                {state.books.map((b) => (
                                  <option key={b.id} value={b.id}>
                                    {b.title}
                                  </option>
                                ))}
                              </select>
                            )}
                            <button type="button" onClick={() => moveLesson(mod.id, unit.id, li, -1)} className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer" title="Up">
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={() => moveLesson(mod.id, unit.id, li, 1)} className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer" title="Down">
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={() => deleteLesson(mod.id, unit.id, l.id)} aria-label={lang === 'uz' ? `${l.title} darsini oʻchirish` : `Delete lesson ${l.title}`} className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}

                      {/* Add Lesson to Unit */}
                      <div className="p-3 rounded-xl border border-dashed border-slate-300 dark:border-white/[0.09] space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={ld.title}
                            onChange={(e) => setLessonDrafts((p) => ({...p, [unit.id]: {...ld, title: e.target.value}}))}
                            placeholder={lang === 'uz' ? 'Dars nomi *' : 'Lesson title *'}
                            className={`${inputCls} min-h-[36px] text-xs sm:col-span-2`}
                          />
                          <input
                            type="number"
                            min={1}
                            value={ld.min}
                            onChange={(e) => setLessonDrafts((p) => ({...p, [unit.id]: {...ld, min: Number(e.target.value)}}))}
                            placeholder="daq"
                            className={`${inputCls} min-h-[36px] text-xs`}
                          />
                        </div>
                        <textarea
                          value={ld.text}
                          onChange={(e) => setLessonDrafts((p) => ({...p, [unit.id]: {...ld, text: e.target.value}}))}
                          placeholder={lang === 'uz' ? 'Yozma tushuntirish...' : 'Written explanation...'}
                          className={`${inputCls} min-h-[54px] text-xs`}
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={ld.example}
                            onChange={(e) => setLessonDrafts((p) => ({...p, [unit.id]: {...ld, example: e.target.value}}))}
                            placeholder={lang === 'uz' ? 'Misol (ixtiyoriy)' : 'Example (optional)'}
                            className={`${inputCls} min-h-[36px] text-xs`}
                          />
                          <input
                            type="url"
                            value={ld.video}
                            onChange={(e) => setLessonDrafts((p) => ({...p, [unit.id]: {...ld, video: e.target.value}}))}
                            placeholder="https://... (video/ixtiyoriy)"
                            className={`${inputCls} min-h-[36px] text-xs`}
                          />
                        </div>
                        <button type="button" onClick={() => addLesson(mod.id, unit.id)} className={`${secondaryBtnCls} min-h-[36px] text-xs`}>
                          <Plus className="w-3.5 h-3.5" />
                          {lang === 'uz' ? 'Dars qoʻshish' : 'Add lesson'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Add Exercise to Active Course */}
          <form onSubmit={addExercise} className="p-4 rounded-2xl glass-surface-subtle space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <BookMarked className="w-4 h-4" />
              {lang === 'uz' ? 'Kursga mashq / savol qoʻshish' : 'Add Exercise / Question'}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select className={`${inputCls} min-h-[38px] text-xs`} value={exType} onChange={(e) => setExType(e.target.value as IlmExerciseType)}>
                <option value="mcq">Multiple Choice (MCQ)</option>
                <option value="true_false">True / False</option>
                <option value="fill_blank">Fill in the Blank</option>
                <option value="short_answer">Short Answer</option>
                <option value="translation">Translation</option>
                <option value="flashcard">Flashcard</option>
                <option value="problem_solving">Problem Solving</option>
                <option value="reading">Reading Comprehension</option>
                <option value="listening">Listening Exercise</option>
                <option value="ordering">Ordering</option>
              </select>
              <select className={`${inputCls} min-h-[38px] text-xs`} value={exLessonId} onChange={(e) => setExLessonId(e.target.value)}>
                <option value="">{lang === 'uz' ? 'Umumiy kurs savoli' : 'Course-level question'}</option>
                {allLessonsFlat.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>
            </div>
            <input className={`${inputCls} min-h-[38px] text-xs`} value={exPrompt} onChange={(e) => setExPrompt(e.target.value)} placeholder={lang === 'uz' ? 'Savol matni *' : 'Question prompt *'} required />
            {exType === 'mcq' && (
              <textarea className={`${inputCls} min-h-[54px] text-xs`} value={exOptions} onChange={(e) => setExOptions(e.target.value)} placeholder={lang === 'uz' ? 'Variantlar (har qatorda bitta)' : 'Options (one per line)'} />
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input className={`${inputCls} min-h-[38px] text-xs`} value={exAnswer} onChange={(e) => setExAnswer(e.target.value)} placeholder={lang === 'uz' ? 'Toʻgʻri javob kaliti (majburiy)' : 'Correct answer key'} />
              <input className={`${inputCls} min-h-[38px] text-xs`} value={exExplain} onChange={(e) => setExExplain(e.target.value)} placeholder={lang === 'uz' ? 'Izoh / tushuntirish' : 'Explanation'} />
            </div>
            <button type="submit" className={`${primaryBtnCls} min-h-[38px] text-xs`}>
              <Plus className="w-3.5 h-3.5" />
              {lang === 'uz' ? 'Mashqni saqlash' : 'Save exercise'}
            </button>
          </form>
        </Card>
      )}
    </div>
  );
};
