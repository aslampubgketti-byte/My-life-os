import React, {useMemo, useState} from 'react';
import {ArrowRight, Check, Plus, Trash2} from 'lucide-react';
import {AppDataState, SkillLevel, SkillNode, SkillPracticeLog, SkillStage} from '../types';
import {genId, todayISO} from '../lib/utils';
import {copy} from '../lib/i18n';
import {Card, ConfirmDialog, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

const LEVELS: {id: SkillLevel; uz: string; en: string}[] = [
  {id: 'beginner', uz: 'Boshlangʻich', en: 'Beginner'},
  {id: 'elementary', uz: 'Quyi', en: 'Elementary'},
  {id: 'intermediate', uz: 'Oʻrta', en: 'Intermediate'},
  {id: 'advanced', uz: 'Yuqori', en: 'Advanced'},
  {id: 'proficient', uz: 'Professional', en: 'Proficient'},
];

export const SkillTreeView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const today = todayISO();

  const [selectedId, setSelectedId] = useState<string | null>(state.skills[0]?.id ?? null);
  const [skillSheet, setSkillSheet] = useState(false);
  const [stageSheet, setStageSheet] = useState(false);
  const [practiceSheet, setPracticeSheet] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Skill form
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [level, setLevel] = useState<SkillLevel>('beginner');
  const [customLevel, setCustomLevel] = useState('');
  const [parentSkillId, setParentSkillId] = useState('');
  const [dependsOnIds, setDependsOnIds] = useState<string[]>([]);
  const [linkedGoalId, setLinkedGoalId] = useState('');
  const [linkedProjectId, setLinkedProjectId] = useState('');

  // Stage form
  const [stTitle, setStTitle] = useState('');
  const [stKind, setStKind] = useState<SkillStage['kind']>('topic');
  const [stCriteria, setStCriteria] = useState('');

  // Practice form
  const [pDate, setPDate] = useState(today);
  const [pMin, setPMin] = useState('30');
  const [pPracticed, setPPracticed] = useState('');
  const [pDiff, setPDiff] = useState('');
  const [pLessons, setPLessons] = useState('');
  const [pNext, setPNext] = useState('');

  const selected = state.skills.find((s) => s.id === selectedId) ?? null;

  const progressFor = (sk: SkillNode) => {
    const total = sk.stages.length;
    const done = sk.stages.filter((st) => st.completed).length;
    const practiceMin = state.skillPracticeLogs
      .filter((l) => l.skillId === sk.id)
      .reduce((s, l) => s + l.durationMin, 0);
    return {
      total,
      done,
      pct: total > 0 ? Math.round((done / total) * 100) : 0,
      practiceMin,
    };
  };

  const levelText = (sk: SkillNode) => {
    if (sk.customLevelLabel?.trim()) return sk.customLevelLabel;
    const found = LEVELS.find((l) => l.id === sk.level);
    return found ? (lang === 'uz' ? found.uz : found.en) : sk.level;
  };

  const saveSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const now = new Date().toISOString();
    const item: SkillNode = {
      id: genId('sk'),
      name: name.trim(),
      description: desc.trim(),
      parentSkillId: parentSkillId || undefined,
      dependsOnSkillIds: dependsOnIds,
      level,
      customLevelLabel: customLevel.trim() || undefined,
      linkedGoalId: linkedGoalId || undefined,
      linkedProjectId: linkedProjectId || undefined,
      stages: [],
      createdAt: now,
      updatedAt: now,
    };
    onUpdate((prev) => ({...prev, skills: [item, ...prev.skills]}));
    setSelectedId(item.id);
    setName('');
    setDesc('');
    setCustomLevel('');
    setParentSkillId('');
    setDependsOnIds([]);
    setLinkedGoalId('');
    setLinkedProjectId('');
    setSkillSheet(false);
  };

  const addStage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !stTitle.trim()) return;
    const stage: SkillStage = {
      id: genId('stg'),
      title: stTitle.trim(),
      kind: stKind,
      criteria: stCriteria.trim() || undefined,
      completed: false,
    };
    onUpdate((prev) => ({
      ...prev,
      skills: prev.skills.map((s) =>
        s.id === selected.id ? {...s, stages: [...s.stages, stage], updatedAt: new Date().toISOString()} : s,
      ),
    }));
    setStTitle('');
    setStCriteria('');
    setStageSheet(false);
  };

  const toggleStage = (skillId: string, stageId: string) => {
    onUpdate((prev) => ({
      ...prev,
      skills: prev.skills.map((s) =>
        s.id === skillId
          ? {
              ...s,
              updatedAt: new Date().toISOString(),
              stages: s.stages.map((st) =>
                st.id === stageId
                  ? {...st, completed: !st.completed, completedAt: !st.completed ? new Date().toISOString() : undefined}
                  : st,
              ),
            }
          : s,
      ),
    }));
  };

  const savePractice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !pPracticed.trim()) return;
    const entry: SkillPracticeLog = {
      id: genId('spl'),
      skillId: selected.id,
      date: pDate,
      durationMin: Math.max(1, Number(pMin) || 1),
      practiced: pPracticed.trim(),
      difficulties: pDiff.trim() || undefined,
      lessons: pLessons.trim() || undefined,
      nextAction: pNext.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({...prev, skillPracticeLogs: [entry, ...prev.skillPracticeLogs]}));
    setPPracticed('');
    setPDiff('');
    setPLessons('');
    setPNext('');
    setPracticeSheet(false);
  };

  const selectedLogs = useMemo(
    () =>
      selected
        ? state.skillPracticeLogs.filter((l) => l.skillId === selected.id).sort((a, b) => b.date.localeCompare(a.date))
        : [],
    [state.skillPracticeLogs, selected],
  );

  const subskills = selected ? state.skills.filter((s) => s.parentSkillId === selected.id) : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'uz'
              ? 'Oʻsish faqat bajarilgan bosqich va amaliyot asosida hisoblanadi (vaqt oʻtishi bilan avtomatik emas)'
              : 'Progress comes only from completed stages & practice — never auto-mastered by time'}
          </p>
          <h1 className="os-page-title mt-0.5">
            {lang === 'uz' ? 'Koʻnikmalar daraxti (Skill Tree)' : 'Skill Tree'}
          </h1>
        </div>
        <button type="button" onClick={() => setSkillSheet(true)} className={primaryBtnCls}>
          <Plus className="w-4 h-4" />
          {lang === 'uz' ? 'Koʻnikma yaratish' : 'New skill'}
        </button>
      </div>

      {/* Visual Dependency Roadmap strip */}
      {state.skills.length > 0 && (
        <Card className="p-4 space-y-2.5 overflow-x-auto">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            {lang === 'uz' ? 'Bogʻliqliklar xaritasi' : 'Dependency Map'}
          </p>
          <div className="flex items-center gap-2 min-w-max">
            {state.skills.map((sk) => {
              const p = progressFor(sk);
              const deps = sk.dependsOnSkillIds
                .map((id) => state.skills.find((x) => x.id === id)?.name)
                .filter(Boolean);
              return (
                <div key={sk.id} className="flex items-center gap-2">
                  {deps.length > 0 && <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                  <button
                    type="button"
                    onClick={() => setSelectedId(sk.id)}
                    className={`px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                      sk.id === selectedId
                        ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                        : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/[0.09]'
                    }`}
                  >
                    <p className="text-xs font-semibold whitespace-nowrap">{sk.name}</p>
                    <p className={`text-[10px] tabular-nums ${sk.id === selectedId ? 'text-emerald-100' : 'text-slate-500'}`}>
                      {levelText(sk)} · {p.pct}%
                    </p>
                  </button>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-4 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-white/[0.09] text-xs font-semibold text-slate-600 dark:text-slate-400">
            {lang === 'uz' ? 'Barcha koʻnikmalar' : 'Skills'} ({state.skills.length})
          </div>
          {state.skills.length === 0 ? (
            <EmptyState
              title={lang === 'uz' ? 'Hali koʻnikma qoʻshilmagan' : 'No skills yet'}
              description={lang === 'uz' ? 'Masalan: Dasturlash, Ingliz tili, Video montaj, Dizayn.' : 'e.g. Programming, English, Video editing.'}
            />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.08]">
              {state.skills.map((sk) => {
                const p = progressFor(sk);
                return (
                  <li key={sk.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(sk.id)}
                      className={`w-full px-4 py-3 text-left cursor-pointer ${
                        sk.id === selectedId ? 'bg-[var(--lg-accent-soft)]' : 'hover:bg-slate-50 dark:hover:bg-white/[0.02]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {sk.parentSkillId ? '↳ ' : ''}
                          {sk.name}
                        </p>
                        <span className="text-xs font-semibold tabular-nums text-slate-500">{p.pct}%</span>
                      </div>
                      <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                        {levelText(sk)} · {p.done}/{p.total} · {p.practiceMin} {t.minutesShort}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-8 p-5 space-y-4">
          {!selected ? (
            <EmptyState title={lang === 'uz' ? 'Koʻnikmani tanlang' : 'Select a skill'} />
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{selected.name}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {levelText(selected)} · {progressFor(selected).done}/{progressFor(selected).total} ({progressFor(selected).pct}%) · {progressFor(selected).practiceMin} {t.minutesShort}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteId(selected.id)}
                  aria-label={t.delete}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {selected.description && <p className="text-sm text-slate-600 dark:text-slate-300">{selected.description}</p>}

              <div className="h-2 rounded-full bg-slate-100 dark:bg-white/5 overflow-hidden">
                <div className="h-full rounded-full bg-[var(--lg-accent)] transition-all" style={{width: `${progressFor(selected).pct}%`}} />
              </div>

              {/* Dependencies & Subskills */}
              {(selected.dependsOnSkillIds.length > 0 || subskills.length > 0) && (
                <div className="flex flex-wrap gap-2 text-xs text-slate-600 dark:text-slate-400">
                  {selected.dependsOnSkillIds.map((did) => {
                    const dep = state.skills.find((x) => x.id === did);
                    if (!dep) return null;
                    return (
                      <span key={did} className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/5">
                        {lang === 'uz' ? 'Avval:' : 'Requires:'} {dep.name} ({progressFor(dep).pct}%)
                      </span>
                    );
                  })}
                  {subskills.map((ss) => (
                    <button key={ss.id} type="button" onClick={() => setSelectedId(ss.id)} className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-[var(--lg-accent)] cursor-pointer">
                      ↳ {ss.name} ({progressFor(ss).pct}%)
                    </button>
                  ))}
                </div>
              )}

              {/* Stages Chain */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-white/[0.09]">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {lang === 'uz' ? 'Oʻrganish bosqichlari (Roadmap)' : 'Learning Stages'}
                  </h3>
                  <button type="button" onClick={() => setStageSheet(true)} className={secondaryBtnCls}>
                    <Plus className="w-3.5 h-3.5" />
                    {lang === 'uz' ? 'Bosqich' : 'Add stage'}
                  </button>
                </div>
                {selected.stages.length === 0 ? (
                  <p className="text-xs text-slate-400">{lang === 'uz' ? 'Bosqichlarni qoʻshing: mavzu, mashq, loyiha yoki baholash.' : 'Add topics, exercises, projects, or assessments.'}</p>
                ) : (
                  <ul className="space-y-2">
                    {selected.stages.map((st, idx) => (
                      <li key={st.id} className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => toggleStage(selected.id, st.id)}
                          aria-label={st.completed ? (lang === 'uz' ? `${st.title} — bajarilmagan deb belgilash` : `Mark ${st.title} incomplete`) : (lang === 'uz' ? `${st.title} — bajarildi deb belgilash` : `Mark ${st.title} complete`)}
                          aria-pressed={st.completed}
                          className={`mt-0.5 min-w-[26px] min-h-[26px] w-[26px] h-[26px] rounded-lg border flex items-center justify-center shrink-0 cursor-pointer ${
                            st.completed ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]' : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {st.completed && <Check className="w-3.5 h-3.5" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className={`text-sm font-medium ${st.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                            {idx + 1}. {st.title}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {st.kind}{st.criteria ? ` · ${st.criteria}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              skills: prev.skills.map((s) =>
                                s.id === selected.id ? {...s, stages: s.stages.filter((x) => x.id !== st.id)} : s,
                              ),
                            }))
                          }
                          aria-label={t.delete}
                          className="text-slate-400 hover:text-red-700 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Practice Log */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-white/[0.09]">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {lang === 'uz' ? 'Amaliyot yozuvlari' : 'Practice History'}
                  </h3>
                  <button type="button" onClick={() => setPracticeSheet(true)} className={primaryBtnCls}>
                    <Plus className="w-3.5 h-3.5" />
                    {lang === 'uz' ? 'Amaliyot yozish' : 'Log practice'}
                  </button>
                </div>
                {selectedLogs.length === 0 ? (
                  <p className="text-xs text-slate-400">{t.noData}</p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-white/[0.08]">
                    {selectedLogs.map((l) => (
                      <li key={l.id} className="py-2.5 text-xs space-y-0.5">
                        <div className="flex justify-between gap-2">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">{l.practiced}</span>
                          <span className="text-slate-400 tabular-nums shrink-0">{l.date} · {l.durationMin} {t.minutesShort}</span>
                        </div>
                        {l.difficulties && <p className="text-slate-500">{lang === 'uz' ? 'Qiyinchilik:' : 'Difficulties:'} {l.difficulties}</p>}
                        {l.lessons && <p className="text-slate-500">{lang === 'uz' ? 'Xulosa:' : 'Lesson:'} {l.lessons}</p>}
                        {l.nextAction && <p className="text-[var(--lg-accent)]">{lang === 'uz' ? 'Keyingi qadam:' : 'Next:'} {l.nextAction}</p>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </Card>
      </div>

      {/* Create Skill Sheet */}
      <Sheet open={skillSheet} title={lang === 'uz' ? 'Yangi koʻnikma' : 'New Skill'} onClose={() => setSkillSheet(false)}>
        <form onSubmit={saveSkill} className="space-y-3.5">
          <div><label className={labelCls}>{lang === 'uz' ? 'Koʻnikma nomi' : 'Skill name'} *</label><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Tavsif' : 'Description'}</label><textarea className={`${inputCls} min-h-[64px]`} value={desc} onChange={(e) => setDesc(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Daraja' : 'Level'}</label>
              <select className={inputCls} value={level} onChange={(e) => setLevel(e.target.value)}>
                {LEVELS.map((l) => <option key={l.id} value={l.id}>{lang === 'uz' ? l.uz : l.en}</option>)}
              </select>
            </div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Maxsus daraja (ixtiyoriy)' : 'Custom level'}</label><input className={inputCls} value={customLevel} onChange={(e) => setCustomLevel(e.target.value)} /></div>
          </div>
          {state.skills.length > 0 && (
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Asosiy koʻnikma (subskill uchun)' : 'Parent skill (optional)'}</label>
              <select className={inputCls} value={parentSkillId} onChange={(e) => setParentSkillId(e.target.value)}>
                <option value="">—</option>
                {state.skills.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Maqsadga bogʻlash' : 'Link goal'}</label>
              <select className={inputCls} value={linkedGoalId} onChange={(e) => setLinkedGoalId(e.target.value)}>
                <option value="">—</option>
                {state.goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Loyihaga bogʻlash' : 'Link project'}</label>
              <select className={inputCls} value={linkedProjectId} onChange={(e) => setLinkedProjectId(e.target.value)}>
                <option value="">—</option>
                {state.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          </div>
          {state.skills.length > 0 && (
            <div className="space-y-1.5">
              <label className={labelCls}>{lang === 'uz' ? 'Avval oʻrganilishi kerak' : 'Prerequisites'}</label>
              <div className="flex flex-wrap gap-1.5">
                {state.skills.map((s) => {
                  const on = dependsOnIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setDependsOnIds((p) => (on ? p.filter((x) => x !== s.id) : [...p, s.id]))}
                      className={`px-2.5 py-1 rounded-lg text-xs border cursor-pointer ${on ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]' : 'border-slate-200 dark:border-white/[0.09]'}`}
                    >
                      {s.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setSkillSheet(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>

      {/* Add Stage Sheet */}
      <Sheet open={stageSheet} title={lang === 'uz' ? 'Oʻrganish bosqichi' : 'Add Learning Stage'} onClose={() => setStageSheet(false)}>
        <form onSubmit={addStage} className="space-y-4">
          <div><label className={labelCls}>{lang === 'uz' ? 'Bosqich nomi' : 'Title'} *</label><input className={inputCls} value={stTitle} onChange={(e) => setStTitle(e.target.value)} required /></div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Turi' : 'Type'}</label>
            <select className={inputCls} value={stKind} onChange={(e) => setStKind(e.target.value as SkillStage['kind'])}>
              <option value="topic">{lang === 'uz' ? 'Mavzu' : 'Topic'}</option>
              <option value="exercise">{lang === 'uz' ? 'Mashq' : 'Exercise'}</option>
              <option value="project">{lang === 'uz' ? 'Loyiha' : 'Project'}</option>
              <option value="assessment">{lang === 'uz' ? 'Baholash mezoni' : 'Assessment'}</option>
            </select>
          </div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Oʻlchovli mezon' : 'Measurable criteria'}</label><input className={inputCls} value={stCriteria} onChange={(e) => setStCriteria(e.target.value)} placeholder={lang === 'uz' ? 'Masalan: 3 ta mini loyiha tuzish' : 'e.g. Build 3 small scripts'} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setStageSheet(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>

      {/* Log Practice Sheet */}
      <Sheet open={practiceSheet} title={lang === 'uz' ? 'Amaliyot yozish' : 'Log Practice Session'} onClose={() => setPracticeSheet(false)}>
        <form onSubmit={savePractice} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Sana' : 'Date'}</label><input type="date" className={inputCls} value={pDate} onChange={(e) => setPDate(e.target.value)} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Davomiyligi (daq)' : 'Duration (min)'}</label><input type="number" min={1} className={inputCls} value={pMin} onChange={(e) => setPMin(e.target.value)} /></div>
          </div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Nima mashq qilindi' : 'What was practiced'} *</label><input className={inputCls} value={pPracticed} onChange={(e) => setPPracticed(e.target.value)} required /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Qiyinchiliklar' : 'Difficulties'}</label><input className={inputCls} value={pDiff} onChange={(e) => setPDiff(e.target.value)} /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Olingan saboq' : 'Lessons learned'}</label><input className={inputCls} value={pLessons} onChange={(e) => setPLessons(e.target.value)} /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Keyingi qadam' : 'Next action'}</label><input className={inputCls} value={pNext} onChange={(e) => setPNext(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setPracticeSheet(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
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
              skills: prev.skills.filter((s) => s.id !== deleteId),
              skillPracticeLogs: prev.skillPracticeLogs.filter((l) => l.skillId !== deleteId),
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
