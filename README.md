# LensFlow

A compact, floating desktop overlay widget styled with a macOS Sonoma frosted-glass aesthetic. Built with **Electron**, **React**, **TypeScript**, and **Tailwind CSS** to sit unobtrusively over other applications for quick translation, screen-snip OCR, grammar/spelling checks, and snippet storage.

## Features

- **Floating Overlay & Global Hotkey:** Frameless, always-on-top window (`360px` wide) with system tray support, pin-on-top toggle, and a global shortcut (`Ctrl/Cmd + Shift + L`) to summon near your cursor.
- **Instant Translation:** Translate typed, pasted, or captured text with auto-detected source language, language swap, and one-click copy.
- **Screen-Snip OCR:** Drag a selection box over unselectable text on screen to extract text and send it straight into your workflow.
- **Grammar & Spelling Fixes:** Spot spelling and grammar issues with inline indicators, click-to-apply suggestions, and one-click copy of corrected text.
- **Snippets Vault:** Save translated, OCR'd, or edited text locally with search, copy, and delete actions.

## Tech Stack

- **Desktop Shell:** Electron
- **Frontend:** React, TypeScript, Tailwind CSS
- **Backend / AI & OCR:** Node.js API routes / configurable providers

## Getting Started

### 1. Clone and Install

```bash
git clone [https://github.com/](https://github.com/)cmdkau/lensflow.git
cd lensflow
npm install
