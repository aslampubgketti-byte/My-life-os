import React, {useRef, useState} from 'react';
import {Mic, Square} from 'lucide-react';
import {Language} from '../types';

interface Props {
  lang: Language;
  onResult: (text: string) => void;
  compact?: boolean;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: {error?: string}) => void) | null;
  onend: (() => void) | null;
}

export const VoiceInputButton: React.FC<Props> = ({lang, onResult, compact = false}) => {
  const [listening, setListening] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  const toggle = () => {
    setErrorMsg('');
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      setErrorMsg(
        lang === 'uz'
          ? 'Bu brauzerda ovozli kiritish qoʻllab-quvvatlanmaydi. Matn orqali kiriting.'
          : 'Speech recognition is unavailable in this browser. Please type manually.',
      );
      return;
    }

    try {
      const rec = new SR();
      rec.lang = lang === 'uz' ? 'uz-UZ' : 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (e: SpeechRecognitionEventLike) => {
        const transcript = e.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) onResult(transcript);
      };
      rec.onerror = (e) => {
        const code = e?.error || 'unknown';
        setErrorMsg(
          lang === 'uz'
            ? `Ovozni tanib boʻlmadi (${code}). Internet ulanishi va mikrofon ruxsatini tekshiring.`
            : `Voice recognition error (${code}). Check internet access and microphone permission.`,
        );
        setListening(false);
      };
      rec.onend = () => setListening(false);
      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setErrorMsg(
        lang === 'uz'
          ? 'Mikrofonni ishga tushirib boʻlmadi.'
          : 'Could not start microphone.',
      );
      setListening(false);
    }
  };

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={toggle}
        aria-label={listening ? 'Stop voice input' : 'Voice input'}
        className={`min-h-[40px] ${compact ? 'min-w-[40px] px-2.5' : 'px-3.5'} rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
          listening
            ? 'bg-red-600 border-red-600 text-white'
            : 'border-slate-200 dark:border-[#262C36] bg-white dark:bg-[#161B22] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5'
        }`}
      >
        {listening ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
        {!compact && (
          <span>
            {listening
              ? lang === 'uz'
                ? 'Tinglanmoqda...'
                : 'Listening...'
              : lang === 'uz'
              ? 'Ovozli kiritish'
              : 'Voice input'}
          </span>
        )}
      </button>
      {errorMsg && <p className="text-[11px] text-red-700 dark:text-red-400 max-w-xs">{errorMsg}</p>}
    </div>
  );
};
