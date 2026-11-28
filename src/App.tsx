import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { motion, useDragControls } from 'motion/react';
import {
  BookmarkPlus,
  Check,
  Command,
  ImageUp,
  Loader2,
  Pin,
  ScanLine,
  X,
} from 'lucide-react';
import TranslateTab from './components/TranslateTab';
import GrammarTab from './components/GrammarTab';
import SnippetsTab from './components/SnippetsTab';
import ScreenSnipOverlay from './components/ScreenSnipOverlay';
import { extractTextFromImage } from './services/api';
import type {
  Snippet,
  SnippetTag,
  SourceLanguage,
  TabId,
  TargetLanguage,
} from './types';
import {
  createSnippetEntry,
  loadSnippets,
  saveSnippetsToStorage,
} from './utils/snippetsStorage';

const DEFAULT_TRANSLATE_TEXT =
  'The quick brown fox jumps over the lazy dog while testing real-time screen capture.';

const DEFAULT_GRAMMAR_TEXT =
  'The quikc brown fox jumps over the lazy dog while testing real-time screen capture.';

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'translate', label: 'Translate' },
  { id: 'grammar', label: 'Grammar' },
  { id: 'snippets', label: 'Snippets' },
];

function fileToBase64(file: Blob): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Could not read image data.'));
        return;
      }
      resolve({
        base64: reader.result,
        mimeType: file.type || 'image/png',
      });
    };
    reader.onerror = () => reject(new Error('Failed to read the selected image.'));
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('translate');
  const [isPinned, setIsPinned] = useState(true);
  const [isWidgetOpen, setIsWidgetOpen] = useState(true);

  const [translateText, setTranslateText] = useState(DEFAULT_TRANSLATE_TEXT);
  const [sourceLang, setSourceLang] = useState<SourceLanguage>('Auto-Detect');
  const [targetLang, setTargetLang] = useState<TargetLanguage>('Spanish');

  const [grammarText, setGrammarText] = useState(DEFAULT_GRAMMAR_TEXT);
  const [snippets, setSnippets] = useState<Snippet[]>(() => loadSnippets());

  const [isOcrLoading, setIsOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [pendingOcr, setPendingOcr] = useState<{
    text: string;
    language: string;
    saved: boolean;
  } | null>(null);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [screenCapture, setScreenCapture] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const widgetRef = useRef<HTMLElement | null>(null);
  const dragControls = useDragControls();

  useEffect(() => {
    if (!window.lensflowDesktop) return;
    document.documentElement.classList.add('electron-transparent');
    document.body.classList.add('electron-transparent');
    return () => {
      document.documentElement.classList.remove('electron-transparent');
      document.body.classList.remove('electron-transparent');
    };
  }, []);

  useEffect(() => {
    window.lensflowDesktop?.setPinned(isPinned);
  }, [isPinned]);

  useEffect(() => {
    const desktop = window.lensflowDesktop;
    const widget = widgetRef.current;
    if (!desktop || !widget) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) desktop.resizeToWidget(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(widget);
    return () => observer.disconnect();
  }, []);

  const handleSaveSnippet = useCallback(
    (text: string, tag: SnippetTag, language?: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      setSnippets((prev) => {
        const next = [createSnippetEntry(cleaned, tag, language), ...prev];
        saveSnippetsToStorage(next);
        return next;
      });
    },
    [],
  );

  const handleDeleteSnippet = useCallback((id: string) => {
    setSnippets((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveSnippetsToStorage(next);
      return next;
    });
  }, []);

  const processOcrFile = useCallback(
    async (file: Blob) => {
      setIsOcrLoading(true);
      setOcrError(null);
      setPendingOcr(null);

      try {
        const { base64, mimeType } = await fileToBase64(file);
        const result = await extractTextFromImage(base64, mimeType);
        const extracted = result.extractedText.trim();

        if (!extracted) {
          setOcrError('No readable text was detected in that image.');
          setIsOcrLoading(false);
          return;
        }

        if (activeTab === 'grammar') {
          setGrammarText(extracted);
        } else {
          setTranslateText(extracted);
          if (activeTab === 'snippets') {
            setActiveTab('translate');
          }
        }

        setPendingOcr({
          text: extracted,
          language: result.detectedLanguage || 'Detected',
          saved: false,
        });
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : 'OCR extraction failed. Please try another image.';
        setOcrError(message);
      } finally {
        setIsOcrLoading(false);
      }
    },
    [activeTab],
  );

  useEffect(() => {
    const desktop = window.lensflowDesktop;
    if (!desktop) return;
    const cleanups = [
      desktop.onSnipBegin(({ image }) => setScreenCapture(image)),
      desktop.onSnipCancelled(() => setScreenCapture(null)),
      desktop.onSnipCompleted((image) => {
        setScreenCapture(null);
        void fetch(image).then((response) => response.blob()).then(processOcrFile).catch((error: unknown) => {
          setOcrError(error instanceof Error ? error.message : 'Could not process the selected screen area.');
        });
      }),
      desktop.onSnipError((message) => setOcrError(message)),
    ];
    return () => cleanups.forEach((cleanup) => cleanup());
  }, [processOcrFile]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setOcrError('Please select a valid image file (PNG, JPG, or WebP).');
      return;
    }
    void processOcrFile(file);
  };

  // Support pasting images directly from clipboard anywhere in the widget
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (!isWidgetOpen) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void processOcrFile(blob);
          }
          break;
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isWidgetOpen, processOcrFile]);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (Array.from(e.dataTransfer.types).includes('Files')) {
      e.preventDefault();
      setIsDraggingImage(true);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDraggingImage(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingImage(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setOcrError('Drop an image file (PNG, JPG, or WebP) to run OCR.');
      return;
    }
    void processOcrFile(file);
  };

  return (
    <main
      ref={canvasRef}
      className={`relative min-h-screen w-full sonoma-canvas flex items-center justify-center overflow-hidden select-none ${window.lensflowDesktop ? 'p-0' : 'p-6'}`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
        aria-hidden="true"
      />

      {isWidgetOpen ? (
        <motion.section
          ref={widgetRef}
          drag
          dragControls={dragControls}
          dragListener={false}
          dragMomentum={false}
          dragConstraints={canvasRef}
          initial={{ opacity: 0, scale: 0.97, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          aria-label="LensFlow floating widget"
          className={`relative w-[360px] max-w-full rounded-[18px] sonoma-widget flex flex-col overflow-hidden ${
            isPinned ? 'z-30' : 'z-10'
          }`}
        >
          {/* Header (38px) */}
          <header
            onPointerDown={(e) => { if (!window.lensflowDesktop) dragControls.start(e); }}
            className={`h-[38px] px-3.5 flex items-center justify-between bg-white/30 border-b border-white/40 backdrop-blur-md ${window.lensflowDesktop ? 'electron-drag-region' : 'cursor-grab active:cursor-grabbing'}`}
          >
            {/* Left: Brand Badge + Wordmark */}
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-5 h-5 rounded-[5px] bg-gradient-to-tr from-[#059669] to-[#34D399] flex items-center justify-center shadow-[0_1px_2px_rgba(5,150,105,0.28)] shrink-0">
                <Command className="w-3 h-3 text-white stroke-[2.5]" />
              </div>
              <span className="text-[13px] font-semibold tracking-tight text-[#1D1D1F] whitespace-nowrap">
                LensFlow
              </span>
            </div>

            {/* Right: OCR Upload, Pin-on-Top, Close */}
            <div
              className="flex items-center gap-0.5 shrink-0"
              data-no-drag
              onPointerDown={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isOcrLoading}
                className="w-6 h-6 rounded-[6px] hover:bg-black/5 active:bg-black/10 text-[#4B5563] hover:text-[#111827] disabled:opacity-50 flex items-center justify-center transition-colors cursor-pointer"
                title="Upload image for OCR (or paste image)"
                aria-label="Upload image for OCR text extraction"
              >
                {isOcrLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                ) : (
                  <ImageUp className="w-3.5 h-3.5" />
                )}
              </button>

              {window.lensflowDesktop && (
                <button
                  type="button"
                  onClick={() => window.lensflowDesktop?.startSnip()}
                  className="w-6 h-6 rounded-[6px] hover:bg-black/5 active:bg-black/10 text-[#4B5563] hover:text-emerald-700 flex items-center justify-center transition-colors cursor-pointer"
                  title="Select an area of the screen for OCR"
                  aria-label="Capture a screen region for OCR"
                >
                  <ScanLine className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsPinned((prev) => !prev)}
                aria-pressed={isPinned}
                className={`w-6 h-6 rounded-[6px] hover:bg-black/5 active:bg-black/10 flex items-center justify-center transition-colors cursor-pointer ${
                  isPinned
                    ? 'text-emerald-600 bg-emerald-500/10'
                    : 'text-[#6B7280] hover:text-[#111827]'
                }`}
                title={isPinned ? 'Pinned on top' : 'Pin on top'}
                aria-label={isPinned ? 'Unpin widget from top' : 'Pin widget on top'}
              >
                <Pin className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (window.lensflowDesktop) window.lensflowDesktop.hide();
                  else setIsWidgetOpen(false);
                }}
                className="w-6 h-6 rounded-[6px] hover:bg-black/5 active:bg-black/10 text-[#6B7280] hover:text-[#111827] flex items-center justify-center transition-colors cursor-pointer"
                title="Close widget"
                aria-label="Close LensFlow widget"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </header>

          {/* Body Content */}
          <div className="p-3 flex flex-col gap-2.5">
            {/* Segmented Control (Clean 3 tabs, zero count badges) */}
            <nav
              role="tablist"
              aria-label="LensFlow modes"
              className="grid grid-cols-3 p-[3px] bg-black/[0.05] rounded-[8px] text-[11.5px] font-medium border border-black/[0.03]"
            >
              {TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    className={`py-1 px-2 rounded-[6px] flex items-center justify-center whitespace-nowrap transition-all cursor-pointer ${
                      isActive
                        ? 'bg-white/95 text-[#111827] sonoma-pill-active border border-white/60 font-medium'
                        : 'text-[#6B7280] hover:text-[#111827] hover:bg-white/40 border border-transparent'
                    }`}
                  >
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* OCR Loading / Error / Save Offer Banner */}
            {isOcrLoading && (
              <div className="sonoma-glass-card rounded-[10px] px-2.5 py-2 flex items-center gap-2 text-[11px] text-[#374151]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600 shrink-0" />
                <span>Extracting visible text from image...</span>
              </div>
            )}

            {ocrError && !isOcrLoading && (
              <div className="rounded-[10px] px-2.5 py-2 bg-red-50/85 border border-red-200/80 flex items-center justify-between gap-2 text-[11px] text-red-700">
                <span className="leading-snug">{ocrError}</span>
                <button
                  type="button"
                  onClick={() => setOcrError(null)}
                  className="text-red-500 hover:text-red-700 p-0.5 rounded cursor-pointer shrink-0"
                  aria-label="Dismiss OCR error"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}

            {pendingOcr && !isOcrLoading && (
              <div className="sonoma-glass-card rounded-[10px] px-2.5 py-1.5 flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#374151] truncate">
                  OCR extracted ({pendingOcr.language})
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={pendingOcr.saved}
                    onClick={() => {
                      handleSaveSnippet(pendingOcr.text, 'OCR', pendingOcr.language);
                      setPendingOcr((prev) => (prev ? { ...prev, saved: true } : null));
                    }}
                    className="h-[22px] px-2 rounded-[5px] bg-white/85 hover:bg-white border border-black/[0.08] text-[10.5px] font-medium text-[#1F2937] inline-flex items-center gap-1 transition-all cursor-pointer disabled:opacity-75 whitespace-nowrap"
                  >
                    {pendingOcr.saved ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span className="text-emerald-700">Saved</span>
                      </>
                    ) : (
                      <>
                        <BookmarkPlus className="w-3 h-3 text-emerald-600" />
                        <span>Save OCR</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingOcr(null)}
                    className="text-[#9CA3AF] hover:text-[#4B5563] p-0.5 rounded cursor-pointer"
                    aria-label="Dismiss OCR banner"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}

            {/* Active Tab View */}
            {activeTab === 'translate' && (
              <TranslateTab
                text={translateText}
                onTextChange={setTranslateText}
                sourceLang={sourceLang}
                onSourceLangChange={setSourceLang}
                targetLang={targetLang}
                onTargetLangChange={setTargetLang}
                onSaveSnippet={handleSaveSnippet}
              />
            )}

            {activeTab === 'grammar' && (
              <GrammarTab
                text={grammarText}
                onTextChange={setGrammarText}
                onSaveSnippet={handleSaveSnippet}
              />
            )}

            {activeTab === 'snippets' && (
              <SnippetsTab
                snippets={snippets}
                onDeleteSnippet={handleDeleteSnippet}
              />
            )}
          </div>

          {/* Drag-and-drop OCR overlay */}
          {isDraggingImage && (
            <div className="absolute inset-0 z-40 bg-white/80 backdrop-blur-md flex flex-col items-center justify-center gap-2 border-2 border-dashed border-emerald-500/70 rounded-[18px] pointer-events-none">
              <div className="w-9 h-9 rounded-[10px] bg-emerald-500/15 flex items-center justify-center text-emerald-600">
                <ImageUp className="w-5 h-5" />
              </div>
              <p className="text-[12.5px] font-semibold text-[#111827]">
                Drop image to extract text
              </p>
              <p className="text-[11px] text-[#6B7280]">
                Populates the active LensFlow tab
              </p>
            </div>
          )}
        </motion.section>
      ) : (
        <motion.button
          type="button"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          onClick={() => setIsWidgetOpen(true)}
          className="sonoma-widget rounded-[14px] px-4 py-2.5 flex items-center gap-2.5 text-[13px] font-semibold text-[#1D1D1F] hover:bg-white/85 active:scale-95 transition-all cursor-pointer"
        >
          <span className="w-5 h-5 rounded-[5px] bg-gradient-to-tr from-[#059669] to-[#34D399] flex items-center justify-center shadow-sm">
            <Command className="w-3 h-3 text-white stroke-[2.5]" />
          </span>
          <span>Open LensFlow</span>
        </motion.button>
      )}
      {screenCapture && window.lensflowDesktop && (
        <ScreenSnipOverlay
          image={screenCapture}
          onCancel={() => window.lensflowDesktop?.cancelSnip()}
          onComplete={(image) => window.lensflowDesktop?.completeSnip(image)}
        />
      )}
    </main>
  );
}
