import React, {useState} from 'react';
import {Bell, Lightbulb, NotebookPen, Plus, Trash2, Wallet, X, Pin, CheckSquare} from 'lucide-react';
import {AppDataState, QuickCaptureType, TaskCategory} from '../types';
import {genId, todayISO} from '../lib/utils';
import {parseVoiceTask} from '../lib/voiceParser';
import {copy} from '../lib/i18n';
import {VoiceInputButton} from './VoiceInputButton';
import {Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

type CaptureMode = 'task' | 'note' | 'idea' | 'reminder' | 'expense' | null;

export const QuickCaptureFAB: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const [menuOpen, setMenuOpen] = useState(false);
  const [mode, setMode] = useState<CaptureMode>(null);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [time, setTime] = useState('09:00');
  const [date, setDate] = useState(todayISO());

  const openMode = (m: CaptureMode) => {
    setMenuOpen(false);
    setTitle('');
    setContent('');
    setCategory('');
    setAmount('');
    setDate(todayISO());
    const now = new Date();
    setTime(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
    setMode(m);
  };

  const handleVoice = (text: string) => {
    if (mode === 'task') {
      const parsed = parseVoiceTask(text);
      setTitle(parsed.title);
      setDate(parsed.date);
      if (parsed.time) setTime(parsed.time);
    } else {
      setContent((prev) => (prev ? `${prev} ${text}` : text));
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    if (mode === 'task' && title.trim()) {
      onUpdate((prev) => ({
        ...prev,
        tasks: [
          {
            id: genId('task'),
            title: title.trim(),
            date,
            time: time || undefined,
            estimatedMin: 30,
            priority: 'medium',
            tier: 'normal',
            category: 'personal' as TaskCategory,
            notes: content.trim() || undefined,
            completed: false,
            createdAt: now.toISOString(),
          },
          ...prev.tasks,
        ],
      }));
    } else if ((mode === 'note' || mode === 'idea') && (title.trim() || content.trim())) {
      const type: QuickCaptureType = mode === 'idea' ? 'idea' : 'note';
      onUpdate((prev) => ({
        ...prev,
        quickCaptures: [
          {
            id: genId('qc'),
            type,
            title: title.trim() || content.trim().slice(0, 40),
            content: content.trim(),
            category: category.trim() || (type === 'idea' ? (lang === 'uz' ? 'Gʻoya' : 'Idea') : (lang === 'uz' ? 'Qayd' : 'Note')),
            pinned: false,
            date: todayISO(),
            time: hhmm,
            createdAt: now.toISOString(),
          },
          ...prev.quickCaptures,
        ],
      }));
    } else if (mode === 'reminder' && title.trim()) {
      onUpdate((prev) => ({
        ...prev,
        reminders: [
          {
            id: genId('rem'),
            title: title.trim(),
            message: content.trim() || title.trim(),
            category: 'custom',
            time,
            date,
            repeat: 'once',
            weekdays: [],
            enabled: true,
            createdAt: now.toISOString(),
          },
          ...prev.reminders,
        ],
      }));
    } else if (mode === 'expense' && Number(amount) > 0) {
      onUpdate((prev) => ({
        ...prev,
        transactions: [
          {
            id: genId('tx'),
            date: todayISO(),
            type: 'expense',
            amount: Math.round(Number(amount)),
            category: category.trim() || (lang === 'uz' ? 'Tezkor xarajat' : 'Quick expense'),
            description: title.trim(),
            createdAt: now.toISOString(),
          },
          ...prev.transactions,
        ],
      }));
    }
    setMode(null);
  };

  return (
    <>
      {menuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px]"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <div className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40 flex flex-col items-end gap-2">
        {menuOpen && (
          <div className="flex flex-col items-end gap-2 animate-sheet-up">
            {[
              {id: 'task' as const, uz: 'Vazifa qoʻshish', en: 'Add task', icon: CheckSquare},
              {id: 'note' as const, uz: 'Qayd yozish', en: 'Write note', icon: NotebookPen},
              {id: 'idea' as const, uz: 'Gʻoya saqlash', en: 'Save idea', icon: Lightbulb},
              {id: 'reminder' as const, uz: 'Eslatma qoʻyish', en: 'Set reminder', icon: Bell},
              {id: 'expense' as const, uz: 'Xarajat yozish', en: 'Record expense', icon: Wallet},
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openMode(item.id)}
                  className="min-h-[42px] px-4 rounded-xl bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#262C36] shadow-lg text-sm font-medium text-slate-900 dark:text-slate-100 inline-flex items-center gap-2.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5"
                >
                  <span>{lang === 'uz' ? item.uz : item.en}</span>
                  <Icon className="w-4 h-4 text-[#14532D] dark:text-emerald-400" />
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label="Quick capture"
          className="w-13 h-13 rounded-2xl bg-[#14532D] hover:bg-[#166534] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white shadow-lg flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
        >
          {menuOpen ? <X className="w-6 h-6" /> : <Plus className="w-6 h-6" />}
        </button>
      </div>

      <Sheet
        open={mode !== null}
        title={
          mode === 'task'
            ? lang === 'uz' ? 'Tezkor vazifa' : 'Quick Task'
            : mode === 'note'
            ? lang === 'uz' ? 'Tezkor qayd' : 'Quick Note'
            : mode === 'idea'
            ? lang === 'uz' ? 'Gʻoya saqlash' : 'Save Idea'
            : mode === 'reminder'
            ? lang === 'uz' ? 'Tezkor eslatma' : 'Quick Reminder'
            : lang === 'uz' ? 'Tezkor xarajat (UZS)' : 'Quick Expense (UZS)'
        }
        onClose={() => setMode(null)}
      >
        <form onSubmit={submit} className="space-y-4">
          {(mode === 'task' || mode === 'note' || mode === 'idea') && (
            <VoiceInputButton lang={lang} onResult={handleVoice} />
          )}

          {mode === 'expense' ? (
            <>
              <div>
                <label className={labelCls}>{lang === 'uz' ? 'Summa (soʻm)' : 'Amount (UZS)'} *</label>
                <input type="number" min={1} className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} required autoFocus />
              </div>
              <div>
                <label className={labelCls}>{lang === 'uz' ? 'Kategoriya' : 'Category'}</label>
                <input className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)} placeholder={lang === 'uz' ? 'Ovqat, transport...' : 'Food, transport...'} />
              </div>
              <div>
                <label className={labelCls}>{lang === 'uz' ? 'Izoh' : 'Description'}</label>
                <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className={labelCls}>
                  {lang === 'uz' ? 'Sarlavha' : 'Title'} {mode === 'task' || mode === 'reminder' ? '*' : ''}
                </label>
                <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} required={mode === 'task' || mode === 'reminder'} autoFocus />
              </div>
              {(mode === 'task' || mode === 'reminder') && (
                <div className="grid grid-cols-2 gap-3">
                  <div><label className={labelCls}>{lang === 'uz' ? 'Sana' : 'Date'}</label><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></div>
                  <div><label className={labelCls}>{lang === 'uz' ? 'Vaqt' : 'Time'}</label><input type="time" className={inputCls} value={time} onChange={(e) => setTime(e.target.value)} /></div>
                </div>
              )}
              {(mode === 'note' || mode === 'idea') && (
                <div><label className={labelCls}>{lang === 'uz' ? 'Kategoriya' : 'Category'}</label><input className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)} /></div>
              )}
              <div>
                <label className={labelCls}>{lang === 'uz' ? 'Matn / Izoh' : 'Content'}</label>
                <textarea className={`${inputCls} min-h-[84px]`} value={content} onChange={(e) => setContent(e.target.value)} />
              </div>
            </>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMode(null)} className={secondaryBtnCls}>{t.cancel}</button>
            <button type="submit" className={primaryBtnCls}>{t.save}</button>
          </div>
        </form>
      </Sheet>
    </>
  );
};

export const QuickNotesStrip: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const sorted = [...state.quickCaptures].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt));
  if (sorted.length === 0) return null;

  return (
    <div className="rounded-2xl bg-white dark:bg-[#161B22] border border-slate-200/90 dark:border-[#262C36] p-4 space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <h2 className="font-semibold text-slate-900 dark:text-slate-100">
          {lang === 'uz' ? 'Tezkor qaydlar va gʻoyalar' : 'Quick Notes & Ideas'}
        </h2>
        <span className="text-slate-500 tabular-nums">{sorted.length}</span>
      </div>
      <ul className="divide-y divide-slate-100 dark:divide-[#262C36]">
        {sorted.slice(0, 5).map((item) => (
          <li key={item.id} className="py-2 flex items-start justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
                {item.pinned ? '★ ' : ''}
                {item.title}
              </p>
              {item.content && item.content !== item.title && (
                <p className="text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">{item.content}</p>
              )}
              <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                {item.category} · {item.date} {item.time}
              </p>
            </div>
            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    quickCaptures: prev.quickCaptures.map((q) => (q.id === item.id ? {...q, pinned: !q.pinned} : q)),
                  }))
                }
                className={`p-1.5 rounded-lg cursor-pointer ${item.pinned ? 'text-[#14532D] dark:text-emerald-400' : 'text-slate-400'}`}
                aria-label="Pin"
              >
                <Pin className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdate((prev) => ({...prev, quickCaptures: prev.quickCaptures.filter((q) => q.id !== item.id)}))
                }
                className="p-1.5 rounded-lg text-slate-400 hover:text-red-700 cursor-pointer"
                aria-label="Delete"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};
