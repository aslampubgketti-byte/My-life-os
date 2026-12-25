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
    <div className="fixed inset-0 z-[100] lg-canvas flex items-center justify-center p-6">
      <form
        onSubmit={(e) => void submit(e)}
        className="w-full max-w-xs rounded-[28px] glass-elevated p-6 space-y-5 text-center animate-dialog-in"
      >
        <div className="w-12 h-12 rounded-2xl bg-[var(--lg-accent-soft)] border border-[var(--lg-accent-border)] text-[var(--lg-accent)] flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h1 className="text-lg font-bold tracking-tight text-[var(--lg-text)]">MY LIFE OS</h1>
          <p className="text-xs text-[var(--lg-text-secondary)]">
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
        {error && <p className="text-xs text-[var(--lg-danger)]">{error}</p>}
        <button type="submit" className={`${primaryBtnCls} w-full`}>
          {lang === 'uz' ? 'Ochish' : 'Unlock'}
        </button>
      </form>
    </div>
  );
};
