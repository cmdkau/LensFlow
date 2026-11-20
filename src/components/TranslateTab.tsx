import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BookmarkPlus,
  Check,
  ChevronDown,
  Copy,
  RotateCcw,
  X,
} from 'lucide-react';
import { translateText } from '../services/api';
import {
  SOURCE_LANGUAGES,
  TARGET_LANGUAGES,
  type SnippetTag,
  type SourceLanguage,
  type TargetLanguage,
} from '../types';

interface TranslateTabProps {
  text: string;
  onTextChange: (value: string) => void;
  sourceLang: SourceLanguage;
  onSourceLangChange: (lang: SourceLanguage) => void;
  targetLang: TargetLanguage;
  onTargetLangChange: (lang: TargetLanguage) => void;
  onSaveSnippet: (text: string, tag: SnippetTag, language?: string) => void;
}

const VALID_TARGET_LANGS = new Set<string>(TARGET_LANGUAGES.map((l) => l.value));

export default function TranslateTab({
  text,
  onTextChange,
  sourceLang,
  onSourceLangChange,
  targetLang,
  onTargetLangChange,
  onSaveSnippet,
}: TranslateTabProps) {
  const [translatedText, setTranslatedText] = useState('');
  const [detectedLanguage, setDetectedLanguage] = useState('English');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [retryCounter, setRetryCounter] = useState(0);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const trimmed = text.trim();
    if (!trimmed) {
      abortRef.current?.abort();
      setTranslatedText('');
      setError(null);
      setIsLoading(false);
      setDetectedLanguage(sourceLang === 'Auto-Detect' ? 'Auto-Detect' : sourceLang);
      return;
    }

    const timer = window.setTimeout(() => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setError(null);

      translateText(
        {
          text: trimmed,
          sourceLang,
          targetLang,
        },
        controller.signal,
      )
        .then((res) => {
          if (controller.signal.aborted) return;
          setTranslatedText(res.translatedText);
          setDetectedLanguage(
            sourceLang === 'Auto-Detect'
              ? res.detectedLanguage || 'Detected'
              : sourceLang,
          );
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          const message =
            err instanceof Error ? err.message : 'Translation failed. Please try again.';
          setError(message);
          setIsLoading(false);
        });
    }, 380);

    return () => {
      window.clearTimeout(timer);
    };
  }, [text, sourceLang, targetLang, retryCounter]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleSwap = () => {
    const nextSource: SourceLanguage = targetLang;
    let nextTarget: TargetLanguage = 'English';

    if (sourceLang !== 'Auto-Detect' && VALID_TARGET_LANGS.has(sourceLang)) {
      nextTarget = sourceLang as TargetLanguage;
    } else if (VALID_TARGET_LANGS.has(detectedLanguage)) {
      nextTarget = detectedLanguage as TargetLanguage;
    }

    if (nextSource === nextTarget) {
      nextTarget = nextSource === 'English' ? 'Spanish' : 'English';
    }

    onSourceLangChange(nextSource);
    onTargetLangChange(nextTarget);

    if (translatedText.trim()) {
      onTextChange(translatedText);
    }
  };

  const handleCopy = async () => {
    if (!translatedText.trim()) return;
    try {
      await navigator.clipboard.writeText(translatedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const handleSave = () => {
    if (!translatedText.trim()) return;
    onSaveSnippet(translatedText, 'Translated', targetLang);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  const metaLanguageLabel =
    sourceLang === 'Auto-Detect'
      ? text.trim()
        ? `${detectedLanguage} · Auto`
        : 'Auto-Detect'
      : sourceLang;

  return (
    <div className="flex flex-col gap-2.5">
      {/* Source Text Glass Card */}
      <div className="sonoma-glass-card rounded-[12px] p-2.5 flex flex-col focus-within:border-emerald-500/50 focus-within:ring-2 focus-within:ring-emerald-500/15 transition-all">
        <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-black/[0.05] text-[10px]">
          <span className="text-[#6B7280] font-medium truncate">
            {metaLanguageLabel}
          </span>
          {text.length > 0 && (
            <button
              type="button"
              onClick={() => onTextChange('')}
              className="text-[#9CA3AF] hover:text-[#4B5563] hover:bg-white/70 p-0.5 rounded-[4px] transition-colors cursor-pointer"
              title="Clear text"
              aria-label="Clear source text"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
        <textarea
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          placeholder="Type, paste text, or drop an image..."
          aria-label="Source text to translate"
          className="w-full h-[68px] bg-transparent text-[12.5px] leading-relaxed text-[#1F2937] placeholder:text-[#9CA3AF] focus:outline-none resize-none font-normal selection:bg-emerald-500/20 sonoma-scroll"
        />
      </div>

      {/* Language Selector Row */}
      <div className="flex items-center gap-1.5">
        <div className="relative flex-1 min-w-0">
          <select
            value={sourceLang}
            onChange={(e) => onSourceLangChange(e.target.value as SourceLanguage)}
            aria-label="Source language"
            className="w-full h-[28px] pl-2.5 pr-6 appearance-none bg-white/65 hover:bg-white/85 border border-white/80 rounded-[8px] text-[11px] font-medium text-[#1F2937] shadow-[0_1px_2px_rgba(0,0,0,0.04)] focus:outline-none focus:border-emerald-500/50 transition-all cursor-pointer truncate"
          >
            {SOURCE_LANGUAGES.map((lang) => (
              <option key={lang.value} value={lang.value}>
                {lang.label}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3 h-3 text-[#9CA3AF] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
        </div>

        <button
          type="button"
          onClick={handleSwap}
          className="w-[28px] h-[28px] shrink-0 bg-white/65 hover:bg-white/95 border border-white/80 rounded-[8px] flex items-center justify-center text-[#6B7280] hover:text-[#111827] shadow-[0_1px_2px_rgba(0,0,0,0.04)] active:scale-95 transition-all cursor-pointer"
          title="Swap languages"
          aria-label="Swap source and target languages"
        >
          <ArrowLeftRight className="w-3 h-3" />
        </button>

        <div className="relative flex-1 min-w-0">
          <select
            value={targetLang}
            onChange={(e) => onTargetLangChange(e.target.value as TargetLanguage)}
            aria-label="Target language"
            className="w-full h-[28px] pl-2.5 pr-6 appearance-none bg-white/65 hover:bg-white/85 border border-white/80 rounded-[8px] text-[11px] font-medium text-[#1F2937] shadow-[0_1px_2px_rgba(0,0,0,0.04)] focus:outline-none focus:border-emerald-500/50 transition-all cursor-pointer truncate"
          >
            {TARGET_LANGUAGES.map((lang) => (
              <option key={lang.value} value={lang.value}>
                {lang.label}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3 h-3 text-[#9CA3AF] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
        </div>
      </div>

      {/* Output Glass Card */}
      <div className="sonoma-output-card rounded-[12px] p-3 flex flex-col justify-between min-h-[112px]">
        <div className="pr-0.5 mb-2.5 max-h-[116px] overflow-y-auto sonoma-scroll">
          {isLoading ? (
            <div className="flex flex-col gap-2 py-0.5" aria-live="polite" aria-label="Translating">
              <div className="h-3.5 w-11/12 rounded-[5px] sonoma-shimmer" />
              <div className="h-3.5 w-4/5 rounded-[5px] sonoma-shimmer" />
              <div className="h-3.5 w-3/5 rounded-[5px] sonoma-shimmer" />
            </div>
          ) : error ? (
            <div className="flex flex-col gap-1.5 text-[11.5px] text-red-700">
              <p className="leading-snug">{error}</p>
              <button
                type="button"
                onClick={() => setRetryCounter((c) => c + 1)}
                className="self-start inline-flex items-center gap-1 text-[11px] font-medium text-red-700 hover:text-red-900 underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Retry</span>
              </button>
            </div>
          ) : translatedText ? (
            <p className="text-[12.5px] leading-relaxed text-[#111827] font-normal whitespace-pre-wrap select-text selection:bg-emerald-500/20">
              {translatedText}
            </p>
          ) : (
            <p className="text-[12px] text-[#9CA3AF] leading-relaxed">
              Translation will appear here automatically.
            </p>
          )}
        </div>

        {/* Bottom Action Row */}
        <div className="flex items-center justify-between pt-2 border-t border-black/[0.04]">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopy}
              disabled={!translatedText || isLoading}
              className="h-[25px] px-2.5 rounded-[6px] bg-white/80 hover:bg-white disabled:opacity-45 disabled:pointer-events-none text-[#374151] hover:text-[#111827] text-[11px] font-medium border border-black/[0.08] flex items-center gap-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] active:scale-95 transition-all cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-emerald-600" />
                  <span className="text-emerald-700">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3 text-[#6B7280]" />
                  <span>Copy</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={!translatedText || isLoading}
              className="h-[25px] px-2.5 rounded-[6px] bg-white/80 hover:bg-white disabled:opacity-45 disabled:pointer-events-none text-[#374151] hover:text-[#111827] text-[11px] font-medium border border-black/[0.08] flex items-center gap-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] active:scale-95 transition-all cursor-pointer whitespace-nowrap"
            >
              {saved ? (
                <>
                  <Check className="w-3 h-3 text-emerald-600" />
                  <span className="text-emerald-700">Saved!</span>
                </>
              ) : (
                <>
                  <BookmarkPlus className="w-3 h-3 text-[#6B7280]" />
                  <span>Save Snippet</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
