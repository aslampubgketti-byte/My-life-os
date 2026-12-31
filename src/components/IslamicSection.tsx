import React, {useMemo, useState} from 'react';
import {Check, Pencil, Plus, Search, Trash2} from 'lucide-react';
import {AppDataState, IslamicNote, IslamicNoteType, ReadingBook, SourceStatus} from '../types';
import {genId, todayISO} from '../lib/utils';
import {copy} from '../lib/i18n';
import {Card, ConfirmDialog, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

export const IslamicSection: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const today = todayISO();

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | IslamicNoteType>('all');
  const [noteSheetOpen, setNoteSheetOpen] = useState(false);
  const [bookSheetOpen, setBookSheetOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<IslamicNote | null>(null);
  const [newWorshipLabel, setNewWorshipLabel] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{kind: 'note' | 'book' | 'worship'; id: string} | null>(null);

  // Note form
  const [noteType, setNoteType] = useState<IslamicNoteType>('quran');
  const [title, setTitle] = useState('');
  const [reference, setReference] = useState('');
  const [sourceStatus, setSourceStatus] = useState<SourceStatus>('verified_source');
  const [schoolNote, setSchoolNote] = useState('');
  const [content, setContent] = useState('');
  const [reflection, setReflection] = useState('');

  // Book form
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookTotal, setBookTotal] = useState(200);
  const [bookRead, setBookRead] = useState(0);
  const [bookNotes, setBookNotes] = useState('');

  const islamicBooks = useMemo(
    () => state.books.filter((b) => b.section === 'islamic'),
    [state.books],
  );

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.islamicNotes
      .filter((n) => typeFilter === 'all' || n.type === typeFilter)
      .filter(
        (n) =>
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.reference.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.reflection.toLowerCase().includes(q),
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.islamicNotes, typeFilter, query]);

  const toggleWorship = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      worshipItems: prev.worshipItems.map((w) => {
        if (w.id !== id) return w;
        const exists = w.completedDates.includes(today);
        return {
          ...w,
          completedDates: exists ? w.completedDates.filter((d) => d !== today) : [...w.completedDates, today],
        };
      }),
    }));
  };

  const addWorship = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newWorshipLabel.trim();
    if (!trimmed) return;
    onUpdate((prev) => ({
      ...prev,
      worshipItems: [...prev.worshipItems, {id: genId('w'), label: trimmed, labelEn: trimmed, completedDates: []}],
    }));
    setNewWorshipLabel('');
  };

  const openNewNote = (type: IslamicNoteType = 'quran') => {
    setEditingNote(null);
    setNoteType(type);
    setTitle('');
    setReference('');
    setSourceStatus(type === 'reflection' ? 'personal_note' : 'needs_verification');
    setSchoolNote('');
    setContent('');
    setReflection('');
    setNoteSheetOpen(true);
  };

  const openEditNote = (n: IslamicNote) => {
    setEditingNote(n);
    setNoteType(n.type);
    setTitle(n.title);
    setReference(n.reference);
    setSourceStatus(n.sourceStatus);
    setSchoolNote(n.schoolNote ?? '');
    setContent(n.content);
    setReflection(n.reflection);
    setNoteSheetOpen(true);
  };

  const saveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onUpdate((prev) => {
      if (editingNote) {
        return {
          ...prev,
          islamicNotes: prev.islamicNotes.map((n) =>
            n.id === editingNote.id
              ? {
                  ...n,
                  type: noteType,
                  title: title.trim(),
                  reference: reference.trim(),
                  sourceStatus,
                  schoolNote: schoolNote.trim() || undefined,
                  content: content.trim(),
                  reflection: reflection.trim(),
                }
              : n,
          ),
        };
      }
      const next: IslamicNote = {
        id: genId('inote'),
        type: noteType,
        date: today,
        title: title.trim(),
        reference: reference.trim(),
        sourceStatus,
        schoolNote: schoolNote.trim() || undefined,
        content: content.trim(),
        reflection: reflection.trim(),
        createdAt: new Date().toISOString(),
      };
      return {...prev, islamicNotes: [next, ...prev.islamicNotes]};
    });
    setNoteSheetOpen(false);
  };

  const saveBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookTitle.trim()) return;
    const book: ReadingBook = {
      id: genId('book'),
      title: bookTitle.trim(),
      author: bookAuthor.trim(),
      pagesRead: Math.max(0, Math.min(bookTotal, bookRead)),
      totalPages: Math.max(1, bookTotal),
      section: 'islamic',
      notes: bookNotes.trim(),
      updatedAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({...prev, books: [book, ...prev.books]}));
    setBookTitle('');
    setBookAuthor('');
    setBookNotes('');
    setBookRead(0);
    setBookSheetOpen(false);
  };

  const bumpBookPage = (id: string, delta: number) => {
    onUpdate((prev) => ({
      ...prev,
      books: prev.books.map((b) =>
        b.id === id
          ? {...b, pagesRead: Math.max(0, Math.min(b.totalPages, b.pagesRead + delta)), updatedAt: new Date().toISOString()}
          : b,
      ),
    }));
  };

  const statusText = (s: SourceStatus) => {
    if (s === 'verified_source') return lang === 'uz' ? 'Manbasi tekshirilgan' : 'Verified source';
    if (s === 'needs_verification') return lang === 'uz' ? 'Tekshirish kerak' : 'Needs verification';
    return lang === 'uz' ? 'Shaxsiy tafakkur' : 'Personal reflection';
  };

  const typeLabel = (tp: IslamicNoteType) => {
    if (tp === 'quran') return lang === 'uz' ? 'Qurʼon' : "Qur'an";
    if (tp === 'hadith') return lang === 'uz' ? 'Hadis' : 'Hadith';
    return lang === 'uz' ? 'Tafakkur' : 'Reflection';
  };

  return (
    <div className="space-y-5">
      {/* Honest Scope & Source Integrity Note */}
      <div className="p-4 rounded-2xl bg-slate-100/80 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.09] text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
        {lang === 'uz'
          ? 'Bu boʻlim shaxsiy ilm va tafakkur kundaligi sifatida yaratilgan — fatvo beruvchi tizim emas. Ilova oyat, hadis yoki ulamolar soʻzlarini toʻqib chiqarmaydi. Manba raqami va sahihligini ishonchli kitoblar va ustozlar orqali tekshiring; fiqhiy masalalarda Hanafiy mazhabi va ulamolar oʻrtasidagi ixtiloflar hurmat qilinadi.'
          : 'This module is a personal study journal, not a ruling (fatwa) tool. The app never fabricates verses, hadith, or scholarly quotes. Record authentic references and verify rulings with trusted scholars (respecting Hanafi fiqh and differing scholarly views).'}
      </div>

      {/* Daily Worship Checklist */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? 'Kunlik ibodat roʻyxati' : 'Daily Worship Checklist'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
              {state.worshipItems.filter((w) => w.completedDates.includes(today)).length}/{state.worshipItems.length} · {today}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {state.worshipItems.map((w) => {
            const done = w.completedDates.includes(today);
            return (
              <div
                key={w.id}
                className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-white/[0.09]"
              >
                <button
                  type="button"
                  onClick={() => toggleWorship(w.id)}
                  aria-label={done ? (lang === 'uz' ? `${w.label} — bajarilmagan deb belgilash` : `Mark ${w.labelEn} incomplete`) : (lang === 'uz' ? `${w.label} — bajarildi deb belgilash` : `Mark ${w.labelEn} complete`)}
                  aria-pressed={done}
                  className={`min-w-[28px] min-h-[28px] w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                    done
                      ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)] dark:border-emerald-600'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {done && <Check className="w-4 h-4" />}
                </button>
                <span className={`text-sm flex-1 truncate ${done ? 'text-slate-400 line-through' : 'text-slate-800 dark:text-slate-200'}`}>
                  {lang === 'uz' ? w.label : w.labelEn}
                </span>
                <button
                  type="button"
                  onClick={() => setDeleteTarget({kind: 'worship', id: w.id})}
                  className="min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-400 hover:text-red-600 cursor-pointer"
                  aria-label={t.delete}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        <form onSubmit={addWorship} className="flex gap-2 pt-1">
          <input
            className={inputCls}
            value={newWorshipLabel}
            onChange={(e) => setNewWorshipLabel(e.target.value)}
            placeholder={lang === 'uz' ? 'Yangi amal qoʻshish (masalan: Duha namozi)' : 'Add worship item...'}
          />
          <button
            type="submit"
            aria-label={lang === 'uz' ? 'Amal qoʻshish' : 'Add worship item'}
            className={secondaryBtnCls}
          >
            <Plus className="w-4 h-4" />
          </button>
        </form>
      </Card>

      {/* Notes Search & Create */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Qurʼon, Hadis va Tafakkur qaydlari' : "Qur'an, Hadith & Reflection Notes"}
          </h2>
          <button type="button" onClick={() => openNewNote('quran')} className={primaryBtnCls}>
            <Plus className="w-4 h-4" />
            {lang === 'uz' ? 'Qayd qoʻshish' : 'Add note'}
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              className={`${inputCls} pl-10`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.search}
            />
          </div>
          <div className="flex items-center gap-1 overflow-x-auto">
            {(['all', 'quran', 'hadith', 'reflection'] as const).map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => setTypeFilter(tp)}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer ${
                  typeFilter === tp
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400'
                }`}
              >
                {tp === 'all' ? (lang === 'uz' ? 'Barchasi' : 'All') : typeLabel(tp)}
              </button>
            ))}
          </div>
        </div>

        {filteredNotes.length === 0 ? (
          <EmptyState
            illustration="quran"
            title={lang === 'uz' ? 'Hali qaydlar yoʻq' : 'No Islamic study notes yet'}
            description={
              lang === 'uz'
                ? 'Oʻrgangan oyat, hadis yoki kitob mazmunini aniq manbasi bilan yozib boring.'
                : 'Record verified verses, hadith references, and personal reflections.'
            }
          />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-white/[0.08]">
            {filteredNotes.map((n) => (
              <div key={n.id} className="py-4 space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{n.title}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {typeLabel(n.type)} · {n.date} · {statusText(n.sourceStatus)}
                      {n.reference ? ` · ${n.reference}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditNote(n)}
                      aria-label={t.edit}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget({kind: 'note', id: n.id})}
                      aria-label={t.delete}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                {n.content && <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{n.content}</p>}
                {n.reflection && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                    <span className="font-medium">{lang === 'uz' ? 'Tafakkur:' : 'Reflection:'}</span> {n.reflection}
                  </p>
                )}
                {n.schoolNote && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium">{lang === 'uz' ? 'Fiqhiy izoh:' : 'Scholarly / Hanafi note:'}</span>{' '}
                    {n.schoolNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Islamic Book Tracker */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Islomiy kitoblar mutolaasi' : 'Islamic Book Tracker'}
          </h2>
          <button type="button" onClick={() => setBookSheetOpen(true)} className={secondaryBtnCls}>
            <Plus className="w-4 h-4" />
            {t.add}
          </button>
        </div>
        {islamicBooks.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.noData}</p>
        ) : (
          <div className="space-y-3">
            {islamicBooks.map((b) => {
              const pct = Math.min(100, Math.round((b.pagesRead / Math.max(1, b.totalPages)) * 100));
              return (
                <div key={b.id} className="p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.09] space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{b.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {b.author || '—'} · {b.pagesRead}/{b.totalPages} {lang === 'uz' ? 'bet' : 'pages'} ({pct}%)
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => bumpBookPage(b.id, 10)}
                        className="min-h-[34px] px-2.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 tabular-nums cursor-pointer"
                      >
                        +10
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget({kind: 'book', id: b.id})}
                        aria-label={t.delete}
                        className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-white/5 overflow-hidden">
                    <div className="h-full rounded-full bg-[var(--lg-accent)]" style={{width: `${pct}%`}} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Note Sheet */}
      <Sheet open={noteSheetOpen} title={editingNote ? t.edit : lang === 'uz' ? 'Yangi qayd' : 'New Study Note'} onClose={() => setNoteSheetOpen(false)}>
        <form onSubmit={saveNote} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Turi' : 'Type'}</label>
              <select className={inputCls} value={noteType} onChange={(e) => setNoteType(e.target.value as IslamicNoteType)}>
                <option value="quran">{typeLabel('quran')}</option>
                <option value="hadith">{typeLabel('hadith')}</option>
                <option value="reflection">{typeLabel('reflection')}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Manba holati' : 'Source status'}</label>
              <select className={inputCls} value={sourceStatus} onChange={(e) => setSourceStatus(e.target.value as SourceStatus)}>
                <option value="verified_source">{statusText('verified_source')}</option>
                <option value="needs_verification">{statusText('needs_verification')}</option>
                <option value="personal_note">{statusText('personal_note')}</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Mavzu' : 'Title'} *</label>
            <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div>
            <label className={labelCls}>
              {lang === 'uz' ? 'Manba (Sura:Oyat / Hadis kitobi va raqami)' : 'Source reference (Surah:Ayah / Hadith book & #)'}
            </label>
            <input
              className={inputCls}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder={lang === 'uz' ? 'Masalan: Baqara 2:286 yoki Sahih Buxoriy #' : 'e.g. Surah:Ayah or Hadith collection #'}
            />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Matn / Tarjima / Mazmun' : 'Text / Translation / Summary'}</label>
            <textarea className={`${inputCls} min-h-[84px]`} value={content} onChange={(e) => setContent(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Shaxsiy tafakkur' : 'Personal reflection'}</label>
            <textarea className={`${inputCls} min-h-[72px]`} value={reflection} onChange={(e) => setReflection(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Mazhab / ulamolar ixtilofi izohi (ixtiyoriy)' : 'Hanafi / differing opinions note (optional)'}</label>
            <input className={inputCls} value={schoolNote} onChange={(e) => setSchoolNote(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setNoteSheetOpen(false)} className={secondaryBtnCls}>{t.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.save}</button>
          </div>
        </form>
      </Sheet>

      {/* Book Sheet */}
      <Sheet open={bookSheetOpen} title={lang === 'uz' ? 'Kitob qoʻshish' : 'Add Islamic Book'} onClose={() => setBookSheetOpen(false)}>
        <form onSubmit={saveBook} className="space-y-4">
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Kitob nomi' : 'Book title'} *</label>
            <input className={inputCls} value={bookTitle} onChange={(e) => setBookTitle(e.target.value)} required />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Muallif' : 'Author'}</label>
            <input className={inputCls} value={bookAuthor} onChange={(e) => setBookAuthor(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Oʻqilgan bet' : 'Pages read'}</label>
              <input type="number" min={0} className={inputCls} value={bookRead} onChange={(e) => setBookRead(Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Jami bet' : 'Total pages'}</label>
              <input type="number" min={1} className={inputCls} value={bookTotal} onChange={(e) => setBookTotal(Number(e.target.value))} />
            </div>
          </div>
          <div>
            <label className={labelCls}>{t.notes}</label>
            <textarea className={`${inputCls} min-h-[72px]`} value={bookNotes} onChange={(e) => setBookNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBookSheetOpen(false)} className={secondaryBtnCls}>{t.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.save}</button>
          </div>
        </form>
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.delete}
        description={t.confirmDelete}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        destructive
        onConfirm={() => {
          if (!deleteTarget) return;
          onUpdate((prev) => {
            if (deleteTarget.kind === 'note') return {...prev, islamicNotes: prev.islamicNotes.filter((n) => n.id !== deleteTarget.id)};
            if (deleteTarget.kind === 'book') return {...prev, books: prev.books.filter((b) => b.id !== deleteTarget.id)};
            return {...prev, worshipItems: prev.worshipItems.filter((w) => w.id !== deleteTarget.id)};
          });
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
