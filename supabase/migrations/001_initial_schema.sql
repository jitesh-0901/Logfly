-- ============================================================================
-- WORKFLOW OS — 001_initial_schema.sql
-- Core PostgreSQL schema, constraints, partial unique indexes, and triggers
-- ============================================================================

-- 1. PROFILES
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'employee' CHECK (role IN ('admin', 'employee')),
  job_title TEXT NOT NULL DEFAULT 'Team Member',
  department TEXT NOT NULL DEFAULT 'General',
  phone TEXT,
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_is_active ON public.profiles(is_active);

-- 2. COMPANY SETTINGS
CREATE TABLE IF NOT EXISTS public.company_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name TEXT NOT NULL DEFAULT 'Logfly',
  work_start_time TIME NOT NULL DEFAULT '09:30:00',
  work_end_time TIME NOT NULL DEFAULT '18:30:00',
  late_threshold_minutes INTEGER NOT NULL DEFAULT 15 CHECK (late_threshold_minutes >= 0 AND late_threshold_minutes <= 240),
  half_day_threshold_minutes INTEGER NOT NULL DEFAULT 240 CHECK (half_day_threshold_minutes >= 60 AND half_day_threshold_minutes <= 600),
  auto_pause_task_on_break BOOLEAN NOT NULL DEFAULT true,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  updated_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ensure a default settings row exists
INSERT INTO public.company_settings (company_name)
SELECT 'Logfly'
WHERE NOT EXISTS (SELECT 1 FROM public.company_settings);

-- 3. ATTENDANCE
CREATE TABLE IF NOT EXISTS public.attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  work_date DATE NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Kolkata')::DATE,
  check_in_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  check_out_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'checked_in' CHECK (status IN ('checked_in', 'on_break', 'checked_out')),
  gross_seconds INTEGER NOT NULL DEFAULT 0 CHECK (gross_seconds >= 0),
  break_seconds INTEGER NOT NULL DEFAULT 0 CHECK (break_seconds >= 0),
  net_seconds INTEGER NOT NULL DEFAULT 0 CHECK (net_seconds >= 0),
  is_late BOOLEAN NOT NULL DEFAULT false,
  is_half_day BOOLEAN NOT NULL DEFAULT false,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_attendance_checkout_after_checkin CHECK (check_out_at IS NULL OR check_out_at >= check_in_at)
);

-- Block duplicate open attendance per employee
CREATE UNIQUE INDEX IF NOT EXISTS uq_attendance_open_user
  ON public.attendance(user_id)
  WHERE check_out_at IS NULL;

-- One attendance record per employee per IST work date
CREATE UNIQUE INDEX IF NOT EXISTS uq_attendance_user_work_date
  ON public.attendance(user_id, work_date);

CREATE INDEX IF NOT EXISTS idx_attendance_user_date ON public.attendance(user_id, work_date DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_work_date ON public.attendance(work_date DESC);

-- 4. BREAKS
CREATE TABLE IF NOT EXISTS public.breaks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attendance_id UUID NOT NULL REFERENCES public.attendance(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  break_type TEXT NOT NULL DEFAULT 'short' CHECK (break_type IN ('short', 'lunch', 'personal')),
  start_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  end_at TIMESTAMPTZ,
  duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_breaks_end_after_start CHECK (end_at IS NULL OR end_at >= start_at)
);

-- Block duplicate active break per employee
CREATE UNIQUE INDEX IF NOT EXISTS uq_breaks_active_user
  ON public.breaks(user_id)
  WHERE end_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_breaks_attendance_id ON public.breaks(attendance_id);
CREATE INDEX IF NOT EXISTS idx_breaks_user_id ON public.breaks(user_id, start_at DESC);

-- 5. ATTENDANCE CORRECTION REQUESTS
CREATE TABLE IF NOT EXISTS public.attendance_correction_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attendance_id UUID NOT NULL REFERENCES public.attendance(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  requested_check_in TIMESTAMPTZ NOT NULL,
  requested_check_out TIMESTAMPTZ,
  reason TEXT NOT NULL CHECK (char_length(trim(reason)) >= 5),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES public.profiles(id),
  review_notes TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_correction_checkout_after_checkin CHECK (requested_check_out IS NULL OR requested_check_out >= requested_check_in)
);

CREATE INDEX IF NOT EXISTS idx_corrections_user ON public.attendance_correction_requests(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_corrections_status ON public.attendance_correction_requests(status);

-- 6. TASKS
CREATE TABLE IF NOT EXISTS public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  description TEXT NOT NULL DEFAULT '',
  instructions TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High', 'Urgent')),
  status TEXT NOT NULL DEFAULT 'Assigned' CHECK (
    status IN (
      'Assigned',
      'Accepted',
      'In Progress',
      'Paused',
      'Submitted',
      'Under Review',
      'Revision Required',
      'Verified',
      'Rejected'
    )
  ),
  start_date DATE,
  deadline TIMESTAMPTZ,
  estimated_minutes INTEGER CHECK (estimated_minutes IS NULL OR estimated_minutes > 0),
  actual_seconds INTEGER NOT NULL DEFAULT 0 CHECK (actual_seconds >= 0),
  reference_links JSONB NOT NULL DEFAULT '[]'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by UUID NOT NULL REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tasks_status ON public.tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_priority ON public.tasks(priority);
CREATE INDEX IF NOT EXISTS idx_tasks_deadline ON public.tasks(deadline);

-- 7. TASK ASSIGNMENTS
CREATE TABLE IF NOT EXISTS public.task_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_by UUID NOT NULL REFERENCES public.profiles(id),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  accepted_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true
);

-- One active assignee per task
CREATE UNIQUE INDEX IF NOT EXISTS uq_task_assignments_active
  ON public.task_assignments(task_id)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_task_assignments_employee ON public.task_assignments(employee_id, is_active);

-- 8. TASK TIME LOGS
CREATE TABLE IF NOT EXISTS public.task_time_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  attendance_id UUID REFERENCES public.attendance(id) ON DELETE SET NULL,
  start_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  end_at TIMESTAMPTZ,
  duration_seconds INTEGER NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0),
  stop_reason TEXT CHECK (stop_reason IN ('manual_pause', 'break_auto_pause', 'check_out', 'submitted', 'session_expired')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_time_log_end_after_start CHECK (end_at IS NULL OR end_at >= start_at)
);

-- Strictly one active task timer per employee
CREATE UNIQUE INDEX IF NOT EXISTS uq_task_time_logs_active_user
  ON public.task_time_logs(user_id)
  WHERE end_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_task_time_logs_task ON public.task_time_logs(task_id, start_at DESC);
CREATE INDEX IF NOT EXISTS idx_task_time_logs_user ON public.task_time_logs(user_id, start_at DESC);

-- 9. TASK SUBMISSIONS
CREATE TABLE IF NOT EXISTS public.task_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  submitted_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  revision_number INTEGER NOT NULL DEFAULT 1 CHECK (revision_number >= 1),
  remarks TEXT NOT NULL CHECK (char_length(trim(remarks)) >= 3),
  proof_links JSONB NOT NULL DEFAULT '[]'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  actual_seconds_at_submission INTEGER NOT NULL DEFAULT 0 CHECK (actual_seconds_at_submission >= 0),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_task_submissions_revision
  ON public.task_submissions(task_id, revision_number);

CREATE INDEX IF NOT EXISTS idx_task_submissions_task ON public.task_submissions(task_id, submitted_at DESC);

-- 10. TASK REVIEWS
CREATE TABLE IF NOT EXISTS public.task_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES public.task_submissions(id) ON DELETE CASCADE,
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES public.profiles(id),
  decision TEXT NOT NULL CHECK (decision IN ('approved', 'revision_required', 'rejected')),
  feedback TEXT NOT NULL CHECK (char_length(trim(feedback)) >= 2),
  reviewed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_task_reviews_task ON public.task_reviews(task_id, reviewed_at DESC);
CREATE INDEX IF NOT EXISTS idx_task_reviews_submission ON public.task_reviews(submission_id);

-- 11. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (
    type IN (
      'task_assigned',
      'task_accepted',
      'task_submitted',
      'task_approved',
      'revision_requested',
      'task_rejected',
      'deadline_approaching',
      'task_overdue',
      'attendance_reminder',
      'announcement'
    )
  ),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  related_task_id UUID REFERENCES public.tasks(id) ON DELETE SET NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);

-- 12. ANNOUNCEMENTS
CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  content TEXT NOT NULL CHECK (char_length(trim(content)) >= 2),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'important', 'urgent')),
  created_by UUID NOT NULL REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_announcements_created ON public.announcements(created_at DESC);

-- 13. ACTIVITY LOGS (AUDIT TRAIL)
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON public.activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_actor ON public.activity_logs(actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_entity ON public.activity_logs(entity_type, entity_id);

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Generic updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_company_settings_updated_at
  BEFORE UPDATE ON public.company_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_attendance_updated_at
  BEFORE UPDATE ON public.attendance
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_tasks_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-create profile on auth.users signup.
-- First user in the workspace becomes admin; subsequent signups default to employee.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
  v_full_name TEXT;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles) THEN
    v_role := 'admin';
  ELSE
    v_role := 'employee';
  END IF;

  v_full_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    split_part(NEW.email, '@', 1)
  );

  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (NEW.id, NEW.email, v_full_name, v_role)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Prevent non-admins from escalating their own role, email, or active status
CREATE OR REPLACE FUNCTION public.protect_profile_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_admin BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin' AND is_active = true
  ) INTO v_is_admin;

  IF NOT COALESCE(v_is_admin, false) AND auth.uid() IS NOT NULL THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.is_active IS DISTINCT FROM OLD.is_active
       OR NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'Forbidden: only admins may modify role, active status, or email';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_columns();
