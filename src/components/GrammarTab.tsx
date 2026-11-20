import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  CheckCircle2,
  Copy,
  Pencil,
  RotateCcw,
  X,
} from 'lucide-react';
import { checkGrammar } from '../services/api';
import type { GrammarIssue, SnippetTag } from '../types';

interface GrammarTabProps {
  text: string;
  onTextChange: (value: string) => void;
  onSaveSnippet: (text: string, tag: SnippetTag, language?: string) => void;
}

interface TextSegment {
  text: string;
  issue?: GrammarIssue;
  issueIndex?: number;
}

function buildHighlightedSegments(text: string, issues: GrammarIssue[]): TextSegment[] {
  if (!text || issues.length === 0) {
    return [{ text }];
  }

  interface MatchSpan {
    start: number;
    end: number;
    issue: GrammarIssue;
    issueIndex: number;
  }

  const spans: MatchSpan[] = [];

  issues.forEach((issue, idx) => {
    if (!issue.original) return;
    let searchFrom = 0;
    while (searchFrom < text.length) {
      const found = text.indexOf(issue.original, searchFrom);
      if (found === -1) break;
      const end = found + issue.original.length;
      const overlaps = spans.some((s) => found < s.end && end > s.start);
      if (!overlaps) {
        spans.push({ start: found, end, issue, issueIndex: idx });
        break;
      }
      searchFrom = found + 1;
    }
  });

  spans.sort((a, b) => a.start - b.start);

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const span of spans) {
    if (span.start > cursor) {
      segments.push({ text: text.slice(cursor, span.start) });
    }
    segments.push({
      text: text.slice(span.start, span.end),
      issue: span.issue,
      issueIndex: span.issueIndex,
    });
    cursor = span.end;
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor) });
  }

  return segments;
}

export default function GrammarTab({
  text,
  onTextChange,
  onSaveSnippet,
}: GrammarTabProps) {
  const [detectedLanguage, setDetectedLanguage] = useState('English');
  const [correctedText, setCorrectedText] = useState(text);
  const [issues, setIssues] = useState<GrammarIssue[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [activeIssueIndex, setActiveIssueIndex] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [retryCounter, setRetryCounter] = useState(0);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const skipNextFetchForTextRef = useRef<string | null>(null);

  useEffect(() => {
    const trimmed = text.trim();
    if (!trimmed) {
      abortRef.current?.abort();
      setIssues([]);
      setCorrectedText('');
      setError(null);
      setIsLoading(false);
      return;
    }

    if (skipNextFetchForTextRef.current === text) {
      skipNextFetchForTextRef.current = null;
      return;
    }

    const timer = window.setTimeout(() => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setError(null);

      checkGrammar(trimmed, controller.signal)
        .then((res) => {
          if (controller.signal.aborted) return;
          setDetectedLanguage(res.detectedLanguage || 'English');
          setCorrectedText(res.correctedText || text);
          setIssues(res.issues || []);
          setActiveIssueIndex(null);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          const message =
            err instanceof Error ? err.message : 'Grammar check failed. Please try again.';
          setError(message);
          setIsLoading(false);
        });
    }, 480);

    return () => {
      window.clearTimeout(timer);
    };
  }, [text, retryCounter]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const segments = useMemo(
    () => buildHighlightedSegments(text, issues),
    [text, issues],
  );

  const enterEditMode = () => {
    setIsEditing(true);
    window.requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  const applySingleIssue = (issueIndex: number) => {
    const target = issues[issueIndex];
    if (!target) return;

    const updatedText = text.replace(target.original, target.replacement);
    const remainingIssues = issues.filter((_, idx) => idx !== issueIndex);

    skipNextFetchForTextRef.current = updatedText;
    onTextChange(updatedText);
    setIssues(remainingIssues);
    if (remainingIssues.length === 0) {
      setCorrectedText(updatedText);
    }
    setActiveIssueIndex(null);
  };

  const handleApplyAll = () => {
    const finalText = correctedText.trim() ? correctedText : text;
    skipNextFetchForTextRef.current = finalText;
    onTextChange(finalText);
    setIssues([]);
    setActiveIssueIndex(null);
    setIsEditing(false);
  };

  const handleCopyFixed = async () => {
    const targetText = correctedText.trim() || text.trim();
    if (!targetText) return;
    try {
      await navigator.clipboard.writeText(targetText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSaveFixed = () => {
    const targetText = correctedText.trim() || text.trim();
    if (!targetText) return;
    onSaveSnippet(targetText, 'Grammar', detectedLanguage);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  const showHighlightedOverlay = !isEditing && issues.length > 0 && text.trim().length > 0;

  return (
    <div className="flex flex-col gap-2.5">
      {/* Editable & Highlighted Source Card */}
      <div className="sonoma-glass-card rounded-[12px] p-2.5 flex flex-col focus-within:border-emerald-500/50 focus-within:ring-2 focus-within:ring-emerald-500/15 transition-all">
        <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-black/[0.05] text-[10px]">
          <span className="text-[#6B7280] font-medium">{detectedLanguage}</span>
          <div className="flex items-center gap-1">
            {showHighlightedOverlay && (
              <button
                type="button"
                onClick={enterEditMode}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] text-[#6B7280] hover:text-[#111827] hover:bg-white/70 transition-colors cursor-pointer"
                title="Edit text"
              >
                <Pencil className="w-2.5 h-2.5" />
                <span>Edit</span>
              </button>
            )}
            {text.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onTextChange('');
                  setIssues([]);
                  setCorrectedText('');
                  setIsEditing(true);
                }}
                className="text-[#9CA3AF] hover:text-[#4B5563] hover:bg-white/70 p-0.5 rounded-[4px] transition-colors cursor-pointer"
                title="Clear text"
                aria-label="Clear grammar text"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {showHighlightedOverlay ? (
          <div
            onClick={(e) => {
              if ((e.target as HTMLElement).dataset.issueMarker !== 'true') {
                enterEditMode();
              }
            }}
            className="min-h-[68px] max-h-[104px] overflow-y-auto sonoma-scroll text-[12.5px] leading-relaxed text-[#1F2937] whitespace-pre-wrap cursor-text select-text"
          >
            {segments.map((segment, idx) => {
              if (!segment.issue || segment.issueIndex === undefined) {
                return <span key={idx}>{segment.text}</span>;
              }
              const isSpelling = segment.issue.type === 'spelling';
              const isSelected = activeIssueIndex === segment.issueIndex;
              return (
                <button
                  key={idx}
                  type="button"
                  data-issue-marker="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveIssueIndex(
                      isSelected ? null : (segment.issueIndex ?? null),
                    );
                  }}
                  title={`${isSpelling ? 'Spelling' : 'Grammar'}: ${segment.issue.reason} — Click to highlight`}
                  className={`inline font-normal text-left transition-all cursor-pointer ${
                    isSpelling ? 'underline-spelling' : 'underline-grammar'
                  } ${isSelected ? 'ring-1 ring-emerald-500/60' : ''}`}
                >
                  {segment.text}
                </button>
              );
            })}
          </div>
        ) : (
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => onTextChange(e.target.value)}
            onFocus={() => setIsEditing(true)}
            onBlur={() => setIsEditing(false)}
            placeholder="Type or paste text to check spelling and grammar..."
            aria-label="Text to check for spelling and grammar"
            className="w-full h-[68px] bg-transparent text-[12.5px] leading-relaxed text-[#1F2937] placeholder:text-[#9CA3AF] focus:outline-none resize-none font-normal selection:bg-emerald-500/20 sonoma-scroll"
          />
        )}
      </div>

      {/* Suggestions Glass Card */}
      <div className="sonoma-output-card rounded-[12px] p-2.5 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-[10.5px] font-semibold text-[#6B7280] tracking-tight">
            Suggestions
            {!isLoading && issues.length > 0 && (
              <span className="ml-1 font-normal text-[#9CA3AF] tabular-nums">
                ({issues.length})
              </span>
            )}
          </span>
          {!isLoading && issues.length > 0 && (
            <span className="text-[10px] text-[#9CA3AF]">
              Click to apply
            </span>
          )}
        </div>

        {/* Suggestions Body */}
        {isLoading ? (
          <div className="flex flex-col gap-1.5 py-0.5" aria-live="polite" aria-label="Analyzing grammar">
            <div className="h-[34px] w-full rounded-[8px] sonoma-shimmer" />
            <div className="h-[34px] w-full rounded-[8px] sonoma-shimmer" />
          </div>
        ) : error ? (
          <div className="flex flex-col gap-1.5 py-1 text-[11.5px] text-red-700">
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
        ) : !text.trim() ? (
          <p className="text-[11.5px] text-[#9CA3AF] py-2">
            Enter text above to detect spelling and grammar issues.
          </p>
        ) : issues.length === 0 ? (
          <div className="flex items-center gap-2 py-2 px-1 text-[11.5px] text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>No spelling or grammar issues found.</span>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5 max-h-[148px] overflow-y-auto sonoma-scroll pr-0.5">
            {issues.map((issue, idx) => {
              const isSpelling = issue.type === 'spelling';
              const isHighlighted = activeIssueIndex === idx;
              return (
                <div
                  key={`${issue.original}-${issue.replacement}-${idx}`}
                  onClick={() => applySingleIssue(idx)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      applySingleIssue(idx);
                    }
                  }}
                  className={`group flex items-center justify-between gap-2 px-2 py-1.5 rounded-[8px] border transition-all cursor-pointer ${
                    isHighlighted
                      ? 'bg-white/95 border-emerald-400/70 shadow-[0_1px_3px_rgba(16,185,129,0.12)]'
                      : 'bg-white/55 hover:bg-white/90 border-white/80'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[11.5px] flex-wrap">
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isSpelling ? 'bg-red-500' : 'bg-amber-500'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="text-[#6B7280] line-through truncate max-w-[100px]">
                        {issue.original}
                      </span>
                      <span className="text-[#9CA3AF] text-[10px]" aria-hidden="true">
                        →
                      </span>
                      <span className="font-medium text-[#111827] truncate max-w-[115px]">
                        {issue.replacement}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#6B7280] pl-3 mt-0.5 truncate">
                      {isSpelling ? 'Spelling' : 'Grammar'} · {issue.reason}
                    </p>
                  </div>

                  <span className="shrink-0 px-2 py-0.5 text-[10.5px] font-medium text-emerald-700 bg-emerald-50/90 group-hover:bg-emerald-100 border border-emerald-200/80 rounded-[5px] transition-colors">
                    Apply
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom Action Row */}
        <div className="flex items-center justify-between pt-2 border-t border-black/[0.04]">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyFixed}
              disabled={!text.trim() || isLoading}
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
                  <span>Copy Fixed</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleSaveFixed}
              disabled={!text.trim() || isLoading}
              className="h-[25px] px-2 rounded-[6px] bg-white/80 hover:bg-white disabled:opacity-45 disabled:pointer-events-none text-[#374151] hover:text-[#111827] text-[11px] font-medium border border-black/[0.08] flex items-center gap-1 shadow-[0_1px_2px_rgba(0,0,0,0.04)] active:scale-95 transition-all cursor-pointer whitespace-nowrap"
              title="Save fixed text as Grammar snippet"
            >
              {saved ? (
                <>
                  <Check className="w-3 h-3 text-emerald-600" />
                  <span className="text-emerald-700">Saved</span>
                </>
              ) : (
                <BookmarkPlus className="w-3 h-3 text-[#6B7280]" />
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={handleApplyAll}
            disabled={issues.length === 0 || isLoading}
            className="h-[25px] px-2.5 rounded-[6px] bg-emerald-600 hover:bg-emerald-700 disabled:bg-black/[0.06] disabled:text-[#9CA3AF] disabled:pointer-events-none text-white text-[11px] font-medium shadow-[0_1px_2px_rgba(5,150,105,0.2)] active:scale-95 transition-all cursor-pointer whitespace-nowrap"
          >
            Apply All
          </button>
        </div>
      </div>
    </div>
  );
}
