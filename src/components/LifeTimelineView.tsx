import React, {useMemo, useState} from 'react';
import {Plus, RefreshCw, Trash2, Upload} from 'lucide-react';
import {AppDataState, TimelineCategory, TimelineEntry} from '../types';
import {genId, todayISO} from '../lib/utils';
import {copy} from '../lib/i18n';
import {Card, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

const TL_CATS: {id: TimelineCategory; uz: string; en: string}[] = [
  {id: 'event', uz: 'Muhim voqea', en: 'Event'},
  {id: 'achievement', uz: 'Yutuq', en: 'Achievement'},
  {id: 'goal', uz: 'Tugatilgan maqsad', en: 'Goal'},
  {id: 'project', uz: 'Tugatilgan loyiha', en: 'Project'},
  {id: 'skill', uz: 'Koʻnikma', en: 'Skill'},
  {id: 'book', uz: 'Oʻqilgan kitob', en: 'Book'},
  {id: 'lesson', uz: 'Muhim saboq', en: 'Lesson'},
  {id: 'milestone', uz: 'Shaxsiy bosqich', en: 'Milestone'},
  {id: 'memory', uz: 'Xotira', en: 'Memory'},
];

export const LifeTimelineView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const today = todayISO();

  const [viewMode, setViewMode] = useState<'yearly' | 'monthly' | 'daily' | 'category'>('yearly');
  const [selectedYear, setSelectedYear] = useState(today.slice(0, 4));
  const [catFilter, setCatFilter] = useState<'all' | TimelineCategory>('all');
  const [syncMsg, setSyncMsg] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(today);
  const [category, setCategory] = useState<TimelineCategory>('achievement');
  const [tags, setTags] = useState('');
  const [relatedGoalId, setRelatedGoalId] = useState('');
  const [relatedProjectId, setRelatedProjectId] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(undefined);

  const years = useMemo(() => {
    const s = new Set([today.slice(0, 4)]);
    for (const e of state.timelineEntries) s.add(e.date.slice(0, 4));
    return Array.from(s).sort((a, b) => b.localeCompare(a));
  }, [state.timelineEntries, today]);

  const filtered = useMemo(() => {
    return [...state.timelineEntries]
      .filter((e) => (viewMode === 'yearly' ? e.date.startsWith(selectedYear) : true))
      .filter((e) => catFilter === 'all' || e.category === catFilter)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.timelineEntries, viewMode, selectedYear, catFilter]);

  const annualSummary = useMemo(() => {
    const entries = state.timelineEntries.filter((e) => e.date.startsWith(selectedYear));
    const count = (c: TimelineCategory) => entries.filter((e) => e.category === c).length;
    return {
      total: entries.length,
      achievements: count('achievement'),
      goals: count('goal'),
      projects: count('project'),
      skills: count('skill'),
      books: count('book'),
      lessons: count('lesson'),
    };
  }, [state.timelineEntries, selectedYear]);

  // Deduplicated import from real completed items across the app
  const syncCompletedMilestones = () => {
    const existingKeys = new Set(state.timelineEntries.map((e) => e.sourceKey).filter(Boolean));
    const additions: TimelineEntry[] = [];
    const now = new Date().toISOString();

    for (const p of state.projects) {
      const key = `project:${p.id}`;
      if (p.status === 'completed' && !existingKeys.has(key)) {
        additions.push({
          id: genId('tl'),
          title: p.name,
          description: p.expectedOutcome || p.description,
          date: p.updatedAt.slice(0, 10),
          category: 'project',
          relatedProjectId: p.id,
          tags: [p.category].filter(Boolean),
          sourceKey: key,
          createdAt: now,
        });
      }
    }
    for (const b of state.books) {
      const done = b.status === 'completed' || (b.totalPages > 0 && b.pagesRead >= b.totalPages);
      const key = `book:${b.id}`;
      if (done && !existingKeys.has(key)) {
        additions.push({
          id: genId('tl'),
          title: b.title,
          description: b.author ? `${b.author} (${b.totalPages} p)` : `${b.totalPages} p`,
          date: b.completedDate || b.updatedAt.slice(0, 10),
          category: 'book',
          tags: [b.category || 'reading'],
          sourceKey: key,
          createdAt: now,
        });
      }
    }
    for (const g of state.goals) {
      const done = g.milestones.length > 0 && g.milestones.every((m) => m.completed);
      const key = `goal:${g.id}`;
      if (done && !existingKeys.has(key)) {
        additions.push({
          id: genId('tl'),
          title: g.title,
          description: g.notes,
          date: today,
          category: 'goal',
          relatedGoalId: g.id,
          tags: [g.area],
          sourceKey: key,
          createdAt: now,
        });
      }
    }
    for (const sk of state.skills) {
      const done = sk.stages.length > 0 && sk.stages.every((st) => st.completed);
      const key = `skill:${sk.id}`;
      if (done && !existingKeys.has(key)) {
        additions.push({
          id: genId('tl'),
          title: sk.name,
          description: sk.description,
          date: sk.updatedAt.slice(0, 10),
          category: 'skill',
          tags: [sk.level],
          sourceKey: key,
          createdAt: now,
        });
      }
    }

    if (additions.length > 0) {
      onUpdate((prev) => ({...prev, timelineEntries: [...additions, ...prev.timelineEntries]}));
      setSyncMsg(lang === 'uz' ? `${additions.length} ta tugatilgan yutuq qoʻshildi.` : `Added ${additions.length} completed record(s).`);
    } else {
      setSyncMsg(lang === 'uz' ? 'Yangi tugatilgan yutuq topilmadi.' : 'Timeline is already up to date.');
    }
  };

  const handleImg = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.length < 300_000) setImageDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const saveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const item: TimelineEntry = {
      id: genId('tl'),
      title: title.trim(),
      description: description.trim(),
      date,
      category,
      imageDataUrl,
      relatedGoalId: relatedGoalId || undefined,
      relatedProjectId: relatedProjectId || undefined,
      tags: tags.split(',').map((x) => x.trim()).filter(Boolean),
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({...prev, timelineEntries: [item, ...prev.timelineEntries]}));
    setTitle('');
    setDescription('');
    setTags('');
    setImageDataUrl(undefined);
    setSheetOpen(false);
  };

  // Grouping label
  const grouped = useMemo(() => {
    const map = new Map<string, TimelineEntry[]>();
    for (const item of filtered) {
      const key =
        viewMode === 'yearly'
          ? item.date.slice(0, 7)
          : viewMode === 'monthly'
          ? item.date.slice(0, 7)
          : viewMode === 'category'
          ? item.category
          : item.date;
      const arr = map.get(key) ?? [];
      arr.push(item);
      map.set(key, arr);
    }
    return Array.from(map.entries());
  }, [filtered, viewMode]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Faqat haqiqiy saqlangan voqealar va yutuqlar xronologiyasi' : 'Chronological history of real milestones & events'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
            {lang === 'uz' ? 'Hayot xronologiyasi' : 'Life Timeline'}
          </h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button type="button" onClick={syncCompletedMilestones} className={secondaryBtnCls}>
            <RefreshCw className="w-4 h-4" />
            {lang === 'uz' ? 'Yutuqlarni tortish' : 'Sync completed'}
          </button>
          <button type="button" onClick={() => setSheetOpen(true)} className={primaryBtnCls}>
            <Plus className="w-4 h-4" />
            {lang === 'uz' ? 'Voqea qoʻshish' : 'Add entry'}
          </button>
        </div>
      </div>

      {syncMsg && (
        <div className="p-3 rounded-xl bg-[#14532D]/10 dark:bg-emerald-500/15 text-xs text-[#14532D] dark:text-emerald-300">
          {syncMsg}
        </div>
      )}

      {/* Annual Summary */}
      <Card className="p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {selectedYear} {lang === 'uz' ? 'yillik xulosa' : 'Annual Summary'}
          </h2>
          <select className="h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-[#262C36] bg-transparent text-xs" value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-xs">
          {[
            [lang === 'uz' ? 'Yutuq' : 'Achievements', annualSummary.achievements],
            [lang === 'uz' ? 'Maqsad' : 'Goals', annualSummary.goals],
            [lang === 'uz' ? 'Loyiha' : 'Projects', annualSummary.projects],
            [lang === 'uz' ? 'Koʻnikma' : 'Skills', annualSummary.skills],
            [lang === 'uz' ? 'Kitob' : 'Books', annualSummary.books],
            [lang === 'uz' ? 'Saboq' : 'Lessons', annualSummary.lessons],
          ].map(([lbl, val]) => (
            <div key={String(lbl)} className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03]">
              <p className="font-bold text-base tabular-nums">{val}</p>
              <p className="text-[10px] text-slate-500">{lbl}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-white/5">
          {([['yearly', lang === 'uz' ? 'Yillik' : 'Yearly'], ['monthly', lang === 'uz' ? 'Oylik' : 'Monthly'], ['daily', lang === 'uz' ? 'Kunlik' : 'Daily'], ['category', lang === 'uz' ? 'Tur' : 'Category']] as const).map(([id, lbl]) => (
            <button key={id} type="button" onClick={() => setViewMode(id)} className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${viewMode === id ? 'bg-white dark:bg-[#161B22] shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}>
              {lbl}
            </button>
          ))}
        </div>
        <select className={`${inputCls} w-auto h-[36px] text-xs`} value={catFilter} onChange={(e) => setCatFilter(e.target.value as 'all' | TimelineCategory)}>
          <option value="all">{lang === 'uz' ? 'Barcha turlar' : 'All categories'}</option>
          {TL_CATS.map((c) => <option key={c.id} value={c.id}>{lang === 'uz' ? c.uz : c.en}</option>)}
        </select>
      </div>

      {/* Grouped Timeline */}
      {grouped.length === 0 ? (
        <Card><EmptyState title={t.noData} /></Card>
      ) : (
        <div className="space-y-4">
          {grouped.map(([groupKey, items]) => (
            <div key={groupKey} className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 px-1 tabular-nums">{groupKey}</h3>
              <Card className="divide-y divide-slate-100 dark:divide-[#262C36]">
                {items.map((item) => {
                  const cat = TL_CATS.find((c) => c.id === item.category);
                  return (
                    <div key={item.id} className="p-4 flex items-start gap-3">
                      {item.imageDataUrl && <img src={item.imageDataUrl} alt={item.title} className="w-12 h-12 rounded-xl object-cover shrink-0" />}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{item.title}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                          {item.date} · {lang === 'uz' ? cat?.uz : cat?.en}
                          {item.tags.length > 0 ? ` · #${item.tags.join(' #')}` : ''}
                        </p>
                        {item.description && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{item.description}</p>}
                      </div>
                      <button type="button" onClick={() => onUpdate((prev) => ({...prev, timelineEntries: prev.timelineEntries.filter((x) => x.id !== item.id)}))} className="p-1.5 text-slate-400 hover:text-red-700 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  );
                })}
              </Card>
            </div>
          ))}
        </div>
      )}

      <Sheet open={sheetOpen} title={lang === 'uz' ? 'Yangi tarixiy voqea' : 'Add Timeline Entry'} onClose={() => setSheetOpen(false)}>
        <form onSubmit={saveEntry} className="space-y-3.5">
          <div><label className={labelCls}>{lang === 'uz' ? 'Sarlavha' : 'Title'} *</label><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Sana' : 'Date'}</label><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Turi' : 'Category'}</label>
              <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as TimelineCategory)}>
                {TL_CATS.map((c) => <option key={c.id} value={c.id}>{lang === 'uz' ? c.uz : c.en}</option>)}
              </select>
            </div>
          </div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Tavsif' : 'Description'}</label><textarea className={`${inputCls} min-h-[68px]`} value={description} onChange={(e) => setDescription(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Maqsad' : 'Related goal'}</label><select className={inputCls} value={relatedGoalId} onChange={(e) => setRelatedGoalId(e.target.value)}><option value="">—</option>{state.goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}</select></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Loyiha' : 'Related project'}</label><select className={inputCls} value={relatedProjectId} onChange={(e) => setRelatedProjectId(e.target.value)}><option value="">—</option>{state.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
          </div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Teglar' : 'Tags'}</label><input className={inputCls} value={tags} onChange={(e) => setTags(e.target.value)} placeholder="2026, yutuq" /></div>
          <label className={`${secondaryBtnCls} w-full cursor-pointer`}>
            <Upload className="w-4 h-4" />
            {imageDataUrl ? (lang === 'uz' ? 'Rasm biriktirildi' : 'Image attached') : (lang === 'uz' ? 'Rasm (ixtiyoriy)' : 'Optional image')}
            <input type="file" accept="image/*" className="hidden" onChange={handleImg} />
          </label>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setSheetOpen(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>
    </div>
  );
};
