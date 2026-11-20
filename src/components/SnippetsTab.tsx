import { useMemo, useState } from 'react';
import { Check, Copy, Search, Trash2, X } from 'lucide-react';
import type { Snippet, SnippetTag } from '../types';
import { formatRelativeTime } from '../utils/snippetsStorage';

interface SnippetsTabProps {
  snippets: Snippet[];
  onDeleteSnippet: (id: string) => void;
}

const FILTER_OPTIONS: Array<'All' | SnippetTag> = [
  'All',
  'Translated',
  'OCR',
  'Grammar',
];

function getTagAccentClass(tag: SnippetTag): string {
  switch (tag) {
    case 'Translated':
      return 'text-emerald-700';
    case 'OCR':
      return 'text-sky-700';
    case 'Grammar':
      return 'text-amber-700';
  }
}

export default function SnippetsTab({
  snippets,
  onDeleteSnippet,
}: SnippetsTabProps) {
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'All' | SnippetTag>('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredSnippets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snippets.filter((item) => {
      if (activeFilter !== 'All' && item.tag !== activeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.text.toLowerCase().includes(q) ||
        item.tag.toLowerCase().includes(q) ||
        (item.language && item.language.toLowerCase().includes(q))
      );
    });
  }, [snippets, query, activeFilter]);

  const handleCopy = async (snippet: Snippet) => {
    try {
      await navigator.clipboard.writeText(snippet.text);
      setCopiedId(snippet.id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === snippet.id ? null : current));
      }, 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="flex flex-col gap-2.5">
      {/* Compact Glass Search Bar */}
      <div className="sonoma-glass-card rounded-[10px] px-2.5 h-[34px] flex items-center gap-2 focus-within:border-emerald-500/50 focus-within:ring-2 focus-within:ring-emerald-500/15 transition-all">
        <Search className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search saved snippets..."
          aria-label="Search saved snippets"
          className="w-full bg-transparent text-[12px] text-[#1F2937] placeholder:text-[#9CA3AF] focus:outline-none font-normal"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className="text-[#9CA3AF] hover:text-[#4B5563] p-0.5 rounded-[4px] transition-colors cursor-pointer"
            title="Clear search"
            aria-label="Clear search query"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Subtle Filter Bar */}
      <div className="flex items-center gap-1 px-0.5">
        {FILTER_OPTIONS.map((option) => {
          const isActive = activeFilter === option;
          return (
            <button
              key={option}
              type="button"
              onClick={() => setActiveFilter(option)}
              className={`px-2 py-0.5 rounded-[6px] text-[10.5px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-white/90 text-[#111827] shadow-[0_1px_2px_rgba(0,0,0,0.06)] border border-white/80'
                  : 'text-[#6B7280] hover:text-[#111827] hover:bg-white/40 border border-transparent'
              }`}
            >
              {option}
            </button>
          );
        })}
      </div>

      {/* Scrollable Snippets List */}
      <div className="flex flex-col gap-2 max-h-[252px] overflow-y-auto sonoma-scroll pr-0.5">
        {filteredSnippets.length === 0 ? (
          <div className="sonoma-glass-card rounded-[12px] p-5 text-center">
            <p className="text-[12px] font-medium text-[#4B5563]">
              {snippets.length === 0
                ? 'No saved snippets yet'
                : 'No matching snippets'}
            </p>
            <p className="text-[11px] text-[#9CA3AF] mt-1">
              {snippets.length === 0
                ? 'Save translations, grammar fixes, or OCR captures to reuse them anytime.'
                : 'Try a different keyword or filter.'}
            </p>
          </div>
        ) : (
          filteredSnippets.map((snippet) => {
            const isCopied = copiedId === snippet.id;
            return (
              <article
                key={snippet.id}
                className="sonoma-glass-card rounded-[12px] p-2.5 flex flex-col gap-1.5 hover:bg-white/75 transition-colors"
              >
                {/* Clean unboxed metadata row */}
                <div className="flex items-center justify-between text-[10px] text-[#6B7280]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className={`font-semibold ${getTagAccentClass(snippet.tag)}`}>
                      {snippet.tag}
                    </span>
                    {snippet.language && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{snippet.language}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums text-[#9CA3AF] shrink-0">
                      {formatRelativeTime(snippet.createdAt)}
                    </span>
                  </div>
                </div>

                {/* 2-line snippet preview */}
                <p className="text-[12px] leading-snug text-[#1F2937] line-clamp-2 select-text">
                  {snippet.text}
                </p>

                {/* Action row */}
                <div className="flex items-center justify-between pt-1.5 border-t border-black/[0.04]">
                  <button
                    type="button"
                    onClick={() => handleCopy(snippet)}
                    className="h-[25px] px-2.5 rounded-[6px] bg-white/80 hover:bg-white text-[#374151] hover:text-[#111827] text-[11px] font-medium border border-black/[0.08] flex items-center gap-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                  >
                    {isCopied ? (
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
                    onClick={() => onDeleteSnippet(snippet.id)}
                    className="w-[25px] h-[25px] rounded-[6px] text-[#9CA3AF] hover:text-red-600 hover:bg-red-50/80 flex items-center justify-center transition-colors cursor-pointer"
                    title="Delete snippet"
                    aria-label="Delete snippet"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
