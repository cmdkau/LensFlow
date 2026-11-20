import type { Snippet, SnippetTag } from '../types';

const STORAGE_KEY = 'lensflow_snippets_v1';

function createSeedSnippets(): Snippet[] {
  const now = Date.now();
  return [
    {
      id: 'seed-translated-1',
      text: 'El rápido zorro marrón salta sobre el perro perezoso mientras prueba la captura de pantalla en tiempo real.',
      tag: 'Translated',
      language: 'Spanish',
      createdAt: now - 4 * 60 * 1000,
    },
    {
      id: 'seed-ocr-2',
      text: 'Invoice #LF-2048 · Subtotal $420.00 · Payment due within 14 business days via wire transfer.',
      tag: 'OCR',
      language: 'English',
      createdAt: now - 38 * 60 * 1000,
    },
    {
      id: 'seed-grammar-3',
      text: 'Please review the updated release checklist before deploying the desktop build to production.',
      tag: 'Grammar',
      language: 'English',
      createdAt: now - 3 * 60 * 60 * 1000,
    },
  ];
}

export function loadSnippets(): Snippet[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeds = createSeedSnippets();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeds));
      return seeds;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      const seeds = createSeedSnippets();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeds));
      return seeds;
    }
    return parsed as Snippet[];
  } catch {
    return createSeedSnippets();
  }
}

export function saveSnippetsToStorage(snippets: Snippet[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snippets));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function createSnippetEntry(
  text: string,
  tag: SnippetTag,
  language?: string,
): Snippet {
  return {
    id: `snip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    text: text.trim(),
    tag,
    language,
    createdAt: Date.now(),
  };
}

export function formatRelativeTime(timestamp: number, now = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}
