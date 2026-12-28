-- ============================================================================
-- LOGFLY — 006_meetings.sql
-- Meeting links assigned by Admin to specific employees or the whole team
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.meetings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  meet_url TEXT NOT NULL CHECK (char_length(trim(meet_url)) >= 8),
  scheduled_at TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 30 CHECK (duration_minutes > 0 AND duration_minutes <= 480),
  priority TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High', 'Urgent')),
  agenda TEXT NOT NULL DEFAULT '',
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE CASCADE, -- NULL means All Employees
  created_by UUID NOT NULL REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_meetings_scheduled ON public.meetings(scheduled_at DESC);
CREATE INDEX IF NOT EXISTS idx_meetings_assigned_to ON public.meetings(assigned_to);

ALTER TABLE public.meetings ENABLE ROW LEVEL SECURITY;

CREATE POLICY meetings_select_assigned_or_admin ON public.meetings
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR assigned_to IS NULL
    OR assigned_to = auth.uid()
  );

CREATE POLICY meetings_admin_write ON public.meetings
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.meetings;
  END IF;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
