-- ============================================================================
-- WORKFLOW OS — 003_functions.sql
-- Server-authoritative transactional RPC functions
-- ============================================================================

-- Helper: Internal activity logger
CREATE OR REPLACE FUNCTION public.log_activity(
  p_actor_id UUID,
  p_action TEXT,
  p_entity_type TEXT,
  p_entity_id UUID,
  p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.activity_logs (actor_id, action, entity_type, entity_id, metadata)
  VALUES (p_actor_id, p_action, p_entity_type, p_entity_id, COALESCE(p_metadata, '{}'::jsonb));
END;
$$;

-- Helper: Internal notification creator
CREATE OR REPLACE FUNCTION public.create_notification(
  p_user_id UUID,
  p_type TEXT,
  p_title TEXT,
  p_message TEXT,
  p_related_task_id UUID DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.notifications (user_id, type, title, message, related_task_id)
  VALUES (p_user_id, p_type, p_title, p_message, p_related_task_id);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_notification(UUID, TEXT, TEXT, TEXT, UUID) FROM PUBLIC, authenticated;

-- Admin-only RPC to send a notification to an employee from Verification Center
CREATE OR REPLACE FUNCTION public.send_admin_notification(
  p_user_id UUID,
  p_title TEXT,
  p_message TEXT,
  p_related_task_id UUID DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: only admins can send notifications';
  END IF;

  PERFORM public.create_notification(
    p_user_id,
    'announcement',
    trim(p_title),
    trim(p_message),
    p_related_task_id
  );
END;
$$;

-- ============================================================================
-- 1. CHECK IN
-- ============================================================================
CREATE OR REPLACE FUNCTION public.check_in(p_notes TEXT DEFAULT NULL)
RETURNS public.attendance
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := now();
  v_work_date DATE := (v_now AT TIME ZONE 'Asia/Kolkata')::DATE;
  v_local_time TIME := (v_now AT TIME ZONE 'Asia/Kolkata')::TIME;
  v_settings public.company_settings;
  v_is_late BOOLEAN := false;
  v_record public.attendance;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_uid AND is_active = true) THEN
    RAISE EXCEPTION 'Account is inactive or not found';
  END IF;

  IF EXISTS (SELECT 1 FROM public.attendance WHERE user_id = v_uid AND check_out_at IS NULL) THEN
    RAISE EXCEPTION 'You are already checked in';
  END IF;

  SELECT * INTO v_settings FROM public.company_settings LIMIT 1;
  IF v_settings.id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.attendance WHERE user_id = v_uid AND work_date = v_work_date
  ) THEN
    v_is_late := v_local_time > (v_settings.work_start_time + make_interval(mins => v_settings.late_threshold_minutes));
  END IF;

  INSERT INTO public.attendance (user_id, work_date, check_in_at, status, is_late, notes)
  VALUES (v_uid, v_work_date, v_now, 'checked_in', v_is_late, p_notes)
  RETURNING * INTO v_record;

  PERFORM public.log_activity(
    v_uid,
    'attendance.check_in',
    'attendance',
    v_record.id,
    jsonb_build_object('work_date', v_work_date, 'is_late', v_is_late)
  );

  RETURN v_record;
END;
$$;

-- ============================================================================
-- 2. START BREAK
-- ============================================================================
CREATE OR REPLACE FUNCTION public.start_break(
  p_break_type TEXT DEFAULT 'short',
  p_notes TEXT DEFAULT NULL
)
RETURNS public.breaks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := now();
  v_att public.attendance;
  v_settings public.company_settings;
  v_break public.breaks;
  v_active_log public.task_time_logs;
  v_log_duration INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF p_break_type NOT IN ('short', 'lunch', 'personal') THEN
    RAISE EXCEPTION 'Invalid break type';
  END IF;

  SELECT * INTO v_att
  FROM public.attendance
  WHERE user_id = v_uid AND check_out_at IS NULL
  FOR UPDATE;

  IF v_att.id IS NULL THEN
    RAISE EXCEPTION 'You must be checked in to start a break';
  END IF;

  IF v_att.status = 'on_break' OR EXISTS (SELECT 1 FROM public.breaks WHERE user_id = v_uid AND end_at IS NULL) THEN
    RAISE EXCEPTION 'You already have an active break';
  END IF;

  SELECT * INTO v_settings FROM public.company_settings LIMIT 1;

  -- Auto-pause active task timer if policy enabled
  IF COALESCE(v_settings.auto_pause_task_on_break, true) THEN
    SELECT * INTO v_active_log
    FROM public.task_time_logs
    WHERE user_id = v_uid AND end_at IS NULL
    FOR UPDATE;

    IF v_active_log.id IS NOT NULL THEN
      v_log_duration := GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_active_log.start_at))::INTEGER);
      UPDATE public.task_time_logs
      SET end_at = v_now,
          duration_seconds = v_log_duration,
          stop_reason = 'break_auto_pause'
      WHERE id = v_active_log.id;

      UPDATE public.tasks
      SET actual_seconds = actual_seconds + v_log_duration,
          status = 'Paused'
      WHERE id = v_active_log.task_id;

      PERFORM public.log_activity(
        v_uid,
        'task.timer_auto_paused_on_break',
        'task',
        v_active_log.task_id,
        jsonb_build_object('duration_seconds', v_log_duration)
      );
    END IF;
  END IF;

  INSERT INTO public.breaks (attendance_id, user_id, break_type, start_at, notes)
  VALUES (v_att.id, v_uid, p_break_type, v_now, p_notes)
  RETURNING * INTO v_break;

  UPDATE public.attendance
  SET status = 'on_break'
  WHERE id = v_att.id;

  PERFORM public.log_activity(
    v_uid,
    'attendance.break_start',
    'break',
    v_break.id,
    jsonb_build_object('break_type', p_break_type, 'attendance_id', v_att.id)
  );

  RETURN v_break;
END;
$$;

-- ============================================================================
-- 3. END BREAK
-- ============================================================================
CREATE OR REPLACE FUNCTION public.end_break()
RETURNS public.breaks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := now();
  v_break public.breaks;
  v_duration INTEGER;
  v_total_break INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_break
  FROM public.breaks
  WHERE user_id = v_uid AND end_at IS NULL
  FOR UPDATE;

  IF v_break.id IS NULL THEN
    RAISE EXCEPTION 'No active break found';
  END IF;

  v_duration := GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_break.start_at))::INTEGER);

  UPDATE public.breaks
  SET end_at = v_now,
      duration_seconds = v_duration
  WHERE id = v_break.id
  RETURNING * INTO v_break;

  SELECT COALESCE(SUM(duration_seconds), 0) INTO v_total_break
  FROM public.breaks
  WHERE attendance_id = v_break.attendance_id;

  UPDATE public.attendance
  SET break_seconds = v_total_break,
      status = 'checked_in'
  WHERE id = v_break.attendance_id;

  PERFORM public.log_activity(
    v_uid,
    'attendance.break_end',
    'break',
    v_break.id,
    jsonb_build_object('duration_seconds', v_duration, 'attendance_id', v_break.attendance_id)
  );

  RETURN v_break;
END;
$$;

-- ============================================================================
-- 4. CHECK OUT
-- ============================================================================
CREATE OR REPLACE FUNCTION public.check_out(p_notes TEXT DEFAULT NULL)
RETURNS public.attendance
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := now();
  v_att public.attendance;
  v_settings public.company_settings;
  v_active_log public.task_time_logs;
  v_log_duration INTEGER;
  v_gross INTEGER;
  v_break INTEGER;
  v_net INTEGER;
  v_is_half_day BOOLEAN := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_att
  FROM public.attendance
  WHERE user_id = v_uid AND check_out_at IS NULL
  FOR UPDATE;

  IF v_att.id IS NULL THEN
    RAISE EXCEPTION 'No active check-in found';
  END IF;

  IF v_att.status = 'on_break' OR EXISTS (SELECT 1 FROM public.breaks WHERE user_id = v_uid AND end_at IS NULL) THEN
    RAISE EXCEPTION 'Cannot check out while on an active break. End your break first.';
  END IF;

  -- Close any active task timer
  SELECT * INTO v_active_log
  FROM public.task_time_logs
  WHERE user_id = v_uid AND end_at IS NULL
  FOR UPDATE;

  IF v_active_log.id IS NOT NULL THEN
    v_log_duration := GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_active_log.start_at))::INTEGER);
    UPDATE public.task_time_logs
    SET end_at = v_now,
        duration_seconds = v_log_duration,
        stop_reason = 'check_out'
    WHERE id = v_active_log.id;

    UPDATE public.tasks
    SET actual_seconds = actual_seconds + v_log_duration,
        status = 'Paused'
    WHERE id = v_active_log.task_id;
  END IF;

  SELECT COALESCE(SUM(duration_seconds), 0) INTO v_break
  FROM public.breaks
  WHERE attendance_id = v_att.id;

  v_gross := GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_att.check_in_at))::INTEGER);
  v_net := GREATEST(0, v_gross - v_break);

  SELECT * INTO v_settings FROM public.company_settings LIMIT 1;
  IF v_settings.id IS NOT NULL THEN
    v_is_half_day := v_net < (v_settings.half_day_threshold_minutes * 60);
  END IF;

  UPDATE public.attendance
  SET check_out_at = v_now,
      status = 'checked_out',
      gross_seconds = v_gross,
      break_seconds = v_break,
      net_seconds = v_net,
      is_half_day = v_is_half_day,
      notes = COALESCE(NULLIF(trim(p_notes), ''), notes)
  WHERE id = v_att.id
  RETURNING * INTO v_att;

  PERFORM public.log_activity(
    v_uid,
    'attendance.check_out',
    'attendance',
    v_att.id,
    jsonb_build_object('gross_seconds', v_gross, 'break_seconds', v_break, 'net_seconds', v_net, 'is_half_day', v_is_half_day)
  );

  RETURN v_att;
END;
$$;

-- ============================================================================
-- 5. REVIEW ATTENDANCE CORRECTION (ADMIN ONLY)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.review_attendance_correction(
  p_request_id UUID,
  p_decision TEXT,
  p_review_notes TEXT DEFAULT NULL
)
RETURNS public.attendance_correction_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := now();
  v_req public.attendance_correction_requests;
  v_att public.attendance;
  v_settings public.company_settings;
  v_gross INTEGER;
  v_net INTEGER;
  v_is_late BOOLEAN;
  v_is_half_day BOOLEAN;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: only admins can review attendance corrections';
  END IF;

  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Invalid decision';
  END IF;

  SELECT * INTO v_req
  FROM public.attendance_correction_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF v_req.id IS NULL THEN
    RAISE EXCEPTION 'Correction request not found';
  END IF;

  IF v_req.status <> 'pending' THEN
    RAISE EXCEPTION 'Correction request has already been reviewed';
  END IF;

  UPDATE public.attendance_correction_requests
  SET status = p_decision,
      reviewed_by = v_uid,
      review_notes = p_review_notes,
      reviewed_at = v_now
  WHERE id = p_request_id
  RETURNING * INTO v_req;

  IF p_decision = 'approved' THEN
    SELECT * INTO v_att FROM public.attendance WHERE id = v_req.attendance_id FOR UPDATE;
    SELECT * INTO v_settings FROM public.company_settings LIMIT 1;

    v_is_late := (v_req.requested_check_in AT TIME ZONE 'Asia/Kolkata')::TIME >
                 (v_settings.work_start_time + make_interval(mins => v_settings.late_threshold_minutes));

    IF v_req.requested_check_out IS NOT NULL THEN
      v_gross := GREATEST(0, EXTRACT(EPOCH FROM (v_req.requested_check_out - v_req.requested_check_in))::INTEGER);
      v_net := GREATEST(0, v_gross - v_att.break_seconds);
      v_is_half_day := v_net < (v_settings.half_day_threshold_minutes * 60);

      UPDATE public.attendance
      SET check_in_at = v_req.requested_check_in,
          check_out_at = v_req.requested_check_out,
          status = 'checked_out',
          gross_seconds = v_gross,
          net_seconds = v_net,
          is_late = v_is_late,
          is_half_day = v_is_half_day
      WHERE id = v_att.id;
    ELSE
      UPDATE public.attendance
      SET check_in_at = v_req.requested_check_in,
          is_late = v_is_late
      WHERE id = v_att.id;
    END IF;
  END IF;

  PERFORM public.create_notification(
    v_req.user_id,
    'attendance_reminder',
    'Attendance Correction ' || initcap(p_decision),
    CASE WHEN p_decision = 'approved'
      THEN 'Your attendance correction request has been approved.'
      ELSE 'Your attendance correction request was rejected.'
    END,
    NULL
  );

  PERFORM public.log_activity(
    v_uid,
    'attendance.correction_' || p_decision,
    'attendance_correction_request',
    v_req.id,
    jsonb_build_object('attendance_id', v_req.attendance_id)
  );

  RETURN v_req;
END;
$$;

-- ============================================================================
-- 6. ASSIGN TASK (ADMIN ONLY)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.assign_task(
  p_task_id UUID,
  p_employee_id UUID
)
RETURNS public.task_assignments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := now();
  v_task public.tasks;
  v_assignment public.task_assignments;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: only admins can assign tasks';
  END IF;

  SELECT * INTO v_task FROM public.tasks WHERE id = p_task_id FOR UPDATE;
  IF v_task.id IS NULL THEN
    RAISE EXCEPTION 'Task not found';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_employee_id AND is_active = true) THEN
    RAISE EXCEPTION 'Assignee not found or inactive';
  END IF;

  UPDATE public.task_assignments
  SET is_active = false
  WHERE task_id = p_task_id AND is_active = true;

  INSERT INTO public.task_assignments (task_id, employee_id, assigned_by, assigned_at, is_active)
  VALUES (p_task_id, p_employee_id, v_uid, v_now, true)
  RETURNING * INTO v_assignment;

  IF v_task.status IN ('Rejected', 'Verified') THEN
    NULL;
  ELSE
    UPDATE public.tasks SET status = 'Assigned' WHERE id = p_task_id;
  END IF;

  PERFORM public.create_notification(
    p_employee_id,
    'task_assigned',
    'New Task Assigned',
    'You have been assigned: ' || v_task.title,
    p_task_id
  );

  PERFORM public.log_activity(
    v_uid,
    'task.assigned',
    'task',
    p_task_id,
    jsonb_build_object('employee_id', p_employee_id)
  );

  RETURN v_assignment;
END;
$$;

-- ============================================================================
-- 7. ACCEPT TASK
-- ============================================================================
CREATE OR REPLACE FUNCTION public.accept_task(p_task_id UUID)
RETURNS public.tasks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := now();
  v_task public.tasks;
  v_emp_name TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.task_assignments
    WHERE task_id = p_task_id AND employee_id = v_uid AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Forbidden: task is not assigned to you';
  END IF;

  SELECT * INTO v_task FROM public.tasks WHERE id = p_task_id FOR UPDATE;
  IF v_task.status <> 'Assigned' THEN
    RAISE EXCEPTION 'Task can only be accepted from Assigned status (current: %)', v_task.status;
  END IF;

  UPDATE public.task_assignments
  SET accepted_at = v_now
  WHERE task_id = p_task_id AND employee_id = v_uid AND is_active = true;

  UPDATE public.tasks
  SET status = 'Accepted'
  WHERE id = p_task_id
  RETURNING * INTO v_task;

  SELECT full_name INTO v_emp_name FROM public.profiles WHERE id = v_uid;

  PERFORM public.create_notification(
    v_task.created_by,
    'task_accepted',
    'Task Accepted',
    COALESCE(v_emp_name, 'Employee') || ' accepted task: ' || v_task.title,
    p_task_id
  );

  PERFORM public.log_activity(v_uid, 'task.accepted', 'task', p_task_id, '{}'::jsonb);

  RETURN v_task;
END;
$$;

-- ============================================================================
-- 8. START TASK TIMER
-- ============================================================================
CREATE OR REPLACE FUNCTION public.start_task_timer(p_task_id UUID)
RETURNS public.task_time_logs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := now();
  v_att public.attendance;
  v_task public.tasks;
  v_log public.task_time_logs;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.task_assignments
    WHERE task_id = p_task_id AND employee_id = v_uid AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Forbidden: task is not assigned to you';
  END IF;

  -- Attendance-aware timer control
  SELECT * INTO v_att
  FROM public.attendance
  WHERE user_id = v_uid AND check_out_at IS NULL;

  IF v_att.id IS NULL THEN
    RAISE EXCEPTION 'You must check in before starting a task timer';
  END IF;

  IF v_att.status = 'on_break' THEN
    RAISE EXCEPTION 'Cannot start a task timer while on break';
  END IF;

  IF EXISTS (SELECT 1 FROM public.task_time_logs WHERE user_id = v_uid AND end_at IS NULL) THEN
    RAISE EXCEPTION 'You already have an active task timer running. Pause it first.';
  END IF;

  SELECT * INTO v_task FROM public.tasks WHERE id = p_task_id FOR UPDATE;
  IF v_task.status NOT IN ('Accepted', 'Paused', 'Revision Required') THEN
    RAISE EXCEPTION 'Cannot start timer when task status is %', v_task.status;
  END IF;

  INSERT INTO public.task_time_logs (task_id, user_id, attendance_id, start_at)
  VALUES (p_task_id, v_uid, v_att.id, v_now)
  RETURNING * INTO v_log;

  UPDATE public.tasks
  SET status = 'In Progress'
  WHERE id = p_task_id;

  PERFORM public.log_activity(v_uid, 'task.timer_started', 'task', p_task_id, jsonb_build_object('log_id', v_log.id));

  RETURN v_log;
END;
$$;

-- ============================================================================
-- 9. RESUME TASK TIMER
-- ============================================================================
CREATE OR REPLACE FUNCTION public.resume_task_timer(p_task_id UUID)
RETURNS public.task_time_logs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN public.start_task_timer(p_task_id);
END;
$$;

-- ============================================================================
-- 10. PAUSE TASK TIMER
-- ============================================================================
CREATE OR REPLACE FUNCTION public.pause_task_timer(
  p_task_id UUID,
  p_reason TEXT DEFAULT 'manual_pause'
)
RETURNS public.task_time_logs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := now();
  v_log public.task_time_logs;
  v_duration INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF p_reason NOT IN ('manual_pause', 'break_auto_pause', 'check_out', 'submitted', 'session_expired') THEN
    RAISE EXCEPTION 'Invalid stop reason';
  END IF;

  SELECT * INTO v_log
  FROM public.task_time_logs
  WHERE task_id = p_task_id AND user_id = v_uid AND end_at IS NULL
  FOR UPDATE;

  IF v_log.id IS NULL THEN
    RAISE EXCEPTION 'No active timer found for this task';
  END IF;

  v_duration := GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_log.start_at))::INTEGER);

  UPDATE public.task_time_logs
  SET end_at = v_now,
      duration_seconds = v_duration,
      stop_reason = p_reason
  WHERE id = v_log.id
  RETURNING * INTO v_log;

  UPDATE public.tasks
  SET actual_seconds = actual_seconds + v_duration,
      status = 'Paused'
  WHERE id = p_task_id;

  PERFORM public.log_activity(
    v_uid,
    'task.timer_paused',
    'task',
    p_task_id,
    jsonb_build_object('duration_seconds', v_duration, 'reason', p_reason)
  );

  RETURN v_log;
END;
$$;

-- ============================================================================
-- 11. SUBMIT TASK
-- ============================================================================
CREATE OR REPLACE FUNCTION public.submit_task(
  p_task_id UUID,
  p_remarks TEXT,
  p_proof_links JSONB DEFAULT '[]'::jsonb,
  p_attachments JSONB DEFAULT '[]'::jsonb
)
RETURNS public.task_submissions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := now();
  v_task public.tasks;
  v_active_log public.task_time_logs;
  v_log_duration INTEGER := 0;
  v_next_rev INTEGER;
  v_submission public.task_submissions;
  v_emp_name TEXT;
  v_admin RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF char_length(trim(COALESCE(p_remarks, ''))) < 3 THEN
    RAISE EXCEPTION 'Completion remarks are required (minimum 3 characters)';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.task_assignments
    WHERE task_id = p_task_id AND employee_id = v_uid AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Forbidden: task is not assigned to you';
  END IF;

  SELECT * INTO v_task FROM public.tasks WHERE id = p_task_id FOR UPDATE;
  IF v_task.status NOT IN ('Accepted', 'In Progress', 'Paused', 'Revision Required') THEN
    RAISE EXCEPTION 'Task cannot be submitted from status: %', v_task.status;
  END IF;

  -- Close active timer on this task if running
  SELECT * INTO v_active_log
  FROM public.task_time_logs
  WHERE task_id = p_task_id AND user_id = v_uid AND end_at IS NULL
  FOR UPDATE;

  IF v_active_log.id IS NOT NULL THEN
    v_log_duration := GREATEST(0, EXTRACT(EPOCH FROM (v_now - v_active_log.start_at))::INTEGER);
    UPDATE public.task_time_logs
    SET end_at = v_now,
        duration_seconds = v_log_duration,
        stop_reason = 'submitted'
    WHERE id = v_active_log.id;
  END IF;

  UPDATE public.tasks
  SET actual_seconds = actual_seconds + v_log_duration,
      status = 'Submitted'
  WHERE id = p_task_id
  RETURNING * INTO v_task;

  SELECT COALESCE(MAX(revision_number), 0) + 1 INTO v_next_rev
  FROM public.task_submissions
  WHERE task_id = p_task_id;

  INSERT INTO public.task_submissions (
    task_id,
    submitted_by,
    revision_number,
    remarks,
    proof_links,
    attachments,
    actual_seconds_at_submission,
    submitted_at
  )
  VALUES (
    p_task_id,
    v_uid,
    v_next_rev,
    trim(p_remarks),
    COALESCE(p_proof_links, '[]'::jsonb),
    COALESCE(p_attachments, '[]'::jsonb),
    v_task.actual_seconds,
    v_now
  )
  RETURNING * INTO v_submission;

  SELECT full_name INTO v_emp_name FROM public.profiles WHERE id = v_uid;

  FOR v_admin IN SELECT id FROM public.profiles WHERE role = 'admin' AND is_active = true LOOP
    PERFORM public.create_notification(
      v_admin.id,
      'task_submitted',
      'Task Submitted for Verification',
      COALESCE(v_emp_name, 'Employee') || ' submitted "' || v_task.title || '" (Rev #' || v_next_rev || ')',
      p_task_id
    );
  END LOOP;

  PERFORM public.log_activity(
    v_uid,
    'task.submitted',
    'task_submission',
    v_submission.id,
    jsonb_build_object('task_id', p_task_id, 'revision_number', v_next_rev, 'actual_seconds', v_task.actual_seconds)
  );

  RETURN v_submission;
END;
$$;

-- ============================================================================
-- 12. REVIEW TASK (ADMIN ONLY — MANDATORY VERIFICATION GATE)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.review_task(
  p_task_id UUID,
  p_submission_id UUID,
  p_decision TEXT,
  p_feedback TEXT
)
RETURNS public.task_reviews
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := now();
  v_task public.tasks;
  v_submission public.task_submissions;
  v_review public.task_reviews;
  v_new_status TEXT;
  v_notif_type TEXT;
  v_notif_title TEXT;
  v_assignee_id UUID;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: only admins can verify or review tasks';
  END IF;

  IF p_decision NOT IN ('approved', 'revision_required', 'rejected') THEN
    RAISE EXCEPTION 'Invalid review decision';
  END IF;

  IF char_length(trim(COALESCE(p_feedback, ''))) < 2 THEN
    RAISE EXCEPTION 'Review feedback is required';
  END IF;

  SELECT * INTO v_task FROM public.tasks WHERE id = p_task_id FOR UPDATE;
  IF v_task.id IS NULL THEN
    RAISE EXCEPTION 'Task not found';
  END IF;

  IF v_task.status NOT IN ('Submitted', 'Under Review') THEN
    RAISE EXCEPTION 'Task must be Submitted or Under Review to be reviewed (current: %)', v_task.status;
  END IF;

  SELECT * INTO v_submission
  FROM public.task_submissions
  WHERE id = p_submission_id AND task_id = p_task_id;

  IF v_submission.id IS NULL THEN
    RAISE EXCEPTION 'Submission not found for this task';
  END IF;

  IF p_decision = 'approved' THEN
    v_new_status := 'Verified';
    v_notif_type := 'task_approved';
    v_notif_title := 'Task Verified & Approved';
  ELSIF p_decision = 'revision_required' THEN
    v_new_status := 'Revision Required';
    v_notif_type := 'revision_requested';
    v_notif_title := 'Revision Requested';
  ELSE
    v_new_status := 'Rejected';
    v_notif_type := 'task_rejected';
    v_notif_title := 'Task Rejected';
  END IF;

  INSERT INTO public.task_reviews (submission_id, task_id, reviewer_id, decision, feedback, reviewed_at)
  VALUES (p_submission_id, p_task_id, v_uid, p_decision, trim(p_feedback), v_now)
  RETURNING * INTO v_review;

  UPDATE public.tasks
  SET status = v_new_status
  WHERE id = p_task_id;

  SELECT employee_id INTO v_assignee_id
  FROM public.task_assignments
  WHERE task_id = p_task_id AND is_active = true
  LIMIT 1;

  IF v_assignee_id IS NOT NULL THEN
    PERFORM public.create_notification(
      v_assignee_id,
      v_notif_type,
      v_notif_title,
      '"' || v_task.title || '": ' || trim(p_feedback),
      p_task_id
    );
  END IF;

  PERFORM public.log_activity(
    v_uid,
    'task.reviewed_' || p_decision,
    'task_review',
    v_review.id,
    jsonb_build_object('task_id', p_task_id, 'submission_id', p_submission_id, 'new_status', v_new_status)
  );

  RETURN v_review;
END;
$$;
