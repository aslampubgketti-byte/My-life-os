import React, {useMemo, useState} from 'react';
import {Check, Eye, Plus, RotateCcw, Trash2} from 'lucide-react';
import {
  AppDataState,
  ArabicProgressLog,
  ArabicVocabItem,
  CEFRLevel,
  EnglishPracticeLog,
  GeneralTopic,
  GrammarTopic,
  LearningTab,
  NavSection,
  PracticeSkill,
  ReadingBook,
  StudySessionLog,
  VocabItem,
} from '../types';
import {ARABIC_ALPHABET} from '../data/defaults';
import {dateOffsetISO, genId, todayISO} from '../lib/utils';
import {copy} from '../lib/i18n';
import {IslamicSection} from './IslamicSection';
import {EnglishAcademyView} from './english/EnglishAcademyView';
import {ArabicAcademyView} from './arabic/ArabicAcademyView';
import {IlmAcademyView} from './ilm/IlmAcademyView';
import {Card, EmptyState, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
  initialTab?: LearningTab;
  onNavigate?: (section: NavSection) => void;
}

const CEFR_LEVELS: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const SKILLS: PracticeSkill[] = ['listening', 'reading', 'speaking', 'writing'];

export const LearningView: React.FC<Props> = ({state, onUpdate, initialTab = 'english', onNavigate}) => {
  const lang = state.settings.language;
  const t = copy[lang];
  const today = todayISO();

  const [tab, setTab] = useState<LearningTab>(initialTab);

  // ENGLISH state
  const [engSub, setEngSub] = useState<'academy' | 'vocab' | 'grammar' | 'practice'>('academy');
  const [levelFilter, setLevelFilter] = useState<'all' | CEFRLevel>('all');
  const [listFilter, setListFilter] = useState<string>('all');
  const [dueOnly, setDueOnly] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [vocabSheet, setVocabSheet] = useState(false);
  const [grammarSheet, setGrammarSheet] = useState(false);
  const [practiceSheet, setPracticeSheet] = useState(false);

  const [vWord, setVWord] = useState('');
  const [vTrans, setVTrans] = useState('');
  const [vSyn, setVSyn] = useState('');
  const [vEx, setVEx] = useState('');
  const [vLevel, setVLevel] = useState<CEFRLevel>('B1');
  const [vList, setVList] = useState('Umumiy');
  const [vReviewDate, setVReviewDate] = useState(today);

  const [gTitle, setGTitle] = useState('');
  const [gLevel, setGLevel] = useState<CEFRLevel>('B1');
  const [gStatus, setGStatus] = useState<'learning' | 'practiced' | 'mastered'>('learning');
  const [gNotes, setGNotes] = useState('');

  const [pSkill, setPSkill] = useState<PracticeSkill>('listening');
  const [pMin, setPMin] = useState(20);
  const [pTopic, setPTopic] = useState('');
  const [pNotes, setPNotes] = useState('');

  // ARABIC state
  const [arSub, setArSub] = useState<'academy' | 'alphabet' | 'quiz' | 'vocab' | 'history'>('academy');
  const [selectedLetterId, setSelectedLetterId] = useState<string>(ARABIC_ALPHABET[0].id);
  const [quizTargetIdx, setQuizTargetIdx] = useState<number>(0);
  const [quizFeedback, setQuizFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [arVocabSheet, setArVocabSheet] = useState(false);
  const [arLogSheet, setArLogSheet] = useState(false);
  const [arWord, setArWord] = useState('');
  const [arTranslit, setArTranslit] = useState('');
  const [arMeaning, setArMeaning] = useState('');
  const [arNotes, setArNotes] = useState('');
  const [arLogType, setArLogType] = useState<'alphabet' | 'reading' | 'vocabulary'>('reading');
  const [arLogMin, setArLogMin] = useState(15);
  const [arLogTopic, setArLogTopic] = useState('');
  const [arLogNotes, setArLogNotes] = useState('');

  // GENERAL state
  const [genSub, setGenSub] = useState<'academy' | 'legacy'>('academy');
  const [topicSheet, setTopicSheet] = useState(false);
  const [genBookSheet, setGenBookSheet] = useState(false);
  const [sessionSheet, setSessionSheet] = useState(false);
  const [gtTitle, setGtTitle] = useState('');
  const [gtCat, setGtCat] = useState('');
  const [gtGoal, setGtGoal] = useState('');
  const [gtNotes, setGtNotes] = useState('');
  const [gbTitle, setGbTitle] = useState('');
  const [gbAuthor, setGbAuthor] = useState('');
  const [gbTotal, setGbTotal] = useState(250);
  const [gbRead, setGbRead] = useState(0);
  const [ssTopic, setSsTopic] = useState('');
  const [ssMin, setSsMin] = useState(30);
  const [ssNotes, setSsNotes] = useState('');

  // Computed English metrics
  const engTodayMin = state.englishPractice.filter((l) => l.date === today).reduce((s, l) => s + l.minutes, 0);
  const engGoal = Math.max(10, state.settings.dailyEnglishGoalMin || 30);
  const engGoalPct = Math.min(100, Math.round((engTodayMin / engGoal) * 100));
  const vocabLists = useMemo(
    () => Array.from(new Set(state.englishVocab.map((v) => v.listName || 'Umumiy'))),
    [state.englishVocab],
  );
  const filteredVocab = useMemo(
    () =>
      state.englishVocab
        .filter((v) => levelFilter === 'all' || v.level === levelFilter)
        .filter((v) => listFilter === 'all' || v.listName === listFilter)
        .filter((v) => !dueOnly || (!v.mastered && v.nextReviewDate <= today)),
    [state.englishVocab, levelFilter, listFilter, dueOnly, today],
  );

  // Arabic Quiz options (deterministic mix around target index)
  const quizLetter = ARABIC_ALPHABET[quizTargetIdx % ARABIC_ALPHABET.length];
  const quizOptions = useMemo(() => {
    const idxs = [quizTargetIdx % 28];
    const offsets = [5, 11, 17];
    for (const off of offsets) {
      idxs.push((quizTargetIdx + off) % 28);
    }
    return idxs
      .map((i) => ARABIC_ALPHABET[i])
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [quizTargetIdx]);

  const nextQuiz = () => {
    setQuizTargetIdx(Math.floor(Math.random() * ARABIC_ALPHABET.length));
    setQuizFeedback('idle');
  };

  const selectedLetter = ARABIC_ALPHABET.find((l) => l.id === selectedLetterId) ?? ARABIC_ALPHABET[0];

  const generalBooks = useMemo(() => state.books.filter((b) => b.section === 'general'), [state.books]);

  const saveVocab = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vWord.trim() || !vTrans.trim()) return;
    const item: VocabItem = {
      id: genId('voc'),
      word: vWord.trim(),
      translation: vTrans.trim(),
      synonyms: vSyn.trim(),
      example: vEx.trim(),
      level: vLevel,
      listName: vList.trim() || 'Umumiy',
      nextReviewDate: vReviewDate || today,
      mastered: false,
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({...prev, englishVocab: [item, ...prev.englishVocab]}));
    setVWord('');
    setVTrans('');
    setVSyn('');
    setVEx('');
    setVocabSheet(false);
  };

  const saveGrammar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gTitle.trim()) return;
    const item: GrammarTopic = {
      id: genId('gram'),
      title: gTitle.trim(),
      level: gLevel,
      status: gStatus,
      notes: gNotes.trim(),
      updatedAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({...prev, englishGrammar: [item, ...prev.englishGrammar]}));
    setGTitle('');
    setGNotes('');
    setGrammarSheet(false);
  };

  const savePractice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pTopic.trim()) return;
    const item: EnglishPracticeLog = {
      id: genId('eprac'),
      date: today,
      skill: pSkill,
      minutes: Math.max(1, pMin),
      topic: pTopic.trim(),
      notes: pNotes.trim(),
    };
    onUpdate((prev) => ({...prev, englishPractice: [item, ...prev.englishPractice]}));
    setPTopic('');
    setPNotes('');
    setPracticeSheet(false);
  };

  const saveArVocab = (e: React.FormEvent) => {
    e.preventDefault();
    if (!arWord.trim() || !arMeaning.trim()) return;
    const item: ArabicVocabItem = {
      id: genId('arvoc'),
      arabic: arWord.trim(),
      transliteration: arTranslit.trim(),
      translation: arMeaning.trim(),
      notes: arNotes.trim(),
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({...prev, arabicVocab: [item, ...prev.arabicVocab]}));
    setArWord('');
    setArTranslit('');
    setArMeaning('');
    setArNotes('');
    setArVocabSheet(false);
  };

  const saveArLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!arLogTopic.trim()) return;
    const item: ArabicProgressLog = {
      id: genId('arlog'),
      date: today,
      type: arLogType,
      minutes: Math.max(1, arLogMin),
      topic: arLogTopic.trim(),
      notes: arLogNotes.trim(),
    };
    onUpdate((prev) => ({...prev, arabicLogs: [item, ...prev.arabicLogs]}));
    setArLogTopic('');
    setArLogNotes('');
    setArLogSheet(false);
  };

  const saveGeneralTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gtTitle.trim()) return;
    const item: GeneralTopic = {
      id: genId('gt'),
      title: gtTitle.trim(),
      category: gtCat.trim() || (lang === 'uz' ? 'Umumiy' : 'General'),
      goal: gtGoal.trim(),
      notes: gtNotes.trim(),
      minutesLogged: 0,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({...prev, generalTopics: [item, ...prev.generalTopics]}));
    setGtTitle('');
    setGtCat('');
    setGtGoal('');
    setGtNotes('');
    setTopicSheet(false);
  };

  const saveGenBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gbTitle.trim()) return;
    const item: ReadingBook = {
      id: genId('book'),
      title: gbTitle.trim(),
      author: gbAuthor.trim(),
      pagesRead: Math.max(0, Math.min(gbTotal, gbRead)),
      totalPages: Math.max(1, gbTotal),
      section: 'general',
      notes: '',
      updatedAt: new Date().toISOString(),
    };
    onUpdate((prev) => ({...prev, books: [item, ...prev.books]}));
    setGbTitle('');
    setGbAuthor('');
    setGenBookSheet(false);
  };

  const saveSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ssTopic.trim()) return;
    const item: StudySessionLog = {
      id: genId('ss'),
      date: today,
      section: 'general',
      topic: ssTopic.trim(),
      minutes: Math.max(1, ssMin),
      notes: ssNotes.trim(),
    };
    onUpdate((prev) => ({...prev, studySessions: [item, ...prev.studySessions]}));
    setSsTopic('');
    setSsNotes('');
    setSessionSheet(false);
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {lang === 'uz' ? 'Ingliz tili · Arab tili · Umumiy bilim · Islomiy kundalik' : 'English · Arabic · General · Islamic'}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
          {lang === 'uz' ? 'Ilm va taʼlim' : 'Learning Hub'}
        </h1>
      </div>

      {/* Top Section Tabs */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-white/5">
        {(
          [
            {id: 'english', uz: 'English', en: 'English'},
            {id: 'arabic', uz: 'Arab tili', en: 'Arabic'},
            {id: 'general', uz: 'Umumiy', en: 'General'},
            {id: 'islamic', uz: 'Islomiy', en: 'Islamic'},
          ] as {id: LearningTab; uz: string; en: string}[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`min-h-[40px] px-2 rounded-lg text-xs font-medium whitespace-nowrap truncate cursor-pointer transition-colors ${
              tab === item.id
                ? 'glass-surface text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {lang === 'uz' ? item.uz : item.en}
          </button>
        ))}
      </div>

      {/* ENGLISH TAB */}
      {tab === 'english' && (
        <div className="space-y-4">
          <Card className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600 dark:text-slate-400">
                {lang === 'uz' ? 'Bugungi ingliz tili maqsadi' : 'Daily English goal'}
              </span>
              <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {engTodayMin} / {engGoal} {t.minutesShort} ({engGoalPct}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-white/5 overflow-hidden">
              <div className="h-full rounded-full bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-500 transition-all" style={{width: `${engGoalPct}%`}} />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {lang === 'uz' ? 'Soʻzlar:' : 'Words:'} {state.englishVocab.length} ·{' '}
              {lang === 'uz' ? 'Bugun takrorlash:' : 'Due today:'}{' '}
              {state.englishVocab.filter((v) => !v.mastered && v.nextReviewDate <= today).length}
            </p>
          </Card>

          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                {id: 'academy', uz: 'Akademiya (6 koʻnikma)', en: 'Academy (6 Skills)'},
                {id: 'vocab', uz: 'Lugʻat', en: 'Vocabulary'},
                {id: 'grammar', uz: 'Grammatika', en: 'Grammar'},
                {id: 'practice', uz: 'Amaliyot (4 koʻnikma)', en: 'Practice Log'},
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setEngSub(s.id)}
                className={`min-h-[38px] px-4 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer ${
                  engSub === s.id
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'glass-card text-slate-600 dark:text-slate-400'
                }`}
              >
                {lang === 'uz' ? s.uz : s.en}
              </button>
            ))}
          </div>

          {engSub === 'academy' && <EnglishAcademyView state={state} onUpdate={onUpdate} />}

          {engSub === 'vocab' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <select className={`${inputCls} w-auto min-h-[38px] py-1.5 text-xs`} value={levelFilter} onChange={(e) => setLevelFilter(e.target.value as 'all' | CEFRLevel)}>
                    <option value="all">CEFR: {lang === 'uz' ? 'Barchasi' : 'All'}</option>
                    {CEFR_LEVELS.map((l) => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                  {vocabLists.length > 1 && (
                    <select className={`${inputCls} w-auto min-h-[38px] py-1.5 text-xs`} value={listFilter} onChange={(e) => setListFilter(e.target.value)}>
                      <option value="all">{lang === 'uz' ? 'Barcha roʻyxat' : 'All lists'}</option>
                      {vocabLists.map((l) => (
                        <option key={l} value={l}>{l}</option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => setDueOnly((d) => !d)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-medium border cursor-pointer ${
                      dueOnly
                        ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                        : 'border-slate-200 dark:border-white/[0.09] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {lang === 'uz' ? 'Takrorlash vaqti kelgan' : 'Due for review'}
                  </button>
                </div>
                <button type="button" onClick={() => setVocabSheet(true)} className={primaryBtnCls}>
                  <Plus className="w-4 h-4" />
                  {lang === 'uz' ? 'Soʻz qoʻshish' : 'Add word'}
                </button>
              </div>

              {filteredVocab.length === 0 ? (
                <Card>
                  <EmptyState title={t.noData} description={lang === 'uz' ? 'Yangi soʻz qoʻshib CEFR darajasi va takrorlash sanasini belgilang.' : 'Add English words with Uzbek meanings and review dates.'} />
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredVocab.map((v) => {
                    const revealed = revealedIds[v.id] ?? true;
                    return (
                      <Card key={v.id} className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{v.word}</h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                              {v.level} · {v.listName} · {lang === 'uz' ? 'Takror:' : 'Review:'} {v.nextReviewDate}
                            </p>
                          </div>
                          <div className="flex items-center">
                            <button
                              type="button"
                              onClick={() => setRevealedIds((p) => ({...p, [v.id]: !revealed}))}
                              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                              aria-label="Toggle translation"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdate((prev) => ({
                                  ...prev,
                                  englishVocab: prev.englishVocab.filter((x) => x.id !== v.id),
                                }))
                              }
                              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-700 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        {revealed && (
                          <div className="space-y-1 text-sm">
                            <p className="font-medium text-slate-800 dark:text-slate-200">{v.translation}</p>
                            {v.synonyms && (
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {lang === 'uz' ? 'Sinonim:' : 'Synonyms:'} {v.synonyms}
                              </p>
                            )}
                            {v.example && <p className="text-xs text-slate-600 dark:text-slate-400 italic">“{v.example}”</p>}
                          </div>
                        )}
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdate((prev) => ({
                                ...prev,
                                englishVocab: prev.englishVocab.map((x) =>
                                  x.id === v.id ? {...x, nextReviewDate: dateOffsetISO(3, today)} : x,
                                ),
                              }))
                            }
                            className="min-h-[32px] px-2.5 rounded-lg text-xs border border-slate-200 dark:border-white/[0.09] text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            +3 {lang === 'uz' ? 'kun' : 'd'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdate((prev) => ({
                                ...prev,
                                englishVocab: prev.englishVocab.map((x) =>
                                  x.id === v.id ? {...x, mastered: !x.mastered} : x,
                                ),
                              }))
                            }
                            className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium cursor-pointer ${
                              v.mastered
                                ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                                : 'bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {v.mastered ? (lang === 'uz' ? 'Oʻrganildi' : 'Mastered') : lang === 'uz' ? 'Belgilash' : 'Mark mastered'}
                          </button>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {engSub === 'grammar' && (
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'uz' ? 'Grammatika mavzulari' : 'Grammar Topics'}
                </h2>
                <button type="button" onClick={() => setGrammarSheet(true)} className={secondaryBtnCls}>
                  <Plus className="w-4 h-4" />
                  {t.add}
                </button>
              </div>
              {state.englishGrammar.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">{t.noData}</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-white/[0.08]">
                  {state.englishGrammar.map((g) => (
                    <div key={g.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{g.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{g.level} · {g.status}</p>
                        {g.notes && <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{g.notes}</p>}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              englishGrammar: prev.englishGrammar.map((x) =>
                                x.id === g.id
                                  ? {
                                      ...x,
                                      status: x.status === 'learning' ? 'practiced' : x.status === 'practiced' ? 'mastered' : 'learning',
                                    }
                                  : x,
                              ),
                            }))
                          }
                          className="min-h-[34px] px-2.5 rounded-lg text-xs border border-slate-200 dark:border-white/[0.09] cursor-pointer"
                        >
                          {g.status === 'mastered' ? '✓' : '→'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              englishGrammar: prev.englishGrammar.filter((x) => x.id !== g.id),
                            }))
                          }
                          className="min-w-[34px] min-h-[34px] flex items-center justify-center text-slate-400 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {engSub === 'practice' && (
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'uz' ? 'Tinglash, Oʻqish, Gapirish, Yozish' : 'Practice Logs'}
                </h2>
                <button type="button" onClick={() => setPracticeSheet(true)} className={secondaryBtnCls}>
                  <Plus className="w-4 h-4" />
                  {t.add}
                </button>
              </div>
              {state.englishPractice.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">{t.noData}</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-white/[0.08]">
                  {state.englishPractice.map((l) => (
                    <li key={l.id} className="py-3 flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{l.topic}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums capitalize">
                          {l.skill} · {l.minutes} {t.minutesShort} · {l.date}
                        </p>
                        {l.notes && <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{l.notes}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            englishPractice: prev.englishPractice.filter((x) => x.id !== l.id),
                          }))
                        }
                        className="min-w-[34px] min-h-[34px] flex items-center justify-center text-slate-400 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>
      )}

      {/* ARABIC TAB */}
      {tab === 'arabic' && (
        <div className="space-y-4">
          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                {id: 'academy', uz: 'Arab akademiyasi (A1–C2)', en: 'Arabic Academy (A1–C2)'},
                {id: 'alphabet', uz: 'Alifbo (eski)', en: 'Alphabet (classic)'},
                {id: 'quiz', uz: 'Harf mashqi', en: 'Recognition'},
                {id: 'vocab', uz: 'Lugʻat (roʻyxat)', en: 'Vocabulary (list)'},
                {id: 'history', uz: 'Eski tarix', en: 'Reading Log'},
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setArSub(s.id)}
                className={`min-h-[38px] px-4 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer ${
                  arSub === s.id
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'glass-card text-slate-600 dark:text-slate-400'
                }`}
              >
                {lang === 'uz' ? s.uz : s.en}
              </button>
            ))}
          </div>

          {arSub === 'academy' && <ArabicAcademyView state={state} onUpdate={onUpdate} />}

          {arSub === 'alphabet' && (
            <div className="space-y-4">
              <Card className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {selectedLetter.nameUz} ({selectedLetter.translit})
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {lang === 'uz' ? selectedLetter.tipUz : selectedLetter.tipEn}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => {
                        const has = prev.arabicLearnedLetters.includes(selectedLetter.id);
                        return {
                          ...prev,
                          arabicLearnedLetters: has
                            ? prev.arabicLearnedLetters.filter((x) => x !== selectedLetter.id)
                            : [...prev.arabicLearnedLetters, selectedLetter.id],
                        };
                      })
                    }
                    className={
                      state.arabicLearnedLetters.includes(selectedLetter.id)
                        ? primaryBtnCls
                        : secondaryBtnCls
                    }
                  >
                    <Check className="w-4 h-4" />
                    {state.arabicLearnedLetters.includes(selectedLetter.id)
                      ? lang === 'uz'
                        ? 'Oʻrganilgan'
                        : 'Learned'
                      : lang === 'uz'
                      ? 'Oʻrgandim deb belgilash'
                      : 'Mark learned'}
                  </button>
                </div>

                {/* Four Arabic Letter Forms RTL */}
                <div className="grid grid-cols-4 gap-2" dir="rtl">
                  {(
                    [
                      {label: lang === 'uz' ? 'Alohida' : 'Isolated', val: selectedLetter.isolated},
                      {label: lang === 'uz' ? 'Boshida' : 'Initial', val: selectedLetter.initial},
                      {label: lang === 'uz' ? 'Oʻrtada' : 'Medial', val: selectedLetter.medial},
                      {label: lang === 'uz' ? 'Oxirida' : 'Final', val: selectedLetter.final},
                    ]
                  ).map((f) => (
                    <div key={f.label} className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0D10] border border-slate-200 dark:border-white/[0.09] text-center">
                      <p className="font-arabic text-4xl text-slate-900 dark:text-slate-100 leading-none py-2">{f.val}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{f.label}</p>
                    </div>
                  ))}
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {lang === 'uz' ? 'Oʻrganilgan harflar:' : 'Learned letters:'} {state.arabicLearnedLetters.length} / 28
                </p>

                <div className="grid grid-cols-7 gap-1.5" dir="rtl">
                  {ARABIC_ALPHABET.map((l) => {
                    const learned = state.arabicLearnedLetters.includes(l.id);
                    const active = l.id === selectedLetter.id;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setSelectedLetterId(l.id)}
                        className={`min-h-[52px] rounded-xl border flex flex-col items-center justify-center transition-colors cursor-pointer ${
                          active
                            ? 'bg-slate-900 border-slate-900 text-white dark:bg-slate-100 dark:border-slate-100 dark:text-slate-900'
                            : learned
                            ? 'bg-[#159B73]/10 dark:bg-[#36C99A]/10 border-[var(--lg-accent-border)] text-[#159B73] dark:text-[#36C99A] dark:bg-emerald-500/15 dark:border-emerald-500/40 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-white/[0.09] text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5'
                        }`}
                      >
                        <span className="font-arabic text-2xl leading-none">{l.isolated}</span>
                      </button>
                    );
                  })}
                </div>
              </Card>
            </div>
          )}

          {arSub === 'quiz' && (
            <Card className="p-6 text-center space-y-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {lang === 'uz' ? 'Bu qaysi harf?' : 'Which Arabic letter is this?'}
              </p>
              <div className="font-arabic text-7xl text-slate-900 dark:text-slate-100 py-2" dir="rtl">
                {quizLetter.isolated}
              </div>
              <div className="grid grid-cols-2 gap-2.5 max-w-sm mx-auto">
                {quizOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setQuizFeedback(opt.id === quizLetter.id ? 'correct' : 'wrong')}
                    className="min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#0B0D10] hover:bg-slate-50 dark:hover:bg-white/5 text-sm font-medium text-slate-900 dark:text-slate-100 cursor-pointer"
                  >
                    {opt.nameUz}
                  </button>
                ))}
              </div>
              {quizFeedback !== 'idle' && (
                <p
                  className={`text-sm font-medium ${
                    quizFeedback === 'correct'
                      ? 'text-[var(--lg-accent)]'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {quizFeedback === 'correct'
                    ? lang === 'uz'
                      ? `Toʻgʻri! (${quizLetter.nameUz} — ${quizLetter.translit})`
                      : `Correct! (${quizLetter.name} — ${quizLetter.translit})`
                    : lang === 'uz'
                    ? `Qayta urinib koʻring. Toʻgʻri javob: ${quizLetter.nameUz}`
                    : `Try again. Answer: ${quizLetter.name}`}
                </p>
              )}
              <button type="button" onClick={nextQuiz} className={secondaryBtnCls}>
                <RotateCcw className="w-4 h-4" />
                {lang === 'uz' ? 'Keyingi harf' : 'Next letter'}
              </button>
            </Card>
          )}

          {arSub === 'vocab' && (
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'uz' ? 'Arabcha lugʻat' : 'Arabic Vocabulary'}
                </h2>
                <button type="button" onClick={() => setArVocabSheet(true)} className={secondaryBtnCls}>
                  <Plus className="w-4 h-4" />
                  {t.add}
                </button>
              </div>
              {state.arabicVocab.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">{t.noData}</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-white/[0.08]">
                  {state.arabicVocab.map((v) => (
                    <li key={v.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{v.translation}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{v.transliteration}{v.notes ? ` · ${v.notes}` : ''}</p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-arabic text-2xl text-slate-900 dark:text-slate-100" dir="rtl">{v.arabic}</span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              arabicVocab: prev.arabicVocab.filter((x) => x.id !== v.id),
                            }))
                          }
                          className="min-w-[34px] min-h-[34px] flex items-center justify-center text-slate-400 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {arSub === 'history' && (
            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'uz' ? 'Oʻqish tarixi' : 'Arabic Study History'}
                </h2>
                <button type="button" onClick={() => setArLogSheet(true)} className={secondaryBtnCls}>
                  <Plus className="w-4 h-4" />
                  {t.add}
                </button>
              </div>
              {state.arabicLogs.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">{t.noData}</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-white/[0.08]">
                  {state.arabicLogs.map((l) => (
                    <li key={l.id} className="py-3 flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{l.topic}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums capitalize">
                          {l.type} · {l.minutes} {t.minutesShort} · {l.date}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({...prev, arabicLogs: prev.arabicLogs.filter((x) => x.id !== l.id)}))
                        }
                        className="min-w-[34px] min-h-[34px] flex items-center justify-center text-slate-400 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>
      )}

      {/* GENERAL KNOWLEDGE / ILM ACADEMY TAB */}
      {tab === 'general' && (
        <div className="space-y-4">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                {id: 'academy', uz: 'ILM Akademiyasi (Kurslar va mashqlar)', en: 'ILM Academy (Courses & Practice)'},
                {id: 'legacy', uz: 'Mavzular va dars sessiyalari', en: 'Classic Topics & Sessions'},
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setGenSub(s.id)}
                className={`min-h-[38px] px-4 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer ${
                  genSub === s.id
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'glass-card text-slate-600 dark:text-slate-400'
                }`}
              >
                {lang === 'uz' ? s.uz : s.en}
              </button>
            ))}
          </div>

          {genSub === 'academy' && (
            <IlmAcademyView
              state={state}
              onUpdate={onUpdate}
              onNavigateApp={(sec) => {
                if (onNavigate) onNavigate(sec);
                else if (sec === 'englishAcademy') setTab('english');
                else if (sec === 'arabicAcademy') setTab('arabic');
              }}
            />
          )}

          {genSub === 'legacy' && (
          <>
          <div className="flex flex-wrap gap-2 justify-end">
            <button type="button" onClick={() => setSessionSheet(true)} className={secondaryBtnCls}>
              <Plus className="w-4 h-4" />
              {lang === 'uz' ? 'Dars vaqti yozish' : 'Log session'}
            </button>
            <button type="button" onClick={() => setGenBookSheet(true)} className={secondaryBtnCls}>
              <Plus className="w-4 h-4" />
              {lang === 'uz' ? 'Kitob qoʻshish' : 'Add book'}
            </button>
            <button type="button" onClick={() => setTopicSheet(true)} className={primaryBtnCls}>
              <Plus className="w-4 h-4" />
              {lang === 'uz' ? 'Mavzu qoʻshish' : 'Add topic'}
            </button>
          </div>

          <Card className="p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'uz' ? 'Oʻrganish mavzulari' : 'Custom Learning Topics'}
            </h2>
            {state.generalTopics.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.noData}</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-white/[0.08]">
                {state.generalTopics.map((tp) => (
                  <div key={tp.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold ${tp.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                        {tp.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{tp.category}{tp.goal ? ` · ${tp.goal}` : ''}</p>
                      {tp.notes && <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{tp.notes}</p>}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            generalTopics: prev.generalTopics.map((x) =>
                              x.id === tp.id ? {...x, completed: !x.completed} : x,
                            ),
                          }))
                        }
                        className="min-h-[34px] px-2.5 rounded-lg text-xs border border-slate-200 dark:border-white/[0.09] cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            generalTopics: prev.generalTopics.filter((x) => x.id !== tp.id),
                          }))
                        }
                        className="min-w-[34px] min-h-[34px] flex items-center justify-center text-slate-400 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="p-5 space-y-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {lang === 'uz' ? 'Kitoblar mutolaasi' : 'Reading Tracker'}
              </h2>
              {generalBooks.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">{t.noData}</p>
              ) : (
                generalBooks.map((b) => {
                  const pct = Math.min(100, Math.round((b.pagesRead / Math.max(1, b.totalPages)) * 100));
                  return (
                    <div key={b.id} className="p-3 rounded-xl border border-slate-200 dark:border-white/[0.09] space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{b.title}</p>
                          <p className="text-xs text-slate-500 tabular-nums">{b.author || '—'} · {b.pagesRead}/{b.totalPages} ({pct}%)</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdate((prev) => ({
                                ...prev,
                                books: prev.books.map((x) =>
                                  x.id === b.id ? {...x, pagesRead: Math.min(x.totalPages, x.pagesRead + 10)} : x,
                                ),
                              }))
                            }
                            className="min-h-[32px] px-2 rounded-lg text-xs bg-slate-100 dark:bg-white/5 tabular-nums cursor-pointer"
                          >
                            +10
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdate((prev) => ({...prev, books: prev.books.filter((x) => x.id !== b.id)}))}
                            className="min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-400 hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-white/5 overflow-hidden">
                        <div className="h-full rounded-full bg-[#159B73] dark:bg-[#36C99A] dark:bg-emerald-500" style={{width: `${pct}%`}} />
                      </div>
                    </div>
                  );
                })
              )}
            </Card>

            <Card className="p-5 space-y-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {lang === 'uz' ? 'Dars sessiyalari' : 'Study Sessions'}
              </h2>
              {state.studySessions.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">{t.noData}</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-white/[0.08]">
                  {state.studySessions.map((ss) => (
                    <li key={ss.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{ss.topic}</p>
                        <p className="text-xs text-slate-500 tabular-nums">{ss.date} · {ss.minutes} {t.minutesShort}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({...prev, studySessions: prev.studySessions.filter((x) => x.id !== ss.id)}))
                        }
                        className="min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-400 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
          </>
          )}
        </div>
      )}

      {/* ISLAMIC TAB */}
      {tab === 'islamic' && <IslamicSection state={state} onUpdate={onUpdate} />}

      {/* Sheets */}
      <Sheet open={vocabSheet} title={lang === 'uz' ? 'Inglizcha soʻz qoʻshish' : 'Add Vocabulary'} onClose={() => setVocabSheet(false)}>
        <form onSubmit={saveVocab} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>English word *</label><input className={inputCls} value={vWord} onChange={(e) => setVWord(e.target.value)} required /></div>
            <div><label className={labelCls}>Oʻzbekcha tarjima *</label><input className={inputCls} value={vTrans} onChange={(e) => setVTrans(e.target.value)} required /></div>
          </div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Sinonimlar' : 'Synonyms'}</label><input className={inputCls} value={vSyn} onChange={(e) => setVSyn(e.target.value)} /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Misol gap' : 'Example sentence'}</label><textarea className={`${inputCls} min-h-[68px]`} value={vEx} onChange={(e) => setVEx(e.target.value)} /></div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className={labelCls}>CEFR</label>
              <select className={inputCls} value={vLevel} onChange={(e) => setVLevel(e.target.value as CEFRLevel)}>
                {CEFR_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Roʻyxat' : 'List'}</label><input className={inputCls} value={vList} onChange={(e) => setVList(e.target.value)} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Takrorlash' : 'Review'}</label><input type="date" className={inputCls} value={vReviewDate} onChange={(e) => setVReviewDate(e.target.value)} /></div>
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setVocabSheet(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>

      <Sheet open={grammarSheet} title={lang === 'uz' ? 'Grammatika mavzusi' : 'Add Grammar Topic'} onClose={() => setGrammarSheet(false)}>
        <form onSubmit={saveGrammar} className="space-y-3.5">
          <div><label className={labelCls}>{lang === 'uz' ? 'Mavzu' : 'Title'} *</label><input className={inputCls} value={gTitle} onChange={(e) => setGTitle(e.target.value)} required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>CEFR</label><select className={inputCls} value={gLevel} onChange={(e) => setGLevel(e.target.value as CEFRLevel)}>{CEFR_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}</select></div>
            <div><label className={labelCls}>Status</label><select className={inputCls} value={gStatus} onChange={(e) => setGStatus(e.target.value as 'learning' | 'practiced' | 'mastered')}><option value="learning">learning</option><option value="practiced">practiced</option><option value="mastered">mastered</option></select></div>
          </div>
          <div><label className={labelCls}>{t.notes}</label><textarea className={`${inputCls} min-h-[72px]`} value={gNotes} onChange={(e) => setGNotes(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setGrammarSheet(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>

      <Sheet open={practiceSheet} title={lang === 'uz' ? 'Amaliyot yozish' : 'Log English Practice'} onClose={() => setPracticeSheet(false)}>
        <form onSubmit={savePractice} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Koʻnikma' : 'Skill'}</label><select className={inputCls} value={pSkill} onChange={(e) => setPSkill(e.target.value as PracticeSkill)}>{SKILLS.map((s) => <option key={s} value={s}>{s}</option>)}</select></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Daqiqa' : 'Minutes'}</label><input type="number" min={1} className={inputCls} value={pMin} onChange={(e) => setPMin(Number(e.target.value))} /></div>
          </div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Mavzu / manba' : 'Topic / material'} *</label><input className={inputCls} value={pTopic} onChange={(e) => setPTopic(e.target.value)} required /></div>
          <div><label className={labelCls}>{t.notes}</label><textarea className={`${inputCls} min-h-[72px]`} value={pNotes} onChange={(e) => setPNotes(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setPracticeSheet(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>

      <Sheet open={arVocabSheet} title={lang === 'uz' ? 'Arabcha soʻz qoʻshish' : 'Add Arabic Word'} onClose={() => setArVocabSheet(false)}>
        <form onSubmit={saveArVocab} className="space-y-3.5">
          <div><label className={labelCls}>{lang === 'uz' ? 'Arabcha (RTL)' : 'Arabic (RTL)'} *</label><input dir="rtl" className={`${inputCls} font-arabic text-xl`} value={arWord} onChange={(e) => setArWord(e.target.value)} required /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Oʻqilishi (transliteratsiya)' : 'Transliteration'}</label><input className={inputCls} value={arTranslit} onChange={(e) => setArTranslit(e.target.value)} /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Maʼnosi' : 'Meaning'} *</label><input className={inputCls} value={arMeaning} onChange={(e) => setArMeaning(e.target.value)} required /></div>
          <div><label className={labelCls}>{t.notes}</label><input className={inputCls} value={arNotes} onChange={(e) => setArNotes(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setArVocabSheet(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>

      <Sheet open={arLogSheet} title={lang === 'uz' ? 'Arab tili mashqi' : 'Log Arabic Session'} onClose={() => setArLogSheet(false)}>
        <form onSubmit={saveArLog} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Turi' : 'Type'}</label><select className={inputCls} value={arLogType} onChange={(e) => setArLogType(e.target.value as 'alphabet' | 'reading' | 'vocabulary')}><option value="alphabet">alphabet</option><option value="reading">reading</option><option value="vocabulary">vocabulary</option></select></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Daqiqa' : 'Minutes'}</label><input type="number" min={1} className={inputCls} value={arLogMin} onChange={(e) => setArLogMin(Number(e.target.value))} /></div>
          </div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Mavzu' : 'Topic'} *</label><input className={inputCls} value={arLogTopic} onChange={(e) => setArLogTopic(e.target.value)} required /></div>
          <div><label className={labelCls}>{t.notes}</label><input className={inputCls} value={arLogNotes} onChange={(e) => setArLogNotes(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setArLogSheet(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>

      <Sheet open={topicSheet} title={lang === 'uz' ? 'Yangi mavzu' : 'New Topic'} onClose={() => setTopicSheet(false)}>
        <form onSubmit={saveGeneralTopic} className="space-y-3.5">
          <div><label className={labelCls}>{lang === 'uz' ? 'Mavzu nomi' : 'Title'} *</label><input className={inputCls} value={gtTitle} onChange={(e) => setGtTitle(e.target.value)} required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Yoʻnalish' : 'Category'}</label><input className={inputCls} value={gtCat} onChange={(e) => setGtCat(e.target.value)} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Maqsad' : 'Goal'}</label><input className={inputCls} value={gtGoal} onChange={(e) => setGtGoal(e.target.value)} /></div>
          </div>
          <div><label className={labelCls}>{t.notes}</label><textarea className={`${inputCls} min-h-[72px]`} value={gtNotes} onChange={(e) => setGtNotes(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setTopicSheet(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>

      <Sheet open={genBookSheet} title={lang === 'uz' ? 'Kitob qoʻshish' : 'Add Book'} onClose={() => setGenBookSheet(false)}>
        <form onSubmit={saveGenBook} className="space-y-3.5">
          <div><label className={labelCls}>{lang === 'uz' ? 'Kitob nomi' : 'Title'} *</label><input className={inputCls} value={gbTitle} onChange={(e) => setGbTitle(e.target.value)} required /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Muallif' : 'Author'}</label><input className={inputCls} value={gbAuthor} onChange={(e) => setGbAuthor(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>{lang === 'uz' ? 'Oʻqilgan' : 'Read'}</label><input type="number" min={0} className={inputCls} value={gbRead} onChange={(e) => setGbRead(Number(e.target.value))} /></div>
            <div><label className={labelCls}>{lang === 'uz' ? 'Jami bet' : 'Total'}</label><input type="number" min={1} className={inputCls} value={gbTotal} onChange={(e) => setGbTotal(Number(e.target.value))} /></div>
          </div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setGenBookSheet(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>

      <Sheet open={sessionSheet} title={lang === 'uz' ? 'Dars sessiyasi' : 'Log Study Session'} onClose={() => setSessionSheet(false)}>
        <form onSubmit={saveSession} className="space-y-3.5">
          <div><label className={labelCls}>{lang === 'uz' ? 'Mavzu' : 'Topic'} *</label><input className={inputCls} value={ssTopic} onChange={(e) => setSsTopic(e.target.value)} required /></div>
          <div><label className={labelCls}>{lang === 'uz' ? 'Daqiqa' : 'Minutes'}</label><input type="number" min={1} className={inputCls} value={ssMin} onChange={(e) => setSsMin(Number(e.target.value))} /></div>
          <div><label className={labelCls}>{t.notes}</label><textarea className={`${inputCls} min-h-[68px]`} value={ssNotes} onChange={(e) => setSsNotes(e.target.value)} /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setSessionSheet(false)} className={secondaryBtnCls}>{t.cancel}</button><button type="submit" className={primaryBtnCls}>{t.save}</button></div>
        </form>
      </Sheet>
    </div>
  );
};
