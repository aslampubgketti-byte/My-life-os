import React, {useState} from 'react';
import {Check, Pencil, Plus, Trash2} from 'lucide-react';
import {AppDataState, GoalHorizon, LifeGoal} from '../types';
import {genId} from '../lib/utils';
import {copy} from '../lib/i18n';
import {Card, ConfirmDialog, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';
import {GlassVisualHero, GoalCategoryVisual} from './visuals';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

export const GoalsView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<LifeGoal | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});

  const [title, setTitle] = useState('');
  const [area, setArea] = useState<LifeGoal['area']>('education');
  const [horizon, setHorizon] = useState<GoalHorizon>('annual');
  const [deadline, setDeadline] = useState('');
  const [notes, setNotes] = useState('');

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setArea('education');
    setHorizon('annual');
    setDeadline('');
    setNotes('');
    setSheetOpen(true);
  };

  const openEdit = (g: LifeGoal) => {
    setEditing(g);
    setTitle(g.title);
    setArea(g.area);
    setHorizon(g.horizon ?? 'annual');
    setDeadline(g.deadline ?? '');
    setNotes(g.notes);
    setSheetOpen(true);
  };

  const saveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onUpdate((prev) => {
      if (editing) {
        return {
          ...prev,
          goals: prev.goals.map((g) =>
            g.id === editing.id
              ? {...g, title: title.trim(), area, horizon, deadline: deadline || undefined, notes: notes.trim()}
              : g,
          ),
        };
      }
      const next: LifeGoal = {
        id: genId('goal'),
        title: title.trim(),
        area,
        horizon,
        deadline: deadline || undefined,
        notes: notes.trim(),
        milestones: [],
        createdAt: new Date().toISOString(),
      };
      return {...prev, goals: [next, ...prev.goals]};
    });
    setSheetOpen(false);
  };

  const addMilestone = (goalId: string, e: React.FormEvent) => {
    e.preventDefault();
    const text = (milestoneInputs[goalId] ?? '').trim();
    if (!text) return;
    onUpdate((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId
          ? {...g, milestones: [...g.milestones, {id: genId('ms'), title: text, completed: false}]}
          : g,
      ),
    }));
    setMilestoneInputs((p) => ({...p, [goalId]: ''}));
  };

  const areaLabel = (a: LifeGoal['area']) => {
    const map = {
      education: lang === 'uz' ? 'Bilim va taʼlim' : 'Education',
      fitness: lang === 'uz' ? 'Jismoniy rivojlanish' : 'Fitness',
      finance: lang === 'uz' ? 'Moliya' : 'Finance',
      discipline: lang === 'uz' ? 'Xarakter va intizom' : 'Discipline',
      personal: lang === 'uz' ? 'Shaxsiy' : 'Personal',
    };
    return map[a];
  };

  return (
    <div className="space-y-5">
      <GlassVisualHero
        asset="goals"
        lang={lang}
        compact
        eyebrow={lang === 'uz' ? 'Strategik rejalashtirish' : 'Strategic Planning'}
        title={lang === 'uz' ? 'Maqsadlar va bosqichlar' : 'Goals & Milestones'}
        description={
          lang === 'uz'
            ? 'Katta maqsadlarni aniq bosqichlarga boʻling va real oʻsishingizni kuzating.'
            : 'Break long-term goals into concrete milestones and track real progress.'
        }
        actions={
          <button type="button" onClick={openNew} className={primaryBtnCls}>
            <Plus className="w-4 h-4" />
            {lang === 'uz' ? 'Maqsad qoʻshish' : 'Add goal'}
          </button>
        }
      />

      {state.goals.length === 0 ? (
        <Card>
          <EmptyState
            illustration="goals"
            title={lang === 'uz' ? 'Hali uzoq muddatli maqsadlar yoʻq' : 'No long-term goals yet'}
            description={lang === 'uz' ? 'Bir necha oylik yoki yillik maqsad yarating va bosqichlarini belgilang.' : 'Create multi-month or yearly goals and track progress.'}
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {state.goals.map((g) => {
            const done = g.milestones.filter((m) => m.completed).length;
            const total = g.milestones.length;
            const pct = total > 0 ? Math.round((done / total) * 100) : 0;
            return (
              <Card key={g.id} className="overflow-hidden p-0">
                <GoalCategoryVisual area={g.area} percent={pct} deadline={g.deadline} lang={lang} />
                <div className="p-5 space-y-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-[var(--lg-text)]">{g.title}</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {areaLabel(g.area)}
                      {g.deadline ? ` · ${g.deadline}` : ''} · {done}/{total} ({pct}%)
                    </p>
                  </div>
                  <div className="flex items-center shrink-0">
                    <button type="button" onClick={() => openEdit(g)} aria-label={t.edit} className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"><Pencil className="w-4 h-4" /></button>
                    <button type="button" onClick={() => setDeleteId(g.id)} aria-label={t.delete} className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-red-700 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>

                <div className="h-2 rounded-full bg-slate-100 dark:bg-white/5 overflow-hidden">
                  <div className="h-full rounded-full bg-[var(--lg-accent)] transition-all" style={{width: `${pct}%`}} />
                </div>

                {g.notes && <p className="text-xs text-slate-600 dark:text-slate-400">{g.notes}</p>}

                <ul className="space-y-2">
                  {g.milestones.map((m) => (
                    <li key={m.id} className="flex items-center gap-2.5 text-sm">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            goals: prev.goals.map((gl) =>
                              gl.id === g.id
                                ? {
                                    ...gl,
                                    milestones: gl.milestones.map((ms) =>
                                      ms.id === m.id ? {...ms, completed: !ms.completed} : ms,
                                    ),
                                  }
                                : gl,
                            ),
                          }))
                        }
                        className={`min-w-[26px] min-h-[26px] w-[26px] h-[26px] rounded-lg border flex items-center justify-center shrink-0 cursor-pointer ${
                          m.completed
                            ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                        aria-label={m.completed ? (lang === 'uz' ? `${m.title} — bajarilmagan deb belgilash` : `Mark ${m.title} incomplete`) : (lang === 'uz' ? `${m.title} — bajarildi deb belgilash` : `Mark ${m.title} complete`)}
                        aria-pressed={m.completed}
                      >
                        {m.completed && <Check className="w-3.5 h-3.5" />}
                      </button>
                      <span className={`flex-1 ${m.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'}`}>
                        {m.title}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            goals: prev.goals.map((gl) =>
                              gl.id === g.id
                                ? {...gl, milestones: gl.milestones.filter((ms) => ms.id !== m.id)}
                                : gl,
                            ),
                          }))
                        }
                        aria-label={t.delete}
                        className="text-slate-400 hover:text-red-700 cursor-pointer p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>

                <form onSubmit={(e) => addMilestone(g.id, e)} className="flex gap-2 pt-1">
                  <input
                    className={inputCls}
                    value={milestoneInputs[g.id] ?? ''}
                    onChange={(e) => setMilestoneInputs((p) => ({...p, [g.id]: e.target.value}))}
                    placeholder={lang === 'uz' ? 'Yangi kichik bosqich...' : 'Add milestone...'}
                  />
                  <button
                    type="submit"
                    aria-label={lang === 'uz' ? 'Bosqich qoʻshish' : 'Add milestone'}
                    className={secondaryBtnCls}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </form>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Sheet open={sheetOpen} title={editing ? t.edit : lang === 'uz' ? 'Yangi maqsad' : 'New Goal'} onClose={() => setSheetOpen(false)}>
        <form onSubmit={saveGoal} className="space-y-4">
          <div><label className={labelCls}>{lang === 'uz' ? 'Maqsad nomi' : 'Title'} *</label><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} required /></div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Yoʻnalish' : 'Area'}</label>
              <select className={inputCls} value={area} onChange={(e) => setArea(e.target.value as LifeGoal['area'])}>
                <option value="education">{areaLabel('education')}</option>
                <option value="fitness">{areaLabel('fitness')}</option>
                <option value="finance">{areaLabel('finance')}</option>
                <option value="discipline">{areaLabel('discipline')}</option>
                <option value="personal">{areaLabel('personal')}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Muddat turi' : 'Horizon'}</label>
              <select className={inputCls} value={horizon} onChange={(e) => setHorizon(e.target.value as GoalHorizon)}>
                <option value="annual">{lang === 'uz' ? 'Yillik' : 'Annual'}</option>
                <option value="quarterly">{lang === 'uz' ? 'Choraklik' : 'Quarterly'}</option>
                <option value="monthly">{lang === 'uz' ? 'Oylik' : 'Monthly'}</option>
              </select>
            </div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Sana' : 'Deadline'}</label><input type="date" className={inputCls} value={deadline} onChange={(e) => setDeadline(e.target.value)} /></div>
          </div>
          <div><label className={labelCls}>{t.notes}</label><textarea className={`${inputCls} min-h-[76px]`} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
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
            onUpdate((prev) => ({...prev, goals: prev.goals.filter((g) => g.id !== deleteId)}));
            setDeleteId(null);
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
