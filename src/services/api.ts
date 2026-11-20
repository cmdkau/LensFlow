import type {
  GrammarResponse,
  OcrResponse,
  TranslateRequest,
  TranslateResponse,
} from '../types';

const API_BASE = '';

async function handleResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export async function translateText(
  payload: TranslateRequest,
  signal?: AbortSignal,
): Promise<TranslateResponse> {
  const res = await fetch(`${API_BASE}/api/translate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  return handleResponse<TranslateResponse>(res);
}

export async function checkGrammar(
  text: string,
  signal?: AbortSignal,
): Promise<GrammarResponse> {
  const res = await fetch(`${API_BASE}/api/grammar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
    signal,
  });
  return handleResponse<GrammarResponse>(res);
}

export async function extractTextFromImage(
  imageBase64: string,
  mimeType: string,
  signal?: AbortSignal,
): Promise<OcrResponse> {
  const res = await fetch(`${API_BASE}/api/ocr`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageBase64, mimeType }),
    signal,
  });
  return handleResponse<OcrResponse>(res);
}
