import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MODEL_NAME = 'gemini-4-hydrogen';
const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getErrorStatusAndMessage(error: unknown): { status: number; message: string } {
  if (error instanceof Error) {
    const raw = error.message || 'Upstream Gemini request failed.';
    if (raw.includes('GEMINI_API_KEY is not configured')) {
      return { status: 503, message: 'Server Gemini API key is not configured. Check Settings > Secrets.' };
    }
    if (raw.includes('API_KEY_INVALID') || raw.includes('400')) {
      return { status: 400, message: 'Invalid request or API key. Check Settings > Secrets.' };
    }
    if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
      return { status: 403, message: 'API key lacks permission for this request. Check Settings > Secrets.' };
    }
    if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
      return { status: 429, message: 'Rate limit reached. Please wait a moment and try again.' };
    }
    return { status: 500, message: raw };
  }
  return { status: 500, message: 'Unexpected server error occurred.' };
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : '';
      const isRetryable = msg.includes('503') || msg.includes('500') || msg.includes('ECONNRESET');
      if (!isRetryable || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
    }
  }
  throw lastError;
}

const app = express();
app.use(express.json({ limit: '15mb' }));

app.post('/api/translate', async (req: Request, res: Response) => {
  try {
    const { text, sourceLang = 'Auto-Detect', targetLang = 'Spanish' } = req.body as {
      text?: string;
      sourceLang?: string;
      targetLang?: string;
    };

    if (!text || typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Text to translate is required.' });
      return;
    }

    const ai = getGeminiClient();
    const sourceDirective =
      sourceLang === 'Auto-Detect'
        ? 'Automatically detect the language of the input text.'
        : `The source language is ${sourceLang}.`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: text,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            `You are a precise, natural translator for a desktop utility widget. ` +
            `${sourceDirective} Translate the input faithfully into ${targetLang}, preserving tone, punctuation, and line breaks. ` +
            `Return only JSON matching the schema. Set detectedLanguage to the clean English name of the detected source language (e.g., "English", "Spanish", "Sinhala", "French", "German", "Japanese").`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedLanguage: {
                type: Type.STRING,
                description: 'The clean English name of the detected source language.',
              },
              translatedText: {
                type: Type.STRING,
                description: 'The translated output text in the requested target language.',
              },
            },
            required: ['detectedLanguage', 'translatedText'],
          },
        },
      }),
    );

    const rawText = (response.text ?? '').trim();
    const parsed = JSON.parse(rawText) as {
      detectedLanguage?: string;
      translatedText?: string;
    };

    res.json({
      detectedLanguage: parsed.detectedLanguage || (sourceLang === 'Auto-Detect' ? 'Detected' : sourceLang),
      translatedText: parsed.translatedText ?? '',
    });
  } catch (error) {
    const { status, message } = getErrorStatusAndMessage(error);
    res.status(status).json({ error: message });
  }
});

app.post('/api/grammar', async (req: Request, res: Response) => {
  try {
    const { text } = req.body as { text?: string };

    if (!text || typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Text for grammar analysis is required.' });
      return;
    }

    const ai = getGeminiClient();
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: text,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are a sharp, concise copy editor and proofreader. Analyze the user text for spelling mistakes and grammar/style issues. ' +
            'Return JSON with: detectedLanguage (clean English language name), correctedText (the complete corrected version of the input), and issues (an array of specific fixes). ' +
            'CRITICAL: For each issue, "original" MUST be an exact, verbatim substring that appears in the input text, "replacement" must be the corrected replacement for that substring, ' +
            '"type" must be either "spelling" (typos, misspelled words) or "grammar" (grammar, punctuation, awkward phrasing, agreement), and "reason" must be a brief 3-10 word explanation. ' +
            'If the text is already clean and correct, return an empty issues array and the unchanged text as correctedText.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedLanguage: {
                type: Type.STRING,
                description: 'Clean English name of the input language.',
              },
              correctedText: {
                type: Type.STRING,
                description: 'The full text with all spelling and grammar issues fixed.',
              },
              issues: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: {
                      type: Type.STRING,
                      description: 'Must be "spelling" or "grammar".',
                    },
                    original: {
                      type: Type.STRING,
                      description: 'Exact verbatim substring from the input text.',
                    },
                    replacement: {
                      type: Type.STRING,
                      description: 'Corrected replacement substring.',
                    },
                    reason: {
                      type: Type.STRING,
                      description: 'Short explanation of the correction.',
                    },
                  },
                  required: ['type', 'original', 'replacement', 'reason'],
                },
              },
            },
            required: ['detectedLanguage', 'correctedText', 'issues'],
          },
        },
      }),
    );

    const rawText = (response.text ?? '').trim();
    const parsed = JSON.parse(rawText) as {
      detectedLanguage?: string;
      correctedText?: string;
      issues?: Array<{
        type?: string;
        original?: string;
        replacement?: string;
        reason?: string;
      }>;
    };

    const sanitizedIssues = (parsed.issues ?? [])
      .filter(
        (item) =>
          item &&
          typeof item.original === 'string' &&
          typeof item.replacement === 'string' &&
          item.original.trim().length > 0 &&
          item.original !== item.replacement &&
          text.includes(item.original),
      )
      .map((item) => ({
        type: item.type === 'spelling' ? ('spelling' as const) : ('grammar' as const),
        original: item.original as string,
        replacement: item.replacement as string,
        reason: item.reason || (item.type === 'spelling' ? 'Spelling correction' : 'Grammar improvement'),
      }));

    res.json({
      detectedLanguage: parsed.detectedLanguage || 'English',
      correctedText: parsed.correctedText || text,
      issues: sanitizedIssues,
    });
  } catch (error) {
    const { status, message } = getErrorStatusAndMessage(error);
    res.status(status).json({ error: message });
  }
});

app.post('/api/ocr', async (req: Request, res: Response) => {
  try {
    const { imageBase64, mimeType } = req.body as {
      imageBase64?: string;
      mimeType?: string;
    };

    if (!imageBase64 || typeof imageBase64 !== 'string') {
      res.status(400).json({ error: 'An image is required for OCR text extraction.' });
      return;
    }

    let cleanBase64 = imageBase64.trim();
    let resolvedMime = mimeType || 'image/png';

    const dataUrlMatch = cleanBase64.match(/^data:([^;]+);base64,(.+)$/);
    if (dataUrlMatch) {
      resolvedMime = dataUrlMatch[1];
      cleanBase64 = dataUrlMatch[2];
    }

    const ai = getGeminiClient();
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: resolvedMime,
                data: cleanBase64,
              },
            },
            {
              text: 'Extract all visible text from this image accurately and cleanly. Preserve natural spacing and line breaks. Do not add commentary or markdown code fences. If no readable text is present, return an empty extractedText string.',
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              extractedText: {
                type: Type.STRING,
                description: 'All readable text extracted cleanly from the image.',
              },
              detectedLanguage: {
                type: Type.STRING,
                description: 'The primary language detected in the extracted text.',
              },
            },
            required: ['extractedText', 'detectedLanguage'],
          },
        },
      }),
    );

    const rawText = (response.text ?? '').trim();
    const parsed = JSON.parse(rawText) as {
      extractedText?: string;
      detectedLanguage?: string;
    };

    res.json({
      extractedText: (parsed.extractedText ?? '').trim(),
      detectedLanguage: parsed.detectedLanguage || 'Detected',
    });
  } catch (error) {
    const { status, message } = getErrorStatusAndMessage(error);
    res.status(status).json({ error: message });
  }
});

async function startServer(): Promise<void> {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build artifacts not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LensFlow server listening on http://localhost:${PORT}`);
  });
}

startServer();
