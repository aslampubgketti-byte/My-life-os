import React, {useEffect, useState} from 'react';
import {onAuthStateChanged} from 'firebase/auth';
import {Sparkles, WifiOff} from 'lucide-react';
import {GeminiStatusResponse} from '../lib/aiClient';
import {auth} from '../lib/firebase';

interface Props {
  status: GeminiStatusResponse | null;
  isOnline: boolean;
  enabled: boolean;
  usedToday: number;
  dailyLimit: number;
  lang: 'uz' | 'en';
}

type AIAuthBadgeState = 'guest' | 'unverified' | 'verified';

export const GeminiStatusBadge: React.FC<Props> = ({
  status,
  isOnline,
  enabled,
  usedToday,
  dailyLimit,
  lang,
}) => {
  const [authState, setAuthState] = useState<AIAuthBadgeState>(() => {
    const user = auth.currentUser;
    if (!user) return 'guest';
    return user.emailVerified ? 'verified' : 'unverified';
  });

  useEffect(() => {
    return onAuthStateChanged(auth, (user) => {
      if (!user) setAuthState('guest');
      else if (!user.emailVerified) setAuthState('unverified');
      else setAuthState('verified');
    });
  }, []);

  let dotCls = 'bg-slate-400';
  let label = lang === 'uz' ? 'Tekshirilmoqda...' : 'Checking...';

  if (!isOnline) {
    dotCls = 'bg-amber-500';
    label = lang === 'uz' ? 'Oflayn' : 'Offline';
  } else if (authState === 'guest') {
    dotCls = 'bg-amber-500';
    label = lang === 'uz' ? 'Kirish kerak' : 'Sign in required';
  } else if (authState === 'unverified') {
    dotCls = 'bg-amber-500';
    label = lang === 'uz' ? 'Email tasdiqlanmagan' : 'Verify email';
  } else if (!enabled) {
    dotCls = 'bg-slate-400';
    label = lang === 'uz' ? 'Pauza' : 'Paused';
  } else if (status) {
    if (status.configured) {
      dotCls = 'bg-emerald-500';
      label = lang === 'uz' ? 'Gemini ulangan' : 'Gemini connected';
    } else {
      dotCls = 'bg-amber-500';
      label = lang === 'uz' ? 'API kalit sozlanmagan' : 'API key missing';
    }
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <span className="min-h-[32px] px-3 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200/80 dark:border-white/[0.09] inline-flex items-center gap-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
        {isOnline ? <Sparkles className="w-3.5 h-3.5 text-[var(--lg-accent)]" /> : <WifiOff className="w-3.5 h-3.5 text-amber-600" />}
        <span className={`w-1.5 h-1.5 rounded-full ${dotCls}`} />
        <span>{label}</span>
      </span>
      <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
        {usedToday}/{dailyLimit} {lang === 'uz' ? 'bugun' : 'today'}
      </span>
    </div>
  );
};
