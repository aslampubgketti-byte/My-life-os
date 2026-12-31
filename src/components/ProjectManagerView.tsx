import React, {useMemo, useState} from 'react';
import {ArrowLeft, ArrowRight, Check, Copy, Plus, Trash2} from 'lucide-react';
import {
  AppDataState,
  KanbanColumn,
  ProjectItem,
  ProjectMilestone,
  ProjectStatus,
  ProjectTask,
  ProjectTemplate,
  TaskPriority,
} from '../types';
import {genId, todayISO} from '../lib/utils';
import {copy, priorityLabels} from '../lib/i18n';
import {Card, ConfirmDialog, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

const STATUSES: {id: ProjectStatus; uz: string; en: string}[] = [
  {id: 'planning', uz: 'Rejalashtirish', en: 'Planning'},
  {id: 'not_started', uz: 'Boshlanmagan', en: 'Not Started'},
  {id: 'in_progress', uz: 'Jarayonda', en: 'In Progress'},
  {id: 'on_hold', uz: 'Toʻxtatilgan', en: 'On Hold'},
  {id: 'completed', uz: 'Yakunlangan', en: 'Completed'},
  {id: 'archived', uz: 'Arxivlangan', en: 'Archived'},
];

const COLUMNS: {id: KanbanColumn; uz: string; en: string}[] = [
  {id: 'todo', uz: 'Bajarish kerak', en: 'To Do'},
  {id: 'in_progress', uz: 'Jarayonda', en: 'In Progress'},
  {id: 'done', uz: 'Bajarildi', en: 'Completed'},
];

export const ProjectManagerView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const today = todayISO();

  const [selectedId, setSelectedId] = useState<string | null>(state.projects[0]?.id ?? null);
  const [projSheet, setProjSheet] = useState(false);
  const [taskSheet, setTaskSheet] = useState(false);
  const [msTitle, setMsTitle] = useState('');
  const [msDeadline, setMsDeadline] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // New project form
  const [pName, setPName] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pCat, setPCat] = useState('');
  const [pDeadline, setPDeadline] = useState('');
  const [pOutcome, setPOutcome] = useState('');
  const [pPriority, setPPriority] = useState<TaskPriority>('medium');
  const [pStatus, setPStatus] = useState<ProjectStatus>('planning');
  const [pGoalId, setPGoalId] = useState('');
  const [pSkillId, setPSkillId] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState('');

  // New project task form
  const [tkTitle, setTkTitle] = useState('');
  const [tkDesc, setTkDesc] = useState('');
  const [tkPriority, setTkPriority] = useState<TaskPriority>('medium');
  const [tkDeadline, setTkDeadline] = useState('');
  const [tkEst, setTkEst] = useState('45');
  const [tkCol, setTkCol] = useState<KanbanColumn>('todo');

  const selected = state.projects.find((p) => p.id === selectedId) ?? null;

  const projectAnalytics = useMemo(() => {
    if (!selected) return null;
    const tasks = state.projectTasks.filter((tk) => tk.projectId === selected.id);
    const done = tasks.filter((tk) => tk.column === 'done').length;
    const total = tasks.length;
    const spentMin = tasks.reduce((s, tk) => s + (tk.spentMin || 0), 0);
    const estMin = tasks.reduce((s, tk) => s + (tk.estimatedMin || 0), 0);
    const milestones = state.projectMilestones.filter((m) => m.projectId === selected.id);
    const pct = total > 0 ? Math.round((done / total) * 100) : selected.status === 'completed' ? 100 : 0;
    return {tasks, done, remaining: total - done, total, spentMin, estMin, milestones, pct};
  }, [selected, state.projectTasks, state.projectMilestones]);

  const createProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) return;
    const now = new Date().toISOString();
    const id = genId('proj');
    const tpl = state.projectTemplates.find((tp) => tp.id === selectedTemplateId);
    const proj: ProjectItem = {
      id,
      name: pName.trim(),
      description: pDesc.trim() || tpl?.description || '',
      category: pCat.trim() || tpl?.category || (lang === 'uz' ? 'Umumiy' : 'General'),
      startDate: today,
      deadline: pDeadline || undefined,
      importance: pPriority,
      expectedOutcome: pOutcome.trim(),
      status: pStatus,
      linkedGoalId: pGoalId || undefined,
      linkedSkillId: pSkillId || undefined,
      history: [{date: today, note: lang === 'uz' ? 'Loyiha yaratildi' : 'Project created'}],
      createdAt: now,
      updatedAt: now,
    };
    const tplTasks: ProjectTask[] = (tpl?.defaultTasks ?? []).map((dt) => ({
      id: genId('ptk'),
      projectId: id,
      title: dt.title,
      column: 'todo',
      priority: dt.priority,
      estimatedMin: dt.estimatedMin,
      spentMin: 0,
      subtasks: [],
      createdAt: now,
      updatedAt: now,
    }));
    const tplMs: ProjectMilestone[] = (tpl?.defaultMilestones ?? []).map((m) => ({
      id: genId('pms'),
      projectId: id,
      title: m,
      completed: false,
    }));

    onUpdate((prev) => ({
      ...prev,
      projects: [proj, ...prev.projects],
      projectTasks: [...tplTasks, ...prev.projectTasks],
      projectMilestones: [...tplMs, ...prev.projectMilestones],
    }));
    setSelectedId(id);
    setPName('');
    setPDesc('');
    setPCat('');
    setPDeadline('');
    setPOutcome('');
    setSelectedTemplateId('');
    setProjSheet(false);
  };

  const addProjectTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !tkTitle.trim()) return;
    const now = new Date().toISOString();
    const task: ProjectTask = {
      id: genId('ptk'),
      projectId: selected.id,
      title: tkTitle.trim(),
      description: tkDesc.trim() || undefined,
      column: tkCol,
      priority: tkPriority,
      deadline: tkDeadline || undefined,
      estimatedMin: Math.max(5, Number(tkEst) || 30),
      spentMin: 0,
      subtasks: [],
      createdAt: now,
      updatedAt: now,
    };
    onUpdate((prev) => ({
      ...prev,
      projectTasks: [task, ...prev.projectTasks],
    }));
    setTkTitle('');
    setTkDesc('');
    setTkDeadline('');
    setTaskSheet(false);
  };

  const moveTaskColumn = (task: ProjectTask, dir: -1 | 1) => {
    const order: KanbanColumn[] = ['todo', 'in_progress', 'done'];
    const idx = order.indexOf(task.column);
    const nextCol = order[idx + dir];
    if (!nextCol) return;
    onUpdate((prev) => ({
      ...prev,
      projectTasks: prev.projectTasks.map((tk) =>
        tk.id === task.id ? {...tk, column: nextCol, updatedAt: new Date().toISOString()} : tk,
      ),
    }));
  };

  const sendToPlanner = (task: ProjectTask) => {
    if (!selected) return;
    onUpdate((prev) => ({
      ...prev,
      tasks: [
        {
          id: genId('task'),
          title: `${selected.name}: ${task.title}`,
          date: today,
          deadline: task.deadline,
          estimatedMin: task.estimatedMin,
          priority: task.priority,
          category: 'personal',
          projectId: selected.id,
          goalId: selected.linkedGoalId,
          completed: false,
          createdAt: new Date().toISOString(),
        },
        ...prev.tasks,
      ],
    }));
  };

  const saveAsTemplate = () => {
    if (!selected || !projectAnalytics) return;
    const tpl: ProjectTemplate = {
      id: genId('ptpl'),
      name: `${selected.name} (${lang === 'uz' ? 'shablon' : 'template'})`,
      category: selected.category,
      description: selected.description,
      defaultTasks: projectAnalytics.tasks.map((tk) => ({
        title: tk.title,
        priority: tk.priority,
        estimatedMin: tk.estimatedMin,
      })),
      defaultMilestones: projectAnalytics.milestones.map((m) => m.title),
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({...prev, projectTemplates: [tpl, ...prev.projectTemplates]}));
  };

  const updateProjectStatus = (status: ProjectStatus) => {
    if (!selected) return;
    onUpdate((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === selected.id
          ? {
              ...p,
              status,
              updatedAt: new Date().toISOString(),
              history: [{date: today, note: `Status → ${status}`}, ...p.history].slice(0, 15),
            }
          : p,
      ),
    }));
  };

  const addMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !msTitle.trim()) return;
    onUpdate((prev) => ({
      ...prev,
      projectMilestones: [
        ...prev.projectMilestones,
        {id: genId('pms'), projectId: selected.id, title: msTitle.trim(), deadline: msDeadline || undefined, completed: false},
      ],
    }));
    setMsTitle('');
    setMsDeadline('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Kanban doska, bosqichlar, shablonlar va vaqt hisobi' : 'Kanban board, milestones, templates & analytics'}
          </p>
          <h1 className="os-page-title mt-0.5">
            {lang === 'uz' ? 'Loyihalar boshqaruvi' : 'Project Manager'}
          </h1>
        </div>
        <button type="button" onClick={() => setProjSheet(true)} className={primaryBtnCls}>
          <Plus className="w-4 h-4" />
          {lang === 'uz' ? 'Yangi loyiha' : 'New project'}
        </button>
      </div>

      {/* Project List Strip */}
      {state.projects.length === 0 ? (
        <Card>
          <EmptyState
            title={lang === 'uz' ? 'Hali loyihalar yaratilmagan' : 'No projects yet'}
            description={lang === 'uz' ? 'Katta ishlarni Kanban vazifalar va bosqichlarga ajrating.' : 'Break big initiatives into Kanban tasks and milestones.'}
          />
        </Card>
      ) : (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {state.projects.map((p) => {
            const pTasks = state.projectTasks.filter((tk) => tk.projectId === p.id);
            const done = pTasks.filter((tk) => tk.column === 'done').length;
            const pct = pTasks.length > 0 ? Math.round((done / pTasks.length) * 100) : p.status === 'completed' ? 100 : 0;
            const st = STATUSES.find((s) => s.id === p.status);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                className={`min-w-[180px] p-3.5 rounded-2xl border text-left shrink-0 cursor-pointer transition-colors ${
                  p.id === selectedId
                    ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                    : 'glass-surface border-slate-200 dark:border-white/[0.09]'
                }`}
              >
                <p className="text-sm font-semibold truncate">{p.name}</p>
                <p className={`text-[11px] mt-0.5 tabular-nums ${p.id === selectedId ? 'text-emerald-100' : 'text-slate-500'}`}>
                  {lang === 'uz' ? st?.uz : st?.en} · {pct}%
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Selected Project Details */}
      {selected && projectAnalytics && (
        <div className="space-y-4">
          <Card className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{selected.name}</h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {selected.category} · {priorityLabels[lang][selected.importance]}
                  {selected.deadline ? ` · ${selected.deadline}` : ''}
                </p>
                {selected.description && <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">{selected.description}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  className={`${inputCls} w-auto h-[38px] text-xs`}
                  value={selected.status}
                  onChange={(e) => updateProjectStatus(e.target.value as ProjectStatus)}
                >
                  {STATUSES.map((s) => <option key={s.id} value={s.id}>{lang === 'uz' ? s.uz : s.en}</option>)}
                </select>
                <button type="button" onClick={saveAsTemplate} className={secondaryBtnCls} title="Save as template">
                  <Copy className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => setDeleteId(selected.id)} aria-label={t.delete} className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-white/[0.09] text-slate-400 hover:text-red-700 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03]">
                <p className="text-slate-500">{lang === 'uz' ? 'Jarayon' : 'Progress'}</p>
                <p className="text-lg font-bold tabular-nums mt-0.5">{projectAnalytics.pct}%</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03]">
                <p className="text-slate-500">{lang === 'uz' ? 'Bajarilgan / Qolgan' : 'Done / Left'}</p>
                <p className="text-lg font-bold tabular-nums mt-0.5">{projectAnalytics.done} / {projectAnalytics.remaining}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03]">
                <p className="text-slate-500">{lang === 'uz' ? 'Reja vaqti' : 'Est. time'}</p>
                <p className="text-lg font-bold tabular-nums mt-0.5">{Math.round(projectAnalytics.estMin / 60 * 10) / 10} {t.hoursShort}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03]">
                <p className="text-slate-500">{lang === 'uz' ? 'Bosqichlar' : 'Milestones'}</p>
                <p className="text-lg font-bold tabular-nums mt-0.5">
                  {projectAnalytics.milestones.filter((m) => m.completed).length}/{projectAnalytics.milestones.length}
                </p>
              </div>
            </div>
          </Card>

          {/* Kanban Board */}
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Kanban</h3>
            <button type="button" onClick={() => setTaskSheet(true)} className={primaryBtnCls}>
              <Plus className="w-4 h-4" />
              {lang === 'uz' ? 'Vazifa qoʻshish' : 'Add task'}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {COLUMNS.map((col, colIdx) => {
              const items = projectAnalytics.tasks.filter((tk) => tk.column === col.id);
              return (
                <Card key={col.id} className="p-3.5 space-y-2.5 min-h-[160px]">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <span>{lang === 'uz' ? col.uz : col.en}</span>
                    <span className="tabular-nums text-slate-400">{items.length}</span>
                  </div>
                  {items.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4 text-center">—</p>
                  ) : (
                    items.map((tk) => (
                      <div key={tk.id} className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.09] space-y-2">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{tk.title}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {priorityLabels[lang][tk.priority]} · {tk.estimatedMin} {t.minutesShort}
                          {tk.deadline ? ` · ${tk.deadline}` : ''}
                        </p>
                        <div className="flex items-center justify-between gap-1 pt-1">
                          <div className="flex items-center gap-1">
                            {colIdx > 0 && (
                              <button type="button" onClick={() => moveTaskColumn(tk, -1)} className="p-1.5 rounded-lg glass-card cursor-pointer" title="Move left">
                                <ArrowLeft className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {colIdx < 2 && (
                              <button type="button" onClick={() => moveTaskColumn(tk, 1)} className="p-1.5 rounded-lg glass-card cursor-pointer" title="Move right">
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => sendToPlanner(tk)}
                              className="px-2 py-1 rounded-lg text-[11px] font-medium glass-card cursor-pointer"
                            >
                              + {lang === 'uz' ? 'Kunlik' : 'Plan'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdate((prev) => ({...prev, projectTasks: prev.projectTasks.filter((x) => x.id !== tk.id)}))}
                              aria-label={t.delete}
                              className="p-1 text-slate-400 hover:text-red-700 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </Card>
              );
            })}
          </div>

          {/* Milestones */}
          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? 'Loyiha bosqichlari (Milestones)' : 'Milestones'}
            </h3>
            <ul className="space-y-2">
              {projectAnalytics.milestones.map((m) => (
                <li key={m.id} className="flex items-center gap-2.5 text-sm">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        projectMilestones: prev.projectMilestones.map((x) =>
                          x.id === m.id ? {...x, completed: !x.completed, completedAt: !x.completed ? new Date().toISOString() : undefined} : x,
                        ),
                      }))
                    }
                    aria-label={m.completed ? (lang === 'uz' ? `${m.title} — bajarilmagan deb belgilash` : `Mark ${m.title} incomplete`) : (lang === 'uz' ? `${m.title} — bajarildi deb belgilash` : `Mark ${m.title} complete`)}
                    aria-pressed={m.completed}
                    className={`min-w-[24px] min-h-[24px] w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer ${
                      m.completed ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]' : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {m.completed && <Check className="w-3.5 h-3.5" />}
                  </button>
                  <span className={`flex-1 ${m.completed ? 'line-through text-slate-400' : ''}`}>{m.title}</span>
                  {m.deadline && <span className="text-xs text-slate-400 tabular-nums">{m.deadline}</span>}
                </li>
              ))}
            </ul>
            <form onSubmit={addMilestone} className="flex flex-wrap gap-2">
              <input className={`${inputCls} flex-1 min-w-[160px]`} value={msTitle} onChange={(e) => setMsTitle(e.target.value)} placeholder={lang === 'uz' ? 'Yangi bosqich...' : 'Add milestone...'} />
              <input type="date" className={`${inputCls} w-auto`} value={msDeadline} onChange={(e) => setMsDeadline(e.target.value)} />
              <button
                type="submit"
                aria-label={lang === 'uz' ? 'Bosqich qoʻshish' : 'Add milestone'}
                className={secondaryBtnCls}
              >
                <Plus className="w-4 h-4" />
              </button>
            </form>
          </Card>
        </div>
      )}

      {/* New Project Sheet */}
      <Sheet open={projSheet} title={lang === 'uz' ? 'Yangi loyiha' : 'New Project'} onClose={() => setProjSheet(false)}>
        <form onSubmit={createProject} className="space-y-3.5">
          {state.projectTemplates.length > 0 && (
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Shablondan boshlash' : 'Use template'}</label>
              <select className={inputCls} value={selectedTemplateId} onChange={(e) => setSelectedTemplateId(e.target.value)}>
                <option value="">—</option>
                {state.projectTemplates.map((tp) => <option key={tp.id} value={tp.id}>{tp.name}</option>)}
              </select>
            </div>
          )}
          <div><label className={labelCls}>{lang === 'uz' ? 'Loyiha nomi' : 'Project name'} *</label><input className={inputCls} value={pName} onChange={(e) => setPName(e.target.value)} required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Kategoriya' : 'Category'}</label><input className={inputCls} value={pCat} onChange={(e) => setPCat(e.target.value)} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Muddat' : 'Deadline'}</label><input type="date" className={inputCls} value={pDeadline} onChange={(e) => setPDeadline(e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Muhimlik' : 'Importance'}</label>
              <select className={inputCls} value={pPriority} onChange={(e) => setPPriority(e.target.value as TaskPriority)}>
                <option value="high">{priorityLabels[lang].high}</option>
                <option value="medium">{priorityLabels[lang].medium}</option>
                <option value="low">{priorityLabels[lang].low}</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Holati' : 'Status'}</label>
              <select className={inputCls} value={pStatus} onChange={(e) => setPStatus(e.target.value as ProjectStatus)}>
                {STATUSES.map((s) => <option key={s.id} value={s.id}>{lang === 'uz' ? s.uz : s.en}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Bogʻliq maqsad' : 'Linked goal'}</label>
              <select className={inputCls} value={pGoalId} onChange={(e) => setPGoalId(e.target.value)}>
                <option value="">—</option>
                {state.goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Bogʻliq koʻnikma' : 'Linked skill'}</label>
              <select className={inputCls} value={pSkillId} onChange={(e) => setPSkillId(e.target.value)}>
                <option value="">—</option>
                {state.skills.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Tavsif' : 'Description'}</label><textarea className={`${inputCls} min-h-[60px]`} value={pDesc} onChange={(e) => setPDesc(e.target.value)} /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Kutilgan natija' : 'Expected outcome'}</label><input className={inputCls} value={pOutcome} onChange={(e) => setPOutcome(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setProjSheet(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>

      {/* New Project Task Sheet */}
      <Sheet open={taskSheet} title={lang === 'uz' ? 'Loyiha vazifasi' : 'Add Project Task'} onClose={() => setTaskSheet(false)}>
        <form onSubmit={addProjectTask} className="space-y-3.5">
          <div><label className={labelCls}>{lang === 'uz' ? 'Nomi' : 'Title'} *</label><input className={inputCls} value={tkTitle} onChange={(e) => setTkTitle(e.target.value)} required /></div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Ustun' : 'Column'}</label>
              <select className={inputCls} value={tkCol} onChange={(e) => setTkCol(e.target.value as KanbanColumn)}>
                {COLUMNS.map((c) => <option key={c.id} value={c.id}>{lang === 'uz' ? c.uz : c.en}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Muhimlik' : 'Priority'}</label>
              <select className={inputCls} value={tkPriority} onChange={(e) => setTkPriority(e.target.value as TaskPriority)}>
                <option value="high">{priorityLabels[lang].high}</option>
                <option value="medium">{priorityLabels[lang].medium}</option>
                <option value="low">{priorityLabels[lang].low}</option>
              </select>
            </div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Daqiqa' : 'Est. min'}</label><input type="number" min={5} className={inputCls} value={tkEst} onChange={(e) => setTkEst(e.target.value)} /></div>
          </div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Muddat' : 'Deadline'}</label><input type="date" className={inputCls} value={tkDeadline} onChange={(e) => setTkDeadline(e.target.value)} /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Tavsif' : 'Description'}</label><textarea className={`${inputCls} min-h-[60px]`} value={tkDesc} onChange={(e) => setTkDesc(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setTaskSheet(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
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
            onUpdate((prev) => ({
              ...prev,
              projects: prev.projects.filter((p) => p.id !== deleteId),
              projectTasks: prev.projectTasks.filter((tk) => tk.projectId !== deleteId),
              projectMilestones: prev.projectMilestones.filter((m) => m.projectId !== deleteId),
            }));
            setSelectedId(null);
            setDeleteId(null);
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
