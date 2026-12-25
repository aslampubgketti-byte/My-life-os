import React, {useMemo, useState} from 'react';
import {BookmarkPlus, Eye, FolderPlus, Plus, Search, Star, Trash2, Volume2} from 'lucide-react';
import {AppDataState, ArabicLevel, ArabicVocabItem} from '../../types';
import {ARABIC_LEVELS, ARABIC_VOCAB_BANK} from '../../data/arabicAcademyData';
import {
  computeNextArabicReview,
  findArabicVoice,
  recordArabicStudy,
  speakArabicIfAvailable,
} from '../../lib/arabicUtils';
import {genId, todayISO} from '../../lib/utils';
import {
  EmptyState,
  inputCls,
  labelCls,
  primaryBtnCls,
  secondaryBtnCls,
  Sheet,
} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

export const ArabicVocabulary: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const ar = state.arabicAcademy;
  const today = todayISO();
  const hasVoice = Boolean(findArabicVoice());

  const [tab, setTab] = useState<'my' | 'bank' | 'cards'>('bank');
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<'all' | ArabicLevel>('all');
  const [topicFilter, setTopicFilter] = useState('all');
  const [favOnly, setFavOnly] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [wArabic, setWArabic] = useState('');
  const [wTranslit, setWTranslit] = useState('');
  const [wUz, setWUz] = useState('');
  const [wTopic, setWTopic] = useState('Umumiy');
  const [wLevel, setWLevel] = useState<ArabicLevel>('A1');
  const [wNotes, setWNotes] = useState('');
  const [newCollection, setNewCollection] = useState('');

  const [cardIdx, setCardIdx] = useState(0);
  const [cardRevealed, setCardRevealed] = useState(false);

  const bankTopics = useMemo(
    () => Array.from(new Set(ARABIC_VOCAB_BANK.map((w) => w.topic))),
    [],
  );

  const filteredBank = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ARABIC_VOCAB_BANK.filter((w) => {
      if (levelFilter !== 'all' && w.level !== levelFilter) return false;
      if (topicFilter !== 'all' && w.topic !== topicFilter) return false;
      if (!q) return true;
      return (
        w.arabic.includes(q) ||
        w.transliteration.toLowerCase().includes(q) ||
        w.uz.toLowerCase().includes(q) ||
        w.en.toLowerCase().includes(q)
      );
    });
  }, [query, levelFilter, topicFilter]);

  const filteredMy = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.arabicVocab.filter((w) => {
      const meta = ar.vocabMeta[w.id];
      if (levelFilter !== 'all' && (meta?.level ?? 'A1') !== levelFilter) return false;
      if (favOnly && !meta?.favorite) return false;
      if (!q) return true;
      return (
        w.arabic.includes(q) ||
        w.transliteration.toLowerCase().includes(q) ||
        w.translation.toLowerCase().includes(q)
      );
    });
  }, [state.arabicVocab, ar.vocabMeta, query, levelFilter, favOnly]);

  const dueCards = useMemo(() => {
    return state.arabicVocab.filter((w) => {
      const meta = ar.vocabMeta[w.id];
      return !meta?.mastered && (!meta?.nextReviewDate || meta.nextReviewDate <= today);
    });
  }, [state.arabicVocab, ar.vocabMeta, today]);

  const totalReviews = Object.values(ar.vocabMeta).reduce((s, m) => s + m.reviews, 0);
  const totalCorrect = Object.values(ar.vocabMeta).reduce((s, m) => s + m.correct, 0);
  const accuracy = totalReviews > 0 ? Math.round((totalCorrect / totalReviews) * 100) : null;

  const saveFromBank = (item: (typeof ARABIC_VOCAB_BANK)[number]) => {
    if (state.arabicVocab.some((v) => v.arabic === item.arabic)) return;
    const id = genId('arvoc');
    const newItem: ArabicVocabItem = {
      id,
      arabic: item.arabic,
      transliteration: item.transliteration,
      translation: lang === 'uz' ? item.uz : item.en,
      notes: item.registerNote || 'MSA (الفصحى)',
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) =>
      recordArabicStudy(
        {
          ...prev,
          arabicVocab: [newItem, ...prev.arabicVocab],
          arabicAcademy: {
            ...prev.arabicAcademy,
            vocabMeta: {
              ...prev.arabicAcademy.vocabMeta,
              [id]: {
                level: item.level,
                topic: item.topic,
                exampleAr: item.exampleAr,
                exampleTranslit: item.exampleTranslit,
                exampleUz: item.exampleUz,
                synonyms: item.synonyms,
                antonyms: item.antonyms,
                box: 1,
                ease: 2.5,
                intervalDays: 0,
                nextReviewDate: today,
                reviews: 0,
                correct: 0,
                lapses: 0,
              },
            },
          },
        },
        'vocabulary',
        1,
        8,
      ),
    );
  };

  const addCustomWord = () => {
    if (!wArabic.trim() || !wUz.trim()) return;
    const id = genId('arvoc');
    const newItem: ArabicVocabItem = {
      id,
      arabic: wArabic.trim(),
      transliteration: wTranslit.trim(),
      translation: wUz.trim(),
      notes: wNotes.trim(),
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) =>
      recordArabicStudy(
        {
          ...prev,
          arabicVocab: [newItem, ...prev.arabicVocab],
          arabicAcademy: {
            ...prev.arabicAcademy,
            vocabMeta: {
              ...prev.arabicAcademy.vocabMeta,
              [id]: {
                level: wLevel,
                topic: wTopic.trim() || 'Umumiy',
                box: 1,
                ease: 2.5,
                intervalDays: 0,
                nextReviewDate: today,
                reviews: 0,
                correct: 0,
                lapses: 0,
              },
            },
          },
        },
        'vocabulary',
        1,
        5,
      ),
    );
    setWArabic('');
    setWTranslit('');
    setWUz('');
    setWNotes('');
    setAddOpen(false);
  };

  const toggleFavorite = (id: string) => {
    onUpdate((prev) => {
      const cur = prev.arabicAcademy.vocabMeta[id];
      return {
        ...prev,
        arabicAcademy: {
          ...prev.arabicAcademy,
          vocabMeta: {
            ...prev.arabicAcademy.vocabMeta,
            [id]: cur
              ? {...cur, favorite: !cur.favorite}
              : {
                  level: 'A1',
                  topic: 'Umumiy',
                  box: 1,
                  ease: 2.5,
                  intervalDays: 0,
                  nextReviewDate: today,
                  reviews: 0,
                  correct: 0,
                  lapses: 0,
                  favorite: true,
                },
          },
        },
      };
    });
  };

  const gradeCard = (word: ArabicVocabItem, quality: 'again' | 'good' | 'easy') => {
    onUpdate((prev) => {
      const nextMeta = computeNextArabicReview(prev.arabicAcademy.vocabMeta[word.id], quality);
      return recordArabicStudy(
        {
          ...prev,
          arabicAcademy: {
            ...prev.arabicAcademy,
            vocabMeta: {...prev.arabicAcademy.vocabMeta, [word.id]: nextMeta},
          },
        },
        'vocabulary',
        1,
        quality === 'again' ? 2 : 8,
        {correct: quality === 'again' ? 0 : 1, total: 1},
      );
    });
    setCardRevealed(false);
    setCardIdx((i) => i + 1);
  };

  const activeCard = dueCards.length > 0 ? dueCards[cardIdx % dueCards.length] : null;

  return (
    <div className="space-y-4">
      {/* Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="glass-surface rounded-2xl p-4">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Saqlangan soʻzlar' : 'Saved words'}
          </p>
          <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
            {state.arabicVocab.length}
          </p>
        </div>
        <div className="glass-surface rounded-2xl p-4">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Takrorlash kerak' : 'Due for review'}
          </p>
          <p className="text-xl font-bold tabular-nums text-amber-700 dark:text-amber-300 mt-0.5">
            {dueCards.length}
          </p>
        </div>
        <div className="glass-surface rounded-2xl p-4">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Takrorlashlar' : 'Reviewed'}
          </p>
          <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
            {totalReviews}
          </p>
        </div>
        <div className="glass-surface rounded-2xl p-4">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Aniqlik' : 'Accuracy'}
          </p>
          <p className="text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
            {accuracy !== null ? `${accuracy}%` : '—'}
          </p>
        </div>
      </div>

      {/* Mode Switch + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="glass-surface inline-flex p-1 rounded-2xl">
          {(
            [
              {id: 'bank', uz: 'Fusha banki (A1–C2)', en: 'MSA Bank'},
              {id: 'my', uz: 'Mening lugʻatim', en: 'My Words'},
              {id: 'cards', uz: 'Fleshkartalar', en: 'Flashcards'},
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium cursor-pointer ${
                tab === item.id
                  ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {lang === 'uz' ? item.uz : item.en}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setAddOpen(true)} className={primaryBtnCls}>
          <Plus className="w-4 h-4" />
          {lang === 'uz' ? 'Soʻz qoʻshish' : 'Add word'}
        </button>
      </div>

      {tab !== 'cards' && (
        <div className="glass-surface rounded-3xl p-4 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === 'uz' ? 'Arabcha yoki oʻzbekcha qidirish...' : 'Search words...'}
              className={`${inputCls} pl-9`}
            />
          </div>
          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value as 'all' | ArabicLevel)}
            className="min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/10 text-xs"
          >
            <option value="all">CEFR: {lang === 'uz' ? 'Barchasi' : 'All'}</option>
            {ARABIC_LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
          {tab === 'bank' && (
            <select
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              className="min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/10 text-xs"
            >
              <option value="all">{lang === 'uz' ? 'Barcha mavzular' : 'All topics'}</option>
              {bankTopics.map((tp) => (
                <option key={tp} value={tp}>
                  {tp}
                </option>
              ))}
            </select>
          )}
          {tab === 'my' && (
            <button
              type="button"
              onClick={() => setFavOnly((v) => !v)}
              className={`min-h-[44px] px-3 rounded-xl text-xs font-medium border inline-flex items-center gap-1.5 cursor-pointer ${
                favOnly
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-200'
                  : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Star className="w-3.5 h-3.5" />
              {lang === 'uz' ? 'Sevimli' : 'Favorites'}
            </button>
          )}
        </div>
      )}

      {tab === 'bank' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredBank.map((item) => {
            const saved = state.arabicVocab.some((v) => v.arabic === item.arabic);
            return (
              <div key={item.id} className="glass-surface rounded-3xl p-4 sm:p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                      {item.level} · {item.topic}
                    </p>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                      {lang === 'uz' ? item.uz : item.en}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {item.transliteration}
                    </p>
                  </div>
                  <p className="rtl-arabic text-2xl sm:text-3xl text-slate-900 dark:text-white shrink-0">
                    {item.arabic}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50/80 dark:bg-white/[0.03] p-3 space-y-1">
                  <p className="rtl-arabic text-base text-slate-900 dark:text-slate-100">
                    {item.exampleAr}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{item.exampleUz}</p>
                </div>

                {(item.synonyms || item.antonyms) && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {item.synonyms ? `${lang === 'uz' ? 'Sinonim' : 'Syn'}: ${item.synonyms} ` : ''}
                    {item.antonyms ? `· ${lang === 'uz' ? 'Antonim' : 'Ant'}: ${item.antonyms}` : ''}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-1.5">
                    {hasVoice && (
                      <button
                        type="button"
                        onClick={() => speakArabicIfAvailable(item.arabic, 0.85)}
                        aria-label="Listen"
                        className="min-h-[34px] min-w-[34px] rounded-xl bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <span className="text-[10px] text-slate-400">MSA (الفصحى)</span>
                  </div>
                  <button
                    type="button"
                    disabled={saved}
                    onClick={() => saveFromBank(item)}
                    className={
                      saved
                        ? 'min-h-[34px] px-3 rounded-xl text-xs font-medium bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                        : 'min-h-[34px] px-3 rounded-xl text-xs font-medium bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-600 text-white inline-flex items-center gap-1.5 cursor-pointer'
                    }
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    {saved ? (lang === 'uz' ? 'Saqlangan' : 'Saved') : lang === 'uz' ? 'Saqlash' : 'Save'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'my' && (
        <div className="space-y-3">
          {/* Personal Collections */}
          <div className="glass-surface rounded-2xl p-3.5 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {lang === 'uz' ? 'Toʻplamlar:' : 'Collections:'}
            </span>
            {ar.vocabCollections.map((c) => (
              <span
                key={c}
                className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-[11px] font-medium text-slate-700 dark:text-slate-200"
              >
                {c}
              </span>
            ))}
            <div className="flex items-center gap-1.5 ml-auto">
              <input
                type="text"
                value={newCollection}
                onChange={(e) => setNewCollection(e.target.value)}
                placeholder={lang === 'uz' ? 'Yangi toʻplam' : 'New collection'}
                className="min-h-[32px] w-32 px-2.5 rounded-lg bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/10 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  const name = newCollection.trim();
                  if (!name) return;
                  onUpdate((prev) => ({
                    ...prev,
                    arabicAcademy: {
                      ...prev.arabicAcademy,
                      vocabCollections: Array.from(new Set([...prev.arabicAcademy.vocabCollections, name])),
                    },
                  }));
                  setNewCollection('');
                }}
                aria-label="Add collection"
                className="min-h-[32px] min-w-[32px] rounded-lg bg-slate-200 dark:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {filteredMy.length === 0 ? (
            <div className="glass-surface rounded-3xl p-6">
              <EmptyState
                title={lang === 'uz' ? 'Lugʻatingiz boʻsh' : 'No saved words yet'}
                description={
                  lang === 'uz'
                    ? 'Fusha bankidan soʻz saqlang yoki oʻz soʻzlaringizni qoʻshing.'
                    : 'Save words from the MSA Bank or add custom entries.'
                }
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredMy.map((w) => {
                const meta = ar.vocabMeta[w.id];
                return (
                  <div key={w.id} className="glass-surface rounded-3xl p-4 flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">{w.translation}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {w.transliteration}
                        {meta ? ` · ${meta.level} · ${lang === 'uz' ? 'Takror' : 'Review'}: ${meta.nextReviewDate}` : ''}
                      </p>
                      {w.notes && <p className="text-[11px] text-slate-500">{w.notes}</p>}
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <p className="rtl-arabic text-2xl text-slate-900 dark:text-white">{w.arabic}</p>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => toggleFavorite(w.id)}
                          aria-label="Favorite"
                          className={`min-w-[30px] min-h-[30px] rounded-lg flex items-center justify-center cursor-pointer ${
                            meta?.favorite ? 'text-amber-500' : 'text-slate-400'
                          }`}
                        >
                          <Star className="w-3.5 h-3.5" fill={meta?.favorite ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              arabicVocab: prev.arabicVocab.filter((x) => x.id !== w.id),
                            }))
                          }
                          aria-label="Delete word"
                          className="min-w-[30px] min-h-[30px] rounded-lg text-slate-400 hover:text-red-500 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'cards' && (
        <div className="glass-surface rounded-3xl p-6 text-center space-y-5">
          {!activeCard ? (
            <EmptyState
              title={
                state.arabicVocab.length === 0
                  ? lang === 'uz'
                    ? 'Fleshkartalar uchun avval soʻz saqlang'
                    : 'Save words to start flashcard review'
                  : lang === 'uz'
                  ? 'Bugungi barcha takrorlashlar yakunlandi!'
                  : 'All due flashcards reviewed for today!'
              }
            />
          ) : (
            <>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {dueCards.length} {lang === 'uz' ? 'ta soʻz navbatda' : 'cards due'}
              </p>
              <p className="rtl-arabic text-5xl sm:text-6xl text-slate-900 dark:text-white py-3 text-center">
                {activeCard.arabic}
              </p>
              {cardRevealed ? (
                <div className="space-y-2 animate-fade-in">
                  <p className="text-lg font-bold text-emerald-800 dark:text-emerald-300">
                    {activeCard.translation}
                  </p>
                  <p className="text-xs text-slate-500">{activeCard.transliteration}</p>
                  {ar.vocabMeta[activeCard.id]?.exampleAr && (
                    <p className="rtl-arabic text-lg text-slate-700 dark:text-slate-200 text-center pt-1">
                      {ar.vocabMeta[activeCard.id].exampleAr}
                    </p>
                  )}
                  <div className="flex flex-wrap justify-center gap-2 pt-3">
                    <button
                      type="button"
                      onClick={() => gradeCard(activeCard, 'again')}
                      className="min-h-[42px] px-4 rounded-xl bg-red-600/15 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer"
                    >
                      {lang === 'uz' ? 'Qayta (1 kun)' : 'Again (1d)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => gradeCard(activeCard, 'good')}
                      className="min-h-[42px] px-4 rounded-xl bg-amber-500/15 text-amber-800 dark:text-amber-200 text-xs font-semibold cursor-pointer"
                    >
                      {lang === 'uz' ? 'Yaxshi' : 'Good'}
                    </button>
                    <button
                      type="button"
                      onClick={() => gradeCard(activeCard, 'easy')}
                      className="min-h-[42px] px-4 rounded-xl bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      {lang === 'uz' ? 'Oson' : 'Easy'}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setCardRevealed(true)}
                  className={primaryBtnCls}
                >
                  <Eye className="w-4 h-4" />
                  {lang === 'uz' ? 'Tarjimani koʻrsatish' : 'Reveal meaning'}
                </button>
              )}
            </>
          )}
        </div>
      )}

      <Sheet
        open={addOpen}
        title={lang === 'uz' ? 'Yangi arabcha soʻz qoʻshish' : 'Add Arabic word'}
        onClose={() => setAddOpen(false)}
      >
        <div className="space-y-3">
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Arabcha yozuvi' : 'Arabic script'}</label>
            <input
              type="text"
              dir="rtl"
              value={wArabic}
              onChange={(e) => setWArabic(e.target.value)}
              placeholder="مِثَالٌ"
              className={`${inputCls} arabic-inline text-xl`}
            />
          </div>
          <div>
            <label className={labelCls}>Transliteration</label>
            <input
              type="text"
              value={wTranslit}
              onChange={(e) => setWTranslit(e.target.value)}
              placeholder="mithālun"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Oʻzbekcha tarjimasi' : 'Meaning'}</label>
            <input
              type="text"
              value={wUz}
              onChange={(e) => setWUz(e.target.value)}
              placeholder="Misol"
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>CEFR</label>
              <select
                value={wLevel}
                onChange={(e) => setWLevel(e.target.value as ArabicLevel)}
                className={inputCls}
              >
                {ARABIC_LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{lang === 'uz' ? 'Mavzu' : 'Topic'}</label>
              <input
                type="text"
                value={wTopic}
                onChange={(e) => setWTopic(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Izoh' : 'Notes'}</label>
            <input
              type="text"
              value={wNotes}
              onChange={(e) => setWNotes(e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setAddOpen(false)} className={secondaryBtnCls}>
              {lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
            </button>
            <button type="button" onClick={addCustomWord} className={primaryBtnCls}>
              {lang === 'uz' ? 'Saqlash' : 'Save'}
            </button>
          </div>
        </div>
      </Sheet>
    </div>
  );
};
