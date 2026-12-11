# Penny

A responsive, INR-only personal spending tracker. React + TypeScript + Vite, Supabase Auth/Postgres, Vercel hosting.

## Run

`npm install`, then `npm run dev`. `npm run build` checks TypeScript and creates `dist`. `npm test` checks money parsing, historical month filtering, aggregation, and safe CSV serialization.

Without the Supabase environment variables, the app clearly runs as a browser-local **sample workspace**. This is not cross-device storage and must not be used as the only copy of real financial records. Demo data never transfers into a cloud account automatically.

## Activate private cloud sync

1. Create/select a Supabase project and run `supabase/schema.sql` once using its SQL editor or a migration tool. This creates owner-scoped row-level security, composite ownership foreign keys, initialization, recurring posting, and realtime publication.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel for production. Use the public publishable/anon key, **never** the service-role or secret key. For local development, copy `.env.example` to `.env.local` and set the same values.
3. In Supabase Authentication URL Configuration, set Site URL to the Vercel production URL and allow that URL as an email redirect destination. Add `http://127.0.0.1:5173` for local development if needed. Enable email authentication and configure production email delivery.
4. Redeploy on Vercel. Sign in with the same email on phone and laptop. New accounts start empty with default categories.
5. Verify with two separate browser sessions: add/edit an expense on one and observe it on the other; then sign in to a second account and confirm that the first account's records cannot be read or changed.

## Behavior

- Expenses store integer paise, user-selected calendar dates, payment method, category, and notes. Records have no expiry. Search all history to retrieve old years; the normal view filters by selected month.
- Custom categories include 16 icons and 8 colors. A used category must be reassigned before deletion. Each month has one optional total budget.
- Sign in with email and password. For first use or password recovery, open a one-time email link in the intended browser. While signed in, open My account → Set or change password. Passwords go directly to Supabase Auth. Signing out affects the current session only.
- On iPhone, open the production site in Safari → Share → Add to Home Screen → Open as Web App → Add. Launch Penny from its icon and sign in there. The standalone app still needs internet access. Run `npm run icons` when the source logo changes.
- Cloud writes are confirmed by the database. Realtime updates, focus and reconnect refreshes keep devices up to date. The foreground fallback refresh runs every five minutes while subscribed and every 15 seconds while disconnected from Realtime. Offline cloud entry is intentionally disabled; the currently loaded view remains readable. Simultaneous edits to the same record are last-write-wins.
- Monthly recurring entries are posted transactionally when the signed-in app loads/refreshes. Row locking and unique recurrence dates prevent duplicates across devices. Missed months are caught up, including month-end clamping (January 31 → February 28 → March 31). There is no unattended background scheduler. Paused schedules can be resumed with a new next due date to skip old periods.
- CSV exports include all expenses across all dates. Keep regular exports/backups and maintain the hosting/database account; application retention does not replace provider backups.

## Deployment

`vercel deploy --prod` uses `vercel.json`. Supabase setup and multi-device authentication tests must be complete before claiming production sync is ready.

No income tracking, bank connections, or AI services are used.
