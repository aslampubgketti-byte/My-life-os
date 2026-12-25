import React, {useMemo, useState} from 'react';
import {Brain, Plus, RotateCcw, Trash2} from 'lucide-react';
import {AppDataState, IlmCategory, IlmSRSCard} from '../../types';
import {
  computeNextIlmReview,
  getCategoryLabel,
  getIlmWeakTopics,
  ILM_CATEGORIES,
  recordIlmStudy,
} from '../../lib/ilmUtils';
import {genId, todayISO} from '../../lib/utils';
import {Card, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

export const IlmSRS: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const ilm = state.ilmAcademy;
  const today = todayISO();

  const [revealed, setRevealed] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [topic, setTopic] = useState('');
  const [category, setCategory] = useState<IlmCategory>('general_knowledge');
  const [sourceKind, setSourceKind] = useState<IlmSRSCard['sourceKind']>('concept');

  const dueCards = useMemo(
    () => ilm.srsCards.filter((c) => c.nextReviewDate <= today),
    [ilm.srsCards, today],
  );
  const activeCard = dueCards[0] ?? null;

  const weakTopics = useMemo(
    () => getIlmWeakTopics(ilm.exerciseAttempts).filter((w) => w.pct < 75).slice(0, 4),
    [ilm.exerciseAttempts],
  );

  const handleRate = (quality: 'again' | 'hard' | 'good' | 'easy') => {
    if (!activeCard) return;
    const nextCard = computeNextIlmReview(activeCard, quality, today);
    setRevealed(false);
    onUpdate((prev) => {
      const updated: AppDataState = {
        ...prev,
        ilmAcademy: {
          ...prev.ilmAcademy,
          srsCards: prev.ilmAcademy.srsCards.map((c) => (c.id === activeCard.id ? nextCard : c)),
        },
      };
      return recordIlmStudy(updated, {
        minutes: 1,
        xp: quality === 'again' ? 2 : 6,
        category: activeCard.category,
      });
    });
  };

  const saveCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!front.trim() || !back.trim()) return;
    const card: IlmSRSCard = {
      id: genId('ilmsrs'),
      front: front.trim(),
      back: back.trim(),
      topic: topic.trim() || (lang === 'uz' ? 'Umumiy' : 'General'),
      category,
      sourceKind,
      box: 1,
      ease: 2.5,
      intervalDays: 0,
      nextReviewDate: today,
      reviews: 0,
      correct: 0,
      lapses: 0,
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({
      ...prev,
      ilmAcademy: {
        ...prev.ilmAcademy,
        srsCards: [card, ...prev.ilmAcademy.srsCards],
      },
    }));
    setFront('');
    setBack('');
    setTopic('');
    setSheetOpen(false);
  };

  const deleteCard = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      ilmAcademy: {
        ...prev.ilmAcademy,
        srsCards: prev.ilmAcademy.srsCards.filter((c) => c.id !== id),
      },
    }));
  };

  const createWeakCard = (wtTopic: string, wtCat: IlmCategory) => {
    setTopic(wtTopic);
    setCategory(wtCat);
    setSourceKind('difficult_question');
    setSheetOpen(true);
  };

  return (
    <div className="space-y-4">
      <Card className="p-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Brain className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            {lang === 'uz' ? 'Oraliq takrorlash (SM-2 / Leitner)' : 'Spaced Repetition (SM-2 / Leitner)'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {lang === 'uz'
              ? `Jami: ${ilm.srsCards.length} · Bugun takrorlanadigan: ${dueCards.length}`
              : `Total: ${ilm.srsCards.length} · Due today: ${dueCards.length}`}
          </p>
        </div>
        <button type="button" onClick={() => setSheetOpen(true)} className={primaryBtnCls}>
          <Plus className="w-4 h-4" />
          {lang === 'uz' ? 'Karta qoʻshish' : 'Add card'}
        </button>
      </Card>

      {/* Review Queue */}
      {activeCard ? (
        <Card className="p-6 text-center space-y-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-300">
            {getCategoryLabel(activeCard.category, lang)} · {activeCard.topic} · Box {activeCard.box}/5
          </p>
          <p className="text-xl font-bold text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
            {activeCard.front}
          </p>
          {revealed ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/[0.09] text-base text-emerald-800 dark:text-emerald-300 whitespace-pre-wrap">
                {activeCard.back}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => handleRate('again')}
                  className="min-h-[44px] rounded-xl bg-red-500/15 border border-red-500/30 text-red-700 dark:text-red-300 text-xs font-bold cursor-pointer"
                >
                  {lang === 'uz' ? 'Qayta (1 kun)' : 'Again (1d)'}
                </button>
                <button
                  type="button"
                  onClick={() => handleRate('hard')}
                  className="min-h-[44px] rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs font-bold cursor-pointer"
                >
                  {lang === 'uz' ? 'Qiyin' : 'Hard'}
                </button>
                <button
                  type="button"
                  onClick={() => handleRate('good')}
                  className="min-h-[44px] rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-800 dark:text-sky-300 text-xs font-bold cursor-pointer"
                >
                  {lang === 'uz' ? 'Yaxshi' : 'Good'}
                </button>
                <button
                  type="button"
                  onClick={() => handleRate('easy')}
                  className="min-h-[44px] rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-bold cursor-pointer"
                >
                  {lang === 'uz' ? 'Oson' : 'Easy'}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setRevealed(true)} className={secondaryBtnCls}>
              <RotateCcw className="w-4 h-4" />
              {lang === 'uz' ? 'Javobni koʻrish' : 'Show answer'}
            </button>
          )}
        </Card>
      ) : (
        <Card className="p-5 text-center space-y-1">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {ilm.srsCards.length === 0
              ? lang === 'uz'
                ? 'Hozircha takrorlash kartalari yoʻq'
                : 'No spaced-repetition cards yet'
              : lang === 'uz'
              ? 'Bugungi barcha takrorlashlar yakunlandi!'
              : 'All due reviews completed for today!'}
          </p>
          <p className="text-xs text-slate-500">
            {lang === 'uz'
              ? 'Qiyin tushunchalar yoki xato qilingan savollarni karta sifatida saqlang.'
              : 'Save key concepts or missed questions to remember them long-term.'}
          </p>
        </Card>
      )}

      {/* Weak topic shortcut */}
      {weakTopics.length > 0 && (
        <Card className="p-4 space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Zaif mavzulardan karta yaratish' : 'Turn Weak Topics into Cards'}
          </h3>
          <div className="flex flex-wrap gap-2">
            {weakTopics.map((wt) => (
              <button
                key={`${wt.category}-${wt.topic}`}
                type="button"
                onClick={() => createWeakCard(wt.topic, wt.category)}
                className={`${secondaryBtnCls} min-h-[34px] text-xs`}
              >
                + {wt.topic} ({wt.pct}%)
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* All Cards List */}
      <Card className="p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {lang === 'uz' ? 'Saqlangan barcha kartalar' : 'All Saved Cards'}
        </h3>
        {ilm.srsCards.length === 0 ? (
          <EmptyState
            title={lang === 'uz' ? 'Roʻyxat boʻsh' : 'No cards saved'}
            description={lang === 'uz' ? 'Yangi karta qoʻshish uchun yuqoridagi tugmani bosing.' : 'Tap "Add card" to start your memory deck.'}
          />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-white/[0.08]">
            {ilm.srsCards.map((c) => (
              <div key={c.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                <div className="min-w-0 space-y-0.5">
                  <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{c.front}</p>
                  <p className="text-slate-500 truncate">{c.back}</p>
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    {c.topic} · Box {c.box}/5 · Ease {c.ease} · {lang === 'uz' ? 'Keyingi:' : 'Next:'} {c.nextReviewDate}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteCard(c.id)}
                  className="min-w-[34px] min-h-[34px] flex items-center justify-center text-slate-400 hover:text-red-600 cursor-pointer"
                  aria-label="Delete card"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={lang === 'uz' ? 'Yangi takrorlash kartasi' : 'New SRS Card'}
      >
        <form onSubmit={saveCard} className="space-y-3">
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Old tomon (Savol / Tushuncha)' : 'Front (Question / Concept)'}</label>
            <textarea required rows={2} className={inputCls} value={front} onChange={(e) => setFront(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Orqa tomon (Javob / Izoh)' : 'Back (Answer / Explanation)'}</label>
            <textarea required rows={3} className={inputCls} value={back} onChange={(e) => setBack(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Mavzu' : 'Topic'}</label>
              <input className={inputCls} value={topic} onChange={(e) => setTopic(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Kategoriya' : 'Category'}</label>
              <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as IlmCategory)}>
                {ILM_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'uz' ? c.uz : c.en}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Manba turi' : 'Source kind'}</label>
            <select className={inputCls} value={sourceKind} onChange={(e) => setSourceKind(e.target.value as IlmSRSCard['sourceKind'])}>
              <option value="concept">{lang === 'uz' ? 'Muhim tushuncha' : 'Concept'}</option>
              <option value="difficult_question">{lang === 'uz' ? 'Qiyin savol' : 'Difficult Question'}</option>
              <option value="flashcard">{lang === 'uz' ? 'Fleshkarta' : 'Flashcard'}</option>
              <option value="review">{lang === 'uz' ? 'Qayta koʻrib chiqish' : 'Review item'}</option>
            </select>
          </div>
          <button type="submit" className={`${primaryBtnCls} w-full`}>
            {lang === 'uz' ? 'Kartani saqlash' : 'Save card'}
          </button>
        </form>
      </Sheet>
    </div>
  );
};
