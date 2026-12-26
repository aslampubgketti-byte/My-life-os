import {AlertTriangle, CheckCircle2, ShieldAlert, XCircle, Zap} from 'lucide-react';
import {AIToolActionProposal} from '../../types';

interface ToolProposalCardProps {
  proposal: AIToolActionProposal;
  lang: 'uz' | 'en';
  onConfirm: () => void;
  onCancel: () => void;
}

const ARG_LABELS_UZ: Record<string, string> = {
  title: 'Sarlavha',
  titleMatch: 'Qidiruv',
  date: 'Sana',
  time: 'Vaqt',
  repeat: 'Takrorlash',
  priority: 'Muhimlik',
  category: 'Toifa',
  prayer: 'Namoz',
  count: 'Soni',
  content: 'Mazmun',
  scheduleType: 'Jadval',
  weeklyTarget: 'Haftalik maqsad',
};

export function ToolProposalCard({proposal, lang, onConfirm, onCancel}: ToolProposalCardProps) {
  const isDestructive = proposal.tool === 'delete_task';
  const argEntries = Object.entries(proposal.args ?? {}).filter(
    ([k, v]) => v !== undefined && v !== null && String(v).trim() !== '' && k !== 'notes' && k !== 'message',
  );

  const statusStyles =
    proposal.status === 'executed'
      ? 'border-emerald-500/35 bg-emerald-500/10'
      : proposal.status === 'failed'
      ? 'border-rose-500/35 bg-rose-500/10'
      : proposal.status === 'cancelled'
      ? 'border-slate-500/30 bg-slate-500/10 opacity-75'
      : isDestructive
      ? 'border-amber-500/40 bg-amber-500/10'
      : 'border-emerald-400/35 bg-emerald-500/10';

  return (
    <div className={`mt-2.5 rounded-2xl border p-3.5 text-xs space-y-2.5 ${statusStyles}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {proposal.status === 'executed' ? (
            <CheckCircle2 className="w-4 h-4 text-[var(--lg-accent-text)] shrink-0" />
          ) : proposal.status === 'failed' ? (
            <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : proposal.status === 'cancelled' ? (
            <XCircle className="w-4 h-4 text-slate-400 shrink-0" />
          ) : isDestructive ? (
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          ) : (
            <Zap className="w-4 h-4 text-[var(--lg-accent-text)] shrink-0" />
          )}
          <div className="min-w-0">
            <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
              {proposal.label}
            </div>
            {proposal.summary && (
              <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 break-words">
                {proposal.summary}
              </div>
            )}
          </div>
        </div>
        <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-white/60 dark:bg-black/30 text-slate-700 dark:text-slate-300 shrink-0">
          {proposal.status === 'pending'
            ? lang === 'uz'
              ? 'Tasdiq kutilmoqda'
              : 'Pending'
            : proposal.status === 'executed'
            ? lang === 'uz'
              ? 'Bajarildi'
              : 'Executed'
            : proposal.status === 'failed'
            ? lang === 'uz'
              ? 'Xato'
              : 'Failed'
            : lang === 'uz'
            ? 'Bekor qilindi'
            : 'Cancelled'}
        </span>
      </div>

      {argEntries.length > 0 && proposal.status === 'pending' && (
        <div className="grid grid-cols-2 gap-x-3 gap-y-1 rounded-xl bg-white/50 dark:bg-black/25 p-2.5 text-[11px]">
          {argEntries.slice(0, 6).map(([key, value]) => (
            <div key={key} className="min-w-0">
              <span className="text-slate-500 dark:text-slate-400">
                {lang === 'uz' ? ARG_LABELS_UZ[key] ?? key : key}:{' '}
              </span>
              <span className="font-medium text-slate-800 dark:text-slate-200 break-words">
                {Array.isArray(value) ? value.join(', ') : String(value)}
              </span>
            </div>
          ))}
        </div>
      )}

      {isDestructive && proposal.status === 'pending' && (
        <div className="flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-300">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span>
            {lang === 'uz'
              ? 'Diqqat: bu amal maʼlumotni oʻchiradi.'
              : 'Caution: this action deletes existing data.'}
          </span>
        </div>
      )}

      {proposal.resultMessage && proposal.status !== 'pending' && (
        <div
          className={`text-[11px] leading-relaxed ${
            proposal.status === 'executed'
              ? 'text-emerald-700 dark:text-emerald-300'
              : proposal.status === 'failed'
              ? 'text-rose-700 dark:text-rose-300'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {proposal.resultMessage}
        </div>
      )}

      {proposal.status === 'pending' && (
        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={onConfirm}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold transition-colors ${
              isDestructive
                ? 'bg-amber-600 hover:bg-amber-500 text-white'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
          >
            {lang === 'uz' ? 'Tasdiqlash va bajarish' : 'Confirm & execute'}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 rounded-xl text-[11px] font-medium bg-white/70 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 transition-colors"
          >
            {lang === 'uz' ? 'Bekor qilish' : 'Cancel'}
          </button>
        </div>
      )}
    </div>
  );
}
