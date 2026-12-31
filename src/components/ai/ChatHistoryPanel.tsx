import {useMemo, useState} from 'react';
import {Archive, ArchiveRestore, Check, Edit3, MessageSquare, Plus, Search, Trash2, X} from 'lucide-react';
import {AiConversation} from '../../types';
import {ConfirmDialog} from '../ui';

interface ChatHistoryPanelProps {
  conversations: AiConversation[];
  activeConversationId: string | null;
  lang: 'uz' | 'en';
  onNewChat: () => void;
  onSelect: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onToggleArchive: (id: string) => void;
  onDelete: (id: string) => void;
}

function formatShortDate(iso: string, lang: 'uz' | 'en'): string {
  try {
    const d = new Date(iso);
    const now = new Date();
    const sameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    if (sameDay) {
      return d.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
    }
    return d.toLocaleDateString(lang === 'uz' ? 'uz-UZ' : 'en-US', {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export function ChatHistoryPanel({
  conversations,
  activeConversationId,
  lang,
  onNewChat,
  onSelect,
  onRename,
  onToggleArchive,
  onDelete,
}: ChatHistoryPanelProps) {
  const [query, setQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AiConversation | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...conversations]
      .filter((c) => c.archived === showArchived)
      .filter((c) => {
        if (!q) return true;
        if (c.title.toLowerCase().includes(q)) return true;
        return c.messages.some((m) => m.text.toLowerCase().includes(q));
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [conversations, query, showArchived]);

  const activeCount = conversations.filter((c) => !c.archived).length;
  const archivedCount = conversations.filter((c) => c.archived).length;

  const commitRename = () => {
    if (!renamingId) return;
    const cleaned = renameText.trim();
    if (cleaned) onRename(renamingId, cleaned.slice(0, 80));
    setRenamingId(null);
  };

  return (
    <div className="flex flex-col h-full min-h-0 space-y-3">
      <button
        type="button"
        onClick={onNewChat}
        className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white text-xs font-semibold shadow-sm transition-all"
      >
        <Plus className="w-4 h-4" />
        {lang === 'uz' ? 'Yangi suhbat' : 'New Chat'}
      </button>

      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={lang === 'uz' ? 'Suhbatlardan qidirish…' : 'Search chats…'}
          className="w-full pl-8 pr-7 py-2 rounded-xl bg-slate-100/90 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label={lang === 'uz' ? 'Qidiruvni tozalash' : 'Clear search'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="flex gap-1 p-1 rounded-xl bg-slate-100/80 dark:bg-white/5 border border-slate-200/60 dark:border-white/10">
        <button
          type="button"
          onClick={() => setShowArchived(false)}
          className={`flex-1 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
            !showArchived
              ? 'bg-white dark:bg-white/10 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {lang === 'uz' ? 'Faol' : 'Active'} ({activeCount})
        </button>
        <button
          type="button"
          onClick={() => setShowArchived(true)}
          className={`flex-1 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
            showArchived
              ? 'bg-white dark:bg-white/10 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {lang === 'uz' ? 'Arxiv' : 'Archived'} ({archivedCount})
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-0.5">
        {filtered.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 px-2">
            {query
              ? lang === 'uz'
                ? 'Hech qanday suhbat topilmadi.'
                : 'No matching chats.'
              : showArchived
              ? lang === 'uz'
                ? 'Arxivlangan suhbatlar yoʻq.'
                : 'No archived chats.'
              : lang === 'uz'
              ? 'Hali suhbatlar yoʻq. Yangi suhbat boshlang.'
              : 'No conversations yet. Start a new chat.'}
          </div>
        ) : (
          filtered.map((conv) => {
            const isActive = conv.id === activeConversationId;
            const lastMsg = conv.messages[conv.messages.length - 1];
            return (
              <div
                key={conv.id}
                className={`group rounded-xl border transition-colors p-2.5 ${
                  isActive
                    ? 'bg-emerald-500/12 border-emerald-400/40'
                    : 'bg-white/50 dark:bg-white/[0.03] border-slate-200/70 dark:border-white/[0.07] hover:bg-slate-100/80 dark:hover:bg-white/[0.07]'
                }`}
              >
                {renamingId === conv.id ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={renameText}
                      onChange={(e) => setRenameText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename();
                        if (e.key === 'Escape') setRenamingId(null);
                      }}
                      maxLength={80}
                      autoFocus
                      className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-white dark:bg-black/40 border border-emerald-400 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={commitRename}
                      aria-label={lang === 'uz' ? 'Nomni saqlash' : 'Save title'}
                      className="p-1 rounded-lg bg-emerald-600 text-white cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRenamingId(null)}
                      aria-label={lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onSelect(conv.id)}
                      className="w-full text-left flex items-start gap-2 min-w-0"
                    >
                      <MessageSquare
                        className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                          isActive ? 'text-[var(--lg-accent-text)]' : 'text-slate-400'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                            {conv.title}
                          </span>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {formatShortDate(conv.updatedAt, lang)}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {lastMsg
                            ? lastMsg.text.slice(0, 60)
                            : lang === 'uz'
                            ? 'Boʻsh suhbat'
                            : 'Empty chat'}
                        </p>
                      </div>
                    </button>
                    <div className="flex items-center justify-end gap-1 mt-1.5 pt-1.5 border-t border-slate-200/50 dark:border-white/[0.06]">
                      <span className="text-[10px] text-slate-400 mr-auto">
                        {conv.messages.length} {lang === 'uz' ? 'xabar' : 'msgs'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(conv.id);
                          setRenameText(conv.title);
                        }}
                        title={lang === 'uz' ? 'Nomini oʻzgartirish' : 'Rename'}
                        className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-white/60 dark:hover:bg-white/10"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleArchive(conv.id)}
                        title={
                          conv.archived
                            ? lang === 'uz'
                              ? 'Arxivdan chiqarish'
                              : 'Unarchive'
                            : lang === 'uz'
                            ? 'Arxivlash'
                            : 'Archive'
                        }
                        className="p-1 rounded-md text-slate-400 hover:text-[var(--lg-accent-text)] hover:bg-white/60 dark:hover:bg-white/10"
                      >
                        {conv.archived ? (
                          <ArchiveRestore className="w-3 h-3" />
                        ) : (
                          <Archive className="w-3 h-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(conv)}
                        title={lang === 'uz' ? 'Oʻchirish' : 'Delete'}
                        className="p-1 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={lang === 'uz' ? 'Suhbatni oʻchirish?' : 'Delete conversation?'}
        description={
          deleteTarget
            ? lang === 'uz'
              ? `“${deleteTarget.title}” va undagi ${deleteTarget.messages.length} ta xabar butunlay oʻchiriladi.`
              : `“${deleteTarget.title}” and its ${deleteTarget.messages.length} messages will be permanently deleted.`
            : ''
        }
        confirmLabel={lang === 'uz' ? 'Oʻchirish' : 'Delete'}
        cancelLabel={lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
