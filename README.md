# Penny

Penny is a personal expense tracker for Indian rupees. Log a purchase on your phone, review the month on your laptop, and see which categories account for the most spending. You can use it without connecting a bank account or tracking income.

## What you can do

- **Record a purchase** with its amount, date, category, payment method and an optional note. Penny stores amounts in paise.
- **Track trips and projects** with a separate budget across dates. Open Trackers, create a tracker and choose Add existing to group past purchases. Each expense still counts once in its original month.
- **Explore your spending** with category breakdowns, monthly trends and a yearly heatmap. Select a day to see the purchases behind the total.
- **Plan for regular costs** with a monthly budget and recurring expenses. Penny adds due entries when you open or refresh it online.
- **Make it yours** with custom categories, icons, colours and dark mode.
- **Look back** by searching across all months or exporting your expense history as a CSV.

## How offline use works

Once you've signed in and synced online, you can record expenses without a connection. For example, log ₹80 for a ride while you're offline. Penny saves it on that device and sends it to your Supabase project when you reopen the app online. Your laptop then downloads the change.

Open **My account → Storage & sync** to see pending changes, review conflicts or check storage use. Wait for pending changes to reach zero before clearing browser data or switching devices.

## Try the demo

With Node.js and npm installed, run the following in a fresh checkout without Supabase environment variables.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. The demo uses sample data saved in that browser. Demo entries stay separate from a signed-in account.

## Run your own private tracker

Penny uses React, TypeScript, Vite and Recharts. IndexedDB stores the device copy. Supabase handles authentication, PostgreSQL storage and live updates.

1. Create your own Supabase project. In the SQL editor, run `supabase/schema.sql`, `supabase/hybrid.sql` and `supabase/trackers.sql` in order, once each. For an existing installation, back up the database first and apply only the missing scripts in order.
2. Enable email authentication, create your owner account in Supabase Auth and turn off **Allow new users to sign up** for a personal deployment. Penny sends sign-in links to existing accounts only.
3. Copy `.env.example` to `.env.local`. Set `VITE_SUPABASE_URL` to your project URL and `VITE_SUPABASE_ANON_KEY` to your publishable or legacy anon key. Vite exposes these values to the browser. Keep secret and service-role keys out of the frontend and Git.
4. Deploy the project on Vercel with the same two environment variables. Set the Supabase Auth Site URL and allowed redirects to your deployment URL. Allow `http://127.0.0.1:5173` for local development if needed.
5. Sign in on both devices with the same account. Add a test expense on one and confirm it appears on the other. You can set or change your password under **My account**.

### Install on iPhone

Open your deployment in Safari, tap **Share → Add to Home Screen**, enable **Open as Web App** if shown, and tap **Add**. Launch Penny from its icon while online and wait for **Offline access ready**.

### Privacy and backups

Use Penny on trusted devices. Someone with access to an unlocked browser profile may be able to read its local records. Supabase stores the shared history. Keep independent database backups. The CSV export covers expenses only and omits budgets and recurring schedules.

## Development

| Command | Purpose |
| --- | --- |
| `npm test` | Run tests for amounts, authentication, data isolation, sync, offline caching and charts |
| `npm run build` | Type-check and create the production build with its service worker |
| `npx vite preview` | Preview the build locally and test offline launch |
| `npm run icons` | Regenerate app icons after editing the logo |
