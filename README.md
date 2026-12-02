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

## Install Fieldwork

On supported Chromium browsers, open Settings and choose **Install App** when offered. On iPhone or iPad, open Fieldwork in Safari, tap **Share**, and choose **Add to Home Screen**. Visit the app online once so its service worker can cache the app for offline use. Use the production site or `npm run build && npm run preview` to test installation and offline loading.

## Enable optional Supabase sync

1. Create a Supabase project and run the complete `supabase-schema.sql` in its SQL Editor as the project owner. Keep its Data API enabled.
2. In Vercel, open **Fieldwork → Settings → Environment Variables** and add these to **Production**. For local testing, add the same settings to an ignored `.env.local` file and restart Vite.

   | Variable | Value |
   | --- | --- |
   | `VITE_SUPABASE_URL` | Supabase project URL, such as `https://<project-ref>.supabase.co` |
   | `VITE_SUPABASE_ANON_KEY` | Supabase publishable key or legacy public `anon` key. Never use a secret or `service_role` key. |

3. Redeploy after saving the environment variables. On the device with the workspace you want to share, open **Settings → Cloud Sync → Generate private sync code**. On the other device, paste the code, choose **Link device**, then **Replace with cloud copy**. Export a backup first if the second device contains data you need.
4. Keep the code private. Anyone holding it can read and update the paired workspace. Disconnecting a device keeps its local data and does not revoke the shared code. To stop sharing an old code, disconnect and generate a new one, pair your devices again, then remove the prior row from Supabase as the project owner.

Local editing works without Supabase or an internet connection. Linked devices push after a short debounce and check for updates every four seconds while visible, on focus, and when back online. When two devices edit the same saved revision, sync pauses and offers a choice between the two snapshots. Export JSON to preserve the local version before choosing if you need both.
# Fieldwork

## Enable email accounts

1. Run `supabase-accounts.sql` in the same Supabase project's SQL Editor. It adds account-owned workspace storage alongside existing private-code workspaces.
2. In Supabase Auth, enable the Email provider and new user sign-ups. In **Email Templates**, set both **Confirm signup** and **Magic Link** bodies to include the one-time token (for example, `<p>Your Fieldwork sign-in code is <strong>{{ .Token }}</strong>.</p>`). This lets an installed app verify the code without opening a different browser.
3. Configure Supabase custom SMTP for addresses outside your Supabase team and production email delivery.
4. On the device with the tasks to keep, open **Settings → Account**, send a code to your email, verify it, and enable account sync. If the device is linked by private code, disconnect that link first. Disconnecting preserves the local copy. Sign in with the same email on each other device, enable account sync there, and select **Use cloud copy**.

Signing out pauses account sync and keeps the local workspace on that browser. Sign back in with the same email to resume it.
