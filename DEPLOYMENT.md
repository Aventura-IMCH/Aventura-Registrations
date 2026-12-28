# Aventura 27 — Deployment & Security Guide (Supabase + Netlify)

Step-by-step instructions to take the **Aventura 27** registration portal live with **Supabase** (database + admin auth) and **Netlify** (hosting), with zero leaked secrets.

---

## 1. Security Readiness Checklist (Already Done in This Repo)

Before you push to GitHub or deploy, verify these safeguards:

- [x] **No API keys or secrets hardcoded** in `src/`, `index.html`, or `dist/`.
- [x] **`.env` files are ignored** by [`.gitignore`](./.gitignore) — only the blank template [`.env.example`](./.env.example) is ever committed.
- [x] **Raw `Event Assets/` ignored** by `.gitignore` (keeps your GitHub repo small; all optimized images and favicons already live in `public/assets/` and `public/`).
- [x] **Production builds disable the local preview fallback** — if Supabase env vars are missing on Netlify, `/admin` will refuse to accept any hardcoded demo password.
- [x] **SPA routing & security headers** configured in [`netlify.toml`](./netlify.toml) (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`).
- [x] **Row Level Security (RLS)** enabled in [`supabase/schema.sql`](./supabase/schema.sql) so public visitors can only submit/manage their own entry via RPC functions — only authenticated admin JWTs can read the full participant list.

> **Important key rule:** In React/Vite apps, `VITE_SUPABASE_ANON_KEY` (the **anon / public** key) is *designed* to be visible to the browser and is safe **because RLS protects your tables**. **Never** put your Supabase `service_role` key anywhere in frontend code, `.env`, or Netlify frontend env vars.

---

## 2. Step-by-Step: Set Up Supabase

### Step 2.1 — Create a project
1. Go to [https://supabase.com](https://supabase.com) and sign in.
2. Click **New project**.
3. Pick your organization, enter a name (e.g. `aventura-27`), set a strong **database password** (save it in a password manager — you won't need it in the frontend), choose the nearest region (e.g. **South Asia — Mumbai**), and click **Create new project**.
4. Wait ~1–2 minutes until the project status is healthy.

### Step 2.2 — Run the database schema
1. In the left sidebar, click **SQL Editor** → **New query**.
2. Open [`supabase/schema.sql`](./supabase/schema.sql), copy its **entire contents**, and paste it into the SQL Editor.
3. Click **Run** (Ctrl/Cmd + Enter).
4. Confirm it succeeds with zero errors.
   - Verify under **Table Editor** that you now have 3 tables:
     - `events` (46 rows seeded across Cultural, Creative, Literary, Online Events, Sports, Athletics, and E-Sports)
     - `participants` (empty)
     - `registrations` (empty)

> **If you already ran an older version of `schema.sql` earlier** that had a `house` column on `participants`, run this one line in SQL Editor first:
> ```sql
> alter table public.participants drop column if exists house;
> ```
> Then re-run the rest of `schema.sql`.

### Step 2.3 — Lock down authentication & create the shared admin login
1. In the left sidebar, click **Authentication** → **Sign In / Providers**.
2. Open **Email** and confirm Email sign-in is **enabled**.
3. Under **Authentication → Sign In / Providers** (or **Auth Settings**), **disable "Allow new users to sign up"** (turn it OFF).
   - *Why this matters:* Your RLS policies trust `authenticated` users as admins. Disabling public sign-ups guarantees **only** the account(s) you manually create can ever sign in and receive an admin JWT.
4. Click **Authentication → Users → Add user → Create new user**.
5. Enter your shared admin email (e.g. `admin@aventura27.in`) and a **strong unique password**.
6. Check **Auto Confirm User** and click **Create user**.

### Step 2.4 — Copy your two public API values
1. Click **Project Settings** (gear icon) → **API**.
2. Copy:
   - **Project URL** (looks like `https://abcdefghijkl.supabase.co`)
   - **`anon` `public` key** (under *Project API keys* — **do NOT copy `service_role`**!)

---

## 3. (Optional) Test Locally With Your Real Supabase DB

1. Copy `.env.example` to `.env`:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Fill in `.env` with your real values:
   ```env
   VITE_SUPABASE_URL=https://YOUR-PROJECT-ID.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR-ANON-PUBLIC-KEY
   ```
3. Restart `npm run dev`.
4. Open `http://localhost:5173/`, submit a test registration, test **Manage entry**, and log into `/admin` with the Supabase admin email and password you created in Step 2.3.
5. Check **Supabase → Table Editor → `participants`** to confirm the row saved!
6. Delete the test row afterwards from `/admin` (click row → **Remove participant**).

---

## 4. Push Cleanly to GitHub (Double-Check Zero Leaks)

If you haven't initialized Git yet:

```powershell
git init
git status
```

**Before running `git add .` or `git commit`, check `git status`:**
- Make sure `.env` is **NOT** listed under untracked/staged files.
- Make sure `node_modules/`, `dist/`, and `Event Assets/` are **NOT** listed.
- Confirm `.env.example` **IS** listed (it only has placeholder text).

Then commit and push to a GitHub repository:

```powershell
git add .
git commit -m "Initial Aventura 27 fest portal"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
git push -u origin main
```

---

## 5. Step-by-Step: Deploy on Netlify

### Step 5.1 — Create a new site from GitHub
1. Sign in at [https://app.netlify.com](https://app.netlify.com).
2. Click **Add new site** → **Import an existing project**.
3. Choose **Deploy with GitHub**, authorize Netlify if prompted, and select your repository.

### Step 5.2 — Verify build settings
Because [`netlify.toml`](./netlify.toml) is already in the repo, Netlify should auto-fill:
- **Build command:** `npm run build`
- **Publish directory:** `dist`

### Step 5.3 — Add environment variables (BEFORE clicking Deploy)
1. Click **Add environment variables** (or later under **Site configuration → Environment variables**).
2. Add these two variables exactly:
   - Key: `VITE_SUPABASE_URL` → Value: your Supabase Project URL
   - Key: `VITE_SUPABASE_ANON_KEY` → Value: your Supabase `anon` `public` key
3. Click **Deploy site**.

> **Note:** Vite embeds `VITE_*` variables at **build time**. If you add or change them later, go to **Deploys → Trigger deploy → Clear cache and deploy site** so the updated values are bundled.

### Step 5.4 — (Optional) Set a clean site name or custom domain
1. Under **Site configuration → Domain management**, rename your default site (e.g. `aventura27.netlify.app`) or attach a custom domain.
2. HTTPS is provisioned automatically by Netlify.

---

## 6. Post-Deploy Verification Checklist

Open your live Netlify URL and test every path:

- [ ] `/` loads with the **Aventura 27** hero, "A" favicon in the browser tab, `All 46` events (starting at 6 cards + **Show more events**), **Organising Committee** credits, **Nexorianz** logo, and **Developed by Yohith T** link.
- [ ] Refreshing directly on `/manage` and `/admin` loads cleanly (no 404 error).
- [ ] Submitting a registration saves cleanly into Supabase and returns an `AV27-XXXXXX` pass code.
- [ ] Opening `/manage` with that roll number + last 4 phone digits lets you add/withdraw an event.
- [ ] Opening `/admin` shows the **Connected to Supabase** label after logging in with your Supabase admin email & password (never a demo password).
- [ ] Clicking **Rules** on mobile scrolls cleanly inside the modal without moving the page behind it.
- [ ] Exporting CSV works in both **By participant** and **By event** views.

---

## 7. Quick Maintenance & Troubleshooting

- **404 when refreshing `/admin` or `/manage`:** Confirm `netlify.toml` is at the repository root and deployed.
- **`Could not load dashboard data` on `/admin`:** Check that `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` match your Supabase project, and trigger a fresh Netlify deploy after saving them.
- **`Supabase is not configured` on `/admin`:** One or both env vars were missing during the Netlify build. Add them under **Site configuration → Environment variables** and redeploy.
- **Need to close an event quickly:** Log into `/admin` → **Event controls** tab → toggle **Open / Closed**.
- **Need to change the shared admin password:** Go to **Supabase → Authentication → Users**, select the admin user, and reset/update the password — no code change or redeploy required.
- **Need to close all registrations:** Toggle events off in `/admin`, or edit `is_open` directly in Supabase Table Editor (`update public.events set is_open = false;`).
- **Need to update an event's rules or add a new event:** Update the row in Supabase **Table Editor → `events`** (and keep `src/data/events.js` in sync if desired).
- **Remove the test row you made during verification:** `/admin` → click row → **Remove participant**.

---

## Credits

- Developed by [Yohith T](https://github.com/Yohith-Programmer101).
- UI refined with **unslop** by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), CC BY 4.0.
