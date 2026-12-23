# Fieldwork

### AI-powered, offline-first Notion-style task and workspace manager

[![Live demo](https://img.shields.io/badge/demo-live-10b981?style=flat-square)](https://fieldwork-workspace-three.vercel.app/)
[![React](https://img.shields.io/badge/React-19-149eca?style=flat-square&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-7-646cff?style=flat-square&logo=vite)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?style=flat-square&logo=tailwindcss)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-auth%20%2B%20sync-3ecf8e?style=flat-square&logo=supabase)](https://supabase.com/)
[![Gemini AI](https://img.shields.io/badge/Gemini_AI-powered-4285f4?style=flat-square&logo=googlegemini)](https://ai.google.dev/gemini-api)
[![Vercel](https://img.shields.io/badge/Vercel-deployed-000000?style=flat-square&logo=vercel)](https://vercel.com/)
[![Grafana](https://img.shields.io/badge/Grafana%2FPrometheus-observability-f46800?style=flat-square&logo=grafana)](https://grafana.com/)

Fieldwork is an offline-first workspace for organizing projects, pages, and tasks in one calm, responsive interface. It combines a Notion-inspired sidebar with Board, List, and Calendar views, optional Supabase cloud sync, and an AI assistant for natural-language task capture.

## Overview

The app renders immediately from browser-local state, so it remains useful without a network connection. When Supabase is configured and a user is authenticated, workspace data is reconciled by user ID and synchronized with timestamp-based conflict handling. Gemini-powered actions are routed through the Vercel API function rather than exposing a server key in the browser.

## Key features

- Kanban Board, List, and Calendar task views.
- Today, Upcoming, Calendar, Notes, Tasks, and Events navigation.
- Workspaces, folders/pages, favorites, recent pages, and tags.
- Tasks with priorities, due dates/times, recurrence, subtasks, notes, drag-and-drop ordering, and focus timers.
- Project progress tracking and status columns (To Do, In Progress, Done).
- Search and quick filters for high priority, overdue, and subtask-based tasks.
- Responsive mobile drawer, bottom navigation, task sheets, and touch interactions.
- Dark/light appearance, accent themes, animated background presets, and installable PWA support.
- AI assistant and Gemini task breakdown through `/api/gemini`.
- Local-first persistence with optional authenticated Supabase sync, realtime updates, and retry handling for transient writes.
- JSON backup/import and Chrome bookmark export from workspace settings.

## Tech stack

- **Frontend:** React 19, TypeScript 5.9, Vite 7.
- **UI and interaction:** Tailwind CSS 4, Lucide React, Motion, GSAP, Animate UI, React Markdown.
- **State and persistence:** React hooks, LocalStorage, Workbox-powered service worker/PWA.
- **Backend, auth, and database:** Supabase JS client, Supabase Auth, Postgres `user_workspaces` and related SQL schemas/RLS tests.
- **AI:** Google Gemini via `@google/genai`, server-routed through `api/gemini.ts`.
- **Deployment:** Vercel with Vite rewrites, immutable asset caching, security headers, and PWA assets.
- **Monitoring:** Vercel Speed Insights, Vercel Analytics, optional Sentry browser monitoring, and Supabase Prometheus metrics visualized through Grafana Cloud.

## Architecture and sync

The root `App` owns workspace database and view state while focused behavior is split into hooks and components. `useDatabase` persists validated workspace data locally; `useCloudSync` handles authenticated reconciliation, realtime updates, debounced upserts, and a LocalStorage retry entry for failed transient writes. Remote rows are scoped by `user_id`, compared using `lastModified`/`updated_at`, and never replaced by an empty local workspace.

Supabase must enforce Row-Level Security on every user-owned table. Policies should require `auth.uid() = user_id` for select, insert, update, and delete. The frontend is not an authorization boundary; RLS is the protection against cross-account access.

## Project structure

```text
.
├── api/gemini.ts              # Vercel serverless Gemini endpoint
├── public/                    # favicon, icons, legal pages, PWA assets
├── src/
│   ├── App.tsx                # application shell and workspace orchestration
│   ├── main.tsx               # monitoring, error boundary, React bootstrap
│   ├── components/            # sidebar, settings, task views, dialogs, assistant
│   ├── hooks/                 # database, cloud sync, timers, motion, gestures
│   ├── lib/                   # Supabase and AI clients, device helpers
│   ├── types/                 # workspace and task models
│   ├── utils/                 # validation, schedule, markdown, tags, ordering
│   ├── styles.css             # application styles and responsive layout
│   └── sw.js                  # Workbox service worker source
├── tests/                     # data, local-auth, and RLS checks
├── supabase-*.sql             # account, workspace, and schema SQL
├── index.html                 # metadata, favicon, Open Graph, PWA links
├── vite.config.ts             # Vite, Tailwind, PWA, chunks, key guard
└── vercel.json                # rewrites, caching, and security headers
```

## Getting started

### Prerequisites

- Node.js `>=22.12.0` (declared in `package.json`).
- npm (or a compatible package manager).
- A Supabase project for authenticated cloud sync (optional for local-only mode).

### Install and configure

```bash
git clone https://github.com/mohammedbenbrahim/Fieldwork.git
cd Fieldwork
npm install
cp .env.example .env.local
```

Configure these variables in `.env.local`:

| Variable | Used by | Required | Notes |
| --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | browser Supabase client | Optional | Supabase project URL. |
| `VITE_SUPABASE_ANON_KEY` | browser Supabase client | Optional | Publishable/legacy anon key only; never use a service-role key. |
| `VITE_SENTRY_DSN` | `src/main.tsx` | Optional | Enables Sentry only when set. |
| `GEMINI_API_KEY` | `api/gemini.ts` | Optional | Server-side Gemini key; do not prefix with `VITE_` or expose it to the client. |
| `GEMINI_MODEL` | `api/gemini.ts` | Optional | Model name used by the API function. |

Apply the SQL files to Supabase before enabling cloud sync, and verify RLS policies in the Supabase dashboard.

### Commands

```bash
npm run dev       # start the Vite development server
npm run build     # TypeScript check and production build
npm run preview   # serve the production build locally
npm test          # run repository data/auth/RLS checks
```

## Deployment

1. Import the repository into Vercel as a Vite project.
2. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and optional `VITE_SENTRY_DSN` in Vercel.
3. Set `GEMINI_API_KEY` and optional `GEMINI_MODEL` as server-side environment variables only.
4. Deploy with `npm run build`.

`vercel.json` supplies the SPA rewrite, security headers, immutable asset caching, and no-cache behavior for the app shell and service worker.

## ✨ AI Assistant

Fieldwork routes AI work through the server-side Vercel function at `/api/gemini`, using the official `@google/genai` SDK. The assistant supports three structured actions used by the UI:

- **Task breakdown:** turns a task title and description into up to five actionable subtasks.
- **Natural-language parsing:** extracts a task title, optional priority, ISO due date, and folder from a sentence.
- **Voice commands:** accepts browser speech-recognition text and returns structured `create_task` actions for the workspace.

Responses are requested as JSON with schemas, and the endpoint validates the HTTP method, action, payload size, text length, and allowed origin before calling Gemini. Configure `GEMINI_API_KEY` and optional `GEMINI_MODEL` only as server-side environment variables in Vercel or local server tooling. Never prefix the Gemini key with `VITE_` or commit it to the repository.

## 📊 Observability & Monitoring

**Supabase database monitoring:** the Supabase Grafana Cloud integration exposes live Prometheus metrics for database and infrastructure health, including CPU, memory/cache/swap, disk I/O, and active connections. The repository does not fabricate or publish telemetry values; dashboards show the connected project’s current data.

**Frontend monitoring:** `src/main.tsx` mounts Vercel Speed Insights and Vercel Analytics. Sentry is installed and initialized only when `VITE_SENTRY_DSN` is defined, so local development remains unaffected when it is absent.

![Fieldwork Supabase Monitoring in Grafana Cloud](./docs/grafana-dashboard.png)

> To display the real Grafana screenshot on GitHub, add it at `docs/grafana-dashboard.png`. Do not include credentials, tokens, personal data, or private project identifiers in the image.

## Roadmap

- Add Playwright end-to-end smoke tests for auth, task creation, sync, and mobile layouts.
- Add list/board virtualization for very large workspaces after interaction behavior is covered by tests.
- Improve conflict-resolution diagnostics and expose fuller sync history to users.
- Expand accessibility audits for keyboard navigation, focus management, and reduced motion.

## Author and license

Created by [Mohammed Benbrahim](https://github.com/mohammedbenbrahim).

No `LICENSE` file is currently present in this repository. Add an explicit license before distributing Fieldwork publicly.
