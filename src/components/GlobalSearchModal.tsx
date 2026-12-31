import React, {useMemo, useRef, useState} from 'react';
import {Clock, Search, X} from 'lucide-react';
import {AppDataState, NavSection} from '../types';
import {formatUZS} from '../lib/utils';
import {GlassIconButton, inputCls, useDialogA11y, usePresence} from './ui';

interface Props {
  open: boolean;
  state: AppDataState;
  onClose: () => void;
  onNavigate: (section: NavSection) => void;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

type SearchCat =
  | 'all'
  | 'tasks'
  | 'brain'
  | 'books'
  | 'skills'
  | 'projects'
  | 'decisions'
  | 'notes'
  | 'journal'
  | 'learning'
  | 'exercises'
  | 'goals'
  | 'finance'
  | 'archive'
  | 'timeline'
  | 'qaza'
  | 'wellbeing'
  | 'safeMode'
  | 'reminders';

interface SearchResult {
  id: string;
  cat: Exclude<SearchCat, 'all'>;
  title: string;
  subtitle: string;
  date?: string;
  target: NavSection;
}

export const GlobalSearchModal: React.FC<Props> = ({open, state, onClose, onNavigate, onUpdate}) => {
  const lang = state.settings.language;
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<SearchCat>('all');
  const [dateFilter, setDateFilter] = useState('');
  const panelRef = useRef<HTMLDivElement | null>(null);
  const {rendered, closing} = usePresence(open, 170);

  useDialogA11y({open, onClose, containerRef: panelRef});

  const allItems = useMemo<SearchResult[]>(() => {
    const out: SearchResult[] = [];
    for (const t of state.tasks) {
      out.push({id: t.id, cat: 'tasks', title: t.title, subtitle: t.notes || t.category, date: t.date, target: 'tasks'});
    }
    for (const bn of state.brainNotes) {
      out.push({id: bn.id, cat: 'brain', title: bn.title, subtitle: `${bn.category} ${bn.tags.join(' ')} ${bn.content.slice(0, 120)}`, date: bn.updatedAt.slice(0, 10), target: 'brain'});
    }
    for (const b of state.books) {
      out.push({id: b.id, cat: 'books', title: b.title, subtitle: `${b.author} ${b.category ?? ''} ${b.notes}`, date: b.completedDate ?? b.updatedAt.slice(0, 10), target: 'reading'});
    }
    for (const sk of state.skills) {
      out.push({id: sk.id, cat: 'skills', title: sk.name, subtitle: `${sk.level} ${sk.description}`, target: 'skills'});
    }
    for (const p of state.projects) {
      out.push({id: p.id, cat: 'projects', title: p.name, subtitle: `${p.status} ${p.category} ${p.description}`, date: p.deadline, target: 'projects'});
    }
    for (const d of state.decisions) {
      out.push({id: d.id, cat: 'decisions', title: d.title, subtitle: `${d.chosenOptionLabel} ${d.problem}`, date: d.date, target: 'decisions'});
    }
    for (const q of state.quickCaptures) {
      out.push({id: q.id, cat: 'notes', title: q.title, subtitle: q.content || q.category, date: q.date, target: 'dashboard'});
    }
    for (const j of state.journalEntries) {
      out.push({id: j.id, cat: 'journal', title: `${lang === 'uz' ? 'Kundalik' : 'Journal'} ${j.date}`, subtitle: `${j.accomplished} ${j.learned} ${j.freeNote}`, date: j.date, target: 'journal'});
    }
    for (const v of state.englishVocab) {
      out.push({id: v.id, cat: 'learning', title: `${v.word} — ${v.translation}`, subtitle: `${v.level} · ${v.example}`, target: 'learning'});
    }
    for (const a of state.arabicVocab) {
      out.push({id: a.id, cat: 'learning', title: `${a.arabic} (${a.translation})`, subtitle: a.transliteration, target: 'learning'});
    }
    for (const n of state.islamicNotes) {
      out.push({id: n.id, cat: 'learning', title: n.title, subtitle: `${n.reference} ${n.content}`, date: n.date, target: 'learning'});
    }
    for (const g of state.generalTopics) {
      out.push({id: g.id, cat: 'learning', title: g.title, subtitle: `${g.category} ${g.notes}`, target: 'learning'});
    }
    for (const wd of state.englishAcademy.writingDrafts) {
      out.push({id: wd.id, cat: 'learning', title: wd.title, subtitle: `${wd.level} ${wd.kind} ${wd.currentText.slice(0, 100)}`, date: wd.updatedAt.slice(0, 10), target: 'englishAcademy'});
    }
    for (const sp of state.englishAcademy.speakingSessions) {
      out.push({id: sp.id, cat: 'learning', title: sp.topic, subtitle: `${sp.level} ${sp.mode} ${sp.transcript.slice(0, 100)}`, date: sp.date, target: 'englishAcademy'});
    }
    for (const ex of state.exercises) {
      out.push({id: ex.id, cat: 'exercises', title: ex.name, subtitle: ex.category, target: 'fitness'});
    }
    for (const gl of state.goals) {
      out.push({id: gl.id, cat: 'goals', title: gl.title, subtitle: gl.notes || gl.area, date: gl.deadline, target: 'goals'});
    }
    for (const tx of state.transactions) {
      out.push({id: tx.id, cat: 'finance', title: `${tx.description || tx.category} (${formatUZS(tx.amount)})`, subtitle: tx.type, date: tx.date, target: 'finance'});
    }
    for (const ast of state.assets) {
      out.push({id: ast.id, cat: 'finance', title: `${ast.name} (${ast.estimatedValue} ${ast.currency})`, subtitle: ast.category, date: ast.recordedDate, target: 'finance'});
    }
    for (const af of state.archiveFiles) {
      out.push({id: af.id, cat: 'archive', title: af.name, subtitle: `${af.folder} ${af.description} ${af.tags.join(' ')}`, date: af.importedAt.slice(0, 10), target: 'archive'});
    }
    for (const tl of state.timelineEntries) {
      out.push({id: tl.id, cat: 'timeline', title: tl.title, subtitle: `${tl.category} ${tl.description}`, date: tl.date, target: 'timeline'});
    }
    for (const ql of state.qaza.logs) {
      out.push({id: ql.id, cat: 'qaza', title: `Qaza: ${ql.prayer} (+${ql.count})`, subtitle: ql.notes || '', date: ql.date, target: 'qaza'});
    }
    for (const app of state.digitalWellbeing.apps) {
      out.push({id: app.id, cat: 'wellbeing', title: app.appName, subtitle: `${app.category ?? ''} ${app.packageName ?? ''}`, target: 'wellbeing'});
    }
    for (const kw of state.safeMode.keywords) {
      out.push({id: kw.id, cat: 'safeMode', title: kw.term, subtitle: kw.enabled ? 'enabled' : 'disabled', target: 'safeMode'});
    }
    for (const rem of state.reminders) {
      out.push({id: rem.id, cat: 'reminders', title: rem.title, subtitle: `${rem.category} ${rem.time}`, date: rem.date, target: 'reminders'});
    }
    return out;
  }, [state, lang]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allItems
      .filter((i) => cat === 'all' || i.cat === cat)
      .filter((i) => !dateFilter || i.date === dateFilter)
      .filter((i) => !q || i.title.toLowerCase().includes(q) || i.subtitle.toLowerCase().includes(q))
      .slice(0, 50);
  }, [allItems, query, cat, dateFilter]);

  if (!rendered) return null;

  const commitRecent = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    onUpdate((prev) => ({
      ...prev,
      recentSearches: [trimmed, ...prev.recentSearches.filter((x) => x !== trimmed)].slice(0, 8),
    }));
  };

  const openResult = (r: SearchResult) => {
    if (query.trim()) commitRecent(query);
    onNavigate(r.target);
    onClose();
  };

  const suggestions = lang === 'uz' ? ['Ingliz', 'Kitob', 'Loyiha', 'Qaror'] : ['English', 'Book', 'Project', 'Decision'];

  return (
    <div
      className={`fixed inset-0 z-50 glass-scrim flex items-start justify-center p-4 pt-12 sm:pt-16 ${
        closing ? 'animate-fade-out' : 'animate-fade-in'
      }`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'uz' ? 'Global qidiruv' : 'Global search'}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`w-full max-w-2xl max-h-[84dvh] flex flex-col rounded-[24px] glass-elevated overflow-hidden ${
          closing ? 'animate-dialog-out' : 'animate-dialog-in'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-[var(--lg-border)] space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[var(--lg-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label={lang === 'uz' ? 'Qidiruv maydoni' : 'Search all modules'}
                className={`${inputCls} pl-10`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={lang === 'uz' ? 'Barcha boʻlimlar boʻyicha qidirish (oflayn)...' : 'Search all modules offline...'}
                autoFocus
              />
            </div>
            <GlassIconButton
              size="md"
              label={lang === 'uz' ? 'Yopish' : 'Close'}
              onClick={onClose}
            >
              <X className="w-5 h-5" />
            </GlassIconButton>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(
              [
                ['all', lang === 'uz' ? 'Barchasi' : 'All'],
                ['tasks', lang === 'uz' ? 'Vazifa' : 'Tasks'],
                ['brain', lang === 'uz' ? 'Miya' : 'Brain'],
                ['books', lang === 'uz' ? 'Kitob' : 'Books'],
                ['skills', lang === 'uz' ? 'Koʻnikma' : 'Skills'],
                ['projects', lang === 'uz' ? 'Loyiha' : 'Projects'],
                ['decisions', lang === 'uz' ? 'Qaror' : 'Decisions'],
                ['goals', lang === 'uz' ? 'Maqsad' : 'Goals'],
                ['finance', lang === 'uz' ? 'Moliya' : 'Finance'],
                ['archive', lang === 'uz' ? 'Arxiv' : 'Archive'],
                ['timeline', lang === 'uz' ? 'Tarix' : 'Timeline'],
                ['learning', lang === 'uz' ? 'Ilm' : 'Learning'],
                ['journal', lang === 'uz' ? 'Kundalik' : 'Journal'],
                ['qaza', lang === 'uz' ? 'Qazo' : 'Qaza'],
                ['wellbeing', lang === 'uz' ? 'Telefon' : 'Wellbeing'],
                ['safeMode', lang === 'uz' ? 'Xavfsiz' : 'Safe Mode'],
                ['reminders', lang === 'uz' ? 'Eslatma' : 'Alerts'],
              ] as [SearchCat, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setCat(id)}
                className={`min-h-[30px] px-2.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-all active:scale-95 cursor-pointer ${
                  cat === id
                    ? 'glass-btn-primary border border-[var(--lg-accent-border)]'
                    : 'glass-surface-subtle text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-end gap-2">
            <input
              type="date"
              aria-label={lang === 'uz' ? 'Sana boʻyicha filtrlash' : 'Filter by date'}
              className="h-[30px] px-2 rounded-lg text-xs border border-slate-200 dark:border-white/[0.09] bg-transparent"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
          </div>
        </div>

        <div className="p-4 overflow-y-auto space-y-4">
          {!query && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {suggestions.map((s) => (
                  <button key={s} type="button" onClick={() => setQuery(s)} className="px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/[0.09] hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer">
                    {s}
                  </button>
                ))}
              </div>
              {state.recentSearches.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {lang === 'uz' ? 'Soʻnggi qidiruvlar' : 'Recent'}</span>
                    <button type="button" onClick={() => onUpdate((prev) => ({...prev, recentSearches: []}))} className="hover:underline cursor-pointer">
                      {lang === 'uz' ? 'Tozalash' : 'Clear'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {state.recentSearches.map((rs) => (
                      <button key={rs} type="button" onClick={() => setQuery(rs)} className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                        {rs}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {results.length === 0 ? (
            <p className="text-sm text-center text-slate-500 py-8">{lang === 'uz' ? 'Hech narsa topilmadi.' : 'No matching records.'}</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.08]">
              {results.map((r) => (
                <li key={`${r.cat}-${r.id}`}>
                  <button type="button" onClick={() => openResult(r)} className="w-full py-3 text-left hover:bg-slate-50 dark:hover:bg-white/[0.02] px-2 rounded-lg cursor-pointer">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{r.title}</p>
                    <p className="text-xs text-slate-500 truncate mt-0.5 tabular-nums">
                      {r.cat}
                      {r.date ? ` · ${r.date}` : ''}
                      {r.subtitle ? ` · ${r.subtitle}` : ''}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
