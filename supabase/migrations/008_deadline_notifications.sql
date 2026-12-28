-- ============================================================================
-- LOGFLY — 008_deadline_notifications.sql
-- Automatic deadline approaching (within 24h) & overdue task notifications
-- Notifies both the assigned Employee and all active Admins (idempotent)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.check_and_notify_deadlines()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := now();
  v_count INTEGER := 0;
  v_task RECORD;
  v_admin RECORD;
  v_type TEXT;
  v_title TEXT;
  v_msg TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RETURN 0;
  END IF;

  FOR v_task IN
    SELECT
      t.id,
      t.title,
      t.deadline,
      ta.employee_id,
      p.full_name AS employee_name
    FROM public.tasks t
    LEFT JOIN public.task_assignments ta
      ON ta.task_id = t.id AND ta.is_active = true
    LEFT JOIN public.profiles p
      ON p.id = ta.employee_id
    WHERE t.deadline IS NOT NULL
      AND t.status NOT IN ('Verified', 'Rejected')
      AND t.deadline <= (v_now + interval '24 hours')
  LOOP
    IF v_task.deadline <= v_now THEN
      v_type := 'task_overdue';
      v_title := 'Task Overdue';
      v_msg := '"' || v_task.title || '" has passed its deadline.';
    ELSE
      v_type := 'deadline_approaching';
      v_title := 'Deadline Approaching';
      v_msg := '"' || v_task.title || '" is due within 24 hours.';
    END IF;

    -- Notify assigned employee (at most once per 24h per type)
    IF v_task.employee_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.notifications n
      WHERE n.user_id = v_task.employee_id
        AND n.related_task_id = v_task.id
        AND n.type = v_type
        AND n.created_at > (v_now - interval '24 hours')
    ) THEN
      PERFORM public.create_notification(
        v_task.employee_id,
        v_type,
        v_title,
        v_msg,
        v_task.id
      );
      v_count := v_count + 1;
    END IF;

    -- Notify all active admins (at most once per 24h per type)
    FOR v_admin IN SELECT id FROM public.profiles WHERE role = 'admin' AND is_active = true LOOP
      IF NOT EXISTS (
        SELECT 1 FROM public.notifications n
        WHERE n.user_id = v_admin.id
          AND n.related_task_id = v_task.id
          AND n.type = v_type
          AND n.created_at > (v_now - interval '24 hours')
      ) THEN
        PERFORM public.create_notification(
          v_admin.id,
          v_type,
          v_title,
          v_msg || COALESCE(' (Assigned: ' || v_task.employee_name || ')', ''),
          v_task.id
        );
        v_count := v_count + 1;
      END IF;
    END LOOP;
  END LOOP;

  RETURN v_count;
END;
$$;
