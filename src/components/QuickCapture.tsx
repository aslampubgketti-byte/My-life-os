import React, {useEffect, useRef, useState} from 'react';
import {Bell, Lightbulb, NotebookPen, Plus, Trash2, Wallet, Pin, CheckSquare} from 'lucide-react';
import {AppDataState, QuickCaptureType, TaskCategory} from '../types';
import {genId, todayISO} from '../lib/utils';
import {parseVoiceTask} from '../lib/voiceParser';
import {copy} from '../lib/i18n';
import {VoiceInputButton} from './VoiceInputButton';
import {Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls, usePresence} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

type CaptureMode = 'task' | 'note' | 'idea' | 'reminder' | 'expense' | null;

export const QuickCaptureFAB: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const [menuOpen, setMenuOpen] = useState(false);
  const {rendered: menuRendered, closing: menuClosing} = usePresence(menuOpen, 180);
  const [mode, setMode] = useState<CaptureMode>(null);
  const fabRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen || mode !== null) return;
    const rafId = window.requestAnimationFrame(() => {
      const first = menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]');
      first?.focus();
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        e.stopPropagation();
        setMenuOpen(false);
        fabRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [menuOpen, mode]);

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = menuRef.current
      ? Array.from(menuRef.current.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'))
      : [];
    if (items.length === 0) return;
    const idx = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[idx >= 0 ? (idx + 1) % items.length : 0].focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[idx >= 0 ? (idx - 1 + items.length) % items.length : items.length - 1].focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      items[0].focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      items[items.length - 1].focus();
    }
  };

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
      {menuRendered && (
        <div
          className={`fixed inset-0 z-[44] glass-scrim ${menuClosing ? 'animate-fade-out' : 'animate-fade-in'}`}
          onClick={() => setMenuOpen(false)}
        />
      )}

      <div
        className={`fixed right-4 lg:right-6 bottom-[var(--os-dock-bottom)] lg:bottom-[var(--os-desktop-dock-bottom)] flex flex-col items-end gap-2 transition-[bottom] duration-200 ${
          menuRendered ? 'z-[45]' : 'z-40'
        }`}
      >
        {menuRendered && (
          <div
            ref={menuRef}
            id="quick-capture-menu"
            role="menu"
            aria-label={lang === 'uz' ? 'Tezkor kiritish menyusi' : 'Quick capture menu'}
            onKeyDown={handleMenuKeyDown}
            className={`flex flex-col items-end gap-2 ${menuClosing ? 'animate-sheet-down' : 'animate-sheet-up'}`}
          >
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
                  role="menuitem"
                  onClick={() => openMode(item.id)}
                  className="min-h-[44px] px-4 rounded-[16px] glass-elevated text-sm font-medium text-[var(--lg-text)] inline-flex items-center gap-2.5 cursor-pointer transition-transform hover:scale-[1.02] active:scale-[0.97]"
                >
                  <span>{lang === 'uz' ? item.uz : item.en}</span>
                  <Icon className="w-4 h-4 text-[var(--lg-accent)]" />
                </button>
              );
            })}
          </div>
        )}

        <button
          ref={fabRef}
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label={lang === 'uz' ? 'Tezkor kiritish' : 'Quick capture'}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          aria-controls={menuRendered ? 'quick-capture-menu' : undefined}
          className="w-13 h-13 rounded-[18px] glass-btn-primary flex items-center justify-center cursor-pointer"
        >
          <Plus className={`w-6 h-6 transition-transform duration-200 ease-[var(--lg-ease-spring)] ${menuOpen ? 'rotate-45' : ''}`} />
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
    <div className="glass-card rounded-[20px] overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--lg-border)] flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold tracking-[-0.015em] text-[var(--lg-text)]">
          {lang === 'uz' ? 'Tezkor qaydlar va gʻoyalar' : 'Quick Notes & Ideas'}
        </h2>
        <span className="text-xs font-medium text-[var(--lg-text-secondary)] tabular-nums">{sorted.length}</span>
      </div>
      <ul className="divide-y divide-[var(--lg-border)]">
        {sorted.slice(0, 5).map((item) => (
          <li key={item.id} className="px-4 sm:px-5 py-3 flex items-start justify-between gap-3 hover:bg-[var(--lg-surface-subtle)] transition-colors">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[var(--lg-text)] truncate flex items-center gap-1.5">
                {item.pinned && <Pin className="w-3.5 h-3.5 text-[var(--lg-accent-text)] shrink-0" aria-hidden="true" />}
                <span className="truncate">{item.title}</span>
              </p>
              {item.content && item.content !== item.title && (
                <p className="text-xs text-[var(--lg-text-secondary)] line-clamp-1 mt-0.5">{item.content}</p>
              )}
              <p className="text-[11px] text-[var(--lg-text-secondary)] tabular-nums mt-1">
                {item.category} · {item.date} · {item.time}
              </p>
            </div>
            <div className="flex items-center shrink-0 -mr-1">
              <button
                type="button"
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    quickCaptures: prev.quickCaptures.map((q) => (q.id === item.id ? {...q, pinned: !q.pinned} : q)),
                  }))
                }
                className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg cursor-pointer transition-colors hover:bg-[var(--lg-surface-hover)] ${item.pinned ? 'text-[var(--lg-accent-text)]' : 'text-[var(--lg-text-secondary)] hover:text-[var(--lg-text)]'}`}
                aria-label={lang === 'uz' ? 'Qadash' : 'Pin'}
              >
                <Pin className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdate((prev) => ({...prev, quickCaptures: prev.quickCaptures.filter((q) => q.id !== item.id)}))
                }
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[var(--lg-text-secondary)] hover:text-[var(--lg-danger)] hover:bg-[var(--lg-danger-soft)] cursor-pointer transition-colors"
                aria-label={lang === 'uz' ? 'Oʻchirish' : 'Delete'}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};
