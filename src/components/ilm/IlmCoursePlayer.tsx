import React, {useMemo, useState} from 'react';
import {
  BookMarked,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  FileText,
  Headphones,
  Image as ImageIcon,
  NotebookPen,
  PlayCircle,
  Plus,
  Trash2,
} from 'lucide-react';
import {AppDataState, NavSection} from '../../types';
import {
  computeCourseProgress,
  getCourseLessons,
  isSafeExternalUrl,
  recordIlmStudy,
  validateIlmExerciseAnswer,
} from '../../lib/ilmUtils';
import {genId, todayISO} from '../../lib/utils';
import {Card, EmptyState, inputCls, primaryBtnCls, secondaryBtnCls} from '../ui';
import {IlmSectionId} from './IlmDashboard';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  selectedCourseId?: string;
  selectedLessonId?: string;
  onSelectCourse: (courseId: string, lessonId?: string) => void;
  onNavigateTab: (tab: IlmSectionId) => void;
  onNavigateApp: (section: NavSection) => void;
}

export const IlmCoursePlayer: React.FC<Props> = ({
  state,
  onUpdate,
  selectedCourseId,
  selectedLessonId,
  onSelectCourse,
  onNavigateTab,
  onNavigateApp,
}) => {
  const lang = state.settings.language;
  const ilm = state.ilmAcademy;
  const today = todayISO();

  const playableCourses = useMemo(
    () => ilm.courses.filter((c) => !c.linkedAcademy),
    [ilm.courses],
  );

  const course =
    playableCourses.find((c) => c.id === selectedCourseId) ||
    playableCourses.find((c) => c.id === ilm.lastCourseId) ||
    playableCourses[0] ||
    null;

  const allLessons = useMemo(() => (course ? getCourseLessons(course) : []), [course]);
  const lesson =
    allLessons.find((l) => l.id === selectedLessonId) ||
    (course?.lastLessonId ? allLessons.find((l) => l.id === course.lastLessonId) : undefined) ||
    allLessons[0] ||
    null;

  const [noteText, setNoteText] = useState('');
  const [exAnswers, setExAnswers] = useState<Record<string, string>>({});
  const [exFeedback, setExFeedback] = useState<Record<string, {ok: boolean; msg: string}>>({});

  if (!course) {
    return (
      <Card>
        <EmptyState
          title={lang === 'uz' ? 'Hali shaxsiy kurs mavjud emas' : 'No custom course available yet'}
          description={
            lang === 'uz'
              ? 'Shaxsiy kurs yaratib, modullar, boʻlimlar, darslar va mashqlarni qoʻshing.'
              : 'Create a personal course to organize modules, units, lessons, and exercises.'
          }
          action={
            <button type="button" onClick={() => onNavigateTab('builder')} className={primaryBtnCls}>
              <Plus className="w-4 h-4" />
              {lang === 'uz' ? 'Kurs yaratish' : 'Open Course Builder'}
            </button>
          }
        />
      </Card>
    );
  }

  const prog = computeCourseProgress(course, ilm.completedLessonIds);
  const completedSet = new Set(ilm.completedLessonIds);
  const isLessonDone = lesson ? completedSet.has(lesson.id) : false;

  const lessonExercises = lesson
    ? ilm.exercises.filter((e) => e.lessonId === lesson.id || lesson.exerciseIds.includes(e.id))
    : [];

  const lessonNotes = lesson
    ? ilm.lessonNotes.filter((n) => n.courseId === course.id && n.lessonId === lesson.id)
    : [];

  const selectLesson = (lessonId: string) => {
    onSelectCourse(course.id, lessonId);
    onUpdate((prev) => ({
      ...prev,
      ilmAcademy: {
        ...prev.ilmAcademy,
        lastCourseId: course.id,
        lastLessonId: lessonId,
        courses: prev.ilmAcademy.courses.map((c) =>
          c.id === course.id ? {...c, lastLessonId: lessonId} : c,
        ),
      },
    }));
  };

  const markComplete = () => {
    if (!lesson) return;
    onUpdate((prev) => {
      const already = prev.ilmAcademy.completedLessonIds.includes(lesson.id);
      const nextBase: AppDataState = {
        ...prev,
        ilmAcademy: {
          ...prev.ilmAcademy,
          lastCourseId: course.id,
          lastLessonId: lesson.id,
          completedLessonIds: already
            ? prev.ilmAcademy.completedLessonIds
            : [...prev.ilmAcademy.completedLessonIds, lesson.id],
          courses: prev.ilmAcademy.courses.map((c) =>
            c.id === course.id ? {...c, lastLessonId: lesson.id, updatedAt: new Date().toISOString()} : c,
          ),
        },
      };
      return recordIlmStudy(nextBase, {
        minutes: Math.max(5, lesson.estimatedMin || 15),
        xp: already ? 10 : 30,
        category: course.category,
        lessonsDelta: already ? 0 : 1,
      });
    });
  };

  const addLessonNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lesson || !noteText.trim()) return;
    const now = new Date().toISOString();
    onUpdate((prev) => ({
      ...prev,
      ilmAcademy: {
        ...prev.ilmAcademy,
        lessonNotes: [
          {
            id: genId('ilmnote'),
            courseId: course.id,
            lessonId: lesson.id,
            title: lesson.title,
            content: noteText.trim(),
            createdAt: now,
            updatedAt: now,
          },
          ...prev.ilmAcademy.lessonNotes,
        ],
      },
    }));
    setNoteText('');
  };

  const checkInlineExercise = (exId: string) => {
    const ex = lessonExercises.find((x) => x.id === exId);
    if (!ex) return;
    const userAns = exAnswers[exId] ?? '';
    const check = validateIlmExerciseAnswer(ex, userAns);
    if (!check.validatable) {
      setExFeedback((p) => ({
        ...p,
        [exId]: {ok: false, msg: check.reason || (lang === 'uz' ? 'Kalit yoʻq.' : 'No answer key.')},
      }));
      return;
    }
    setExFeedback((p) => ({
      ...p,
      [exId]: {
        ok: check.correct,
        msg: check.correct
          ? lang === 'uz'
            ? `Toʻgʻri! ${ex.explanation}`
            : `Correct! ${ex.explanation}`
          : lang === 'uz'
          ? `Xato. Toʻgʻri javob: ${ex.correctAnswer}. ${ex.explanation}`
          : `Incorrect. Answer: ${ex.correctAnswer}. ${ex.explanation}`,
      },
    }));
    onUpdate((prev) =>
      recordIlmStudy(
        {
          ...prev,
          ilmAcademy: {
            ...prev.ilmAcademy,
            exerciseAttempts: [
              ...prev.ilmAcademy.exerciseAttempts,
              {
                id: genId('ilmatt'),
                exerciseId: ex.id,
                courseId: course.id,
                lessonId: lesson?.id,
                topic: ex.topic,
                category: ex.category,
                difficulty: ex.difficulty,
                type: ex.type,
                userAnswer: userAns,
                correct: check.correct,
                date: today,
                createdAt: new Date().toISOString(),
              },
            ],
          },
        },
        {minutes: 2, xp: check.correct ? 10 : 3, category: ex.category, exercisesDelta: 1},
      ),
    );
  };

  const currentIdx = lesson ? allLessons.findIndex((l) => l.id === lesson.id) : -1;
  const nextLesson = currentIdx >= 0 && currentIdx + 1 < allLessons.length ? allLessons[currentIdx + 1] : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={course.id}
            onChange={(e) => onSelectCourse(e.target.value)}
            className={`${inputCls} w-auto min-w-[200px]`}
          >
            {playableCourses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {prog.completed}/{prog.total} ({prog.pct}%)
          </span>
        </div>
        <button type="button" onClick={() => onNavigateTab('builder')} className={secondaryBtnCls}>
          {lang === 'uz' ? 'Kursni tahrirlash' : 'Edit in Builder'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Structure Tree: Modules -> Units -> Lessons */}
        <Card className="p-4 space-y-3 h-fit">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{course.title}</h3>
          <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
            <div className="h-full rounded-full bg-[var(--lg-accent)]" style={{width: `${prog.pct}%`}} />
          </div>
          {course.modules.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'uz'
                ? 'Hali modul qoʻshilmagan. Kurs tuzuvchidan modul va dars qoʻshing.'
                : 'No modules yet. Add modules and lessons in Course Builder.'}
            </p>
          ) : (
            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
              {course.modules.map((mod) => (
                <div key={mod.id} className="space-y-1.5">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{mod.title}</p>
                  {mod.units.map((unit) => (
                    <div key={unit.id} className="pl-2.5 border-l border-slate-200 dark:border-white/[0.09] space-y-1">
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{unit.title}</p>
                      {[...unit.lessons]
                        .sort((a, b) => a.order - b.order)
                        .map((l) => {
                          const active = lesson?.id === l.id;
                          const done = completedSet.has(l.id);
                          return (
                            <button
                              key={l.id}
                              type="button"
                              onClick={() => selectLesson(l.id)}
                              className={`w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center justify-between gap-2 cursor-pointer ${
                                active
                                  ? 'bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 font-semibold'
                                  : 'hover:bg-slate-50 dark:hover:bg-white/[0.04] text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              <span className="flex items-center gap-1.5 min-w-0">
                                <CheckCircle2
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    done ? 'text-emerald-500' : 'text-slate-300 dark:text-slate-600'
                                  }`}
                                />
                                <span className="truncate">{l.title}</span>
                              </span>
                              <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                                {l.estimatedMin}m
                              </span>
                            </button>
                          );
                        })}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Active Lesson Content */}
        <Card className="p-5 space-y-5 lg:col-span-2">
          {!lesson ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              {lang === 'uz'
                ? 'Bu kursda hali darslar yoʻq. Kurs tuzuvchi orqali dars qoʻshing.'
                : 'No lessons in this course yet. Add one in Course Builder.'}
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                    {lang === 'uz' ? 'Oflayn tayyor dars' : 'Offline-ready lesson'} · ~{lesson.estimatedMin}{' '}
                    {lang === 'uz' ? 'daq' : 'min'}
                  </p>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">{lesson.title}</h2>
                </div>
                <button type="button" onClick={markComplete} className={primaryBtnCls}>
                  <CheckCircle2 className="w-4 h-4" />
                  {isLessonDone
                    ? lang === 'uz'
                      ? 'Takrorladim (+10 XP)'
                      : 'Reviewed (+10 XP)'
                    : lang === 'uz'
                    ? 'Darsni tugatdim (+30 XP)'
                    : 'Mark complete (+30 XP)'}
                </button>
              </div>

              {/* Written explanation */}
              {lesson.explanation ? (
                <div className="p-4 rounded-2xl glass-surface-subtle text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                  {lesson.explanation}
                </div>
              ) : (
                <p className="text-xs italic text-slate-400">
                  {lang === 'uz' ? 'Yozma tushuntirish hali kiritilmagan.' : 'No written explanation added yet.'}
                </p>
              )}

              {/* Media links (safe https only) */}
              {(isSafeExternalUrl(lesson.videoUrl) ||
                isSafeExternalUrl(lesson.audioUrl) ||
                isSafeExternalUrl(lesson.illustrationUrl)) && (
                <div className="flex flex-wrap gap-2">
                  {isSafeExternalUrl(lesson.videoUrl) && (
                    <a
                      href={lesson.videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={secondaryBtnCls}
                    >
                      <PlayCircle className="w-4 h-4 text-emerald-500" />
                      {lang === 'uz' ? 'Video dars' : 'Video lesson'}
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {isSafeExternalUrl(lesson.audioUrl) && (
                    <a
                      href={lesson.audioUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={secondaryBtnCls}
                    >
                      <Headphones className="w-4 h-4 text-emerald-500" />
                      {lang === 'uz' ? 'Audio dars' : 'Audio lesson'}
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {isSafeExternalUrl(lesson.illustrationUrl) && (
                    <a
                      href={lesson.illustrationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={secondaryBtnCls}
                    >
                      <ImageIcon className="w-4 h-4 text-amber-500" />
                      {lang === 'uz' ? 'Rasm / sxema' : 'Illustration'}
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}

              {/* Examples */}
              {lesson.examples.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {lang === 'uz' ? 'Misollar' : 'Examples'}
                  </h4>
                  <ul className="space-y-1.5">
                    {lesson.examples.map((ex, i) => (
                      <li
                        key={i}
                        className="p-3 rounded-xl border border-slate-200 dark:border-white/[0.09] text-xs text-slate-700 dark:text-slate-300"
                      >
                        {ex}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Attached Resources (Books / Archive files / Links) */}
              {lesson.resources.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {lang === 'uz' ? 'Biriktirilgan materiallar' : 'Attached materials'}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {lesson.resources.map((r) => (
                      <div
                        key={r.id}
                        className="p-3 rounded-xl border border-slate-200 dark:border-white/[0.09] flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          {r.kind === 'book' ? (
                            <BookMarked className="w-4 h-4 text-amber-500 shrink-0" />
                          ) : (
                            <FileText className="w-4 h-4 text-emerald-500 shrink-0" />
                          )}
                          <span className="truncate font-medium text-slate-800 dark:text-slate-200">{r.title}</span>
                        </span>
                        {r.kind === 'book' ? (
                          <button
                            type="button"
                            onClick={() => onNavigateApp('reading')}
                            className="text-emerald-600 dark:text-emerald-400 font-medium shrink-0 cursor-pointer"
                          >
                            {lang === 'uz' ? 'Kitob' : 'Open'}
                          </button>
                        ) : r.kind === 'archive_file' ? (
                          <button
                            type="button"
                            onClick={() => onNavigateApp('archive')}
                            className="text-emerald-600 dark:text-emerald-400 font-medium shrink-0 cursor-pointer"
                          >
                            {lang === 'uz' ? 'Arxiv' : 'Open'}
                          </button>
                        ) : isSafeExternalUrl(r.url) ? (
                          <a
                            href={r.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-600 dark:text-emerald-400 font-medium shrink-0"
                          >
                            {lang === 'uz' ? 'Ochish' : 'Open'}
                          </a>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Inline Lesson Exercises / Knowledge Checks */}
              {lessonExercises.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-white/[0.09]">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {lang === 'uz' ? 'Dars mashqlari va tekshiruv' : 'Knowledge Check'}
                  </h4>
                  {lessonExercises.map((ex) => {
                    const fb = exFeedback[ex.id];
                    return (
                      <div key={ex.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.09] space-y-2">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{ex.prompt}</p>
                        {ex.options && ex.options.length > 0 ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {ex.options.map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => setExAnswers((p) => ({...p, [ex.id]: opt}))}
                                className={`min-h-[38px] px-3 rounded-lg border text-xs text-left cursor-pointer ${
                                  exAnswers[ex.id] === opt
                                    ? 'bg-emerald-500/15 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-semibold'
                                    : 'border-slate-200 dark:border-white/[0.09] text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <input
                            type="text"
                            value={exAnswers[ex.id] ?? ''}
                            onChange={(e) => setExAnswers((p) => ({...p, [ex.id]: e.target.value}))}
                            placeholder={lang === 'uz' ? 'Javobingiz...' : 'Your answer...'}
                            className={`${inputCls} min-h-[38px] text-xs`}
                          />
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => checkInlineExercise(ex.id)}
                            className={`${secondaryBtnCls} min-h-[34px] text-xs`}
                          >
                            {lang === 'uz' ? 'Tekshirish' : 'Check'}
                          </button>
                          {fb && (
                            <p className={`text-xs ${fb.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                              {fb.msg}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Lesson-linked Notes */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-white/[0.09]">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <NotebookPen className="w-3.5 h-3.5" />
                  {lang === 'uz' ? 'Dars konspekti / izohlar' : 'Lesson Notes'}
                </h4>
                <form onSubmit={addLessonNote} className="flex gap-2">
                  <input
                    type="text"
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder={lang === 'uz' ? 'Muhim xulosa yoki savol yozing...' : 'Add a note for this lesson...'}
                    className={`${inputCls} flex-1 min-h-[40px] text-xs`}
                  />
                  <button
                    type="submit"
                    aria-label={lang === 'uz' ? 'Izoh qoʻshish' : 'Add lesson note'}
                    className={`${secondaryBtnCls} min-h-[40px] text-xs`}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </form>
                {lessonNotes.map((n) => (
                  <div key={n.id} className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-start justify-between gap-2 text-xs">
                    <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap">{n.content}</p>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          ilmAcademy: {
                            ...prev.ilmAcademy,
                            lessonNotes: prev.ilmAcademy.lessonNotes.filter((x) => x.id !== n.id),
                          },
                        }))
                      }
                      aria-label={lang === 'uz' ? 'Qaydni oʻchirish' : 'Delete note'}
                      className="text-slate-400 hover:text-red-500 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {nextLesson && (
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => selectLesson(nextLesson.id)}
                    className={secondaryBtnCls}
                  >
                    {lang === 'uz' ? `Keyingi dars: ${nextLesson.title}` : `Next: ${nextLesson.title}`}
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </Card>
      </div>
    </div>
  );
};
