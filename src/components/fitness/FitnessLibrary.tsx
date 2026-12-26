import React, {useMemo, useState} from 'react';
import {AlertTriangle, ExternalLink, Pencil, Plus, Search, Trash2} from 'lucide-react';
import {AppDataState, ExerciseCategory, ExerciseDifficulty, ExerciseItem} from '../../types';
import {FITNESS_EXERCISE_CATEGORIES} from '../../data/fitnessLibrary';
import {genId} from '../../lib/utils';
import {copy, exerciseCategoryLabels} from '../../lib/i18n';
import {ConfirmDialog, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from '../ui';
import {MuscleAnatomyDiagram} from '../visuals/MuscleAnatomyDiagram';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

export const FitnessLibrary: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];

  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | ExerciseCategory>('all');
  const [diffFilter, setDiffFilter] = useState<'all' | ExerciseDifficulty>('all');
  const [detailEx, setDetailEx] = useState<ExerciseItem | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<ExerciseItem | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Form
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ExerciseCategory>('chest');
  const [difficulty, setDifficulty] = useState<ExerciseDifficulty>('beginner');
  const [equipment, setEquipment] = useState('');
  const [muscles, setMuscles] = useState('');
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState('10-12');
  const [restSec, setRestSec] = useState(60);
  const [instructions, setInstructions] = useState('');
  const [technique, setTechnique] = useState('');
  const [commonMistakes, setCommonMistakes] = useState('');
  const [safety, setSafety] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.exercises.filter((ex) => {
      if (catFilter !== 'all' && ex.category !== catFilter) return false;
      if (diffFilter !== 'all' && (ex.difficulty ?? 'beginner') !== diffFilter) return false;
      if (!q) return true;
      const hay = [
        ex.name,
        ex.equipment ?? '',
        (ex.muscleGroups ?? []).join(' '),
        exerciseCategoryLabels[lang][ex.category],
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [state.exercises, query, catFilter, diffFilter, lang]);

  const openNew = () => {
    setEditing(null);
    setName('');
    setCategory('chest');
    setDifficulty('beginner');
    setEquipment('');
    setMuscles('');
    setSets(3);
    setReps('10-12');
    setRestSec(state.fitness.settings.defaultRestSec);
    setInstructions('');
    setTechnique('');
    setCommonMistakes('');
    setSafety('');
    setMediaUrl('');
    setSheetOpen(true);
  };

  const openEdit = (ex: ExerciseItem) => {
    setEditing(ex);
    setName(ex.name);
    setCategory(ex.category);
    setDifficulty(ex.difficulty ?? 'beginner');
    setEquipment(ex.equipment ?? '');
    setMuscles((ex.muscleGroups ?? []).join(', '));
    setSets(ex.defaultSets);
    setReps(ex.defaultReps);
    setRestSec(ex.defaultRestSec);
    setInstructions(ex.instructions ?? '');
    setTechnique(ex.technique ?? '');
    setCommonMistakes(ex.commonMistakes ?? '');
    setSafety(ex.safety ?? '');
    setMediaUrl(ex.mediaUrl ?? '');
    setSheetOpen(true);
  };

  const saveExercise = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const now = new Date().toISOString();
    const safeUrl = mediaUrl.trim().startsWith('https://') || mediaUrl.trim().startsWith('http://')
      ? mediaUrl.trim()
      : undefined;
    const payload: Omit<ExerciseItem, 'id'> = {
      name: name.trim(),
      category,
      difficulty,
      equipment: equipment.trim() || undefined,
      muscleGroups: muscles
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean),
      defaultSets: Math.max(1, Number(sets) || 3),
      defaultReps: reps.trim() || '10',
      defaultRestSec: Math.max(0, Number(restSec) || 60),
      instructions: instructions.trim() || undefined,
      technique: technique.trim() || undefined,
      commonMistakes: commonMistakes.trim() || undefined,
      safety: safety.trim() || undefined,
      mediaUrl: safeUrl,
      isCustom: editing ? editing.isCustom : true,
      updatedAt: now,
    };
    onUpdate((prev) => ({
      ...prev,
      exercises: editing
        ? prev.exercises.map((x) => (x.id === editing.id ? {...x, ...payload} : x))
        : [{id: genId('ex'), ...payload}, ...prev.exercises],
    }));
    setSheetOpen(false);
  };

  const diffLabel = (d?: ExerciseDifficulty) => {
    if (d === 'advanced') return lang === 'uz' ? 'Yuqori' : 'Advanced';
    if (d === 'intermediate') return lang === 'uz' ? 'Oʻrta' : 'Intermediate';
    return lang === 'uz' ? 'Boshlangʻich' : 'Beginner';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {lang === 'uz' ? 'Mashqlar kutubxonasi' : 'Exercise library'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {filtered.length} / {state.exercises.length} {lang === 'uz' ? 'mashq' : 'exercises'}
          </p>
        </div>
        <button type="button" onClick={openNew} className={primaryBtnCls}>
          <Plus className="w-4 h-4" />
          {lang === 'uz' ? 'Yangi mashq' : 'Add exercise'}
        </button>
      </div>

      {/* Search + Difficulty Filter */}
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px] gap-2">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            className={`${inputCls} pl-10`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={lang === 'uz' ? 'Mashq, mushak yoki jihoz qidirish...' : 'Search exercise, muscle, equipment...'}
          />
        </div>
        <select
          className={inputCls}
          value={diffFilter}
          onChange={(e) => setDiffFilter(e.target.value as 'all' | ExerciseDifficulty)}
        >
          <option value="all">{lang === 'uz' ? 'Barcha darajalar' : 'All levels'}</option>
          <option value="beginner">{lang === 'uz' ? 'Boshlangʻich' : 'Beginner'}</option>
          <option value="intermediate">{lang === 'uz' ? 'Oʻrta' : 'Intermediate'}</option>
          <option value="advanced">{lang === 'uz' ? 'Yuqori' : 'Advanced'}</option>
        </select>
      </div>

      {/* Category Scroller */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => setCatFilter('all')}
          className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
            catFilter === 'all'
              ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
              : 'glass-surface text-slate-600 dark:text-slate-300'
          }`}
        >
          {lang === 'uz' ? 'Barchasi' : 'All'}
        </button>
        {FITNESS_EXERCISE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              catFilter === cat
                ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                : 'glass-surface text-slate-600 dark:text-slate-300'
            }`}
          >
            {exerciseCategoryLabels[lang][cat]}
          </button>
        ))}
      </div>

      {/* Exercise Cards */}
      {filtered.length === 0 ? (
        <div className="glass-surface rounded-3xl">
          <EmptyState
            illustration="fitness"
            title={lang === 'uz' ? 'Mashq topilmadi' : 'No matching exercises'}
            description={lang === 'uz' ? 'Filtrni tozalang yoki oʻzingizning mashqingizni qoʻshing.' : 'Try clearing your filter or add a custom exercise.'}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((ex) => (
            <div key={ex.id} className="glass-surface rounded-3xl p-4 flex flex-col justify-between gap-2.5">
              <button
                type="button"
                onClick={() => setDetailEx(ex)}
                className="text-left space-y-1 cursor-pointer"
              >
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{ex.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {exerciseCategoryLabels[lang][ex.category]} · {diffLabel(ex.difficulty)} · {ex.defaultSets}×{ex.defaultReps}
                </p>
                {ex.equipment && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {ex.equipment}
                    {ex.muscleGroups?.length ? ` · ${ex.muscleGroups.slice(0, 3).join(', ')}` : ''}
                  </p>
                )}
              </button>
              <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setDetailEx(ex)}
                  className="text-xs font-medium text-emerald-700 dark:text-emerald-400 cursor-pointer"
                >
                  {lang === 'uz' ? 'Texnika va xavfsizlik' : 'Technique & safety'}
                </button>
                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={() => openEdit(ex)}
                    aria-label="Edit exercise"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteId(ex.id)}
                    aria-label="Delete exercise"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail Sheet */}
      <Sheet open={Boolean(detailEx)} title={detailEx?.name ?? ''} onClose={() => setDetailEx(null)}>
        {detailEx && (
          <div className="space-y-4 text-xs leading-relaxed">
            <p className="text-slate-500 dark:text-slate-400 tabular-nums">
              {exerciseCategoryLabels[lang][detailEx.category]} · {diffLabel(detailEx.difficulty)} ·{' '}
              {detailEx.equipment || (lang === 'uz' ? 'Jihoz belgilanmagan' : 'Equipment not specified')} ·{' '}
              {detailEx.defaultSets}×{detailEx.defaultReps} · {detailEx.defaultRestSec}s
            </p>
            <MuscleAnatomyDiagram
              compact
              lang={lang}
              highlightedGroups={detailEx.muscleGroups?.length ? detailEx.muscleGroups : [detailEx.category]}
              title={lang === 'uz' ? 'Asosiy mushak zonalari' : 'Target muscle zones'}
            />
            {detailEx.muscleGroups && detailEx.muscleGroups.length > 0 && (
              <div>
                <p className="font-semibold text-[var(--lg-text)] mb-1">
                  {lang === 'uz' ? 'Asosiy mushaklar' : 'Muscle groups'}
                </p>
                <p className="text-[var(--lg-text-secondary)]">{detailEx.muscleGroups.join(', ')}</p>
              </div>
            )}
            {detailEx.instructions && (
              <div>
                <p className="font-semibold text-slate-900 dark:text-white mb-1">
                  {lang === 'uz' ? 'Bajarish tartibi' : 'Instructions'}
                </p>
                <p className="text-slate-700 dark:text-slate-300">{detailEx.instructions}</p>
              </div>
            )}
            {detailEx.technique && (
              <div>
                <p className="font-semibold text-slate-900 dark:text-white mb-1">
                  {lang === 'uz' ? 'Texnika maslahatlari' : 'Technique cues'}
                </p>
                <p className="text-slate-700 dark:text-slate-300">{detailEx.technique}</p>
              </div>
            )}
            {detailEx.commonMistakes && (
              <div>
                <p className="font-semibold text-slate-900 dark:text-white mb-1">
                  {lang === 'uz' ? 'Koʻp uchraydigan xatolar' : 'Common mistakes'}
                </p>
                <p className="text-slate-700 dark:text-slate-300">{detailEx.commonMistakes}</p>
              </div>
            )}
            {detailEx.safety && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/30 text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{detailEx.safety}</span>
              </div>
            )}
            {detailEx.mediaUrl ? (
              <a
                href={detailEx.mediaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {lang === 'uz' ? 'Foydalanuvchi qoʻshgan havola' : 'Open user-added reference link'}
              </a>
            ) : (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {lang === 'uz'
                  ? 'Video/rasm ilovada biriktirilmagan (tahrirlash orqali oʻzingiz havola qoʻshishingiz mumkin).'
                  : 'No built-in video attached — you may optionally add your own reference link when editing.'}
              </p>
            )}
          </div>
        )}
      </Sheet>

      {/* Add / Edit Custom Exercise Sheet */}
      <Sheet
        open={sheetOpen}
        title={editing ? t.edit : lang === 'uz' ? 'Yangi mashq qoʻshish' : 'Add Custom Exercise'}
        onClose={() => setSheetOpen(false)}
      >
        <form onSubmit={saveExercise} className="space-y-3.5">
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Mashq nomi' : 'Exercise name'} *</label>
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kategoriya' : 'Category'}</label>
              <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as ExerciseCategory)}>
                {FITNESS_EXERCISE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {exerciseCategoryLabels[lang][c]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Daraja' : 'Difficulty'}</label>
              <select
                className={inputCls}
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as ExerciseDifficulty)}
              >
                <option value="beginner">{lang === 'uz' ? 'Boshlangʻich' : 'Beginner'}</option>
                <option value="intermediate">{lang === 'uz' ? 'Oʻrta' : 'Intermediate'}</option>
                <option value="advanced">{lang === 'uz' ? 'Yuqori' : 'Advanced'}</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className={labelCls}>Sets</label>
              <input type="number" min={1} className={inputCls} value={sets} onChange={(e) => setSets(Number(e.target.value))} />
            </div>
            <div>
              <label className={labelCls}>Reps</label>
              <input className={inputCls} value={reps} onChange={(e) => setReps(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Rest (s)</label>
              <input type="number" min={0} className={inputCls} value={restSec} onChange={(e) => setRestSec(Number(e.target.value))} />
            </div>
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Jihoz' : 'Equipment'}</label>
            <input className={inputCls} value={equipment} onChange={(e) => setEquipment(e.target.value)} placeholder="Bodyweight, Dumbbell..." />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Mushak guruhlari (vergul bilan)' : 'Muscle groups (comma-separated)'}</label>
            <input className={inputCls} value={muscles} onChange={(e) => setMuscles(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Koʻrsatmalar' : 'Instructions'}</label>
            <textarea className={`${inputCls} min-h-[60px]`} value={instructions} onChange={(e) => setInstructions(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Texnika' : 'Technique cues'}</label>
            <input className={inputCls} value={technique} onChange={(e) => setTechnique(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Xatolar' : 'Common mistakes'}</label>
            <input className={inputCls} value={commonMistakes} onChange={(e) => setCommonMistakes(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Xavfsizlik eslatmasi' : 'Safety precaution'}</label>
            <input className={inputCls} value={safety} onChange={(e) => setSafety(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Ixtiyoriy havola (https://)' : 'Optional demo URL (https://)'}</label>
            <input type="url" className={inputCls} value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} placeholder="https://..." />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSheetOpen(false)} className={secondaryBtnCls}>
              {t.cancel}
            </button>
            <button type="submit" className={primaryBtnCls}>
              {t.save}
            </button>
          </div>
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
            onUpdate((prev) => ({...prev, exercises: prev.exercises.filter((x) => x.id !== deleteId)}));
            setDeleteId(null);
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
