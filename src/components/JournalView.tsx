import React, {useMemo, useState} from 'react';
import {Pencil, Plus, Search, Trash2} from 'lucide-react';
import {AppDataState, JournalEntry, MoodType} from '../types';
import {genId, todayISO} from '../lib/utils';
import {copy} from '../lib/i18n';
import {Card, ConfirmDialog, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

const MOODS: {id: Exclude<MoodType, ''>; uz: string; en: string}[] = [
  {id: 'calm', uz: 'Xotirjam', en: 'Calm'},
  {id: 'focused', uz: 'Diqqatli', en: 'Focused'},
  {id: 'grateful', uz: 'Shukrli', en: 'Grateful'},
  {id: 'tired', uz: 'Charchagan', en: 'Tired'},
  {id: 'stressed', uz: 'Tarang', en: 'Stressed'},
];

export const JournalView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const today = todayISO();

  const [query, setQuery] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<JournalEntry | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [date, setDate] = useState(today);
  const [mood, setMood] = useState<MoodType>('');
  const [accomplished, setAccomplished] = useState('');
  const [failedToComplete, setFailedToComplete] = useState('');
  const [learned, setLearned] = useState('');
  const [improveTomorrow, setImproveTomorrow] = useState('');
  const [difficulties, setDifficulties] = useState('');
  const [freeNote, setFreeNote] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...state.journalEntries]
      .filter(
        (j) =>
          !q ||
          j.date.includes(q) ||
          j.accomplished.toLowerCase().includes(q) ||
          j.failedToComplete.toLowerCase().includes(q) ||
          j.learned.toLowerCase().includes(q) ||
          j.improveTomorrow.toLowerCase().includes(q) ||
          j.freeNote.toLowerCase().includes(q),
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.journalEntries, query]);

  const openNew = () => {
    const existingToday = state.journalEntries.find((j) => j.date === today);
    if (existingToday) {
      openEdit(existingToday);
      return;
    }
    setEditing(null);
    setDate(today);
    setMood('');
    setAccomplished('');
    setFailedToComplete('');
    setLearned('');
    setImproveTomorrow('');
    setDifficulties('');
    setFreeNote('');
    setSheetOpen(true);
  };

  const openEdit = (j: JournalEntry) => {
    setEditing(j);
    setDate(j.date);
    setMood(j.mood);
    setAccomplished(j.accomplished);
    setFailedToComplete(j.failedToComplete);
    setLearned(j.learned);
    setImproveTomorrow(j.improveTomorrow);
    setDifficulties(j.difficulties);
    setFreeNote(j.freeNote);
    setSheetOpen(true);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdate((prev) => {
      if (editing) {
        return {
          ...prev,
          journalEntries: prev.journalEntries.map((j) =>
            j.id === editing.id
              ? {
                  ...j,
                  date,
                  mood,
                  accomplished: accomplished.trim(),
                  failedToComplete: failedToComplete.trim(),
                  learned: learned.trim(),
                  improveTomorrow: improveTomorrow.trim(),
                  difficulties: difficulties.trim(),
                  freeNote: freeNote.trim(),
                  updatedAt: new Date().toISOString(),
                }
              : j,
          ),
        };
      }
      const next: JournalEntry = {
        id: genId('jrnl'),
        date,
        mood,
        accomplished: accomplished.trim(),
        failedToComplete: failedToComplete.trim(),
        learned: learned.trim(),
        improveTomorrow: improveTomorrow.trim(),
        difficulties: difficulties.trim(),
        freeNote: freeNote.trim(),
        updatedAt: new Date().toISOString(),
      };
      return {...prev, journalEntries: [next, ...prev.journalEntries]};
    });
    setSheetOpen(false);
  };

  const moodLabel = (m: MoodType) => {
    const found = MOODS.find((x) => x.id === m);
    return found ? (lang === 'uz' ? found.uz : found.en) : '';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Shaxsiy va xavfsiz — faqat qurilmada saqlanadi' : 'Private daily review stored locally'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
            {lang === 'uz' ? 'Kundalik va tahlil' : 'Journal & Reflection'}
          </h1>
        </div>
        <button type="button" onClick={openNew} className={primaryBtnCls}>
          <Plus className="w-4 h-4" />
          {state.journalEntries.some((j) => j.date === today)
            ? lang === 'uz'
              ? 'Bugungi yozuvni tahrirlash'
              : "Edit today's review"
            : lang === 'uz'
            ? 'Kechki tahlil yozish'
            : 'Write daily review'}
        </button>
      </div>

      {/* 4 Guiding Questions Preview */}
      <Card className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-600 dark:text-slate-400">
        <p><span className="font-semibold text-slate-800 dark:text-slate-200">1.</span> {lang === 'uz' ? 'Bugun nimalarni bajardim?' : 'What did I accomplish today?'}</p>
        <p><span className="font-semibold text-slate-800 dark:text-slate-200">2.</span> {lang === 'uz' ? 'Nimalarni bajara olmadim?' : 'What did I fail to complete?'}</p>
        <p><span className="font-semibold text-slate-800 dark:text-slate-200">3.</span> {lang === 'uz' ? 'Bugun nima oʻrgandim?' : 'What did I learn?'}</p>
        <p><span className="font-semibold text-slate-800 dark:text-slate-200">4.</span> {lang === 'uz' ? 'Ertaga nimani yaxshilashim kerak?' : 'What should I improve tomorrow?'}</p>
      </Card>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input className={`${inputCls} pl-10`} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.search} />
      </div>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            title={lang === 'uz' ? 'Kundalik yozuvlari yoʻq' : 'No journal entries yet'}
            description={lang === 'uz' ? 'Har oqshom 3 daqiqa ajratib, kuningizni halol tahlil qiling.' : 'Spend 3 minutes each evening reviewing your day honestly.'}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((j) => (
            <Card key={j.id} className="p-5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">{j.date}</h3>
                  {j.mood && <p className="text-xs text-slate-500 dark:text-slate-400">{lang === 'uz' ? 'Holat:' : 'Mood:'} {moodLabel(j.mood)}</p>}
                </div>
                <div className="flex items-center">
                  <button type="button" onClick={() => openEdit(j)} className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"><Pencil className="w-4 h-4" /></button>
                  <button type="button" onClick={() => setDeleteId(j.id)} className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
              {j.accomplished && <p className="text-sm text-slate-700 dark:text-slate-300"><span className="font-medium text-slate-900 dark:text-slate-100">{lang === 'uz' ? 'Yutuqlar:' : 'Accomplished:'}</span> {j.accomplished}</p>}
              {j.failedToComplete && <p className="text-sm text-slate-700 dark:text-slate-300"><span className="font-medium text-slate-900 dark:text-slate-100">{lang === 'uz' ? 'Bajarilmagan:' : 'Incomplete:'}</span> {j.failedToComplete}</p>}
              {j.difficulties && <p className="text-sm text-slate-700 dark:text-slate-300"><span className="font-medium text-slate-900 dark:text-slate-100">{lang === 'uz' ? 'Qiyinchiliklar:' : 'Difficulties:'}</span> {j.difficulties}</p>}
              {j.learned && <p className="text-sm text-slate-700 dark:text-slate-300"><span className="font-medium text-slate-900 dark:text-slate-100">{lang === 'uz' ? 'Xulosa / saboq:' : 'Learned:'}</span> {j.learned}</p>}
              {j.improveTomorrow && <p className="text-sm text-slate-700 dark:text-slate-300"><span className="font-medium text-slate-900 dark:text-slate-100">{lang === 'uz' ? 'Ertangi ustuvorlik:' : 'Tomorrow:'}</span> {j.improveTomorrow}</p>}
              {j.freeNote && <p className="text-xs text-slate-500 dark:text-slate-400 pt-1 whitespace-pre-wrap">{j.freeNote}</p>}
            </Card>
          ))}
        </div>
      )}

      <Sheet open={sheetOpen} title={lang === 'uz' ? 'Kunlik tahlil' : 'Daily Review'} onClose={() => setSheetOpen(false)}>
        <form onSubmit={save} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Sana' : 'Date'}</label><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kayfiyat (ixtiyoriy)' : 'Mood (optional)'}</label>
              <select className={inputCls} value={mood} onChange={(e) => setMood(e.target.value as MoodType)}>
                <option value="">—</option>
                {MOODS.map((m) => <option key={m.id} value={m.id}>{lang === 'uz' ? m.uz : m.en}</option>)}
              </select>
            </div>
          </div>
          <div><label className={labelCls}>1. {lang === 'uz' ? 'Bugun nimalarni bajardim?' : 'What did I accomplish today?'}</label><textarea className={`${inputCls} min-h-[68px]`} value={accomplished} onChange={(e) => setAccomplished(e.target.value)} /></div>
          <div><label className={labelCls}>2. {lang === 'uz' ? 'Nimalarni bajara olmadim?' : 'What did I fail to complete?'}</label><textarea className={`${inputCls} min-h-[68px]`} value={failedToComplete} onChange={(e) => setFailedToComplete(e.target.value)} /></div>
          <div><label className={labelCls}>3. {lang === 'uz' ? 'Bugun nima oʻrgandim?' : 'What did I learn?'}</label><textarea className={`${inputCls} min-h-[68px]`} value={learned} onChange={(e) => setLearned(e.target.value)} /></div>
          <div><label className={labelCls}>4. {lang === 'uz' ? 'Ertaga nimani yaxshilashim kerak?' : 'What should I improve tomorrow?'}</label><textarea className={`${inputCls} min-h-[68px]`} value={improveTomorrow} onChange={(e) => setImproveTomorrow(e.target.value)} /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Uchragan qiyinchiliklar' : 'Difficulties encountered'}</label><input className={inputCls} value={difficulties} onChange={(e) => setDifficulties(e.target.value)} /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Qoʻshimcha erkin qayd' : 'Additional notes'}</label><textarea className={`${inputCls} min-h-[68px]`} value={freeNote} onChange={(e) => setFreeNote(e.target.value)} /></div>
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
            onUpdate((prev) => ({...prev, journalEntries: prev.journalEntries.filter((j) => j.id !== deleteId)}));
            setDeleteId(null);
          }
        }}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
