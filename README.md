# WeChat Layout Workbench (`InkPress`)

[English](README.md) | [简体中文](README.zh-CN.md)

A **zero-dependency, zero-build** local visual layout workbench, inline-HTML component library, and CLI compiler for **WeChat Official Accounts (微信公众号)** and **Xiaohongshu (小红书)** — built entirely on **Node.js 24+ native ES Modules**.

> Write in Markdown, structured JSON, or directly on the visual canvas. Assemble from **61 WeChat-safe inline-HTML components** (including interactive SVG/SMIL blocks), re-skin with semantic color slots, lint for WeChat editor compatibility, and copy-paste rich HTML with embedded assets — all running locally with zero `npm install`.

---

## Highlights

- **Zero Dependencies & Zero Build**: Pure Node.js 24+ ESM backend + native browser ESM frontend. Clone and run `npm start` immediately.
- **61 Inline-HTML Components (`9` Categories)**: Headers, body cards, chapter markers, dividers, pull-quotes, media frames, brand footers, stickers, and interactive SVG/SMIL micro-interactions — engineered without external stylesheets (`class`, `<style>`, `<script>`, or `on*` handlers) so WeChat's HTML sanitizer preserves them intact.
- **14 Editorial Templates + 4 Color Skins + 8 Auto-Format Presets**: Switch themes without overwriting manually tuned colors via 6-slot semantic color tracking (`primary`, `bgSoft`, `border`, `title`, `body`, `muted`).
- **Isomorphic Rendering Engine**: The exact same rendering core (`app/shared/engine.mjs`) powers the live browser workbench and the headless Node.js CLI (`app/cli.mjs`), verified by byte-for-byte golden snapshots.
- **WeChat Compatibility Linter**: Inspects HTML, Markdown, or JSON drafts for banned tags (`<script>`, `<iframe>`, `<form>`), un-embedded local image URLs, contrast issues, SVG/SMIL counts, and platform limits.
- **Move-Safe Local Asset Registry**: Two-phase asset reconciler (`app/lib/registry.mjs`) with head/tail SHA-1 fingerprinting and tombstones — moving or renaming images on disk never breaks article references.
- **Grove Dual-Mode Workbench UI**: Bento home dashboard with 6-month writing metrics, Shadow-DOM isolated thumbnails, inline canvas text editing, command palette (`Ctrl/Cmd + K`), auto-save, trash/undo recovery, and a read-only LAN mobile preview server.
- **233 Automated Tests**: Built on `node:test`, running in `< 2s` with isolated temporary `DATA_DIR` and `PORT=0`.

---

## Quick Start

**Requirements**: Node.js `>= 24.0.0` (no packages to install).

```bash
git clone https://github.com/wudi0171-tech/wechat-layout-workbench.git
cd wechat-layout-workbench
npm start
```

This starts the local server on `http://127.0.0.1:5230` (bound to localhost only by default) and opens it in your default browser.

### Additional Scripts

```bash
# Start server without opening a browser
npm run server

# Start read-only LAN preview server (for checking layouts on mobile devices)
npm run preview

# Run the full automated test suite (233 tests)
npm test
```

---

## CLI Usage

The headless CLI (`app/cli.mjs`) shares the exact same isomorphic rendering and linting pipeline as the UI, making it easy to integrate into CI or AI writing workflows.

```bash
# List all 61 components as JSON
node app/cli.mjs components --json

# List all 14 built-in editorial templates
node app/cli.mjs themes --json

# Render Markdown / Article JSON / plain text to WeChat-ready HTML (embeds local assets as data URIs)
node app/cli.mjs render app/tests/fixtures/samples/sample-essay.md --theme liubai --mode wechat --out out.html --json

# Lint Markdown, JSON, or compiled HTML for WeChat compatibility issues
node app/cli.mjs lint app/tests/fixtures/samples/sample-essay.md --mode wechat --json
```

**Exit codes**:
- `0` — Success
- `1` — Input / usage error
- `2` — File / I/O error
- `4` — Unexpected internal error

---

## Architecture

```mermaid
flowchart LR
  MD["Markdown / Article JSON / Plain Text"] --> IMP["Importer (app/features/import)"]
  IMP --> ENG["Isomorphic Engine (app/shared/engine.mjs)"]
  COMP["61 Components + 14 Templates (app/lib)"] --> ENG
  REG["Asset Registry & Fingerprinter (app/lib/registry.mjs)"] --> ENG
  ENG --> UI["Browser Workbench (app/public)"]
  ENG --> CLI["Headless CLI (app/cli.mjs)"]
  ENG --> LINT["WeChat Compatibility Linter (app/features/lint)"]
```

### Repository Layout

```text
wechat-layout-workbench/
├── launcher.mjs            # Cross-platform launcher (starts server + opens browser)
├── package.json            # Zero-dependency ESM manifest
├── assets/samples/         # Built-in open-source geometric sample assets
├── app/
│   ├── server.mjs          # Local HTTP server (127.0.0.1:5230 by default)
│   ├── preview-server.mjs  # Read-only LAN preview server for mobile testing
│   ├── cli.mjs             # Headless render / lint / catalog CLI
│   ├── shared/             # Isomorphic modules (browser + Node): engine, themes, autoformat
│   ├── lib/                # 61 component definitions (by category), templates, atomic store, registry
│   ├── features/           # Pluggable features: Markdown/JSON importer, lint rules, render pipeline
│   ├── server/             # HTTP router and REST endpoints (/api/bootstrap, /api/docs, /api/assets...)
│   ├── public/             # Zero-build frontend (HTML / 8-file CSS tokens / native ESM JS)
│   └── tests/              # 233 automated tests, golden HTML snapshots, and self-contained fixtures
└── tools/audit/            # Structural, layout, state, and stress audit scripts
```

---

## Component Library Overview

| Category | ID | Highlights |
| :--- | :--- | :--- |
| Header | `header` | Title cards (5 editorial variants), image hero cards, capsule badges, seal badges, digest mastheads, axis titles |
| Body | `body` | Highlightable paragraphs (`==mark==`), info cards, step cards, timelines, Q&A bubbles, before/after, spec cards, linen cards |
| Chapter | `chapter` | Serif chapters, ink seals, geo-coord chapters, framed chapters, bracket headers, hero chapters, animated chapter GIFs |
| Divider | `divider` | Static typographic dividers, animated transition dividers |
| Quote | `quote` | Pull-quote highlights, lead quotes, citation blocks, margin notes, vertical Muji notes |
| Media | `media` | Full-width images, captioned frames, Polaroid frames, dual-image grids, credit lines |
| Footer | `footer` | Follow cards, copyright signoffs, night reading meter, comment signoffs, specimen brand cards, warm paper outro cards |
| Sticker | `sticker` | Transparent sticker blocks, life/weather stamps |
| Interactive SVG | `svg` | Click-to-reveal envelopes, interactive photo albums, coffee/lamp animations, checklists, fortune draws (WeChat SMIL-safe) |

---

## Local Data & Privacy

Runtime documents, canvas state, uploaded images, and custom templates are stored exclusively in local `app/data/` (gitignored) and never leave your machine. Automated tests run against temporary directories and never touch `app/data/`.

---

## License

Released under the [MIT License](LICENSE). All code, templates, and built-in geometric sample assets in this repository are MIT-licensed.
