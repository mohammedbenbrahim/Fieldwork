# Fieldwork

Fieldwork is a browser-local task workspace with Kanban, table, and calendar views. Create workspaces and nested project pages, then manage tasks, checklists, due dates, tags, and Markdown notes.

## Local development

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
npm run build
```

Open the Local URL printed by Vite. Press Cmd/Ctrl + K to search across workspaces. Drag a card to move it between lanes or drag the grip on a table row to reorder it. On touch devices, use the task drawer or table status field to move a task to another lane.

Settings includes JSON export, backup restoration, and sample data removal. Data is saved per browser profile and site origin. Export a backup from one browser or origin and import it into another to transfer data.

## Vercel

```sh
npx --yes vercel login
npx --yes vercel deploy --prod
```

The Vite build outputs to `dist`. The included Vercel configuration routes direct page requests to the SPA entry point. The app requires no server, database, or environment variables.

## Source layout

- `src/components` contains the view, navigation, and editor components.
- `src/types` defines the persisted schema.
- `src/hooks/useDatabase.ts` owns browser persistence and theme application.
- `src/utils/data.ts` defines demo data, backup validation, and task ordering.
