import React, {useMemo, useState} from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Highlighter,
  Plus,
  Trash2,
  Volume2,
  XCircle,
} from 'lucide-react';
import {AppDataState, ArabicLevel, ArabicVocabItem} from '../../types';
import {ARABIC_LEVELS, ARABIC_READING_PASSAGES} from '../../data/arabicAcademyData';
import {findArabicVoice, recordArabicStudy, speakArabicIfAvailable} from '../../lib/arabicUtils';
import {genId, todayISO} from '../../lib/utils';
import {Card, primaryBtnCls, secondaryBtnCls, inputCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

const GENRE_LABELS: Record<string, {uz: string; en: string}> = {
  intro: {uz: 'Tanishtiruv', en: 'Intro'},
  dialogue: {uz: 'Dialog', en: 'Dialogue'},
  story: {uz: 'Hikoya', en: 'Story'},
  news: {uz: 'Yangilik', en: 'News'},
  article: {uz: 'Maqola', en: 'Article'},
  literary: {uz: 'Adabiy-uslubiy', en: 'Literary'},
};

function stripEdgePunctuation(word: string): string {
  return word.replace(/[.,،؛:!?؟()«»"'ـ]/g, '').trim();
}

export const ArabicReading: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const ar = state.arabicAcademy;
  const today = todayISO();

  const [levelFilter, setLevelFilter] = useState<'all' | ArabicLevel>('all');
  const [selectedId, setSelectedId] = useState<string>(ARABIC_READING_PASSAGES[0].id);
  const [showTranslation, setShowTranslation] = useState(false);
  const [selectedWord, setSelectedWord] = useState<{ar: string; translit: string; uz: string} | null>(null);
  const [highlightDraft, setHighlightDraft] = useState('');
  const [highlightNote, setHighlightNote] = useState('');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [savedNotice, setSavedNotice] = useState('');

  const hasVoice = Boolean(findArabicVoice());

  const filtered = useMemo(
    () => ARABIC_READING_PASSAGES.filter((p) => levelFilter === 'all' || p.level === levelFilter),
    [levelFilter],
  );

  const passage =
    ARABIC_READING_PASSAGES.find((p) => p.id === selectedId) ||
    filtered[0] ||
    ARABIC_READING_PASSAGES[0];

  const isCompleted = ar.completedReadingIds.includes(passage.id);
  const isBookmarked = ar.bookmarkedReadingIds.includes(passage.id);
  const passageHighlights = ar.readingHighlights.filter((h) => h.passageId === passage.id);

  const flashNotice = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(''), 2500);
  };

  const toggleBookmark = () => {
    onUpdate((prev) => {
      const has = prev.arabicAcademy.bookmarkedReadingIds.includes(passage.id);
      return {
        ...prev,
        arabicAcademy: {
          ...prev.arabicAcademy,
          bookmarkedReadingIds: has
            ? prev.arabicAcademy.bookmarkedReadingIds.filter((id) => id !== passage.id)
            : [...prev.arabicAcademy.bookmarkedReadingIds, passage.id],
        },
      };
    });
  };

  const lookupToken = (rawToken: string) => {
    const clean = stripEdgePunctuation(rawToken);
    if (!clean) return;
    const match = passage.glossary.find(
      (g) => stripEdgePunctuation(g.ar) === clean || clean.includes(stripEdgePunctuation(g.ar)),
    );
    if (match) {
      setSelectedWord(match);
    } else {
      setSelectedWord({
        ar: clean,
        translit: '',
        uz: lang === 'uz'
          ? 'Bu soʻz qisqa lugʻatda yoʻq — oʻz tarjimangizni kiritib saqlashingiz yoki AI ustozdan soʻrashingiz mumkin.'
          : 'Not in this passage glossary yet — you can save it to vocabulary or ask the AI Teacher.',
      });
    }
  };

  const saveWordToVocab = (entry: {ar: string; translit: string; uz: string}) => {
    const already = state.arabicVocab.some((v) => v.arabic.trim() === entry.ar.trim());
    if (already) {
      flashNotice(lang === 'uz' ? 'Bu soʻz lugʻatingizda mavjud.' : 'Already in your vocabulary.');
      return;
    }
    const newItem: ArabicVocabItem = {
      id: genId('arvoc'),
      arabic: entry.ar,
      transliteration: entry.translit,
      translation: entry.uz.startsWith('Bu soʻz') || entry.uz.startsWith('Not in') ? '' : entry.uz,
      notes: `${passage.level} · ${passage.titleUz}`,
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({
      ...prev,
      arabicVocab: [newItem, ...prev.arabicVocab],
      arabicAcademy: {
        ...prev.arabicAcademy,
        vocabMeta: {
          ...prev.arabicAcademy.vocabMeta,
          [newItem.id]: {
            level: passage.level,
            topic: lang === 'uz' ? 'Oʻqish matnlari' : 'Reading',
            collection: passage.titleUz,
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
    }));
    flashNotice(lang === 'uz' ? 'Lugʻatga saqlandi!' : 'Saved to vocabulary!');
  };

  const addHighlight = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = highlightDraft.trim();
    if (!txt) return;
    onUpdate((prev) => ({
      ...prev,
      arabicAcademy: {
        ...prev.arabicAcademy,
        readingHighlights: [
          {
            id: genId('arhl'),
            passageId: passage.id,
            text: txt,
            note: highlightNote.trim() || undefined,
            createdAt: new Date().toISOString(),
          },
          ...prev.arabicAcademy.readingHighlights,
        ],
      },
    }));
    setHighlightDraft('');
    setHighlightNote('');
  };

  const removeHighlight = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      arabicAcademy: {
        ...prev.arabicAcademy,
        readingHighlights: prev.arabicAcademy.readingHighlights.filter((h) => h.id !== id),
      },
    }));
  };

  const markPassageCompleted = () => {
    const correctCount = passage.questions.reduce(
      (sum, q, idx) => sum + (quizAnswers[`${passage.id}-${idx}`] === q.correctIdx ? 1 : 0),
      0,
    );
    const totalQ = passage.questions.length;
    onUpdate((prev) => {
      const alreadyDone = prev.arabicAcademy.completedReadingIds.includes(passage.id);
      const nextBase: AppDataState = {
        ...prev,
        arabicAcademy: {
          ...prev.arabicAcademy,
          completedReadingIds: alreadyDone
            ? prev.arabicAcademy.completedReadingIds
            : [...prev.arabicAcademy.completedReadingIds, passage.id],
          exerciseAttempts: [
            ...prev.arabicAcademy.exerciseAttempts,
            {
              id: genId('arex'),
              exerciseId: passage.id,
              type: 'reading',
              level: passage.level,
              skill: 'reading',
              correct: totalQ > 0 ? correctCount === totalQ : true,
              date: today,
              createdAt: new Date().toISOString(),
            },
          ],
        },
      };
      return recordArabicStudy(nextBase, 'reading', 8, alreadyDone ? 5 : 25, {
        correct: correctCount,
        total: totalQ,
      });
    });
    flashNotice(lang === 'uz' ? 'Matn tugallandi! (+XP)' : 'Passage completed! (+XP)');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
            {lang === 'uz' ? 'Fusha mutolaa (A1–C2)' : 'MSA Reading Library (A1–C2)'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {lang === 'uz'
              ? 'Mualliflik huquqidan xoli asl MSA matnlar. Soʻzni bosib maʼnosini koʻring va lugʻatga saqlang.'
              : 'Original MSA passages. Tap any word to inspect glossary notes or save to vocabulary.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setLevelFilter('all')}
            className={`min-h-[34px] px-3 rounded-lg text-xs font-medium cursor-pointer ${
              levelFilter === 'all'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'glass-card text-slate-600 dark:text-slate-300'
            }`}
          >
            {lang === 'uz' ? 'Barchasi' : 'All'}
          </button>
          {ARABIC_LEVELS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium cursor-pointer ${
                levelFilter === lvl
                  ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                  : 'glass-card text-slate-600 dark:text-slate-300'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {/* Passage Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {filtered.map((p) => {
          const done = ar.completedReadingIds.includes(p.id);
          const bm = ar.bookmarkedReadingIds.includes(p.id);
          const active = p.id === passage.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setSelectedId(p.id);
                setSelectedWord(null);
                setShowTranslation(false);
              }}
              className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--lg-accent-soft)] border-[var(--lg-accent-border)]'
                  : 'glass-surface-subtle hover:bg-slate-50 dark:hover:bg-white/[0.03]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span>{p.level} · {lang === 'uz' ? GENRE_LABELS[p.genre]?.uz : GENRE_LABELS[p.genre]?.en}</span>
                <span className="flex items-center gap-1">
                  {bm && <Bookmark className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
                  {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />}
                </span>
              </div>
              <p className="font-arabic text-xl text-slate-900 dark:text-slate-100 mt-1" dir="rtl">
                {p.titleAr}
              </p>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mt-0.5 truncate">
                {p.titleUz}
              </p>
            </button>
          );
        })}
      </div>

      {/* Main Reader */}
      <Card className="p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {passage.level} · {passage.originalNote}
            </p>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">{passage.titleUz}</h3>
            <p className="font-arabic text-2xl text-slate-900 dark:text-slate-100 mt-1" dir="rtl">
              {passage.titleAr}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hasVoice && (
              <button
                type="button"
                onClick={() => speakArabicIfAvailable(passage.textAr, 0.85)}
                className={secondaryBtnCls}
                title={lang === 'uz' ? 'Qurilma ovozi bilan oʻqish' : 'Read with device Arabic voice'}
              >
                <Volume2 className="w-4 h-4" />
                {lang === 'uz' ? 'Tinglash' : 'Read aloud'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowTranslation((v) => !v)}
              className={secondaryBtnCls}
            >
              {showTranslation ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              {lang === 'uz' ? (showTranslation ? 'Tarjimani yashirish' : 'Tarjimani koʻrish') : (showTranslation ? 'Hide translation' : 'Show translation')}
            </button>
            <button
              type="button"
              onClick={toggleBookmark}
              className={`min-h-[40px] px-3 rounded-xl border flex items-center gap-1.5 text-xs font-medium cursor-pointer ${
                isBookmarked
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                  : 'border-slate-200 dark:border-white/[0.09] text-slate-700 dark:text-slate-300'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
              {lang === 'uz' ? 'Xatchoʻp' : 'Bookmark'}
            </button>
          </div>
        </div>

        {/* Interactive Tappable Arabic Passage */}
        <div
          className="p-4 sm:p-5 rounded-2xl glass-surface-subtle space-y-3"
          dir="rtl"
        >
          {passage.textAr.split('\n').map((line, li) => (
            <p key={li} className="rtl-arabic text-2xl sm:text-[26px] leading-[2.15] text-slate-900 dark:text-slate-100">
              {line.split(/\s+/).map((tok, ti) => {
                const clean = stripEdgePunctuation(tok);
                const inGlossary = passage.glossary.some(
                  (g) => stripEdgePunctuation(g.ar) === clean,
                );
                const isSelected = selectedWord && stripEdgePunctuation(selectedWord.ar) === clean;
                return (
                  <button
                    key={`${li}-${ti}`}
                    type="button"
                    onClick={() => lookupToken(tok)}
                    className={`inline-block mx-0.5 px-1 rounded-md transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-600 text-white'
                        : inGlossary
                        ? 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-950 dark:text-emerald-200 underline decoration-emerald-500/50 underline-offset-8'
                        : 'hover:bg-slate-200/70 dark:hover:bg-white/10'
                    }`}
                  >
                    {tok}
                  </button>
                );
              })}
            </p>
          ))}
        </div>

        {/* Selected word lookup card */}
        {selectedWord && (
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="font-arabic text-2xl text-slate-900 dark:text-slate-100" dir="rtl">
                  {selectedWord.ar}
                </span>
                {selectedWord.translit && (
                  <span className="text-xs text-slate-600 dark:text-slate-300">({selectedWord.translit})</span>
                )}
              </div>
              <p className="text-xs font-medium text-slate-800 dark:text-slate-200">{selectedWord.uz}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => saveWordToVocab(selectedWord)}
                className={primaryBtnCls}
              >
                <Plus className="w-4 h-4" />
                {lang === 'uz' ? 'Lugʻatga saqlash' : 'Save word'}
              </button>
              <button
                type="button"
                onClick={() => setHighlightDraft(selectedWord.ar)}
                aria-label={lang === 'uz' ? 'Iborani belgilash' : 'Highlight word'}
                className={secondaryBtnCls}
              >
                <Highlighter className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {savedNotice && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{savedNotice}</p>
        )}

        {showTranslation && (
          <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200 dark:border-white/[0.09] space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {lang === 'uz' ? 'Oʻzbekcha tarjima' : 'Uzbek translation'}
            </p>
            <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-line">
              {passage.translationUz}
            </p>
          </div>
        )}

        {/* Glossary */}
        <div className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Kalit soʻzlar lugʻati' : 'Key glossary'}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {passage.glossary.map((g) => (
              <div
                key={g.ar}
                className="p-3 rounded-xl border border-slate-200 dark:border-white/[0.09] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-arabic text-xl text-slate-900 dark:text-slate-100" dir="rtl">{g.ar}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{g.translit}</p>
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200">{g.uz}</p>
                </div>
                <button
                  type="button"
                  onClick={() => saveWordToVocab(g)}
                  className="min-w-[34px] min-h-[34px] rounded-lg border border-slate-200 dark:border-white/[0.09] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-emerald-500/10 cursor-pointer shrink-0"
                  aria-label={lang === 'uz' ? 'Lugʻatga saqlash' : 'Save word'}
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Highlights */}
        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-white/[0.09]">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Highlighter className="w-3.5 h-3.5" />
            {lang === 'uz' ? 'Belgilangan iboralar va eslatmalar' : 'Highlights & notes'}
          </h4>
          <form onSubmit={addHighlight} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              dir="rtl"
              value={highlightDraft}
              onChange={(e) => setHighlightDraft(e.target.value)}
              placeholder={lang === 'uz' ? 'Arabcha ibora...' : 'Arabic phrase...'}
              className={`${inputCls} font-arabic text-base`}
            />
            <input
              type="text"
              value={highlightNote}
              onChange={(e) => setHighlightNote(e.target.value)}
              placeholder={lang === 'uz' ? 'Izoh (ixtiyoriy)' : 'Note (optional)'}
              className={inputCls}
            />
            <button type="submit" className={secondaryBtnCls}>
              <Plus className="w-4 h-4" />
              {lang === 'uz' ? 'Belgilash' : 'Add highlight'}
            </button>
          </form>
          {passageHighlights.length > 0 && (
            <ul className="space-y-1.5">
              {passageHighlights.map((h) => (
                <li
                  key={h.id}
                  className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-arabic text-lg text-slate-900 dark:text-slate-100" dir="rtl">{h.text}</p>
                    {h.note && <p className="text-xs text-slate-600 dark:text-slate-300">{h.note}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeHighlight(h.id)}
                    aria-label={lang === 'uz' ? 'Belgilashni oʻchirish' : 'Delete highlight'}
                    className="min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Comprehension Quiz */}
        <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-white/[0.09]">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'uz' ? 'Matnni tushunish savollari' : 'Comprehension Check'}
          </h4>
          {passage.questions.map((q, idx) => {
            const key = `${passage.id}-${idx}`;
            const picked = quizAnswers[key];
            const isCorrect = picked === q.correctIdx;
            return (
              <div key={key} className="p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.09] space-y-2.5">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{q.promptUz}</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {q.options.map((opt, oi) => {
                    const selected = picked === oi;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setQuizAnswers((p) => ({...p, [key]: oi}))}
                        className={`min-h-[42px] px-3 rounded-xl border text-xs font-medium text-left transition-colors cursor-pointer ${
                          selected
                            ? oi === q.correctIdx
                              ? 'bg-emerald-500/15 border-emerald-600 text-emerald-800 dark:text-emerald-300'
                              : 'bg-red-500/15 border-red-600 text-red-800 dark:text-red-300'
                            : 'border-slate-200 dark:border-white/[0.09] hover:bg-slate-50 dark:hover:bg-white/5 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {picked !== undefined && (
                  <p
                    className={`text-xs flex items-start gap-1.5 ${
                      isCorrect ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {isCorrect ? <Check className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0" />}
                    <span>{q.explanationUz}</span>
                  </p>
                )}
              </div>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'uz'
                ? `Tugallangan matnlar: ${ar.completedReadingIds.length} / ${ARABIC_READING_PASSAGES.length}`
                : `Completed passages: ${ar.completedReadingIds.length} / ${ARABIC_READING_PASSAGES.length}`}
            </p>
            <button type="button" onClick={markPassageCompleted} className={primaryBtnCls}>
              <CheckCircle2 className="w-4 h-4" />
              {isCompleted
                ? lang === 'uz'
                  ? 'Yana takrorladim (+5 XP)'
                  : 'Reviewed again (+5 XP)'
                : lang === 'uz'
                ? 'Matnni tugatdim (+25 XP)'
                : 'Mark completed (+25 XP)'}
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
};
