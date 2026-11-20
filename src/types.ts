export type TabId = 'translate' | 'grammar' | 'snippets';

export type SourceLanguage =
  | 'Auto-Detect'
  | 'English'
  | 'Sinhala'
  | 'Spanish'
  | 'French'
  | 'German'
  | 'Japanese';

export type TargetLanguage =
  | 'English'
  | 'Sinhala'
  | 'Spanish'
  | 'French'
  | 'German'
  | 'Japanese';

export interface LanguageOption<T extends string = string> {
  value: T;
  label: string;
  shortCode: string;
}

export const SOURCE_LANGUAGES: LanguageOption<SourceLanguage>[] = [
  { value: 'Auto-Detect', label: 'Auto-Detect', shortCode: 'AUTO' },
  { value: 'English', label: 'English', shortCode: 'EN' },
  { value: 'Sinhala', label: 'Sinhala', shortCode: 'SI' },
  { value: 'Spanish', label: 'Spanish', shortCode: 'ES' },
  { value: 'French', label: 'French', shortCode: 'FR' },
  { value: 'German', label: 'German', shortCode: 'DE' },
  { value: 'Japanese', label: 'Japanese', shortCode: 'JA' },
];

export const TARGET_LANGUAGES: LanguageOption<TargetLanguage>[] = [
  { value: 'Spanish', label: 'Spanish', shortCode: 'ES' },
  { value: 'Sinhala', label: 'Sinhala', shortCode: 'SI' },
  { value: 'English', label: 'English', shortCode: 'EN' },
  { value: 'French', label: 'French', shortCode: 'FR' },
  { value: 'German', label: 'German', shortCode: 'DE' },
  { value: 'Japanese', label: 'Japanese', shortCode: 'JA' },
];

export interface TranslateRequest {
  text: string;
  sourceLang: SourceLanguage;
  targetLang: TargetLanguage;
}

export interface TranslateResponse {
  detectedLanguage: string;
  translatedText: string;
}

export type GrammarIssueType = 'spelling' | 'grammar';

export interface GrammarIssue {
  type: GrammarIssueType;
  original: string;
  replacement: string;
  reason: string;
}

export interface GrammarResponse {
  detectedLanguage: string;
  correctedText: string;
  issues: GrammarIssue[];
}

export interface OcrResponse {
  extractedText: string;
  detectedLanguage: string;
}

export type SnippetTag = 'Translated' | 'OCR' | 'Grammar';

export interface Snippet {
  id: string;
  text: string;
  tag: SnippetTag;
  language?: string;
  createdAt: number;
}
