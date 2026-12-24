import React, {useState} from 'react';
import {Lock} from 'lucide-react';
import {verifyPin} from '../lib/crypto';
import {Language} from '../types';
import {inputCls, primaryBtnCls} from './ui';

interface Props {
  lang: Language;
  pinHash?: string;
  onUnlock: () => void;
}

export const AppLockGate: React.FC<Props> = ({lang, pinHash, onUnlock}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const ok = await verifyPin(pin, pinHash);
    if (ok) {
      setPin('');
      onUnlock();
    } else {
      setError(lang === 'uz' ? 'PIN kod notoʻgʻri.' : 'Incorrect PIN code.');
      setPin('');
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-[#f6f7f8] dark:bg-[#0e1116] flex items-center justify-center p-6">
      <form
        onSubmit={(e) => void submit(e)}
        className="w-full max-w-xs rounded-3xl bg-white dark:bg-[#161B22] border border-slate-200 dark:border-[#262C36] p-6 shadow-xl space-y-5 text-center"
      >
        <div className="w-12 h-12 rounded-2xl bg-[#14532D]/10 dark:bg-emerald-500/15 text-[#14532D] dark:text-emerald-400 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">MY LIFE OS</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'uz' ? 'Ilova qulflangan. PIN kodni kiriting.' : 'App is locked. Enter your PIN.'}
          </p>
        </div>
        <input
          type="password"
          inputMode="numeric"
          maxLength={8}
          className={`${inputCls} text-center tracking-[0.4em] text-lg tabular-nums`}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
          placeholder="••••"
          autoFocus
        />
        {error && <p className="text-xs text-red-700 dark:text-red-400">{error}</p>}
        <button type="submit" className={`${primaryBtnCls} w-full`}>
          {lang === 'uz' ? 'Ochish' : 'Unlock'}
        </button>
      </form>
    </div>
  );
};
