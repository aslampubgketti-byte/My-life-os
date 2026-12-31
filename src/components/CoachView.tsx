import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {onAuthStateChanged} from 'firebase/auth';
import {
  AlertTriangle,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  CheckSquare,
  Copy,
  FileText,
  Gauge,
  GraduationCap,
  History,
  MessageSquare,
  Mic,
  MicOff,
  PanelLeftClose,
  PanelLeftOpen,
  Paperclip,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Shield,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AIAssistantMode,
  AIMemoryCategory,
  AIMemoryItem,
  AITaskType,
  AiConversation,
  AppDataState,
  ContextAreaKey,
  GeminiAttachment,
  GeminiMessage,
} from '../types';
import {genId, generateLocalCoachAnalysis} from '../lib/utils';
import {
  GeminiStatusResponse,
  appendGeminiUsage,
  fetchGeminiStatus,
  getTodayUsageCount,
  sendGeminiRequest,
  streamGeminiRequest,
} from '../lib/aiClient';
import {
  detectLocalIntent,
  executeActionTool,
  extractToolProposals,
  runReadTool,
} from '../lib/aiTools';
import {auth} from '../lib/firebase';
import {useOnlineStatus} from '../hooks/usePWA';
import {GeminiStatusBadge} from './GeminiStatusBadge';
import {Card, ConfirmDialog, Sheet, inputCls, labelCls, primaryBtnCls, secondaryBtnCls} from './ui';
import {MarkdownMessage} from './ai/MarkdownMessage';
import {ToolProposalCard} from './ai/ToolProposalCard';
import {MemoryManager} from './ai/MemoryManager';
import {ChatHistoryPanel} from './ai/ChatHistoryPanel';
import {useVoiceAssistant} from './ai/useVoiceAssistant';

interface Props {
  state: AppDataState;
  onUpdate: (fn: (prev: AppDataState) => AppDataState) => void;
}

const CONTEXT_AREAS: {key: ContextAreaKey; uz: string; en: string; sensitive?: boolean}[] = [
  {key: 'goals', uz: 'Maqsadlar (sarlavhalar)', en: 'Goals (titles)'},
  {key: 'tasks', uz: 'Bugungi vazifalar', en: 'Today tasks'},
  {key: 'habits', uz: 'Odatlar va seriya', en: 'Habits & streaks'},
  {key: 'learning', uz: 'English Academy darajasi', en: 'English Academy progress'},
  {key: 'arabic', uz: 'Arabic Academy (MSA)', en: 'Arabic Academy (MSA)'},
  {key: 'ilm', uz: 'ILM Taʼlim akademiyasi', en: 'ILM Education Academy'},
  {key: 'vocabulary', uz: 'Lugʻat (soni / oxirgi soʻzlar)', en: 'Vocabulary (counts / recent)'},
  {key: 'books', uz: 'Kitoblar roʻyxati', en: 'Books progress'},
  {key: 'schedule', uz: 'Oʻqish vaqti va imtihon sanasi', en: 'Study goal & exam date'},
  {key: 'projects', uz: 'Loyihalar holati', en: 'Projects summary'},
  {key: 'statistics', uz: 'Umumiy statistika', en: 'Overall statistics'},
  {key: 'fitness', uz: 'Fitness va mashgʻulotlar', en: 'Fitness & workouts', sensitive: true},
  {key: 'qaza', uz: 'Qazo namozlar hisobi', en: 'Qaza Tracker counts', sensitive: true},
  {key: 'finance', uz: 'Moliya (daromad / xarajat)', en: 'Finance (income / expense)', sensitive: true},
  {key: 'journal', uz: 'Kundalik yozuvlari', en: 'Journal entries', sensitive: true},
  {key: 'notes', uz: 'Shaxsiy yozuvlar (Notes)', en: 'Brain Notes', sensitive: true},
];

const QUICK_PROMPTS: Record<AIAssistantMode, {uz: string[]; en: string[]}> = {
  general: {
    uz: [
      'Bugungi vazifalarimni koʻrsat',
      'Ertaga ingliz tilini oʻrganishni eslat',
      'Qazo namozlar qancha qoldi?',
      'Haftalik natijam qanday?',
    ],
    en: [
      "Show today's tasks",
      'Remind me to study English tomorrow',
      'Weekly progress summary',
      'What should I focus on right now?',
    ],
  },
  coach: {
    uz: [
      'Bugun uchun realistik reja tuzib ber',
      'Haftalik natijamni tahlil qil',
      'Ingliz tili va mashgʻulotni qanday muvozanatlasam boʻladi?',
      'Yangi vazifa: Kitobdan 20 bet oʻqish',
    ],
    en: [
      'Build a realistic plan for today',
      'Analyze my weekly progress',
      'How do I balance study and fitness?',
      'Add task: Read 20 pages',
    ],
  },
  learning: {
    uz: [
      'Present Perfect va Past Simple farqini sodda tushuntir',
      'Arab tilida isim va feʼl farqi nima?',
      'Ingliz tilida qisqa suhbat mashqi qilaylik',
      'Mening yozgan inglizcha matnimni tekshirib ber',
    ],
    en: [
      'Explain Present Perfect vs Past Simple simply',
      'Difference between noun and verb in MSA Arabic',
      'Let us practice a short English dialogue',
      'Correct my short English paragraph',
    ],
  },
};

function defaultChatTitle(lang: 'uz' | 'en'): string {
  return lang === 'uz' ? 'Yangi suhbat' : 'New Chat';
}

function isDefaultTitle(title: string): boolean {
  const t = title.trim().toLowerCase();
  return t === 'yangi suhbat' || t === 'new chat' || t === '';
}

function modeToTaskType(mode: AIAssistantMode): AITaskType {
  if (mode === 'learning') return 'ilm';
  return 'coach';
}

function buildConversation(mode: AIAssistantMode, lang: 'uz' | 'en'): AiConversation {
  const now = new Date().toISOString();
  return {
    id: genId('conv'),
    title: defaultChatTitle(lang),
    mode,
    archived: false,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

export const CoachView: React.FC<Props> = ({state, onUpdate}) => {
  const lang = state.settings.language;
  const isOnline = useOnlineStatus();
  const ai = state.geminiAI;

  const [tab, setTab] = useState<'chat' | 'memory' | 'settings'>('chat');
  const [question, setQuestion] = useState('');
  const [status, setStatus] = useState<GeminiStatusResponse | null>(null);
  const [checking, setChecking] = useState(false);

  const [desktopHistoryOpen, setDesktopHistoryOpen] = useState(true);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [attachSheetOpen, setAttachSheetOpen] = useState(false);
  const [attachments, setAttachments] = useState<GeminiAttachment[]>([]);
  const [attachError, setAttachError] = useState<string | null>(null);

  const [generating, setGenerating] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [streamingConvId, setStreamingConvId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedMsgIds, setSelectedMsgIds] = useState<string[]>([]);
  const [clearAllChatsConfirm, setClearAllChatsConfirm] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const voice = useVoiceAssistant(ai.voiceLang, lang);

  // Resolve active conversation safely without losing any existing chats
  const activeConversation = useMemo<AiConversation | null>(() => {
    if (ai.conversations.length === 0) return null;
    if (ai.activeConversationId) {
      const found = ai.conversations.find((c) => c.id === ai.activeConversationId);
      if (found) return found;
    }
    return [...ai.conversations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null;
  }, [ai.activeConversationId, ai.conversations]);

  const activeMode: AIAssistantMode = activeConversation?.mode ?? 'general';
  const activeMessages = activeConversation?.messages ?? [];
  const usedTodayLocal = useMemo(() => getTodayUsageCount(ai), [ai]);

  const refreshStatus = useCallback(async () => {
    if (!isOnline) {
      setStatus(null);
      return;
    }
    setChecking(true);
    const data = await fetchGeminiStatus();
    setStatus(data);
    setChecking(false);
  }, [isOnline]);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    return onAuthStateChanged(auth, () => {
      void refreshStatus();
    });
  }, [refreshStatus]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({behavior: generating ? 'auto' : 'smooth'});
  }, [activeMessages.length, streamingText, generating]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const stopGeneration = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setGenerating(false);
    setStreamingText('');
    setStreamingConvId(null);
  }, []);

  // Ensure an isolated conversation exists and return its ID
  const updateConversationMessages = useCallback(
    (
      convId: string,
      updater: (msgs: GeminiMessage[], conv: AiConversation) => {messages: GeminiMessage[]; title?: string},
      extraGeminiPatch?: (prevAI: AppDataState['geminiAI']) => Partial<AppDataState['geminiAI']>,
    ) => {
      const now = new Date().toISOString();
      onUpdate((prev) => {
        const list = prev.geminiAI.conversations;
        const idx = list.findIndex((c) => c.id === convId);
        let updatedList: AiConversation[];
        let latestMsgs: GeminiMessage[] = [];
        if (idx === -1) {
          const base = buildConversation(activeMode, prev.settings.language);
          const created: AiConversation = {...base, id: convId, createdAt: now, updatedAt: now};
          const next = updater([], created);
          latestMsgs = next.messages;
          updatedList = [
            {...created, title: next.title ?? created.title, messages: next.messages},
            ...list,
          ];
        } else {
          const curr = list[idx];
          const next = updater(curr.messages, curr);
          latestMsgs = next.messages;
          const updated: AiConversation = {
            ...curr,
            title: next.title ?? curr.title,
            messages: next.messages,
            updatedAt: now,
          };
          updatedList = [...list];
          updatedList[idx] = updated;
        }
        const extra = extraGeminiPatch ? extraGeminiPatch(prev.geminiAI) : {};
        return {
          ...prev,
          geminiAI: {
            ...prev.geminiAI,
            ...extra,
            conversations: updatedList,
            activeConversationId: convId,
            messages: latestMsgs.slice(-120),
          },
        };
      });
    },
    [activeMode, onUpdate],
  );

  // Genuine NEW CHAT: always creates a brand-new conversation with a unique ID
  const handleNewChat = useCallback(
    (modeOverride?: AIAssistantMode) => {
      stopGeneration();
      voice.stopSpeaking();
      const targetMode = modeOverride ?? activeMode;
      const fresh = buildConversation(targetMode, lang);
      onUpdate((prev) => ({
        ...prev,
        geminiAI: {
          ...prev.geminiAI,
          conversations: [fresh, ...prev.geminiAI.conversations],
          activeConversationId: fresh.id,
          messages: [],
        },
      }));
      setQuestion('');
      setAttachments([]);
      setSelectMode(false);
      setSelectedMsgIds([]);
      setMobileHistoryOpen(false);
      setTab('chat');
      setTimeout(() => textareaRef.current?.focus(), 60);
    },
    [activeMode, lang, onUpdate, stopGeneration, voice],
  );

  const handleSelectConversation = useCallback(
    (id: string) => {
      stopGeneration();
      voice.stopSpeaking();
      onUpdate((prev) => {
        const target = prev.geminiAI.conversations.find((c) => c.id === id);
        if (!target) return prev;
        return {
          ...prev,
          geminiAI: {
            ...prev.geminiAI,
            activeConversationId: target.id,
            messages: target.messages.slice(-120),
          },
        };
      });
      setSelectMode(false);
      setSelectedMsgIds([]);
      setMobileHistoryOpen(false);
      setTab('chat');
    },
    [onUpdate, stopGeneration, voice],
  );

  const handleRenameConversation = useCallback(
    (id: string, title: string) => {
      onUpdate((prev) => ({
        ...prev,
        geminiAI: {
          ...prev.geminiAI,
          conversations: prev.geminiAI.conversations.map((c) =>
            c.id === id ? {...c, title, updatedAt: new Date().toISOString()} : c,
          ),
        },
      }));
    },
    [onUpdate],
  );

  const handleToggleArchive = useCallback(
    (id: string) => {
      onUpdate((prev) => ({
        ...prev,
        geminiAI: {
          ...prev.geminiAI,
          conversations: prev.geminiAI.conversations.map((c) =>
            c.id === id ? {...c, archived: !c.archived, updatedAt: new Date().toISOString()} : c,
          ),
        },
      }));
    },
    [onUpdate],
  );

  const handleDeleteConversation = useCallback(
    (id: string) => {
      if (streamingConvId === id) stopGeneration();
      onUpdate((prev) => {
        const remaining = prev.geminiAI.conversations.filter((c) => c.id !== id);
        const nextActive =
          prev.geminiAI.activeConversationId === id
            ? remaining.find((c) => !c.archived)?.id ?? remaining[0]?.id ?? null
            : prev.geminiAI.activeConversationId;
        const nextMsgs = remaining.find((c) => c.id === nextActive)?.messages ?? [];
        return {
          ...prev,
          geminiAI: {
            ...prev.geminiAI,
            conversations: remaining,
            activeConversationId: nextActive,
            messages: nextMsgs.slice(-120),
          },
        };
      });
    },
    [onUpdate, stopGeneration, streamingConvId],
  );

  const handleModeChange = useCallback(
    (mode: AIAssistantMode) => {
      if (!activeConversation) {
        handleNewChat(mode);
        return;
      }
      onUpdate((prev) => ({
        ...prev,
        geminiAI: {
          ...prev.geminiAI,
          conversations: prev.geminiAI.conversations.map((c) =>
            c.id === activeConversation.id ? {...c, mode} : c,
          ),
        },
      }));
    },
    [activeConversation, handleNewChat, onUpdate],
  );

  const handleAttachFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setAttachError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 20 * 1024) {
      setAttachError(
        lang === 'uz'
          ? 'Fayl hajmi 20 KB dan oshmasligi kerak (.txt, .md, .csv, .json).'
          : 'File must be under 20 KB (.txt, .md, .csv, .json).',
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result.slice(0, 2800) : '';
      const att: GeminiAttachment = {
        id: genId('att'),
        name: file.name.slice(0, 80),
        mimeType: file.type || 'text/plain',
        sizeBytes: file.size,
        kind: 'text',
        previewText: content,
      };
      setAttachments((prev) => [...prev.slice(-2), att]);
    };
    reader.onerror = () => {
      setAttachError(lang === 'uz' ? 'Faylni oʻqib boʻlmadi.' : 'Could not read file.');
    };
    reader.readAsText(file);
  };

  const attachNoteRef = (noteId: string) => {
    const note = state.brainNotes.find((n) => n.id === noteId);
    if (!note) return;
    setAttachments((prev) => [
      ...prev.slice(-2),
      {
        id: genId('att'),
        name: note.title.slice(0, 60),
        mimeType: 'text/plain',
        sizeBytes: note.content.length,
        kind: 'note_ref',
        previewText: `${note.title}\n${note.content.slice(0, 2000)}`,
      },
    ]);
    setAttachSheetOpen(false);
  };

  const attachBookRef = (bookId: string) => {
    const book = state.books.find((b) => b.id === bookId);
    if (!book) return;
    setAttachments((prev) => [
      ...prev.slice(-2),
      {
        id: genId('att'),
        name: book.title.slice(0, 60),
        mimeType: 'text/plain',
        sizeBytes: 0,
        kind: 'book_ref',
        previewText: `Book: ${book.title} (${book.pagesRead}/${book.totalPages} pages read)`,
      },
    ]);
    setAttachSheetOpen(false);
  };

  const executePrompt = useCallback(
    async (
      rawText: string,
      opts?: {regenerate?: boolean; attached?: GeminiAttachment[]; modeOverride?: AIAssistantMode},
    ) => {
      const trimmed = rawText.trim();
      const currentAtts = opts?.attached ?? attachments;
      if ((!trimmed && currentAtts.length === 0) || generating) return;

      const mode = opts?.modeOverride ?? activeMode;
      const taskType = modeToTaskType(mode);

      // Ensure we always target an explicit conversation ID
      let convId = activeConversation?.id;
      let baseHistory: GeminiMessage[] = activeConversation?.messages ?? [];
      if (!convId) {
        const created = buildConversation(mode, lang);
        convId = created.id;
        baseHistory = [];
        onUpdate((prev) => ({
          ...prev,
          geminiAI: {
            ...prev.geminiAI,
            conversations: [created, ...prev.geminiAI.conversations],
            activeConversationId: created.id,
            messages: [],
          },
        }));
      }

      if (!opts?.regenerate) {
        const userMsg: GeminiMessage = {
          id: genId('gm'),
          role: 'user',
          taskType,
          mode,
          intentKind: 'answer',
          text: trimmed || (lang === 'uz' ? 'Biriktirilgan faylni tahlil qil.' : 'Analyze attached file.'),
          source: 'local',
          attachments: currentAtts.length > 0 ? currentAtts : undefined,
          createdAt: new Date().toISOString(),
        };
        const titleCandidate = (trimmed || currentAtts[0]?.name || defaultChatTitle(lang)).slice(0, 48);
        updateConversationMessages(convId, (msgs, conv) => ({
          messages: [...msgs, userMsg],
          title: isDefaultTitle(conv.title) ? titleCandidate : conv.title,
        }));
        baseHistory = [...baseHistory, userMsg];
        setQuestion('');
        setAttachments([]);
      }

      const displayPrompt =
        trimmed || (lang === 'uz' ? 'Biriktirilgan faylni tahlil qil.' : 'Analyze attached file.');

      // 1) Local deterministic MY LIFE OS read / action intent routing (fast + works offline!)
      if (!opts?.regenerate && currentAtts.length === 0) {
        const localIntent = detectLocalIntent(displayPrompt, state);
        if (localIntent?.kind === 'retrieve') {
          const result = runReadTool(state, localIntent.tool, localIntent.args);
          const botMsg: GeminiMessage = {
            id: genId('gm'),
            role: 'assistant',
            taskType,
            mode,
            intentKind: 'retrieve',
            text: result.text,
            source: 'local',
            createdAt: new Date().toISOString(),
          };
          updateConversationMessages(convId, (msgs) => ({messages: [...msgs, botMsg]}));
          if (ai.autoSpeak && voice.ttsSupported) voice.speakText(botMsg.id, botMsg.text);
          return;
        }
        if (localIntent?.kind === 'propose') {
          const botMsg: GeminiMessage = {
            id: genId('gm'),
            role: 'assistant',
            taskType,
            mode,
            intentKind: 'propose',
            text: localIntent.replyText,
            source: 'local',
            toolProposal: localIntent.proposal,
            createdAt: new Date().toISOString(),
          };
          updateConversationMessages(convId, (msgs) => ({messages: [...msgs, botMsg]}));
          return;
        }
      }

      // 2) Honest offline fallback
      if (!isOnline) {
        const fallbackText =
          mode === 'coach'
            ? generateLocalCoachAnalysis(state, lang)
            : lang === 'uz'
            ? 'Hozir internet aloqasi yoʻq. Oflayn rejimda quyidagi buyruqlar ishlaydi:\n- “Bugungi vazifalarimni koʻrsat”\n- “Ertaga ingliz tilini oʻrganishni eslat”\n- “Qazo namozlar qancha qoldi?”\n- “Haftalik natijam qanday?”'
            : 'Currently offline. Try local commands like "Show today\'s tasks", "Remind me tomorrow", or "Weekly progress".';
        const offlineMsg: GeminiMessage = {
          id: genId('gm'),
          role: 'assistant',
          taskType,
          mode,
          intentKind: 'answer',
          text: fallbackText,
          source: 'local',
          errorCode: 'NETWORK_OFFLINE',
          retryable: true,
          createdAt: new Date().toISOString(),
        };
        updateConversationMessages(convId, (msgs) => ({messages: [...msgs, offlineMsg]}));
        return;
      }

      // Compose final prompt including any attached text/refs
      const attBlock =
        currentAtts.length > 0
          ? `\n\n---\nAttached context:\n${currentAtts
              .map((a) => `[${a.name}]\n${a.previewText.slice(0, 1800)}`)
              .join('\n\n')}`
          : '';
      const fullPrompt = `${displayPrompt}${attBlock}`;
      const historyPayload = baseHistory
        .slice(0, -1)
        .filter((m) => m.source !== 'error')
        .slice(-14)
        .map((m) => ({role: m.role, text: m.text}));

      const controller = new AbortController();
      abortRef.current = controller;
      setGenerating(true);
      setStreamingText('');
      setStreamingConvId(convId);

      const useStream = ai.streamEnabled;
      const result = useStream
        ? await streamGeminiRequest({
            state,
            taskType,
            mode,
            allowTools: true,
            language: lang,
            question: fullPrompt,
            history: historyPayload,
            signal: controller.signal,
            onDelta: (_chunk, accumulated) => {
              setStreamingText(accumulated);
            },
          })
        : await sendGeminiRequest({
            state,
            taskType,
            mode,
            allowTools: true,
            language: lang,
            question: fullPrompt,
            history: historyPayload,
            signal: controller.signal,
          }).then((r) => ({ok: r.ok, data: r.data}));

      abortRef.current = null;
      setGenerating(false);
      setStreamingText('');
      setStreamingConvId(null);

      // Ignore message insertion if user manually aborted mid-stream
      if (result.data.error === 'ABORTED') {
        const stopMsg: GeminiMessage = {
          id: genId('gm'),
          role: 'assistant',
          taskType,
          mode,
          intentKind: 'answer',
          text: lang === 'uz' ? 'Javob yaratish toʻxtatildi.' : 'Generation stopped.',
          source: 'local',
          errorCode: 'ABORTED',
          retryable: true,
          createdAt: new Date().toISOString(),
        };
        updateConversationMessages(convId, (msgs) => ({messages: [...msgs, stopMsg]}));
        return;
      }

      if (result.ok && result.data.reply) {
        const {cleanText, proposal} = extractToolProposals(result.data.reply);
        const assistantMsg: GeminiMessage = {
          id: genId('gm'),
          role: 'assistant',
          taskType,
          mode,
          intentKind: proposal ? 'propose' : 'answer',
          text: cleanText || (proposal ? (lang === 'uz' ? 'Ushbu amalni tasdiqlaysizmi?' : 'Confirm this action?') : result.data.reply),
          model: result.data.model || 'gemini-helium',
          latencyMs: result.data.latencyMs,
          source: 'gemini',
          toolProposal: proposal ?? undefined,
          createdAt: new Date().toISOString(),
        };
        updateConversationMessages(
          convId,
          (msgs) => ({messages: [...msgs, assistantMsg]}),
          (prevAI) => ({usageLog: appendGeminiUsage(prevAI, result.data, taskType)}),
        );
        if (ai.autoSpeak && voice.ttsSupported && cleanText) {
          voice.speakText(assistantMsg.id, cleanText);
        }
      } else {
        const errMsg: GeminiMessage = {
          id: genId('gm'),
          role: 'assistant',
          taskType,
          mode,
          intentKind: 'answer',
          text:
            result.data.message ||
            (lang === 'uz'
              ? 'Gemini xizmati bilan aloqa oʻrnatib boʻlmadi. Qayta urinib koʻring.'
              : 'Could not reach Gemini service. Please retry.'),
          model: result.data.model,
          errorCode: result.data.error || 'UNKNOWN',
          retryable: result.data.retryable ?? true,
          latencyMs: result.data.latencyMs,
          source: 'error',
          createdAt: new Date().toISOString(),
        };
        updateConversationMessages(convId, (msgs) => ({messages: [...msgs, errMsg]}));
      }
    },
    [
      activeConversation,
      activeMode,
      ai.autoSpeak,
      ai.streamEnabled,
      attachments,
      generating,
      isOnline,
      lang,
      onUpdate,
      state,
      updateConversationMessages,
      voice,
    ],
  );

  const handleRegenerate = useCallback(() => {
    if (!activeConversation || generating) return;
    const msgs = activeConversation.messages;
    const lastUserIdx = [...msgs].reverse().findIndex((m) => m.role === 'user');
    if (lastUserIdx === -1) return;
    const userMsg = msgs[msgs.length - 1 - lastUserIdx];
    // Remove trailing assistant message(s) after that user message
    const trimmed = msgs.slice(0, msgs.length - lastUserIdx);
    updateConversationMessages(activeConversation.id, () => ({messages: trimmed}));
    void executePrompt(userMsg.text, {
      regenerate: true,
      attached: userMsg.attachments ?? [],
      modeOverride: userMsg.mode ?? activeMode,
    });
  }, [activeConversation, activeMode, executePrompt, generating, updateConversationMessages]);

  const handleConfirmProposal = useCallback(
    (convId: string, msgId: string) => {
      onUpdate((prev) => {
        const conv = prev.geminiAI.conversations.find((c) => c.id === convId);
        const msg = conv?.messages.find((m) => m.id === msgId);
        if (!conv || !msg?.toolProposal || msg.toolProposal.status !== 'pending') return prev;
        const exec = executeActionTool(prev, msg.toolProposal);
        const nextState = exec.nextState;
        const now = new Date().toISOString();
        const updatedConvs = nextState.geminiAI.conversations.map((c) => {
          if (c.id !== convId) return c;
          return {
            ...c,
            updatedAt: now,
            messages: c.messages.map((m) =>
              m.id === msgId && m.toolProposal
                ? {
                    ...m,
                    intentKind: exec.ok ? ('execute' as const) : m.intentKind,
                    toolProposal: {
                      ...m.toolProposal,
                      status: exec.ok ? ('executed' as const) : ('failed' as const),
                      resultMessage: exec.message,
                      executedAt: now,
                    },
                  }
                : m,
            ),
          };
        });
        return {
          ...nextState,
          geminiAI: {
            ...nextState.geminiAI,
            conversations: updatedConvs,
            messages: updatedConvs.find((c) => c.id === convId)?.messages.slice(-120) ?? nextState.geminiAI.messages,
          },
        };
      });
    },
    [onUpdate],
  );

  const handleCancelProposal = useCallback(
    (convId: string, msgId: string) => {
      updateConversationMessages(convId, (msgs) => ({
        messages: msgs.map((m) =>
          m.id === msgId && m.toolProposal
            ? {
                ...m,
                toolProposal: {
                  ...m.toolProposal,
                  status: 'cancelled',
                  resultMessage: lang === 'uz' ? 'Foydalanuvchi tomonidan bekor qilindi.' : 'Cancelled by user.',
                },
              }
            : m,
        ),
      }));
    },
    [lang, updateConversationMessages],
  );

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
    } catch {
      // Clipboard API blocked
    }
  };

  const toggleSelectMsg = (id: string) => {
    setSelectedMsgIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const copySelected = async () => {
    const joined = activeMessages
      .filter((m) => selectedMsgIds.includes(m.id))
      .map((m) => `${m.role === 'user' ? 'Siz' : 'AI'}: ${m.text}`)
      .join('\n\n');
    if (joined) await copyText('__multi__', joined);
    setSelectMode(false);
    setSelectedMsgIds([]);
  };

  // Memory CRUD handlers
  const handleAddMemory = (category: AIMemoryCategory, content: string) => {
    const now = new Date().toISOString();
    const item: AIMemoryItem = {
      id: genId('mem'),
      category,
      content,
      approved: true,
      source: 'user',
      createdAt: now,
      updatedAt: now,
    };
    onUpdate((prev) => ({
      ...prev,
      geminiAI: {...prev.geminiAI, memories: [item, ...prev.geminiAI.memories].slice(0, 200)},
    }));
  };

  const handleUpdateMemory = (
    id: string,
    patch: Partial<Pick<AIMemoryItem, 'content' | 'category' | 'approved'>>,
  ) => {
    const now = new Date().toISOString();
    onUpdate((prev) => ({
      ...prev,
      geminiAI: {
        ...prev.geminiAI,
        memories: prev.geminiAI.memories.map((m) => (m.id === id ? {...m, ...patch, updatedAt: now} : m)),
      },
    }));
  };

  const handleDeleteMemory = (id: string) => {
    onUpdate((prev) => ({
      ...prev,
      geminiAI: {...prev.geminiAI, memories: prev.geminiAI.memories.filter((m) => m.id !== id)},
    }));
  };

  const handleClearMemories = () => {
    onUpdate((prev) => ({...prev, geminiAI: {...prev.geminiAI, memories: []}}));
  };

  const handleClearAllChats = () => {
    stopGeneration();
    voice.stopSpeaking();
    const fresh = buildConversation(activeMode, lang);
    onUpdate((prev) => ({
      ...prev,
      geminiAI: {
        ...prev.geminiAI,
        conversations: [fresh],
        activeConversationId: fresh.id,
        messages: [],
      },
    }));
    setClearAllChatsConfirm(false);
  };

  const quotaPct = Math.min(100, Math.round((usedTodayLocal / Math.max(1, ai.dailyLimit)) * 100));
  const prompts = QUICK_PROMPTS[activeMode][lang];
  const lastAssistantIdx = useMemo(() => {
    for (let i = activeMessages.length - 1; i >= 0; i--) {
      if (activeMessages[i].role === 'assistant') return i;
    }
    return -1;
  }, [activeMessages]);

  return (
    <div className="space-y-4 pb-6 max-w-6xl mx-auto">
      {/* Liquid Glass Header */}
      <div className="ai-hero-ambient rounded-3xl p-4 sm:p-5 border border-slate-200/80 dark:border-white/10 shadow-sm space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 via-emerald-500 to-emerald-500 flex items-center justify-center text-white shadow-md shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                  MY LIFE AI
                </h1>
                <GeminiStatusBadge
                  status={status}
                  isOnline={isOnline}
                  enabled={ai.enabled}
                  usedToday={usedTodayLocal}
                  dailyLimit={ai.dailyLimit}
                  lang={lang}
                />
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                {lang === 'uz'
                  ? `Google Gemini (${status?.model || 'gemini-helium'}) · Oʻzbek tilida shaxsiy yordamchi`
                  : `Google Gemini (${status?.model || 'gemini-helium'}) · Personal assistant`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => handleNewChat()}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              {lang === 'uz' ? 'Yangi suhbat' : 'New Chat'}
            </button>
            <button
              type="button"
              onClick={() => setMobileHistoryOpen(true)}
              className="lg:hidden flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/70 dark:bg-white/10 border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 text-xs font-medium"
            >
              <History className="w-3.5 h-3.5" />
              {ai.conversations.length}
            </button>
            <button
              type="button"
              onClick={() => setDesktopHistoryOpen((v) => !v)}
              title={lang === 'uz' ? 'Tarix panelini yopish/ochish' : 'Toggle history'}
              className="hidden lg:flex items-center justify-center p-2 rounded-xl bg-white/70 dark:bg-white/10 border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/15"
            >
              {desktopHistoryOpen ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeftOpen className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => void refreshStatus()}
              disabled={checking}
              title={lang === 'uz' ? 'Holatni yangilash' : 'Refresh status'}
              className="p-2 rounded-xl bg-white/70 dark:bg-white/10 border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/15 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Navigation Tabs + Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <div className="flex gap-1 p-1 rounded-2xl bg-white/60 dark:bg-black/25 border border-slate-200/70 dark:border-white/10">
            {(
              [
                {k: 'chat', uz: 'Suhbat', en: 'Chat', icon: MessageSquare},
                {k: 'memory', uz: `Xotira (${ai.memories.length})`, en: `Memory (${ai.memories.length})`, icon: Brain},
                {k: 'settings', uz: 'Maxfiylik va kvota', en: 'Privacy & Quota', icon: Shield},
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.k}
                  type="button"
                  onClick={() => setTab(item.k)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                    tab === item.k
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{lang === 'uz' ? item.uz : item.en}</span>
                </button>
              );
            })}
          </div>

          {tab === 'chat' && (
            <div className="flex gap-1 p-1 rounded-2xl bg-white/60 dark:bg-black/25 border border-slate-200/70 dark:border-white/10">
              {(
                [
                  {k: 'general', uz: 'Umumiy', en: 'General', icon: Sparkles},
                  {k: 'coach', uz: 'Murabbiy', en: 'Coach', icon: Gauge},
                  {k: 'learning', uz: 'Taʼlim', en: 'Learning', icon: GraduationCap},
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.k}
                    type="button"
                    onClick={() => handleModeChange(m.k)}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-medium transition-colors ${
                      activeMode === m.k
                        ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)] shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{lang === 'uz' ? m.uz : m.en}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Missing API Key Honest Banner */}
      {isOnline && status && !status.configured && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
          <div className="space-y-0.5">
            <div className="font-semibold">
              {lang === 'uz'
                ? 'Gemini API kaliti serverda sozlanmagan'
                : 'Gemini API key is not configured on the server'}
            </div>
            <p className="text-[11px] opacity-90">
              {lang === 'uz'
                ? 'Settings > Secrets boʻlimiga GEMINI_API_KEY qoʻshing. Ungacha barcha mahalliy buyruqlar (vazifalar, eslatmalar, qazo, haftalik xulosa) oflayn ishlayveradi.'
                : 'Add GEMINI_API_KEY in Settings > Secrets. Until then, local MY LIFE OS commands remain available.'}
            </p>
          </div>
        </div>
      )}

      {/* TAB: CHAT */}
      {tab === 'chat' && (
        <div className="flex gap-4 items-stretch min-h-[540px] lg:h-[calc(100dvh-270px)] lg:min-h-[520px]">
          {/* Desktop collapsible history sidebar */}
          {desktopHistoryOpen && (
            <aside className="hidden lg:flex flex-col w-72 shrink-0 rounded-3xl bg-white/75 dark:bg-[var(--lg-surface-chrome)] backdrop-blur-xl border border-slate-200/80 dark:border-white/10 p-3.5 min-h-0">
              <ChatHistoryPanel
                conversations={ai.conversations}
                activeConversationId={activeConversation?.id ?? null}
                lang={lang}
                onNewChat={() => handleNewChat()}
                onSelect={handleSelectConversation}
                onRename={handleRenameConversation}
                onToggleArchive={handleToggleArchive}
                onDelete={handleDeleteConversation}
              />
            </aside>
          )}

          {/* Main chat column */}
          <div className="flex-1 min-w-0 flex flex-col rounded-3xl bg-white/80 dark:bg-[var(--lg-surface-chrome-scrolled)] backdrop-blur-xl border border-slate-200/80 dark:border-white/10 overflow-hidden shadow-sm">
            {/* Active chat sub-bar */}
            <div className="px-4 py-2.5 border-b border-slate-200/70 dark:border-white/[0.08] flex items-center justify-between gap-2 bg-slate-50/60 dark:bg-white/[0.02]">
              <div className="min-w-0 flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {activeConversation?.title || defaultChatTitle(lang)}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 font-medium shrink-0">
                  {activeMode === 'coach'
                    ? lang === 'uz'
                      ? 'Murabbiy'
                      : 'Coach'
                    : activeMode === 'learning'
                    ? lang === 'uz'
                      ? 'Taʼlim'
                      : 'Learning'
                    : lang === 'uz'
                    ? 'Umumiy'
                    : 'General'}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {activeMessages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectMode((v) => !v);
                      setSelectedMsgIds([]);
                    }}
                    className={`px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-colors ${
                      selectMode
                        ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-white/10'
                    }`}
                  >
                    <CheckSquare className="w-3 h-3" />
                    <span className="hidden sm:inline">
                      {lang === 'uz' ? 'Tanlash' : 'Select'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Multi-select action bar */}
            {selectMode && (
              <div className="px-4 py-2 bg-emerald-500/10 border-b border-emerald-400/25 flex items-center justify-between text-xs">
                <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                  {selectedMsgIds.length} {lang === 'uz' ? 'xabar tanlandi' : 'selected'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={selectedMsgIds.length === 0}
                    onClick={() => void copySelected()}
                    className="px-2.5 py-1 rounded-lg bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)] font-medium disabled:opacity-40 flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" />
                    {lang === 'uz' ? 'Nusxalash' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectMode(false);
                      setSelectedMsgIds([]);
                    }}
                    className="px-2 py-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-white/10"
                  >
                    {lang === 'uz' ? 'Bekor' : 'Cancel'}
                  </button>
                </div>
              </div>
            )}

            {/* Messages scroll area */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
              {activeMessages.length === 0 && !generating ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-8 px-2 space-y-5">
                  <div className="w-14 h-14 rounded-3xl bg-gradient-to-br from-[#10B981]/20 to-[#064E3B]/30 border border-emerald-400/30 flex items-center justify-center text-[var(--lg-accent-text)]">
                    <Sparkles className="w-7 h-7" />
                  </div>
                  <div className="space-y-1.5 max-w-md">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      {lang === 'uz' ? 'Qanday yordam bera olaman?' : 'How can I help today?'}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {lang === 'uz'
                        ? 'Oʻzbek yoki ingliz tilida tabiiy yozing. Vazifa, eslatma, oʻqish, qazo yoki haftalik natijalar boʻyicha yordam beraman.'
                        : 'Write naturally in Uzbek or English. I can assist with planning, tasks, reminders, learning, and weekly progress.'}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full max-w-lg">
                    {prompts.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => void executePrompt(p)}
                        className="text-left p-3 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white/60 dark:bg-white/[0.03] hover:border-emerald-400/50 hover:bg-emerald-500/[0.06] text-xs text-slate-700 dark:text-slate-200 transition-colors"
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                activeMessages.map((msg, idx) => {
                  const isUser = msg.role === 'user';
                  const isSelected = selectedMsgIds.includes(msg.id);
                  const isLastAssistant = idx === lastAssistantIdx && !isUser;
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      {selectMode && (
                        <button
                          type="button"
                          onClick={() => toggleSelectMsg(msg.id)}
                          aria-label={isSelected ? (lang === 'uz' ? 'Tanlovni bekor qilish' : 'Deselect message') : (lang === 'uz' ? 'Xabarni tanlash' : 'Select message')}
                          aria-pressed={isSelected}
                          className={`mt-2 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                            isSelected
                              ? 'bg-[var(--lg-accent)] border-[var(--lg-accent)] text-[var(--lg-accent-contrast)]'
                              : 'border-slate-300 dark:border-white/25'
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3" />}
                        </button>
                      )}

                      <div
                        className={`max-w-[90%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-sm ${
                          isUser
                            ? 'bg-[var(--lg-accent)] text-[var(--lg-accent-contrast)] rounded-br-md shadow-sm'
                            : msg.source === 'error'
                            ? 'bg-rose-500/10 border border-rose-500/35 text-rose-900 dark:text-rose-200 rounded-bl-md'
                            : 'bg-slate-100/90 dark:bg-white/[0.05] border border-slate-200/70 dark:border-white/[0.08] text-slate-900 dark:text-slate-100 rounded-bl-md'
                        }`}
                      >
                        {isUser ? (
                          <div className="space-y-2">
                            <p className="whitespace-pre-wrap break-words leading-relaxed">
                              {msg.text}
                            </p>
                            {msg.attachments && msg.attachments.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {msg.attachments.map((att) => (
                                  <span
                                    key={att.id}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/15 text-[11px]"
                                  >
                                    <Paperclip className="w-3 h-3" />
                                    {att.name}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : (
                          <>
                            <MarkdownMessage text={msg.text} />

                            {msg.toolProposal && activeConversation && (
                              <ToolProposalCard
                                proposal={msg.toolProposal}
                                lang={lang}
                                onConfirm={() => handleConfirmProposal(activeConversation.id, msg.id)}
                                onCancel={() => handleCancelProposal(activeConversation.id, msg.id)}
                              />
                            )}

                            <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-white/[0.07] flex items-center justify-between gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                              <span className="truncate">
                                {msg.source === 'gemini'
                                  ? `${msg.model || 'gemini-helium'}${msg.latencyMs ? ` · ${(msg.latencyMs / 1000).toFixed(1)}s` : ''}`
                                  : msg.source === 'local'
                                  ? lang === 'uz'
                                    ? msg.intentKind === 'retrieve'
                                      ? 'Ilova maʼlumotidan'
                                      : msg.intentKind === 'propose'
                                      ? 'Amal taklifi'
                                      : 'Mahalliy javob'
                                    : 'Local'
                                  : msg.errorCode || 'ERROR'}
                              </span>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => void copyText(msg.id, msg.text)}
                                  title={lang === 'uz' ? 'Nusxalash' : 'Copy'}
                                  className="p-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors"
                                >
                                  {copiedId === msg.id ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                {voice.ttsSupported && msg.source !== 'error' && (
                                  <button
                                    type="button"
                                    onClick={() => voice.speakText(msg.id, msg.text)}
                                    title={lang === 'uz' ? 'Ovozli oʻqish' : 'Read aloud'}
                                    className="p-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors"
                                  >
                                    {voice.speakingId === msg.id ? (
                                      <VolumeX className="w-3.5 h-3.5 text-[var(--lg-accent-text)]" />
                                    ) : (
                                      <Volume2 className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                                {isLastAssistant && (msg.source === 'gemini' || msg.retryable) && (
                                  <button
                                    type="button"
                                    onClick={handleRegenerate}
                                    disabled={generating}
                                    title={lang === 'uz' ? 'Qayta yaratish' : 'Regenerate'}
                                    className="p-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {/* Live Streaming Bubble */}
              {generating && (
                <div className="flex justify-start">
                  <div className="max-w-[90%] sm:max-w-[82%] rounded-2xl rounded-bl-md px-4 py-3 bg-slate-100/90 dark:bg-white/[0.05] border border-emerald-400/35 text-sm">
                    {streamingText ? (
                      <MarkdownMessage text={streamingText} streaming />
                    ) : (
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-300">
                        <span className="inline-flex gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse [animation-delay:150ms]" />
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse [animation-delay:300ms]" />
                        </span>
                        {lang === 'uz' ? 'Gemini javob tayyorlamoqda…' : 'Gemini is thinking…'}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            <div className="p-3 border-t border-slate-200/70 dark:border-white/[0.08] bg-slate-50/70 dark:bg-black/25 space-y-2">
              {voice.voiceError && (
                <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-800 dark:text-amber-200 text-[11px]">
                  <span>{voice.voiceError}</span>
                  <button type="button" onClick={voice.clearVoiceError} aria-label={lang === 'uz' ? 'Ovoz xatosini yopish' : 'Dismiss voice error'}>
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {attachError && (
                <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-200 text-[11px]">
                  <span>{attachError}</span>
                  <button type="button" onClick={() => setAttachError(null)} aria-label={lang === 'uz' ? 'Biriktirma xatosini yopish' : 'Dismiss attachment error'}>
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {attachments.map((att) => (
                    <span
                      key={att.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 text-[11px]"
                    >
                      <Paperclip className="w-3 h-3" />
                      <span className="truncate max-w-[160px]">{att.name}</span>
                      <button
                        type="button"
                        onClick={() => setAttachments((prev) => prev.filter((x) => x.id !== att.id))}
                        aria-label={lang === 'uz' ? `${att.name} biriktirmasini olib tashlash` : `Remove attachment ${att.name}`}
                        className="hover:text-rose-500"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-end gap-2">
                <button
                  type="button"
                  onClick={() => setAttachSheetOpen(true)}
                  title={lang === 'uz' ? 'Fayl, yozuv yoki kitob biriktirish' : 'Attach file, note, or book'}
                  className="p-2.5 rounded-xl bg-white dark:bg-white/10 border border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/15 shrink-0"
                >
                  <Paperclip className="w-4 h-4" />
                </button>

                {voice.sttSupported && (
                  <button
                    type="button"
                    onClick={() => {
                      if (voice.listening) {
                        voice.stopListening();
                      } else {
                        voice.startListening((transcript, isFinal) => {
                          if (isFinal) {
                            setQuestion((prev) => (prev ? `${prev} ${transcript}` : transcript));
                          }
                        });
                      }
                    }}
                    title={lang === 'uz' ? `Ovozli kiritish (${ai.voiceLang})` : `Voice input (${ai.voiceLang})`}
                    className={`p-2.5 rounded-xl border shrink-0 transition-colors ${
                      voice.listening
                        ? 'bg-rose-600 border-rose-500 text-white animate-pulse'
                        : 'bg-white dark:bg-white/10 border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/15'
                    }`}
                  >
                    {voice.listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                )}

                <textarea
                  ref={textareaRef}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void executePrompt(question);
                    }
                  }}
                  rows={1}
                  placeholder={
                    lang === 'uz'
                      ? 'Xabar yozing… (Enter — yuborish)'
                      : 'Message MY LIFE AI… (Enter to send)'
                  }
                  className="flex-1 min-w-0 max-h-32 py-2.5 px-3.5 rounded-2xl bg-white dark:bg-white/[0.06] border border-slate-200/90 dark:border-white/10 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 resize-none focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />

                {generating ? (
                  <button
                    type="button"
                    onClick={stopGeneration}
                    title={lang === 'uz' ? 'Toʻxtatish' : 'Stop generation'}
                    className="p-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white shrink-0 shadow-sm transition-colors"
                  >
                    <Square className="w-4 h-4 fill-current" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!question.trim() && attachments.length === 0}
                    onClick={() => void executePrompt(question)}
                    title={lang === 'uz' ? 'Yuborish' : 'Send'}
                    className="p-2.5 rounded-xl glass-btn-primary disabled:opacity-40 shrink-0 shadow-sm transition-colors"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: MEMORY */}
      {tab === 'memory' && (
        <MemoryManager
          memories={ai.memories}
          lang={lang}
          onAdd={handleAddMemory}
          onUpdate={handleUpdateMemory}
          onDelete={handleDeleteMemory}
          onClearAll={handleClearMemories}
        />
      )}

      {/* TAB: SETTINGS (Privacy + Quota + Preferences) */}
      {tab === 'settings' && (
        <div className="space-y-4">
          <Card className="p-4 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'uz' ? 'Gemini AI holati va sozlamalari' : 'Gemini AI Status & Preferences'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'uz'
                    ? 'Yagona tashqi provayder: Google Gemini (kalit faqat serverda saqlanadi).'
                    : 'Sole external provider: Google Gemini (API key stays strictly server-side).'}
                </p>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={ai.enabled}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      geminiAI: {...prev.geminiAI, enabled: e.target.checked},
                    }))
                  }
                  className="rounded border-slate-300 text-emerald-600"
                />
                {ai.enabled ? (lang === 'uz' ? 'Faol' : 'On') : lang === 'uz' ? 'Pauza' : 'Paused'}
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.07] text-xs cursor-pointer">
                <div>
                  <div className="font-medium text-slate-900 dark:text-slate-100">
                    {lang === 'uz' ? 'Jonli oqim (Streaming)' : 'Live Streaming (SSE)'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'uz' ? 'Javobni yozilayotgan zahoti koʻrsatish' : 'Show tokens as they arrive'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={ai.streamEnabled}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      geminiAI: {...prev.geminiAI, streamEnabled: e.target.checked},
                    }))
                  }
                  className="rounded border-slate-300 text-emerald-600"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.07] text-xs cursor-pointer">
                <div>
                  <div className="font-medium text-slate-900 dark:text-slate-100">
                    {lang === 'uz' ? 'Tezkor rejim (Fast mode)' : 'Fast Mode (minimal thinking)'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'uz' ? 'Kutish vaqtini kamaytiradi' : 'Lower latency on gemini-helium'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={ai.fastMode}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      geminiAI: {...prev.geminiAI, fastMode: e.target.checked},
                    }))
                  }
                  className="rounded border-slate-300 text-emerald-600"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>
                  {lang === 'uz' ? 'Javob uslubi' : 'Response style'}
                </label>
                <select
                  value={ai.responseStyle}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      geminiAI: {
                        ...prev.geminiAI,
                        responseStyle: e.target.value as AppDataState['geminiAI']['responseStyle'],
                      },
                    }))
                  }
                  className={inputCls}
                >
                  <option value="concise">{lang === 'uz' ? 'Qisqa' : 'Concise'}</option>
                  <option value="balanced">{lang === 'uz' ? 'Muvozanatli' : 'Balanced'}</option>
                  <option value="detailed">{lang === 'uz' ? 'Batafsil' : 'Detailed'}</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>
                  {lang === 'uz' ? 'Ovoz tili (STT / TTS)' : 'Voice language'}
                </label>
                <select
                  value={ai.voiceLang}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      geminiAI: {
                        ...prev.geminiAI,
                        voiceLang: e.target.value as AppDataState['geminiAI']['voiceLang'],
                      },
                    }))
                  }
                  className={inputCls}
                >
                  <option value="uz-UZ">Oʻzbekcha (uz-UZ)</option>
                  <option value="en-US">English (en-US)</option>
                  <option value="ar-SA">العربية (ar-SA)</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>
                  {lang === 'uz' ? 'Kunlik shaxsiy limit' : 'Daily personal limit'}
                </label>
                <input
                  type="number"
                  min={5}
                  max={200}
                  value={ai.dailyLimit}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      geminiAI: {
                        ...prev.geminiAI,
                        dailyLimit: Math.max(5, Math.min(200, Number(e.target.value) || 40)),
                      },
                    }))
                  }
                  className={inputCls}
                />
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 pt-1 text-xs cursor-pointer">
              <span className="text-slate-700 dark:text-slate-300">
                {lang === 'uz'
                  ? 'Yangi javoblarni avtomatik ovozda oʻqib berish (brauzer qoʻllab-quvvatlasa)'
                  : 'Automatically read new replies aloud (if supported by browser)'}
              </span>
              <input
                type="checkbox"
                checked={ai.autoSpeak}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    geminiAI: {...prev.geminiAI, autoSpeak: e.target.checked},
                  }))
                }
                className="rounded border-slate-300 text-emerald-600"
              />
            </label>
          </Card>

          {/* Quota card */}
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Gauge className="w-4 h-4 text-[var(--lg-accent-text)]" />
                {lang === 'uz' ? 'Bugungi foydalanish' : "Today's Usage"}
              </h3>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {usedTodayLocal} / {ai.dailyLimit}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  quotaPct >= 90 ? 'bg-rose-500' : quotaPct >= 70 ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
                style={{width: `${quotaPct}%`}}
              />
            </div>
            {status && (
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  {lang === 'uz' ? 'Model:' : 'Model:'} <strong className="text-slate-700 dark:text-slate-200">{status.model}</strong>
                </span>
                <span>
                  {lang === 'uz' ? 'Soʻnggi daqiqa:' : 'Last min:'} {status.limits.usedLastMinute}/{status.limits.maxPerMinute}
                </span>
                <span>
                  {lang === 'uz' ? 'Server bugun:' : 'Server today:'} {status.limits.usedToday}/{status.limits.dailySoftLimit}
                </span>
              </div>
            )}
          </Card>

          {/* Privacy Permissions */}
          <Card className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[var(--lg-accent-text)]" />
                  {lang === 'uz' ? 'Modul maʼlumotlariga ruxsatlar' : 'Module Data Permissions'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {lang === 'uz'
                    ? 'Faqat siz yoqqan boʻlimlardan minimal qisqacha xulosa Geminiʼga yuboriladi. Parollar, PIN va Safe Mode hech qachon yuborilmaydi.'
                    : 'Only minimal summaries from enabled areas are sent to Gemini. Passwords, PINs, and Safe Mode are never sent.'}
                </p>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium shrink-0 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ai.contextSharing}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      geminiAI: {...prev.geminiAI, contextSharing: e.target.checked},
                    }))
                  }
                  className="rounded border-slate-300 text-emerald-600"
                />
                {lang === 'uz' ? 'Kontekst' : 'Context'}
              </label>
            </div>

            <div className={`grid grid-cols-1 sm:grid-cols-2 gap-2 ${ai.contextSharing ? '' : 'opacity-50 pointer-events-none'}`}>
              {CONTEXT_AREAS.map((area) => {
                const checked = Boolean(ai.approvedContextAreas[area.key]);
                return (
                  <label
                    key={area.key}
                    className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.07] text-xs cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span className="text-slate-800 dark:text-slate-200 truncate">
                        {lang === 'uz' ? area.uz : area.en}
                      </span>
                      {area.sensitive && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0">
                          {lang === 'uz' ? 'Maxfiy' : 'Private'}
                        </span>
                      )}
                    </span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        onUpdate((prev) => ({
                          ...prev,
                          geminiAI: {
                            ...prev.geminiAI,
                            approvedContextAreas: {
                              ...prev.geminiAI.approvedContextAreas,
                              [area.key]: e.target.checked,
                            },
                          },
                        }))
                      }
                      className="rounded border-slate-300 text-emerald-600 shrink-0"
                    />
                  </label>
                );
              })}
            </div>
          </Card>

          {/* Danger Zone: Clear all chat history */}
          <Card className="p-4 flex flex-wrap items-center justify-between gap-3 border-rose-500/25">
            <div>
              <h3 className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                {lang === 'uz' ? 'Barcha suhbatlar tarixini tozalash' : 'Clear all conversation history'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {lang === 'uz'
                  ? `Hozir ${ai.conversations.length} ta suhbat saqlangan. Bu amal qaytarilmaydi.`
                  : `${ai.conversations.length} conversations stored locally. This cannot be undone.`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setClearAllChatsConfirm(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {lang === 'uz' ? 'Hammasini oʻchirish' : 'Clear all'}
            </button>
          </Card>

          {/* Voice capability summary */}
          <Card className="p-3.5 flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
            <CheckCircle2 className={`w-4 h-4 shrink-0 ${voice.sttSupported ? 'text-emerald-500' : 'text-slate-400'}`} />
            <span>
              {lang === 'uz'
                ? `Brauzer ovoz imkoniyatlari — Mikrofon (STT): ${voice.sttSupported ? 'Mavjud' : 'Qoʻllab-quvvatlanmaydi'} · Oʻqib berish (TTS): ${voice.ttsSupported ? 'Mavjud' : 'Qoʻllab-quvvatlanmaydi'}.`
                : `Browser voice capabilities — Mic (STT): ${voice.sttSupported ? 'Available' : 'Unsupported'} · Speech (TTS): ${voice.ttsSupported ? 'Available' : 'Unsupported'}.`}
            </span>
          </Card>
        </div>
      )}

      {/* Mobile History Drawer */}
      <Sheet
        open={mobileHistoryOpen}
        title={lang === 'uz' ? 'Suhbatlar tarixi' : 'Chat History'}
        onClose={() => setMobileHistoryOpen(false)}
      >
        <div className="h-[65dvh] flex flex-col">
          <ChatHistoryPanel
            conversations={ai.conversations}
            activeConversationId={activeConversation?.id ?? null}
            lang={lang}
            onNewChat={() => handleNewChat()}
            onSelect={handleSelectConversation}
            onRename={handleRenameConversation}
            onToggleArchive={handleToggleArchive}
            onDelete={handleDeleteConversation}
          />
        </div>
      </Sheet>

      {/* Attachments Sheet */}
      <Sheet
        open={attachSheetOpen}
        title={lang === 'uz' ? 'Kontekst biriktirish' : 'Attach context'}
        onClose={() => setAttachSheetOpen(false)}
      >
        <div className="space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.csv,.json,text/plain"
            onChange={handleAttachFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => {
              fileInputRef.current?.click();
              setAttachSheetOpen(false);
            }}
            className={`${primaryBtnCls} w-full flex items-center justify-center gap-2`}
          >
            <FileText className="w-4 h-4" />
            {lang === 'uz' ? 'Matn fayl yuklash (.txt / .md / .csv / .json)' : 'Upload text file (.txt / .md / .csv / .json)'}
          </button>

          {state.brainNotes.length > 0 && (
            <div className="space-y-2">
              <div className={labelCls}>{lang === 'uz' ? 'Yozuvlardan (Notes)' : 'From Notes'}</div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {state.brainNotes.slice(0, 8).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => attachNoteRef(n.id)}
                    className="w-full text-left px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/10 text-xs flex items-center gap-2"
                  >
                    <FileText className="w-3.5 h-3.5 text-[var(--lg-accent-text)] shrink-0" />
                    <span className="truncate">{n.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {state.books.length > 0 && (
            <div className="space-y-2">
              <div className={labelCls}>{lang === 'uz' ? 'Kitoblardan' : 'From Books'}</div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {state.books.slice(0, 8).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => attachBookRef(b.id)}
                    className="w-full text-left px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-emerald-500/10 text-xs flex items-center gap-2"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[var(--lg-accent-text)] shrink-0" />
                    <span className="truncate">
                      {b.title} ({b.pagesRead}/{b.totalPages})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setAttachSheetOpen(false)}
            className={`${secondaryBtnCls} w-full`}
          >
            {lang === 'uz' ? 'Yopish' : 'Close'}
          </button>
        </div>
      </Sheet>

      <ConfirmDialog
        open={clearAllChatsConfirm}
        title={lang === 'uz' ? 'Barcha suhbatlarni oʻchirish?' : 'Clear all conversations?'}
        description={
          lang === 'uz'
            ? `${ai.conversations.length} ta suhbat va ularning barcha xabarlari butunlay oʻchiriladi.`
            : `All ${ai.conversations.length} conversations and their messages will be permanently deleted.`
        }
        confirmLabel={lang === 'uz' ? 'Hammasini oʻchirish' : 'Clear all'}
        cancelLabel={lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
        destructive
        onCancel={() => setClearAllChatsConfirm(false)}
        onConfirm={handleClearAllChats}
      />
    </div>
  );
};
