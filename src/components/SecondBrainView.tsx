import React, {useMemo, useRef, useState} from 'react';
import {
  Bell,
  Bold,
  BookOpen,
  CheckSquare,
  Code,
  Heading2,
  Italic,
  Link2,
  List,
  ListOrdered,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {AppDataState, BrainNote, BrainNoteType, NavSection} from '../types';
import {genId, todayISO} from '../lib/utils';
import {copy} from '../lib/i18n';
import {SafeRichText} from './SafeRichText';
import {Card, ConfirmDialog, EmptyState, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  onNavigate?: (section: NavSection) => void;
}

const NOTE_TYPES: {id: BrainNoteType; uz: string; en: string}[] = [
  {id: 'general', uz: 'Umumiy', en: 'General'},
  {id: 'study', uz: 'Oʻqish / Konspekt', en: 'Study'},
  {id: 'book', uz: 'Kitob qaydi', en: 'Book note'},
  {id: 'research', uz: 'Tadqiqot', en: 'Research'},
  {id: 'islamic', uz: 'Islomiy ilm', en: 'Islamic learning'},
  {id: 'idea', uz: 'Gʻoya', en: 'Idea'},
  {id: 'reference', uz: 'Manba', en: 'Reference'},
  {id: 'observation', uz: 'Kuzatuv', en: 'Observation'},
];

const DEFAULT_CATEGORIES = ['English', 'Arabic', 'Fitness', 'Islamic studies', 'Business', 'Technology', 'Personal development'];

export const SecondBrainView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const today = todayISO();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [selectedId, setSelectedId] = useState<string | null>(state.brainNotes[0]?.id ?? null);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | BrainNoteType>('all');
  const [reviewOnly, setReviewOnly] = useState(false);
  const [createdFrom, setCreatedFrom] = useState('');
  const [updatedFrom, setUpdatedFrom] = useState('');
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [tagDraft, setTagDraft] = useState('');

  const categories = useMemo(() => {
    const custom = state.brainNotes.map((n) => n.category).filter(Boolean);
    return Array.from(new Set([...DEFAULT_CATEGORIES, ...custom]));
  }, [state.brainNotes]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...state.brainNotes]
      .filter((n) => catFilter === 'all' || n.category === catFilter)
      .filter((n) => typeFilter === 'all' || n.type === typeFilter)
      .filter((n) => !reviewOnly || n.needsReview)
      .filter((n) => !createdFrom || n.createdAt.slice(0, 10) >= createdFrom)
      .filter((n) => !updatedFrom || n.updatedAt.slice(0, 10) >= updatedFrom)
      .filter(
        (n) =>
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.category.toLowerCase().includes(q) ||
          n.tags.some((tg) => tg.toLowerCase().includes(q)),
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [state.brainNotes, search, catFilter, typeFilter, reviewOnly, createdFrom, updatedFrom]);

  const selected = state.brainNotes.find((n) => n.id === selectedId) ?? null;

  const backlinks = useMemo(() => {
    if (!selected) return [];
    return state.brainNotes.filter((n) => n.id !== selected.id && n.linkedNoteIds.includes(selected.id));
  }, [state.brainNotes, selected]);

  const createNote = () => {
    const now = new Date().toISOString();
    const note: BrainNote = {
      id: genId('bn'),
      title: lang === 'uz' ? 'Yangi qayd' : 'Untitled note',
      content: '',
      type: 'general',
      category: 'Personal development',
      tags: [],
      linkedNoteIds: [],
      needsReview: false,
      createdAt: now,
      updatedAt: now,
    };
    onUpdate((prev) => ({...prev, brainNotes: [note, ...prev.brainNotes]}));
    setSelectedId(note.id);
    setMode('edit');
  };

  const patchSelected = (patch: Partial<BrainNote>) => {
    if (!selected) return;
    const now = new Date().toISOString();
    onUpdate((prev) => ({
      ...prev,
      brainNotes: prev.brainNotes.map((n) => (n.id === selected.id ? {...n, ...patch, updatedAt: now} : n)),
    }));
  };

  const insertFormat = (prefix: string, suffix = '', placeholder = '') => {
    if (!selected || !textareaRef.current) return;
    const el = textareaRef.current;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const inner = selected.content.slice(start, end) || placeholder;
    const nextContent =
      selected.content.slice(0, start) + prefix + inner + suffix + selected.content.slice(end);
    patchSelected({content: nextContent});
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + inner.length);
    });
  };

  const toggleChecklistLine = (lineIdx: number) => {
    if (!selected) return;
    const lines = selected.content.split('\n');
    const line = lines[lineIdx];
    if (!line) return;
    if (/^-\s\[ \]\s/.test(line)) {
      lines[lineIdx] = line.replace(/^-\s\[ \]\s/, '- [x] ');
    } else if (/^-\s\[x\]\s/i.test(line)) {
      lines[lineIdx] = line.replace(/^-\s\[x\]\s/i, '- [ ] ');
    }
    patchSelected({content: lines.join('\n')});
  };

  const addTag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const tg = tagDraft.trim().replace(/^#/, '');
    if (!tg || selected.tags.includes(tg)) return;
    patchSelected({tags: [...selected.tags, tg]});
    setTagDraft('');
  };

  const toggleLink = (targetId: string) => {
    if (!selected || targetId === selected.id) return;
    const exists = selected.linkedNoteIds.includes(targetId);
    patchSelected({
      linkedNoteIds: exists
        ? selected.linkedNoteIds.filter((id) => id !== targetId)
        : [...selected.linkedNoteIds, targetId],
    });
  };

  const addReviewReminder = () => {
    if (!selected) return;
    const rDate = selected.reviewDate || today;
    onUpdate((prev) => ({
      ...prev,
      reminders: [
        {
          id: genId('rem'),
          title: lang === 'uz' ? 'Qaydni takrorlash' : 'Review note',
          message: selected.title,
          category: 'study',
          time: '09:00',
          date: rDate,
          repeat: 'once',
          weekdays: [],
          enabled: true,
          createdAt: new Date().toISOString(),
        },
        ...prev.reminders,
      ],
    }));
  };

  const reviewDueCount = state.brainNotes.filter((n) => n.needsReview && (!n.reviewDate || n.reviewDate <= today)).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? `${state.brainNotes.length} ta qayd · ${reviewDueCount} ta takrorlash kutilmoqda · Avtomatik oflayn saqlanadi`
              : `${state.brainNotes.length} notes · ${reviewDueCount} due for review · Auto-saved offline`}
          </p>
          <h1 className="os-page-title mt-0.5">
            {lang === 'uz' ? 'Ikkinchi miya (Second Brain)' : 'Second Brain'}
          </h1>
        </div>
        <button type="button" onClick={createNote} className={primaryBtnCls}>
          <Plus className="w-4 h-4" />
          {lang === 'uz' ? 'Yangi qayd' : 'New note'}
        </button>
      </div>

      {/* Filters */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              className={`${inputCls} pl-10`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'uz' ? 'Sarlavha, matn, teg yoki kategoriya boʻyicha qidirish...' : 'Search titles, content, tags, categories...'}
            />
          </div>
          <select className={`${inputCls} sm:w-44`} value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            <option value="all">{lang === 'uz' ? 'Barcha boʻlimlar' : 'All categories'}</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select className={`${inputCls} sm:w-40`} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as 'all' | BrainNoteType)}>
            <option value="all">{lang === 'uz' ? 'Barcha turlar' : 'All types'}</option>
            {NOTE_TYPES.map((nt) => (
              <option key={nt.id} value={nt.id}>{lang === 'uz' ? nt.uz : nt.en}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={reviewOnly} onChange={(e) => setReviewOnly(e.target.checked)} className="w-4 h-4 accent-[var(--lg-accent)]" />
            {lang === 'uz' ? 'Faqat takrorlash kerak' : 'Review flagged only'}
          </label>
          <label className="flex items-center gap-1.5">
            <span>{lang === 'uz' ? 'Yaratilgan:' : 'Created ≥'}</span>
            <input type="date" className="px-2 py-1 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-transparent" value={createdFrom} onChange={(e) => setCreatedFrom(e.target.value)} />
          </label>
          <label className="flex items-center gap-1.5">
            <span>{lang === 'uz' ? 'Yangilangan:' : 'Updated ≥'}</span>
            <input type="date" className="px-2 py-1 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-transparent" value={updatedFrom} onChange={(e) => setUpdatedFrom(e.target.value)} />
          </label>
          {(search || catFilter !== 'all' || typeFilter !== 'all' || reviewOnly || createdFrom || updatedFrom) && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCatFilter('all');
                setTypeFilter('all');
                setReviewOnly(false);
                setCreatedFrom('');
                setUpdatedFrom('');
              }}
              className="text-[var(--lg-accent)] font-medium cursor-pointer"
            >
              {lang === 'uz' ? 'Filtrlarni tozalash' : 'Clear filters'}
            </button>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Notes list */}
        <Card className="lg:col-span-4 overflow-hidden max-h-[680px] flex flex-col">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-white/[0.09] text-xs font-semibold text-slate-600 dark:text-slate-400 flex justify-between">
            <span>{lang === 'uz' ? 'Qaydlar roʻyxati' : 'Notes'}</span>
            <span className="tabular-nums">{filteredNotes.length}</span>
          </div>
          {filteredNotes.length === 0 ? (
            <EmptyState
              illustration="notes"
              title={lang === 'uz' ? 'Qaydlar topilmadi' : 'No notes yet'}
              description={lang === 'uz' ? 'Bilim, konspekt va gʻoyalaringizni bogʻlab saqlang.' : 'Capture and link your knowledge offline.'}
              action={
                <button type="button" onClick={createNote} className={secondaryBtnCls}>
                  <Plus className="w-4 h-4" />
                  {lang === 'uz' ? 'Birinchi qayd' : 'Create note'}
                </button>
              }
            />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.08] overflow-y-auto">
              {filteredNotes.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(n.id)}
                    className={`w-full px-4 py-3 text-left transition-colors cursor-pointer ${
                      n.id === selectedId ? 'bg-[var(--lg-accent-soft)]' : 'hover:bg-slate-50 dark:hover:bg-white/[0.02]'
                    }`}
                  >
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {n.needsReview ? '★ ' : ''}
                      {n.title || (lang === 'uz' ? 'Nomsiz' : 'Untitled')}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate tabular-nums">
                      {n.category} · {n.updatedAt.slice(0, 10)}
                      {n.tags.length > 0 ? ` · #${n.tags.slice(0, 2).join(' #')}` : ''}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Editor / Preview */}
        <Card className="lg:col-span-8 p-5 space-y-4">
          {!selected ? (
            <EmptyState
              title={lang === 'uz' ? 'Qaydni tanlang yoki yarating' : 'Select or create a note'}
              description={lang === 'uz' ? 'Har bir qayd avtomatik ravishda qurilmangizda saqlanadi.' : 'Every edit auto-saves locally.'}
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-white/5">
                  <button
                    type="button"
                    onClick={() => setMode('edit')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                      mode === 'edit' ? 'glass-surface shadow-sm text-slate-900 dark:text-slate-100' : 'text-slate-500'
                    }`}
                  >
                    {lang === 'uz' ? 'Tahrirlash' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('preview')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                      mode === 'preview' ? 'glass-surface shadow-sm text-slate-900 dark:text-slate-100' : 'text-slate-500'
                    }`}
                  >
                    {lang === 'uz' ? 'Koʻrish' : 'Preview'}
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {lang === 'uz' ? 'Saqlandi' : 'Saved'} · {selected.updatedAt.slice(0, 10)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDeleteId(selected.id)}
                    aria-label={t.delete}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <input
                className="w-full text-xl font-bold bg-transparent border-b border-slate-200 dark:border-white/[0.09] pb-2 focus:outline-none focus:border-[var(--lg-accent)] text-slate-900 dark:text-slate-100"
                value={selected.title}
                onChange={(e) => patchSelected({title: e.target.value})}
                placeholder={lang === 'uz' ? 'Qayd sarlavhasi...' : 'Note title...'}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>{lang === 'uz' ? 'Tur' : 'Type'}</label>
                  <select className={inputCls} value={selected.type} onChange={(e) => patchSelected({type: e.target.value as BrainNoteType})}>
                    {NOTE_TYPES.map((nt) => (
                      <option key={nt.id} value={nt.id}>{lang === 'uz' ? nt.uz : nt.en}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>{lang === 'uz' ? 'Kategoriya' : 'Category'}</label>
                  <input
                    className={inputCls}
                    list="brain-categories"
                    value={selected.category}
                    onChange={(e) => patchSelected({category: e.target.value})}
                  />
                  <datalist id="brain-categories">
                    {categories.map((c) => <option key={c} value={c} />)}
                  </datalist>
                </div>
                <div>
                  <label className={labelCls}>{lang === 'uz' ? 'Kitobga bogʻlash' : 'Link book'}</label>
                  <select
                    className={inputCls}
                    value={selected.linkedBookId ?? ''}
                    onChange={(e) => patchSelected({linkedBookId: e.target.value || undefined})}
                  >
                    <option value="">{lang === 'uz' ? '— Tanlanmagan —' : '— None —'}</option>
                    {state.books.map((b) => (
                      <option key={b.id} value={b.id}>{b.title}</option>
                    ))}
                  </select>
                </div>
              </div>

              {mode === 'edit' ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-1 p-1.5 rounded-xl bg-slate-100 dark:bg-white/5">
                    {[
                      {icon: Heading2, label: 'Heading', fn: () => insertFormat('## ', '', 'Sarlavha')},
                      {icon: Bold, label: 'Bold', fn: () => insertFormat('**', '**', 'qalin')},
                      {icon: Italic, label: 'Italic', fn: () => insertFormat('*', '*', 'qiyshiq')},
                      {icon: List, label: 'Bullet list', fn: () => insertFormat('- ', '', 'band')},
                      {icon: ListOrdered, label: 'Numbered list', fn: () => insertFormat('1. ', '', 'band')},
                      {icon: CheckSquare, label: 'Checklist', fn: () => insertFormat('- [ ] ', '', 'vazifa')},
                      {icon: Link2, label: 'Link', fn: () => insertFormat('[', '](https://example.com)', 'havola')},
                      {icon: Code, label: 'Code block', fn: () => insertFormat('\n```\n', '\n```\n', 'code')},
                    ].map((btn) => {
                      const Icon = btn.icon;
                      return (
                        <button
                          key={btn.label}
                          type="button"
                          onClick={btn.fn}
                          title={btn.label}
                          aria-label={btn.label}
                          className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[var(--lg-text-secondary)] hover:bg-[var(--lg-surface-hover)] cursor-pointer"
                        >
                          <Icon className="w-4 h-4" />
                        </button>
                      );
                    })}
                  </div>
                  <textarea
                    ref={textareaRef}
                    className={`${inputCls} min-h-[220px] font-sans leading-relaxed`}
                    value={selected.content}
                    onChange={(e) => patchSelected({content: e.target.value})}
                    placeholder={
                      lang === 'uz'
                        ? 'Asosiy fikrlar, sarlavhalar (##), roʻyxatlar (- ) va vazifalar (- [ ] ) yozing...'
                        : 'Write structured ideas using headings (##), lists (- ), checklists (- [ ] ), **bold**, and `code`...'
                    }
                  />
                </div>
              ) : (
                <div className="min-h-[220px] p-4 rounded-xl border border-slate-200 dark:border-white/[0.09]">
                  {selected.content.trim() ? (
                    <SafeRichText content={selected.content} onToggleChecklistLine={toggleChecklistLine} />
                  ) : (
                    <p className="text-sm text-slate-400">{lang === 'uz' ? 'Matn kiritilmagan.' : 'Empty note.'}</p>
                  )}
                </div>
              )}

              {/* Tags */}
              <div className="space-y-2">
                <label className={labelCls}>{lang === 'uz' ? 'Teglar' : 'Tags'}</label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {selected.tags.map((tg) => (
                    <span
                      key={tg}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/5 text-xs text-slate-700 dark:text-slate-300"
                    >
                      #{tg}
                      <button
                        type="button"
                        onClick={() => patchSelected({tags: selected.tags.filter((x) => x !== tg)})}
                        aria-label={lang === 'uz' ? `${tg} tegini olib tashlash` : `Remove tag ${tg}`}
                        className="text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                  <form onSubmit={addTag} className="inline-flex gap-1.5">
                    <input
                      className="h-[30px] px-2.5 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-transparent text-xs"
                      value={tagDraft}
                      onChange={(e) => setTagDraft(e.target.value)}
                      placeholder={lang === 'uz' ? 'teg qoʻshish' : 'add tag'}
                    />
                    <button type="submit" aria-label={lang === 'uz' ? 'Teg qoʻshish' : 'Add tag'} className="h-[30px] px-2.5 rounded-lg bg-slate-100 dark:bg-white/5 text-xs font-medium cursor-pointer">+</button>
                  </form>
                </div>
              </div>

              {/* Review flag & reminder */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/[0.09] flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selected.needsReview}
                    onChange={(e) => patchSelected({needsReview: e.target.checked, reviewDate: selected.reviewDate || today})}
                    className="w-4 h-4 accent-[var(--lg-accent)]"
                  />
                  {lang === 'uz' ? 'Takrorlash uchun belgilash' : 'Mark for knowledge review'}
                </label>
                {selected.needsReview && (
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      className="h-[32px] px-2 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-transparent text-xs"
                      value={selected.reviewDate ?? today}
                      onChange={(e) => patchSelected({reviewDate: e.target.value})}
                    />
                    <button type="button" onClick={addReviewReminder} className="h-[32px] px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] text-xs inline-flex items-center gap-1.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-white/5">
                      <Bell className="w-3.5 h-3.5" />
                      {lang === 'uz' ? 'Eslatma qoʻshish' : 'Add reminder'}
                    </button>
                  </div>
                )}
              </div>

              {/* Linked Notes & Backlinks */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-white/[0.09]">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {lang === 'uz' ? 'Bogʻlangan qaydlar' : 'Linked notes'} ({selected.linkedNoteIds.length})
                  </p>
                  <select
                    className={inputCls}
                    value=""
                    onChange={(e) => {
                      if (e.target.value) toggleLink(e.target.value);
                    }}
                  >
                    <option value="">{lang === 'uz' ? '+ Qayd bogʻlash...' : '+ Link a note...'}</option>
                    {state.brainNotes
                      .filter((n) => n.id !== selected.id && !selected.linkedNoteIds.includes(n.id))
                      .map((n) => (
                        <option key={n.id} value={n.id}>{n.title}</option>
                      ))}
                  </select>
                  <div className="space-y-1.5">
                    {selected.linkedNoteIds.map((lid) => {
                      const target = state.brainNotes.find((n) => n.id === lid);
                      if (!target) return null;
                      return (
                        <div key={lid} className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] flex items-start justify-between gap-2 text-xs">
                          <button type="button" onClick={() => setSelectedId(lid)} className="text-left min-w-0 cursor-pointer">
                            <p className="font-medium text-[var(--lg-accent)] truncate">{target.title}</p>
                            <p className="text-slate-500 line-clamp-1 mt-0.5">{target.content || target.category}</p>
                          </button>
                          <button type="button" onClick={() => toggleLink(lid)} aria-label={lang === 'uz' ? `${target.title} bogʻlanishini uzish` : `Unlink ${target.title}`} className="text-slate-400 hover:text-red-600 cursor-pointer">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {lang === 'uz' ? 'Qaytma havolalar (Backlinks)' : 'Backlinks'} ({backlinks.length})
                  </p>
                  {backlinks.length === 0 ? (
                    <p className="text-xs text-slate-400">{lang === 'uz' ? 'Hali hech qaysi qayd bunga bogʻlanmagan.' : 'No other notes link here yet.'}</p>
                  ) : (
                    <div className="space-y-1.5">
                      {backlinks.map((bl) => (
                        <button
                          key={bl.id}
                          type="button"
                          onClick={() => setSelectedId(bl.id)}
                          className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] text-left text-xs cursor-pointer hover:bg-slate-100 dark:hover:bg-white/5"
                        >
                          <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{bl.title}</p>
                          <p className="text-slate-500 line-clamp-1 mt-0.5">{bl.category} · {bl.updatedAt.slice(0, 10)}</p>
                        </button>
                      ))}
                    </div>
                  )}
                  {selected.linkedBookId && (
                    <div className="pt-1 flex items-center gap-1.5 text-xs text-slate-500">
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>
                        {state.books.find((b) => b.id === selected.linkedBookId)?.title}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title={t.delete}
        description={t.confirmDelete}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        destructive
        onConfirm={() => {
          if (!deleteId) return;
          onUpdate((prev) => ({
            ...prev,
            brainNotes: prev.brainNotes
              .filter((n) => n.id !== deleteId)
              .map((n) => ({...n, linkedNoteIds: n.linkedNoteIds.filter((lid) => lid !== deleteId)})),
          }));
          setSelectedId(null);
          setDeleteId(null);
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
