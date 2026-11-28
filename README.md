# LensFlow

LensFlow is a Windows-only Electron desktop widget for translation, grammar fixes, OCR, and reusable text snippets. Its interface is built with React, TypeScript, and Tailwind CSS; its local Express server sends AI requests to Gemini.

## Features

- Frameless, always-on-top floating window with a system tray menu, pin control, and `Ctrl+Shift+L` shortcut to show the widget near the pointer.
- Translate text between the supported languages, with source auto-detection, language swap, and copy.
- Capture a screen region using the scan button or tray menu, then OCR that selection. `Esc` cancels a selection. The current capture selects from the primary display.
- Check spelling and grammar, review inline issues, apply suggestions, and copy corrected text.
- Save translated, OCR, and corrected text in a searchable local snippets list.

## Requirements

- Windows 10 or newer
- Node.js and npm
- A Gemini API key with access to the configured model

## Setup

```bash
git clone https://github.com/cmdkau/lensflow.git
cd lensflow
npm install
```

Copy `.env.example` to `.env` and add your key:

```env
GEMINI_API_KEY=your_gemini_api_key
PORT=3000
```

Keep `.env` private; it contains a secret key.

## Run

Run the browser version with the local API server:

```bash
npm run dev
```

Run the Electron desktop app in development:

```bash
npm run electron:dev
```

Create a production frontend build and launch the Electron app:

```bash
npm run electron:prod
```

The region selection currently captures the primary display. Screen capture and the global shortcut are available in the Windows Electron app, not in the browser version.
