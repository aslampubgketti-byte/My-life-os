import React, {useMemo, useState} from 'react';
import {Plus, Search, Trash2} from 'lucide-react';
import {AppDataState, DecisionEntry, DecisionOption} from '../types';
import {genId, todayISO} from '../lib/utils';
import {copy} from '../lib/i18n';
import {Card, ConfirmDialog, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

export const DecisionJournalView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const today = todayISO();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending_review' | 'reviewed'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(state.decisions[0]?.id ?? null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Create form
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(today);
  const [context, setContext] = useState('');
  const [problem, setProblem] = useState('');
  const [options, setOptions] = useState<DecisionOption[]>([
    {id: 'opt-1', label: '', pros: '', cons: ''},
    {id: 'opt-2', label: '', pros: '', cons: ''},
  ]);
  const [chosenLabel, setChosenLabel] = useState('');
  const [reason, setReason] = useState('');
  const [expectedOutcome, setExpectedOutcome] = useState('');
  const [confidence, setConfidence] = useState('7');
  const [reviewDate, setReviewDate] = useState('');
  const [linkedGoalId, setLinkedGoalId] = useState('');
  const [linkedProjectId, setLinkedProjectId] = useState('');

  // Review draft
  const [actualOutcome, setActualOutcome] = useState('');
  const [wentWell, setWentWell] = useState('');
  const [wentWrong, setWentWrong] = useState('');
  const [unexpected, setUnexpected] = useState('');
  const [lessons, setLessons] = useState('');
  const [improvements, setImprovements] = useState('');

  const selected = state.decisions.find((d) => d.id === selectedId) ?? null;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...state.decisions]
      .filter((d) => (filter === 'all' ? true : filter === 'reviewed' ? Boolean(d.review) : !d.review))
      .filter((d) => !q || d.title.toLowerCase().includes(q) || d.problem.toLowerCase().includes(q) || d.reason.toLowerCase().includes(q))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.decisions, search, filter]);

  const insights = useMemo(() => {
    const total = state.decisions.length;
    const reviewed = state.decisions.filter((d) => Boolean(d.review)).length;
    const avgConf = total > 0 ? (state.decisions.reduce((s, d) => s + d.confidence, 0) / total).toFixed(1) : '—';
    const due = state.decisions.filter((d) => !d.review && d.reviewDate && d.reviewDate <= today).length;
    return {total, reviewed, avgConf, due};
  }, [state.decisions, today]);

  const saveDecision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !chosenLabel.trim()) return;
    const now = new Date().toISOString();
    const entry: DecisionEntry = {
      id: genId('dec'),
      title: title.trim(),
      date,
      context: context.trim(),
      problem: problem.trim(),
      options: options.filter((o) => o.label.trim()),
      expectedOutcome: expectedOutcome.trim(),
      chosenOptionLabel: chosenLabel.trim(),
      reason: reason.trim(),
      confidence: Math.min(10, Math.max(1, Number(confidence) || 5)),
      reviewDate: reviewDate || undefined,
      linkedGoalId: linkedGoalId || undefined,
      linkedProjectId: linkedProjectId || undefined,
      createdAt: now,
      updatedAt: now,
    };
    onUpdate((prev) => ({...prev, decisions: [entry, ...prev.decisions]}));
    setSelectedId(entry.id);
    setTitle('');
    setContext('');
    setProblem('');
    setChosenLabel('');
    setReason('');
    setExpectedOutcome('');
    setSheetOpen(false);
  };

  const openDecision = (d: DecisionEntry) => {
    setSelectedId(d.id);
    setActualOutcome(d.review?.actualOutcome ?? '');
    setWentWell(d.review?.wentWell ?? '');
    setWentWrong(d.review?.wentWrong ?? '');
    setUnexpected(d.review?.unexpectedFactors ?? '');
    setLessons(d.review?.lessonsLearned ?? '');
    setImprovements(d.review?.improvements ?? '');
  };

  const saveReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const now = new Date().toISOString();
    onUpdate((prev) => ({
      ...prev,
      decisions: prev.decisions.map((d) =>
        d.id === selected.id
          ? {
              ...d,
              updatedAt: now,
              review: {
                reviewedAt: now,
                actualOutcome: actualOutcome.trim(),
                wentWell: wentWell.trim(),
                wentWrong: wentWrong.trim(),
                unexpectedFactors: unexpected.trim(),
                lessonsLearned: lessons.trim(),
                improvements: improvements.trim(),
              },
            }
          : d,
      ),
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? 'Qarorlar tahlili tarixiy tajribadan oʻrganish uchun (kelajakni bashorat qilmaydi)'
              : 'Reflect on decisions from real outcomes — no fake predictions'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
            {lang === 'uz' ? 'Qarorlar kundaligi' : 'Decision Journal'}
          </h1>
        </div>
        <button type="button" onClick={() => setSheetOpen(true)} className={primaryBtnCls}>
          <Plus className="w-4 h-4" />
          {lang === 'uz' ? 'Qaror yozish' : 'Record decision'}
        </button>
      </div>

      {/* Honest Insights Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4"><p className="text-xs text-slate-500">{lang === 'uz' ? 'Jami qarorlar' : 'Recorded'}</p><p className="text-xl font-bold tabular-nums mt-1">{insights.total}</p></Card>
        <Card className="p-4"><p className="text-xs text-slate-500">{lang === 'uz' ? 'Tahlil qilingan' : 'Reviewed'}</p><p className="text-xl font-bold tabular-nums mt-1">{insights.reviewed}</p></Card>
        <Card className="p-4"><p className="text-xs text-slate-500">{lang === 'uz' ? 'Oʻrtacha ishonch' : 'Avg confidence'}</p><p className="text-xl font-bold tabular-nums mt-1">{insights.avgConf}/10</p></Card>
        <Card className="p-4"><p className="text-xs text-slate-500">{lang === 'uz' ? 'Tahlil muddati kelgan' : 'Due for review'}</p><p className="text-xl font-bold tabular-nums mt-1">{insights.due}</p></Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-5 overflow-hidden">
          <div className="p-3 border-b border-slate-100 dark:border-[#262C36] space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input className={`${inputCls} pl-9 h-[38px] text-xs`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t.search} />
            </div>
            <div className="flex gap-1.5">
              {([['all', lang === 'uz' ? 'Barchasi' : 'All'], ['pending_review', lang === 'uz' ? 'Kutilmoqda' : 'Pending'], ['reviewed', lang === 'uz' ? 'Tahlil qilingan' : 'Reviewed']] as const).map(([id, lbl]) => (
                <button key={id} type="button" onClick={() => setFilter(id)} className={`px-2.5 py-1 rounded-lg text-xs cursor-pointer ${filter === id ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400'}`}>
                  {lbl}
                </button>
              ))}
            </div>
          </div>
          {filtered.length === 0 ? (
            <EmptyState title={t.noData} />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-[#262C36]">
              {filtered.map((d) => (
                <li key={d.id}>
                  <button
                    type="button"
                    onClick={() => openDecision(d)}
                    className={`w-full px-4 py-3 text-left cursor-pointer ${d.id === selectedId ? 'bg-[#14532D]/10 dark:bg-emerald-500/15' : 'hover:bg-slate-50 dark:hover:bg-white/[0.02]'}`}
                  >
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{d.title}</p>
                    <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                      {d.date} · {d.confidence}/10 · {d.review ? (lang === 'uz' ? 'Tahlil qilingan' : 'Reviewed') : lang === 'uz' ? 'Kutilmoqda' : 'Open'}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-7 p-5 space-y-4">
          {!selected ? (
            <EmptyState title={lang === 'uz' ? 'Qarorni tanlang' : 'Select a decision'} />
          ) : (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{selected.title}</h2>
                  <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                    {selected.date} · {lang === 'uz' ? 'Ishonch' : 'Confidence'}: {selected.confidence}/10
                    {selected.reviewDate ? ` · ${lang === 'uz' ? 'Koʻrib chiqish' : 'Review'}: ${selected.reviewDate}` : ''}
                  </p>
                </div>
                <button type="button" onClick={() => setDeleteId(selected.id)} className="p-2 text-slate-400 hover:text-red-700 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
              </div>
              <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                {selected.problem && <p><strong>{lang === 'uz' ? 'Muammo:' : 'Problem:'}</strong> {selected.problem}</p>}
                {selected.context && <p><strong>{lang === 'uz' ? 'Kontekst:' : 'Context:'}</strong> {selected.context}</p>}
                <p><strong>{lang === 'uz' ? 'Tanlangan variant:' : 'Chosen option:'}</strong> {selected.chosenOptionLabel}</p>
                {selected.reason && <p><strong>{lang === 'uz' ? 'Sabab:' : 'Reason:'}</strong> {selected.reason}</p>}
                {selected.expectedOutcome && <p><strong>{lang === 'uz' ? 'Kutilgan natija:' : 'Expected outcome:'}</strong> {selected.expectedOutcome}</p>}
              </div>

              {selected.options.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selected.options.map((opt) => (
                    <div key={opt.id} className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] text-xs space-y-1">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{opt.label}</p>
                      {opt.pros && <p className="text-[#14532D] dark:text-emerald-400">+ {opt.pros}</p>}
                      {opt.cons && <p className="text-red-700 dark:text-red-400">− {opt.cons}</p>}
                    </div>
                  ))}
                </div>
              )}

              {/* Post-Decision Review Form */}
              <form onSubmit={saveReview} className="space-y-3 pt-3 border-t border-slate-100 dark:border-[#262C36]">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'uz' ? 'Natija tahlili (Review)' : 'Post-Decision Review'}
                </h3>
                <div><label className={labelCls}>{lang === 'uz' ? 'Haqiqiy natija' : 'Actual outcome'}</label><textarea className={`${inputCls} min-h-[56px]`} value={actualOutcome} onChange={(e) => setActualOutcome(e.target.value)} /></div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div><label className={labelCls}>{lang === 'uz' ? 'Nima yaxshi oʻtdi' : 'What went well'}</label><textarea className={`${inputCls} min-h-[56px]`} value={wentWell} onChange={(e) => setWentWell(e.target.value)} /></div>
                  <div><label className={labelCls}>{lang === 'uz' ? 'Nima notoʻgʻri ketdi' : 'What went wrong'}</label><textarea className={`${inputCls} min-h-[56px]`} value={wentWrong} onChange={(e) => setWentWrong(e.target.value)} /></div>
                </div>
                <div><label className={labelCls}>{lang === 'uz' ? 'Kutilmagan omillar' : 'Unexpected factors'}</label><input className={inputCls} value={unexpected} onChange={(e) => setUnexpected(e.target.value)} /></div>
                <div><label className={labelCls}>{lang === 'uz' ? 'Olingan saboqlar' : 'Lessons learned'}</label><textarea className={`${inputCls} min-h-[56px]`} value={lessons} onChange={(e) => setLessons(e.target.value)} /></div>
                <div><label className={labelCls}>{lang === 'uz' ? 'Keyingi safar nima yaxshilanadi' : 'What could be improved'}</label><input className={inputCls} value={improvements} onChange={(e) => setImprovements(e.target.value)} /></div>
                <button type="submit" className={primaryBtnCls}>{lang === 'uz' ? 'Tahlilni saqlash' : 'Save review'}</button>
              </form>
            </>
          )}
        </Card>
      </div>

      {/* Record Decision Sheet */}
      <Sheet open={sheetOpen} title={lang === 'uz' ? 'Yangi qaror yozish' : 'Record Decision'} onClose={() => setSheetOpen(false)}>
        <form onSubmit={saveDecision} className="space-y-3">
          <div><label className={labelCls}>{lang === 'uz' ? 'Qaror sarlavhasi' : 'Title'} *</label><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Sana' : 'Date'}</label><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Qayta koʻrish sanasi' : 'Review date'}</label><input type="date" className={inputCls} value={reviewDate} onChange={(e) => setReviewDate(e.target.value)} /></div>
          </div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Hal qilinayotgan muammo' : 'Problem being solved'}</label><input className={inputCls} value={problem} onChange={(e) => setProblem(e.target.value)} /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Kontekst' : 'Context'}</label><textarea className={`${inputCls} min-h-[54px]`} value={context} onChange={(e) => setContext(e.target.value)} /></div>
          <div className="space-y-2">
            <label className={labelCls}>{lang === 'uz' ? 'Mavjud variantlar' : 'Options (pros / cons)'}</label>
            {options.map((o, idx) => (
              <div key={o.id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] space-y-1.5">
                <input className={`${inputCls} h-[36px] text-xs`} placeholder={`Option ${idx + 1}`} value={o.label} onChange={(e) => setOptions((prev) => prev.map((x) => (x.id === o.id ? {...x, label: e.target.value} : x)))} />
                <div className="grid grid-cols-2 gap-1.5">
                  <input className={`${inputCls} h-[34px] text-xs`} placeholder={lang === 'uz' ? '+ Afzallik' : '+ Pros'} value={o.pros} onChange={(e) => setOptions((prev) => prev.map((x) => (x.id === o.id ? {...x, pros: e.target.value} : x)))} />
                  <input className={`${inputCls} h-[34px] text-xs`} placeholder={lang === 'uz' ? '− Kamchilik' : '− Cons'} value={o.cons} onChange={(e) => setOptions((prev) => prev.map((x) => (x.id === o.id ? {...x, cons: e.target.value} : x)))} />
                </div>
              </div>
            ))}
          </div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Tanlangan variant' : 'Chosen option'} *</label><input className={inputCls} value={chosenLabel} onChange={(e) => setChosenLabel(e.target.value)} required /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Sabab' : 'Reason'}</label><textarea className={`${inputCls} min-h-[54px]`} value={reason} onChange={(e) => setReason(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Kutilgan natija' : 'Expected outcome'}</label><input className={inputCls} value={expectedOutcome} onChange={(e) => setExpectedOutcome(e.target.value)} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Ishonch (1–10)' : 'Confidence (1–10)'}</label><input type="number" min={1} max={10} className={inputCls} value={confidence} onChange={(e) => setConfidence(e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Maqsadga bogʻlash' : 'Link goal'}</label>
              <select className={inputCls} value={linkedGoalId} onChange={(e) => setLinkedGoalId(e.target.value)}><option value="">—</option>{state.goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}</select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Loyihaga bogʻlash' : 'Link project'}</label>
              <select className={inputCls} value={linkedProjectId} onChange={(e) => setLinkedProjectId(e.target.value)}><option value="">—</option>{state.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            </div>
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setSheetOpen(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleteId)}
        title={t.delete}
        description={t.confirmDelete}
        confirmLabel={t.delete}
        cancelLabel={t.cancel}
        destructive
        onConfirm={() => {
          if (deleteId) {
            onUpdate((prev) => ({...prev, decisions: prev.decisions.filter((d) => d.id !== deleteId)}));
            setSelectedId(null);
            setDeleteId(null);
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
