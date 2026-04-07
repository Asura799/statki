# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Node.js must be in PATH — if not found, prepend to the session:
```bash
export PATH="/c/Program Files/nodejs:$PATH"
```

```bash
npm run dev      # start dev server (Vite HMR)
npm run build    # tsc type-check + production bundle → dist/
npm run preview  # serve the production build locally
npm run lint     # ESLint
```

## Stack

- **Vite 6** — bundler and dev server
- **React 19** + **TypeScript 5.7** — UI framework
- **Tailwind CSS v4** — configured via `@tailwindcss/vite` plugin (no `tailwind.config.js`); the single entry point is `src/index.css` with `@import "tailwindcss"`
- **Supabase JS** — installed, not yet wired up

## Architecture

Currently a blank canvas — `src/App.tsx` renders only the title screen. The intended product is a browser-based multiplayer Battleships game backed by Supabase (real-time DB/auth).

**Tailwind v4 specifics:** unlike v3, there is no `tailwind.config.js`. All customization goes in `src/index.css` using CSS `@theme` blocks. The plugin is registered in `vite.config.ts`.

**TypeScript project references:** `tsconfig.json` is the root that references `tsconfig.app.json` (src/) and `tsconfig.node.json` (vite.config.ts). Run `tsc -b` (not plain `tsc`) to build all references.

## Conventions

- React components go in `src/components/`
- Game state (Zustand or similar) goes in `src/store/`
- Variable and file names in English; comments in Polish
- Do not install new UI libraries without asking the user first
