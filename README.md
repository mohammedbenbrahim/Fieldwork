# Fieldwork

Fieldwork is a browser-local task workspace with Kanban, table, and calendar views. Create workspaces and nested project pages, then manage tasks, checklists, due dates, tags, and Markdown notes.

## Local development

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
npm run build
```

Open the Local URL printed by Vite. Press Cmd/Ctrl + K to search across workspaces. Drag a card to move it between lanes or drag the grip on a table row to reorder it. On touch devices, hold a card for 230 ms before dragging. Move immediately to scroll or swipe. With a card title focused, use Alt + Left or Right to switch columns and Alt + Up or Down to reorder. Press Escape to cancel a drag. A drop immediately saves the new task array order and status.

Use the sidebar to browse the current workspace. Notes shows tasks with notes, Events lists dated tasks, and Calendar includes unscheduled work. Star a page to pin it. Favorites sync with workspace data. Recent pages and collapsed sections are per-device preferences.

Settings includes JSON export, backup restoration, and sample data removal. Data is saved per browser profile and site origin. Export a backup from one browser or origin and import it into another to transfer data.

## Vercel

```sh
npx --yes vercel login
npx --yes vercel deploy --prod
```

The Vite build outputs to `dist`. The included Vercel configuration routes direct page requests to the SPA entry point. Local mode needs no database or environment variables. Production navigation uses a network-first public shell with an offline fallback. Hashed bundles and build icons use a bounded cache-first store. Auth, API responses, and workspace snapshots are excluded from the worker cache. Test offline behavior with a production build after the first successful online load.

## Source layout

- `src/components` contains the view, navigation, and editor components.
- `src/types` defines the persisted schema.
- `src/hooks/useDatabase.ts` owns browser persistence and theme application.
- `src/utils/data.ts` defines demo data, backup validation, and task ordering.

## Install Fieldwork

On supported Chromium browsers, open Settings and choose **Install App** when offered. On iPhone or iPad, open Fieldwork in Safari, tap **Share**, and choose **Add to Home Screen**. Visit the app online once so its service worker can cache the app for offline use. Use the production site or `npm run build && npm run preview` to test installation and offline loading.

## Enable optional Supabase sync

Fieldwork stores complete JSON snapshots, including pages, tasks, and subtasks, in two owner-scoped tables. **Before upgrading**, export a JSON backup on each device, especially if you use a legacy sync code or have pending edits.

1. Run both `supabase-accounts.sql` and `supabase-schema.sql` as the project owner. Both scripts are repeatable. Direct deletes are disabled. The SQL functions run with caller privileges.
2. Set `VITE_SUPABASE_URL` to the HTTPS project origin and `VITE_SUPABASE_ANON_KEY` to a publishable key or legacy public anon key. Keep private keys out of browser configuration. Redeploy after changing variables.
3. Enable email accounts below. To use a private code, sign in with the same account on every device. In Account, open **Advanced / Legacy sync code** to generate a code or link another device. Linking replaces its workspace.

### Existing code-only rows

The upgrade preserves legacy rows with a null owner and denies access to them. To start fresh with a trusted local copy, disconnect the old pairing, sign in and enable account sync. If the cloud row is the only copy, the project administrator must independently verify the owner and assign their Auth UUID to that specific `workspaces_sync.owner_id` before reconnecting. Never assign all unowned rows to the first user who signs in.

Local edits save after 350 ms or on page hide. Cloud writes wait 500 ms after edits. Active clients also reconcile on focus, reconnect and every 30 seconds. When revisions conflict, export a backup before choosing either snapshot. Sign-out clears local workspace data, navigation history, sync pairing and timer state, including unsynced edits. Browser storage is not encrypted.

## Enable email accounts

1. Apply both scripts described above.
2. In Supabase Auth, enable the Email provider and new user sign-ups. In **Email Templates**, set both **Confirm signup** and **Magic Link** bodies to include the one-time token (for example, `<p>Your Fieldwork sign-in code is <strong>{{ .Token }}</strong>.</p>`). This lets an installed app verify the code without opening a different browser.
3. Configure Supabase custom SMTP for addresses outside your Supabase team and production email delivery.
4. On the device with the tasks to keep, open **Settings → Account**, send a code to your email, verify it, and enable account sync. If the device is linked by private code, disconnect that link first. Disconnecting preserves the local copy. Sign in with the same email on each other device, enable account sync there, and select **Use cloud copy**.

## Regression checks

Run `npm test` for backup validation, URL handling, task moves and simulated browser session cleanup. Run `npm run build` for type checks and the installable app.

For policy checks, use a **new disposable local PostgreSQL database**. The fixture creates test roles and a mock Auth schema. Never run the fixture against a Supabase project.

```sh
psql -v ON_ERROR_STOP=1 -d fieldwork_test -f tests/local-auth-fixture.sql -f supabase-schema.sql -f supabase-accounts.sql -f tests/rls.sql
```
