# Aventura 27 — Registration & Admin Portal

Inter-house cultural, creative, literary, and sports fest registration site built with React, Vite, Tailwind CSS, and Supabase.

## Features

- **Registration Form (`/`)**
  - Clean participant details form (name, roll number, phone, email, batch/year, and division for sports).
  - House allocation is handled later by admins.
  - Full catalog of 46 events across **Cultural & Stage**, **Creative & Fine Arts**, **Literary & Quiz**, **Online Events**, **Sports — Major**, **Sports — Minor**, **Athletics**, and **E-Sports**.
  - Rules & slot limits modal on every event card (drawn from your event brief and the Sports Events Rules PDF).
  - Optional team name and teammate list for duo/team events.
  - Confirmation pass with copyable pass code and print-to-PDF support.
- **Manage Entry (`/manage`)**
  - Participants look up their registration using **Roll Number + last 4 digits of Phone Number** to add new events or withdraw from existing ones.
- **Shared Admin Dashboard (`/admin`)**
  - Protected via Supabase Auth (email/password).
  - KPI summary cards (unique participants, total entries, today signups, top event).
  - Entries-by-category bar chart and most-active-events list.
  - Searchable/filterable **By participant** table with a detail slide-over drawer.
  - **By event** coordinator view with per-event CSV export.
  - **Event controls** tab to open or close registrations live.

## Quick Start (Local Preview)

```bash
npm install
npm run dev
```

Without Supabase keys configured yet, the app automatically runs in **local preview mode** (stores data in `localStorage`).
- Preview admin password: `aventura27`

## Connect Supabase (Production)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query**, paste the full contents of [`supabase/schema.sql`](./supabase/schema.sql), and click **Run**.
   - Creates `events`, `participants`, and `registrations` tables.
   - Enables Row Level Security (only authenticated admins can read the full participant list).
   - Creates atomic RPC functions for public registration, lookup, and event add/withdraw.
   - Seeds all 46 events.
3. Open **Authentication → Users → Add user** and create your single shared admin account (email + password).
4. Copy `.env.example` to `.env` and fill in your credentials from **Project Settings → API**:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-public-key
   ```
5. Restart `npm run dev` (or add the same two environment variables on Vercel / Netlify).

## Credits

- Developed by [Yohith T](https://github.com/Yohith-Programmer101).
- Design direction refined with **unslop** by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), CC BY 4.0.
- Brand wordmark, masquerade reference imagery, and sports rules sourced from `Event Assets/`.
