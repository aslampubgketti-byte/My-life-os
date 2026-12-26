import React, {useState} from 'react';
import {
  Bookmark,
  BookOpen,
  ExternalLink,
  FileText,
  FolderArchive,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  AppDataState,
  IlmLessonNote,
  IlmResourceRef,
  NavSection,
} from '../../types';
import {genId} from '../../lib/utils';
import {Card, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  onNavigateApp: (section: NavSection) => void;
}

export const IlmResources: React.FC<Props> = ({state, onUpdate, onNavigateApp}) => {
  const lang = state.settings.language;
  const ilm = state.ilmAcademy;
  const userCourses = ilm.courses.filter((c) => !c.linkedAcademy);

  const [attachCourseId, setAttachCourseId] = useState(userCourses[0]?.id ?? '');
  const [noteSheet, setNoteSheet] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteCourseId, setNoteCourseId] = useState('');
  const [noteBookId, setNoteBookId] = useState('');

  const toggleBookmark = (refKey: string) => {
    onUpdate((prev) => {
      const has = prev.ilmAcademy.bookmarkedResourceIds.includes(refKey);
      return {
        ...prev,
        ilmAcademy: {
          ...prev.ilmAcademy,
          bookmarkedResourceIds: has
            ? prev.ilmAcademy.bookmarkedResourceIds.filter((x) => x !== refKey)
            : [...prev.ilmAcademy.bookmarkedResourceIds, refKey],
        },
      };
    });
  };

  const attachToCourse = (ref: Omit<IlmResourceRef, 'id' | 'createdAt'>) => {
    const targetId = attachCourseId || userCourses[0]?.id;
    if (!targetId) return;
    const item: IlmResourceRef = {
      ...ref,
      id: genId('ilmresref'),
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({
      ...prev,
      ilmAcademy: {
        ...prev.ilmAcademy,
        courses: prev.ilmAcademy.courses.map((c) =>
          c.id === targetId
            ? {
                ...c,
                resources: [item, ...c.resources],
                updatedAt: new Date().toISOString(),
              }
            : c,
        ),
      },
    }));
  };

  const saveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteContent.trim()) return;
    const now = new Date().toISOString();
    const note: IlmLessonNote = {
      id: genId('ilmnote'),
      courseId: noteCourseId || undefined,
      bookId: noteBookId || undefined,
      title: noteTitle.trim(),
      content: noteContent.trim(),
      createdAt: now,
      updatedAt: now,
    };
    onUpdate((prev) => ({
      ...prev,
      ilmAcademy: {
        ...prev.ilmAcademy,
        lessonNotes: [note, ...prev.ilmAcademy.lessonNotes],
      },
    }));
    setNoteTitle('');
    setNoteContent('');
    setNoteCourseId('');
    setNoteBookId('');
    setNoteSheet(false);
  };

  const deleteNote = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      ilmAcademy: {
        ...prev.ilmAcademy,
        lessonNotes: prev.ilmAcademy.lessonNotes.filter((n) => n.id !== id),
      },
    }));
  };

  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? 'Kitoblar va arxiv resurslari' : 'Books & Resource Library'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'uz'
                ? 'Fayllar nusxalanmaydi — MY LIFE OS kutubxonangiz va arxivingiz bilan toʻgʻridan-toʻgʻri bogʻlanadi.'
                : 'Zero file duplication—links directly by ID to your MY LIFE OS Books and Archive.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onNavigateApp('reading')} className={secondaryBtnCls}>
              <ExternalLink className="w-3.5 h-3.5" />
              {lang === 'uz' ? 'Kitobxonlik' : 'Reading'}
            </button>
            <button type="button" onClick={() => onNavigateApp('archive')} className={secondaryBtnCls}>
              <ExternalLink className="w-3.5 h-3.5" />
              {lang === 'uz' ? 'Arxiv' : 'Archive'}
            </button>
          </div>
        </div>

        {userCourses.length > 0 && (
          <div className="max-w-xs">
            <label className={labelCls}>
              {lang === 'uz' ? 'Resurs biriktiriladigan kurs' : 'Attach resources to course'}
            </label>
            <select
              className={inputCls}
              value={attachCourseId}
              onChange={(e) => setAttachCourseId(e.target.value)}
            >
              {userCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Connected Books */}
        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            {lang === 'uz' ? `Kitoblar (${state.books.length})` : `Books (${state.books.length})`}
          </h3>
          {state.books.length === 0 ? (
            <p className="text-xs text-slate-500">
              {lang === 'uz' ? 'Hozircha kitobxonlik boʻlimida kitob yoʻq.' : 'No books in your Reading module yet.'}
            </p>
          ) : (
            <div className="space-y-2">
              {state.books.map((b) => {
                const key = `book:${b.id}`;
                const saved = ilm.bookmarkedResourceIds.includes(key);
                return (
                  <div
                    key={b.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-white/[0.09] flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{b.title}</p>
                      <p className="text-slate-500 tabular-nums truncate">
                        {b.author || '—'} · {b.pagesRead}/{b.totalPages} {lang === 'uz' ? 'bet' : 'p'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleBookmark(key)}
                        className={`min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg cursor-pointer ${
                          saved ? 'text-amber-500' : 'text-slate-400 hover:text-slate-700'
                        }`}
                        aria-label="Bookmark book"
                      >
                        <Bookmark className="w-4 h-4" />
                      </button>
                      {userCourses.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            attachToCourse({
                              kind: 'book',
                              title: b.title,
                              refId: b.id,
                              format: 'doc',
                              permissionNote: 'Shaxsiy MY LIFE OS kutubxonasi havolasi',
                            })
                          }
                          className="px-2.5 min-h-[32px] rounded-lg border border-slate-200 dark:border-white/[0.09] font-medium cursor-pointer"
                        >
                          {lang === 'uz' ? 'Biriktirish' : 'Attach'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Connected Archive Files */}
        <Card className="p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FolderArchive className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            {lang === 'uz'
              ? `Arxiv hujjatlari (${state.archiveFiles.length})`
              : `Archive Files (${state.archiveFiles.length})`}
          </h3>
          {state.archiveFiles.length === 0 ? (
            <p className="text-xs text-slate-500">
              {lang === 'uz' ? 'Arxiv boʻlimida fayllar topilmadi.' : 'No archive files found yet.'}
            </p>
          ) : (
            <div className="space-y-2">
              {state.archiveFiles.map((f) => {
                const key = `archive:${f.id}`;
                const saved = ilm.bookmarkedResourceIds.includes(key);
                const format = f.mimeType.includes('pdf')
                  ? 'pdf'
                  : f.name.toLowerCase().endsWith('.epub')
                  ? 'epub'
                  : 'doc';
                return (
                  <div
                    key={f.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-white/[0.09] flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{f.name}</p>
                      <p className="text-slate-500 truncate">
                        {f.category} · {Math.max(1, Math.round(f.sizeBytes / 1024))} KB
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleBookmark(key)}
                        className={`min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg cursor-pointer ${
                          saved ? 'text-amber-500' : 'text-slate-400 hover:text-slate-700'
                        }`}
                        aria-label="Bookmark file"
                      >
                        <Bookmark className="w-4 h-4" />
                      </button>
                      {userCourses.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            attachToCourse({
                              kind: 'archive_file',
                              title: f.name,
                              refId: f.id,
                              format,
                              permissionNote: 'Shaxsiy fayl (mualliflik huquqiga rioya qiling)',
                            })
                          }
                          className="px-2.5 min-h-[32px] rounded-lg border border-slate-200 dark:border-white/[0.09] font-medium cursor-pointer"
                        >
                          {lang === 'uz' ? 'Biriktirish' : 'Attach'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Lesson & Book Notes */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FileText className="w-4 h-4 text-slate-500" />
            {lang === 'uz' ? 'Dars va kitob konspektlari' : 'Lesson & Book Notes'}
          </h3>
          <button type="button" onClick={() => setNoteSheet(true)} className={primaryBtnCls}>
            <Plus className="w-4 h-4" />
            {lang === 'uz' ? 'Konspekt' : 'Add note'}
          </button>
        </div>

        {ilm.lessonNotes.length === 0 ? (
          <EmptyState
            title={lang === 'uz' ? 'Hali konspektlar yoʻq' : 'No notes yet'}
            description={
              lang === 'uz'
                ? 'Kurs yoki kitob bilan bogʻlangan qisqa yozuvlarni shu yerda saqlang.'
                : 'Save notes linked directly to your courses or books.'
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {ilm.lessonNotes.map((n) => {
              const linkedCourse = n.courseId ? ilm.courses.find((c) => c.id === n.courseId)?.title : undefined;
              const linkedBook = n.bookId ? state.books.find((b) => b.id === n.bookId)?.title : undefined;
              return (
                <div key={n.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.09] space-y-1.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-bold text-slate-900 dark:text-slate-100">{n.title}</h4>
                    <button
                      type="button"
                      onClick={() => deleteNote(n.id)}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                      aria-label="Delete note"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {(linkedCourse || linkedBook) && (
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                      {[linkedCourse, linkedBook].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  <p className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{n.content}</p>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Sheet
        open={noteSheet}
        onClose={() => setNoteSheet(false)}
        title={lang === 'uz' ? 'Yangi konspekt' : 'New Note'}
      >
        <form onSubmit={saveNote} className="space-y-3">
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Sarlavha' : 'Title'}</label>
            <input required className={inputCls} value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kurs (ixtiyoriy)' : 'Course (optional)'}</label>
              <select className={inputCls} value={noteCourseId} onChange={(e) => setNoteCourseId(e.target.value)}>
                <option value="">—</option>
                {userCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kitob (ixtiyoriy)' : 'Book (optional)'}</label>
              <select className={inputCls} value={noteBookId} onChange={(e) => setNoteBookId(e.target.value)}>
                <option value="">—</option>
                {state.books.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Matn' : 'Content'}</label>
            <textarea required rows={4} className={inputCls} value={noteContent} onChange={(e) => setNoteContent(e.target.value)} />
          </div>
          <button type="submit" className={`${primaryBtnCls} w-full`}>
            {lang === 'uz' ? 'Saqlash' : 'Save note'}
          </button>
        </form>
      </Sheet>
    </div>
  );
};
