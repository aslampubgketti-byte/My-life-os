import React, {useMemo, useState} from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {AppDataState, IlmCategory, IlmDifficulty, NavSection} from '../../types';
import {
  computeCourseProgress,
  getCategoryLabel,
  getCourseLessons,
  getDifficultyLabel,
  ILM_CATEGORIES,
  ILM_DIFFICULTIES,
} from '../../lib/ilmUtils';
import {Card, EmptyState, inputCls, primaryBtnCls, secondaryBtnCls} from '../ui';
import {IlmSectionId} from './IlmDashboard';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  onNavigateTab: (tab: IlmSectionId, courseId?: string) => void;
  onNavigateApp: (section: NavSection) => void;
  onCreateWithCategory: (cat: IlmCategory) => void;
}

export const IlmCatalog: React.FC<Props> = ({
  state,
  onUpdate,
  onNavigateTab,
  onNavigateApp,
  onCreateWithCategory,
}) => {
  const lang = state.settings.language;
  const ilm = state.ilmAcademy;

  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | IlmCategory>('all');
  const [diffFilter, setDiffFilter] = useState<'all' | IlmDifficulty>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'enrolled' | 'bookmarked' | 'draft'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ilm.courses.filter((c) => {
      if (catFilter !== 'all' && c.category !== catFilter) return false;
      if (diffFilter !== 'all' && c.difficulty !== diffFilter) return false;
      if (statusFilter === 'enrolled' && !c.enrolled) return false;
      if (statusFilter === 'bookmarked' && !c.bookmarked) return false;
      if (statusFilter === 'draft' && c.status !== 'draft') return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.objectives.some((o) => o.toLowerCase().includes(q))
      );
    });
  }, [ilm.courses, query, catFilter, diffFilter, statusFilter]);

  const toggleEnroll = (courseId: string) => {
    onUpdate((prev) => ({
      ...prev,
      ilmAcademy: {
        ...prev.ilmAcademy,
        courses: prev.ilmAcademy.courses.map((c) =>
          c.id === courseId ? {...c, enrolled: !c.enrolled, updatedAt: new Date().toISOString()} : c,
        ),
      },
    }));
  };

  const toggleBookmark = (courseId: string) => {
    onUpdate((prev) => ({
      ...prev,
      ilmAcademy: {
        ...prev.ilmAcademy,
        courses: prev.ilmAcademy.courses.map((c) =>
          c.id === courseId ? {...c, bookmarked: !c.bookmarked} : c,
        ),
      },
    }));
  };

  const deleteCourse = (courseId: string) => {
    onUpdate((prev) => ({
      ...prev,
      ilmAcademy: {
        ...prev.ilmAcademy,
        courses: prev.ilmAcademy.courses.filter((c) => c.id !== courseId),
        exercises: prev.ilmAcademy.exercises.filter((e) => e.courseId !== courseId),
      },
    }));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            {lang === 'uz' ? 'Kurslar katalogi' : 'Course Catalog'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {lang === 'uz'
              ? 'Soxta kurslar, oʻqituvchilar yoki reytinglar yoʻq: haqiqiy ulangan akademiyalar va oʻzingiz yaratgan kurslar.'
              : 'Zero fake courses, instructors, or ratings: real linked academies plus your own authored courses.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onCreateWithCategory(catFilter === 'all' ? 'general_knowledge' : catFilter)}
          className={primaryBtnCls}
        >
          <Plus className="w-4 h-4" />
          {lang === 'uz' ? 'Kurs yaratish' : 'Create course'}
        </button>
      </div>

      {/* Filters */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === 'uz' ? 'Kurs nomi yoki maqsad boʻyicha qidirish...' : 'Search courses...'}
              className={`${inputCls} pl-10`}
            />
          </div>
          <select
            value={diffFilter}
            onChange={(e) => setDiffFilter(e.target.value as 'all' | IlmDifficulty)}
            className={inputCls}
          >
            <option value="all">{lang === 'uz' ? 'Barcha darajalar' : 'All levels'}</option>
            {ILM_DIFFICULTIES.map((d) => (
              <option key={d.id} value={d.id}>
                {lang === 'uz' ? d.uz : d.en}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'enrolled' | 'bookmarked' | 'draft')}
            className={inputCls}
          >
            <option value="all">{lang === 'uz' ? 'Barcha holatlar' : 'All statuses'}</option>
            <option value="enrolled">{lang === 'uz' ? 'Yozilganlarim' : 'Enrolled'}</option>
            <option value="bookmarked">{lang === 'uz' ? 'Saqlanganlar' : 'Bookmarked'}</option>
            <option value="draft">{lang === 'uz' ? 'Qoralamalar' : 'Drafts'}</option>
          </select>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setCatFilter('all')}
            className={`min-h-[34px] px-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              catFilter === 'all'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'border border-slate-200 dark:border-white/[0.09] text-slate-600 dark:text-slate-300'
            }`}
          >
            {lang === 'uz' ? 'Barchasi' : 'All'}
          </button>
          {ILM_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCatFilter(c.id)}
              className={`min-h-[34px] px-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                catFilter === c.id
                  ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                  : 'border border-slate-200 dark:border-white/[0.09] text-slate-600 dark:text-slate-300'
              }`}
            >
              {lang === 'uz' ? c.uz : c.en}
            </button>
          ))}
        </div>
      </Card>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            title={lang === 'uz' ? 'Bu boʻlimda hali kurslar yoʻq' : 'No courses found in this filter'}
            description={
              lang === 'uz'
                ? 'Soxta kontent oʻrniga shaxsiy kursingizni tuzib, dars va kitoblaringizni biriktirishingiz mumkin.'
                : 'Instead of fabricated content, build your own structured course and attach your real materials.'
            }
            action={
              <button
                type="button"
                onClick={() => onCreateWithCategory(catFilter === 'all' ? 'general_knowledge' : catFilter)}
                className={primaryBtnCls}
              >
                <Plus className="w-4 h-4" />
                {lang === 'uz' ? 'Kurs yaratish' : 'Build course'}
              </button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((c) => {
            const lessons = getCourseLessons(c);
            const prog = computeCourseProgress(c, ilm.completedLessonIds);
            return (
              <Card key={c.id} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="text-[11px] font-medium text-sky-700 dark:text-sky-300">
                        {getCategoryLabel(c.category, lang)} · {getDifficultyLabel(c.difficulty, lang)}
                        {c.status === 'draft' ? (lang === 'uz' ? ' · Qoralama' : ' · Draft') : ''}
                      </p>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{c.title}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleBookmark(c.id)}
                      className={`min-w-[36px] min-h-[36px] rounded-xl border flex items-center justify-center cursor-pointer ${
                        c.bookmarked
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-300'
                          : 'border-slate-200 dark:border-white/[0.09] text-slate-400'
                      }`}
                      aria-label="Bookmark course"
                    >
                      <Bookmark className={`w-4 h-4 ${c.bookmarked ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{c.description}</p>

                  {c.objectives.length > 0 && (
                    <ul className="space-y-1">
                      {c.objectives.slice(0, 3).map((obj, idx) => (
                        <li key={idx} className="text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          <span>{obj}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {!c.linkedAcademy && (
                    <div className="space-y-1 pt-1">
                      <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        <span>
                          {c.modules.length} {lang === 'uz' ? 'modul' : 'mod'} · {lessons.length} {lang === 'uz' ? 'dars' : 'lessons'}
                          {c.estimatedMin > 0 ? ` · ~${c.estimatedMin} ${lang === 'uz' ? 'daq' : 'min'}` : ''}
                        </span>
                        <span>{prog.pct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                        <div className="h-full rounded-full bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-500" style={{width: `${prog.pct}%`}} />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-white/[0.09]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleEnroll(c.id)}
                      className={c.enrolled ? secondaryBtnCls : primaryBtnCls}
                    >
                      {c.enrolled
                        ? lang === 'uz'
                          ? 'Chiqish'
                          : 'Leave'
                        : lang === 'uz'
                        ? 'Yozilish'
                        : 'Enroll'}
                    </button>
                    {c.isUserCreated && (
                      <button
                        type="button"
                        onClick={() => deleteCourse(c.id)}
                        className="min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 dark:border-white/[0.09] flex items-center justify-center text-slate-400 hover:text-red-600 cursor-pointer"
                        aria-label="Delete course"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {c.linkedAcademy === 'english' ? (
                    <button
                      type="button"
                      onClick={() => onNavigateApp('englishAcademy')}
                      className={primaryBtnCls}
                    >
                      <ExternalLink className="w-4 h-4" />
                      {lang === 'uz' ? 'Ochish' : 'Open'}
                    </button>
                  ) : c.linkedAcademy === 'arabic' ? (
                    <button
                      type="button"
                      onClick={() => onNavigateApp('arabicAcademy')}
                      className={primaryBtnCls}
                    >
                      <ExternalLink className="w-4 h-4" />
                      {lang === 'uz' ? 'Ochish' : 'Open'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('player', c.id)}
                      className={primaryBtnCls}
                    >
                      <BookOpen className="w-4 h-4" />
                      {lang === 'uz' ? 'Darslarga oʻtish' : 'Start / Open'}
                    </button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
