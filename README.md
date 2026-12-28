# WORKFLOW OS

**Work smarter. Track better. Grow together.**

WORKFLOW OS is an internal company attendance, time-tracking, and task verification platform built with React, TypeScript, Tailwind CSS, Framer Motion, and Supabase (PostgreSQL, Auth, Realtime, Storage).

---

## Core Features

### Attendance & Break Engine
- **Server-Authoritative Timestamps:** All check-in, break start/end, and check-out timestamps are recorded in PostgreSQL via `SECURITY DEFINER` RPCs using `now()`.
- **Asia/Kolkata Display:** Stored in UTC (`TIMESTAMPTZ`), displayed in `Asia/Kolkata` (`IST`).
- **Duplicate & Invalid State Prevention:** Partial unique indexes block duplicate open check-ins and duplicate active breaks; check-out is blocked while on an active break.
- **Net Working Time Formula:** `Net = (Check Out - Check In) - Total Break Duration`.
- **Late & Half-Day Rules:** Configurable in Admin Company Settings.
- **Correction Requests:** Employees can submit correction requests; Admins approve/reject with automatic duration recalculation.

### Task Management, Time Tracking & Mandatory Verification
- **Role-Isolated Access:** Admins create, edit, assign, and verify tasks. Employees accept tasks, run a single active server-backed timer, and submit proof.
- **Attendance-Aware Timer:** Task timers require an active check-in, cannot run during breaks, auto-pause on break start (configurable), and recover automatically across browser refreshes.
- **Mandatory Verification Gate:** No task can become `Verified` without an Admin `review_task` decision (`Approve & Verify`, `Request Revision`, or `Reject with Reason`). Full submission and review revision history is preserved immutably.

### Realtime Notifications, Analytics & Exports
- Supabase Realtime subscriptions on `notifications` with live unread badge and toast alerts.
- Recharts analytics for team working hours, task durations, and status distribution.
- CSV exports for attendance reports, personal attendance history, and task analytics.

---

## Tech Stack
- **Frontend:** React 19, TypeScript (strict), Vite, Tailwind CSS v4, Framer Motion, Lucide React, Recharts, React Hook Form, Zod, date-fns, date-fns-tz, Sonner, React Router.
- **Backend:** Supabase (PostgreSQL, Auth, Realtime, Private Storage).

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in your Supabase project URL and anon key:
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

3. **Apply Database Migrations:**
   Run the SQL files in `supabase/migrations/` in order inside your Supabase SQL Editor (or via `supabase db push`):
   1. `supabase/migrations/001_initial_schema.sql`
   2. `supabase/migrations/002_rls_policies.sql`
   3. `supabase/migrations/003_functions.sql`
   4. `supabase/migrations/004_storage_and_realtime.sql`

4. **Bootstrap First Admin:**
   Create your first account on the `/login` page. The `handle_new_user` database trigger automatically assigns `admin` to the first registered user and `employee` to all subsequent users.

5. **Run Development Server:**
   ```bash
   npm run dev
   ```

---

## Production Build & Deployment (Vercel)

1. Run local checks:
   ```bash
   npx tsc --noEmit
   npm run lint
   npm run build
   ```
2. Push the repository to GitHub.
3. Import the repository in **Vercel**:
   - Framework Preset: `Vite`
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Environment Variables: Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (never add `SUPABASE_SERVICE_ROLE_KEY` to frontend env).
4. Add a `vercel.json` SPA rewrite if needed for client-side routing.

---

## Database Backup & Recovery Procedure

1. **Automated Backups (Supabase):** Enable Daily Backups / Point-in-Time Recovery (PITR) in Supabase Project Settings -> Database -> Backups.
2. **Manual Logical Backup:**
   ```bash
   pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner --no-privileges -f workflow_os_backup_$(date +%F).dump
   ```
3. **Recovery:**
   - Provision a clean PostgreSQL/Supabase instance.
   - Restore schema and data via `pg_restore --no-owner --no-privileges -d "$TARGET_DB_URL" workflow_os_backup_YYYY-MM-DD.dump`, or replay `supabase/migrations/001..004` followed by data import.
