-- ============================================================================
-- WORKFLOW OS / LOGFLY — 005_unlimited_checkins.sql
-- Allow employees to check in and check out unlimited times per day
-- ============================================================================

DROP INDEX IF EXISTS public.uq_attendance_user_work_date;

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
