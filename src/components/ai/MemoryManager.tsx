import {useMemo, useState} from 'react';
import {Brain, Check, Edit3, Eye, EyeOff, Plus, Trash2, X} from 'lucide-react';
import {AIMemoryCategory, AIMemoryItem} from '../../types';
import {Card, ConfirmDialog, EmptyState, inputCls, primaryBtnCls, secondaryBtnCls} from '../ui';

interface MemoryManagerProps {
  memories: AIMemoryItem[];
  lang: 'uz' | 'en';
  onAdd: (category: AIMemoryCategory, content: string) => void;
  onUpdate: (id: string, patch: Partial<Pick<AIMemoryItem, 'content' | 'category' | 'approved'>>) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

const CATEGORIES: {key: AIMemoryCategory; uz: string; en: string}[] = [
  {key: 'goal', uz: 'Maqsad', en: 'Goal'},
  {key: 'preference', uz: 'Afzallik', en: 'Preference'},
  {key: 'project', uz: 'Loyiha', en: 'Project'},
  {key: 'routine', uz: 'Tartib', en: 'Routine'},
  {key: 'progress', uz: 'Natija', en: 'Progress'},
  {key: 'fact', uz: 'Fakt', en: 'Fact'},
];

export function MemoryManager({
  memories,
  lang,
  onAdd,
  onUpdate,
  onDelete,
  onClearAll,
}: MemoryManagerProps) {
  const [filterCat, setFilterCat] = useState<'all' | AIMemoryCategory>('all');
  const [newCat, setNewCat] = useState<AIMemoryCategory>('goal');
  const [newContent, setNewContent] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editCat, setEditCat] = useState<AIMemoryCategory>('fact');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [clearConfirm, setClearConfirm] = useState(false);

  const visible = useMemo(() => {
    if (filterCat === 'all') return memories;
    return memories.filter((m) => m.category === filterCat);
  }, [filterCat, memories]);

  const approvedCount = memories.filter((m) => m.approved).length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newContent.trim();
    if (!cleaned) return;
    onAdd(newCat, cleaned.slice(0, 300));
    setNewContent('');
  };

  const startEdit = (m: AIMemoryItem) => {
    setEditingId(m.id);
    setEditContent(m.content);
    setEditCat(m.category);
  };

  const saveEdit = () => {
    if (!editingId) return;
    const cleaned = editContent.trim();
    if (!cleaned) return;
    onUpdate(editingId, {content: cleaned.slice(0, 300), category: editCat});
    setEditingId(null);
  };

  const catLabel = (k: AIMemoryCategory) => {
    const found = CATEGORIES.find((c) => c.key === k);
    return found ? (lang === 'uz' ? found.uz : found.en) : k;
  };

  return (
    <div className="space-y-4">
      <Card className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Brain className="w-4 h-4 text-[var(--lg-accent-text)]" />
              {lang === 'uz' ? 'Uzoq muddatli AI xotira' : 'Long-term AI Memory'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {lang === 'uz'
                ? `Faqat tasdiqlangan (${approvedCount}/${memories.length}) yozuvlargina Gemini kontekstiga qoʻshiladi. Maxfiy maʼlumotlar, parollar yoki moliyaviy sirlarni bu yerga kiritmang.`
                : `Only approved (${approvedCount}/${memories.length}) items are sent as context to Gemini. Do not store passwords or sensitive secrets here.`}
            </p>
          </div>
          {memories.length > 0 && (
            <button
              type="button"
              onClick={() => setClearConfirm(true)}
              className="text-[11px] font-medium text-rose-500 hover:text-rose-400 px-2.5 py-1.5 rounded-xl bg-rose-500/10 shrink-0"
            >
              {lang === 'uz' ? 'Tozalash' : 'Clear all'}
            </button>
          )}
        </div>

        <form onSubmit={handleAdd} className="space-y-2.5 pt-1">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setNewCat(c.key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                  newCat === c.key
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
                }`}
              >
                {lang === 'uz' ? c.uz : c.en}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              maxLength={300}
              placeholder={
                lang === 'uz'
                  ? 'Masalan: Ertalab 06:30 da ingliz tilini oʻrganaman'
                  : 'e.g., I study English at 06:30 AM daily'
              }
              className={`${inputCls} flex-1`}
            />
            <button
              type="submit"
              disabled={!newContent.trim()}
              aria-label={lang === 'uz' ? 'Xotira qoʻshish' : 'Add memory'}
              className={`${primaryBtnCls} shrink-0 px-3`}
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </form>
      </Card>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setFilterCat('all')}
          className={`px-3 py-1.5 rounded-xl text-xs font-medium shrink-0 transition-colors ${
            filterCat === 'all'
              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
              : 'bg-white/60 dark:bg-white/5 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-white/10'
          }`}
        >
          {lang === 'uz' ? 'Hammasi' : 'All'} ({memories.length})
        </button>
        {CATEGORIES.map((c) => {
          const cnt = memories.filter((m) => m.category === c.key).length;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => setFilterCat(c.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium shrink-0 transition-colors ${
                filterCat === c.key
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white/60 dark:bg-white/5 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-white/10'
              }`}
            >
              {lang === 'uz' ? c.uz : c.en} ({cnt})
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title={lang === 'uz' ? 'Xotira yozuvlari yoʻq' : 'No memory items yet'}
          description={
            lang === 'uz'
              ? 'AI sizning doimiy maqsad va odatlaringizni eslab qolishi uchun yuqorida qoʻshing.'
              : 'Add long-term preferences, goals, or routines above so AI remembers them.'
          }
        />
      ) : (
        <div className="space-y-2.5">
          {visible.map((m) => (
            <Card key={m.id} className="p-3.5">
              {editingId === m.id ? (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {CATEGORIES.map((c) => (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() => setEditCat(c.key)}
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-medium ${
                          editCat === c.key
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {lang === 'uz' ? c.uz : c.en}
                      </button>
                    ))}
                  </div>
                  <textarea
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    rows={2}
                    maxLength={300}
                    className={`${inputCls} resize-none`}
                  />
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setEditingId(null)} className={`${secondaryBtnCls} px-3 py-1.5 text-xs`}>
                      <X className="w-3.5 h-3.5 mr-1 inline" />
                      {lang === 'uz' ? 'Bekor' : 'Cancel'}
                    </button>
                    <button type="button" onClick={saveEdit} className={`${primaryBtnCls} px-3 py-1.5 text-xs`}>
                      <Check className="w-3.5 h-3.5 mr-1 inline" />
                      {lang === 'uz' ? 'Saqlash' : 'Save'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                        {catLabel(m.category)}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {m.approved
                          ? lang === 'uz'
                            ? 'Kontekstda faol'
                            : 'Active in context'
                          : lang === 'uz'
                          ? 'Nofaol'
                          : 'Paused'}
                      </span>
                    </div>
                    <p
                      className={`text-sm leading-relaxed break-words ${
                        m.approved
                          ? 'text-slate-900 dark:text-slate-100'
                          : 'text-slate-400 dark:text-slate-500 line-through'
                      }`}
                    >
                      {m.content}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onUpdate(m.id, {approved: !m.approved})}
                      title={m.approved ? (lang === 'uz' ? 'Kontekstdan yashirish' : 'Pause') : lang === 'uz' ? 'Faollashtirish' : 'Enable'}
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 dark:text-slate-300"
                    >
                      {m.approved ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(m)}
                      title={lang === 'uz' ? 'Tahrirlash' : 'Edit'}
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 dark:text-slate-300"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteId(m.id)}
                      title={lang === 'uz' ? 'Oʻchirish' : 'Delete'}
                      className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        title={lang === 'uz' ? 'Xotira yozuvini oʻchirish?' : 'Delete memory item?'}
        description={
          lang === 'uz'
            ? 'Bu maʼlumot AI xotirasidan butunlay oʻchiriladi.'
            : 'This memory will be permanently removed.'
        }
        confirmLabel={lang === 'uz' ? 'Oʻchirish' : 'Delete'}
        cancelLabel={lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
        destructive
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) onDelete(deleteId);
          setDeleteId(null);
        }}
      />

      <ConfirmDialog
        open={clearConfirm}
        title={lang === 'uz' ? 'Barcha AI xotirasini tozalash?' : 'Clear all AI memories?'}
        description={
          lang === 'uz'
            ? `${memories.length} ta xotira yozuvi butunlay oʻchiriladi.`
            : `All ${memories.length} memory items will be permanently removed.`
        }
        confirmLabel={lang === 'uz' ? 'Hammasini oʻchirish' : 'Clear all'}
        cancelLabel={lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
        destructive
        onCancel={() => setClearConfirm(false)}
        onConfirm={() => {
          onClearAll();
          setClearConfirm(false);
        }}
      />
    </div>
  );
}
