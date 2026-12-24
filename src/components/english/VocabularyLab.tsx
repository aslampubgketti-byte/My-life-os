import React, {useMemo, useState} from 'react';
import {Check, Eye, Plus, Sparkles, Trash2} from 'lucide-react';
import {AppDataState, CEFRLevel, VocabItem} from '../../types';
import {VOCAB_PACKS} from '../../data/englishAcademyData';
import {awardAcademyXP, sm2Next} from '../../lib/academyUtils';
import {
  GeminiStatusResponse,
  appendGeminiUsage,
  getTodayUsageCount,
  sendGeminiRequest,
} from '../../lib/aiClient';
import {genId, todayISO} from '../../lib/utils';
import {useOnlineStatus} from '../../hooks/usePWA';
import {GeminiStatusBadge} from '../GeminiStatusBadge';
import {Card, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from '../ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  aiStatus: GeminiStatusResponse | null;
}

const LEVELS: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const VocabularyLab: React.FC<Props> = ({state, onUpdate, aiStatus}) => {
  const lang = state.settings.language;
  const isOnline = useOnlineStatus();
  const today = todayISO();
  const academy = state.englishAcademy;

  const [sub, setSub] = useState<'packs' | 'flashcards' | 'quiz' | 'notebook'>('packs');
  const [reveal, setReveal] = useState(false);
  const [cardIdx, setCardIdx] = useState(0);
  const [quizInput, setQuizInput] = useState('');
  const [quizResult, setQuizResult] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [addSheet, setAddSheet] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiOutput, setAiOutput] = useState('');
  const [loadingAI, setLoadingAI] = useState(false);

  // Add form
  const [word, setWord] = useState('');
  const [translation, setTranslation] = useState('');
  const [defEn, setDefEn] = useState('');
  const [synonyms, setSynonyms] = useState('');
  const [antonyms, setAntonyms] = useState('');
  const [colloc, setColloc] = useState('');
  const [family, setFamily] = useState('');
  const [example, setExample] = useState('');
  const [level, setLevel] = useState<CEFRLevel>('B1');

  const dueCards = useMemo(
    () => state.englishVocab.filter((v) => !v.mastered && v.nextReviewDate <= today),
    [state.englishVocab, today],
  );
  const reviewPool = dueCards.length > 0 ? dueCards : state.englishVocab;
  const activeCard = reviewPool[cardIdx % Math.max(1, reviewPool.length)];
  const activeMeta = activeCard ? academy.vocabMeta[activeCard.id] : undefined;

  const importPack = (packId: string) => {
    const pack = VOCAB_PACKS.find((p) => p.id === packId);
    if (!pack) return;
    onUpdate((prev) => {
      const existingWords = new Set(prev.englishVocab.map((v) => v.word.toLowerCase()));
      const newItems: VocabItem[] = [];
      const newMeta = {...prev.englishAcademy.vocabMeta};
      for (const item of pack.items) {
        if (existingWords.has(item.word.toLowerCase())) continue;
        const id = genId('voc');
        newItems.push({
          id,
          word: item.word,
          translation: item.translation,
          synonyms: item.synonyms,
          example: item.example,
          level: item.level,
          listName: pack.topic,
          nextReviewDate: today,
          mastered: false,
          createdAt: new Date().toISOString(),
        });
        newMeta[id] = {
          box: 0,
          intervalDays: 0,
          ease: 2.5,
          lapses: 0,
          nextReviewDate: today,
          definitionEn: item.definitionEn,
          antonyms: item.antonyms,
          collocations: item.collocations,
          wordFamily: item.wordFamily,
          topic: item.topic,
        };
      }
      return {
        ...prev,
        englishVocab: [...newItems, ...prev.englishVocab],
        englishAcademy: {...prev.englishAcademy, vocabMeta: newMeta},
      };
    });
    setSub('flashcards');
  };

  const rateCard = (quality: 0 | 1 | 2 | 3) => {
    if (!activeCard) return;
    const nextMeta = sm2Next(academy.vocabMeta[activeCard.id], quality, today);
    const dmId = `dm-${today}-vocab`;
    onUpdate((prev) => ({
      ...prev,
      englishVocab: prev.englishVocab.map((v) =>
        v.id === activeCard.id
          ? {...v, nextReviewDate: nextMeta.nextReviewDate, mastered: nextMeta.box >= 5}
          : v,
      ),
      englishAcademy: {
        ...awardAcademyXP(prev.englishAcademy, 'vocabulary', 10, 2, dmId),
        vocabMeta: {...prev.englishAcademy.vocabMeta, [activeCard.id]: nextMeta},
      },
    }));
    setReveal(false);
    setCardIdx((i) => i + 1);
  };

  const checkRecall = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCard) return;
    const ok = quizInput.trim().toLowerCase() === activeCard.word.trim().toLowerCase();
    setQuizResult(ok ? 'correct' : 'wrong');
    if (ok) {
      onUpdate((prev) => ({
        ...prev,
        englishAcademy: awardAcademyXP(prev.englishAcademy, 'vocabulary', 15, 2),
      }));
    }
  };

  const saveWord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!word.trim() || !translation.trim()) return;
    const id = genId('voc');
    const item: VocabItem = {
      id,
      word: word.trim(),
      translation: translation.trim(),
      synonyms: synonyms.trim(),
      example: example.trim(),
      level,
      listName: 'Personal',
      nextReviewDate: today,
      mastered: false,
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({
      ...prev,
      englishVocab: [item, ...prev.englishVocab],
      englishAcademy: {
        ...prev.englishAcademy,
        vocabMeta: {
          ...prev.englishAcademy.vocabMeta,
          [id]: {
            box: 0,
            intervalDays: 0,
            ease: 2.5,
            lapses: 0,
            nextReviewDate: today,
            definitionEn: defEn.trim() || undefined,
            antonyms: antonyms.trim() || undefined,
            collocations: colloc.trim() || undefined,
            wordFamily: family.trim() || undefined,
          },
        },
      },
    }));
    setWord('');
    setTranslation('');
    setDefEn('');
    setSynonyms('');
    setAntonyms('');
    setColloc('');
    setFamily('');
    setExample('');
    setAddSheet(false);
  };

  const generateAIPractice = async () => {
    const words = state.englishVocab.slice(0, 6).map((v) => v.word).join(', ');
    if (!words) {
      setAiError(lang === 'uz' ? 'Avval toʻplam import qiling yoki soʻz qoʻshing.' : 'Import a pack or add words first.');
      return;
    }
    setAiError('');
    setLoadingAI(true);
    const resp = await sendGeminiRequest({
      state,
      taskType: 'vocabulary',
      question: `Create a short active-recall gap-fill exercise (4 sentences) using these words: ${words}. Provide an answer key with brief Uzbek explanations at the end.`,
    });
    setLoadingAI(false);
    if (!resp.ok || !resp.data.reply) {
      setAiError(resp.data.message || (lang === 'uz' ? 'Gemini ulanmagan.' : 'Gemini unavailable.'));
      return;
    }
    setAiOutput(resp.data.reply);
    onUpdate((prev) => ({
      ...prev,
      geminiAI: {...prev.geminiAI, usageLog: appendGeminiUsage(prev.geminiAI, resp.data, 'vocabulary')},
    }));
  };

  return (
    <div className="space-y-4">
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Vocabulary Lab</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {lang === 'uz'
              ? `Jami: ${state.englishVocab.length} ta · Bugun takrorlash: ${dueCards.length} ta (SM-2)`
              : `Total: ${state.englishVocab.length} · Due today: ${dueCards.length} (SM-2)`}
          </p>
        </div>
        <GeminiStatusBadge
          status={aiStatus}
          isOnline={isOnline}
          enabled={state.geminiAI.enabled}
          usedToday={getTodayUsageCount(state.geminiAI)}
          dailyLimit={state.geminiAI.dailyLimit}
          lang={lang}
        />
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              {id: 'packs', uz: 'Toʻplamlar', en: 'Packs'},
              {id: 'flashcards', uz: 'Flashcard (SM-2)', en: 'Flashcards'},
              {id: 'quiz', uz: 'Active Recall', en: 'Word Recall'},
              {id: 'notebook', uz: 'Shaxsiy daftar', en: 'Notebook'},
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSub(t.id);
                setReveal(false);
                setQuizResult('idle');
              }}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer ${
                sub === t.id
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#262C36] text-slate-600 dark:text-slate-400'
              }`}
            >
              {lang === 'uz' ? t.uz : t.en}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setAddSheet(true)} className={primaryBtnCls}>
          <Plus className="w-4 h-4" />
          {lang === 'uz' ? 'Soʻz qoʻshish' : 'Add word'}
        </button>
      </div>

      {/* Curated packs */}
      {sub === 'packs' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {VOCAB_PACKS.map((p) => (
            <Card key={p.id} className="p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1">
                <p className="text-[11px] font-medium text-[#14532D] dark:text-emerald-400">
                  {p.level} · {p.topic} · {p.items.length} words
                </p>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'uz' ? p.titleUz : p.title}
                </h3>
                <p className="text-xs text-slate-500">
                  {p.items.map((x) => x.word).join(', ')}
                </p>
              </div>
              <button type="button" onClick={() => importPack(p.id)} className={secondaryBtnCls}>
                <Check className="w-4 h-4" />
                {lang === 'uz' ? 'Daftarga qoʻshish' : 'Import pack'}
              </button>
            </Card>
          ))}
        </div>
      )}

      {/* Flashcards SM-2 */}
      {sub === 'flashcards' && (
        <Card className="p-5 space-y-4">
          {!activeCard ? (
            <EmptyState
              title={lang === 'uz' ? 'Lugʻat boʻsh' : 'No words yet'}
              description={lang === 'uz' ? 'Toʻplam import qiling yoki yangi soʻz qoʻshing.' : 'Import a starter pack or add your own words.'}
            />
          ) : (
            <div className="max-w-lg mx-auto text-center space-y-4">
              <p className="text-xs text-slate-500 tabular-nums">
                {activeCard.level} · {activeCard.listName} · Box {activeMeta?.box ?? 0}
              </p>
              <div className="py-8 px-4 rounded-2xl bg-slate-50 dark:bg-[#0E1116] border border-slate-200 dark:border-[#262C36] space-y-3">
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{activeCard.word}</p>
                {reveal && (
                  <div className="space-y-2 text-left text-xs border-t border-slate-200 dark:border-[#262C36] pt-3">
                    <p className="text-sm font-semibold text-[#14532D] dark:text-emerald-400">{activeCard.translation}</p>
                    {activeMeta?.definitionEn && <p className="text-slate-700 dark:text-slate-300"><strong>Def:</strong> {activeMeta.definitionEn}</p>}
                    {activeCard.synonyms && <p className="text-slate-600 dark:text-slate-400"><strong>Synonyms:</strong> {activeCard.synonyms}</p>}
                    {activeMeta?.antonyms && <p className="text-slate-600 dark:text-slate-400"><strong>Antonyms:</strong> {activeMeta.antonyms}</p>}
                    {activeMeta?.collocations && <p className="text-slate-600 dark:text-slate-400"><strong>Collocations:</strong> {activeMeta.collocations}</p>}
                    {activeMeta?.wordFamily && <p className="text-slate-600 dark:text-slate-400"><strong>Word family:</strong> {activeMeta.wordFamily}</p>}
                    {activeCard.example && <p className="italic text-slate-600 dark:text-slate-300">“{activeCard.example}”</p>}
                  </div>
                )}
              </div>

              {!reveal ? (
                <button type="button" onClick={() => setReveal(true)} className={`${primaryBtnCls} w-full`}>
                  <Eye className="w-4 h-4" />
                  {lang === 'uz' ? 'Javobni koʻrish' : 'Show answer'}
                </button>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      {q: 0 as const, uz: 'Yana', en: 'Again', cls: 'bg-red-50 text-red-800 border-red-200 dark:bg-red-500/10 dark:text-red-300'},
                      {q: 1 as const, uz: 'Qiyin', en: 'Hard', cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300'},
                      {q: 2 as const, uz: 'Yaxshi', en: 'Good', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300'},
                      {q: 3 as const, uz: 'Oson', en: 'Easy', cls: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-500/10 dark:text-sky-300'},
                    ]
                  ).map((btn) => (
                    <button
                      key={btn.q}
                      type="button"
                      onClick={() => rateCard(btn.q)}
                      className={`min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer ${btn.cls}`}
                    >
                      {lang === 'uz' ? btn.uz : btn.en}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {/* Active recall quiz */}
      {sub === 'quiz' && (
        <Card className="p-5 space-y-4">
          {!activeCard ? (
            <EmptyState title={lang === 'uz' ? 'Avval soʻz qoʻshing' : 'Add words first'} />
          ) : (
            <form onSubmit={checkRecall} className="max-w-md mx-auto space-y-3 text-center">
              <p className="text-xs text-slate-500">{lang === 'uz' ? 'Maʼno boʻyicha inglizcha soʻzni yozing:' : 'Type the English word matching this meaning:'}</p>
              <p className="text-lg font-bold text-slate-900 dark:text-slate-100">{activeCard.translation}</p>
              {activeMeta?.definitionEn && <p className="text-xs text-slate-600 dark:text-slate-400">{activeMeta.definitionEn}</p>}
              <input
                className={inputCls}
                value={quizInput}
                onChange={(e) => setQuizInput(e.target.value)}
                placeholder="Type English word..."
              />
              <div className="flex gap-2 justify-center">
                <button type="submit" className={primaryBtnCls}>{lang === 'uz' ? 'Tekshirish' : 'Check'}</button>
                <button
                  type="button"
                  onClick={() => {
                    setCardIdx((i) => i + 1);
                    setQuizInput('');
                    setQuizResult('idle');
                  }}
                  className={secondaryBtnCls}
                >
                  {lang === 'uz' ? 'Keyingi' : 'Next'}
                </button>
              </div>
              {quizResult !== 'idle' && (
                <p className={`text-sm font-medium ${quizResult === 'correct' ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
                  {quizResult === 'correct'
                    ? lang === 'uz' ? 'Toʻgʻri! (+15 XP)' : 'Correct! (+15 XP)'
                    : lang === 'uz' ? `Toʻgʻri javob: ${activeCard.word}` : `Correct answer: ${activeCard.word}`}
                </p>
              )}
            </form>
          )}
        </Card>
      )}

      {/* Personal notebook */}
      {sub === 'notebook' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button type="button" onClick={() => void generateAIPractice()} disabled={loadingAI} className={`${secondaryBtnCls} disabled:opacity-50`}>
              <Sparkles className="w-4 h-4" />
              {loadingAI ? (lang === 'uz' ? 'Yaratilmoqda...' : 'Generating...') : lang === 'uz' ? 'AI gap-fill mashq' : 'AI gap-fill drill'}
            </button>
          </div>
          {aiError && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
              <span>{aiError}</span>
              <button type="button" onClick={() => void generateAIPractice()} className="font-semibold underline shrink-0 cursor-pointer">
                {lang === 'uz' ? 'Qayta' : 'Retry'}
              </button>
            </div>
          )}
          {aiOutput && (
            <Card className="p-4 text-xs whitespace-pre-wrap text-slate-800 dark:text-slate-200 bg-emerald-50/60 dark:bg-emerald-500/10">
              {aiOutput}
            </Card>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {state.englishVocab.map((v) => (
              <Card key={v.id} className="p-4 flex items-start justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{v.word} <span className="font-normal text-xs text-slate-500">· {v.level}</span></p>
                  <p className="text-xs text-slate-700 dark:text-slate-300">{v.translation}</p>
                  <p className="text-[11px] text-slate-500 tabular-nums">{v.listName} · {lang === 'uz' ? 'Takror:' : 'Next:'} {v.nextReviewDate}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdate((prev) => ({...prev, englishVocab: prev.englishVocab.filter((x) => x.id !== v.id)}))}
                  className="min-w-[34px] min-h-[34px] flex items-center justify-center text-slate-400 hover:text-red-700 cursor-pointer"
                  aria-label="Delete word"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </Card>
            ))}
          </div>
        </div>
      )}

      <Sheet open={addSheet} title={lang === 'uz' ? 'Yangi soʻz qoʻshish' : 'Add vocabulary word'} onClose={() => setAddSheet(false)}>
        <form onSubmit={saveWord} className="space-y-3">
          <div>
            <label className={labelCls}>Word</label>
            <input className={inputCls} value={word} onChange={(e) => setWord(e.target.value)} required />
          </div>
          <div>
            <label className={labelCls}>{lang === 'uz' ? 'Oʻzbekcha tarjima' : 'Uzbek translation'}</label>
            <input className={inputCls} value={translation} onChange={(e) => setTranslation(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>CEFR</label>
              <select className={inputCls} value={level} onChange={(e) => setLevel(e.target.value as CEFRLevel)}>
                {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Synonyms</label>
              <input className={inputCls} value={synonyms} onChange={(e) => setSynonyms(e.target.value)} />
            </div>
          </div>
          <div>
            <label className={labelCls}>English definition</label>
            <input className={inputCls} value={defEn} onChange={(e) => setDefEn(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelCls}>Antonyms</label>
              <input className={inputCls} value={antonyms} onChange={(e) => setAntonyms(e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Collocations</label>
              <input className={inputCls} value={colloc} onChange={(e) => setColloc(e.target.value)} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Word family</label>
            <input className={inputCls} value={family} onChange={(e) => setFamily(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Example sentence</label>
            <input className={inputCls} value={example} onChange={(e) => setExample(e.target.value)} />
          </div>
          <button type="submit" className={`${primaryBtnCls} w-full`}>{lang === 'uz' ? 'Saqlash' : 'Save word'}</button>
        </form>
      </Sheet>
    </div>
  );
};
