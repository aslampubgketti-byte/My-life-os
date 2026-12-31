import React, {useId, useRef, useState} from 'react';
import {Lock} from 'lucide-react';
import {verifyPin} from '../lib/crypto';
import {Language} from '../types';
import {inputCls, primaryBtnCls, useDialogA11y} from './ui';

interface Props {
  lang: Language;
  pinHash?: string;
  onUnlock: () => void;
}

const noop = () => {};

export const AppLockGate: React.FC<Props> = ({lang, pinHash, onUnlock}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const formRef = useRef<HTMLFormElement | null>(null);
  const titleId = useId();
  const descId = useId();
  const errorId = useId();

  // Security: disallow Escape dismissal so lock screen cannot be bypassed via keyboard.
  useDialogA11y({open: true, allowEscape: false, restoreFocus: false, onClose: noop, containerRef: formRef});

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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      className="fixed inset-0 z-[100] lg-canvas flex items-center justify-center p-6"
    >
      <form
        ref={formRef}
        tabIndex={-1}
        onSubmit={(e) => void submit(e)}
        className="w-full max-w-xs rounded-[28px] glass-elevated p-6 space-y-5 text-center animate-dialog-in"
      >
        <div className="w-12 h-12 rounded-2xl bg-[var(--lg-accent-soft)] border border-[var(--lg-accent-border)] text-[var(--lg-accent)] flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h1 id={titleId} className="text-lg font-bold tracking-tight text-[var(--lg-text)]">MY LIFE OS</h1>
          <p id={descId} className="text-xs text-[var(--lg-text-secondary)]">
            {lang === 'uz' ? 'Ilova qulflangan. PIN kodni kiriting.' : 'App is locked. Enter your PIN.'}
          </p>
        </div>
        <input
          type="password"
          inputMode="numeric"
          maxLength={8}
          aria-label={lang === 'uz' ? 'PIN kod' : 'PIN code'}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={`${inputCls} text-center tracking-[0.4em] text-lg tabular-nums`}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
          placeholder="••••"
          autoFocus
        />
        {error && (
          <p id={errorId} role="alert" className="text-xs text-[var(--lg-danger)]">
            {error}
          </p>
        )}
        <button type="submit" className={`${primaryBtnCls} w-full`}>
          {lang === 'uz' ? 'Ochish' : 'Unlock'}
        </button>
      </form>
    </div>
  );
};
