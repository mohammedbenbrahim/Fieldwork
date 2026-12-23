# Fieldwork

Fieldwork is a focused, offline-first workspace for turning projects into clear, actionable work. It combines nested project pages, task planning, Kanban, list and calendar views, smart filtering, focus timers, and an AI voice assistant in one fast browser app.

> A calm task system for planning, organizing, and shipping meaningful work.

## Product preview

Fieldwork is designed as a quiet command center: a persistent workspace sidebar, focused project header, and flexible Board, List, and Calendar views. The interface is responsive from desktop to iPhone-sized screens and supports installable PWA usage.

![Supabase Grafana observability dashboard](docs/screenshots/grafana-supabase-dashboard.png)

This Grafana view shows the production observability layer connected to the Supabase project, including CPU, memory, network, and disk metrics. Keep shared screenshots free of personal task names, email addresses, API keys, and private project identifiers.

## Why Fieldwork exists

Most task tools separate notes, projects, and execution across multiple screens. Fieldwork brings those pieces together in a workspace that remains useful without an internet connection:

- Organize workspaces, folders, nested pages, favorites, recent pages, and tags.
- Manage tasks with priorities, due dates, subtasks, notes, timers, and drag-and-drop ordering.
- Switch between Board, List, and Calendar views without losing context.
- Use natural language, Gemini-powered task breakdowns, and browser voice input to create work faster.
- Keep working locally, then optionally synchronize safely to Supabase when signed in.
- Install it as a PWA and continue working offline.

## Highlights

### Workspace and project organization

- Nested project pages and folders
- Favorites, recent pages, tags, and sidebar search
- Inline rename, duplicate, delete, pin, and reorder actions
- Light, dark, and system appearance modes
- Accent themes and animated background presets

### Task management

- Kanban columns: To Do, In Progress, and Done
- List/table and calendar views
- Pointer- and touch-friendly drag and drop
- Reordering inside a column and moving tasks between columns
- Priority, due dates, tags, subtasks, notes, and focus timers
- Overdue highlighting and completed-task styling
- JSON, CSV, Markdown, and Chrome bookmark exports

### AI and voice workflows

- **Ask Fieldwork** assistant drawer
- Browser Web Speech API voice input
- Gemini natural-language task parsing
- Gemini task breakdown into actionable subtasks
- AI-created tasks with folder, priority, date, and subtasks

### Offline-first synchronization

- Instant localStorage persistence
- Account-scoped local caches
- Optional Supabase Auth with Google, email/password, and email-code login
- Debounced cloud snapshots and safe conflict-aware reconciliation
- PWA install prompt and service-worker caching

### Production observability

- Vercel Speed Insights and Analytics mounted at the application root
- Optional Sentry error monitoring through `VITE_SENTRY_DSN`
- Supabase/Grafana Cloud dashboards for database and infrastructure metrics
- GitHub Actions quality checks for build and regression tests

## Technology stack

| Area | Technology |
| --- | --- |
| UI | React 19, TypeScript, Vite |
| Styling | Tailwind CSS 4, CSS variables, responsive CSS |
| Motion | Motion, Animate UI, GSAP |
| Icons | Lucide React |
| AI | Google Gemini through a Vercel serverless proxy |
| Authentication and sync | Supabase Auth and PostgreSQL |
| Offline support | Vite PWA, Workbox, service worker |
| Hosting | Vercel |

## Run locally

### Requirements

- Node.js `22.12+`
- npm

### Install and start

```bash
git clone https://github.com/mohammedbenbrahim/Fieldwork.git
cd Fieldwork
npm ci
npm run dev
```

Open the local URL printed by Vite.

### Validate the project

```bash
npm run build
npm test
```

To test the production build and PWA behavior locally:

```bash
npm run build
npm run preview
```

## Environment variables

Fieldwork works locally without external services. Copy the example file when enabling optional integrations:

```bash
cp .env.example .env.local
```

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
GEMINI_API_KEY=your-server-side-gemini-key
GEMINI_MODEL=gemini-3.8-flash
```

`GEMINI_API_KEY` must only be configured as a server-side Vercel environment variable. Never prefix it with `VITE_` and never commit a real key.

## Supabase setup

Supabase is optional. To enable account sync:

1. Create a Supabase project and enable the desired Auth providers.
2. Run `supabase-schema.sql`, `supabase-accounts.sql`, and `supabase-user-workspaces.sql` in the Supabase SQL Editor.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to your local or Vercel environment.
4. Restart the dev server or redeploy.

The app keeps local data available when Supabase is unavailable. Export a JSON backup before migrating data between browsers or accounts.

## Gemini setup

The frontend calls `/api/gemini`; the API key is never bundled into the browser. Configure `GEMINI_API_KEY` and optionally `GEMINI_MODEL` in Vercel, then redeploy. The assistant supports task parsing, task breakdown, and voice commands.

## Deploy to Vercel

```bash
npx vercel login
npx vercel deploy --prod
```

Or import the repository in Vercel and set environment variables in **Project Settings → Environment Variables**. Vite outputs the production app to `dist`, while `api/` contains serverless functions.

For production monitoring, configure `VITE_SENTRY_DSN` only when a Sentry project is available. Vercel Speed Insights and Analytics can run without application secrets. Supabase metrics can be connected from **Supabase Dashboard → Integrations → Grafana Cloud Observability Platform**.

## Useful shortcuts

- `Cmd/Ctrl + K` — open search and command palette
- `Cmd/Ctrl + J` — open or close Ask Fieldwork
- `Escape` — close dialogs, menus, or cancel an interaction
- Drag a task card — move or reorder work
- Hold on touch devices — begin a mobile drag

## Project structure

```text
api/                 Vercel serverless API routes
src/components/      Workspace, sidebar, task, settings, and AI UI
src/hooks/           Persistence, sync, timers, and interaction hooks
src/lib/             Supabase, Gemini, and shared client utilities
src/utils/           Backup validation, data migration, and helpers
src/styles.css       Theme tokens, responsive layout, and animations
supabase-*.sql       Database schema, auth sync, and RLS setup
```

## Resume-ready summary

Fieldwork is a production-oriented React/TypeScript productivity workspace demonstrating offline-first state management, responsive mobile UX, accessible drag-and-drop interactions, Supabase authentication and synchronization, PWA caching, server-side Gemini integration, and polished motion design.

## License

This project is maintained as a personal portfolio project. Add a license file before distributing it as an open-source package.
