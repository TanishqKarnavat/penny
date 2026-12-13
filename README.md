# Penny

A responsive, INR-only personal spending tracker. React + TypeScript + Vite, Supabase Auth/Postgres, Vercel hosting.

## Run

`npm install`, then `npm run dev`. `npm run build` checks TypeScript and creates `dist`. `npm test` checks money parsing, historical month filtering, aggregation, and safe CSV serialization.

Without the Supabase environment variables, the app clearly runs as a browser-local **sample workspace**. This is not cross-device storage and must not be used as the only copy of real financial records. Demo data never transfers into a cloud account automatically.

## Activate private cloud sync

1. For a new Supabase project, run `supabase/schema.sql`, then `supabase/hybrid.sql` once in the SQL editor. For an existing pre-hybrid installation, back up all four tables and apply only `supabase/hybrid.sql` in a single transaction before deploying. This adds change tracking, conditional writes and a read-only database size function. Existing tracker rows keep their IDs and values.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel for production. Use the public publishable/anon key, **never** the service-role or secret key. For local development, copy `.env.example` to `.env.local` and set the same values.
3. In Supabase Authentication URL Configuration, set Site URL to the Vercel production URL and allow that URL as an email redirect destination. Add `http://127.0.0.1:5173` for local development if needed. Enable email authentication and configure production email delivery.
4. In Supabase Auth, provision the owner account and turn off **Allow new users to sign up**. Penny requests email links for existing accounts only. Redeploy on Vercel and sign in with the same account on phone and laptop.
5. Verify with two separate browser sessions: add/edit an expense on one and observe it on the other; then sign in to a second account and confirm that the first account's records cannot be read or changed.

## Behavior

- Expenses store integer paise, user-selected calendar dates, payment method, category, and notes. Records have no expiry. Search all history to retrieve old years; the normal view filters by selected month.
- Custom categories include 16 icons and 8 colors. A used category must be reassigned before deletion. Each month has one optional total budget.
- Sign in with email and password. For first use or password recovery, open a one-time email link in the intended browser. While signed in, open My account → Set or change password. Passwords go directly to Supabase Auth. Signing out affects the current session only.
- On iPhone, open the production site in Safari → Share → Add to Home Screen → Open as Web App → Add. Launch Penny from its icon and sign in online. Wait for Storage & sync to show offline access ready. Run `npm run icons` when the source logo changes.
- Each signed-in device downloads history once, then reads changed records and deleted IDs using an account-scoped cursor. Supabase holds the complete shared history. A private index keeps one revision per record ID, including deleted IDs. Realtime, focus and reconnect trigger checks. The foreground fallback checks every five minutes while subscribed and once a minute when Realtime is disconnected.
- IndexedDB holds one account-specific copy and a durable queue. Pending edits stay on this device until synced. Keep Penny open online to finish syncing. Resolve conflicts from My account before signing out. Sign-out clears the synced device copy. Browser storage can be evicted or cleared and is accessible to someone with access to the unlocked browser profile. Use only on trusted devices.
- Production builds cache public app files for offline launch. The service worker ignores API traffic and links with query parameters. Use `npm run build` and `npx vite preview` for offline testing. The development server does not register a worker.
- Insights includes a monthly and yearly spending heatmap with a daily breakdown. My account shows the project database size against the Free plan's 500 MB allowance. The local estimate uses JSON bytes for the journal, excluding browser overhead and app files.
- Monthly recurring entries are posted transactionally when the signed-in app loads/refreshes. Row locking and unique recurrence dates prevent duplicates across devices. Missed months are caught up, including month-end clamping (January 31 → February 28 → March 31). There is no unattended background scheduler. Paused schedules can be resumed with a new next due date to skip old periods.
- CSV exports include all expenses across all dates. Keep regular exports/backups and maintain the hosting/database account; application retention does not replace provider backups.

## Deployment

`vercel deploy --prod` uses `vercel.json`. Supabase setup and multi-device authentication tests must be complete before claiming production sync is ready.

No income tracking, bank connections, or AI services are used.
