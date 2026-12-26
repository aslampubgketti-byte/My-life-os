import React, {useMemo, useState} from 'react';
import {Bookmark, ExternalLink, Plus, Quote, Search, StickyNote, Trash2} from 'lucide-react';
import {AppDataState, BookBookmark, BookNoteItem, NavSection} from '../../types';
import {genId} from '../../lib/utils';
import {Card, ConfirmDialog, EmptyState, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from '../ui';
import {formatDurationClock} from '../../lib/libraryUtils';

interface BooksNotesPanelProps {
  state: AppDataState;
  onAddNote: (note: BookNoteItem, linkToBrain: boolean) => void;
  onDeleteNote: (noteId: string) => void;
  onDeleteBookmark: (bmId: string) => void;
  onOpenBookmark: (bm: BookBookmark) => void;
  onNavigate?: (section: NavSection) => void;
}

export const BooksNotesPanel: React.FC<BooksNotesPanelProps> = ({
  state,
  onAddNote,
  onDeleteNote,
  onDeleteBookmark,
  onOpenBookmark,
  onNavigate,
}) => {
  const lang = state.settings.language;
  const [query, setQuery] = useState('');
  const [filterBookId, setFilterBookId] = useState<string>('all');
  const [kindFilter, setKindFilter] = useState<'all' | 'note' | 'quote' | 'bookmark'>('all');

  // New note form
  const [bookId, setBookId] = useState(state.books[0]?.id ?? '');
  const [kind, setKind] = useState<'note' | 'quote'>('note');
  const [content, setContent] = useState('');
  const [sourceRef, setSourceRef] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [linkBrain, setLinkBrain] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<{type: 'note' | 'bm'; id: string} | null>(null);

  const bookMap = useMemo(() => new Map(state.books.map((b) => [b.id, b])), [state.books]);

  const filteredNotes = useMemo(() => {
    if (kindFilter === 'bookmark') return [];
    const q = query.trim().toLowerCase();
    return state.library.bookNotes
      .filter((n) => (filterBookId === 'all' ? true : n.bookId === filterBookId))
      .filter((n) => (kindFilter === 'all' ? true : n.kind === kindFilter))
      .filter((n) => {
        if (!q) return true;
        const bTitle = bookMap.get(n.bookId)?.title.toLowerCase() ?? '';
        return (
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q)) ||
          bTitle.includes(q)
        );
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [bookMap, filterBookId, kindFilter, query, state.library.bookNotes]);

  const filteredBookmarks = useMemo(() => {
    if (kindFilter !== 'all' && kindFilter !== 'bookmark') return [];
    const q = query.trim().toLowerCase();
    return state.library.bookmarks
      .filter((bm) => (filterBookId === 'all' ? true : bm.bookId === filterBookId))
      .filter((bm) => {
        if (!q) return true;
        const bTitle = bookMap.get(bm.bookId)?.title.toLowerCase() ?? '';
        return bm.label.toLowerCase().includes(q) || bTitle.includes(q);
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [bookMap, filterBookId, kindFilter, query, state.library.bookmarks]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookId || !content.trim()) return;
    const now = new Date().toISOString();
    const tags = tagsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6);
    onAddNote(
      {
        id: genId('bnote'),
        bookId,
        kind,
        content: content.trim().slice(0, 2000),
        sourceRef: sourceRef.trim() || undefined,
        tags,
        createdAt: now,
        updatedAt: now,
      },
      linkBrain,
    );
    setContent('');
    setSourceRef('');
    setTagsRaw('');
  };

  return (
    <div className="space-y-4">
      {/* Add Note / Quote Form */}
      {state.books.length > 0 && (
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {lang === 'uz' ? 'Yangi qayd yoki iqtibos' : 'Add Note or Quotation'}
            </h3>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('brain')}
                className="text-xs font-medium text-emerald-500 hover:text-emerald-400 flex items-center gap-1"
              >
                <span>{lang === 'uz' ? 'Ikkinchi miya' : 'Second Brain'}</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            )}
          </div>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className={labelCls}>{lang === 'uz' ? 'Kitob' : 'Book'}</label>
                <select value={bookId} onChange={(e) => setBookId(e.target.value)} className={inputCls}>
                  {state.books.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>{lang === 'uz' ? 'Tur' : 'Type'}</label>
                <select value={kind} onChange={(e) => setKind(e.target.value as 'note' | 'quote')} className={inputCls}>
                  <option value="note">{lang === 'uz' ? 'Shaxsiy qayd' : 'Personal Note'}</option>
                  <option value="quote">{lang === 'uz' ? 'Iqtibos (Quote)' : 'Quotation'}</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>{lang === 'uz' ? 'Sahifa / Bob' : 'Page / Chapter'}</label>
                <input
                  type="text"
                  value={sourceRef}
                  onChange={(e) => setSourceRef(e.target.value)}
                  placeholder={lang === 'uz' ? 'Masalan: 3-bob, 42-bet' : 'e.g. Ch. 3, p. 42'}
                  className={inputCls}
                />
              </div>
            </div>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={2}
              placeholder={
                kind === 'quote'
                  ? lang === 'uz'
                    ? 'Asl kitobdan muhim jumla…'
                    : 'Passage quotation…'
                  : lang === 'uz'
                  ? 'Shaxsiy xulosa yoki fikringiz…'
                  : 'Your personal reflection or note…'
              }
              className={inputCls}
            />
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <input
                type="text"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                placeholder={lang === 'uz' ? 'Teglar (vergul bilan)' : 'Tags (comma-separated)'}
                className={`${inputCls} sm:w-56`}
              />
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={linkBrain}
                  onChange={(e) => setLinkBrain(e.target.checked)}
                  className="rounded"
                />
                {lang === 'uz' ? 'Ikkinchi miyaga bogʻlash' : 'Link to Second Brain'}
              </label>
              <button type="submit" disabled={!content.trim()} className={`${primaryBtnCls} px-4`}>
                <Plus className="w-4 h-4" />
                {lang === 'uz' ? 'Saqlash' : 'Save'}
              </button>
            </div>
          </form>
        </Card>
      )}

      {/* Search & Filters */}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={lang === 'uz' ? 'Qayd, iqtibos yoki xatchoʻp qidirish…' : 'Search notes, quotes, bookmarks…'}
            className={`${inputCls} pl-8`}
          />
        </div>
        <select
          value={filterBookId}
          onChange={(e) => setFilterBookId(e.target.value)}
          className={`${inputCls} w-auto max-w-[200px]`}
        >
          <option value="all">{lang === 'uz' ? 'Barcha kitoblar' : 'All books'}</option>
          {state.books.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title}
            </option>
          ))}
        </select>
        <div className="flex gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10">
          {(
            [
              {k: 'all', uz: 'Hammasi', en: 'All'},
              {k: 'note', uz: 'Qaydlar', en: 'Notes'},
              {k: 'quote', uz: 'Iqtibos', en: 'Quotes'},
              {k: 'bookmark', uz: 'Xatchoʻp', en: 'Bookmarks'},
            ] as const
          ).map((f) => (
            <button
              key={f.k}
              type="button"
              onClick={() => setKindFilter(f.k)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                kindFilter === f.k
                  ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {lang === 'uz' ? f.uz : f.en}
            </button>
          ))}
        </div>
      </div>

      {/* Bookmarks List */}
      {filteredBookmarks.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Xatchoʻplar' : 'Bookmarks'} ({filteredBookmarks.length})
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {filteredBookmarks.map((bm) => {
              const bk = bookMap.get(bm.bookId);
              return (
                <Card key={bm.id} className="p-3.5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenBookmark(bm)}
                    className="flex items-start gap-2.5 min-w-0 text-left flex-1"
                  >
                    <Bookmark className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {bk?.title || '—'}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                        {bm.label}
                        {bm.kind === 'listening' && bm.positionSec !== undefined
                          ? ` · ${formatDurationClock(bm.positionSec)}`
                          : ''}
                        {' · '}
                        {bm.kind === 'listening'
                          ? lang === 'uz'
                            ? 'Audio'
                            : 'Audio'
                          : lang === 'uz'
                          ? 'Matn'
                          : 'Ebook'}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({type: 'bm', id: bm.id})}
                    className="p-2 text-slate-400 hover:text-rose-500"
                    aria-label="Delete bookmark"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Notes & Quotes List */}
      {filteredNotes.length === 0 && filteredBookmarks.length === 0 ? (
        <Card>
          <EmptyState
            title={lang === 'uz' ? 'Qaydlar va xatchoʻplar yoʻq' : 'No notes or bookmarks yet'}
            description={
              lang === 'uz'
                ? 'Kitob oʻqish yoki tinglash jarayonida muhim fikr va iqtiboslarni shu yerda toʻplang.'
                : 'Save passages, reflections, and bookmarks as you read or listen.'
            }
          />
        </Card>
      ) : (
        <div className="space-y-2.5">
          {filteredNotes.map((note) => {
            const bk = bookMap.get(note.bookId);
            return (
              <Card key={note.id} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                    {note.kind === 'quote' ? (
                      <Quote className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    ) : (
                      <StickyNote className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    )}
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {note.kind === 'quote'
                        ? lang === 'uz'
                          ? 'Iqtibos'
                          : 'Quotation'
                        : lang === 'uz'
                        ? 'Shaxsiy qayd'
                        : 'Personal Note'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{bk?.title || '—'}</span>
                    {note.sourceRef && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{note.sourceRef}</span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({type: 'note', id: note.id})}
                    className="p-1.5 text-slate-400 hover:text-rose-500"
                    aria-label="Delete note"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p
                  className={`text-sm leading-relaxed whitespace-pre-wrap break-words ${
                    note.kind === 'quote'
                      ? 'italic text-slate-800 dark:text-slate-200'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {note.content}
                </p>
                <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
                  <span>{note.createdAt.slice(0, 10)}</span>
                  {note.tags.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{note.tags.map((t) => `#${t}`).join(' ')}</span>
                    </>
                  )}
                  {note.linkedBrainNoteId && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-500">
                        {lang === 'uz' ? 'Ikkinchi miyaga ulangan' : 'Linked to Second Brain'}
                      </span>
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={lang === 'uz' ? 'Oʻchirishni tasdiqlang' : 'Confirm deletion'}
        description={
          lang === 'uz'
            ? 'Tanlangan qayd yoki xatchoʻp butunlay oʻchiriladi.'
            : 'This note or bookmark will be permanently removed.'
        }
        confirmLabel={lang === 'uz' ? 'Oʻchirish' : 'Delete'}
        cancelLabel={lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget?.type === 'note') onDeleteNote(deleteTarget.id);
          if (deleteTarget?.type === 'bm') onDeleteBookmark(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
