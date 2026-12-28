-- ============================================================================
-- WORKFLOW OS — 002_rls_policies.sql
-- Row Level Security policies for strict role and ownership isolation
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND is_active = true
  );
$$;

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.breaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_correction_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_time_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- 1. PROFILES
CREATE POLICY profiles_select_authenticated ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_admin() OR is_active = true);

CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.is_admin())
  WITH CHECK (id = auth.uid() OR public.is_admin());

-- 2. COMPANY SETTINGS
CREATE POLICY company_settings_select ON public.company_settings
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY company_settings_admin_write ON public.company_settings
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 3. ATTENDANCE (Mutations via SECURITY DEFINER RPCs only)
CREATE POLICY attendance_select_own_or_admin ON public.attendance
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

-- 4. BREAKS (Mutations via SECURITY DEFINER RPCs only)
CREATE POLICY breaks_select_own_or_admin ON public.breaks
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

-- 5. ATTENDANCE CORRECTION REQUESTS
CREATE POLICY corrections_select_own_or_admin ON public.attendance_correction_requests
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY corrections_insert_own ON public.attendance_correction_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND status = 'pending'
    AND EXISTS (
      SELECT 1 FROM public.attendance a
      WHERE a.id = attendance_id AND a.user_id = auth.uid()
    )
  );

-- 6. TASKS
CREATE POLICY tasks_select_assigned_or_admin ON public.tasks
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.task_assignments ta
      WHERE ta.task_id = tasks.id
        AND ta.employee_id = auth.uid()
        AND ta.is_active = true
    )
  );

CREATE POLICY tasks_admin_insert ON public.tasks
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() AND created_by = auth.uid());

CREATE POLICY tasks_admin_update ON public.tasks
  FOR UPDATE TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY tasks_admin_delete ON public.tasks
  FOR DELETE TO authenticated
  USING (public.is_admin());

-- 7. TASK ASSIGNMENTS
CREATE POLICY task_assignments_select_own_or_admin ON public.task_assignments
  FOR SELECT TO authenticated
  USING (employee_id = auth.uid() OR public.is_admin());

CREATE POLICY task_assignments_admin_write ON public.task_assignments
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 8. TASK TIME LOGS (Mutations via SECURITY DEFINER RPCs only)
CREATE POLICY task_time_logs_select_own_or_admin ON public.task_time_logs
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin());

-- 9. TASK SUBMISSIONS (Immutable; created via submit_task RPC)
CREATE POLICY task_submissions_select_own_or_admin ON public.task_submissions
  FOR SELECT TO authenticated
  USING (
    submitted_by = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.task_assignments ta
      WHERE ta.task_id = task_submissions.task_id
        AND ta.employee_id = auth.uid()
        AND ta.is_active = true
    )
  );

-- 10. TASK REVIEWS (Immutable; created via review_task RPC)
CREATE POLICY task_reviews_select_assigned_or_admin ON public.task_reviews
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.task_assignments ta
      WHERE ta.task_id = task_reviews.task_id
        AND ta.employee_id = auth.uid()
        AND ta.is_active = true
    )
  );

-- 11. NOTIFICATIONS
CREATE POLICY notifications_select_own ON public.notifications
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY notifications_update_own ON public.notifications
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 12. ANNOUNCEMENTS
CREATE POLICY announcements_select_all ON public.announcements
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY announcements_admin_write ON public.announcements
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 13. ACTIVITY LOGS (Immutable; written by SECURITY DEFINER RPCs)
CREATE POLICY activity_logs_select_own_or_admin ON public.activity_logs
  FOR SELECT TO authenticated
  USING (actor_id = auth.uid() OR public.is_admin());
