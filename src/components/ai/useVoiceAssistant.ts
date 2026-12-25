import {useCallback, useEffect, useRef, useState} from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#*_~>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function useVoiceAssistant(voiceLang: 'uz-UZ' | 'en-US' | 'ar-SA', uiLang: 'uz' | 'en') {
  const [sttSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [ttsSupported] = useState<boolean>(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined',
  );
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  const stopListening = useCallback(() => {
    const rec = recRef.current;
    if (rec) {
      try {
        rec.stop();
      } catch {
        // Ignore stop race
      }
      recRef.current = null;
    }
    setListening(false);
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancel race
      }
    }
    setSpeakingId(null);
  }, []);

  useEffect(() => {
    return () => {
      if (recRef.current) {
        try {
          recRef.current.abort();
        } catch {
          // Ignore unmount abort error
        }
        recRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore
        }
      }
    };
  }, []);

  const startListening = useCallback(
    (onTranscript: (text: string, isFinal: boolean) => void) => {
      setVoiceError(null);
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setVoiceError(
          uiLang === 'uz'
            ? 'Bu brauzerda ovozli kiritish (SpeechRecognition) qoʻllab-quvvatlanmaydi.'
            : 'Speech recognition is not supported in this browser.',
        );
        return;
      }

      stopSpeaking();
      if (recRef.current) {
        stopListening();
        return;
      }

      try {
        const rec = new Ctor();
        rec.lang = voiceLang;
        rec.continuous = false;
        rec.interimResults = true;
        rec.maxAlternatives = 1;

        rec.onresult = (event) => {
          let finalChunk = '';
          let interimChunk = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            const piece = res[0]?.transcript ?? '';
            if (res.isFinal) finalChunk += piece;
            else interimChunk += piece;
          }
          if (finalChunk.trim()) onTranscript(finalChunk.trim(), true);
          else if (interimChunk.trim()) onTranscript(interimChunk.trim(), false);
        };

        rec.onerror = (e) => {
          const code = e.error || 'unknown';
          if (code === 'not-allowed' || code === 'service-not-allowed') {
            setVoiceError(
              uiLang === 'uz'
                ? 'Mikrofon ruxsati rad etildi. Brauzer sozlamalaridan mikrofonga ruxsat bering.'
                : 'Microphone permission denied. Allow microphone access in browser settings.',
            );
          } else if (code === 'no-speech') {
            setVoiceError(
              uiLang === 'uz'
                ? 'Ovoz aniqlanmadi. Qaytadan gapirib koʻring.'
                : 'No speech detected. Please try again.',
            );
          } else if (code === 'network') {
            setVoiceError(
              uiLang === 'uz'
                ? 'Ovozni tanish uchun internet aloqasi kerak.'
                : 'Network connection required for speech recognition.',
            );
          } else if (code !== 'aborted') {
            setVoiceError(
              uiLang === 'uz'
                ? `Ovozli kiritish xatosi: ${code}`
                : `Voice input error: ${code}`,
            );
          }
          setListening(false);
          recRef.current = null;
        };

        rec.onend = () => {
          setListening(false);
          recRef.current = null;
        };

        recRef.current = rec;
        rec.start();
        setListening(true);
      } catch {
        setVoiceError(
          uiLang === 'uz'
            ? 'Mikrofonni ishga tushirib boʻlmadi.'
            : 'Could not start microphone.',
        );
        setListening(false);
        recRef.current = null;
      }
    },
    [stopListening, stopSpeaking, uiLang, voiceLang],
  );

  const speakText = useCallback(
    (messageId: string, rawText: string) => {
      setVoiceError(null);
      if (!ttsSupported) {
        setVoiceError(
          uiLang === 'uz'
            ? 'Bu brauzerda matnni ovozga oʻgirish (TTS) qoʻllab-quvvatlanmaydi.'
            : 'Text-to-speech is not supported in this browser.',
        );
        return;
      }

      if (speakingId === messageId) {
        stopSpeaking();
        return;
      }

      const cleaned = stripMarkdownForSpeech(rawText);
      if (!cleaned) return;

      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(cleaned.slice(0, 1200));
        utter.lang = voiceLang;
        utter.rate = 1;
        utter.onend = () => setSpeakingId(null);
        utter.onerror = () => {
          setSpeakingId(null);
          setVoiceError(
            uiLang === 'uz'
              ? 'Ovozli oʻqib berishda xatolik yuz berdi.'
              : 'Text-to-speech playback failed.',
          );
        };
        setSpeakingId(messageId);
        window.speechSynthesis.speak(utter);
      } catch {
        setSpeakingId(null);
        setVoiceError(
          uiLang === 'uz' ? 'TTS xizmati ishlamadi.' : 'TTS service unavailable.',
        );
      }
    },
    [speakingId, stopSpeaking, ttsSupported, uiLang, voiceLang],
  );

  const clearVoiceError = useCallback(() => setVoiceError(null), []);

  return {
    sttSupported,
    ttsSupported,
    listening,
    speakingId,
    voiceError,
    startListening,
    stopListening,
    speakText,
    stopSpeaking,
    clearVoiceError,
  };
}
